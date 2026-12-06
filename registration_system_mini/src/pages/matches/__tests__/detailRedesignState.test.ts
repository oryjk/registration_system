import { describe, expect, test } from "bun:test";
import {
  buildHeroKitDisplay,
  formatHeroDateLabel,
  formatHeroTimeRange,
  resolveDetailTabs,
  resolveDisplayOpponentName,
  resolveOpponentCrestMode,
  sliceInlineRoster,
  splitMatchDescription,
} from "../detailRedesignState";

describe("detailRedesignState", () => {
  test("resolveDetailTabs builds 2-4 tabs according to mode, lineup, and manager role", () => {
    const offlineManager = resolveDetailTabs({
      publicationMode: "offline_confirmed",
      hasSavedLineup: false,
      canManage: true,
      pendingApplicationCount: 0,
    });
    expect(offlineManager.map((t) => t.key)).toEqual(["signup", "lineup", "info", "manage"]);
    expect(offlineManager[3]?.badge).toEqual("");

    const onlineTeamWithApps = resolveDetailTabs({
      publicationMode: "online_team",
      hasSavedLineup: true,
      canManage: true,
      pendingApplicationCount: 3,
    });
    expect(onlineTeamWithApps.find((t) => t.key === "manage")?.badge).toEqual("3");

    const pickupPlayer = resolveDetailTabs({
      publicationMode: "online_pickup",
      hasSavedLineup: false,
      canManage: false,
    });
    expect(pickupPlayer.map((t) => t.key)).toEqual(["signup", "info"]);
  });

  test("resolveOpponentCrestMode falls back to mystery shield when opponent has no logo", () => {
    expect(resolveOpponentCrestMode({ awayLogoUrl: "https://cdn.example.com/a.png" })).toEqual("logo");
    expect(resolveOpponentCrestMode({ awayLogoUrl: "https://cdn.example.com/a.png", awayLogoFailed: true })).toEqual("mystery");
    expect(resolveOpponentCrestMode({ awayLogoUrl: "", isEmptyVenueSide: true })).toEqual("empty");
    expect(resolveOpponentCrestMode({ awayLogoUrl: "", isEmptyVenueSide: false })).toEqual("mystery");
  });

  test("resolveDisplayOpponentName normalizes placeholder offline opponents to 神秘之师", () => {
    expect(resolveDisplayOpponentName({ rawOpponentName: "对手待定", publicationMode: "offline_confirmed" })).toEqual("神秘之师");
    expect(resolveDisplayOpponentName({ rawOpponentName: "", publicationMode: "offline_confirmed" })).toEqual("神秘之师");
    expect(resolveDisplayOpponentName({ rawOpponentName: "云山竞技", publicationMode: "online_team" })).toEqual("云山竞技");
    expect(resolveDisplayOpponentName({ rawOpponentName: "", isEmptyVenueSide: true })).toEqual("虚位以待");
  });

  test("sliceInlineRoster caps at 2 rows (10 slots) with +N overflow slot when > 10", () => {
    const exact10 = Array.from({ length: 10 }, (_, i) => i + 1);
    expect(sliceInlineRoster(exact10)).toEqual({ visible: exact10, overflowCount: 0 });

    const twelve = Array.from({ length: 12 }, (_, i) => i + 1);
    const sliced = sliceInlineRoster(twelve);
    expect(sliced.visible.length).toEqual(9);
    expect(sliced.overflowCount).toEqual(3);
  });

  test("formats hero date and time range in Beijing timezone", () => {
    // 2026-12-06T11:00:00Z -> Beijing 2026-12-06 19:00 (Sunday)
    const now = Date.parse("2026-12-06T02:00:00Z");
    expect(formatHeroDateLabel("2026-12-06T11:00:00Z", now)).toEqual("12-06 周日 今天");
    expect(formatHeroTimeRange("2026-12-06T11:00:00Z", "2026-12-06T13:00:00Z")).toEqual("19:00–21:00");
  });

  test("buildHeroKitDisplay extracts up to 2 hex color dots and readable summary", () => {
    const kit = buildHeroKitDisplay({ shirt: "#ffffff", shorts: "#2f6bff", socks: "#111310" });
    expect(kit.dots).toEqual(["#FFFFFF", "#2F6BFF"]);
    expect(kit.summary.includes("白衣")).toEqual(true);
    expect(kit.summary.includes("蓝裤")).toEqual(true);
  });

  test("splitMatchDescription strips leading bullets and blank lines", () => {
    expect(splitMatchDescription("\n• 提前15分钟热身\n\n- 禁止钢钉球鞋\n")).toEqual([
      "提前15分钟热身",
      "禁止钢钉球鞋",
    ]);
    expect(splitMatchDescription("   ")).toEqual([]);
  });
});
