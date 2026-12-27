import type { CreateMatchPayload } from "@/api/match";
import type { AppMatchDetailResponse, AppMatchFeeType } from "@/types/match";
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
import { findKitColorName, normalizeKitColorHex } from "@/utils/kitColors";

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

export interface PickupPreviewKitItem {
  color: string;
  label: string;
}

export interface PickupFormSnapshot {
  title: string;
  paymentMode: "prepaid" | "postpaid";
  location: string;
  locationLatitude: number | null;
  locationLongitude: number | null;
  playersPerTeam: string;
  maxPlayers: string;
  feeType: AppMatchFeeType;
  feePerPerson: string;
  hostColor: string;
  awayColor: string;
  note: string;
}

export interface PickupValidationInput {
  resolvedTitle: string;
  location: string;
  playersPerTeam: string;
  maxPlayers: string;
  feeType: AppMatchFeeType;
  feePerPerson: string;
  holdingDate: number;
  matchEndTime: number;
  isVenueMode: boolean;
}

export interface PickupSubmitInput {
  form: PickupFormSnapshot;
  resolvedTitle: string;
  holdingDate: number;
  matchEndTime: number;
  isVenueMode: boolean;
  isEdit: boolean;
}

/** 散人约球最少成行人数：每队人数 × 2。 */
export function resolvePickupMinPlayers(playersPerTeam: number): number {
  return playersPerTeam > 0 ? playersPerTeam * 2 : 0;
}

/** 散人约球默认报名上限：每队人数 × 2 + 4（含 4 个替补位）。 */
export function resolvePickupDefaultMaxPlayers(playersPerTeam: number): number {
  return playersPerTeam > 0 ? playersPerTeam * 2 + 4 : 0;
}

/** 计算散人约球当前生效的报名上限，保证页面展示、预览与提交请求一致。 */
export function resolvePickupMaxPlayers(playersPerTeam: number, rawMaxPlayers: string): number {
  const minPlayers = resolvePickupMinPlayers(playersPerTeam);
  const trimmed = rawMaxPlayers.trim();
  if (trimmed) {
    const parsed = Number(trimmed);
    if (Number.isInteger(parsed) && parsed >= minPlayers) {
      return parsed;
    }
  }
  return resolvePickupDefaultMaxPlayers(playersPerTeam);
}

/** 切换人制时保留当前替补位数量（例如默认 +4，手动改过替补位则沿用该差值）。 */
export function computeMaxPlayersAfterFormatChange(
  prevPlayersPerTeam: number,
  prevRawMaxPlayers: string,
  nextPlayersPerTeam: number,
): number {
  const prevMin = resolvePickupMinPlayers(prevPlayersPerTeam);
  const prevMax = resolvePickupMaxPlayers(prevPlayersPerTeam, prevRawMaxPlayers);
  const extraSubstitutes = Math.max(0, prevMax - prevMin);
  return resolvePickupMinPlayers(nextPlayersPerTeam) + extraSubstitutes;
}

/** 预览与发布共享的表单校验逻辑。 */
export function validatePickupForm(input: PickupValidationInput): string {
  if (!input.resolvedTitle.trim()) return "请填写约球标题";
  if (!input.location.trim()) return "请填写球场或在地图选点";

  const playersPerTeam = Number(input.playersPerTeam || 0);
  if (!Number.isInteger(playersPerTeam) || playersPerTeam <= 0) return "比赛人制请输入正整数";

  if (!input.isVenueMode) {
    const minPlayers = resolvePickupMinPlayers(playersPerTeam);
    const trimmedMax = input.maxPlayers.trim();
    const maxPlayers = trimmedMax ? Number(trimmedMax) : null;
    if (maxPlayers !== null && (!Number.isInteger(maxPlayers) || maxPlayers <= 0)) {
      return "最大人数请输入正整数";
    }
    if (maxPlayers !== null && maxPlayers < minPlayers) {
      return `最大人数不能少于成行的 ${minPlayers} 人`;
    }
  }

  if (input.feeType === "fixed_amount") {
    const trimmedFee = input.feePerPerson.trim();
    const value = Number(trimmedFee);
    if (!/^\d+(\.\d{1,2})?$/.test(trimmedFee) || !Number.isFinite(value) || value <= 0) {
      return "请填写人均金额，至少 0.01 元，最多两位小数";
    }
  }

  if (input.matchEndTime <= input.holdingDate) return "结束时间必须晚于开始时间";

  return "";
}

/** 从比赛详情回填编辑表单：场馆组局不回填散人约球的全场报名上限，且保持线下结算。 */
export function extractPickupEditForm(detail: AppMatchDetailResponse, isVenueMode: boolean): PickupFormSnapshot {
  const match = detail.match;
  const expectedMode = isVenueMode ? "venue_hosted" : "online_pickup";
  if (match.publication_mode !== expectedMode) {
    throw new Error("比赛类型不匹配");
  }
  const feeType: AppMatchFeeType = match.fee_type
    || ((match.fee_per_person_cents ?? 0) > 0 ? "fixed_amount" : match.is_free ? "free" : "offline_aa");
  const pickupMax = isVenueMode
    ? ""
    : String(detail.groups.find((g) => g.kind === "individual_opponent")?.max_players ?? "");
  return {
    title: match.name,
    location: match.location,
    locationLatitude: match.location_latitude ?? null,
    locationLongitude: match.location_longitude ?? null,
    playersPerTeam: String(match.players_per_team),
    maxPlayers: pickupMax,
    feeType,
    paymentMode: isVenueMode ? "postpaid" : match.payment_mode || "postpaid",
    feePerPerson: (match.fee_per_person_cents ?? 0) > 0 ? String((match.fee_per_person_cents ?? 0) / 100) : "",
    hostColor: match.host_color || "",
    awayColor: match.away_color || "",
    note: match.description || "",
  };
}

/**
 * 构造散人约球 / 场馆组局的创建与更新请求体：
 * - 散人约球始终显式提交最终计算出的报名上限（host_capacity_limit / max_players）；
 * - 场馆组局严禁提交全场报名上限字段，且固定线下结算（postpaid）。
 */
export function buildPickupSubmitPayload(
  input: PickupSubmitInput,
): { createPayload: CreateMatchPayload; updatePayload: Partial<CreateMatchPayload> & { max_players?: number } } {
  const { form, isVenueMode, isEdit } = input;
  const playersPerTeam = Number(form.playersPerTeam);
  const feePerPerson = form.feeType === "fixed_amount" ? Number(form.feePerPerson.trim()) : null;
  const feePerPersonCents = feePerPerson !== null ? Math.round(feePerPerson * 100) : 0;
  const hostColor = form.hostColor.trim();
  const awayColor = form.awayColor.trim();
  const paymentMode = isVenueMode ? "postpaid" : form.paymentMode;

  const createPayload: CreateMatchPayload = {
    name: input.resolvedTitle.trim(),
    publication_mode: isVenueMode ? "venue_hosted" : "online_pickup",
    players_per_team: playersPerTeam,
    start_time: new Date(input.holdingDate).toISOString(),
    end_time: new Date(input.matchEndTime).toISOString(),
    location: form.location.trim(),
    location_latitude: form.locationLatitude ?? undefined,
    location_longitude: form.locationLongitude ?? undefined,
    description: form.note.trim(),
    is_free: form.feeType === "free",
    fee_type: form.feeType,
    payment_mode: paymentMode,
    fee_per_person_cents: feePerPersonCents,
    host_color: isEdit ? hostColor : hostColor || undefined,
    away_color: isEdit ? awayColor : awayColor || undefined,
  };

  if (!isVenueMode) {
    const resolvedMax = resolvePickupMaxPlayers(playersPerTeam, form.maxPlayers);
    createPayload.host_capacity_limit = resolvedMax;
    return {
      createPayload,
      updatePayload: {
        ...createPayload,
        max_players: resolvedMax,
      },
    };
  }

  return {
    createPayload,
    updatePayload: { ...createPayload },
  };
}

/** 构造预览抽屉用的双色球服色卡项；未选择任何颜色时返回空数组。 */
export function buildPreviewKitItems(colorA?: string | null, colorB?: string | null): PickupPreviewKitItem[] {
  const hexA = normalizeKitColorHex(colorA);
  const hexB = normalizeKitColorHex(colorB);
  if (!hexA && !hexB) return [];
  return [
    { color: hexA, label: findKitColorName(hexA) || "待定" },
    { color: hexB, label: findKitColorName(hexB) || "待定" },
  ];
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
