#!/usr/bin/env bun
// 微信小程序唯一构建/发布入口：清理继承变量 → 生产构建 → 校验实际产物 → 上传。
import { existsSync, readFileSync } from "node:fs";
import { isIP } from "node:net";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const defaultProjectRoot = fileURLToPath(new URL("..", import.meta.url));

function requireBun() {
  if (!process.versions.bun) throw new Error("小程序构建和上传必须使用 Bun，请运行 bun run mp:release。");
}

export function normalizeReleaseApiBase(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(".env.production 必须显式配置 VITE_API_BASE_URL，禁止回退到本地地址。");
  }
  const base = value.trim().replace(/\/+$/, "");
  let url;
  try {
    url = new URL(base);
  } catch {
    throw new Error("生产 VITE_API_BASE_URL 不是有效的 URL。");
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash
    || !host.includes(".") || isIP(host.replace(/^\[|\]$/g, ""))
    || /(?:^|\.)(?:localhost|local|internal)$/.test(host)
    || !/^https:\/\/[^/?#]+(?:\/[^/?#]+)*\/api\/v1\/app$/i.test(base)) {
    throw new Error("生产 VITE_API_BASE_URL 必须是公开域名的 HTTPS /api/v1/app 地址，不能包含本地 IP、认证信息或查询参数。");
  }
  return base;
}

export function loadProductionEnvironment(projectRoot = defaultProjectRoot, inherited = process.env) {
  requireBun();
  const envFile = path.join(projectRoot, ".env.production");
  if (!existsSync(envFile)) throw new Error("缺少 .env.production，已阻止构建/上传。");

  // 外层 `bun run` 也可能提前注入 .env.development；--no-env-file 不会清除已继承的值。
  // 发布只信任显式的生产文件。保留 PATH、代理和 MINI_CI_* / MINI_REVIEW_* 等非客户端配置。
  const clean = Object.fromEntries(Object.entries(inherited)
    .filter(([key, value]) => value !== undefined && !key.startsWith("VITE_") && !key.startsWith("UNI_")));
  clean.NODE_ENV = "production";
  const result = Bun.spawnSync([
    process.execPath, "--no-env-file", `--env-file=${envFile}`, "--eval",
    'console.log(JSON.stringify(Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith("VITE_")))))',
  ], { cwd: projectRoot, env: clean, stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error("使用 Bun 读取 .env.production 失败，已阻止构建/上传。");
  let production;
  try {
    production = JSON.parse(result.stdout.toString());
  } catch {
    throw new Error("无法解析生产构建环境，已阻止构建/上传。");
  }
  const apiBase = normalizeReleaseApiBase(production.VITE_MP_WEIXIN_API_BASE_URL ?? production.VITE_API_BASE_URL);
  for (const key of ["VITE_MP_WEIXIN_BACKUP_API_BASE_URL", "VITE_MP_WEIXIN_SECOND_BACKUP_API_BASE_URL"]) {
    if (production[key] !== undefined) production[key] = normalizeReleaseApiBase(production[key]);
  }
  if (/^(true|1)$/i.test(String(production.VITE_USE_MOCK || "").trim())) {
    throw new Error("生产发布不能启用 Mock，请检查 .env.production。");
  }
  // 将生产变量显式传给 Vite，防止 .env.local 等本地覆盖层改写发布目标。
  return {
    ...clean, ...production, VITE_API_BASE_URL: apiBase, VITE_USE_MOCK: "false",
  };
}

export function verifyReleaseBundle(projectRoot, expectedApiBase, expectedBackupApiBase, expectedSecondBackupApiBase) {
  const expected = normalizeReleaseApiBase(expectedApiBase);
  const dist = path.join(projectRoot, "dist", "build", "mp-weixin");
  if (!existsSync(path.join(dist, "app.json"))) {
    throw new Error("缺少小程序产物 app.json，请先运行 bun run build:mp-weixin。");
  }
  const apiFile = path.join(dist, "config", "apiBase.js");
  if (!existsSync(apiFile)) throw new Error("缺少编译后的 config/apiBase.js，已阻止上传。");

  // 检查真实返回值，而不是搜索 URL 字符串：未使用的 localhost fallback 可以仍在文件中。
  // 此模块目前无运行时依赖；独立上下文不提供 require/process，格式变化时默认拒绝上传。
  let bundle;
  try {
    bundle = runInNewContext(`${readFileSync(apiFile, "utf8")}\n;
      if (typeof exports.getApiBaseUrl !== "function") throw new Error("缺少 getApiBaseUrl");
      ({
        primary: exports.getApiBaseUrl(),
        backup: typeof exports.getBackupApiBaseUrl === "function" ? exports.getBackupApiBaseUrl() : undefined,
        secondBackup: typeof exports.getSecondBackupApiBaseUrl === "function" ? exports.getSecondBackupApiBaseUrl() : undefined,
      });`, { exports: {} }, { timeout: 1000, filename: apiFile });
  } catch {
    throw new Error("无法读取编译包的 getApiBaseUrl()，已阻止上传；请检查 config/apiBase.js。");
  }
  const actual = normalizeReleaseApiBase(bundle.primary);
  if (actual !== expected) {
    throw new Error(`编译包 API 与 .env.production 不一致，已阻止上传。请重新运行 bun run mp:release。`);
  }
  if (expectedBackupApiBase && bundle.backup !== normalizeReleaseApiBase(expectedBackupApiBase)) {
    throw new Error("编译包备用 API 与 .env.production 不一致，已阻止上传。");
  }
  if (expectedSecondBackupApiBase && bundle.secondBackup !== normalizeReleaseApiBase(expectedSecondBackupApiBase)) {
    throw new Error("编译包第二备用 API 与 .env.production 不一致，已阻止上传。");
  }
  return actual;
}

function validateArguments(command, args) {
  if (!["build", "upload", "preview", "verify"].includes(command)) {
    throw new Error("用法: bun scripts/mini-release.mjs build|upload|preview|verify [--robot N] [--desc 文案]");
  }
  const forwarded = args[0] === "--" ? args.slice(1) : [...args];
  if ((command === "build" || command === "verify") && forwarded.length) {
    throw new Error(`${command} 不接受额外参数，生产 mode 与 API 由统一入口管理。`);
  }
  const seen = new Set();
  for (let i = 0; i < forwarded.length; i += 2) {
    const name = forwarded[i];
    const value = forwarded[i + 1];
    if (!["--robot", "--desc"].includes(name) || seen.has(name) || !value || value.startsWith("--")) {
      throw new Error("上传参数无效，只支持 --robot N 和 --desc 文案，且不能重复。");
    }
    if (name === "--robot" && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1)) {
      throw new Error("--robot 必须为正整数；日常开发版用 1，体验版专用线用 2。");
    }
    seen.add(name);
  }
  return forwarded;
}

async function executeStep(cmd, options) {
  const child = Bun.spawn(cmd, { ...options, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
  return await child.exited;
}

function executeGit(args, cwd) {
  const result = Bun.spawnSync(["git", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return {
    exitCode: result.exitCode,
    stdout: result.stdout.toString(),
    stderr: result.stderr.toString(),
  };
}

function gitValue(runGit, args, cwd, label) {
  const result = runGit(args, cwd);
  if (result.exitCode !== 0) {
    const detail = String(result.stderr || result.stdout || "").trim();
    throw new Error(`${label}失败${detail ? `：${detail}` : ""}，已阻止小程序上传。`);
  }
  return String(result.stdout || "").trim();
}

export function verifyUploadGitState(projectRoot = defaultProjectRoot, {
  runGit = executeGit,
  fetch = true,
} = {}) {
  const repoRoot = gitValue(runGit, ["rev-parse", "--show-toplevel"], projectRoot, "读取 Git 仓库");
  const branch = gitValue(runGit, ["branch", "--show-current"], repoRoot, "读取当前分支");
  if (branch !== "main") {
    throw new Error(`小程序上传只允许从 main 分支执行；当前分支为 ${branch || "detached HEAD"}。`);
  }

  const status = gitValue(runGit, ["status", "--porcelain", "--untracked-files=normal"], repoRoot, "检查 Git 工作区");
  if (status) {
    throw new Error("检测到工作区不干净，已阻止小程序上传；请先 commit 全部改动并 push 到 origin/main 后重新执行 mp:release。");
  }

  if (fetch) {
    gitValue(runGit, ["fetch", "origin", "main", "--quiet"], repoRoot, "刷新 origin/main");
  }
  const head = gitValue(runGit, ["rev-parse", "HEAD"], repoRoot, "读取本地 HEAD");
  const originMain = gitValue(runGit, ["rev-parse", "origin/main"], repoRoot, "读取 origin/main");
  if (head !== originMain) {
    throw new Error("小程序上传要求本地 HEAD 与 origin/main 完全一致；请先 commit + push（或同步远端 main）后重新执行 mp:release。");
  }
  return { repoRoot, head };
}

function resolveUploadRobot(forwarded) {
  const idx = forwarded.indexOf("--robot");
  if (idx === -1) return 1;
  return Number(forwarded[idx + 1]);
}

export async function runMiniRelease(command, args = [], {
  projectRoot = defaultProjectRoot,
  env = process.env,
  runStep = executeStep,
  checkGitState = verifyUploadGitState,
} = {}) {
  const forwarded = validateArguments(command, args);
  const production = loadProductionEnvironment(projectRoot, env);
  const uploadRobot = command === "upload" ? resolveUploadRobot(forwarded) : null;
  // 仅开发版（robot=1）默认按审核通过态开放全部功能入口；体验版（robot=2）与常规生产构建严格受服务端审核开关控制。
  production.VITE_MINI_REVIEW_BYPASS = uploadRobot === 1 ? "true" : "false";
  // 上传必须走登记库，不能被上一次离线验证留下的 MINI_REVIEW_SKIP=1 意外跳过。
  if (command === "upload") production.MINI_REVIEW_SKIP = "0";
  console.log(`[mini-release] Bun ${Bun.version}; mode=production; API=${production.VITE_API_BASE_URL}`);
  if (uploadRobot === 1) {
    console.log("[mini-release] 开发版 (robot=1)：默认按审核通过态开放全部入口与功能");
  }

  if (command === "upload") {
    console.log("[mini-release] 检查 Git：main / clean / origin/main 已推送");
    await checkGitState(projectRoot, { fetch: true });
  }

  const run = async (label, script, scriptArgs = []) => {
    console.log(`[mini-release] ${label}`);
    const exitCode = await runStep([process.execPath, "--no-env-file", "--bun", path.join(projectRoot, script), ...scriptArgs], {
      cwd: projectRoot, env: production,
    });
    if (exitCode !== 0) throw new Error(`${label}失败（退出码 ${exitCode}），后续步骤未执行。`);
  };

  if (command === "build" || command === "upload") {
    await run("同步审核版本", "scripts/sync-manifest-version.mjs");
    if (command === "upload") {
      // 新分配版本会修改 manifest/version 常量：必须先提交并推送，再重新执行发布，
      // 保证最终上传到微信的源码与 origin/main 精确对应。
      await checkGitState(projectRoot, { fetch: false });
    }
    await run("构建生产小程序", "node_modules/@dcloudio/vite-plugin-uni/bin/uni.js", ["build", "-p", "mp-weixin", "--mode", "production"]);
    await run("检查小程序组件注册", "scripts/verify-mp-component-registrations.mjs");
  }
  const actualApi = verifyReleaseBundle(projectRoot, production.VITE_API_BASE_URL,
    production.VITE_MP_WEIXIN_BACKUP_API_BASE_URL, production.VITE_MP_WEIXIN_SECOND_BACKUP_API_BASE_URL);
  console.log(`[mini-release] 编译包 API 校验通过: ${actualApi}`);
  if (command === "upload" || command === "preview") {
    if (command === "upload") {
      // 构建后再次确认源代码没有被任何步骤改动，且远端 main 仍与当前 HEAD 一致。
      await checkGitState(projectRoot, { fetch: true });
    }
    await run(command === "upload" ? "上传微信开发版本" : "生成微信预览", "scripts/mini-ci.mjs", [command, ...forwarded]);
  }
}

if (import.meta.main) {
  runMiniRelease(process.argv[2], process.argv.slice(3)).catch((error) => {
    console.error(`[mini-release] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
