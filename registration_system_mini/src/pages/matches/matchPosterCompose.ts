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

const heroBgAsset = HOME_REDESIGN_VISUAL_ASSETS.heroBg;
const mysteryShieldAsset = HOME_REDESIGN_VISUAL_ASSETS.mysteryShield;

export const MATCH_FULL_POSTER_WIDTH = 750;
export const MATCH_FULL_POSTER_HEIGHT = 680;
export const MATCH_FULL_POSTER_CANVAS_ID = "match-full-poster-canvas";

export interface MatchFullPosterInput {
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
  verticalAnchor = 0.45,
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

function drawDefaultTeamShield(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, isAway: boolean) {
  const w = 148;
  const h = 166;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(x + w, y + 25);
  ctx.lineTo(x + w, y + 86);
  ctx.quadraticCurveTo(x + w, y + 140, cx, y + h);
  ctx.quadraticCurveTo(x, y + 140, x, y + 86);
  ctx.lineTo(x, y + 25);
  ctx.closePath();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (isAway) {
    grad.addColorStop(0, "#1d4ed8");
    grad.addColorStop(1, "#1e3a8a");
  } else {
    grad.addColorStop(0, "#16b954");
    grad.addColorStop(1, "#0f766e");
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#fde047";
  ctx.stroke();

  const shortText = Array.from(label.trim()).slice(0, 2).join("") || (isAway ? "客" : "主");
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${shortText.length > 1 ? 42 : 52}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(shortText, cx, cy + 2);
  ctx.restore();
}

function drawEmptyVenueCrest(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  drawRoundRectPath(ctx, cx - 68, cy - 68, 136, 136, 32);
  ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
  ctx.fill();
  ctx.setLineDash([9, 7]);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.font = `600 44px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", cx, cy + 2);
  ctx.restore();
}

function drawMiniCodeBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  miniCodeImage: LoadedCanvasImg | null,
) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.36)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#e2e8f0";
  ctx.stroke();

  if (miniCodeImage) {
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.clip();
    drawCoverImage(ctx, miniCodeImage, cx - (r - 4), cy - (r - 4), (r - 4) * 2, (r - 4) * 2, 0.5);
    ctx.restore();
    return;
  }

  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const inner = r * (i % 3 === 0 ? 0.5 : 0.6);
    const outer = r * (i % 2 === 0 ? 0.88 : 0.78);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.lineWidth = i % 3 === 0 ? 4.2 : 2.8;
    ctx.lineCap = "round";
    ctx.strokeStyle = i % 5 === 0 ? "#5b6cf9" : "#1e1b4b";
    ctx.stroke();
  }
  const eyes: Array<[number, number]> = [
    [-0.46, -0.46],
    [0.46, -0.46],
    [-0.46, 0.46],
  ];
  for (const [dx, dy] of eyes) {
    const ex = cx + dx * r;
    const ey = cy + dy * r;
    ctx.beginPath();
    ctx.arc(ex, ey, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#1e1b4b";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = "#16b954";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = "#280a4e";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 18px ${FONT_FAMILY}`;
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
 * 合成全幅暗夜球场比赛海报（750×680，无底部白色块）：
 * 顶部单行标题 + 左右队徽（含「神秘之师」兜底）与队服色 + 中央超大开赛时刻/比分 + 左下白色球场胶囊与副信息 + 右下圆形小程序码。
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

  const [customBg, defaultBg, homeLogo, awayLogo, mysteryShield, miniCode] = await Promise.all([
    tryLoadCanvasImg(canvas, input.customBgImageUrl, loadImage, isCurrent),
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

  // 1. 全幅暗夜球场底图（无底部白色块）
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, "#14062b");
  baseGrad.addColorStop(1, "#0d041d");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  const backdrop = customBg || defaultBg;
  if (backdrop) {
    drawCoverImage(ctx, backdrop, 0, 0, W, H, 0.45);
  }

  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(10, 3, 22, 0.46)");
  shade.addColorStop(0.42, "rgba(14, 5, 32, 0.24)");
  shade.addColorStop(1, "rgba(8, 3, 18, 0.62)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // 2. 顶部单行标题（比赛名称 + 人制）
  const formatText = input.playersPerTeam && input.playersPerTeam > 0 ? `${input.playersPerTeam}人制` : "";
  const titleLine = formatText ? `${input.name.trim() || "比赛报名"}  ${formatText}` : input.name.trim() || "比赛报名";
  const fittedTitle = fitText(ctx, titleLine, W - 96, 34, 24, 600);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 ${fittedTitle.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fittedTitle.text, W / 2, 68);
  ctx.restore();

  // 3. 中部记分牌与队徽
  const dateLabel = formatHeroDateLabel(input.startTime);
  const timeRange = formatHeroTimeRange(input.startTime, input.endTime, input.clockLabel) || input.clockLabel || "待定";
  const score = input.recordedScore;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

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

    // 左主队徽
    if (homeLogo) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      drawAspectFitImage(ctx, homeLogo, 134, 248, 164, 164);
      ctx.restore();
    } else {
      drawDefaultTeamShield(ctx, 134, 248, homeName, false);
    }

    // 右客队徽（无队徽时默认展示「神秘之师」骑士盾徽）
    if (awayLogo) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      drawAspectFitImage(ctx, awayLogo, W - 134, 248, 164, 164);
      ctx.restore();
    } else if (input.isAwayEmpty) {
      drawEmptyVenueCrest(ctx, W - 134, 248);
    } else if (mysteryShield) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      drawAspectFitImage(ctx, mysteryShield, W - 134, 248, 156, 176);
      ctx.restore();
    } else {
      drawDefaultTeamShield(ctx, W - 134, 248, awayName, true);
    }

    // 队名与队服摘要
    const fittedHome = fitText(ctx, homeName, 224, 40, 26, 600);
    const fittedAway = fitText(ctx, awayName, 224, 40, 26, 600);
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 ${fittedHome.size}px ${FONT_FAMILY}`;
    ctx.fillText(fittedHome.text, 134, 376);
    ctx.font = `600 ${fittedAway.size}px ${FONT_FAMILY}`;
    ctx.fillText(fittedAway.text, W - 134, 376);

    ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
    ctx.font = `400 25px ${FONT_FAMILY}`;
    ctx.fillText(fitText(ctx, homeKit.summary, 218, 25, 20, 400).text, 134, 422);
    ctx.fillText(
      fitText(ctx, input.isAwayEmpty ? "可带队报名" : awayKit.summary, 218, 25, 20, 400).text,
      W - 134,
      422,
    );

    // 中央日期与超大开赛时间/比分
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 30px ${FONT_FAMILY}`;
    ctx.fillText(fitText(ctx, dateLabel, 248, 30, 22, 600).text, W / 2, 242);

    ctx.save();
    ctx.translate(W / 2, 334);
    ctx.scale(0.84, 1);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 94px ${NUM_FONT_FAMILY}`;
    ctx.fillText(score ? `${score.host} : ${score.away}` : input.clockLabel || "待定", 0, 0);
    ctx.restore();

    if (score) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.76)";
      ctx.font = `500 24px ${FONT_FAMILY}`;
      ctx.fillText(`已完赛 · ${input.clockLabel} 开赛`, W / 2, 396);
    }
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 34px ${FONT_FAMILY}`;
    ctx.fillText(dateLabel, W / 2, 224);

    ctx.save();
    ctx.translate(W / 2, 332);
    ctx.scale(0.86, 1);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 112px ${NUM_FONT_FAMILY}`;
    ctx.fillText(score ? `${score.host} : ${score.away}` : input.clockLabel || "待定", 0, 0);
    ctx.restore();

    ctx.fillStyle = "rgba(226, 232, 240, 0.82)";
    ctx.font = `500 26px ${FONT_FAMILY}`;
    ctx.fillText(score ? `已完赛 · ${input.clockLabel} 开赛` : "散人约球 · 欢迎报名", W / 2, 412);
  }

  // 4. 细分隔线
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(46, 474);
  ctx.lineTo(W - 46, 474);
  ctx.stroke();

  // 5. 左下白色地址胶囊
  const rawAddr = input.location.trim() || "球场地址待定";
  const fittedAddr = fitText(ctx, rawAddr, 400, 26, 20, 600);
  ctx.font = `600 ${fittedAddr.size}px ${FONT_FAMILY}`;
  const measuredAddrWidth = Math.min(400, ctx.measureText(fittedAddr.text).width);
  const pillW = Math.min(500, measuredAddrWidth + 82);
  const pillX = 46;
  const pillY = 508;
  drawRoundRectPath(ctx, pillX, pillY, pillW, 54, 27);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // 地址大头针图标
  const pinX = pillX + 30;
  const pinY = pillY + 25;
  ctx.save();
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(pinX, pinY - 3, 9, Math.PI, 0, false);
  ctx.quadraticCurveTo(pinX + 9, pinY + 5, pinX, pinY + 13);
  ctx.quadraticCurveTo(pinX - 9, pinY + 5, pinX - 9, pinY - 3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pinX, pinY - 3, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#111827";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${fittedAddr.size}px ${FONT_FAMILY}`;
  ctx.fillText(fittedAddr.text, pinX + 18, pillY + 28);

  // 6. 左下副信息行（时间 · 费用 · 扫码提示）
  const feeShort = (input.feeLabel || "线下 AA").split(" · ")[0] || "线下 AA";
  const metaLine = `${timeRange}  ·  ${feeShort}  ·  ${score ? "扫码看战报" : "扫码立即报名"}`;
  const fittedMeta = fitText(ctx, metaLine, 510, 22, 18, 500);
  ctx.fillStyle = "rgba(226, 232, 240, 0.78)";
  ctx.font = `500 ${fittedMeta.size}px ${FONT_FAMILY}`;
  ctx.fillText(fittedMeta.text, 48, 594);

  // 7. 右下圆形小程序码
  drawMiniCodeBadge(ctx, W - 102, 560, 62, miniCode);

  return exportCanvas2DToTempFile(canvas, isCurrent);
}
