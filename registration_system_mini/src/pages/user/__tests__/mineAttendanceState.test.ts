import { describe, expect, test } from "bun:test";
import type { BackendTeamAttendanceSummary } from "@/types/backend";
import { buildMineAttendanceSummary, createEmptyMineAttendanceSummary } from "../mineAttendanceState";

describe("mine attendance summary", () => {
  test("returns graceful placeholders when user has no team or is guest", () => {
    expect(buildMineAttendanceSummary(null, null, undefined, false)).toEqual(createEmptyMineAttendanceSummary(false));
    expect(buildMineAttendanceSummary(null, null, 7, false)).toEqual({
      hasTeam: false,
      yearAttendedLabel: "--",
      cumulativeStarsLabel: "--",
      annualRankLabel: "--",
      tierBadge: null,
    });
  });

  test("computes year attendance, cumulative stars, annual rank, and tier badge from real summaries", () => {
    const allTime: BackendTeamAttendanceSummary = {
      my_records: [],
      ranking: [
        {
          user_id: 10,
          user_name: "王小北",
          total_count: 35,
          attended_count: 30,
          leave_count: 3,
          late_count: 0,
          unregistered_count: 2,
          participation_points: 655.5,
          participation_rank: 1,
        },
      ],
    };
    const year: BackendTeamAttendanceSummary = {
      my_records: [
        { activity_id: "1", activity_name: "A", holding_date: "2026-03-01T10:00:00Z", location: "球场", stand: 1, registration_count: 1, registered: true },
        { activity_id: "2", activity_name: "B", holding_date: "2026-03-08T10:00:00Z", location: "球场", stand: 2, registration_count: 0, registered: true },
        { activity_id: "3", activity_name: "C", holding_date: "2026-03-15T10:00:00Z", location: "球场", stand: 1, registration_count: 1, registered: true },
      ],
      ranking: [
        {
          user_id: 10,
          user_name: "王小北",
          total_count: 3,
          attended_count: 2,
          leave_count: 1,
          late_count: 0,
          unregistered_count: 0,
          participation_points: 42,
          participation_rank: 2,
        },
      ],
    };

    expect(buildMineAttendanceSummary(allTime, year, 10, true)).toEqual({
      hasTeam: true,
      yearAttendedLabel: "2",
      cumulativeStarsLabel: "655.5",
      annualRankLabel: "No.2",
      tierBadge: {
        title: "最强王者",
        level: 20,
        tone: "king",
        label: "最强王者 · 20级",
      },
    });
  });

  test("omits annual rank when annual stars are zero while keeping cumulative tier", () => {
    const allTime: BackendTeamAttendanceSummary = {
      my_records: [],
      ranking: [
        {
          user_id: 11,
          user_name: "新队友",
          total_count: 0,
          attended_count: 0,
          leave_count: 0,
          late_count: 0,
          unregistered_count: 0,
          participation_points: 0,
          participation_rank: 1,
        },
      ],
    };
    const year: BackendTeamAttendanceSummary = {
      my_records: [],
      ranking: [
        {
          user_id: 11,
          user_name: "新队友",
          total_count: 0,
          attended_count: 0,
          leave_count: 0,
          late_count: 0,
          unregistered_count: 0,
          participation_points: 0,
          participation_rank: 1,
        },
      ],
    };

    expect(buildMineAttendanceSummary(allTime, year, 11, true)).toEqual({
      hasTeam: true,
      yearAttendedLabel: "0",
      cumulativeStarsLabel: "0",
      annualRankLabel: "--",
      tierBadge: {
        title: "倔强青铜",
        level: 0,
        tone: "bronze",
        label: "倔强青铜 · 0级",
      },
    });
  });
});
