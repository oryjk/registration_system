import type { AppDailyWeatherItem, WeatherIconKey } from "@/api/weather";
import type { AppMatchDetailResponse, AppMatchPublicationMode, AppMatchSummary } from "@/types/match";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import {
  DAY_MS,
  beijingDateKey,
  beijingDateParts,
  beijingStartOfDay,
  formatTimeLabel,
  formatWeekdayLabel,
  pad,
  parseDateValue,
} from "@/utils/datetime";
import { getMatchPublicationModeLabel } from "@/utils/matchPublicationMode";
import { avatarTone } from "@/utils/viewModels/common";
import { HOME_MATCH_THUMBNAIL_POOL, HOME_REDESIGN_VISUAL_ASSETS } from "@/config/homeVisualAssets";
import { buildHomeActionMatchCardState } from "./homeActionMatchCardState";

export type HomeRedesignTabKey = "upcoming" | "ongoing" | "ended";

export const HOME_REDESIGN_ASSETS = {
  heroBg: HOME_REDESIGN_VISUAL_ASSETS.homeMatchHeroBg,
  homeBanner: HOME_REDESIGN_VISUAL_ASSETS.homeBanner,
  mysteryCrest: HOME_REDESIGN_VISUAL_ASSETS.mysteryShield,
  quickBgPurple: HOME_REDESIGN_VISUAL_ASSETS.quickBgPurple,
  quickBgBlue: HOME_REDESIGN_VISUAL_ASSETS.quickBgBlue,
  quickBgGreen: HOME_REDESIGN_VISUAL_ASSETS.quickBgGreen,
  findGame: HOME_REDESIGN_VISUAL_ASSETS.findGame,
  venueMap: HOME_REDESIGN_VISUAL_ASSETS.venueMap,
  createTeam: HOME_REDESIGN_VISUAL_ASSETS.createTeam,
  tabWave: HOME_REDESIGN_VISUAL_ASSETS.tabWave,
  covers: HOME_MATCH_THUMBNAIL_POOL,
} as const;

export interface HomeRedesignAvatarItem {
  id: number;
  name: string;
  initial: string;
  avatarUrl: string;
  bgColor: string;
}

export interface HomeRedesignHeroViewModel {
  id: string;
  title: string;
  isTeamMatch: boolean;
  homeName: string;
  homeInitial: string;
  homeLogoUrl: string;
  awayName: string;
  awayInitial: string;
  awayLogoUrl: string;
  useMysteryCrest: boolean;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  avatars: HomeRedesignAvatarItem[];
  progressText: string;
  ctaLabel: string;
  ctaVariant: "primary" | "pay" | "joined" | "subtle";
  ctaPulse: boolean;
  sourceCard: HomeMatchCardViewModel;
}

export interface HomeRedesignWeatherViewModel {
  icon: WeatherIconKey;
  iconSrc: string;
  activeIconSrc: string;
  label: string;
  tempText: string;
}

export interface HomeRedesignDateOption {
  key: string;
  top: string;
  day: string;
  hasMatch: boolean;
  weather?: HomeRedesignWeatherViewModel;
}

export interface HomeWeatherCoordinates {
  latitude: number;
  longitude: number;
}

export interface HomeRedesignMatchItem {
  id: string;
  detailUrl: string;
  canOpenDetail: boolean;
  phase: "upcoming" | "ongoing" | "ended";
  dateKey: string;
  monthDay: string;
  timeLabel: string;
  title: string;
  venue: string;
  kindLabel: string;
  kindTone: "green" | "primary";
  formatLabel: string;
  feeLabel: string;
  scoreLabel: string | null;
  coverUrl: string;
  fallbackCoverUrl: string;
  avatars: HomeRedesignAvatarItem[];
  joined: number;
  required: number;
  max: number | null;
  progressPct: number;
  isReady: boolean;
  showProgressBar: boolean;
  progressText: string;
  ctaLabel: string;
  ctaVariant: "primary" | "joined" | "muted";
  startMs: number;
  sourceCard: HomeMatchCardViewModel;
}

const AVATAR_TONE_COLORS: Record<string, string> = {
  blue: "#2563eb",
  teal: "#0891b2",
  violet: "#7c3aed",
  pink: "#db2777",
  orange: "#ea580c",
  green: "#059669",
  indigo: "#4f46e5",
  sky: "#0284c7",
  purple: "#9333ea",
};
const AVATAR_COLOR_PALETTE = Object.values(AVATAR_TONE_COLORS);

export function resolveAvatarBgColor(toneOrUserId: string | number): string {
  if (typeof toneOrUserId === "string" && AVATAR_TONE_COLORS[toneOrUserId]) {
    return AVATAR_TONE_COLORS[toneOrUserId];
  }
  const seed = typeof toneOrUserId === "number"
    ? Math.abs(toneOrUserId)
    : Array.from(toneOrUserId).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_COLOR_PALETTE[seed % AVATAR_COLOR_PALETTE.length] ?? "#4f46e5";
}

/** 稳定伪随机选择本地 4 张球场实景缩略图，同一比赛刷新/重排保持一致。 */
export function pickHomeRedesignCover(matchId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < matchId.length; i++) {
    hash = Math.imul(hash ^ matchId.charCodeAt(i), 16777619) >>> 0;
  }
  return HOME_REDESIGN_ASSETS.covers[hash % HOME_REDESIGN_ASSETS.covers.length] ?? HOME_REDESIGN_ASSETS.covers[0];
}

function isValidIso(value?: string | null): value is string {
  return !!value && Number.isFinite(parseDateValue(value).getTime());
}

function formatMonthDayDash(iso: string): string {
  const parts = beijingDateParts(iso);
  if (!Number.isFinite(parts.month) || !Number.isFinite(parts.day)) return "--";
  return `${pad(parts.month)}-${pad(parts.day)}`;
}

function formatHeroDateCopy(iso: string | undefined, now: Date): string {
  if (!isValidIso(iso)) return "日期待定";
  const targetKey = beijingDateKey(iso);
  const todayStart = beijingStartOfDay(now);
  const todayKey = beijingDateKey(todayStart);
  const tomorrowKey = beijingDateKey(todayStart + DAY_MS);
  const monthDay = formatMonthDayDash(iso);
  if (targetKey === todayKey) return `${monthDay} 今天`;
  if (targetKey === tomorrowKey) return `${monthDay} 明天`;
  return `${monthDay} ${formatWeekdayLabel(iso)}`;
}

function formatBriefFeeLabel(match?: Pick<AppMatchSummary, "fee_type" | "is_free" | "fee_per_person_cents"> | null): string {
  if (!match) return "";
  if (match.fee_type === "team_fund") return "队费扣除";
  if (match.fee_type === "offline_aa") return "线下 AA";
  if (match.is_free === true) return "免费";
  if (typeof match.fee_per_person_cents === "number" && match.fee_per_person_cents > 0) {
    const yuan = (match.fee_per_person_cents / 100).toFixed(2).replace(/\.00$/, "");
    return `¥${yuan}/人`;
  }
  return "";
}

function normalizeOpponentName(name?: string | null): { displayName: string; isMystery: boolean } {
  const trimmed = name?.trim() ?? "";
  if (!trimmed || trimmed === "待定" || trimmed === "神秘之师" || trimmed === "线下对手") {
    return { displayName: trimmed && trimmed !== "待定" ? trimmed : "神秘之师", isMystery: true };
  }
  return { displayName: trimmed, isMystery: false };
}

function buildProgressSummary(joined: number, required: number, max: number | null, phase: "upcoming" | "ongoing" | "ended"): {
  progressText: string;
  progressPct: number;
  isReady: boolean;
} {
  if (phase === "ended") {
    return {
      progressText: joined > 0 ? `出勤 ${joined} 人` : "比赛已结束",
      progressPct: 100,
      isReady: true,
    };
  }
  const hasMax = max !== null && max > 0;
  const target = hasMax ? max : Math.max(required, 1);
  const pct = Math.min(100, Math.max(joined > 0 ? 8 : 0, Math.round((joined / target) * 100)));
  const isReady = required <= 0 || joined >= required;
  const countPart = hasMax ? `已报 ${joined}/${max}人` : `已报 ${joined}人`;
  if (phase === "ongoing") {
    return { progressText: `${countPart} · 进行中`, progressPct: pct, isReady: true };
  }
  if (!isReady) {
    return { progressText: `${countPart} · 差${Math.max(required - joined, 1)}人成行`, progressPct: pct, isReady: false };
  }
  if (hasMax) {
    const remain = Math.max(0, max - joined);
    return {
      progressText: remain > 0 ? `${countPart} · 剩${remain}位` : `${countPart} · 已满员`,
      progressPct: pct,
      isReady: true,
    };
  }
  return { progressText: `${countPart} · 已成行`, progressPct: pct, isReady: true };
}

/** 构造首页顶部暗夜 Hero 卡片展示模型（按用户最新要求不展示顶部双胶囊 label）。 */
export function buildHomeRedesignHero(
  card: HomeMatchCardViewModel,
  detail: AppMatchDetailResponse | null = null,
  now = new Date(),
): HomeRedesignHeroViewModel {
  const actionState = buildHomeActionMatchCardState(card, detail, now);
  const matchedDetail = detail?.match.id === card.id ? detail : null;
  const match = matchedDetail?.match;
  const group = matchedDetail?.groups.find((item) => item.id === card.registrationGroupId);

  const isPickupNoTeam = match?.publication_mode === "online_pickup" || (!actionState.hostTeamName && card.signupScope === "external");
  const homeName = actionState.hostTeamName || card.title;
  const awayRaw = match?.away_team_name?.trim() || actionState.opponent;
  const awayLogoUrl = match?.away_team_logo_url?.trim() || "";
  const opponent = normalizeOpponentName(awayRaw);

  const rawStart = match?.start_time ?? card.dateSource;
  const dateLabel = formatHeroDateCopy(rawStart, now);
  const timeLabel = isValidIso(rawStart) ? formatTimeLabel(rawStart) : card.dateBlock.timeLabel || "--:--";

  const avatars: HomeRedesignAvatarItem[] = actionState.avatars.slice(0, 5).map((item, idx) => ({
    id: item.id ?? idx,
    name: item.name,
    initial: (item.name || "球").slice(0, 1),
    avatarUrl: item.avatarUrl ?? "",
    bgColor: resolveAvatarBgColor(item.id ?? idx),
  }));

  const joined = actionState.joined;
  const required = group
    ? (group.min_players ?? (match?.players_per_team || 0))
    : (card.requiredPlayers || 0);
  const max = group
    ? group.max_players
    : (card.maxPlayers > 0 ? card.maxPlayers : null);

  const { progressText } = buildProgressSummary(joined, required, max, actionState.phase === "excluded" ? "ended" : actionState.phase);

  const myStatus = group
    ? (group.my_registration?.status ?? "unknown")
    : (card.myStatus === "参加" ? "attending" : card.myStatus === "请假" ? "leave" : "unknown");

  let ctaLabel = "去报名";
  let ctaVariant: HomeRedesignHeroViewModel["ctaVariant"] = "primary";
  let ctaPulse = false;
  if (myStatus === "attending") {
    const needPay = actionState.statusLabel.includes("待支付");
    ctaLabel = needPay ? "去支付" : "已报名";
    ctaVariant = needPay ? "pay" : "joined";
    ctaPulse = needPay;
  } else if (myStatus === "leave") {
    ctaLabel = "改报名";
    ctaVariant = "primary";
  } else if (actionState.availability && actionState.availability !== "报名状态待确认") {
    ctaLabel = "看详情";
    ctaVariant = "subtle";
  } else {
    ctaLabel = "去报名";
    ctaVariant = "primary";
    ctaPulse = actionState.phase === "upcoming";
  }

  return {
    id: card.id,
    title: actionState.title,
    isTeamMatch: !isPickupNoTeam,
    homeName,
    homeInitial: homeName.slice(0, 1) || "主",
    homeLogoUrl: actionState.hostTeamLogoUrl,
    awayName: opponent.displayName,
    awayInitial: opponent.displayName.slice(0, 1) || "客",
    awayLogoUrl,
    useMysteryCrest: !awayLogoUrl,
    dateLabel,
    timeLabel,
    venue: actionState.venue,
    avatars,
    progressText,
    ctaLabel,
    ctaVariant,
    ctaPulse,
    sourceCard: card,
  };
}

const VALID_WEATHER_ICONS: ReadonlySet<WeatherIconKey> = new Set<WeatherIconKey>([
  "sunny",
  "partly_cloudy",
  "cloudy",
  "rain",
  "heavy_rain",
  "storm",
  "snow",
  "fog",
  "wind",
]);

function normalizeWeatherIcon(icon: string | undefined): WeatherIconKey {
  if (icon && VALID_WEATHER_ICONS.has(icon as WeatherIconKey)) {
    return icon as WeatherIconKey;
  }
  return "cloudy";
}

function isValidCoordinatePair(lat?: number | null, lon?: number | null): boolean {
  if (typeof lat !== "number" || typeof lon !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return false;
  if (lat === 0 && lon === 0) return false;
  return true;
}

/** 优先从最近待开赛的比赛场地提取坐标；本队无有效坐标时回退公共约球场地，再无则返回 null（走后端默认城市）。 */
export function resolveHomeWeatherCoordinates(params: {
  upcomingMatches: readonly HomeMatchCardViewModel[];
  details?: Readonly<Record<string, { detail?: AppMatchDetailResponse | null }>>;
  publicMatches?: readonly AppMatchSummary[];
}): HomeWeatherCoordinates | null {
  for (const card of params.upcomingMatches) {
    if (isValidCoordinatePair(card.latitude, card.longitude)) {
      return { latitude: card.latitude as number, longitude: card.longitude as number };
    }
    const detailMatch = params.details?.[card.id]?.detail?.match;
    if (detailMatch && isValidCoordinatePair(detailMatch.location_latitude, detailMatch.location_longitude)) {
      return {
        latitude: detailMatch.location_latitude as number,
        longitude: detailMatch.location_longitude as number,
      };
    }
  }
  for (const item of params.publicMatches ?? []) {
    if (isValidCoordinatePair(item.location_latitude, item.location_longitude)) {
      return {
        latitude: item.location_latitude as number,
        longitude: item.location_longitude as number,
      };
    }
  }
  return null;
}

/** 将后端按日天气列表转为按北京时间日期索引的轻量展示模型，仅保留当天及未来日期。 */
export function indexHomeDailyWeather(
  items: readonly AppDailyWeatherItem[],
  now: Date,
): Record<string, HomeRedesignWeatherViewModel> {
  const todayKey = beijingDateKey(beijingStartOfDay(now));
  const map: Record<string, HomeRedesignWeatherViewModel> = {};
  for (const item of items) {
    const dateKey = item.date?.trim();
    if (!dateKey || dateKey < todayKey) continue;
    if (!Number.isFinite(item.temp_min_c) || !Number.isFinite(item.temp_max_c)) continue;
    const min = Math.round(item.temp_min_c);
    const max = Math.round(item.temp_max_c);
    const low = Math.min(min, max);
    const high = Math.max(min, max);
    const icon = normalizeWeatherIcon(item.icon);
    map[dateKey] = {
      icon,
      iconSrc: `/static/weather-icons/${icon}.png`,
      activeIconSrc: `/static/weather-icons/${icon}-active.png`,
      label: item.label?.trim() || "多云",
      tempText: `${low}°/${high}°`,
    };
  }
  return map;
}

/** 构造 7 天日期选择条（严格北京时间：今天/明天/周X 共 6 天 + 全部/近期；仅当天及未来日期格挂载天气）。 */
export function buildHomeDateRail(
  now: Date,
  matchDateKeys: ReadonlySet<string>,
  weatherByDate?: Readonly<Record<string, HomeRedesignWeatherViewModel>>,
): HomeRedesignDateOption[] {
  const startOfToday = beijingStartOfDay(now);
  const todayKey = beijingDateKey(startOfToday);
  const days: HomeRedesignDateOption[] = [];
  for (let offset = 0; offset < 6; offset++) {
    const ts = startOfToday + offset * DAY_MS;
    const key = beijingDateKey(ts);
    const parts = beijingDateParts(ts);
    const top = offset === 0 ? "今天" : offset === 1 ? "明天" : formatWeekdayLabel(ts);
    const weather = key >= todayKey ? weatherByDate?.[key] : undefined;
    days.push({
      key,
      top,
      day: `${pad(parts.month)}-${pad(parts.day)}`,
      hasMatch: matchDateKeys.has(key),
      ...(weather ? { weather } : {}),
    });
  }
  days.push({
    key: "all",
    top: "全部",
    day: "近期",
    hasMatch: matchDateKeys.size > 0,
  });
  return days;
}

function resolveKindTone(mode?: AppMatchPublicationMode, label?: string): "green" | "primary" {
  if (mode === "online_pickup" || mode === "online_individual" || mode === "venue_hosted") return "green";
  if (label && (label.includes("散人") || label.includes("场馆"))) return "green";
  return "primary";
}

function compactFormatLabel(label: string): string {
  return label.replace(/\s+/g, "");
}

/** 将首页已有 HomeMatchCardViewModel 转为新版列表项（进行中/历史战报/我方即将开赛）。 */
export function fromHomeCardToRedesignItem(
  card: HomeMatchCardViewModel,
  detail: AppMatchDetailResponse | null = null,
): HomeRedesignMatchItem {
  const matchedDetail = detail?.match.id === card.id ? detail : null;
  const rawStart = matchedDetail?.match.start_time ?? card.dateSource;
  const validStart = isValidIso(rawStart);
  const dateKey = validStart ? beijingDateKey(rawStart) : "";
  const monthDay = validStart ? formatMonthDayDash(rawStart) : card.dateBlock.monthDay.replace("/", "-");
  const timeLabel = validStart ? formatTimeLabel(rawStart) : card.dateBlock.timeLabel;
  const startMs = validStart ? parseDateValue(rawStart).getTime() : 0;

  const avatars: HomeRedesignAvatarItem[] = card.participantAvatars.slice(0, 4).map((item) => ({
    id: item.userId,
    name: item.displayText,
    initial: item.displayText.slice(0, 1) || "球",
    avatarUrl: item.avatarUrl,
    bgColor: resolveAvatarBgColor(item.tone || item.userId),
  }));

  const joined = card.phase === "ended"
    ? (card.joinedPlayers || card.participantAvatars.length)
    : card.joinedPlayers;
  const required = card.requiredPlayers || 0;
  const max = card.maxPlayers > 0 ? card.maxPlayers : null;
  const { progressText, progressPct, isReady } = buildProgressSummary(joined, required, max, card.phase);

  const isJoined = card.myStatus === "参加";
  const ctaLabel = card.phase === "ended"
    ? "看战报"
    : card.phase === "ongoing"
      ? "看详情"
      : isJoined
        ? "已报名"
        : card.canRegister
          ? "去报名"
          : "看详情";
  const ctaVariant: HomeRedesignMatchItem["ctaVariant"] = card.phase !== "upcoming"
    ? "muted"
    : isJoined
      ? "joined"
      : card.canRegister
        ? "primary"
        : "muted";

  return {
    id: card.id,
    detailUrl: card.detailUrl,
    canOpenDetail: card.canOpenDetail,
    phase: card.phase,
    dateKey,
    monthDay,
    timeLabel,
    title: card.title,
    venue: card.venue || "场地待定",
    kindLabel: card.publicationModeLabel || card.signupScopeLabel,
    kindTone: resolveKindTone(matchedDetail?.match.publication_mode, card.publicationModeLabel),
    formatLabel: compactFormatLabel(card.formatLabel),
    feeLabel: formatBriefFeeLabel(matchedDetail?.match),
    scoreLabel: card.scoreLabel,
    coverUrl: card.coverImageUrl?.trim() || "",
    fallbackCoverUrl: pickHomeRedesignCover(card.id),
    avatars,
    joined,
    required,
    max,
    progressPct,
    isReady,
    showProgressBar: card.phase !== "ended" && (required > 0 || (max !== null && max > 0) || joined > 0),
    progressText,
    ctaLabel,
    ctaVariant,
    startMs,
    sourceCard: card,
  };
}

/** 将约队大厅列表项（AppMatchSummary）转为新版首页「热门约球」列表项。 */
export function fromPublicMatchToRedesignItem(summary: AppMatchSummary, fallbackCard: HomeMatchCardViewModel): HomeRedesignMatchItem {
  const validStart = isValidIso(summary.start_time);
  const dateKey = validStart ? beijingDateKey(summary.start_time) : "";
  const monthDay = validStart ? formatMonthDayDash(summary.start_time) : fallbackCard.dateBlock.monthDay.replace("/", "-");
  const timeLabel = validStart ? formatTimeLabel(summary.start_time) : fallbackCard.dateBlock.timeLabel;
  const startMs = validStart ? parseDateValue(summary.start_time).getTime() : 0;

  const groups = summary.registration_groups ?? [];
  const primaryGroup = summary.publication_mode === "online_pickup" || summary.publication_mode === "online_individual"
    ? (groups.find((g) => g.kind === "individual_opponent") ?? groups[0])
    : (groups.find((g) => g.kind === "host_team") ?? groups[0]);

  const joined = primaryGroup
    ? primaryGroup.attending_count
    : groups.reduce((sum, g) => sum + g.attending_count, 0);
  const required = primaryGroup?.min_players ?? (summary.players_per_team || 0);
  const max = primaryGroup?.max_players ?? null;
  const { progressText, progressPct, isReady } = buildProgressSummary(joined, required, max, "upcoming");

  const rawParticipants = primaryGroup?.participants ?? [];
  const avatars: HomeRedesignAvatarItem[] = rawParticipants.slice(0, 4).map((p) => ({
    id: p.user_id,
    name: p.nickname || `U${p.user_id}`,
    initial: (p.nickname || "球").slice(0, 1),
    avatarUrl: p.avatar_url ?? "",
    bgColor: resolveAvatarBgColor(avatarTone(p.user_id)),
  }));

  return {
    id: summary.id,
    detailUrl: `/pages/matches/detail?id=${summary.id}`,
    canOpenDetail: true,
    phase: "upcoming",
    dateKey,
    monthDay,
    timeLabel,
    title: summary.name,
    venue: summary.location || "场地待定",
    kindLabel: getMatchPublicationModeLabel(summary.publication_mode),
    kindTone: resolveKindTone(summary.publication_mode),
    formatLabel: summary.players_per_team > 0 ? `${summary.players_per_team}人制` : "人数待定",
    feeLabel: formatBriefFeeLabel(summary),
    scoreLabel: null,
    coverUrl: summary.cover_image_url?.trim() || "",
    fallbackCoverUrl: pickHomeRedesignCover(summary.id),
    avatars,
    joined,
    required,
    max,
    progressPct,
    isReady,
    showProgressBar: required > 0 || (max !== null && max > 0) || joined > 0,
    progressText,
    ctaLabel: "去报名",
    ctaVariant: "primary",
    startMs,
    sourceCard: fallbackCard,
  };
}

/** 合并本队待处理比赛（去除顶部当前 Hero 主卡）与公共热门约球，按比赛 ID 去重并按开赛时间升序。 */
export function mergeUpcomingFeedItems(options: {
  myUpcoming: HomeRedesignMatchItem[];
  publicUpcoming: HomeRedesignMatchItem[];
  heroMatchId?: string | null;
  selectedDateKey: string;
}): HomeRedesignMatchItem[] {
  const byId = new Map<string, HomeRedesignMatchItem>();
  for (const item of options.myUpcoming) {
    if (options.heroMatchId && item.id === options.heroMatchId) continue;
    byId.set(item.id, item);
  }
  for (const item of options.publicUpcoming) {
    if (options.heroMatchId && item.id === options.heroMatchId) continue;
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  const merged = [...byId.values()].sort((a, b) => a.startMs - b.startMs || a.id.localeCompare(b.id));
  if (!options.selectedDateKey || options.selectedDateKey === "all") return merged;
  return merged.filter((item) => item.dateKey === options.selectedDateKey);
}
