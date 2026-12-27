# 项目上下文总览（`registration_system`）

> 最后更新：2026-12-27（基线提交 `9be98db`）。本文件为新会话快速接手的单一上下文快照；具体编码约束与目录细节仍以根目录及各子目录 `AGENTS.md`、`docs/deployment-jd.md`、`registration_system_mini/docs/mini-design-system.md` 为准。

---

## 1. 仓库结构与联动关系

本工作区（`/home/betalpha/projects/registration_system`）为 **单一 Git Monorepo**（仅根目录存在 `.git`，无嵌套子 `.git` 仓库），分支策略为 `main` 直推上线。

| 路径 | 角色与技术栈 | 联动关系与对外入口 |
| --- | --- | --- |
| `registration_system_go/` | **唯一后端 API 服务**（Go 1.26.5 + Gin + PostgreSQL + pgx + sqlc，六边形分层） | 为小程序、Web 管理端、移动 App 与缠观 H5 提供 `/api/v1/app` 与 `/api/v1/admin` 接口；生产运行于 `peiqian:/data/registration-go-v3`（与 PG 同机），本机开发由 `systemd --user` 托管监听 `:18081`。 |
| `registration_system_mini/` | **微信小程序 / H5 用户端**（「绿茵约球通」，AppID `wx0b5cef0e7f1af280`，uni-app + Vue 3 + TS + Vite） | 对接 Go `/api/v1/app`；当前所有需求默认**仅修改微信小程序端**，H5 保持现状。21 个普通分包结构，视觉素材统一托管于 `jd` MinIO v3（不进包、包内禁用 `.webp`）。 |
| `registration_system_backend_fe_go/` | **Go 配套 Web 管理端**（React + TS + Vite + shadcn/ui + Tailwind CSS 4，v0.1.0） | 对接 Go `/api/v1/admin`；生产静态文件部署于 `jd` Nginx。 |
| `registration_system_admin_app/` | **移动管理 App**（Flutter + Dart，v1.0.0+1） | 对接 Go `/api/v1/admin`；产物交付至局域网开发主页 `http://172.16.60.233/`。 |
| `registration_system_h5/` | **规划待创建**：H5-only / web-view 嵌页专用项目 | 计划走纯 Web 技术栈部署到 `jd` Nginx（`https://match.oryjk.cn` 443 业务域名），复用一次性 `webview_code` 登录态兑换协议。 |

**已停用/已删除历史目录**：旧 Rust 后端 `registration_system_rs/` 与旧 Vue 管理端 `registration_system_backend_fe/` 已从工作区删除（需要追溯时从 git 历史只读检出，不再恢复）。

**外部独立仓库联动**：
- `../chanlun`（缠观行情 H5）：独立仓库，通过本后端 `POST /api/v1/app/auth/webview-codes/exchange`、`GET /api/v1/app/users/me`、`POST /api/v1/app/mini-links/chanlun` 与小程序 `pages/chanlun/index` 联动；改动上述契约时须同步核对。

---

## 2. 核心模块与当前上线状态

### 核心能力概览
- **后端（`registration_system_go`）**：微信登录与一次性 `webview_code` 桥接、用户/球队/角色管理（含球队 Logo 自动抠白底转透明 PNG）、比赛聚合根与多种报名模式（线下已约 / 在线约队 / 散人约球 / 场馆组局，原生支持双色球服 `host_color` / `away_color`）、阵型与真实比赛小程序码（`GET /api/v1/app/matches/:id/mini-code`，32 位十六进制 UUID `scene`）、微信支付 V2 钱包与队费结算、站内通知、小程序审核版本登记（`/mini-review/*`）、队长/领队及比赛管理员代改本队队员报名状态。
- **微信小程序（`registration_system_mini`）**：
  - **2026-12 绿茵体系**：鲜活草坪绿（`#16b954`）主色、3 槽位弧形底部导航、首页焦点 Hero、**4 格柔彩 3D 金刚区**（约球大厅 / 散人组局 / 球场地图 / 球队中心，上沿微探头 3D 图标，独立轻量「龙泉在线」横条；审核态下隐藏散人组局与龙泉在线并切 3 列）、比赛详情 4-Tab（报名 / 阵型 / 说明 / 管理）+ 暗夜战报 Hero + 12 套商业/经典海报与微信分享模板。
  - **散人约球 / 场馆组局创建页（微信端扁平流）**：通栏暗夜绿茵头图 + 实时自动生成标题 + 场馆发起引导文案 + 零嵌套纯白扁平流（球场选择与常用胶囊、6 格天气日期、时长快选、人制与替补位联动、**双色球服选择抽屉与预览色卡**、详情页联动展示双色球服）；纯逻辑与统一校验收拢在 `pages/challenges/create-individual/pickupCreateState.ts`（散人局显式提交 `host_capacity_limit`，场馆局不回填/不提交全场上限且固定线下结算，预览与发布共用校验）。
  - **超级管理员白名单与审核豁免**：`src/config/productOwner.ts`（`PRODUCT_OWNER_USER_IDS = [4, 117]`，即 Carl Wang 与 ChengDu028）与后端 `MINI_REVIEW_CONTROL_USER_IDS` / `IMPERSONATION_ALLOWED_USER_IDS` 保持一致；超管在审核状态下豁免功能隐藏，并可使用「我的 → 设置」（切换审核状态）与「切换身份」调试工具（代用普通用户时按普通用户审核态生效）。

### 当前各端运行与发布状态（2026-12-27）
| 端 / 环境 | 当前版本 / 镜像 | 状态 |
| --- | --- | --- |
| 生产 Go 后端（`peiqian`） | `registration-system-backend-go-v3:20261218-181424-21b1cc9ac216`（`backend.env` 管理员白名单已更新为 `4,117` 并重建生效） | 运行中，`/health` 正常 |
| 微信小程序（`mp-weixin`） | `v1.1.8`（`versionCode=10108`，基线 `9be98db`），已通过 **`robot=2` 体验版**上传 | `mini-review` 库中 `1.1.8` 为 `is_reviewing: true`；`1.1.7` 及更早版本已过审 |
| Web 管理端 / H5（`jd`） | 沿用线上既有构建（近期需求集中于微信小程序端） | 正常服务 |

---

## 3. 常用命令与关键踩坑点

### 常用开发、验证与发布命令
- **Go 后端（`registration_system_go/`）**：
  - 质量检查：`gofmt -w . && go test -race ./<涉及包> && go vet ./... && go build -o /tmp/registration-system-go-api ./cmd/api`
  - 重启本机开发服务（凡改动 Go 代码后）：`systemctl --user restart registration-system-go.service`
  - 线上部署（先预检，仅部署 Go 加 `--skip-h5 --skip-admin`，涉及 schema 变更才加 `--migrate`）：
    ```bash
    ./deploy_jd_go_h5.sh --check
    ./deploy_jd_go_h5.sh --skip-h5 --skip-admin
    ```
- **微信小程序（`registration_system_mini/`）**：
  - 逻辑/组件改动验证：`bun run type-check` + 定点 `bun test <测试文件>`（纯样式/静态资源微调可直接走发布构建校验）
  - **体验版 / 提审上传（默认 `robot=2`，受服务端审核开关控制；`--desc` 涉及审核或显隐一律写 `修复bug`）**：先 commit + push 到 `origin/main` 保持工作区干净，再执行：
    ```bash
    CHOKIDAR_USEPOLLING=1 bun run mp:release -- --robot 2 --desc "修复bug"
    ```
  - **日常开发版上传（`robot=1`，编译注入 `VITE_MINI_REVIEW_BYPASS=true`）**：`CHOKIDAR_USEPOLLING=1 bun run mp:release:dev`
- **本地静态高保真原型预览**：放至 `/home/betalpha/.local/share/betalpha-admin-downloads/registration/preview/`，经 `http://172.16.60.233/registration/preview/<file>` 访问（本机 `chrome-headless-shell` 截图须用 `http://127.0.0.1/...`）。

### 关键踩坑点（必读）
1. **宿主机 `inotify` 上限导致 `uni build` / `mp:release` 崩溃**：所有小程序构建与上传命令**务必前缀 `CHOKIDAR_USEPOLLING=1`**。
2. **微信真机 `<image>` 与 CSS 禁用 SVG data-uri / 本地 `.webp`**：固定图标使用 PNG（`AppIcon` `/static/app-icons/*.png`、天气 `/static/weather-icons/*.png`），动态配色球衣使用纯 CSS `<view>`（如 `KitPieceIcons.vue`、`PickupJerseyIcon.vue`）；大图/3D 入口图/背景图一律内容哈希上传 `jd` MinIO v3 并登记在 `homeVisualAssets.ts`，严禁进包。
3. **分包静态依赖门禁**：21 个普通分包之间严禁跨分包同步引用组件（`mp:release` 内 `verify-mp-subpackages.mjs` 会硬拦截）。
4. **版本登记门禁与 `vue-tsc` 增量缓存**：`mp:release` 调 `/mini-review/allocate` 若触发 `+0.0.1` 改动 `manifest.json` / `generatedMiniProgramVersion.ts`，需先提交推送再重跑；若 `vue-tsc` 报过期幽灵错，删除 `node_modules/.vue-tsc.tsbuildinfo` 重跑。
5. **`bun test` 全局 `mock.module` 污染**：同一条命令混跑 mock 了 `@/stores/miniReview` 的单测（如 `useHallPage.test.ts`）与测真实 store 的单测（如 `useSettingsPage.test.ts`）会互相污染，需分开单条运行。
6. **兼容性硬红线**：Go 后端不删改既有路由/字段，数据库迁移坚持「加法迁移先行、新镜像后到」；本机 Go `.env` 须保持 `UPLOAD_STORAGE_BACKEND=minio`。

---

## 4. 近期活跃待办

- [ ] **真机验收 `v1.1.8`（`robot=2` 体验版）**：确认首页 4 格 3D 金刚区、新版散人约球创建页（含双色球服与预览色卡、8 人制 20 人上限提交、场馆组局编辑保存、固定人均校验）及超管 `4` / `117` 审核态豁免在真机表现无误后提交微信审核。
- [ ] **Go 后端镜像按需同步**：`registration_system_go/internal/bootstrap/config.go` 默认白名单 `"4,117"` 改动已合入 `main`（线上 `backend.env` 已显式配置并生效，下次有后端功能发布时一并重编部署即可）。
- [ ] **创建 `registration_system_h5/`**：后续若有新增 H5-only / web-view 嵌页需求时独立建项，接入一次性 `webview_code` 登录协议并部署至 `match.oryjk.cn`。
