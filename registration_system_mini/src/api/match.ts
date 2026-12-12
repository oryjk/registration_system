import { parseDateValue } from "@/utils/datetime";
import { getAccessToken } from "@/utils/authStorage";
import type {
  BackendApiResponse,
  BackendMatchShareBgResult,
  BackendMatchSettleResult,
  BackendMatchSettlementSummary,
} from "@/types/backend";
import type {
  AppMatchDetailResponse,
  AppMatchHomeResponse,
  AppMatchListResponse,
  AppMatchListScope,
  AppMatchPaymentMode,
  AppMatchPublicationMode,
  AppMatchRegistration,
  AppMatchStatus,
  AppMatchSummary,
} from "@/types/match";
import { buildQueryString } from "@/utils/queryString";
import { ApiRequestError, requestApi, uploadThroughAppApi } from "@/utils/request";

export function getMatchHome() {
  return requestApi<AppMatchHomeResponse>({ url: "/matches/home", auth: true });
}

export interface ListMatchesParams {
  scope: AppMatchListScope;
  status?: AppMatchStatus;
  search?: string;
  startsAfter?: Date | string;
  /** 只保留 end_time 晚于该时刻且未取消的比赛（「未结束」过滤）。 */
  endsAfter?: Date | string;
  /** 只保留有主队的比赛（散人约球无主队，无法联系队长）。 */
  hostTeamOnly?: boolean;
  dateStart?: Date | string;
  publicationModes?: AppMatchPublicationMode[];
  page: number;
  pageSize: number;
}

// 后端默认不向旧版客户端返回场馆组局；微信端新版本要显式声明能处理的全部类型。
function defaultPublicationModes(): AppMatchPublicationMode[] | undefined {
  let modes: AppMatchPublicationMode[] | undefined;
  // #ifdef MP-WEIXIN
  modes = ["offline_confirmed", "online_team", "online_individual", "online_pickup", "venue_hosted"];
  // #endif
  return modes;
}

export function listMatches(params: ListMatchesParams) {
  const publicationModes = params.publicationModes?.length ? params.publicationModes : defaultPublicationModes();
  const query = buildQueryString({
    scope: params.scope,
    status: params.status,
    search: params.search?.trim() || undefined,
    // 后端 timestamp 列存 UTC 时刻，时间过滤参数统一传 UTC ISO 时刻。
    starts_after: toUtcIso(params.startsAfter),
    ends_after: toUtcIso(params.endsAfter),
    host_team_only: params.hostTeamOnly ? true : undefined,
    date_start: toUtcIso(params.dateStart),
    publication_modes: publicationModes?.join(","),
    page: params.page,
    page_size: params.pageSize,
  });

  return requestApi<AppMatchListResponse>({ url: `/matches?${query}`, auth: true });
}

function toUtcIso(value: Date | string | undefined): string | undefined {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (!value) return undefined;
  const date = parseDateValue(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : value;
}

export function listMyMatches(params: { page: number; pageSize: number; search?: string }) {
  return listMatches({ scope: "mine", page: params.page, pageSize: params.pageSize, search: params.search });
}

/** 主队管理者编辑比赛：对手名称（空串=清除）、主队报名组人数上限、起止时间与比赛类型；均可选，不传不改。 */
export function updateMyMatch(matchId: string, payload: Partial<CreateMatchPayload> & { max_players?: number }) {
  return requestApi<AppMatchDetailResponse>({
    url: `/matches/${matchId}`,
    method: "PATCH",
    data: payload,
    auth: true,
  });
}

export function getMatchDetail(matchId: string) {
  return requestApi<AppMatchDetailResponse>({ url: `/matches/${matchId}`, auth: true });
}

/** 主队管理方在比赛过结束时间后收尾：标记已结束（可选顺带录入比分）或已取消。 */
export function updateMatchStatus(
  matchId: string,
  status: Extract<AppMatchStatus, "ended" | "cancelled">,
  score?: { host_score: number; away_score: number },
) {
  return requestApi<AppMatchDetailResponse>({
    url: `/matches/${matchId}/status`,
    method: "PATCH",
    data:
      status === "ended" && score
        ? { status, host_score: score.host_score, away_score: score.away_score }
        : { status },
    auth: true,
  });
}

/** 比赛管理员录入/修正比赛比分：进行中与已结束均可，重复提交覆盖旧比分。 */
export function updateMatchScore(matchId: string, payload: { host_score: number; away_score: number }) {
  return requestApi<AppMatchDetailResponse>({
    url: `/matches/${matchId}/score`,
    method: "PATCH",
    data: payload,
    auth: true,
  });
}

export interface CreateMatchPayload {
  name: string;
  publication_mode: AppMatchSummary["publication_mode"];
  /** 散人约球（online_pickup）不传；其余模式必填。 */
  host_team_id?: number;
  opponent_name?: string;
  players_per_team: number;
  host_capacity_limit?: number;
  start_time: string;
  end_time: string;
  registration_start_at?: string;
  registration_end_at?: string;
  location: string;
  location_latitude?: number;
  location_longitude?: number;
  description?: string;
  /** 不传默认免费；创建页按人均费用推导。 */
  is_free?: boolean;
  /** 报名费支付节奏；prepaid 必须同时给出费用。 */
  payment_mode?: AppMatchPaymentMode;
  /** 人均报名费（分）。 */
  fee_per_person_cents?: number;
  fee_type?: import("@/types/match").AppMatchFeeType;
  host_color?: string;
  away_color?: string;
  host_shorts_color?: string;
  host_socks_color?: string;
  away_shorts_color?: string;
  away_socks_color?: string;
}

export function createMatch(payload: CreateMatchPayload) {
  return requestApi<AppMatchDetailResponse>({
    url: "/matches",
    method: "POST",
    data: { ...payload },
    auth: true,
  });
}

export function putMyMatchRegistration(
  matchId: string,
  groupId: string,
  status: Extract<AppMatchRegistration["status"], "attending" | "leave" | "absent">,
  registrationCount = 1,
) {
  return requestApi<AppMatchRegistration>({
    url: `/matches/${matchId}/groups/${groupId}/my-registration`,
    method: "PUT",
    data: { status, registration_count: registrationCount },
    auth: true,
  });
}

export function cancelMyMatchRegistration(matchId: string, groupId: string) {
  return requestApi<AppMatchRegistration>({
    url: `/matches/${matchId}/groups/${groupId}/my-registration`,
    method: "DELETE",
    auth: true,
  });
}

export type TeamMemberManageRegistrationStatus = Extract<
  AppMatchRegistration["status"],
  "attending" | "leave" | "unknown" | "absent"
>;

/** 球队管理者（队长/领队）或比赛管理员在详情管理页代改本队队员的报名状态。 */
export function updateTeamMemberRegistration(
  matchId: string,
  groupId: string,
  userId: number,
  status: TeamMemberManageRegistrationStatus,
) {
  return requestApi<AppMatchRegistration>({
    url: `/matches/${matchId}/groups/${groupId}/registrations/${userId}`,
    method: "PATCH",
    data: { status },
    auth: true,
  });
}

/** 比赛结算摘要；未结算时 items 为可扣名单并预填人均费，需结算管理权限。 */
export function getMatchSettlement(matchId: string) {
  return requestApi<BackendMatchSettlementSummary>({
    url: `/matches/${matchId}/settlement`,
    auth: true,
  });
}

/** 提交比赛结算（已有生效批次时冲正重算）；items 须与可扣名单完全一致。 */
export function settleMatch(
  matchId: string,
  payload: { items: Array<{ user_id: number; amount_cents: number }>; description?: string },
) {
  return requestApi<BackendMatchSettleResult>({
    url: `/matches/${matchId}/settlement`,
    method: "POST",
    data: payload,
    auth: true,
  });
}

export interface BackendVenueSuggestion {
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  use_count: number;
  last_used_at: string;
  image_url?: string;
}

/** 选择场地只依赖名称和坐标；本地历史与后端建议都可作为选项。 */
export type VenueOption = Pick<BackendVenueSuggestion, "location" | "latitude" | "longitude">;

/** 发布页常用场地建议（历史比赛场地聚合）；减少地图选点 API 消耗。 */
export function getVenueSuggestions(limit = 10) {
  return requestApi<BackendVenueSuggestion[]>({
    url: `/venues/suggestions?limit=${limit}`,
    auth: true,
  });
}

/** 主队管理者上传比赛自定义分享海报背景图（multipart file ≤2MB，jpg/png/webp）。 */
export function uploadMatchShareBg(matchId: string, filePath: string) {
  const token = getAccessToken();

  return uploadThroughAppApi<BackendMatchShareBgResult>(`/matches/${matchId}/share-bg`, (url) => {
    return new Promise((resolve, reject) => {
      uni.uploadFile({
        url,
        filePath,
        name: "file",
        header: token ? { Authorization: `Bearer ${token}` } : {},
        success: (response) => {
          let parsed: BackendApiResponse<BackendMatchShareBgResult> | null = null;
          try {
            parsed = JSON.parse(response.data) as BackendApiResponse<BackendMatchShareBgResult>;
          } catch {
            reject(new ApiRequestError("背景图上传响应解析失败", response.statusCode));
            return;
          }
          if (response.statusCode < 200 || response.statusCode >= 300 || parsed?.code !== 0 || !parsed.data) {
            reject(new ApiRequestError(parsed?.message || "背景图上传失败", response.statusCode));
            return;
          }
          resolve(parsed.data);
        },
        fail: () => reject(new ApiRequestError("背景图上传失败", 0, true)),
      });
    });
  });
}

/** 主队管理者从球队资源库切换本场比赛分享海报背景图。 */
export function selectMatchShareBg(matchId: string, imageUrl: string) {
  return requestApi<BackendMatchShareBgResult>({
    url: `/matches/${matchId}/share-bg`,
    method: "PUT",
    data: { image_url: imageUrl },
    auth: true,
  });
}

/** 主队管理者清除本场比赛自定义分享海报背景图，恢复默认热血海报底。 */
export function clearMatchShareBg(matchId: string) {
  return requestApi<BackendMatchShareBgResult>({
    url: `/matches/${matchId}/share-bg`,
    method: "DELETE",
    auth: true,
  });
}
