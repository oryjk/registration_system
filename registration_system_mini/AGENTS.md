# registration_system_mini — AGENTS

## 项目定位

微信小程序/H5 端，承载普通用户的报名、球队、活动、账单与个人中心相关流程。当前技术栈为 `uni-app + Vue 3 + TypeScript + Vite`。

本目录是唯一的用户端小程序代码库。**当前对接 Go 新后端**（验收环境 `https://oryjk.cn:82/mini-v3/`）；`mini-rust-backend-final` 标记最后一个对接 Rust 后端的基线，旧 Rust 后端代码目录已从工作区删除（git 历史可查）。

注意：Go 后端 notifications 模块已上线（站内通知 + 未读数 + 全部已读，余额不足/充值到账等事件会入库）；`src/stores/notificationCenter.ts` 的 `NOTIFICATION_SYNC_ENABLED` 已恢复为 `true`，底部 Tab 未读角标正常拉取。

## 常用命令

```bash
cd registration_system_mini
bun install
bun run dev              # 微信开发编译，连接 local233:18081
bun run dev:mp-weixin
bun run dev:mp-weixin:sync # Mac 自动同步远端提交并编译（local233 开发、push 后在 Mac 看效果）
bun run test:mp-sync      # 同步与进程退出的回归测试，使用临时 Git 仓库
bun run build:mp-weixin
bun run dev:h5
bun run build:h5
bun run type-check
bun run mp:preview -- --desc "预览说明"       # 只传预览版，生成 dist/preview-qrcode.jpg
bun run mp:release -- --desc "本次变更说明"   # 发布：构建 + 登记版本号 + miniprogram-ci 上传开发版本
```

微信开发编译（`dev`、`dev:mp-weixin`、`dev:mp-weixin:sync`）默认连接 `http://172.16.60.233:18081/api/v1/app`，可在 `.env.development.local` 通过 `VITE_MP_DEV_API_BASE_URL` 覆盖；Vite 仅对微信 development 编译替换 API 地址，H5 开发及正式发布继续使用各自原配置。

jd 环境（oryjk.cn:82）的 H5 构建由仓库根目录的 `deploy_jd_go_h5.sh` 一键完成（读取本目录 `.env.test`），不需要手动执行 `build:h5:acceptance`。

两机开发时在 local233 修改、提交并 push，Mac 运行 `dev:mp-weixin:sync`，微信开发者工具打开 Mac 仓库的 `dist/dev/mp-weixin`。默认每 10 秒同步当前分支的远端上游，可用 `-- --interval 5` 或 `MINI_SYNC_INTERVAL_SECONDS` 调整。只在整个仓库干净且可快进时更新；有本地修改、未跟踪文件或领先/分叉提交时暂停。小程序目录变化后重启编译，依赖文件变化后先安装依赖；分支/上游变化时退出。详细说明见 README 的「local233 开发、Mac 预览」。

`mp:preview` / `mp:release` 的前置条件（上传私钥、`.env.ci.local`）与上传后的版本号收尾见下方「微信小程序发布」一节。

## 微信小程序发布（mp-weixin 上传）

发布小程序用一条命令（Git 发布门禁 + 构建 + 登记版本号 + miniprogram-ci 上传）：

```bash
bun run mp:release -- --desc "本次变更说明"           # robot=1：日常开发版
bun run mp:release -- --robot 2 --desc "体验版说明"    # robot=2：体验版专用线
bun run mp:preview -- --desc "预览说明"               # 只传预览版，生成 dist/preview-qrcode.jpg
```

**Bun 统一执行（与 jd 服务部署不同）**：使用 `scripts/mini-release.mjs` 编排 Git 发布门禁、版本登记、Vite/uni-app 编译、组件与 API 校验、miniprogram-ci 上传，不再混用 Node 运行脚本。正式 `mp:release` 前必须满足：当前分支为 `main`、工作区干净、本地 `HEAD` 已 push 且与刷新后的 `origin/main` 完全一致；脚本会硬校验，任一条件不满足即拒绝上传。当前已在 Mac 的 Bun 1.3.10 验证；本机具备 `.env.ci.local` 和上传私钥时可直接运行上述命令。也可在家庭构建机上使用相同入口（需支持 `--no-env-file` 的 Bun）；push 代码后从本地触发：

```bash
ssh local109 "cd /home/wangrui/projects/registration_system_repo \
  && git pull --ff-only \
  && cd registration_system_mini \
  && export PATH=\$HOME/.local/bin:\$HOME/.bun/bin:\$PATH \
  && bun install \
  && bun run mp:release -- --desc '本次变更说明'"
```

（此处只发布微信小程序，不部署 Go/H5；`ssh out109` 现仍指向主域名，不能用来连接家庭机器。交互式登录家庭构建机时 PATH 已在 `.zshrc` 配好，无需 export。版本号登记以数据库为权威，本地/服务器交替构建结果一致。）

**robot 双轨约定**：
- `robot=1`（日常开发版，`bun run mp:release:dev -- --desc "..."` 或 `bun run mp:release -- --robot 1 --desc "..."`）：编译时自动注入 `VITE_MINI_REVIEW_BYPASS=true`，默认按**审核通过态开放全部功能与入口**（包括底栏悬浮 `+`、发起比赛/散人约球/创建球队等），方便真机全功能调试；不会影响体验版。
- `robot=2`（体验版/提审专用线，`bun run mp:release -- --robot 2 --desc "..."`）：强制 `VITE_MINI_REVIEW_BYPASS=false`，严格受服务端 `mini-review` 审核状态控制；首次用 robot=2 上传后在公众平台「版本管理 → 开发版本」点一次「选为体验版」，后续每次 robot=2 上传会自动更新体验版内容。

**Agent 默认上传机器人**（用户于 2026-11-04 明确）：Agent 修改本项目后默认使用 `bun run mp:release -- --robot 2 --desc "..."` 上传，除非用户特别指定其他机器人或说明不上传；脚本自身的默认值（robot=1）不变。

**上传备注（`--desc`）红线**（用户于 2026-12-19 明确）：微信公众平台版本备注对审核员可见，凡涉及审核态显隐或审核开关相关的上传，`--desc` 一律只写 `修复bug`，严禁包含“审核”“过审”“隐藏入口”“审核期间”等与审核相关的字样。

流程细节（统一入口 `scripts/mini-release.mjs`）：

1. 清理外层 `bun run` 可能提前注入的 `VITE_*` / `UNI_*` 变量，以 `NODE_ENV=production` 和显式 `.env.production` 重建子进程环境；所有子脚本使用 Bun 与 `--no-env-file`，编译命令固定 `--mode production`。小程序主备 API 依次使用 `https://oryjk.cn`、`https://backup.oryjk.cn:19443`、`https://home.oryjk.cn:18443`，H5 读取 `VITE_API_BASE_URL`。微信公众平台的 request 和 uploadFile 合法域名需包含三个 API 入口，静态资源仍使用 `https://oryjk.cn:18443`。
2. 统一入口显式调用 `scripts/sync-manifest-version.mjs`，不再依赖 package.json 的 prebuild 钩子，避免重复登记。向 Go 后端 mini-review 登记接口 `POST /mini-review/allocate` 申请版本号。**登记库（数据库）是唯一权威**：最新版本仍在审核中则**复用**，已出审核则在库内最大版本基础上 `+0.0.1` 并标记审核中；仅当库内无任何记录时才以本地 manifest 为起点。本地 manifest 不参与后续分配（多台构建机结果一致），删库重置后版本号随库回落。若服务端返回的新版本导致 `src/manifest.json` / `src/config/generatedMiniProgramVersion.ts` 发生变化，`mp:release` 会在上传前停止；必须提交并 push 这些版本文件后再次执行，第二次复用同一审核中版本才会继续构建和上传。
3. 构建 `dist/build/mp-weixin` 并执行组件注册检查，再读取编译后的 `config/apiBase.js`，核验主、备 API 的实际返回值与生产文件一致。发布校验仅接受公开域名的 HTTPS 地址。缺文件、地址不一致或任一步失败均中止。
4. `scripts/mini-ci.mjs` 在加载微信 SDK 前再次执行产物 API 校验；正式 upload 还会再次校验 Git 必须为 `main`、工作区干净且 `HEAD == origin/main`，因此直接调用底层脚本也不能绕过发布门禁。随后以 `manifest.json` 的 `versionName` 上传到微信后台（默认 robot=1，落在「版本管理 → 开发版本」）。`mp:preview` 只校验并上传已有生产产物，不构建、不登记版本。

验证入口：`MINI_REVIEW_SKIP=1 bun run build:mp-weixin` 只做生产构建与检查；`bun run verify:mp-release` 只校验现有产物且无远程调用；`bun run test:mp-release` 执行回归测试。正式 `mp:release` 始终设置 `MINI_REVIEW_SKIP=0`，避免离线验证留下的变量跳过远程登记。后续 Agent 不要再绕开统一入口自行拆分发布命令。

前置条件（缺失时脚本会明确报错）：

- 项目根 `private.<appid>.key`：微信公众平台「开发管理 → 开发设置 → 小程序代码上传」下载的私钥（已 git-ignore）；可用 `MINI_CI_PRIVATE_KEY_PATH` 覆盖路径。
- `.env.ci.local` 配置 `MINI_REVIEW_API_KEY`（git-ignore；从 jd 的 `/root/docker_data/registration-go-v3/backend.env` 同名键安全获取，不输出密钥）。纯本地离线构建可设 `MINI_REVIEW_SKIP=1` 跳过登记。

上传后的收尾：

- 上传产物是**开发版本**：验证用 `mp:preview` 的二维码或在公众平台设为体验版；对外正式发布需在微信公众平台提审通过后点发布，CLI 不做这一步。
- 若本次分配了新版本号，`src/manifest.json` 与 `src/config/generatedMiniProgramVersion.ts` 会被更新，需要单独提交（参考历史 chore：`allocate build version x.y.z via mini-review registry`）；版本被复用（仍审核中）时无文件变更。

## 关键目录

```text
src/
  api/           # 按业务域封装接口
  components/    # 通用组件
  config/        # 环境配置
  pages/         # 小程序页面（activities、teams、billing、user 等）
  static/        # 静态资源
  types/         # 类型定义
  utils/         # 请求、缓存、工具方法
```

更详细的小程序结构、页面拆分模式和重构优先级见 [`docs/mini-architecture.md`](docs/mini-architecture.md)。

视觉规范见 [`docs/mini-design-system.md`](docs/mini-design-system.md)（统一设计系统，组件在 `src/components/ui/`）：token 按 primitive / semantic / component 三层组织在 `src/styles/design-tokens.css`；结构 UI 必须引用 token，不在页面和共享壳层新增散落 hex；球衣/球队颜色等业务数据值与插画装饰色例外。

### 现行 UI 约束（新对话必读）

- 开始任何界面工作先读 [`docs/mini-design-system.md`](docs/mini-design-system.md)，这是 H5 / 小程序唯一现行视觉规范。当前为轻量赛事 UI（历史方案代号 D），Neo / Soft Neo 旧视觉规范已废止。
- **视觉图片资源红线（MinIO 统一托管，禁止塞进包内）**：除极小 UI 图标和 `tabBar` 原生图标外，背景图、插画、3D 图标、比赛封面、海报底图等视觉素材**一律上传 `jd` MinIO**（`registration/static/...` 内容哈希命名，只增不覆盖旧对象；素材清单记录在根目录 `docs/design-assets/`），集中配置于 `src/config/homeVisualAssets.ts`（走 `publicAssetOrigin`），页面 `<image>` 通过 `useMinioImages().minioImageSrc(...)`、Canvas 通过 `resolveMinioImage(...)` 读取本地永久缓存。**禁止将大图/插画放进 `src/static/` 或分包目录**，且本地包内**严禁使用 `.webp`**（安卓微信 `<image>` 不支持本地包 WebP，MinIO 视觉素材也优先使用 PNG/JPG 以兼顾 Android/iOS 与 Canvas）。
- 微信采用浅底、独立圆角卡片与柔和阴影：页面使用 `ui-card-page` / `page-surfaces.css`，外卡复用 `AppSurface` 或 `ui-card-panel/list` 及 `--ui-card-*`；卡内 `--ui-panel-*` 保持平面，不叠阴影。新增尺寸/颜色引用 `design-tokens.css`，H5 原样式通过条件编译隔离。
- 微信固定**鲜活草坪绿（`#16b954`）**，不读取历史主题偏好、不提供主题切换入口或 setter；H5 的五套主题功能保留，不能因共享主题代码而恢复微信切换。
- 旧设计稿、基线 patch、迁移计划仅供追溯，不能覆盖现行规范；不要重新创建 `Neo*` / `D*` 风格组件、`components/neo` 或 `--neo-*`。命名按组件职责，主题与状态色通过 token 表达。
- 主任务卡与只读比赛卡要有主次；布局对齐、叠卡、头像横滑和头像预览的最新规则均见现行规范。不要从过期方案推断默认只显示 5 个头像或旧式展开交互。

## 入口与配置

- 入口文件：`src/main.ts`
- 页面声明：`src/pages.json`
- 环境文件：`.env.development`、`.env.production`

## web-view 嵌入 H5

小程序内嵌 H5 页面走通用嵌页 `src/pages/webview/index.vue`（不进 tabBar，系统导航栏显示 `title`）：

- 业务侧统一用 `src/utils/webview.ts` 的 `navigateToWebView(targetUrl, title?)` 打开，不要手拼 `/pages/webview/index` 路由。
- 目标 URL 受域名白名单限制（`match.oryjk.cn`，本地允许 `localhost`/`127.0.0.1`；微信 development 编译还放行当前配置的缠观开发服务器），白名单外在嵌页侧和工具侧都会被拦截。正式编译不放行局域网开发服务器。
- 登录态桥接用**一次性 code 换 token**（token 不进 URL / nginx 日志）：`navigateToWebView` 先调 `POST /auth/webview-codes` 签发 60s 一次性 code 拼进 URL query（`webview_code` 及身份选择参数）；H5 启动时 `src/main.ts` 调 `ingestWebViewAuthFromUrl()` 立即抹掉地址栏参数，再异步调 `POST /auth/webview-codes/exchange` 换正式 token 写入 `authStorage`；`appSession.ensureSessionReady` 开始前会 `await waitWebViewAuthIngest()` 等待兑换落地，避免误判游客态。兑换失败（code 过期/已用/网络异常）保持游客态。
- H5 端 web-view 由 uni-app 编译为 iframe。
- **H5-only 页面的归属**：后续专门跑在 H5 环境的页面（web-view 嵌页、微信内浏览器页面）不再加入本 uni-app 项目，统一放到独立项目 `registration_system_h5/`（规划待创建，纯 Web 技术栈，静态产物推送到 jd 服务器 nginx，经 `match.oryjk.cn` 对外服务）。该项目必须实现上述一次性 code 兑换协议（`webview_code`/`webview_identity_*` 参数 + 两个 `/auth/webview-codes*` 接口）作为登录态契约；本项目 `src/utils/webview.ts` 与 `src/main.ts` 里的桥接代码即为该协议的参考实现。
- **缠观（行情 H5）入口**：`src/pages/chanlun/index.vue` 是统一落地页（缠观 H5 内 `wx.miniProgram.redirectTo` 回跳、微信外 URL Link 都进这里），先 `ensureSessionReady` 完成默认登录，再 `navigateToWebView(..., { replace: true })` 打开 `src/config/chanlun.ts` 的缠观地址。微信 development 编译默认打开 local233 的 `http://172.16.60.233:5173/`，可用 `VITE_MP_DEV_CHANLUN_H5_URL` 覆盖；H5 沿用 `VITE_CHANLUN_H5_URL`；正式版访问 `https://match.oryjk.cn/chanlun/`（缠观 H5 已部署在 `jd`，后端位于 `peiqian:/data/chanlun`）。`path` 回跳参数只接受 `[A-Za-z0-9._=&-]`，与 Go `POST /mini-links/chanlun` 规则一致。「我的」页入口已于 2026-11-08 按用户要求暂时移除。该页仍注册在 `app.json` 中，审核员可直接打开（1.0.96 即因此被驳回，要求补「金融业-股票信息服务平台」类目），因此审核中（`useMiniReviewStatus().shouldHideCreationEntrances`，正式环境审核状态未知时同样视为审核中）不加载缠观，改为展示开发者微信二维码，导航标题为「联系开发者」；`pages.json` 中该页静态标题留空，不出现「缠观」字样。
- 微信侧前置条件（仓库外手动配置）：公众平台为小程序 `wx0b5cef0e7f1af280` 配置业务域名 `match.oryjk.cn`（443 端口 HTTPS，需 ICP 备案），校验文件需放到该域名根路径（jd 的 nginx-server 层操作）。
- **业务域名硬限制**：web-view 的 src 必须是 443 默认端口的 HTTPS（业务域名不能配端口，而服务器域名/request 合法域名可以）。因此验收环境现有的 `https://oryjk.cn:82/mini-v3/` 不能直接用于 web-view，`match.oryjk.cn` 的 443 入口需指向同一份 H5 静态文件，`:82` 入口保留给浏览器直连与 API。开发者工具勾选「不校验业务域名」可绕过该限制做本地调试。

## 协作约定

- **小程序需求默认仅修改微信小程序端**（2026-11-01 用户约定）：除非用户明确要求，否则不联动新增或改变 H5 界面与行为。共用页面、组件和逻辑的改动应通过条件编译或平台分支隔离；本次已完成的新手引导双端实现保持现状。
- 页面逻辑、接口封装、通用工具保持分层，不要把所有请求直接散落在页面里。
- **避免把小程序端写成管理后台式的大而全页面**；以最小页面改动完成需求。
- 修改大页面前，先按 [`docs/mini-architecture.md`](docs/mini-architecture.md) 判断是否应抽局部组件、`*Actions.ts` 或 `*State.ts`。
- 新增接口优先放入 `src/api/<domain>.ts`，并补充对应类型。
- 修改报名、球队、活动等核心流程时，确认字段与后端真实 JSON 一致。
- 切换 Go 接口时逐项核对路由、DTO、响应 envelope 和登录态，不要把 Rust 的 `{ success, message, data }` 假设带入 Go 的 `{ code, message, data }` 契约。
- 小程序环境差异较多，避免随意引入仅适用于 Web 的 API。
- 页面 SFC 默认只承担页面编排：生命周期、加载状态、页面级表单状态、导航和组件事件 wiring。
- 后端数据到页面展示模型的转换优先放在 `src/utils/viewModels.ts` 或页面局部 `*State.ts`，不要散落在模板里。
- 页面内 API 编排或提交动作较多时，优先抽到页面局部 `*Data.ts` / `*Actions.ts`，API 原子封装仍放在 `src/api/`。
- 页面专属组件放在 `src/pages/<domain>/components/`；只有稳定跨页面复用的组件才放进 `src/components/`。
- 非声明式页面或组件超过约 `600` 行要主动评估职责边界；超过约 `1000` 行应优先按“页面编排 / 局部组件 / actions / state”小步拆分。
- 拆组件时保持父页面拥有业务状态和异步流程，子组件通过明确 props/emits 接收数据和发出意图，避免子组件私自调用业务 API。
- 前端不要求每次按 TDD 开发；页面、样式、交互和小程序 UI 调整优先用类型检查、构建和模拟器/人工验证确认。
- 不要为了普通前端改动机械新增单元测试或静态断言；只有涉及路由、接口调用、数据提交、权限、关键组件接入、共享工具函数或业务状态变化时，才按风险补充必要测试。
- 前端纯视觉样式调整（颜色、边框、间距、宽度、字号、圆角、阴影等）不需要新增单元测试或静态断言；这类变更以截图/模拟器人工确认效果为准。

## 跨端约束（H5 与小程序兼容）

### 微信普通分包

- `src/pages.json` 目前配置 **21 个普通分包**（4 个 Tab 页 `home`/`activities`/`teams`/`user` 留在主包，其余全部业务/详情/球队/账单/通知/个人中心/webview/chanlun 子页均已独立分包，主包 `__APP__` 约 `1.35 MB`，远低于 2 MB 上限）。
- 分包根目录沿用现有目录，完整页面 URL 不变；不要为分包迁移页面路径，避免历史分享链接失效。
- 主包不能同步引用分包内的 JS、组件、样式或模板，分包之间也不能互相同步引用；公共依赖留在主包。新增跨模块共享代码时先检查它所属的包。
- 普通分包由 `pages.json.subPackages` 配置；`manifest.json` 的 `optimization.subPackages` 是另一个编译优化开关，不是普通分包的启用条件。
- `build:mp-weixin` 的组件注册检查会一并执行 `scripts/verify-mp-subpackages.mjs`，校验编译后页面存在、Tab 归属和静态跨包引用。已有产物可用 `bun run verify:mp-components` 重查；校验器测试使用 `bun test scripts/verify-mp-subpackages.test.mjs`。
- 页面配置测试使用 `src/test/registeredPages.ts` 展平主包和分包，不能只遍历顶层 `pages` 而漏掉分包页面。
- 本地文件字节数仅供比较；微信最终包体积以开发者工具或上传返回的数据为准。发布前用开发者工具/真机验证首次进入分包、分享直达比赛详情及返回 Tab。

本项目同时支持 H5 和微信小程序；小程序需求以微信端为开发与验收目标，H5 保持已有功能与兼容性，不默认同步功能改动。

- **统一使用 `uni.*` API**，不要直接调用 `wx.*`；`uni.*` 是 uni-app 的跨端封装，在 H5 和小程序里各有实现。
  - ✅ `uni.request`、`uni.getStorageSync`、`uni.navigateTo`、`uni.login`
  - ❌ `wx.request`、`wx.getStorageSync`、`wx.navigateTo`
- **禁止使用浏览器 DOM API**：不写 `document.*`、`window.*`、`localStorage`、`sessionStorage`、`querySelector` 等；存储统一用 `uni.getStorageSync` / `uni.setStorageSync`。
- **微信专属能力必须平台隔离**：`open-type="chooseAvatar"`、`open-type="getPhoneNumber"`、`wx.requestPayment` 等仅小程序可用，必须用条件编译 `<!-- #ifdef MP-WEIXIN -->` / `<!-- #ifndef MP-WEIXIN -->` 隔离，并提供 H5 降级路径或合理跳过。
- **CSS 避免小程序不友好的特性**：不用 `:hover` 伪类（用 `hover-class` 替代）；`position: fixed` 注意小程序导航栏差异；百分比高度需确保父容器有明确高度；统一使用 `rpx` 单位，不要混用 `px`、`vw`、`rem`。
- **运行时 Vue 组件必须直接从 `.vue` 文件导入**：例如 `import AppButton from "@/components/ui/AppButton.vue"`。不要通过 `@/components/ui` 这类 barrel 文件导入运行时组件；当前 uni-app 小程序编译器不会继续追踪二次导出，可能导致 WXML 已生成组件标签，但 JSON 遗漏 `usingComponents`，构建成功后组件仍无法渲染。类型和普通 TypeScript 函数可以继续通过 barrel 文件导入。
- **新增页面或功能后**，定期执行 `bun run build:mp-weixin` 确认小程序可编译，避免 H5 运行正常但小程序编译失败的问题积累。
- `build:mp-weixin` 会在编译后执行组件注册检查；若提示 `Unregistered mini-program components`，先核对对应 SFC 是否把运行时组件直接从 `.vue` 文件导入。

### mp-weixin 已踩坑的样式/布局陷阱（勿再犯）

小程序端 uni-app 组件编译为微信自定义组件，存在**宿主节点**与**样式隔离**（默认 `styleIsolation: isolated`），与 H5 行为不同。以下两类写法在 H5 正常、小程序里静默失效，已分别修过一次：

1. **不要用 `custom-class` + 父级 scoped 样式给子组件根节点做布局**。父级 scoped 选择器带父组件作用域 id（如 `.mine-current-team.data-v-xxx`），编译后该类落在子组件内部根 view 上，既没有父级作用域 id、又被组件样式隔离挡住，整条规则失效，布局退化为纵向堆叠。正确做法：布局类加在**自己模板内的包裹 view** 上；若子组件是 `AppSurface`，用 `flush` 去掉默认内边距后由内层 view 承载 padding/背景/flex。参考修复：`src/pages/user/components/MineTeamIdentityPanel.vue`（当前球队/我的球队卡片）。
2. **flex 行容器里，子组件宿主节点宽度会收缩为内容宽**，子组件内部的 `width: 100%`（如 `AppButton block`）相对收缩后的宿主计算，无法撑满容器，表现为按钮靠右、只有文字宽。正确做法：由 flex 容器侧解决——容器改 `flex-direction: column` + `align-items: stretch`，让 flex 布局算法直接拉伸宿主节点。参考修复：`src/components/ui/StickyActionBar.vue` 的 `__actions`。

通用原则：**H5 显示正常不代表小程序正常**，凡涉及跨组件的宽度/布局样式（`width:100%`、flex 对齐、custom-class），必须在 mp-weixin 端实际验证。若需批量排查存量问题，可全局搜索 `custom-class=` 落在 `src/components/ui/*` 组件上的用法。

## 验证建议（按改动类型分层，2026-12-07 约定）

- **纯样式 / 静态资源 / 文案微调**（只改 `<style>`、颜色、间距、字号、SVG/图片 URL 或纯文案，未修改 `.ts` 逻辑、路由或组件 props/emit）：
  - 跳过 `bun run type-check` 与单测；
  - 不要在 `mp:release` 之前额外先跑 `bun run build:mp-weixin`（`mp:release` 自身已经包含生产编译及组件/分包/API 校验，避免重复编译两遍）。
- **逻辑 / 接口 / 组件接口 / 路由改动**（改了 `.ts`、状态、API、props/emit、或新增/移动页面与组件）：
  - 提交前执行 `bun run type-check`（已启用增量缓存 `node_modules/.vue-tsc.tsbuildinfo`，热检查约 5 秒）和本次涉及的**定点单测**（如 `bun test src/pages/<domain>/__tests__`，不要默认跑全量 `bun test`）。
- **全量编译与完整体检时机**：
  - `mp:release` / `mp:release:dev` 每次向微信上传都会自动执行一次生产全量编译（`uni build -p mp-weixin`，生成微信 CI 必需的完整产物）；不上传且仅改样式时无需手动全量编译；
  - 仅在明确改动 H5 分支或双端共享核心逻辑时补跑 `bun run build:h5`；
  - 准备上传 `robot=2` 体验版 / 提审正式版前，统一跑一次 `bun run type-check` + 相关单测做收口体检。
- 前端不按 TDD 方式开发；页面、样式、交互、小程序 UI 调整不要求先写测试，仅在路由、接口、权限、数据提交、共享逻辑或关键业务状态变化时按风险补测试。

## 不要做的事

- 不要提交真实小程序密钥、AppSecret、生产域名配置。
- 不要在单次任务里顺手重写整套页面风格或路由结构。

<!-- open-wot agent instructions start -->
## Wot UI Agent Instructions

Before generating or modifying wot-ui component code, read the project Skill at `.agents/skills/wot-ui-v2/SKILL.md` and query the configured `wot-ui` MCP server for version-accurate APIs and examples.

<!-- open-wot agent instructions end -->
