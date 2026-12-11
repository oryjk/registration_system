import {
  buildTeamKitView,
  drawShirtIcon,
  drawShortsIcon,
  drawSocksIcon,
  exportCanvas2DToTempFile,
  fitText,
  loadCanvas2DImage,
  queryCanvas2DNode,
  type MatchShareCanvas2DNode,
  type MatchShareCanvasImage,
  type MatchShareKitPiece,
  type ShareCardImageInfo,
} from "./matchShareCardCompose";
import {
  formatHeroDateLabel,
  formatHeroTimeRange,
  resolveDisplayOpponentName,
} from "./detailRedesignState";
import {
  isBuiltinPosterPresetId,
  resolveMatchPosterTheme,
  type MatchPosterPresetId,
  type MatchPosterTheme,
} from "./matchPosterPresets";
import { drawWarmupPosterLayout } from "./matchPosterWarmupLayout";
import { HOME_REDESIGN_VISUAL_ASSETS } from "@/config/homeVisualAssets";
import type { AppMatchPublicationMode } from "@/types/match";
import { getMatchPublicationModeLabel } from "@/utils/matchPublicationMode";

const heroBgAsset = HOME_REDESIGN_VISUAL_ASSETS.heroBg;
const mysteryShieldAsset = HOME_REDESIGN_VISUAL_ASSETS.mysteryShield;

export const MATCH_FULL_POSTER_WIDTH = 750;
export const MATCH_FULL_POSTER_HEIGHT = 680;
export const MATCH_POSTER_SHARE_WIDTH = 850;
export const MATCH_POSTER_SHARE_HEIGHT = 680;
export const MATCH_FULL_POSTER_CANVAS_ID = "match-full-poster-canvas";

export interface MatchFullPosterInput {
  matchId?: string;
  name: string;
  publicationMode?: AppMatchPublicationMode | null;
  playersPerTeam?: number | null;
  homeTeamLabel: string;
  homeTeamLogoUrl?: string;
  homeShirtColor?: string | null;
  homeShortsColor?: string | null;
  homeSocksColor?: string | null;
  awayTeamLabel: string;
  awayTeamLogoUrl?: string;
  awayShirtColor?: string | null;
  awayShortsColor?: string | null;
  awaySocksColor?: string | null;
  isAwayEmpty?: boolean;
  startTime?: string | null;
  endTime?: string | null;
  clockLabel: string;
  location: string;
  feeLabel: string;
  isPickupMatch?: boolean;
  recordedScore?: { host: number; away: number } | null;
  customBgImageUrl?: string;
  /** 选择的预置背景主题；未传时若有 customBgImageUrl 则优先自定义背景，否则默认欧冠黑金。 */
  presetId?: MatchPosterPresetId;
  miniCodeUrl?: string;
  /** 输出画幅：poster 为 750×680 邀请卡海报，share54 为 850×680（5:4）微信转发卡片（背景全出血、画面居中不裁切）。 */
  outputAspect?: "poster" | "share54";
}

interface LoadedCanvasImg {
  image: MatchShareCanvasImage;
  width: number;
  height: number;
}

const FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
// 避免 iOS 上 DIN Alternate 仅含 Bold 字重导致时刻数字偏粗，优先使用标准细/常规无衬线体。
const NUM_FONT_FAMILY = "'Helvetica Neue', 'PingFang SC', -apple-system, BlinkMacSystemFont, sans-serif";

const BOKEH_DOTS: ReadonlyArray<{ x: number; y: number; r: number; a: number }> = [
  { x: 118, y: 114, r: 2.4, a: 0.56 },
  { x: 636, y: 96, r: 2.8, a: 0.50 },
  { x: 214, y: 168, r: 1.7, a: 0.44 },
  { x: 546, y: 158, r: 2.1, a: 0.52 },
  { x: 92, y: 444, r: 2.4, a: 0.40 },
  { x: 662, y: 428, r: 1.9, a: 0.46 },
  { x: 308, y: 88, r: 1.5, a: 0.38 },
  { x: 452, y: 106, r: 2.0, a: 0.42 },
];

function drawRoundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: LoadedCanvasImg,
  x: number,
  y: number,
  w: number,
  h: number,
  verticalAnchor = 0.5,
) {
  if (!img.width || !img.height) return;
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) * verticalAnchor;
  ctx.drawImage(img.image as unknown as CanvasImageSource, sx, sy, sw, sh, x, y, w, h);
}

function drawAspectFitImage(
  ctx: CanvasRenderingContext2D,
  img: LoadedCanvasImg,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
) {
  if (!img.width || !img.height) return;
  const scale = Math.min(maxW / img.width, maxH / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img.image as unknown as CanvasImageSource, cx - dw / 2, cy - dh / 2, dw, dh);
}

function drawRadialGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  innerColor: string,
  midColor: string,
) {
  if (typeof ctx.createRadialGradient !== "function") return;
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.54, midColor);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDefaultTeamShield(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  label: string,
  isAway: boolean,
  accentStroke: string,
) {
  const w = 122;
  const h = 138;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(x + w, y + 22);
  ctx.lineTo(x + w, y + 72);
  ctx.quadraticCurveTo(x + w, y + 116, cx, y + h);
  ctx.quadraticCurveTo(x, y + 116, x, y + 72);
  ctx.lineTo(x, y + 22);
  ctx.closePath();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (isAway) {
    grad.addColorStop(0, "#1d4ed8");
    grad.addColorStop(1, "#0f172a");
  } else {
    grad.addColorStop(0, "#15803d");
    grad.addColorStop(1, "#0f3d2e");
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accentStroke;
  ctx.stroke();

  const shortText = Array.from(label.trim()).slice(0, 2).join("") || (isAway ? "客" : "主");
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = "#fffaf0";
  ctx.font = `700 ${shortText.length > 1 ? 36 : 44}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(shortText, cx, cy + 2);
  ctx.restore();
}

function drawEmptyVenueCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  theme: MatchPosterTheme,
) {
  ctx.save();
  drawRoundRectPath(ctx, cx - 60, cy - 60, 120, 120, 28);
  ctx.fillStyle = theme.tone === "light" ? "rgba(255, 255, 255, 0.72)" : "rgba(255, 250, 240, 0.08)";
  ctx.fill();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = theme.frameOuterColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = theme.teamNameColor;
  ctx.font = `600 42px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", cx, cy + 2);
  ctx.restore();
}

/**
 * 队名下方装备胶囊：以独立矢量「球衣 + 球裤（+ 球袜）」图标 + 完整紧凑配色文案展示，
 * 彻底避免小圆点丢失球裤色、深色裤子隐身或 3 件套文案截断。
 */
function drawKitPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  summary: string,
  iconPieces: readonly MatchShareKitPiece[],
  maxWidth: number,
  theme: MatchPosterTheme,
) {
  const iconCount = iconPieces.length;
  const compactSummary = iconCount >= 3 ? summary.replace(/\s*·\s*/g, "·") : summary;
  const iconSize = iconCount >= 3 ? 16 : 18;
  const iconGap = iconCount >= 3 ? 3 : 4;
  const iconBlockW = iconCount > 0 ? iconCount * iconSize + (iconCount - 1) * iconGap + 6 : 0;
  const horizontalPad = 20;
  const maxTextW = Math.max(64, maxWidth - horizontalPad - iconBlockW);
  const fitted = fitText(ctx, compactSummary, maxTextW, iconCount >= 3 ? 14 : 16, 12, 600);
  ctx.font = `600 ${fitted.size}px ${FONT_FAMILY}`;
  const textW = Math.min(maxTextW, ctx.measureText(fitted.text).width);
  const pillW = Math.min(maxWidth, textW + iconBlockW + horizontalPad);
  const pillH = 34;
  const px = cx - pillW / 2;
  const py = cy - pillH / 2;

  ctx.save();
  drawRoundRectPath(ctx, px, py, pillW, pillH, 17);
  ctx.fillStyle = theme.kitPillBg;
  ctx.fill();
  ctx.lineWidth = theme.tone === "light" ? 1.4 : 1;
  ctx.strokeStyle = theme.kitPillBorder;
  ctx.stroke();

  let cursorX = cx - (textW + iconBlockW) / 2;
  for (let i = 0; i < iconPieces.length; i++) {
    const piece = iconPieces[i]!;
    const ix = cursorX + iconSize / 2;
    if (piece.kind === "shirt") {
      drawShirtIcon(ctx, ix, cy, iconSize, piece.swatch);
    } else if (piece.kind === "shorts") {
      drawShortsIcon(ctx, ix, cy + 0.5, iconSize * 0.94, piece.swatch);
    } else if (piece.kind === "socks") {
      drawSocksIcon(ctx, ix, cy + 0.5, iconSize * 0.94, piece.swatch);
    }
    cursorX += iconSize + (i < iconPieces.length - 1 ? iconGap : 6);
  }

  ctx.fillStyle = theme.kitPillText;
  ctx.font = `600 ${fitted.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(fitted.text, cursorX, cy + 0.5);
  ctx.restore();
}

function drawThemedMiniCodeBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  miniCodeImage: LoadedCanvasImg | null,
  theme: MatchPosterTheme,
) {
  const innerR = outerR - 5.5;

  ctx.save();
  ctx.shadowColor = theme.qrShadow;
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 3;
  const ringGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  ringGrad.addColorStop(0, theme.qrRing[0]);
  ringGrad.addColorStop(0.5, theme.qrRing[1]);
  ringGrad.addColorStop(1, theme.qrRing[2]);
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();
  ctx.restore();

  // 纯白圆形底盘（保证微信扫码高对比识别）
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  if (miniCodeImage) {
    ctx.beginPath();
    ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
    ctx.clip();
    drawAspectFitImage(ctx, miniCodeImage, cx, cy, (innerR - 1) * 2, (innerR - 1) * 2);
    ctx.restore();
    return;
  }

  // 兜底占位码（仅游客或离线接口异常时降级）
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const inner = innerR * (i % 3 === 0 ? 0.5 : 0.6);
    const outer = innerR * (i % 2 === 0 ? 0.88 : 0.78);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.lineWidth = i % 3 === 0 ? 3.8 : 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = i % 5 === 0 ? theme.qrAccent : "#111827";
    ctx.stroke();
  }
  const eyes: Array<[number, number]> = [
    [-0.44, -0.44],
    [0.44, -0.44],
    [-0.44, 0.44],
  ];
  for (const [dx, dy] of eyes) {
    const ex = cx + dx * innerR;
    const ey = cy + dy * innerR;
    ctx.beginPath();
    ctx.arc(ex, ey, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "#111827";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = "#16a34a";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, innerR * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = "#111827";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 16px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("约球", cx, cy + 1);
  ctx.restore();
}

async function tryLoadCanvasImg(
  canvas: MatchShareCanvas2DNode,
  src: string | undefined,
  loadImage: (url: string) => Promise<ShareCardImageInfo>,
  isCurrent: () => boolean,
): Promise<LoadedCanvasImg | null> {
  const normalized = (src ?? "").trim();
  if (!normalized) return null;
  try {
    let resolvedPath = normalized;
    let fallbackWidth = 0;
    let fallbackHeight = 0;
    if (!normalized.startsWith("data:")) {
      try {
        const info = await loadImage(normalized);
        if (!isCurrent()) return null;
        if (info?.path) {
          resolvedPath = info.path;
          fallbackWidth = info.width;
          fallbackHeight = info.height;
        }
      } catch {
        if (/^https?:\/\//i.test(normalized)) return null;
      }
    }
    const image = await loadCanvas2DImage(canvas, resolvedPath);
    if (!isCurrent()) return null;
    const width = image.width || fallbackWidth;
    const height = image.height || fallbackHeight;
    if (width > 0 && height > 0) {
      return { image, width, height };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * 合成全幅足球比赛邀请卡（750×680，支持 10 套暗/亮预置主题 + 队长自定义底图）：
 * MinIO 球场/动漫/国风底图 + 双层主题边框 + 队徽与矢量球衣/球裤/球袜图标 +
 * 中央大号开赛时刻/比分 + 底部自适应磨砂信息卡与真实小程序码。
 */
export async function composeMatchFullPoster(
  canvasId: string,
  pageInstance: unknown,
  input: MatchFullPosterInput,
  loadImage: (src: string) => Promise<ShareCardImageInfo>,
  isCurrent: () => boolean = () => true,
): Promise<string> {
  if (!isCurrent()) throw new Error("海报内容已更新");

  const canvas = await queryCanvas2DNode(canvasId, pageInstance);
  if (!isCurrent()) throw new Error("海报内容已更新");

  const explicitBuiltin = isBuiltinPosterPresetId(input.presetId);
  const theme = resolveMatchPosterTheme(input.presetId);
  const preferCustomBg = !explicitBuiltin && Boolean(input.customBgImageUrl?.trim());

  const [customBg, presetBg, fallbackHeroBg, homeLogo, awayLogo, mysteryShield, miniCode] = await Promise.all([
    preferCustomBg ? tryLoadCanvasImg(canvas, input.customBgImageUrl, loadImage, isCurrent) : Promise.resolve(null),
    tryLoadCanvasImg(canvas, theme.bgUrl, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, heroBgAsset, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, input.homeTeamLogoUrl, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, input.awayTeamLogoUrl, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, mysteryShieldAsset, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, input.miniCodeUrl, loadImage, isCurrent),
  ]);
  if (!isCurrent()) throw new Error("海报内容已更新");

  const W = MATCH_FULL_POSTER_WIDTH;
  const H = MATCH_FULL_POSTER_HEIGHT;
  const isShare54 = input.outputAspect === "share54";
  const canvasW = isShare54 ? MATCH_POSTER_SHARE_WIDTH : W;
  const canvasH = isShare54 ? MATCH_POSTER_SHARE_HEIGHT : H;
  const offsetX = Math.round((canvasW - W) / 2);

  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");

  // 1. 主题底色与背景图（全出血铺满整个输出画幅）
  const baseGrad = ctx.createLinearGradient(0, 0, 0, canvasH);
  baseGrad.addColorStop(0, theme.baseBg[0]);
  baseGrad.addColorStop(1, theme.baseBg[1]);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const backdrop = (preferCustomBg ? customBg : null) || presetBg || fallbackHeroBg;
  if (backdrop) {
    if (theme.layout === "warmup" && !preferCustomBg && isShare54 && offsetX > 0) {
      // 商业预热底图按 750×680 精准留白：在 850×680（5:4 微信转发卡片）上居中 1:1 绘主画幅，
      // 左右各 50px 用边缘镜像自然延展全出血，保证双白卡、足球与底部小程序码零裁剪、零错位。
      const stripSrcW = Math.min(backdrop.width * 0.12, Math.max(1, Math.round((offsetX / W) * backdrop.width)));
      ctx.save();
      ctx.translate(offsetX, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(
        backdrop.image as unknown as CanvasImageSource,
        0,
        0,
        stripSrcW,
        backdrop.height,
        0,
        0,
        offsetX + 1,
        canvasH,
      );
      ctx.restore();

      ctx.save();
      ctx.translate(offsetX + W, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(
        backdrop.image as unknown as CanvasImageSource,
        backdrop.width - stripSrcW,
        0,
        stripSrcW,
        backdrop.height,
        -offsetX - 1,
        0,
        offsetX + 1,
        canvasH,
      );
      ctx.restore();

      drawCoverImage(ctx, backdrop, offsetX, 0, W, H, 0.5);
    } else {
      drawCoverImage(ctx, backdrop, 0, 0, canvasW, canvasH, 0.5);
    }
  }

  // 主题自适应压暗/柔光遮罩
  const shade = ctx.createLinearGradient(0, 0, 0, canvasH);
  for (const [stop, color] of theme.shadeStops) {
    shade.addColorStop(stop, color);
  }
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, canvasW, canvasH);

  if (theme.topGlow) {
    drawRadialGlow(ctx, canvasW / 2, 74, 290, theme.topGlow[0], theme.topGlow[1]);
  }

  if (offsetX > 0) {
    ctx.save();
    ctx.translate(offsetX, 0);
  }

  if (theme.showBokeh) {
    for (const dot of BOKEH_DOTS) {
      ctx.save();
      ctx.fillStyle = `rgba(${theme.bokehColor}, ${dot.a})`;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 1.5 若命中独立「对阵预热」赛事横幅版式（且未使用自定义背景），走专属绘制分支后直接导出
  if (theme.layout === "warmup" && !preferCustomBg) {
    drawWarmupPosterLayout({
      ctx,
      width: W,
      height: H,
      theme,
      name: input.name,
      publicationMode: input.publicationMode,
      playersPerTeam: input.playersPerTeam,
      homeTeamLabel: input.homeTeamLabel,
      homeShirtColor: input.homeShirtColor,
      homeShortsColor: input.homeShortsColor,
      homeSocksColor: input.homeSocksColor,
      awayTeamLabel: input.awayTeamLabel,
      awayShirtColor: input.awayShirtColor,
      awayShortsColor: input.awayShortsColor,
      awaySocksColor: input.awaySocksColor,
      isAwayEmpty: input.isAwayEmpty,
      startTime: input.startTime,
      clockLabel: input.clockLabel,
      location: input.location,
      feeLabel: input.feeLabel,
      isPickupMatch: input.isPickupMatch,
      recordedScore: input.recordedScore,
      homeLogo,
      awayLogo,
      mysteryShield,
      miniCode,
      drawDefaultShield: (cx, cy, label, isAway, accent) =>
        drawDefaultTeamShield(ctx, cx, cy, label, isAway, accent),
      drawEmptyCrest: (cx, cy) => drawEmptyVenueCrest(ctx, cx, cy, theme),
      drawMiniCode: (cx, cy, outerR) => drawThemedMiniCodeBadge(ctx, cx, cy, outerR, miniCode, theme),
    });

    if (offsetX > 0) {
      ctx.restore();
    }
    return exportCanvas2DToTempFile(canvas, isCurrent, canvasW, canvasH);
  }

  // 2. 全出血画面（不绘制外圈边框，保持通透大气的球场海报观感）

  // 3. 顶部双翼眉标 + 比赛标题
  const formatText = input.playersPerTeam && input.playersPerTeam > 0 ? `${input.playersPerTeam}人制` : "";
  const headerTag = input.recordedScore ? "赛 后 战 报" : "邀 请 卡";
  const kickerText = formatText
    ? `${headerTag}  ·  ${formatText}`
    : input.isPickupMatch
      ? `${headerTag}  ·  散人约球`
      : headerTag;
  ctx.save();
  ctx.font = `700 17px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const kickerW = Math.min(340, ctx.measureText(kickerText).width);
  const wingLen = 72;
  const wingGap = 16;
  const leftWingEnd = W / 2 - kickerW / 2 - wingGap;
  const rightWingStart = W / 2 + kickerW / 2 + wingGap;

  const leftWingGrad = ctx.createLinearGradient(leftWingEnd - wingLen, 52, leftWingEnd, 52);
  leftWingGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
  leftWingGrad.addColorStop(1, theme.wingLeft);
  ctx.strokeStyle = leftWingGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftWingEnd - wingLen, 52);
  ctx.lineTo(leftWingEnd, 52);
  ctx.stroke();

  const rightWingGrad = ctx.createLinearGradient(rightWingStart, 52, rightWingStart + wingLen, 52);
  rightWingGrad.addColorStop(0, theme.wingRight);
  rightWingGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.strokeStyle = rightWingGrad;
  ctx.beginPath();
  ctx.moveTo(rightWingStart, 52);
  ctx.lineTo(rightWingStart + wingLen, 52);
  ctx.stroke();

  ctx.shadowColor = theme.kickerShadow;
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = theme.kickerColor;
  ctx.fillText(kickerText, W / 2, 52);
  ctx.restore();

  const titleText = input.name.trim() || "比赛报名";
  const fittedTitle = fitText(ctx, titleText, W - 110, 34, 24, 700);
  ctx.save();
  ctx.font = `700 ${fittedTitle.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (theme.titleStroke && typeof ctx.strokeText === "function") {
    ctx.lineJoin = "round";
    ctx.lineWidth = theme.titleStroke.width;
    ctx.strokeStyle = theme.titleStroke.color;
    ctx.strokeText(fittedTitle.text, W / 2, 96);
  }
  ctx.shadowColor = theme.titleShadow;
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  const titleGrad = ctx.createLinearGradient(0, 72, 0, 118);
  titleGrad.addColorStop(0, theme.titleStops[0]);
  titleGrad.addColorStop(0.58, theme.titleStops[1]);
  titleGrad.addColorStop(1, theme.titleStops[2]);
  ctx.fillStyle = titleGrad;
  ctx.fillText(fittedTitle.text, W / 2, 96);
  ctx.restore();

  // 4. 中部记分牌与悬浮透明队徽
  const dateLabel = formatHeroDateLabel(input.startTime);
  const timeRange = formatHeroTimeRange(input.startTime, input.endTime, input.clockLabel) || input.clockLabel || "待定";
  const feeShort = (input.feeLabel || "线下 AA").split(" · ")[0] || "线下 AA";
  const modeLabel = input.publicationMode ? getMatchPublicationModeLabel(input.publicationMode) : "";
  const score = input.recordedScore;
  const boardOffsetY = theme.boardOffsetY;
  const centerOffsetY = theme.centerOffsetY;

  const drawDateLabel = (text: string, cy: number, fontSize: number) => {
    const fitted = fitText(ctx, text, 240, fontSize, 17, 500);
    ctx.save();
    ctx.font = `500 ${fitted.size}px ${FONT_FAMILY}`;
    if (theme.datePillBg) {
      const textW = Math.min(232, ctx.measureText(fitted.text).width);
      const pw = textW + 28;
      const ph = 30;
      drawRoundRectPath(ctx, W / 2 - pw / 2, cy - ph / 2, pw, ph, 15);
      ctx.fillStyle = theme.datePillBg;
      ctx.fill();
    }
    ctx.shadowColor = theme.dateShadow;
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = theme.dateColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fitted.text, W / 2, cy + 0.5);
    ctx.restore();
  };

  const drawClockNumber = (text: string, centerY: number, fontSize: number, scaleX: number) => {
    ctx.save();
    ctx.translate(W / 2, centerY);
    ctx.scale(scaleX, 1);
    ctx.font = `400 ${fontSize}px ${NUM_FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (theme.clockStroke && typeof ctx.strokeText === "function") {
      ctx.lineJoin = "round";
      ctx.lineWidth = theme.clockStroke.width;
      ctx.strokeStyle = theme.clockStroke.color;
      ctx.shadowColor = theme.clockShadow;
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.strokeText(text, 0, 0);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    } else {
      ctx.shadowColor = theme.clockShadow;
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
    }
    const clockGrad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
    clockGrad.addColorStop(0, theme.clockStops[0]);
    clockGrad.addColorStop(0.48, theme.clockStops[1]);
    clockGrad.addColorStop(1, theme.clockStops[2]);
    ctx.fillStyle = clockGrad;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  const drawCenterStatusPill = (text: string, cy: number) => {
    const fitted = fitText(ctx, text, 232, 16, 13, 600);
    ctx.font = `600 ${fitted.size}px ${FONT_FAMILY}`;
    const textW = Math.min(232, ctx.measureText(fitted.text).width);
    const pillW = Math.min(256, textW + 36);
    const pillH = 34;
    ctx.save();
    drawRoundRectPath(ctx, W / 2 - pillW / 2, cy - pillH / 2, pillW, pillH, 17);
    ctx.fillStyle = theme.statusPillBg;
    ctx.fill();
    ctx.lineWidth = theme.tone === "light" ? 1.5 : 1;
    ctx.strokeStyle = theme.statusPillBorder;
    ctx.stroke();
    ctx.fillStyle = theme.statusPillText;
    ctx.font = `600 ${fitted.size}px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fitted.text, W / 2, cy + 0.5);
    ctx.restore();
  };

  if (!input.isPickupMatch) {
    const homeName = input.homeTeamLabel.trim() || "主队";
    const awayName = resolveDisplayOpponentName({
      rawOpponentName: input.awayTeamLabel,
      publicationMode: input.publicationMode,
      isEmptyVenueSide: input.isAwayEmpty,
    });
    const homeKit = buildTeamKitView(input.homeShirtColor, input.homeShortsColor, input.homeSocksColor);
    const awayKit = buildTeamKitView(input.awayShirtColor, input.awayShortsColor, input.awaySocksColor);

    const leftX = 140;
    const rightX = W - 140;
    const crestY = 242 + boardOffsetY;

    drawRadialGlow(ctx, leftX, crestY, 84, theme.haloHome[0], theme.haloHome[1]);
    drawRadialGlow(ctx, rightX, crestY, 84, theme.haloAway[0], theme.haloAway[1]);

    const crestShadowColor = theme.tone === "light" ? "rgba(15, 23, 42, 0.28)" : "rgba(0, 0, 0, 0.62)";
    if (homeLogo) {
      ctx.save();
      ctx.shadowColor = crestShadowColor;
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      drawAspectFitImage(ctx, homeLogo, leftX, crestY, 134, 134);
      ctx.restore();
    } else {
      drawDefaultTeamShield(ctx, leftX, crestY, homeName, false, theme.accentColor);
    }

    if (awayLogo) {
      ctx.save();
      ctx.shadowColor = crestShadowColor;
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      drawAspectFitImage(ctx, awayLogo, rightX, crestY, 134, 134);
      ctx.restore();
    } else if (input.isAwayEmpty) {
      drawEmptyVenueCrest(ctx, rightX, crestY, theme);
    } else if (mysteryShield) {
      ctx.save();
      ctx.shadowColor = crestShadowColor;
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      drawAspectFitImage(ctx, mysteryShield, rightX, crestY, 122, 138);
      ctx.restore();
    } else {
      drawDefaultTeamShield(ctx, rightX, crestY, awayName, true, theme.accentColor);
    }

    // 队名与矢量球衣/球裤/球袜胶囊
    const fittedHome = fitText(ctx, homeName, 214, 31, 22, 700);
    const fittedAway = fitText(ctx, awayName, 214, 31, 22, 700);
    const teamNameY = 338 + boardOffsetY;
    const kitPillY = 380 + boardOffsetY;
    ctx.save();
    ctx.shadowColor = theme.teamNameShadow;
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = theme.tone === "light" ? 2 : 4;
    ctx.fillStyle = theme.teamNameColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${fittedHome.size}px ${FONT_FAMILY}`;
    ctx.fillText(fittedHome.text, leftX, teamNameY);
    ctx.font = `700 ${fittedAway.size}px ${FONT_FAMILY}`;
    ctx.fillText(fittedAway.text, rightX, teamNameY);
    ctx.restore();

    drawKitPill(ctx, leftX, kitPillY, homeKit.summaryText, homeKit.iconPieces, 240, theme);
    drawKitPill(
      ctx,
      rightX,
      kitPillY,
      input.isAwayEmpty ? "可带队报名" : awayKit.summaryText,
      input.isAwayEmpty ? [] : awayKit.iconPieces,
      240,
      theme,
    );

    drawDateLabel(dateLabel, 202 + centerOffsetY, 21);
    drawClockNumber(score ? `${score.host} : ${score.away}` : input.clockLabel || "待定", 276 + centerOffsetY, 92, 0.88);

    const centerPillText = score
      ? `已完赛 · ${input.clockLabel} 开赛`
      : modeLabel
        ? `${modeLabel} · ${feeShort}`
        : feeShort;
    drawCenterStatusPill(centerPillText, 356 + centerOffsetY);
  } else {
    drawDateLabel(dateLabel, 196 + centerOffsetY, 23);
    drawClockNumber(score ? `${score.host} : ${score.away}` : input.clockLabel || "待定", 278 + centerOffsetY, 104, 0.90);
    drawCenterStatusPill(score ? `已完赛 · ${input.clockLabel} 开赛` : `散人约球 · ${feeShort}`, 362 + centerOffsetY);
  }

  // 5. 底部主题自适应磨砂信息卡片
  const footX = 40;
  const footH = theme.footerCompact ? 134 : 142;
  const footY = H - 36 - footH;
  const footW = W - 80;

  ctx.save();
  ctx.shadowColor = theme.footerShadow;
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  drawRoundRectPath(ctx, footX, footY, footW, footH, 22);
  const footGrad = ctx.createLinearGradient(footX, footY, footX + footW, footY + footH);
  footGrad.addColorStop(0, theme.footerBg[0]);
  footGrad.addColorStop(1, theme.footerBg[1]);
  ctx.fillStyle = footGrad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundRectPath(ctx, footX, footY, footW, footH, 22);
  ctx.lineWidth = theme.tone === "light" ? 1.6 : 1.2;
  ctx.strokeStyle = theme.footerBorder;
  ctx.stroke();

  ctx.strokeStyle = theme.footerHighlight;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(footX + 22, footY + 1);
  ctx.lineTo(footX + footW - 22, footY + 1);
  ctx.stroke();
  ctx.restore();

  // 卡片左侧：地理定位图标 + 球场名 + 时间/人制/模式 + 扫码引导
  const leftTextX = footX + 28;
  const maxTextW = 468;
  const row1Y = footY + Math.round(footH * 0.27);
  const row2Y = footY + Math.round(footH * 0.55);
  const row3Y = footY + Math.round(footH * 0.80);

  const pinX = leftTextX + 10;
  const pinY = row1Y - 2;
  ctx.save();
  ctx.shadowColor = theme.pinShadow;
  ctx.shadowBlur = 10;
  ctx.fillStyle = theme.pinFill;
  ctx.beginPath();
  ctx.arc(pinX, pinY - 3, 8.5, Math.PI, 0, false);
  ctx.quadraticCurveTo(pinX + 8.5, pinY + 5, pinX, pinY + 13);
  ctx.quadraticCurveTo(pinX - 8.5, pinY + 5, pinX - 8.5, pinY - 3);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(pinX, pinY - 3, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = theme.pinDot;
  ctx.fill();
  ctx.restore();

  const rawAddr = input.location.trim() || "球场地址待定";
  const fittedAddr = fitText(ctx, rawAddr, maxTextW - 28, 25, 19, 700);
  ctx.save();
  ctx.fillStyle = theme.venueColor;
  ctx.font = `700 ${fittedAddr.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(fittedAddr.text, leftTextX + 26, row1Y);

  const metaParts = [timeRange, formatText, modeLabel || feeShort].filter(Boolean);
  const metaLine = metaParts.join("  ·  ");
  const fittedMeta = fitText(ctx, metaLine, maxTextW, 18, 15, 500);
  ctx.fillStyle = theme.metaColor;
  ctx.font = `500 ${fittedMeta.size}px ${FONT_FAMILY}`;
  ctx.fillText(fittedMeta.text, leftTextX, row2Y);

  const scanTip = score ? "长按识别右侧小程序码 · 直达本场战报" : "长按识别右侧小程序码 · 查收本场邀请";
  const fittedTip = fitText(ctx, scanTip, maxTextW, 15, 13, 600);
  ctx.fillStyle = theme.scanTipColor;
  ctx.font = `600 ${fittedTip.size}px ${FONT_FAMILY}`;
  ctx.fillText(fittedTip.text, leftTextX, row3Y);
  ctx.restore();

  // 6. 卡片右侧：主题光环真实比赛小程序码
  drawThemedMiniCodeBadge(ctx, footX + footW - 76, footY + footH / 2, theme.footerCompact ? 53 : 56, miniCode, theme);

  if (offsetX > 0) {
    ctx.restore();
  }

  return exportCanvas2DToTempFile(canvas, isCurrent, canvasW, canvasH);
}
