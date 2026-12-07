import {
  exportCanvas2DToTempFile,
  fitText,
  loadCanvas2DImage,
  queryCanvas2DNode,
  type MatchShareCanvas2DNode,
  type MatchShareCanvasImage,
  type ShareCardImageInfo,
} from "./matchShareCardCompose";
import {
  buildHeroKitDisplay,
  formatHeroDateLabel,
  formatHeroTimeRange,
  resolveDisplayOpponentName,
} from "./detailRedesignState";
import { HOME_REDESIGN_VISUAL_ASSETS } from "@/config/homeVisualAssets";
import type { AppMatchPublicationMode } from "@/types/match";
import { getMatchPublicationModeLabel } from "@/utils/matchPublicationMode";

const posterBgAsset = HOME_REDESIGN_VISUAL_ASSETS.posterBg;
const heroBgAsset = HOME_REDESIGN_VISUAL_ASSETS.heroBg;
const mysteryShieldAsset = HOME_REDESIGN_VISUAL_ASSETS.mysteryShield;

export const MATCH_FULL_POSTER_WIDTH = 750;
export const MATCH_FULL_POSTER_HEIGHT = 680;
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
  miniCodeUrl?: string;
}

interface LoadedCanvasImg {
  image: MatchShareCanvasImage;
  width: number;
  height: number;
}

const FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
const NUM_FONT_FAMILY = "'DIN Alternate', 'Helvetica Neue', 'Arial Narrow', -apple-system, sans-serif";

const GOLD_BOKEH_DOTS: ReadonlyArray<{ x: number; y: number; r: number; a: number }> = [
  { x: 118, y: 114, r: 2.4, a: 0.62 },
  { x: 636, y: 96, r: 2.8, a: 0.56 },
  { x: 214, y: 168, r: 1.7, a: 0.48 },
  { x: 546, y: 158, r: 2.1, a: 0.58 },
  { x: 92, y: 444, r: 2.4, a: 0.44 },
  { x: 662, y: 428, r: 1.9, a: 0.52 },
  { x: 308, y: 88, r: 1.5, a: 0.42 },
  { x: 452, y: 106, r: 2.0, a: 0.48 },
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

function drawDefaultTeamShield(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, isAway: boolean) {
  const w = 122;
  const h = 138;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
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
  ctx.strokeStyle = "#f2ce80";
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

function drawEmptyVenueCrest(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  drawRoundRectPath(ctx, cx - 60, cy - 60, 120, 120, 28);
  ctx.fillStyle = "rgba(255, 250, 240, 0.07)";
  ctx.fill();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = "rgba(242, 206, 128, 0.45)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(248, 232, 196, 0.82)";
  ctx.font = `600 42px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", cx, cy + 2);
  ctx.restore();
}

function drawKitPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  summary: string,
  dots: string[],
  maxWidth: number,
) {
  const displayDots = dots.slice(0, 2);
  const dotBlockW = displayDots.length > 0 ? displayDots.length * 14 + 6 : 0;
  const fitted = fitText(ctx, summary, maxWidth - 26 - dotBlockW, 17, 14, 500);
  ctx.font = `500 ${fitted.size}px ${FONT_FAMILY}`;
  const textW = Math.min(maxWidth - 26 - dotBlockW, ctx.measureText(fitted.text).width);
  const pillW = Math.min(maxWidth, textW + dotBlockW + 28);
  const pillH = 32;
  const px = cx - pillW / 2;
  const py = cy - pillH / 2;

  ctx.save();
  drawRoundRectPath(ctx, px, py, pillW, pillH, 16);
  ctx.fillStyle = "rgba(255, 250, 240, 0.08)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(242, 206, 128, 0.24)";
  ctx.stroke();

  let cursorX = cx - (textW + dotBlockW) / 2;
  for (const hex of displayDots) {
    ctx.beginPath();
    ctx.arc(cursorX + 5, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.stroke();
    cursorX += 14;
  }
  if (displayDots.length > 0) cursorX += 6;

  ctx.fillStyle = "rgba(248, 234, 202, 0.88)";
  ctx.font = `500 ${fitted.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(fitted.text, cursorX, cy + 0.5);
  ctx.restore();
}

function drawGoldMiniCodeBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  miniCodeImage: LoadedCanvasImg | null,
) {
  const innerR = outerR - 5.5;

  // 外层香槟金光环
  ctx.save();
  ctx.shadowColor = "rgba(242, 206, 128, 0.42)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 2;
  const ringGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  ringGrad.addColorStop(0, "#fbe6b0");
  ringGrad.addColorStop(0.5, "#b8852c");
  ringGrad.addColorStop(1, "#fbe6b0");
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
    ctx.strokeStyle = i % 5 === 0 ? "#b8852c" : "#111827";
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
  ctx.fillStyle = "#f7df9d";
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
        // 远端图下载失败时直接放弃；本地静态路径可继续尝试交由 canvas.createImage 解码。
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
 * 合成「欧冠黑金荣耀」全幅足球比赛海报（750×680，无底部白色块，无冗余 VS）：
 * 足球夜场球门绿茵底图 + 双层细金礼宾边框 + 鎏金标题 + 透明队徽悬浮与队服色 +
 * 中央金属香槟金大号开赛时刻/比分（零顶部裁切）+ 底部黑金磨砂信息卡与金环真实小程序码。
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

  const [customBg, posterBg, fallbackHeroBg, homeLogo, awayLogo, mysteryShield, miniCode] = await Promise.all([
    tryLoadCanvasImg(canvas, input.customBgImageUrl, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, posterBgAsset, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, heroBgAsset, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, input.homeTeamLogoUrl, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, input.awayTeamLogoUrl, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, mysteryShieldAsset, loadImage, isCurrent),
    tryLoadCanvasImg(canvas, input.miniCodeUrl, loadImage, isCurrent),
  ]);
  if (!isCurrent()) throw new Error("海报内容已更新");

  const W = MATCH_FULL_POSTER_WIDTH;
  const H = MATCH_FULL_POSTER_HEIGHT;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // 1. 黑金足球夜场底图（优先自定义背景 -> 专属球门绿茵底图 -> 默认夜场底图）
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, "#090a10");
  baseGrad.addColorStop(1, "#07090e");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  const backdrop = customBg || posterBg || fallbackHeroBg;
  if (backdrop) {
    drawCoverImage(ctx, backdrop, 0, 0, W, H, 0.5);
  }

  // 轻柔黑金压暗与顶/侧光晕（刻意保留下中区球门与绿茵草皮亮度）
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(8, 9, 16, 0.62)");
  shade.addColorStop(0.42, "rgba(10, 10, 18, 0.24)");
  shade.addColorStop(0.64, "rgba(8, 10, 14, 0.16)");
  shade.addColorStop(1, "rgba(8, 8, 14, 0.78)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  drawRadialGlow(ctx, W / 2, 74, 290, "rgba(246, 206, 122, 0.22)", "rgba(212, 162, 76, 0.06)");

  // 细微金色微光粒子
  for (const dot of GOLD_BOKEH_DOTS) {
    ctx.save();
    ctx.fillStyle = `rgba(247, 220, 148, ${dot.a})`;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. 双层香槟金礼宾细边框
  ctx.save();
  drawRoundRectPath(ctx, 16, 16, W - 32, H - 32, 22);
  ctx.strokeStyle = "rgba(238, 200, 125, 0.42)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawRoundRectPath(ctx, 22, 22, W - 44, H - 44, 17);
  ctx.strokeStyle = "rgba(238, 200, 125, 0.16)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // 3. 顶部金翼眉标（未完赛突出「邀 请 卡」仪式感，已完赛切换「赛 后 战 报」）+ 金属香槟金渐变比赛标题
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

  const leftWingGrad = ctx.createLinearGradient(leftWingEnd - wingLen, 54, leftWingEnd, 54);
  leftWingGrad.addColorStop(0, "rgba(232, 198, 124, 0)");
  leftWingGrad.addColorStop(1, "#e8c67c");
  ctx.strokeStyle = leftWingGrad;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(leftWingEnd - wingLen, 54);
  ctx.lineTo(leftWingEnd, 54);
  ctx.stroke();

  const rightWingGrad = ctx.createLinearGradient(rightWingStart, 54, rightWingStart + wingLen, 54);
  rightWingGrad.addColorStop(0, "#e8c67c");
  rightWingGrad.addColorStop(1, "rgba(232, 198, 124, 0)");
  ctx.strokeStyle = rightWingGrad;
  ctx.beginPath();
  ctx.moveTo(rightWingStart, 54);
  ctx.lineTo(rightWingStart + wingLen, 54);
  ctx.stroke();

  ctx.fillStyle = "#f3d796";
  ctx.fillText(kickerText, W / 2, 54);
  ctx.restore();

  const titleText = input.name.trim() || "比赛报名";
  const fittedTitle = fitText(ctx, titleText, W - 110, 34, 24, 700);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  const titleGrad = ctx.createLinearGradient(0, 74, 0, 120);
  titleGrad.addColorStop(0, "#fffdf5");
  titleGrad.addColorStop(0.58, "#f5d896");
  titleGrad.addColorStop(1, "#c99a44");
  ctx.fillStyle = titleGrad;
  ctx.font = `700 ${fittedTitle.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fittedTitle.text, W / 2, 98);
  ctx.restore();

  // 4. 中部记分牌与悬浮透明队徽（已移除冗余 VS，居中下留出球门呼吸区）
  const dateLabel = formatHeroDateLabel(input.startTime);
  const timeRange = formatHeroTimeRange(input.startTime, input.endTime, input.clockLabel) || input.clockLabel || "待定";
  const feeShort = (input.feeLabel || "线下 AA").split(" · ")[0] || "线下 AA";
  const modeLabel = input.publicationMode ? getMatchPublicationModeLabel(input.publicationMode) : "";
  const score = input.recordedScore;

  const drawMetallicClock = (text: string, centerY: number, fontSize: number, scaleX: number) => {
    ctx.save();
    ctx.translate(W / 2, centerY);
    ctx.scale(scaleX, 1);
    ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    const clockGrad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
    clockGrad.addColorStop(0, "#ffffff");
    clockGrad.addColorStop(0.46, "#fff4d6");
    clockGrad.addColorStop(1, "#e5b962");
    ctx.fillStyle = clockGrad;
    ctx.font = `700 ${fontSize}px ${NUM_FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  const drawCenterGoldPill = (text: string, cy: number) => {
    const fitted = fitText(ctx, text, 232, 17, 14, 600);
    ctx.font = `600 ${fitted.size}px ${FONT_FAMILY}`;
    const textW = Math.min(232, ctx.measureText(fitted.text).width);
    const pillW = Math.min(256, textW + 38);
    const pillH = 36;
    ctx.save();
    drawRoundRectPath(ctx, W / 2 - pillW / 2, cy - pillH / 2, pillW, pillH, 18);
    ctx.fillStyle = "rgba(242, 206, 128, 0.14)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(242, 206, 128, 0.56)";
    ctx.stroke();
    ctx.fillStyle = "#fae3a8";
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
    const homeKit = buildHeroKitDisplay({
      shirt: input.homeShirtColor,
      shorts: input.homeShortsColor,
      socks: input.homeSocksColor,
    });
    const awayKit = buildHeroKitDisplay({
      shirt: input.awayShirtColor,
      shorts: input.awayShortsColor,
      socks: input.awaySocksColor,
    });

    const leftX = 140;
    const rightX = W - 140;
    const crestY = 246;

    // 队徽背后柔光晕
    drawRadialGlow(ctx, leftX, crestY, 84, "rgba(245, 206, 120, 0.30)", "rgba(245, 206, 120, 0.06)");
    drawRadialGlow(ctx, rightX, crestY, 84, "rgba(114, 214, 255, 0.24)", "rgba(114, 152, 255, 0.06)");

    // 左主队徽（透明 PNG 直接悬浮，无人工白圆框）
    if (homeLogo) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.62)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;
      drawAspectFitImage(ctx, homeLogo, leftX, crestY, 134, 134);
      ctx.restore();
    } else {
      drawDefaultTeamShield(ctx, leftX, crestY, homeName, false);
    }

    // 右客队徽（无队徽时默认展示欧冠风格「神秘之师」盾徽）
    if (awayLogo) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.62)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;
      drawAspectFitImage(ctx, awayLogo, rightX, crestY, 134, 134);
      ctx.restore();
    } else if (input.isAwayEmpty) {
      drawEmptyVenueCrest(ctx, rightX, crestY);
    } else if (mysteryShield) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.62)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;
      drawAspectFitImage(ctx, mysteryShield, rightX, crestY, 122, 138);
      ctx.restore();
    } else {
      drawDefaultTeamShield(ctx, rightX, crestY, awayName, true);
    }

    // 队名与黑金球衣胶囊
    const fittedHome = fitText(ctx, homeName, 210, 32, 22, 700);
    const fittedAway = fitText(ctx, awayName, 210, 32, 22, 700);
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#fffaf0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${fittedHome.size}px ${FONT_FAMILY}`;
    ctx.fillText(fittedHome.text, leftX, 344);
    ctx.font = `700 ${fittedAway.size}px ${FONT_FAMILY}`;
    ctx.fillText(fittedAway.text, rightX, 344);
    ctx.restore();

    drawKitPill(ctx, leftX, 386, homeKit.summary, homeKit.dots, 206);
    drawKitPill(
      ctx,
      rightX,
      386,
      input.isAwayEmpty ? "可带队报名" : awayKit.summary,
      input.isAwayEmpty ? [] : awayKit.dots,
      206,
    );

    // 中央日期 + 鎏金大号开赛时刻/比分 + 金边状态胶囊（无 VS，留出底部球门视野）
    ctx.save();
    ctx.fillStyle = "rgba(248, 232, 196, 0.94)";
    ctx.font = `600 22px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fitText(ctx, dateLabel, 240, 22, 18, 600).text, W / 2, 206);
    ctx.restore();

    drawMetallicClock(score ? `${score.host} : ${score.away}` : input.clockLabel || "待定", 282, 94, 0.90);

    const centerPillText = score
      ? `已完赛 · ${input.clockLabel} 开赛`
      : modeLabel
        ? `${modeLabel} · ${feeShort}`
        : feeShort;
    drawCenterGoldPill(centerPillText, 366);
  } else {
    ctx.save();
    ctx.fillStyle = "rgba(248, 232, 196, 0.94)";
    ctx.font = `600 24px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(dateLabel, W / 2, 198);
    ctx.restore();

    drawMetallicClock(score ? `${score.host} : ${score.away}` : input.clockLabel || "待定", 282, 108, 0.92);
    drawCenterGoldPill(score ? `已完赛 · ${input.clockLabel} 开赛` : `散人约球 · ${feeShort}`, 370);
  }

  // 5. 底部黑金磨砂信息卡片（让上方 y=396..498 完整露出夜场球门与草皮线）
  const footX = 40;
  const footY = 500;
  const footW = W - 80;
  const footH = 142;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  drawRoundRectPath(ctx, footX, footY, footW, footH, 22);
  const footGrad = ctx.createLinearGradient(footX, footY, footX + footW, footY + footH);
  footGrad.addColorStop(0, "rgba(18, 18, 28, 0.80)");
  footGrad.addColorStop(1, "rgba(10, 11, 18, 0.88)");
  ctx.fillStyle = footGrad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundRectPath(ctx, footX, footY, footW, footH, 22);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(238, 200, 125, 0.36)";
  ctx.stroke();

  // 卡片顶部细微反光高光
  ctx.strokeStyle = "rgba(255, 242, 204, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(footX + 22, footY + 1);
  ctx.lineTo(footX + footW - 22, footY + 1);
  ctx.stroke();
  ctx.restore();

  // 卡片左侧：香槟金地理定位图标 + 球场名 + 时间/人制/模式 + 扫码引导
  const leftTextX = footX + 28;
  const maxTextW = 468;

  const pinX = leftTextX + 10;
  const pinY = footY + 36;
  ctx.save();
  ctx.shadowColor = "rgba(242, 206, 128, 0.55)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#f2ce80";
  ctx.beginPath();
  ctx.arc(pinX, pinY - 3, 8.5, Math.PI, 0, false);
  ctx.quadraticCurveTo(pinX + 8.5, pinY + 5, pinX, pinY + 13);
  ctx.quadraticCurveTo(pinX - 8.5, pinY + 5, pinX - 8.5, pinY - 3);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(pinX, pinY - 3, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#12131c";
  ctx.fill();
  ctx.restore();

  const rawAddr = input.location.trim() || "球场地址待定";
  const fittedAddr = fitText(ctx, rawAddr, maxTextW - 28, 25, 19, 700);
  ctx.save();
  ctx.fillStyle = "#fffdf7";
  ctx.font = `700 ${fittedAddr.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(fittedAddr.text, leftTextX + 26, footY + 38);

  const metaParts = [timeRange, formatText, modeLabel || feeShort].filter(Boolean);
  const metaLine = metaParts.join("  ·  ");
  const fittedMeta = fitText(ctx, metaLine, maxTextW, 18, 15, 500);
  ctx.fillStyle = "rgba(238, 215, 168, 0.84)";
  ctx.font = `500 ${fittedMeta.size}px ${FONT_FAMILY}`;
  ctx.fillText(fittedMeta.text, leftTextX, footY + 78);

  const scanTip = score ? "长按识别右侧小程序码 · 直达本场战报" : "长按识别右侧小程序码 · 查收本场邀请";
  const fittedTip = fitText(ctx, scanTip, maxTextW, 15, 13, 500);
  ctx.fillStyle = "rgba(242, 206, 128, 0.68)";
  ctx.font = `500 ${fittedTip.size}px ${FONT_FAMILY}`;
  ctx.fillText(fittedTip.text, leftTextX, footY + 112);
  ctx.restore();

  // 6. 卡片右侧：香槟金光环真实比赛小程序码
  drawGoldMiniCodeBadge(ctx, footX + footW - 76, footY + footH / 2, 56, miniCode);

  return exportCanvas2DToTempFile(canvas, isCurrent);
}
