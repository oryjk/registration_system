import { describe, expect, test } from "bun:test";
import { beijingDateKey, formatTimeLabel } from "@/utils/datetime";
import {
  buildAutoPickupTitle,
  buildPickupDateCells,
  formatDualKitLabel,
  formatDurationBadge,
  formatMinutesToClock,
  shiftScheduleDate,
  shortenVenueName,
} from "../pickupCreateState";

describe("pickupCreateState", () => {
  test("shortens verbose venue names cleanly", () => {
    expect(shortenVenueName("四川省成都市龙泉驿区世茂广场足球场（东门）")).toEqual("世茂广场");
    expect(shortenVenueName("成都市高新区悦享动运动公园")).toEqual("悦享动运动公园");
    expect(shortenVenueName("东安湖体育公园123456789号场")).toEqual("东安湖体育公园123");
  });

  test("builds live automatic pickup and venue match titles", () => {
    // 2026-12-27 20:00 北京时间（周日）
    const sundayEvening = Date.parse("2026-12-27T12:00:00Z");
    expect(
      buildAutoPickupTitle({
        holdingDate: sundayEvening,
        location: "成都市龙泉驿区世茂广场足球场",
        playersPerTeam: 8,
        isVenueMode: false,
      }),
    ).toEqual("周日晚 世茂广场 8人制散人局");

    // 场馆模式 + 上午 + 未选球场
    const sundayMorning = Date.parse("2026-12-27T01:30:00Z");
    expect(
      buildAutoPickupTitle({
        holdingDate: sundayMorning,
        location: "",
        playersPerTeam: 7,
        isVenueMode: true,
      }),
    ).toEqual("周日上午 7人制场馆局");
  });

  test("builds 6 flat date cells and replaces the last slot when picking a distant date", () => {
    const now = new Date("2026-12-27T04:00:00Z");
    const todayEvening = Date.parse("2026-12-27T12:00:00Z");
    const cells = buildPickupDateCells(todayEvening, now);
    expect(cells.length).toEqual(6);
    expect(cells[0]?.top).toEqual("今天");
    expect(cells[0]?.day).toEqual("12-27");
    expect(cells[1]?.top).toEqual("明天");
    expect(cells[5]?.inRecent).toEqual(true);

    const distant = Date.parse("2027-01-10T12:00:00Z");
    const distantCells = buildPickupDateCells(distant, now);
    expect(distantCells.length).toEqual(6);
    expect(distantCells[5]?.key).toEqual("2027-01-10");
    expect(distantCells[5]?.day).toEqual("01-10");
    expect(distantCells[5]?.inRecent).toEqual(false);
  });

  test("formats duration badges and shifts schedule dates while preserving clock times", () => {
    const start = Date.parse("2026-12-27T12:00:00Z"); // 20:00 北京
    const end = Date.parse("2026-12-27T14:00:00Z"); // 22:00 北京
    expect(formatDurationBadge(start, end)).toEqual("2 小时");
    expect(formatDurationBadge(start, start + 90 * 60000)).toEqual("1.5 小时");
    expect(formatDurationBadge(start, start + 75 * 60000)).toEqual("1 小时 15 分");
    expect(formatDurationBadge(start, start)).toEqual("");
    expect(formatMinutesToClock(20 * 60 + 30)).toEqual("20:30");

    const shifted = shiftScheduleDate(start, end, "2027-01-03");
    expect(beijingDateKey(shifted.holdingDate)).toEqual("2027-01-03");
    expect(formatTimeLabel(shifted.holdingDate)).toEqual("20:00");
    expect(formatTimeLabel(shifted.matchEndTime)).toEqual("22:00");
  });

  test("formats dual kit color summary cleanly", () => {
    expect(formatDualKitLabel("", "")).toEqual("");
    expect(formatDualKitLabel("#FFFFFF", "#2F6BFF")).toEqual("白色 / 蓝色");
    expect(formatDualKitLabel("#EF4444", "")).toEqual("红色 / 待定");
    expect(formatDualKitLabel("", "#111310")).toEqual("待定 / 黑色");
  });
});
