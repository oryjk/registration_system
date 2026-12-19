# 工作区说明（给 AI / Agent）

本仓库是一个**赛事报名与球队管理**工作区，当前包含以下彼此协作的子项目（`registration_system_h5/` 为规划待创建）：

| 目录 | 说明 | 技术栈 |
| --- | --- | --- |
| `registration_system_mini/` | 微信小程序/H5 端，面向球员/队员/普通用户；**已对接 Go 新后端**（验收环境 oryjk.cn:82，`mini-rust-backend-final` 标记最后一个对接 Rust 后端的基线） | `uni-app + Vue 3 + TypeScript + Vite` |
| `registration_system_backend_fe_go/` | 对接 Go 新后端的管理后台新版本 | `React + TypeScript + Vite + shadcn/ui（+ reui registry）+ Tailwind CSS 4` |
| `registration_system_admin_app/` | 移动管理 App，面向赛事运营/管理员；**已恢复开发，首版对接 Go** | `Flutter + Dart` |
| `registration_system_go/` | **当前唯一在开发的后端服务端**，承载认证、球队与比赛 API | `Go + Gin + PostgreSQL + pgx + sqlc` |
| `registration_system_h5/` | **web-view 内嵌 H5 页面专用项目（规划，待创建）**：承载只跑在 H5 环境的页面（小程序 web-view 嵌页、微信内浏览器页面等），不再塞进 uni-app 双端代码库；产物为静态文件，部署推送到 jd 服务器的 nginx，经 `https://match.oryjk.cn`（443，web-view 业务域名）对外服务 | 待定（建议 `Vue 3 + TypeScript + Vite` 纯 Web 技术栈） |

## 后端演进状态（重要）

- **Rust 项目（`registration_system_rs/`）已停止开发并从工作区删除**（2026-08-30，需要时从 git 历史找回）：不要恢复、重建或修改它。旧库迁移不依赖该目录（`migrate-legacy.sh` 直连线上旧库 `rs_*` 表），线上旧结构数据仍保留作为迁移源。
- **所有后端开发都在 `registration_system_go/` 上进行**：历史数据已通过 `registration_system_go/scripts/migrate-legacy.sh` 迁入 Go 结构（独立库 `registration_system_go`）；后续增量迁移、新功能全部落在 Go 项目。
- 小程序（`registration_system_mini/`）当前对接 Go 后端；旧版 Vue 管理端 `registration_system_backend_fe/` 已从工作区删除（需要时从 git 历史找回），Go 配套管理端是 `registration_system_backend_fe_go/`。
- **当前服务部署架构（jd 入口 + peiqian 后端）**（2026-11-04 更新）：公网入口、Nginx、mini H5、Go 管理端、缠观 H5 与 MinIO 位于 `jd`；Go 后端（`peiqian:/data/registration-go-v3`）与缠观后端（`peiqian:/data/chanlun`）已迁移到 `peiqian` 与 PostgreSQL 同机运行，由 `jd` 的 Nginx 经 WireGuard（`10.8.10.1` ↔ `10.8.10.2`）反向代理。发布继续使用根目录 `deploy_jd_go_h5.sh`（先运行 `./deploy_jd_go_h5.sh --check`），脚本在本机静态编译 Go 二进制（约 23MB）后发往 `peiqian` 构建轻量运行镜像，无需在服务器上拉取 800MB+ 的 Go 编译镜像。
- 当前部署拓扑、环境文件、数据目录、数据库迁移与回滚见 [`docs/deployment-jd.md`](docs/deployment-jd.md)。不要沿用旧 WSL 路径或重建 MinIO/上传卷。
- `oryjk.cn:82` 是 jd 的兼容入口，域名未变不代表服务仍在 out109。`ssh out109` 仍按用户要求保留原域名配置，不能用于连接家庭构建机；家庭机器用用户维护的 `ssh local109`。
- 微信小程序（mp-weixin）发布用 `registration_system_mini` 的 `bun run mp:release` 上传开发版本。**上传前必须先把本次代码提交并 push 到 `origin/main`，且工作区保持干净、本地 `HEAD` 与最新 `origin/main` 完全一致**；发布脚本会硬校验，未满足时直接拒绝上传。若版本登记生成新的 `manifest.json` / `generatedMiniProgramVersion.ts` 变更，发布会先停止，必须再提交并 push 这两个版本文件后重新执行 `mp:release`，确保微信上传包可精确追溯到 `origin/main`。**robot 双轨约定**：`robot=1`（日常开发版，`bun run mp:release:dev` / `--robot 1`，编译时自动以 `VITE_MINI_REVIEW_BYPASS=true` 开放全部功能与入口，不受审核中隐藏限制），`robot=2`（体验版/提审专用线，`-- --robot 2`，严格遵循服务端 `mini-review` 审核开关；体验版随该槽位上传自动更新，首次需在公众平台点一次「选为体验版」）。详细流程与前置条件见 `registration_system_mini/AGENTS.md` 的「微信小程序发布」一节。

## 用户端 UI 现行规范

`registration_system_mini` 的 H5 / 小程序界面修改，必须先读 [`registration_system_mini/docs/mini-design-system.md`](registration_system_mini/docs/mini-design-system.md)。当前为轻量赛事 UI（原方案代号 D）；Neo / Soft Neo 旧视觉规范已经废止。历史设计稿、迁移记录和基线 patch 不是现行样式依据，不得据其恢复旧组件命名或旧皮肤。该约定不改变管理端的独立设计规范。

- **小程序图片/视觉资源红线**：除极小 UI 图标与 `tabBar` 原生图标外，背景图、插画、3D 入口图标、比赛封面、海报底图等视觉素材**一律上传 MinIO**（内容哈希命名、只增不覆盖，集中维护在 `registration_system_mini/src/config/homeVisualAssets.ts` 并经 `minioImageSrc` / `resolveMinioImage` 本地缓存加载），**禁止打进小程序 `src/static/` 或分包目录**；微信端本地包内亦**严禁放置 `.webp`**（安卓真机 `<image>` 不兼容本地包 WebP）。

## 文档规范

- 工作区与子项目协作文档统一使用 `AGENTS.md`（大写命名）。
- 修改任一子项目前，先阅读：
  1. 根目录的 `AGENTS.md`
  2. 目标子项目目录下的 `AGENTS.md`

## 时间与日期

- 时间处理遵循 [`docs/time-handling.md`](docs/time-handling.md)：具体时刻 UTC 存储/传输，界面展示、输入、日历与按日筛选统一北京时间；纯日期保持 `YYYY-MM-DD` 日期语义。
- 不依赖设备或宿主机时区；禁止直接截取 ISO 时间字符串作为业务日期或展示时分。兼容旧无时区后端时间按 UTC 解析，表单挂钟输入按北京时间解释。

## 通用约定

- 与用户沟通优先使用**简体中文**。
- **默认提交与推送约定**（用户于 2026-11-01 明确）：每次完成代码修改并通过本次必要验证后，默认提交、将本次改动合并到 `main`，再推送 `origin/main`，无需用户另行提醒。用户说「推送」同样指先合并并推送 `main`，不能只推功能分支作为交付。推送前先同步远端；不要强推或覆盖他人提交，保留与本次任务无关的未提交改动。
- **小程序默认上传约定**（用户于 2026-11-04 明确）：凡修改了 `registration_system_mini` 的代码，推送 `origin/main` 后默认执行 `bun run mp:release -- --robot 2`（用户于 2026-11-04 改为统一使用 CI 机器人 2 上传，即体验版专用线）上传微信小程序，除非用户特别说明不上传；若版本登记产生版本文件变更，按发布流程提交、推送后重新执行。**上传备注（`--desc`）红线**（用户于 2026-12-19 明确）：微信后台项目备注对审核员可见，凡涉及审核态显隐或审核开关相关的上传，备注一律只写 `修复bug`，严禁在 `--desc` 中提及审核、过审、隐藏入口等敏感字样。
- **小程序需求默认仅影响微信小程序端**（用户于 2026-11-01 明确）：未明确要求时不联动修改 H5。修改 `registration_system_mini` 的共享代码时，通过条件编译或平台分支保持 H5 原有界面与行为；本次已完成的新手引导双端实现保持现状。
- 不要臆造接口、字段、表结构；以代码、路由、DTO、SQL 迁移为准。
- **兼容性硬规则**：接口与数据结构变更必须保证**已发布（旧版本）小程序请求新后端不报错**——不删除/改名既有路由，不删除既有请求/响应字段或改变其类型，不让旧客户端的既有调用从成功变为失败。新增路由、新增字段、放宽限制都允许。若业务上确实要让旧客户端的某个既有调用开始失败（如禁止某类操作），属于产品决策：必须显式告知用户影响面，由用户拍板后才可实施。
- **数据库迁移兼容**：共享库的 schema 变更必须与**线上正在运行的旧版后端镜像**兼容（该库同时被 jd 后端与本地开发共用）——新增列（带默认值）、放宽约束等加法变更可以先行应用；删除/改名列、改类型、收紧约束必须等使用新 schema 的镜像部署后才可执行。应用迁移前先核对已提交版本查询的依赖面（老 SQL 是否有 `SELECT *`、是否引用被改对象）。「加法迁移先行、新镜像后到」是默认顺序，deploy 脚本的 `--migrate` 即为此设计。
- 后端遵循**六边形 / 整洁分层**：`domain` / `application` / `ports` / `adapters`。
- Go 管理端与移动管理 App 使用 `/api/v1/admin`，统一响应 `{ code, message, data }`，成功 `code = 0`。
- 小步修改，优先做**可验证**且范围清晰的变更，避免无关重构。

## AI 编程与代码可维护性

- 代码整洁度、模块边界和文件规模会直接影响后续 AI/Agent 修改质量；现有代码会被 AI 当作模式学习和上下文依据。
- 不要因为“AI 能写代码”而放松工程约束；长期维护的真实系统要优先保持职责清晰、命名一致、接口可信、验证可执行。
- 避免在同一个大文件里继续堆叠状态、接口调用、权限判断、表单校验、业务规则和响应组装。
- 不是按行数机械拆文件，但非声明式文件超过约 `600` 行要警惕，超过约 `1000` 行应优先评估是否拆分；`2000` 行以上通常对 AI 长期维护不友好。
- 非声明式文件通常指包含业务流程、状态变化、条件分支、接口调用或副作用的页面、service、handler、repository 等文件。
- 配置、路由表、类型定义、静态映射等声明式大文件可以接受，但必须保持分区清晰、命名稳定、修改点容易定位。
- 拆分优先按职责和变化原因，而不是为了缩短文件：常一起改的代码可以放一起，不常一起改的代码应拆开。
- 优先形成“小而高内聚”的文件：每个文件有清楚职责和可预测修改点；不要为了行数过度拆分，也不要在大文件里混放多个变化原因。
- 前端页面优先保持为展示与交互编排层；可复用状态、接口适配、表单规则、业务判断应视情况抽到 composable、service、utils、子组件或类型文件。
- 后端 handler 只做协议适配、鉴权入口、DTO 转换和响应组装；业务规则放在 `domain` / `application`，持久化细节放在 `adapters`。
- 修改大文件时采用“顺手小步拆分”：只抽离当前任务相关且边界清楚的一小块，避免借机大范围重构。
- 新增代码前先搜索是否已有同类函数、DTO、组件或 use case，避免 AI 生成重复实现。

## 子项目入口

- 小程序入口：`registration_system_mini/src/main.ts`、`src/pages.json`
- Go 配套管理端入口：`registration_system_backend_fe_go/src/main.tsx`、`src/router.tsx`
- 移动管理 App 入口：`registration_system_admin_app/lib/main.dart`
- Go 后端入口：`registration_system_go/cmd/api/main.go`、`internal/bootstrap/`

## 联动规则

- 新后端功能只写入 `registration_system_go/`；旧 Rust 后端 `registration_system_rs/` 已从工作区删除，任何任务都不要重建或修改它。核对旧实现时需要的话从 git 历史检出该目录只读查看，看完不要提交回来。
- 旧 Rust 链路的配套老管理端 `registration_system_backend_fe/` 同样已删除，两者都不再联动修改。
- 改 Go 后端时，联动检查对接 Go 的管理端：`registration_system_backend_fe_go/src/api/`；小程序已对接 Go，用户端接口变更需同时检查 `registration_system_mini/src/api/`。
- `registration_system_mini/` 是唯一的小程序代码库；**H5-only 页面不要加进 uni-app 项目**，统一放到 `registration_system_h5/`（见项目表）。小程序内打开 H5 页面走 web-view 嵌页（`registration_system_mini/src/utils/webview.ts` 的 `navigateToWebView`），登录态用一次性 code 兑换协议（签发 `POST /api/v1/app/auth/webview-codes`、兑换 `POST /api/v1/app/auth/webview-codes/exchange`，桥接参数 `webview_code`/`webview_identity_kind`/`webview_identity_team_id`）——`registration_system_h5/` 创建时必须实现同一套协议，细节见 `registration_system_mini/AGENTS.md` 的「web-view 嵌入 H5」一节。
- **缠观（独立项目 `../chanlun`）对接**：缠观 H5 通过既有一次性 code 协议登录——其后端以 `webview_code` 调 `POST /api/v1/app/auth/webview-codes/exchange` 换 JWT、再读 `GET /api/v1/app/users/me` 建立自己的会话；需要登录时在 web-view 内跳回小程序 `pages/chanlun/index`，微信外则调 `POST /api/v1/app/mini-links/chanlun` 获取 URL Link。改动这三个接口或落地页参数时须同步检查缠观。
- 改管理端或小程序页面时，确认接口字段与后端 DTO / JSON 实际返回一致。
- 涉及认证、活动、球队、球员、账单等核心领域时，优先沿用既有命名与模块边界，不要把业务规则塞进页面层或 handler。
- 后端数据结构变更时注意 legacy 迁移工具（`registration_system_go/scripts/migrate-legacy.sh`、`cmd/migratelegacydb`）与集成测试基建（`internal/testsupport`，每用例独立 schema）是否需要同步调整。

## 常见工作顺序

1. 先定位业务发生在哪个子项目（后端 / 管理端 / 小程序 / 移动 App）。
2. 再确认是否涉及跨项目联动（参考上方「联动规则」对应链路）。
3. 最后在对应子项目内执行最小必要修改和验证。

## 质量要求

- Go 后端提交前执行：`gofmt -w .`、本次修改涉及的单元测试（使用 `go test -race`）、`go vet ./...`、`go build -o /tmp/registration-system-go-api ./cmd/api`。集成测试最多只跑本次修改涉及的用例；未涉及集成测试时只跑相关单元测试，不默认执行全量集成测试。
- 后端集成测试**直连线上测试库**跑（用户约定，不另建本地库）：`TEST_DATABASE_URL` 配在 `registration_system_go/.env`（通常与 `DATABASE_URL` 同库），`make test` 已自动加载 .env。testsupport 为每个用例创建独立随机 schema 并自动 DROP，不会读写业务表；禁止在集成测试里向业务表写入数据。
- Rust 参考后端已从工作区删除，不再有任何验证要求
- Go 配套管理端提交前建议执行：`bun run type-check`、`bun run lint`、`bun run build`
- 小程序验证按改动类型分层（用户于 2026-12-07 明确）：
  - **纯样式 / 静态资源 / 文案微调**（只改 `<style>`、配色、间距、字号、图片/SVG 资源或纯文案，不动 `.ts` 逻辑与组件 props/emit）：跳过 `bun run type-check` 与单测，也不单独先跑 `build:mp-weixin`（直接走 `mp:release` / `mp:release:dev` 内置构建与组件/分包校验）；
  - **改动 `.ts` 逻辑、接口字段、组件 props/emit、路由或新增/移动组件**：执行 `bun run type-check`（已开增量缓存，约 5 秒）与本次涉及的定点单测（不跑全量 `bun test`）；
  - **准备发 `robot=2` 体验版/提审前或改动双端共享核心流程**：执行完整验证（`bun run type-check` + 相关单测，涉及 H5 时补跑 `bun run build:h5`）。
- 移动管理 App 提交前执行：`dart format lib test`、`flutter analyze`、`flutter test`、必要时 `flutter build apk --debug`
- Android App 后续版本完成后，交付包括上传到开发主页 `http://172.16.60.233/` 供下载，并提供每版 release notes；沿用“抢票助手 Android”的最新版本、历史版本和发布信息展示方式。具体发布步骤与更新说明约定见 `registration_system_admin_app/README.md` 的「开发主页下载交付」。
- 如因环境、依赖、耗时或任务范围原因未运行相关验证命令，必须在最终回复中说明未验证项和原因。
- TDD 规则：后端业务逻辑、仓储、路由等行为变更需要优先考虑 TDD 或补充后端测试；前端不要求每次按 TDD 开发，页面、样式、交互和小程序 UI 变更通常以类型检查、构建和人工/模拟器验证为主。
- 前端测试策略：不要为了普通前端改动机械新增单元测试或静态断言；只有涉及路由、接口调用、权限、数据提交、共享工具函数或关键业务状态变化时，才按风险补充必要测试。
- 前端纯视觉调整（颜色、边框、间距、宽度、字号、圆角、阴影、对齐、遮挡修复等）不要求新增单元测试或静态断言，默认以类型检查、构建和人工/截图验证为准。

## 不要做的事

- 未经用户明确要求，不要大范围重构或随意调整目录结构。
- 不要编写会直接破坏生产数据的迁移、脚本或清库逻辑。
- 不要在回复或文档里暴露真实密钥、连接串、Token；只使用占位符。
- 仓库内未发现 `RTK.md`，不要继续引用一个不存在的文件作为前置依赖。
