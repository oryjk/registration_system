import {
  buildTeamKitView,
  fitText,
  type MatchShareCanvasImage,
} from "./matchShareCardCompose";
import { resolveDisplayOpponentName } from "./detailRedesignState";
import type { MatchPosterTheme } from "./matchPosterPresets";
import { beijingDateParts, pad } from "@/utils/datetime";
import type { AppMatchPublicationMode } from "@/types/match";

export interface WarmupLoadedImage {
  image: MatchShareCanvasImage;
  width: number;
  height: number;
}

export interface WarmupPosterDrawContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  theme: MatchPosterTheme;
  name: string;
  publicationMode?: AppMatchPublicationMode | null;
  playersPerTeam?: number | null;
  homeTeamLabel: string;
  homeShirtColor?: string | null;
  homeShortsColor?: string | null;
  homeSocksColor?: string | null;
  awayTeamLabel: string;
  awayShirtColor?: string | null;
  awayShortsColor?: string | null;
  awaySocksColor?: string | null;
  isAwayEmpty?: boolean;
  startTime?: string | null;
  clockLabel: string;
  location: string;
  feeLabel: string;
  isPickupMatch?: boolean;
  recordedScore?: { host: number; away: number } | null;
  homeLogo: WarmupLoadedImage | null;
  awayLogo: WarmupLoadedImage | null;
  mysteryShield: WarmupLoadedImage | null;
  miniCode: WarmupLoadedImage | null;
  drawDefaultShield: (cx: number, cy: number, label: string, isAway: boolean, accent: string) => void;
  drawEmptyCrest: (cx: number, cy: number) => void;
  drawMiniCode: (cx: number, cy: number, outerR: number) => void;
}

const FONT_FAMILY = "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif";
const NUM_FONT_FAMILY = "'Helvetica Neue', 'PingFang SC', -apple-system, BlinkMacSystemFont, sans-serif";
const WEEKDAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function formatWarmupDateTime(startTime?: string | null, clockLabel?: string): string {
  const clock = (clockLabel ?? "").trim();
  if (startTime) {
    const parts = beijingDateParts(startTime);
    if (parts) {
      const weekday = WEEKDAY_NAMES[parts.weekday] || "";
      const timeText = clock || `${pad(parts.hour)}:${pad(parts.minute)}`;
      return `${parts.year}.${pad(parts.month)}.${pad(parts.day)} (${weekday}) ${timeText}`;
    }
  }
  return clock || "时间待定";
}

function drawRoundRect(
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

function drawHexCardPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tip: number,
) {
  const cy = y + h / 2;
  ctx.beginPath();
  ctx.moveTo(x + tip, y);
  ctx.lineTo(x + w - tip, y);
  ctx.lineTo(x + w, cy);
  ctx.lineTo(x + w - tip, y + h);
  ctx.lineTo(x + tip, y + h);
  ctx.lineTo(x, cy);
  ctx.closePath();
}

function drawAspectFit(
  ctx: CanvasRenderingContext2D,
  img: WarmupLoadedImage,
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

/** 拆成最多 2 行居中展示（兼容长球队名，避免过小字号或溢出）。 */
function splitBalancedLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, fontSize: number): string[] {
  const clean = text.trim();
  if (!clean) return [""];
  ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
  if (ctx.measureText(clean).width <= maxWidth) return [clean];
  const chars = Array.from(clean);
  if (chars.length <= 4) return [clean];
  const mid = Math.ceil(chars.length / 2);
  return [chars.slice(0, mid).join(""), chars.slice(mid).join("")];
}

function drawMiniBallIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#0b2c78";
  ctx.stroke();

  // 中心黑色五边形 + 辐射接缝
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const px = cx + Math.cos(a) * (r * 0.42);
    const py = cy + Math.sin(a) * (r * 0.42);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRedBrushBanner(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  const left = cx - 282;
  const right = cx + 278;
  const top = cy - 42;
  const bottom = cy + 44;

  ctx.save();
  ctx.shadowColor = "rgba(127, 29, 29, 0.55)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  // 主体动感红笔刷条带（左右带轻微斜角飞白）
  ctx.beginPath();
  ctx.moveTo(left + 26, top + 6);
  ctx.lineTo(right - 14, top - 8);
  ctx.lineTo(right + 18, top + 12);
  ctx.lineTo(right - 6, cy + 6);
  ctx.lineTo(right + 12, bottom - 12);
  ctx.lineTo(right - 34, bottom + 4);
  ctx.lineTo(left + 8, bottom + 8);
  ctx.lineTo(left - 18, bottom - 8);
  ctx.lineTo(left + 6, cy - 2);
  ctx.lineTo(left - 10, top + 18);
  ctx.closePath();

  const grad = ctx.createLinearGradient(left, top, right, bottom);
  grad.addColorStop(0, "#b91c1c");
  grad.addColorStop(0.45, "#ef4444");
  grad.addColorStop(1, "#dc2626");
  ctx.fillStyle = grad;
  ctx.fill();

  // 上下飞白细节条纹
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = "rgba(254, 202, 202, 0.28)";
  ctx.beginPath();
  ctx.moveTo(left + 44, top + 10);
  ctx.lineTo(right - 48, top - 1);
  ctx.lineTo(right - 56, top + 6);
  ctx.lineTo(left + 38, top + 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMegaphoneIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.shadowColor = "rgba(11, 38, 96, 0.42)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // 把手
  ctx.fillStyle = "#1e3a8a";
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 8);
  ctx.lineTo(cx + 3, cy + 6);
  ctx.lineTo(cx + 11, cy + 30);
  ctx.lineTo(cx - 1, cy + 32);
  ctx.closePath();
  ctx.fill();

  // 尾座（红色）
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy + 2);
  ctx.lineTo(cx - 12, cy - 3);
  ctx.lineTo(cx - 5, cy + 16);
  ctx.lineTo(cx - 19, cy + 20);
  ctx.closePath();
  ctx.fill();

  // 金黄色喇叭锥筒
  const coneGrad = ctx.createLinearGradient(cx - 12, cy - 22, cx + 26, cy + 16);
  coneGrad.addColorStop(0, "#fef08a");
  coneGrad.addColorStop(0.55, "#facc15");
  coneGrad.addColorStop(1, "#ea580c");
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - 3);
  ctx.lineTo(cx + 22, cy - 26);
  ctx.lineTo(cx + 34, cy + 14);
  ctx.lineTo(cx - 6, cy + 16);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#9a3412";
  ctx.stroke();

  // 红色前口沿
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.moveTo(cx + 20, cy - 27);
  ctx.lineTo(cx + 28, cy - 29);
  ctx.lineTo(cx + 40, cy + 12);
  ctx.lineTo(cx + 32, cy + 15);
  ctx.closePath();
  ctx.fill();

  // 三道白色声波射线
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  const rays: ReadonlyArray<[number, number, number, number]> = [
    [cx + 38, cy - 24, cx + 52, cy - 34],
    [cx + 44, cy - 10, cx + 60, cy - 14],
    [cx + 44, cy + 4, cx + 58, cy + 9],
  ];
  for (const [x1, y1, x2, y2] of rays) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCalendarIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  drawRoundRect(ctx, cx - 10, cy - 9, 20, 19, 3.5);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#0b2c78";
  ctx.fillRect(cx - 7, cy - 2, 14, 9);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(cx - 5, cy, 3, 3);
  ctx.fillRect(cx, cy, 3, 3);
  ctx.fillRect(cx - 5, cy + 4, 3, 2.5);
  ctx.fillRect(cx, cy + 4, 3, 2.5);
  // 顶部挂环
  ctx.fillRect(cx - 6, cy - 12, 3, 5);
  ctx.fillRect(cx + 3, cy - 12, 3, 5);
  ctx.restore();
}

function drawPinIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 8, Math.PI, 0, false);
  ctx.quadraticCurveTo(cx + 8, cy + 5, cx, cy + 12);
  ctx.quadraticCurveTo(cx - 8, cy + 5, cx - 8, cy - 3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#0b2c78";
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制全新「对阵预热」独立赛事海报版式（750×680，无赞助商 Logo）：
 * 顶部赛事名称 + 人制胶囊 -> 红笔刷「对阵预热/赛果战报」大字 + 动感喇叭 ->
 * 左右六边形白卡主客队 + 中心烈焰 VS/比分 -> 蓝金单行时间地点栏 + 右下角小程序码。
 */
export function drawWarmupPosterLayout(p: WarmupPosterDrawContext) {
  const { ctx, width: W, height: H } = p;
  const score = p.recordedScore;

  // 1. 顶部动态赛事名称（粗体白字 + 皇家蓝厚描边 + 底部亮黄速度下划线）
  const matchTitle = p.name.trim() || "足球友谊赛";
  const fittedTitle = fitText(ctx, matchTitle, W - 90, 40, 24, 900);
  ctx.save();
  ctx.font = `italic 900 ${fittedTitle.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const titleW = Math.min(W - 90, ctx.measureText(fittedTitle.text).width);
  if (typeof ctx.strokeText === "function") {
    ctx.lineJoin = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#0b3d91";
    ctx.shadowColor = "rgba(8, 30, 82, 0.55)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.strokeText(fittedTitle.text, W / 2, 54);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }
  const titleGrad = ctx.createLinearGradient(0, 32, 0, 76);
  titleGrad.addColorStop(0, "#ffffff");
  titleGrad.addColorStop(0.75, "#f0f9ff");
  titleGrad.addColorStop(1, "#bae6fd");
  ctx.fillStyle = titleGrad;
  ctx.fillText(fittedTitle.text, W / 2, 54);

  // 底部亮黄动感划线
  const underlineW = Math.min(W - 140, titleW + 24);
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.moveTo(W / 2 - underlineW / 2, 79);
  ctx.lineTo(W / 2 + underlineW / 2, 74);
  ctx.lineTo(W / 2 + underlineW / 2 - 14, 81);
  ctx.lineTo(W / 2 - underlineW / 2 + 8, 84);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. 人制 / 赛事类型深蓝白边胶囊 + 小足球图标
  const formatPillText =
    p.playersPerTeam && p.playersPerTeam > 0
      ? `${p.playersPerTeam}人制足球赛`
      : p.isPickupMatch
        ? "散人足球约球"
        : "绿茵足球邀请赛";
  ctx.save();
  ctx.font = `700 18px ${FONT_FAMILY}`;
  const fmtW = Math.min(280, ctx.measureText(formatPillText).width);
  const pillW = fmtW + 64;
  const pillH = 34;
  const pillX = W / 2 - pillW / 2;
  const pillY = 92;
  ctx.shadowColor = "rgba(8, 32, 84, 0.36)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  drawRoundRect(ctx, pillX, pillY, pillW, pillH, 17);
  ctx.fillStyle = "#0b2c78";
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(formatPillText, pillX + 20, pillY + pillH / 2 + 1);
  drawMiniBallIcon(ctx, pillX + pillW - 22, pillY + pillH / 2, 9.5);
  ctx.restore();

  // 3. 动感红笔刷 + 「对阵预热」/「赛果战报」大字 + 喇叭图标
  const bannerY = 194;
  drawRedBrushBanner(ctx, W / 2, bannerY);

  const heroWord = score ? "赛果战报" : "对阵预热";
  ctx.save();
  ctx.font = `italic 900 76px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const wordX = W / 2 - 22;
  if (typeof ctx.strokeText === "function") {
    ctx.lineJoin = "round";
    ctx.lineWidth = 12;
    ctx.strokeStyle = "#991b1b";
    ctx.shadowColor = "rgba(69, 10, 10, 0.72)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.strokeText(heroWord, wordX, bannerY + 2);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#ffffff";
    ctx.strokeText(heroWord, wordX, bannerY + 2);
  }
  const wordGrad = ctx.createLinearGradient(0, bannerY - 40, 0, bannerY + 42);
  wordGrad.addColorStop(0, "#fffef0");
  wordGrad.addColorStop(0.45, "#fde047");
  wordGrad.addColorStop(1, "#f59e0b");
  ctx.fillStyle = wordGrad;
  ctx.fillText(heroWord, wordX, bannerY + 2);
  ctx.restore();

  drawMegaphoneIcon(ctx, W / 2 + 206, bannerY - 24);

  // 4. 中部六边形白底双队卡片 + 中心烈焰 VS / 比分
  const cardY = 278;
  const cardH = 132;
  const cardMidY = cardY + cardH / 2;

  if (!p.isPickupMatch) {
    const homeName = p.homeTeamLabel.trim() || "主队";
    const awayName = resolveDisplayOpponentName({
      rawOpponentName: p.awayTeamLabel,
      publicationMode: p.publicationMode,
      isEmptyVenueSide: p.isAwayEmpty,
    });
    const homeKit = buildTeamKitView(p.homeShirtColor, p.homeShortsColor, p.homeSocksColor);
    const awayKit = buildTeamKitView(p.awayShirtColor, p.awayShortsColor, p.awaySocksColor);

    const cardW = 304;
    const tip = 24;
    const leftCardX = 20;
    const rightCardX = W - 20 - cardW;

    const drawTeamHexCard = (x: number) => {
      ctx.save();
      ctx.shadowColor = "rgba(8, 30, 82, 0.42)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      drawHexCardPath(ctx, x, cardY, cardW, cardH, tip);
      const cardGrad = ctx.createLinearGradient(x, cardY, x, cardY + cardH);
      cardGrad.addColorStop(0, "#ffffff");
      cardGrad.addColorStop(1, "#eef5ff");
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawHexCardPath(ctx, x, cardY, cardW, cardH, tip);
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#0f3e9e";
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = "#facc15";
      ctx.stroke();
      ctx.restore();
    };

    drawTeamHexCard(leftCardX);
    drawTeamHexCard(rightCardX);

    // 主队队徽（左卡靠内侧）与客队队徽（右卡靠内侧）
    const homeCrestCx = leftCardX + cardW - 66;
    const awayCrestCx = rightCardX + 66;

    if (p.homeLogo) {
      drawAspectFit(ctx, p.homeLogo, homeCrestCx, cardMidY, 84, 84);
    } else {
      ctx.save();
      ctx.translate(homeCrestCx, cardMidY);
      ctx.scale(0.64, 0.64);
      p.drawDefaultShield(0, 0, homeName, false, "#facc15");
      ctx.restore();
    }

    if (p.awayLogo) {
      drawAspectFit(ctx, p.awayLogo, awayCrestCx, cardMidY, 84, 84);
    } else if (p.isAwayEmpty) {
      ctx.save();
      ctx.translate(awayCrestCx, cardMidY);
      ctx.scale(0.68, 0.68);
      p.drawEmptyCrest(0, 0);
      ctx.restore();
    } else if (p.mysteryShield) {
      drawAspectFit(ctx, p.mysteryShield, awayCrestCx, cardMidY, 78, 88);
    } else {
      ctx.save();
      ctx.translate(awayCrestCx, cardMidY);
      ctx.scale(0.64, 0.64);
      p.drawDefaultShield(0, 0, awayName, true, "#facc15");
      ctx.restore();
    }

    const drawTeamTextBlock = (
      name: string,
      kitSummary: string,
      centerX: number,
      maxTextW: number,
    ) => {
      const lines = splitBalancedLines(ctx, name, maxTextW, 24);
      const hasKit = Boolean(kitSummary.trim());
      ctx.save();
      ctx.fillStyle = "#0c1d42";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (lines.length === 1) {
        const fitted = fitText(ctx, lines[0]!, maxTextW, 26, 18, 800);
        ctx.font = `800 ${fitted.size}px ${FONT_FAMILY}`;
        ctx.fillText(fitted.text, centerX, hasKit ? cardMidY - 14 : cardMidY);
      } else {
        const l1 = fitText(ctx, lines[0]!, maxTextW, 22, 16, 800);
        const l2 = fitText(ctx, lines[1]!, maxTextW, 22, 16, 800);
        const sz = Math.min(l1.size, l2.size);
        ctx.font = `800 ${sz}px ${FONT_FAMILY}`;
        ctx.fillText(l1.text, centerX, hasKit ? cardMidY - 26 : cardMidY - 14);
        ctx.fillText(l2.text, centerX, hasKit ? cardMidY + 2 : cardMidY + 15);
      }

      if (hasKit) {
        const compactKit = kitSummary.replace(/\s*·\s*/g, "·");
        const fittedKit = fitText(ctx, compactKit, maxTextW, 13, 11, 600);
        ctx.font = `600 ${fittedKit.size}px ${FONT_FAMILY}`;
        ctx.fillStyle = "#1d4ed8";
        ctx.fillText(fittedKit.text, centerX, cardMidY + 34);
      }
      ctx.restore();
    };

    drawTeamTextBlock(homeName, homeKit.summaryText, leftCardX + 108, 152);
    drawTeamTextBlock(
      awayName,
      p.isAwayEmpty ? "可带队报名" : awayKit.summaryText,
      rightCardX + cardW - 108,
      152,
    );

    // 中心烈焰光晕 + VS / 终场比分
    if (typeof ctx.createRadialGradient === "function") {
      ctx.save();
      const glow = ctx.createRadialGradient(W / 2, cardMidY, 4, W / 2, cardMidY, 72);
      glow.addColorStop(0, "rgba(255, 247, 178, 0.92)");
      glow.addColorStop(0.42, "rgba(249, 115, 22, 0.56)");
      glow.addColorStop(1, "rgba(249, 115, 22, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(W / 2, cardMidY, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const centerText = score ? `${score.host} : ${score.away}` : "VS";
    const centerSize = score ? 50 : 66;
    ctx.save();
    ctx.font = `italic 900 ${centerSize}px ${NUM_FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (typeof ctx.strokeText === "function") {
      ctx.lineJoin = "round";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#b45309";
      ctx.shadowColor = "rgba(124, 45, 18, 0.78)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      ctx.strokeText(centerText, W / 2, cardMidY + 2);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(centerText, W / 2, cardMidY + 2);
    }
    const vsGrad = ctx.createLinearGradient(0, cardMidY - 34, 0, cardMidY + 34);
    vsGrad.addColorStop(0, "#ffffff");
    vsGrad.addColorStop(0.5, "#fef08a");
    vsGrad.addColorStop(1, "#f97316");
    ctx.fillStyle = vsGrad;
    ctx.fillText(centerText, W / 2, cardMidY + 2);
    ctx.restore();
  } else {
    // 散人约球兜底：居中宽幅六边形白卡
    const cardW = 636;
    const cardX = (W - cardW) / 2;
    ctx.save();
    ctx.shadowColor = "rgba(8, 30, 82, 0.40)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    drawHexCardPath(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#0f3e9e";
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#facc15";
    ctx.stroke();

    const pickupMain = score ? `终场比分 ${score.host} : ${score.away}` : "散人自由约球 · 欢迎报名";
    const fittedMain = fitText(ctx, pickupMain, cardW - 90, 30, 22, 800);
    ctx.fillStyle = "#0c1d42";
    ctx.font = `800 ${fittedMain.size}px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fittedMain.text, W / 2, cardMidY - 16);

    const feeShort = (p.feeLabel || "线下 AA").split(" · ")[0] || "线下 AA";
    const fittedSub = fitText(ctx, `${formatPillText}  ·  ${feeShort}`, cardW - 100, 18, 14, 600);
    ctx.fillStyle = "#1d4ed8";
    ctx.font = `600 ${fittedSub.size}px ${FONT_FAMILY}`;
    ctx.fillText(fittedSub.text, W / 2, cardMidY + 26);
    ctx.restore();
  }

  // 5. 底部蓝金单行「比赛时间 | 比赛地点」横条（白字标签 + 亮金内容，与下方 3D 足球留出草坪呼吸间隙）
  const barX = 18;
  const barY = 432;
  const barW = W - 36;
  const barH = 62;
  const barMidY = barY + barH / 2;

  ctx.save();
  ctx.shadowColor = "rgba(7, 26, 68, 0.42)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  drawRoundRect(ctx, barX, barY, barW, barH, 18);
  const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
  barGrad.addColorStop(0, "rgba(10, 42, 114, 0.90)");
  barGrad.addColorStop(0.5, "rgba(15, 58, 148, 0.88)");
  barGrad.addColorStop(1, "rgba(10, 42, 114, 0.90)");
  ctx.fillStyle = barGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(250, 204, 21, 0.78)";
  ctx.stroke();

  const splitX = barX + Math.round(barW * 0.56);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(splitX, barY + 14);
  ctx.lineTo(splitX, barY + barH - 14);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // 左半：日历图标 + 白字「比赛时间」 + 金字时间
  drawCalendarIcon(ctx, barX + 24, barMidY);
  ctx.font = `700 15px ${FONT_FAMILY}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("比赛时间", barX + 42, barMidY + 1);
  const timeText = formatWarmupDateTime(p.startTime, p.clockLabel);
  const timeValX = barX + 110;
  const fittedTime = fitText(ctx, timeText, splitX - timeValX - 10, 18, 13, 800);
  ctx.font = `800 ${fittedTime.size}px ${FONT_FAMILY}`;
  ctx.fillStyle = "#fde047";
  ctx.fillText(fittedTime.text, timeValX, barMidY + 1);

  // 右半：定位图标 + 白字「比赛地点」 + 金字地点
  drawPinIcon(ctx, splitX + 20, barMidY);
  ctx.font = `700 15px ${FONT_FAMILY}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("比赛地点", splitX + 36, barMidY + 1);
  const venueText = p.location.trim() || "球场待定";
  const venueValX = splitX + 104;
  const fittedVenue = fitText(ctx, venueText, barX + barW - venueValX - 14, 18, 13, 800);
  ctx.font = `800 ${fittedVenue.size}px ${FONT_FAMILY}`;
  ctx.fillStyle = "#fde047";
  ctx.fillText(fittedVenue.text, venueValX, barMidY + 1);
  ctx.restore();

  // 6. 底部草坪区：左下角扫码提示胶囊 + 右下角真实小程序码（避开偏右中下的 3D 足球）
  const tipText = score ? "长按识别右侧小程序码 · 直达本场战报" : "长按识别右侧小程序码 · 立即报名约球";
  ctx.save();
  ctx.font = `700 15px ${FONT_FAMILY}`;
  const tipW = Math.min(350, ctx.measureText(tipText).width + 32);
  const tipH = 34;
  const tipX = 28;
  const tipY = H - 56;
  drawRoundRect(ctx, tipX, tipY, tipW, tipH, 17);
  ctx.fillStyle = "rgba(7, 36, 20, 0.72)";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(254, 240, 138, 0.65)";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tipText, tipX + tipW / 2, tipY + tipH / 2 + 0.5);
  ctx.restore();

  p.drawMiniCode(W - 82, H - 78, 56);
}
