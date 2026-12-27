import { describe, expect, test } from "bun:test";
import { formatTeamActivityMeta, formatTeamCreatedDate } from "../teamDirectoryMeta";

describe("teamDirectoryMeta", () => {
  test("formats member count and organized matches with empty-match copy", () => {
    expect(formatTeamActivityMeta({ member_count: 23, organized_match_count: 106 })).toEqual("23 位队员 · 组织 106 场比赛");
    expect(formatTeamActivityMeta({ member_count: 4, organized_match_count: 1 })).toEqual("4 位队员 · 组织 1 场比赛");
    expect(formatTeamActivityMeta({ member_count: 10, organized_match_count: 0 })).toEqual("10 位队员 · 暂未组织比赛");
    expect(formatTeamActivityMeta({ member_count: 6 })).toEqual("6 位队员 · 暂未组织比赛");
  });

  test("formats team created_at using Beijing date across UTC day boundary", () => {
    // 2026-08-15T16:30:00Z == 北京时间 2026-08-16 00:30
    expect(formatTeamCreatedDate("2026-08-15T16:30:00Z")).toEqual("2026-08-16 创建");
    expect(formatTeamCreatedDate("2026-08-16T08:00:00")).toEqual("2026-08-16 创建");
    expect(formatTeamCreatedDate("")).toEqual("");
    expect(formatTeamCreatedDate(null)).toEqual("");
  });
});
