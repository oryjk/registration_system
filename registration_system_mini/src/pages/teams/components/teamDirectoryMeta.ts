import { beijingDateKey, parseDateValue } from "@/utils/datetime";

export interface TeamDirectoryMetaSource {
  member_count?: number | null;
  organized_match_count?: number | null;
  created_at?: string | null;
}

/** 格式化球队列表第二行：成员数 + 组织比赛场次（0 场统一显示「暂未组织比赛」）。 */
export function formatTeamActivityMeta(team: TeamDirectoryMetaSource): string {
  const members = Math.max(0, Number(team.member_count ?? 0) || 0);
  const organized = Math.max(0, Number(team.organized_match_count ?? 0) || 0);
  const matchCopy = organized > 0 ? `组织 ${organized} 场比赛` : "暂未组织比赛";
  return `${members} 位队员 · ${matchCopy}`;
}

/** 按北京时间格式化球队创建日期（YYYY-MM-DD 创建），缺省或非法时间返回空串。 */
export function formatTeamCreatedDate(createdAt?: string | null): string {
  if (!createdAt) return "";
  const parsed = parseDateValue(createdAt);
  if (!Number.isFinite(parsed.getTime())) return "";
  return `${beijingDateKey(parsed)} 创建`;
}
