import { getMatchDetail } from "@/api/match";
import { getTeamDetail } from "@/api/team";
import type { AppMatchDetailResponse, AppMatchGroupDetail, AppMatchParticipant, AppMatchRegistration, AppMatchSummary } from "@/types/match";
import type { BackendActivity, BackendRegistration, BackendTeam, BackendTeamMember, BackendUser } from "@/types/backend";
import { getMatchPublicationModeLabel } from "@/utils/matchPublicationMode";
import { activeVenueSides } from "./venueSideState";

export interface PublicMatchDetailData {
  activity: BackendActivity;
  activityUsers: BackendRegistration[];
  usersById: Record<number, BackendUser>;
  sourceTeamRegistrationCount: number;
  myRegistration: AppMatchRegistration | null;
  registrationGroupId: string;
  publicationModeLabel: string;
  /** Go 比赛原始对象；接约申请管理等功能依赖 publication_mode / opponent_state。 */
  sourceMatch: AppMatchSummary;
  /** 球队约队的主/客队报名分组（各自进度），供详情页展示双方进度条。 */
  teamGroups: MatchTeamGroupSummary[];
  /** 当前选中报名组的最小人数（管理端「最小人数」）；散人约球的报名进度以它为目标。 */
  selectedGroupMinPlayers: number | null;
  selectedGroupMaxPlayers: number | null;
  selectedGroupKind: AppMatchGroupDetail["kind"] | null;
  /** 场馆组局的有效报名组，用于展示两边状态；其他比赛类型为空。 */
  venueGroups: AppMatchGroupDetail[];
  /** 是否存在开放中的散人报名组：没有它且用户未加入任何球队时，个人报名无路径，引导先加入球队。 */
  hasOpenIndividualGroup: boolean;
}

export interface MatchTeamGroupSummary {
  id: string;
  kind: "host_team" | "guest_team";
  teamId: number | null;
  attendingCount: number;
  participants?: AppMatchParticipant[];
  minPlayers: number | null;
  maxPlayers: number | null;
}

function isTeamGroup(group: AppMatchGroupDetail): group is AppMatchGroupDetail & { kind: "host_team" | "guest_team" } {
  return group.kind === "host_team" || group.kind === "guest_team";
}

function toTeamGroupSummaries(groups: AppMatchGroupDetail[]): MatchTeamGroupSummary[] {
  return groups
    .filter(isTeamGroup)
    .map((group) => ({
      id: group.id,
      kind: group.kind,
      teamId: group.team_id ?? null,
      attendingCount: group.attending_count ?? 0,
      participants: group.participants ?? [],
      minPlayers: group.min_players ?? null,
      maxPlayers: group.max_players ?? null,
    }));
}

export interface AuthenticatedMatchDetailContext {
  teamsById: Record<number, BackendTeam>;
  currentUserStand: number;
  currentTeamMembers: BackendTeamMember[];
  currentTeamMembersTeamId: number | null;
}

export const MATCH_API_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MATCH_ANY_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MATCH_SCENE_COMPACT_UUID_PATTERN = /^[0-9a-f]{32}$/i;

/** 将小程序码 scene（32 位无横杠 UUID）或标准 UUID 规范化为带横杠小写 UUID。 */
export function restoreMatchUuidFromScene(raw: string): string {
  const cleaned = raw.trim();
  if (MATCH_ANY_UUID_PATTERN.test(cleaned)) return cleaned.toLowerCase();
  if (MATCH_SCENE_COMPACT_UUID_PATTERN.test(cleaned)) {
    const hex = cleaned.toLowerCase();
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return "";
}

/** 解析比赛详情页入参：优先 id / matchId，兼容扫码小程序码携带的 scene（32 位无横杠 UUID）。 */
export function resolveMatchDetailIdFromOptions(options?: Record<string, unknown>): string {
  if (!options) return "";
  for (const key of ["id", "matchId", "scene"] as const) {
    const raw = options[key];
    if (raw === undefined || raw === null) continue;
    let decoded = String(raw).trim();
    try {
      decoded = decodeURIComponent(decoded).trim();
    } catch {
      // 保留原始字符串继续尝试解析
    }
    const uuid = restoreMatchUuidFromScene(decoded);
    if (uuid) return uuid;
    if (key !== "scene" && decoded) return decoded;
  }
  return "";
}

export interface MatchDetailDataLoaders {
  getMatchDetail: typeof getMatchDetail;
  getTeamDetail: typeof getTeamDetail;
}

export interface MatchDetailGroupSelection {
  preferredGroupId?: string;
  currentTeamId?: number | null;
}

const defaultMatchDetailDataLoaders: MatchDetailDataLoaders = {
  getMatchDetail,
  getTeamDetail,
};

function toActivityStatusCode(status: AppMatchSummary["status"]): number {
  switch (status) {
    case "ongoing":
      return 1;
    case "ended":
      return 2;
    case "cancelled":
      return 3;
    default:
      return 0;
  }
}

export function toBackendActivity(match: AppMatchSummary, group?: AppMatchGroupDetail): BackendActivity {
  return {
    id: match.id,
    name: match.name,
    location: match.location,
    location_latitude: match.location_latitude,
    location_longitude: match.location_longitude,
    status: toActivityStatusCode(match.status),
    holding_date: match.start_time,
    start_time: match.start_time,
    end_time: match.end_time,
    registration_start_at: match.registration_start_at,
    registration_end_at: match.registration_end_at,
    opposing: match.opponent_name ?? match.away_team_name,
    cover: match.cover_image_url?.trim() || null,
    description: match.description,
    home_team_id: match.host_team_id,
    away_team_id: match.away_team_id,
    color: match.host_color ?? "",
    opposing_color: match.away_color ?? "",
    host_shorts_color: match.host_shorts_color ?? null,
    host_socks_color: match.host_socks_color ?? null,
    away_shorts_color: match.away_shorts_color ?? null,
    away_socks_color: match.away_socks_color ?? null,
    share_bg_image_url: match.share_bg_image_url ?? null,
    share_bg_unlocked: match.share_bg_unlocked ?? false,
    players_per_team: match.players_per_team,
    // 场馆组局的球队边不设上限。
    team_capacity_limit: group?.max_players ?? (group?.side ? undefined : match.players_per_team),
    match_kind: "external",
    source_activity_id: null,
    team_registration_count: group?.attending_count ?? null,
    team_checkin_configs: [],
    host_score: match.host_score ?? null,
    away_score: match.away_score ?? null,
  };
}

export function toRegistrationStandCode(status: AppMatchRegistration["status"] | null | undefined): number {
  switch (status) {
    case "attending":
      return 1;
    case "leave":
      return 2;
    case "absent":
      return 3;
    default:
      return 0;
  }
}

export function toBackendRegistration(
  registration: AppMatchRegistration,
  currentUserId: number,
  operationTime: string,
): BackendRegistration {
  return {
    user_id: currentUserId,
    stand: toRegistrationStandCode(registration.status),
    registration_count: registration.registration_count,
    paid: 0,
    operation_time: operationTime,
  };
}

function toBackendParticipantUser(participant: AppMatchParticipant): BackendUser {
  return {
    id: participant.user_id,
    open_id: "",
    username: "",
    nickname: participant.nickname,
    real_name: "",
    avatar_url: participant.avatar_url ?? "",
    phone_number: "",
    is_manager: false,
    is_venue: false,
  };
}

export function buildPublicMatchApiDetailData(
  matchDetail: AppMatchDetailResponse,
  currentUserId?: number,
  selection: MatchDetailGroupSelection = {},
): PublicMatchDetailData {
  // 场馆组局的球队被移出后，旧报名组和其中的报名都不再有效。
  const venueGroups = activeVenueSides(matchDetail.groups);
  const groups = matchDetail.match.publication_mode === "venue_hosted" ? venueGroups : matchDetail.groups;
  const group =
    groups.find((item) => item.my_registration && item.my_registration.status !== "cancelled") ??
    groups.find((item) => item.my_registration) ??
    groups.find((item) => item.id === selection.preferredGroupId) ??
    (selection.currentTeamId != null
      ? groups.find((item) => item.team_id === selection.currentTeamId)
      : undefined) ??
    groups.find((item) => item.kind === "individual_opponent" && item.status === "open") ??
    groups.find((item) => item.status === "open") ??
    groups[0];
  const activity = toBackendActivity(matchDetail.match, group);
  const myRegistration = group?.my_registration ?? null;
  const participants = group?.participants ?? [];
  // 三态报名板需要全部队友的出勤状态：attending→已报名、leave→请假，其余（unknown/absent/cancelled）由页面归入未报名组。
  // operation_time 用报名落库时间，保证「已报名队员」按报名先后升序；旧数据缺失时回退比赛更新时间。
  const activityUsers: BackendRegistration[] = participants.map((participant) => ({
    ...toBackendRegistration(
      { status: participant.status, registration_count: participant.registration_count ?? 1 },
      participant.user_id,
      participant.registered_at ?? matchDetail.match.updated_at,
    ),
    ...(participant.is_paid_member === undefined ? {} : { is_paid_member: participant.is_paid_member }),
    ...(participant.team_attended_count === undefined ? {} : { team_attended_count: participant.team_attended_count }),
    ...(participant.team_attendance_rank === undefined ? {} : { team_attendance_rank: participant.team_attendance_rank }),
    ...(participant.team_participation_points === undefined ? {} : { team_participation_points: participant.team_participation_points }),
    ...(participant.team_cumulative_participation_points === undefined ? {} : { team_cumulative_participation_points: participant.team_cumulative_participation_points }),
    ...(participant.team_participation_rank === undefined ? {} : { team_participation_rank: participant.team_participation_rank }),
  }));
  if (myRegistration && currentUserId && !activityUsers.some((item) => item.user_id === currentUserId)) {
    activityUsers.push(toBackendRegistration(myRegistration, currentUserId, matchDetail.match.updated_at));
  }

  return {
    activity,
    activityUsers,
    usersById: Object.fromEntries(participants.map((participant) => [
      participant.user_id,
      toBackendParticipantUser(participant),
    ])),
    myRegistration,
    registrationGroupId: group?.id ?? "",
    publicationModeLabel: getMatchPublicationModeLabel(matchDetail.match.publication_mode),
    sourceMatch: matchDetail.match,
    teamGroups: toTeamGroupSummaries(groups),
    hasOpenIndividualGroup: matchDetail.groups.some((item) => item.kind === "individual_opponent" && item.status === "open"),
    selectedGroupMinPlayers: group?.min_players ?? null,
    selectedGroupMaxPlayers: group?.max_players ?? null,
    selectedGroupKind: group?.kind ?? null,
    venueGroups,
    sourceTeamRegistrationCount: Math.max(
      Number(activity.team_registration_count ?? 0)
        - activityUsers.filter((item) => item.stand === 1).reduce((total, item) => total + item.registration_count, 0),
      0,
    ),
  };
}

export async function loadPublicMatchDetailData(
  matchId: string,
  currentUserId?: number,
  selection: MatchDetailGroupSelection = {},
  loaders: MatchDetailDataLoaders = defaultMatchDetailDataLoaders,
): Promise<PublicMatchDetailData> {
  if (!MATCH_API_ID_PATTERN.test(matchId)) {
    throw new Error("该比赛链接已失效，请从约球大厅重新打开比赛");
  }
  return buildPublicMatchApiDetailData(await loaders.getMatchDetail(matchId), currentUserId, selection);
}

export async function loadAuthenticatedMatchDetailContext(
  params: {
    activity: BackendActivity;
    activityUsers: BackendRegistration[];
    myRegistration?: AppMatchRegistration | null;
    currentTeamId?: number | null;
    /** 选中报名组的球队；显式 null 表示个人组，不使用其他球队名册。 */
    registrationTeamId?: number | null;
    currentUserId?: number;
  },
  loaders: Pick<MatchDetailDataLoaders, "getTeamDetail"> = defaultMatchDetailDataLoaders,
): Promise<AuthenticatedMatchDetailContext> {
  const { activity, activityUsers, myRegistration, currentTeamId, currentUserId, registrationTeamId } = params;
  const teamIds = [...new Set([activity.home_team_id, activity.away_team_id, registrationTeamId])].filter((teamId): teamId is number => typeof teamId === "number");
  // 球队详情接口仅成员可读：非成员浏览广场比赛详情时会 403，拿不到就跳过，
  // 不能让它把整个详情页拖进「会话失败」分支（会被误判为游客）。
  const fetchedTeamDetails = (await Promise.all(teamIds.map(async (teamId) => {
    try {
      return await loaders.getTeamDetail(teamId);
    } catch {
      return null;
    }
  }))).filter((detail): detail is Awaited<ReturnType<typeof loaders.getTeamDetail>> => detail !== null);
  const fetchedTeams = fetchedTeamDetails.map((detail) => detail.team);
  // 显式选择报名组时，名册跟随该组球队，避免双队成员首次报名时取到另一队数据。
  // 旧调用未指定报名组时保留当前球队/活跃成员的兜底。
  const rosterDetail = registrationTeamId !== undefined
    ? fetchedTeamDetails.find(detail => detail.team.id === registrationTeamId)
    : fetchedTeamDetails.find((detail) => detail.team.id === currentTeamId)
    ?? fetchedTeamDetails.find((detail) => detail.members.some((member) => member.user_id === currentUserId && member.status === 1));
  const currentTeamMembers = rosterDetail?.members ?? [];

  return {
    teamsById: Object.fromEntries(fetchedTeams.map((team) => [team.id, team])),
    currentUserStand: myRegistration
      ? toRegistrationStandCode(myRegistration.status)
      : activityUsers.find((item) => item.user_id === currentUserId)?.stand ?? 0,
    currentTeamMembers,
    currentTeamMembersTeamId: rosterDetail?.team.id ?? null,
  };
}
