import {
  DAY_MS,
  beijingDateKey,
  beijingDateParts,
  beijingStartOfDay,
  formatTimeLabel,
  formatWeekdayLabel,
  mergeBeijingDate,
  mergeBeijingTime,
  pad,
} from "@/utils/datetime";
import { findKitColorName } from "@/utils/kitColors";

export const PICKUP_FORMAT_PRESETS = [5, 7, 8, 11] as const;

export const PICKUP_DURATION_PRESETS = [
  { label: "1.5 小时", minutes: 90 },
  { label: "2 小时", minutes: 120 },
  { label: "2.5 小时", minutes: 150 },
] as const;

export const PICKUP_KIT_PRESETS: ReadonlyArray<{
  label: string;
  colorA: string;
  colorB: string;
}> = [
  { label: "黑白", colorA: "#FFFFFF", colorB: "#111310" },
  { label: "红白", colorA: "#EF4444", colorB: "#FFFFFF" },
  { label: "蓝白", colorA: "#2F6BFF", colorB: "#FFFFFF" },
  { label: "黄黑", colorA: "#FACC15", colorB: "#111310" },
  { label: "红蓝", colorA: "#EF4444", colorB: "#2F6BFF" },
];

export const PICKUP_NOTE_TAGS = [
  "提前15分钟到场",
  "穿TF碎钉",
  "带深浅球衣",
  "免费停车",
] as const;

export interface PickupScheduleDateCell {
  key: string;
  top: string;
  day: string;
  timestamp: number;
  inRecent: boolean;
}

/** 从完整球场名称中提炼紧凑地标简称，供快捷胶囊与自动标题复用。 */
export function shortenVenueName(location: string): string {
  const cleaned = location
    .trim()
    .replace(/[（(][^）)]*[）)]/g, "")
    .replace(/^(?:四川省|成都市|成都|龙泉驿区|锦江区|青羊区|金牛区|武侯区|成华区|高新区|天府新区|双流区|温江区|郫都区|新都区)+/g, "")
    .replace(/(?:标准)?足球场$/g, "")
    .trim();
  const base = cleaned || location.trim();
  return base.length > 10 ? `${base.slice(0, 10)}` : base;
}

/** 按当前已选的日期、开场钟点、球场与人制实时生成默认散人约球标题。 */
export function buildAutoPickupTitle(params: {
  holdingDate: number;
  location: string;
  playersPerTeam: number;
  isVenueMode: boolean;
}): string {
  const weekday = formatWeekdayLabel(params.holdingDate);
  const startLabel = formatTimeLabel(params.holdingDate);
  const hour = Number(startLabel.split(":")[0] || 0);
  const period = hour < 6 ? "凌晨" : hour < 12 ? "上午" : hour < 14 ? "中午" : hour < 18 ? "下午" : "晚";
  const venueShort = params.location.trim() ? shortenVenueName(params.location) : "";
  const formatText = params.playersPerTeam > 0
    ? `${params.playersPerTeam}人制${params.isVenueMode ? "场馆局" : "散人局"}`
    : params.isVenueMode
      ? "场馆组局"
      : "散人约球";
  return [`${weekday}${period}`, venueShort, formatText].filter(Boolean).join(" ").slice(0, 60);
}

/** 构造 6 格一屏齐平的日期选项；当选中 6 日以外日期时自动替换末格展示。 */
export function buildPickupDateCells(holdingDate: number, now = new Date()): PickupScheduleDateCell[] {
  const today = beijingStartOfDay(now);
  const recent = Array.from({ length: 6 }, (_, index) => {
    const timestamp = today + index * DAY_MS;
    const parts = beijingDateParts(timestamp);
    return {
      key: beijingDateKey(timestamp),
      top: index === 0 ? "今天" : index === 1 ? "明天" : formatWeekdayLabel(timestamp),
      day: `${pad(parts.month)}-${pad(parts.day)}`,
      timestamp,
      inRecent: true,
    };
  });

  const selectedKey = beijingDateKey(holdingDate);
  if (!recent.some((item) => item.key === selectedKey)) {
    const parts = beijingDateParts(holdingDate);
    recent[5] = {
      key: selectedKey,
      top: formatWeekdayLabel(holdingDate),
      day: `${pad(parts.month)}-${pad(parts.day)}`,
      timestamp: beijingStartOfDay(holdingDate),
      inRecent: false,
    };
  }
  return recent;
}

export function timeMinutesFromTimestamp(timestamp: number): number {
  const label = formatTimeLabel(timestamp);
  const [h, m] = label.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function formatMinutesToClock(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`;
}

export function formatDurationBadge(startMs: number, endMs: number): string {
  const diffMin = Math.round((endMs - startMs) / 60000);
  if (!Number.isFinite(diffMin) || diffMin <= 0) return "";
  if (diffMin % 30 === 0) {
    return `${diffMin / 60} 小时`;
  }
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return h > 0 ? `${h} 小时 ${m} 分` : `${m} 分`;
}

/** 保持起止钟点不变，仅把日期切换到目标 YYYY-MM-DD。 */
export function shiftScheduleDate(holdingDate: number, matchEndTime: number, nextDateKey: string) {
  const startClock = formatTimeLabel(holdingDate);
  const endClock = formatTimeLabel(matchEndTime);
  const targetDay = mergeBeijingDate(holdingDate, nextDateKey);
  return {
    holdingDate: mergeBeijingTime(targetDay, startClock),
    matchEndTime: mergeBeijingTime(targetDay, endClock),
  };
}

export function formatDualKitLabel(colorA?: string | null, colorB?: string | null): string {
  const a = findKitColorName(colorA);
  const b = findKitColorName(colorB);
  if (!a && !b) return "";
  return `${a || "待定"} / ${b || "待定"}`;
}
