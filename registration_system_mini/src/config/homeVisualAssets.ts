import { publicAssetOrigin } from "./publicAssetOrigin";

/** 微信首页及相关引导页复用的压缩素材；MinIO 按内容哈希命名，图片不进包。 */
export const HOME_VISUAL_ASSETS = {
  hero: `${publicAssetOrigin}/registration/static/home/visuals/v1/65166cb99b1a5d860e8fff7f.webp`,
  actionCover: `${publicAssetOrigin}/registration/static/home/visuals/v2/f9e0e0030d00c71f3197a943.webp`,
  createTeam: `${publicAssetOrigin}/registration/static/home/visuals/v1/26de9fb699849290c0cd2d0e.webp`,
  joinTeam: `${publicAssetOrigin}/registration/static/home/visuals/v1/bfecb31f2565177d39156546.webp`,
  findGame: `${publicAssetOrigin}/registration/static/home/visuals/v1/be2a00dd2bb3702ef0173336.webp`,
  venueMap: `${publicAssetOrigin}/registration/static/home/visuals/v2/aec3a53afbd0535f68d01361.webp`,
} as const;

/** 2026-12 新版微信端首页、约球大厅与比赛详情/海报视觉素材（v3，PNG/JPG，MinIO 内容哈希永久缓存，不进包）。 */
export const HOME_REDESIGN_VISUAL_ASSETS = {
  heroBg: `${publicAssetOrigin}/registration/static/home/visuals/v3/26b749cf545e903c130afa5b.jpg`,
  posterBg: `${publicAssetOrigin}/registration/static/home/visuals/v3/5cbf7dc22588ebaeca360e65.jpg`,
  homeBanner: `${publicAssetOrigin}/registration/static/home/visuals/v3/0928c03905304f76c9e7eeaf.jpg`,
  mysteryShield: `${publicAssetOrigin}/registration/static/home/visuals/v3/7ced9a7c830dcfe409817279.png`,
  quickBgPurple: `${publicAssetOrigin}/registration/static/home/visuals/v3/5d93110fac2e94afafbd1da9.png`,
  quickBgBlue: `${publicAssetOrigin}/registration/static/home/visuals/v3/c28cd81a2b31b2daed26f77a.png`,
  quickBgGreen: `${publicAssetOrigin}/registration/static/home/visuals/v3/c9302fabb985e91c477045d3.png`,
  findGame: `${publicAssetOrigin}/registration/static/home/visuals/v3/2795b2d7b52cd7eba853e1aa.png`,
  venueMap: `${publicAssetOrigin}/registration/static/home/visuals/v3/0767d36bd3c90b2a647f4d54.png`,
  createTeam: `${publicAssetOrigin}/registration/static/home/visuals/v3/eaef089a821f1343107f8267.png`,
  tabWave: `${publicAssetOrigin}/registration/static/home/visuals/v3/994f8608cb957cf6e698c542.png`,
} as const;

/** 十张默认比赛缩略图；保持顺序稳定，比赛 ID 决定分配结果。 */
export const HOME_MATCH_THUMBNAIL_POOL: readonly string[] = [
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/dc6e57d71e217a48fcf0e228.webp`, // pitch-dusk
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/4d56ae087de77ab3bb3dccc5.webp`, // ball-turf
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/c5e5625bf912d1a3c3f28e1b.webp`, // goal-night
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/5e6f6994a7efb3f8dceed254.webp`, // pitch-aerial
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/781a9e2bfb6c106c11747547.webp`, // boots-ball
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/822a78bb840eb324c71ee82d.webp`, // corner-flag
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/87534dfdc933064ac21e3e8a.webp`, // kickoff
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/93c682c72bf9f18e8473dd99.webp`, // net-detail
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/e064bf4c9374e4e7719da910.webp`, // training-cones
  `${publicAssetOrigin}/registration/match-covers/default-pool/v1/6dac0eaac83f6565dc18ca08.webp`, // pitch-morning
];
