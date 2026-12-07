# Mini Home & Detail Visual Assets v3

2026-12 微信小程序新版首页、约球大厅与比赛详情/海报共用视觉素材，统一上传至 `jd` 的 MinIO（`registration/static/home/visuals/v3/`），按内容 SHA256 前 24 位命名，只增不覆盖旧版本素材，**不打进小程序主包或分包**。

- 格式全部采用 **PNG / JPG**，确保微信小程序 Android / iOS 的 `<image>` 与 Canvas `drawImage` 均原生兼容，配合 `minioImageCache`（`minioImageSrc` / `resolveMinioImage`）永久本地缓存。
- 比赛列表默认封面直接复用既有的十张 `HOME_MATCH_THUMBNAIL_POOL`（`v1` 池）。
- 完整尺寸、哈希、公网 URL 与 HTTP 200 校验记录见 `catalog.json` 和 `upload-verification.json`。
- 代码引用集中维护于 `registration_system_mini/src/config/homeVisualAssets.ts` 的 `HOME_REDESIGN_VISUAL_ASSETS`。
