import type { AvatarItem } from "@/components/ui/avatarTypes";
import type { AppMatchPublicationMode } from "@/types/match";
import {
  DAY_MS,
  beijingDateKey,
  beijingDateParts,
  beijingStartOfDay,
  formatMonthDayLabel,
  formatTimeLabel,
  formatWeekdayLabel,
  pad,
} from "@/utils/datetime";
import { formatKitSummary, normalizeKitColorHex } from "@/utils/kitColors";

export type MatchDetailTabKey = "signup" | "lineup" | "info" | "manage";

export interface MatchDetailTabItem {
  key: MatchDetailTabKey;
  label: string;
  badge?: string;
}

export type OpponentCrestMode = "logo" | "empty" | "mystery";

export interface InlineRosterSlice<T> {
  visible: T[];
  overflowCount: number;
}

export interface HeroKitDisplay {
  dots: string[];
  summary: string;
}

const PLACEHOLDER_OPPONENT_NAMES = new Set(["", "待定", "对手待定", "未定"]);

/** 根据比赛模式与权限生成 2-4 个详情页顶部分类签（报名 / 阵型 / 说明 / 管理）。 */
export function resolveDetailTabs(options: {
  publicationMode?: AppMatchPublicationMode | null;
  hasSavedLineup: boolean;
  canManage: boolean;
  pendingApplicationCount?: number;
}): MatchDetailTabItem[] {
  const tabs: MatchDetailTabItem[] = [{ key: "signup", label: "报名" }];
  const isTeamLike =
    options.publicationMode === "offline_confirmed" ||
    options.publicationMode === "online_team" ||
    options.publicationMode === "online_individual";
  if (options.hasSavedLineup || isTeamLike) {
    tabs.push({ key: "lineup", label: "阵型" });
  }
  tabs.push({ key: "info", label: "说明" });
  if (options.canManage) {
    const count = options.pendingApplicationCount ?? 0;
    tabs.push({
      key: "manage",
      label: "管理",
      badge: count > 0 ? String(count) : "",
    });
  }
  return tabs;
}

/** 决定对手队徽展示形态：有可用队徽用真实图，场馆空边用虚线占位，其余无队徽回退「神秘之师」骑士盾徽。 */
export function resolveOpponentCrestMode(options: {
  awayLogoUrl?: string | null;
  awayLogoFailed?: boolean;
  isEmptyVenueSide?: boolean;
}): OpponentCrestMode {
  if (options.awayLogoUrl?.trim() && !options.awayLogoFailed) {
    return "logo";
  }
  if (options.isEmptyVenueSide) {
    return "empty";
  }
  return "mystery";
}

/** 线下已约未填对手名或占位名时统一展示「神秘之师」；场馆空边保留「虚位以待」。 */
export function resolveDisplayOpponentName(options: {
  rawOpponentName?: string | null;
  publicationMode?: AppMatchPublicationMode | null;
  isEmptyVenueSide?: boolean;
}): string {
  const trimmed = (options.rawOpponentName ?? "").trim();
  if (options.isEmptyVenueSide) {
    return trimmed || "虚位以待";
  }
  if (options.publicationMode === "offline_confirmed" && PLACEHOLDER_OPPONENT_NAMES.has(trimmed)) {
    return "神秘之师";
  }
  if (PLACEHOLDER_OPPONENT_NAMES.has(trimmed)) {
    return "神秘之师";
  }
  return trimmed;
}

/** 顶部战报大卡日期文案（严格按北京时间）：如「12-06 周日 今天」。 */
export function formatHeroDateLabel(startTime?: string | null, nowMs = Date.now()): string {
  if (!startTime) return "时间待定";
  const parts = beijingDateParts(startTime);
  if (!Number.isFinite(parts.year)) return "时间待定";
  const md = `${pad(parts.month)}-${pad(parts.day)}`;
  const weekday = formatWeekdayLabel(startTime);
  const startDay = beijingStartOfDay(startTime);
  const today = beijingStartOfDay(nowMs);
  const dayDiff = Number.isFinite(startDay) && Number.isFinite(today)
    ? Math.round((startDay - today) / DAY_MS)
    : Number.NaN;
  const dayHint = dayDiff === 0 ? " 今天" : dayDiff === 1 ? " 明天" : "";
  return `${md} ${weekday}${dayHint}`.trim();
}

/** 起止时间段文案（严格按北京时间）：同日为「19:00–21:00」，跨日补结束日期。 */
export function formatHeroTimeRange(
  startTime?: string | null,
  endTime?: string | null,
  clockFallback = "",
): string {
  const startClock = startTime ? formatTimeLabel(startTime) : clockFallback;
  if (!startClock) return "";
  if (!endTime) return startClock;
  const endClock = formatTimeLabel(endTime);
  if (!endClock) return startClock;
  const crossDay = startTime && beijingDateKey(startTime) !== beijingDateKey(endTime);
  return crossDay ? `${startClock}–${formatMonthDayLabel(endTime)} ${endClock}` : `${startClock}–${endClock}`;
}

/** 提取队服颜色圆点（最多 2 颗：上衣 + 球裤/球袜）及紧凑文案。 */
export function buildHeroKitDisplay(parts: {
  shirt?: string | null;
  shorts?: string | null;
  socks?: string | null;
}): HeroKitDisplay {
  const dots = [
    normalizeKitColorHex(parts.shirt),
    normalizeKitColorHex(parts.shorts),
    normalizeKitColorHex(parts.socks),
  ]
    .filter(Boolean)
    .slice(0, 2);
  return {
    dots,
    summary: formatKitSummary(parts),
  };
}

/** 首页/详情 5 列内联名单裁剪：最多 2 行 10 格，超过 10 人保留前 9 人 + 末格「+N 全部」。 */
export function sliceInlineRoster<T>(items: readonly T[]): InlineRosterSlice<T> {
  if (items.length <= 10) {
    return { visible: [...items], overflowCount: 0 };
  }
  return {
    visible: items.slice(0, 9),
    overflowCount: items.length - 9,
  };
}

/** 拆分比赛说明文本为干净的要点行，过滤空行。 */
export function splitMatchDescription(description?: string | null): string[] {
  const raw = (description ?? "").trim();
  if (!raw) return [];
  return raw
    .split(/\r?\n+/)
    .map((line) => line.replace(/^[\s•·\-—]+/, "").trim())
    .filter(Boolean);
}

/** 统一把队内成员记录转为 AvatarItem（供内联网格与全名单弹窗复用头像预览）。 */
export function toRosterAvatarItem(member: {
  userId: number;
  teamId?: number;
  name: string;
  avatarUrl: string;
  tone: string;
  isPaidMember?: boolean;
  teamAttendedCount?: number;
  teamParticipationPoints?: number;
  teamCumulativeParticipationPoints?: number;
  teamParticipationRank?: number;
  teamAttendanceRank?: number;
}): AvatarItem {
  return {
    id: member.userId,
    ...(member.teamId ? { teamId: member.teamId } : {}),
    name: member.name,
    avatarUrl: member.avatarUrl,
    tone: member.tone,
    isPaidMember: member.isPaidMember,
    teamAttendedCount: member.teamAttendedCount,
    teamParticipationPoints: member.teamParticipationPoints,
    teamCumulativeParticipationPoints: member.teamCumulativeParticipationPoints,
    teamParticipationRank: member.teamParticipationRank,
    teamAttendanceRank: member.teamAttendanceRank,
  };
}
