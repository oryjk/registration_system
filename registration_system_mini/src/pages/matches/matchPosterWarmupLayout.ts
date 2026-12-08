import {
  buildTeamKitView,
  drawShirtIcon,
  drawShortsIcon,
  drawSocksIcon,
  fitText,
  type MatchShareCanvasImage,
  type MatchShareKitPiece,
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
  ctx.font = `800 ${fontSize}px ${FONT_FAMILY}`;
  if (ctx.measureText(clean).width <= maxWidth) return [clean];
  const chars = Array.from(clean);
  if (chars.length <= 4) return [clean];
  const mid = Math.ceil(chars.length / 2);
  return [chars.slice(0, mid).join(""), chars.slice(mid).join("")];
}

function drawMiniBallIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, accent = "#0b2c78") {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = accent;
  ctx.stroke();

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

function drawCalendarIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, accent = "#0b2c78") {
  ctx.save();
  drawRoundRect(ctx, cx - 9.5, cy - 8.5, 19, 18, 3.5);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(cx - 6.5, cy - 1.5, 13, 8.5);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(cx - 4.5, cy + 0.5, 2.8, 2.8);
  ctx.fillRect(cx + 0.2, cy + 0.5, 2.8, 2.8);
  ctx.fillRect(cx - 4.5, cy + 4.2, 2.8, 2.2);
  ctx.fillRect(cx + 0.2, cy + 4.2, 2.8, 2.2);
  ctx.fillRect(cx - 5.5, cy - 11.5, 2.8, 4.5);
  ctx.fillRect(cx + 2.8, cy - 11.5, 2.8, 4.5);
  ctx.restore();
}

function drawPinIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, accent = "#0b2c78") {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 7.5, Math.PI, 0, false);
  ctx.quadraticCurveTo(cx + 7.5, cy + 4.5, cx, cy + 11.5);
  ctx.quadraticCurveTo(cx - 7.5, cy + 4.5, cx - 7.5, cy - 3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 2.8, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制商业精修赛事预热模板叠加层（750×680，被「对阵预热」「巅峰对决」等商业模板共用）：
 * 底图承载静态艺术主视觉（球场、大字标题、双纯白六边形空卡、立体 VS 与草坪足球），
 * 本函数按 `theme.warmupConfig` 配置参数，往留白槽位写入动态数据：
 * 顶部赛事名与人制胶囊、左右双队名/队徽/球衣色、终场比分（已完赛时）、时间地点栏与右下角真实小程序码。
 */
export function drawWarmupPosterLayout(p: WarmupPosterDrawContext) {
  const { ctx, width: W, height: H } = p;
  const score = p.recordedScore;
  const cfg = p.theme.warmupConfig;

  const titleY = cfg?.titleY ?? 50;
  const pillY = cfg?.pillY ?? 88;
  const cardMidY = cfg?.cardMidY ?? 392;
  const titleStrokeColor = cfg?.titleStrokeColor ?? "#0b3d91";
  const titleGradient = cfg?.titleGradient ?? (["#ffffff", "#f0f9ff", "#bae6fd"] as const);
  const underlineColor = cfg?.underlineColor ?? "#fde047";
  const pillBg = cfg?.pillBg ?? "#0b2c78";
  const pillBorder = cfg?.pillBorder ?? "#ffffff";
  const iconAccent = cfg?.iconAccent ?? "#0b2c78";
  const teamTextColor = cfg?.teamTextColor ?? "#0c1d42";
  const kitTextColor = cfg?.kitTextColor ?? "#1d4ed8";
  const barBgStops =
    cfg?.barBgStops ?? (["rgba(8, 34, 96, 0.90)", "rgba(14, 52, 138, 0.88)", "rgba(8, 34, 96, 0.90)"] as const);
  const barBorderColor = cfg?.barBorderColor ?? "rgba(250, 204, 21, 0.80)";
  const barValueColor = cfg?.barValueColor ?? "#fde047";
  const tipBg = cfg?.tipBg ?? "rgba(7, 36, 20, 0.76)";
  const tipBorder = cfg?.tipBorder ?? "rgba(254, 240, 138, 0.68)";
  const barLayout = cfg?.barLayout ?? "inline";

  // 1. 顶部天空留白区：动态赛事名称（厚描边 + 亮色下划线）
  const matchTitle = p.name.trim() || "足球友谊赛";
  const fittedTitle = fitText(ctx, matchTitle, W - 96, 38, 24, 900);
  ctx.save();
  ctx.font = `italic 900 ${fittedTitle.size}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const titleW = Math.min(W - 96, ctx.measureText(fittedTitle.text).width);
  if (typeof ctx.strokeText === "function") {
    ctx.lineJoin = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = titleStrokeColor;
    ctx.shadowColor = "rgba(8, 30, 82, 0.50)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.strokeText(fittedTitle.text, W / 2, titleY);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }
  const titleGrad = ctx.createLinearGradient(0, titleY - 22, 0, titleY + 22);
  titleGrad.addColorStop(0, titleGradient[0]);
  titleGrad.addColorStop(0.72, titleGradient[1]);
  titleGrad.addColorStop(1, titleGradient[2]);
  ctx.fillStyle = titleGrad;
  ctx.fillText(fittedTitle.text, W / 2, titleY);

  const underlineW = Math.min(W - 150, titleW + 24);
  ctx.fillStyle = underlineColor;
  ctx.beginPath();
  ctx.moveTo(W / 2 - underlineW / 2, titleY + 24);
  ctx.lineTo(W / 2 + underlineW / 2, titleY + 19);
  ctx.lineTo(W / 2 + underlineW / 2 - 14, titleY + 26);
  ctx.lineTo(W / 2 - underlineW / 2 + 8, titleY + 29);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. 人制 / 赛事类型胶囊 + 小足球图标
  const formatPillText =
    p.playersPerTeam && p.playersPerTeam > 0
      ? `${p.playersPerTeam}人制足球赛`
      : p.isPickupMatch
        ? "散人足球约球"
        : "绿茵足球邀请赛";
  ctx.save();
  ctx.font = `700 17px ${FONT_FAMILY}`;
  const fmtW = Math.min(280, ctx.measureText(formatPillText).width);
  const pillW = fmtW + 62;
  const pillH = 32;
  const pillX = W / 2 - pillW / 2;
  ctx.shadowColor = "rgba(8, 32, 84, 0.36)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  drawRoundRect(ctx, pillX, pillY, pillW, pillH, 16);
  ctx.fillStyle = pillBg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = pillBorder;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(formatPillText, pillX + 20, pillY + pillH / 2 + 1);
  drawMiniBallIcon(ctx, pillX + pillW - 22, pillY + pillH / 2, 9, iconAccent);
  ctx.restore();

  // 3. 精准填入底图预设的两块金属鎏金六边形纯白空卡

  if (!p.isPickupMatch) {
    const homeName = p.homeTeamLabel.trim() || "主队";
    const awayName = resolveDisplayOpponentName({
      rawOpponentName: p.awayTeamLabel,
      publicationMode: p.publicationMode,
      isEmptyVenueSide: p.isAwayEmpty,
    });
    const homeKit = buildTeamKitView(p.homeShirtColor, p.homeShortsColor, p.homeSocksColor);
    const awayKit = buildTeamKitView(p.awayShirtColor, p.awayShortsColor, p.awaySocksColor);

    // 主队队徽（左白卡内侧）与客队队徽（右白卡内侧）
    const homeCrestCx = 258;
    const awayCrestCx = W - 258;

    if (p.homeLogo) {
      drawAspectFit(ctx, p.homeLogo, homeCrestCx, cardMidY, 74, 74);
    } else {
      ctx.save();
      ctx.translate(homeCrestCx, cardMidY);
      ctx.scale(0.55, 0.55);
      p.drawDefaultShield(0, 0, homeName, false, "#facc15");
      ctx.restore();
    }

    if (p.awayLogo) {
      drawAspectFit(ctx, p.awayLogo, awayCrestCx, cardMidY, 74, 74);
    } else if (p.isAwayEmpty) {
      ctx.save();
      ctx.translate(awayCrestCx, cardMidY);
      ctx.scale(0.58, 0.58);
      p.drawEmptyCrest(0, 0);
      ctx.restore();
    } else if (p.mysteryShield) {
      drawAspectFit(ctx, p.mysteryShield, awayCrestCx, cardMidY, 68, 76);
    } else {
      ctx.save();
      ctx.translate(awayCrestCx, cardMidY);
      ctx.scale(0.55, 0.55);
      p.drawDefaultShield(0, 0, awayName, true, "#facc15");
      ctx.restore();
    }

    const drawKitIconsRow = (pieces: readonly MatchShareKitPiece[], cx: number, cy: number) => {
      if (pieces.length === 0) return;
      const iconSize = 20;
      const gap = 8;
      const totalIconsW = pieces.length * iconSize + (pieces.length - 1) * gap;
      const pillW = totalIconsW + 22;
      const pillH = 28;
      ctx.save();
      drawRoundRect(ctx, cx - pillW / 2, cy - pillH / 2, pillW, pillH, 14);
      ctx.fillStyle = "rgba(15, 23, 42, 0.06)";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.12)";
      ctx.stroke();

      let cursorX = cx - totalIconsW / 2;
      for (const piece of pieces) {
        const ix = cursorX + iconSize / 2;
        if (piece.kind === "shirt") {
          drawShirtIcon(ctx, ix, cy, iconSize, piece.swatch);
        } else if (piece.kind === "shorts") {
          drawShortsIcon(ctx, ix, cy + 0.5, iconSize * 0.94, piece.swatch);
        } else if (piece.kind === "socks") {
          drawSocksIcon(ctx, ix, cy + 0.5, iconSize * 0.94, piece.swatch);
        }
        cursorX += iconSize + gap;
      }
      ctx.restore();
    };

    const drawTeamTextBlock = (
      name: string,
      kitPieces: readonly MatchShareKitPiece[],
      fallbackSubText: string,
      centerX: number,
      maxTextW: number,
    ) => {
      const lines = splitBalancedLines(ctx, name, maxTextW, 22);
      const hasIcons = kitPieces.length > 0;
      const hasFallbackText = !hasIcons && Boolean(fallbackSubText.trim());
      const hasSub = hasIcons || hasFallbackText;
      ctx.save();
      ctx.fillStyle = teamTextColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (lines.length === 1) {
        const fitted = fitText(ctx, lines[0]!, maxTextW, 24, 17, 800);
        ctx.font = `800 ${fitted.size}px ${FONT_FAMILY}`;
        ctx.fillText(fitted.text, centerX, hasSub ? cardMidY - 13 : cardMidY);
      } else {
        const l1 = fitText(ctx, lines[0]!, maxTextW, 20, 15, 800);
        const l2 = fitText(ctx, lines[1]!, maxTextW, 20, 15, 800);
        const sz = Math.min(l1.size, l2.size);
        ctx.font = `800 ${sz}px ${FONT_FAMILY}`;
        ctx.fillText(l1.text, centerX, hasSub ? cardMidY - 23 : cardMidY - 12);
        ctx.fillText(l2.text, centerX, hasSub ? cardMidY - 1 : cardMidY + 12);
      }

      if (hasIcons) {
        drawKitIconsRow(kitPieces, centerX, cardMidY + 23);
      } else if (hasFallbackText) {
        const fittedSub = fitText(ctx, fallbackSubText, maxTextW, 13, 11, 600);
        ctx.font = `600 ${fittedSub.size}px ${FONT_FAMILY}`;
        ctx.fillStyle = kitTextColor;
        ctx.fillText(fittedSub.text, centerX, cardMidY + 25);
      }
      ctx.restore();
    };

    drawTeamTextBlock(homeName, homeKit.iconPieces, "", 136, 136);
    drawTeamTextBlock(
      awayName,
      p.isAwayEmpty ? [] : awayKit.iconPieces,
      p.isAwayEmpty ? "可带队报名" : "",
      W - 136,
      136,
    );

    // 若比赛已录比分：在中央 VS 位置叠加醒目终场比分战报徽章
    if (score) {
      const scoreText = `${score.host} : ${score.away}`;
      const badgeW = 148;
      const badgeH = 54;
      ctx.save();
      ctx.shadowColor = "rgba(124, 18, 18, 0.72)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 4;
      drawRoundRect(ctx, W / 2 - badgeW / 2, cardMidY - badgeH / 2, badgeW, badgeH, 16);
      const sGrad = ctx.createLinearGradient(0, cardMidY - badgeH / 2, 0, cardMidY + badgeH / 2);
      sGrad.addColorStop(0, "#dc2626");
      sGrad.addColorStop(1, "#991b1b");
      ctx.fillStyle = sGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fde047";
      ctx.stroke();

      ctx.font = `900 32px ${NUM_FONT_FAMILY}`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(scoreText, W / 2, cardMidY + 2);
      ctx.restore();
    }
  } else {
    // 散人约球兜底：在左右白卡分别填「散人自由约球」与「赛制/费用」信息，保持底图六边形视觉完整
    const feeShort = (p.feeLabel || "线下 AA").split(" · ")[0] || "线下 AA";
    ctx.save();
    ctx.fillStyle = teamTextColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 24px ${FONT_FAMILY}`;
    ctx.fillText("散人自由约球", 180, cardMidY - 12);
    ctx.font = `600 15px ${FONT_FAMILY}`;
    ctx.fillStyle = kitTextColor;
    ctx.fillText("单人 / 结伴均可报名", 180, cardMidY + 22);

    ctx.fillStyle = teamTextColor;
    ctx.font = `800 24px ${FONT_FAMILY}`;
    ctx.fillText(score ? `终场 ${score.host} : ${score.away}` : feeShort, W - 180, cardMidY - 12);
    ctx.font = `600 15px ${FONT_FAMILY}`;
    ctx.fillStyle = kitTextColor;
    ctx.fillText(formatPillText, W - 180, cardMidY + 22);
    ctx.restore();
  }

  const timeText = formatWarmupDateTime(p.startTime, p.clockLabel);
  const venueText = p.location.trim() || "球场待定";
  const tipText = score ? "长按识别右侧小程序码 · 直达本场战报" : "长按识别右侧小程序码 · 立即报名约球";

  if (barLayout === "dock") {
    // 4B. 底部左卡右码坞站模式：完全让出中下部草坪足球视觉，长球场名与时间各有充足单行宽度
    const dockX = 20;
    const dockY = cfg?.barY ?? 558;
    const dockW = W - 166;
    const dockH = 66;
    const row1Y = dockY + 19;
    const row2Y = dockY + 47;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 5;
    drawRoundRect(ctx, dockX, dockY, dockW, dockH, 16);
    const barGrad = ctx.createLinearGradient(dockX, dockY, dockX + dockW, dockY);
    barGrad.addColorStop(0, barBgStops[0]);
    barGrad.addColorStop(0.5, barBgStops[1]);
    barGrad.addColorStop(1, barBgStops[2]);
    ctx.fillStyle = barGrad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = barBorderColor;
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dockX + 16, dockY + dockH / 2);
    ctx.lineTo(dockX + dockW - 16, dockY + dockH / 2);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    drawCalendarIcon(ctx, dockX + 24, row1Y, iconAccent);
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
    ctx.fillText("比赛时间", dockX + 42, row1Y + 0.5);
    const fittedTime = fitText(ctx, timeText, dockW - 128, 17, 13, 800);
    ctx.font = `800 ${fittedTime.size}px ${FONT_FAMILY}`;
    ctx.fillStyle = barValueColor;
    ctx.fillText(fittedTime.text, dockX + 114, row1Y + 0.5);

    drawPinIcon(ctx, dockX + 24, row2Y, iconAccent);
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
    ctx.fillText("比赛地点", dockX + 42, row2Y + 0.5);
    const fittedVenue = fitText(ctx, venueText, dockW - 128, 17, 13, 800);
    ctx.font = `800 ${fittedVenue.size}px ${FONT_FAMILY}`;
    ctx.fillStyle = barValueColor;
    ctx.fillText(fittedVenue.text, dockX + 114, row2Y + 0.5);
    ctx.restore();

    ctx.save();
    ctx.font = `700 14px ${FONT_FAMILY}`;
    const tipW = Math.min(dockW, ctx.measureText(tipText).width + 28);
    const tipH = 30;
    const tipX = dockX;
    const tipY = dockY + dockH + 6;
    drawRoundRect(ctx, tipX, tipY, tipW, tipH, 15);
    ctx.fillStyle = tipBg;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = tipBorder;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tipText, tipX + tipW / 2, tipY + tipH / 2 + 0.5);
    ctx.restore();

    p.drawMiniCode(W - 76, dockY + 50, 54);
    return;
  }

  // 4A. 底部单行全宽「比赛时间 | 比赛地点」横条（贴合六边形下沿，给草坪足球留出清晰空间）
  const barX = 18;
  const barY = cfg?.barY ?? 462;
  const barW = W - 36;
  const barH = 52;
  const barMidY = barY + barH / 2;

  ctx.save();
  ctx.shadowColor = "rgba(7, 26, 68, 0.48)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  drawRoundRect(ctx, barX, barY, barW, barH, 16);
  const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
  barGrad.addColorStop(0, barBgStops[0]);
  barGrad.addColorStop(0.5, barBgStops[1]);
  barGrad.addColorStop(1, barBgStops[2]);
  ctx.fillStyle = barGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = barBorderColor;
  ctx.stroke();

  const splitX = barX + Math.round(barW * 0.56);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(splitX, barY + 12);
  ctx.lineTo(splitX, barY + barH - 12);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // 左半：日历图标 + 白字「比赛时间」 + 金字时间
  drawCalendarIcon(ctx, barX + 24, barMidY, iconAccent);
  ctx.font = `700 15px ${FONT_FAMILY}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("比赛时间", barX + 42, barMidY + 1);
  const timeValX = barX + 110;
  const fittedTime = fitText(ctx, timeText, splitX - timeValX - 10, 17, 13, 800);
  ctx.font = `800 ${fittedTime.size}px ${FONT_FAMILY}`;
  ctx.fillStyle = barValueColor;
  ctx.fillText(fittedTime.text, timeValX, barMidY + 1);

  // 右半：定位图标 + 白字「比赛地点」 + 金字地点
  drawPinIcon(ctx, splitX + 20, barMidY, iconAccent);
  ctx.font = `700 15px ${FONT_FAMILY}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("比赛地点", splitX + 36, barMidY + 1);
  const venueValX = splitX + 104;
  const fittedVenue = fitText(ctx, venueText, barX + barW - venueValX - 14, 17, 13, 800);
  ctx.font = `800 ${fittedVenue.size}px ${FONT_FAMILY}`;
  ctx.fillStyle = barValueColor;
  ctx.fillText(fittedVenue.text, venueValX, barMidY + 1);
  ctx.restore();

  // 5. 底部草坪区：左下角扫码引导胶囊 + 右下角真实小程序码（与草坪足球错位不遮挡）
  ctx.save();
  ctx.font = `700 15px ${FONT_FAMILY}`;
  const tipW = Math.min(350, ctx.measureText(tipText).width + 32);
  const tipH = 34;
  const tipX = 24;
  const tipY = H - 54;
  drawRoundRect(ctx, tipX, tipY, tipW, tipH, 17);
  ctx.fillStyle = tipBg;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = tipBorder;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tipText, tipX + tipW / 2, tipY + tipH / 2 + 0.5);
  ctx.restore();

  p.drawMiniCode(W - 76, H - 74, 54);
}
