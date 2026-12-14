import type { AvatarItem } from "@/components/ui/avatarTypes";
import type { AppMatchRegistrationGroupSummary, AppMatchSummary } from "@/types/match";
import type { AppTagTone } from "@/types/designSystem";
import { DAY_MS, beijingDateKey, beijingStartOfDay, beijingDateTimeToTimestamp, formatDayNumberLabel, formatDateLabel, formatWeekdayLabel } from "@/utils/datetime";
import { resolveInheritedGuestLimit } from "@/utils/matchCapacity";
import { getMatchPublicationModeLabel } from "@/utils/matchPublicationMode";
import { formatHomeMatchDateBlock } from "@/pages/home/homeMatchDate";
import { resolveMatchPhase } from "../home/homeMatchState";
import { resolveRegistrationWindow } from "@/utils/registrationWindow";
import {
  isValidWeatherCoordinates,
  type DailyWeatherDisplay,
  type WeatherCoordinates,
} from "@/utils/weatherDisplay";

export type HallMatchKindFilter = "all" | "team" | "individual" | "mine";
export type HallMatchSizeFilter = 0 | 5 | 8;

/** 按钮动作：报名（主队及已确认客队成员）、接约（其他球队队长）、凑局（散人）、查看（其他）。 */
export type HallCardActionKind = "register" | "accept" | "join" | "view";

export interface HallViewerContext {
  teamId: number | null;
  isCaptain: boolean;
}

export interface HallMatchCardViewModel {
  id: string;
  detailUrl: string;
  applyUrl: string;
  title: string;
  /** 微信列表行缩略图；空值时按比赛 id 稳定分配默认图。 */
  coverImageUrl: string;
  dateBlock: { monthDay: string; weekday: string; timeLabel: string };
  kindLabel: string;
  kindTone: AppTagTone;
  opponentStateLabel: string;
  opponentStateTone: AppTagTone;
  hostTeamName: string;
  hostTeamId: number | null;
  formatLabel: string;
  venue: string;
  opponentName: string;
  showProgress: boolean;
  progressLabel: string;
  joinedPlayers: number;
  requiredPlayers: number;
  maxPlayers: number;
  hostJoinedLabel: string;
  guestJoinedLabel: string;
  /** 列表进度条：球队约队有客队时为主/客两条，其余单条。 */
  /** avatars 仅在后端返回报名者时存在；未返回时进度条不渲染头像区。 */
  progressBars: Array<{ key: string; label: string; joined: number; required: number | null; max: number | null; avatars?: AvatarItem[] }>;
  actionKind: HallCardActionKind;
  actionLabel: string;
  capacityHint: string;
}

export interface HallCalendarDay {
  key: string;
  badgeLabel: string;
  dayNumber: string;
}

export interface HallDateRailOption {
  key: string;
  top: string;
  day: string;
  showDot: boolean;
  hasDot: boolean;
  weather: DailyWeatherDisplay | null;
}

const KIND_LABELS: Record<AppMatchSummary["publication_mode"], string> = {
  online_team: "球队约队",
  online_individual: "散人约局",
  online_pickup: "散人约球",
  venue_hosted: "场馆组局",
  offline_confirmed: "线下已约",
};

const KIND_TONES: Record<AppMatchSummary["publication_mode"], AppTagTone> = {
  online_team: "blue",
  online_individual: "lime",
  online_pickup: "lime",
  venue_hosted: "lime",
  offline_confirmed: "muted",
};

function findGroupSummary(
  match: AppMatchSummary,
  kind: AppMatchRegistrationGroupSummary["kind"],
): AppMatchRegistrationGroupSummary | undefined {
  return match.registration_groups?.find((group) => group.kind === kind);
}

function isIndividualStyle(match: AppMatchSummary): boolean {
  return match.publication_mode === "online_individual" || match.publication_mode === "online_pickup" || match.publication_mode === "venue_hosted";
}

function toOpponentStateLabel(match: AppMatchSummary): { label: string; tone: AppTagTone } {
  if (isIndividualStyle(match)) {
    return match.opponent_state === "confirmed"
      ? { label: "已成局", tone: "green" }
      : { label: "凑人中", tone: "amber" };
  }
  return match.opponent_state === "confirmed"
    ? { label: "对手已确认", tone: "green" }
    : { label: "招对手中", tone: "amber" };
}

const DEFAULT_VIEWER: HallViewerContext = { teamId: null, isCaptain: false };

function resolveActionKind(match: AppMatchSummary, viewer: HallViewerContext, now: number): HallCardActionKind {
  const registrationWindow = resolveRegistrationWindow({
    now,
    isRegistering: match.status === "registering",
    registrationStartAt: match.registration_start_at,
    registrationEndAt: match.registration_end_at,
    matchEndAt: match.end_time,
  });
  if (registrationWindow.state !== "open") return "view";
  if (isIndividualStyle(match)) {
    return match.opponent_state === "confirmed" ? "view" : "join";
  }
  if (match.publication_mode === "online_team") {
    // 主队及已确认客队成员进入报名；其他球队仅队长可在招募期间进入接约。
    const isHostMember = viewer.teamId !== null && viewer.teamId === match.host_team_id;
    const isGuestMember = viewer.teamId !== null && viewer.teamId === match.away_team_id
      && match.opponent_state === "confirmed";
    if (isHostMember || isGuestMember) {
      return "register";
    }
    if (match.opponent_state === "recruiting" && viewer.teamId !== null && viewer.isCaptain) {
      return "accept";
    }
    return "view";
  }
  return "view";
}

const ACTION_LABELS: Record<HallCardActionKind, string> = {
  register: "去报名",
  accept: "接约",
  join: "去凑局",
  view: "查看详情",
};

/** 后端返回报名者时附带头像列表；旧后端缺失 participants 时不带 avatars 键。 */
function groupAvatars(group: AppMatchRegistrationGroupSummary | undefined): { avatars?: AvatarItem[] } {
  if (!group?.participants) return {};
  return {
    avatars: group.participants.map((participant) => ({
      id: participant.user_id,
      name: participant.nickname || "球友",
      avatarUrl: participant.avatar_url || undefined,
    })),
  };
}

export function toHallMatchCard(
  match: AppMatchSummary,
  viewer: HallViewerContext = DEFAULT_VIEWER,
  now = Date.now(),
): HallMatchCardViewModel {
  const dateLabel = formatDateLabel(match.start_time);
  const phase = resolveMatchPhase(match, new Date(now));
  const isClosed = phase === "ended" || phase === "excluded" || phase === "ongoing";
  const opponentState = phase === "excluded"
    ? { label: "已取消", tone: "muted" as const }
    : phase === "ended"
      ? { label: "已结束", tone: "muted" as const }
      : phase === "ongoing"
        ? { label: "进行中", tone: "green" as const }
        : toOpponentStateLabel(match);
  const individualGroup = findGroupSummary(match, "individual_opponent");
  const hostGroup = findGroupSummary(match, "host_team");

  const isIndividual = isIndividualStyle(match);
  const progressGroup = isIndividual ? individualGroup : hostGroup;
  const requiredPlayers = isIndividual
    ? (individualGroup?.min_players ?? match.players_per_team)
    : (hostGroup?.max_players ?? match.players_per_team);
  const maxPlayers = progressGroup?.max_players ?? requiredPlayers;
  const joinedPlayers = progressGroup?.attending_count ?? 0;

  const hostMax = hostGroup?.max_players;
  const hostJoinedLabel =
    !isIndividual && hostGroup && hostMax
      ? `主队 ${hostGroup.attending_count}/${hostMax}`
      : "";

  // 客队进度与主队并列展示；上限未配置时继承主队（主客同制）。
  const guestGroup = findGroupSummary(match, "guest_team");
  const guestMax = resolveInheritedGuestLimit(hostMax, guestGroup?.max_players);
  const guestJoinedLabel =
    !isIndividual && guestGroup && guestMax
      ? `客队 ${guestGroup.attending_count}/${guestMax}`
      : "";

  // 有客队分组时渲染主/客两条进度条（与详情页一致）；否则保持单条进度。
  const hostMinimum = hostGroup?.min_players ?? (match.players_per_team > 0 ? match.players_per_team : null);
  const guestMinimum = resolveInheritedGuestLimit(hostMinimum, guestGroup?.min_players);
  const venueSides = match.publication_mode === "venue_hosted"
    ? (match.registration_groups ?? []).filter((group) => group.side).sort((left, right) => (left.side ?? "").localeCompare(right.side ?? ""))
    : [];
  const progressBars = venueSides.length
    ? venueSides.map((group) => ({
        key: group.side ?? group.kind,
        label: group.side_team_name || (group.attending_count > 0 ? "散人组" : "虚位以待"),
        joined: group.attending_count,
        required: group.min_players ?? match.players_per_team,
        max: group.max_players,
        ...groupAvatars(group),
      }))
    : !isIndividual && guestGroup
    ? [
        {
          key: "host",
          label: match.host_team_name || "主队",
          joined: hostGroup?.attending_count ?? 0,
          required: hostMinimum,
          max: hostMax ?? null,
          ...groupAvatars(hostGroup),
        },
        {
          key: "guest",
          label: match.away_team_name || "客队",
          joined: guestGroup.attending_count,
          required: guestMinimum,
          max: guestMax,
          ...groupAvatars(guestGroup),
        },
      ]
    : [
        {
          key: "main",
          label: isIndividual ? "凑人进度" : "报名进度",
          joined: joinedPlayers,
          required: progressGroup?.min_players ?? (match.players_per_team > 0 ? match.players_per_team : null),
          max: progressGroup?.max_players ?? null,
          ...groupAvatars(progressGroup),
        },
      ];

  const individualFull = !isClosed && !venueSides.length && isIndividual && individualGroup?.max_players != null
    && individualGroup.max_players > 0 && joinedPlayers >= individualGroup.max_players;
  const capacityHint = individualFull ? "暂时没有名额，可查看比赛详情" : "";
  const actionKind = isClosed || individualFull ? "view" : resolveActionKind(match, viewer, now);

  return {
    id: match.id,
    detailUrl: `/pages/matches/detail?id=${match.id}`,
    applyUrl: `/pages/matches/apply-team/index?id=${match.id}`,
    title: match.name,
    coverImageUrl: match.cover_image_url ?? "",
    dateBlock: formatHomeMatchDateBlock({ dateLabel, dateSource: match.start_time }),
    kindLabel: KIND_LABELS[match.publication_mode] ?? getMatchPublicationModeLabel(match.publication_mode),
    kindTone: KIND_TONES[match.publication_mode] ?? "muted",
    opponentStateLabel: individualFull ? "报名已满" : opponentState.label,
    opponentStateTone: individualFull ? "muted" : opponentState.tone,
    hostTeamName: match.host_team_name,
    hostTeamId: match.host_team_id,
    formatLabel: match.players_per_team > 0 ? `${match.players_per_team} 人制` : "人数待定",
    venue: match.location,
    opponentName: match.away_team_name ?? match.opponent_name ?? "待定",
    showProgress: !!progressGroup,
    progressLabel: isIndividual ? "凑人进度" : "报名进度",
    joinedPlayers,
    requiredPlayers,
    maxPlayers,
    hostJoinedLabel,
    guestJoinedLabel,
    progressBars,
    capacityHint,
    actionKind,
    actionLabel: ACTION_LABELS[actionKind],
  };
}

export function filterHallMatches(
  cards: HallMatchCardViewModel[],
  source: AppMatchSummary[],
  kind: HallMatchKindFilter,
  size: HallMatchSizeFilter,
): HallMatchCardViewModel[] {
  const sourceById = new Map(source.map((match) => [match.id, match]));
  return cards.filter((card) => {
    const match = sourceById.get(card.id);
    if (!match) return false;
    if (kind === "team" && match.publication_mode !== "online_team") return false;
    if (kind === "individual" && !isIndividualStyle(match)) return false;
    if (kind === "mine" && match.is_related_to_me !== true) return false;
    if (size && match.players_per_team !== size) return false;
    return true;
  });
}

export function buildHallCalendarDays(now: Date, dayCount = 7): HallCalendarDay[] {
  const base = beijingStartOfDay(now);
  return Array.from({ length: dayCount }, (_, index) => {
    const timestamp = base + index * DAY_MS;
    return {
      key: beijingDateKey(timestamp),
      badgeLabel: index === 0 ? "今天" : formatWeekdayLabel(timestamp),
      dayNumber: formatDayNumberLabel(timestamp),
    };
  });
}

export function hallDateKey(isoText: string): string {
  return beijingDateKey(isoText);
}

// date_start 为北京时间所选日期零点的真实时刻，接口序列化为 UTC。
export function toBeijingMidnightDate(dateKey: string): Date | null {
  const timestamp = beijingDateTimeToTimestamp(dateKey);
  return Number.isFinite(timestamp) ? new Date(timestamp) : null;
}

/** 优先从当前大厅近期比赛列表中取首个有效场地经纬度；无有效坐标时返回 null 走后端默认坐标。 */
export function resolveHallWeatherCoordinates(
  matches: readonly Pick<AppMatchSummary, "location_latitude" | "location_longitude">[],
): WeatherCoordinates | null {
  for (const match of matches) {
    if (isValidWeatherCoordinates(match.location_latitude, match.location_longitude)) {
      return {
        latitude: match.location_latitude as number,
        longitude: match.location_longitude as number,
      };
    }
  }
  return null;
}

/** 提取大厅比赛列表中的北京时间日期键集合，供日历条展示当日有赛圆点。 */
export function collectHallMatchDateKeys(
  matches: readonly Pick<AppMatchSummary, "start_time">[],
): string[] {
  const keys = new Set<string>();
  for (const match of matches) {
    const key = hallDateKey(match.start_time);
    if (key) keys.add(key);
  }
  return [...keys];
}

/** 将大厅日期列表与天气/有赛标记映射为共享 DateWeatherRail 数据项（首项保留「全部/近期」且不展示天气）。 */
export function buildHallDateRailOptions(params: {
  days: readonly HallCalendarDay[];
  weatherByDate?: Readonly<Record<string, DailyWeatherDisplay>>;
  matchDateKeys?: ReadonlySet<string> | readonly string[];
}): HallDateRailOption[] {
  const matchKeys = params.matchDateKeys instanceof Set
    ? params.matchDateKeys
    : new Set(params.matchDateKeys ?? []);
  const items: HallDateRailOption[] = [
    {
      key: "",
      top: "全部",
      day: "近期",
      showDot: true,
      hasDot: matchKeys.size > 0,
      weather: null,
    },
  ];
  params.days.forEach((day, index) => {
    const top = index === 0 ? "今天" : index === 1 ? "明天" : day.badgeLabel;
    const monthDay = /^\d{4}-\d{2}-\d{2}$/.test(day.key) ? day.key.slice(5) : day.dayNumber;
    items.push({
      key: day.key,
      top,
      day: monthDay,
      showDot: true,
      hasDot: matchKeys.has(day.key),
      weather: params.weatherByDate?.[day.key] ?? null,
    });
  });
  return items;
}
