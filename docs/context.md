# 项目上下文总览（`registration_system`）

> 最后更新：2026-12-12（基线提交 `ed304ba`）。本文件为新会话快速接手的单一上下文入口；具体编码约束与目录细节仍以根目录及各子目录 `AGENTS.md`、`docs/deployment-jd.md`、`registration_system_mini/docs/mini-design-system.md` 为准。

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

## 2. 已完成核心模块与当前上线状态

### 核心能力概览
- **后端（`registration_system_go`）**：微信登录与一次性 `webview_code` 桥接、用户/球队/角色管理（含球队 Logo 自动抠白底转透明 PNG）、比赛聚合根与多种报名模式（线下已约 / 在线约队 / 散人约球 / 场馆组局）、阵型与真实比赛小程序码（`GET /api/v1/app/matches/:id/mini-code`，32 位十六进制 UUID `scene`）、微信支付 V2 钱包与队费结算、站内通知、小程序审核版本登记（`/mini-review/*`）、**队长/领队及比赛管理员代改本队队员报名状态**（`PATCH /api/v1/app/matches/:id/groups/:group_id/registrations/:user_id`）。
- **微信小程序（`registration_system_mini`）**：
  - 2026-12 绿茵体系改版：鲜活草坪绿（`#16b954`）主色、3 槽位弧形底部导航、首页焦点 Hero 与快捷入口、比赛详情 4-Tab（报名 / 阵型 / 说明 / 管理）+ 紧凑暗夜战报 Hero（高度对齐懂球帝比例，中央双胶囊「一键生成海报」+「球场导航」）。
  - **比赛海报与微信分享统一 12 套可选模板**：2 套商业精修预热版式（「对阵预热」蓝天球场 +「巅峰对决」夜场金青聚光灯，共用配置驱动 `matchPosterWarmupLayout.ts`，白卡内以矢量球衣/球裤/球袜图标展示球服）+ 10 套经典暗/亮主题；点击详情页左下角「分享」或 Hero「一键生成海报」均可左右滑动任选 12 套风格，并一键转发同款 5:4 微信小程序卡片（含镜像边缘延展防裁剪）、发海报原图或保存相册。
  - **详情「管理」Tab 队员报名管理**：`MatchManageRosterCard.vue` 支持按「全部 / 已报名 / 请假 / 未报名」筛选，即时点击切换队员「参加 / 请假 / 未报」状态并自动同步刷新全页数据。
  - **球队视觉数据**：`teams.id = 10`（东安洺悅联队）Logo 已转为 `512×512` 透明底 PNG 并更新至 `jd` MinIO 与生产库。

### 当前各端运行与发布状态（2026-12-12）
| 端 / 环境 | 当前版本 / 镜像 | 状态 |
| --- | --- | --- |
| 生产 Go 后端（`peiqian`） | `registration-system-backend-go-v3:20261212-105511-ed304ba7e9f6` | 已上线，`https://oryjk.cn:82/regist-v3/health` 健康 |
| 本机开发 Go 后端（`cd233-dev`） | `registration-system-go.service`（`:18081`，含 `ed304ba` 最新代码与 `jd` MinIO 配置） | 运行中 |
| 微信小程序（`mp-weixin`） | `v1.1.6`（`versionCode=10106`），已通过 **`robot=1` 开发版**（全功能开放）上传 | `mini-review` 库中 `1.1.6` 为 `is_reviewing: true`；`1.1.5` 为已过审 |
| Web 管理端 / H5（`jd`） | 沿用线上既有构建（近期改动均集中于 Go 与微信小程序端） | 正常服务 |

---

## 3. 常用命令与关键踩坑点

### 常用开发、验证与发布命令
- **Go 后端（`registration_system_go/`）**：
  - 质量检查：`gofmt -w . && go test -race ./<涉及包> && go vet ./... && go build -o /tmp/registration-system-go-api ./cmd/api`
  - 重启本机开发服务（**凡改动 Go 服务端代码后必须执行**）：`systemctl --user restart registration-system-go.service`
  - 线上部署（先预检，仅部署 Go 加 `--skip-h5 --skip-admin`，涉及 schema 变更才加 `--migrate`）：
    ```bash
    ./deploy_jd_go_h5.sh --check
    ./deploy_jd_go_h5.sh --skip-h5 --skip-admin
    ```
- **微信小程序（`registration_system_mini/`）**：
  - 逻辑/组件改动验证：`bun run type-check` + 定点 `bun test <测试文件>`（纯样式/静态资源微调可直接走发布构建校验）
  - **开发阶段上传（`robot=1`，全功能开放）**：先 commit + push 到 `origin/main` 保持工作区干净，再执行：
    ```bash
    CHOKIDAR_USEPOLLING=1 bun run mp:release:dev
    ```
  - **体验版 / 提审上传（`robot=2`，受服务端审核开关控制）**：
    ```bash
    CHOKIDAR_USEPOLLING=1 bun run mp:release -- --robot 2
    ```
- **Web 管理端（`registration_system_backend_fe_go/`）**：`bun run dev` / `bun run type-check` / `bun run lint` / `bun run build`
- **移动管理 App（`registration_system_admin_app/`）**：`dart format lib test` / `flutter analyze` / `flutter test` / `flutter build apk --debug`

### 关键踩坑点（必读）
1. **宿主机 `inotify` 上限导致 `uni build` / `mp:release` 崩溃**：本机 `fs.inotify.max_user_instances=128` 易饱和，导致 `chokidar` 报错死循环；**所有小程序构建与上传命令务必前缀 `CHOKIDAR_USEPOLLING=1`**。无头渲染截图请用 `chrome-headless-shell` 而非完整 Chrome。
2. **本机 Go 服务 `.env` 必须配置 `UPLOAD_STORAGE_BACKEND=minio`**：小程序码等资源严格走 MinIO（不做本地兜底），本机经 WireGuard 直连 `http://10.8.10.1:19000`（与 `peiqian:/data/registration-go-v3/backend.env` 保持一致）。
3. **版本登记门禁**：`mp:release` 会调后端 `/mini-review/allocate`；若最新记录已过审（`is_reviewing=false`），会自动 `+0.0.1` 修改 `manifest.json` 和 `generatedMiniProgramVersion.ts` 并中止上传，需提交并推送这两个版本文件后再执行一次上传。
4. **兼容性硬红线**：Go 后端不删改既有路由/字段，数据库迁移坚持「加法迁移先行、新镜像后到」；小程序大图/海报底图严禁进 `src/static/` 或分包，必须内容哈希上传 `jd` MinIO 并登记到 `homeVisualAssets.ts`。
5. **已知无关单测基线**：`registration_system_mini/src/pages/__tests__/matchDetailRegistrationDesign.test.ts:307` 存在既有断言失败（`share.ts` 使用了 `publicAssetOrigin` 模板字符串），改动比赛详情时优先跑相关定点测试，勿误判为回归。

---

## 4. 尚未完成的待办与下一步计划

- [ ] **真机验收 `v1.1.6`（`robot=1` 开发版）**：在真机确认「管理 Tab 修改队员报名状态」「微信分享 12 套样式选择」「东安洺悦联队透明 PNG 队徽」与「紧凑对阵 Hero」体验无误。
- [ ] **准备提审 / 更新体验版**：功能验收稳定后，使用 `CHOKIDAR_USEPOLLING=1 bun run mp:release -- --robot 2` 同步至体验版/提审线并提交微信审核。
- [ ] **文档口径微调（待确认）**：是否将根目录 `AGENTS.md` 与 `registration_system_mini/AGENTS.md` 中“默认 `robot=2` 上传”更新为“开发阶段默认 `robot=1`、提审/体验版用 `robot=2`”，并补记“改 Go 后端后默认重启本机 `registration-system-go.service`”。
- [ ] **创建 `registration_system_h5/`**：后续若有新增 H5-only / web-view 嵌页需求时独立建项，接入一次性 `webview_code` 登录协议并部署至 `match.oryjk.cn`。
- [ ] **清理或跟进外部 `../media` 仓库**：如有需要将公众号文章与视觉工具链改动单独提交推送（独立于本仓库）。
