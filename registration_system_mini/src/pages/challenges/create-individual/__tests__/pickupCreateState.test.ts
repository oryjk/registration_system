import { describe, expect, test } from "bun:test";
import type { AppMatchDetailResponse } from "@/types/match";
import { beijingDateKey, formatTimeLabel } from "@/utils/datetime";
import {
  buildAutoPickupTitle,
  buildPickupDateCells,
  buildPickupSubmitPayload,
  buildPreviewKitItems,
  computeMaxPlayersAfterFormatChange,
  extractPickupEditForm,
  formatDualKitLabel,
  formatDurationBadge,
  formatMinutesToClock,
  resolvePickupMaxPlayers,
  shiftScheduleDate,
  shortenVenueName,
  validatePickupForm,
  type PickupFormSnapshot,
} from "../pickupCreateState";

const BASE_START = Date.parse("2026-12-27T12:00:00Z"); // 20:00 北京
const BASE_END = Date.parse("2026-12-27T14:00:00Z"); // 22:00 北京

function makeForm(overrides: Partial<PickupFormSnapshot> = {}): PickupFormSnapshot {
  return {
    title: "",
    paymentMode: "postpaid",
    location: "成都世茂广场足球场",
    locationLatitude: 30.56,
    locationLongitude: 104.26,
    playersPerTeam: "8",
    maxPlayers: "",
    feeType: "offline_aa",
    feePerPerson: "",
    hostColor: "#FFFFFF",
    awayColor: "#2F6BFF",
    note: "",
    ...overrides,
  };
}

function makeMatchDetail(overrides: {
  publicationMode: "online_pickup" | "venue_hosted";
  playersPerTeam: number;
  groupMaxPlayers: number;
  feeType?: "offline_aa" | "free" | "fixed_amount";
  feePerPersonCents?: number;
  hostColor?: string;
  awayColor?: string;
}): AppMatchDetailResponse {
  return {
    match: {
      id: "match-1",
      name: "周日晚 世茂广场 8人制",
      publication_mode: overrides.publicationMode,
      players_per_team: overrides.playersPerTeam,
      start_time: new Date(BASE_START).toISOString(),
      end_time: new Date(BASE_END).toISOString(),
      location: "成都世茂广场足球场",
      location_latitude: 30.56,
      location_longitude: 104.26,
      description: "提前15分钟到场",
      is_free: overrides.feeType === "free",
      fee_type: overrides.feeType ?? "offline_aa",
      payment_mode: "postpaid",
      fee_per_person_cents: overrides.feePerPersonCents ?? 0,
      host_color: overrides.hostColor ?? "#FFFFFF",
      away_color: overrides.awayColor ?? "#2F6BFF",
    },
    groups: [
      {
        id: "group-1",
        kind: "individual_opponent",
        max_players: overrides.groupMaxPlayers,
      },
    ],
  } as unknown as AppMatchDetailResponse;
}

describe("pickupCreateState", () => {
  test("shortens verbose venue names cleanly", () => {
    expect(shortenVenueName("四川省成都市龙泉驿区世茂广场足球场（东门）")).toEqual("世茂广场");
    expect(shortenVenueName("成都市高新区悦享动运动公园")).toEqual("悦享动运动公园");
    expect(shortenVenueName("东安湖体育公园123456789号场")).toEqual("东安湖体育公园123");
  });

  test("builds live automatic pickup and venue match titles", () => {
    expect(
      buildAutoPickupTitle({
        holdingDate: BASE_START,
        location: "成都市龙泉驿区世茂广场足球场",
        playersPerTeam: 8,
        isVenueMode: false,
      }),
    ).toEqual("周日晚 世茂广场 8人制散人局");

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
    const cells = buildPickupDateCells(BASE_START, now);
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
    expect(formatDurationBadge(BASE_START, BASE_END)).toEqual("2 小时");
    expect(formatDurationBadge(BASE_START, BASE_START + 90 * 60000)).toEqual("1.5 小时");
    expect(formatDurationBadge(BASE_START, BASE_START + 75 * 60000)).toEqual("1 小时 15 分");
    expect(formatDurationBadge(BASE_START, BASE_START)).toEqual("");
    expect(formatMinutesToClock(20 * 60 + 30)).toEqual("20:30");

    const shifted = shiftScheduleDate(BASE_START, BASE_END, "2027-01-03");
    expect(beijingDateKey(shifted.holdingDate)).toEqual("2027-01-03");
    expect(formatTimeLabel(shifted.holdingDate)).toEqual("20:00");
    expect(formatTimeLabel(shifted.matchEndTime)).toEqual("22:00");
  });

  test("formats dual kit color summary and preview kit swatches cleanly", () => {
    expect(formatDualKitLabel("", "")).toEqual("");
    expect(formatDualKitLabel("#FFFFFF", "#2F6BFF")).toEqual("白色 / 蓝色");
    expect(formatDualKitLabel("#EF4444", "")).toEqual("红色 / 待定");
    expect(formatDualKitLabel("", "#111310")).toEqual("待定 / 黑色");

    expect(buildPreviewKitItems("", "")).toEqual([]);
    expect(buildPreviewKitItems("#FFFFFF", "#2F6BFF")).toEqual([
      { color: "#FFFFFF", label: "白色" },
      { color: "#2F6BFF", label: "蓝色" },
    ]);
    expect(buildPreviewKitItems("#EF4444", "")).toEqual([
      { color: "#EF4444", label: "红色" },
      { color: "", label: "待定" },
    ]);
  });

  test("1 & 2. default 8v8 without touching capacity submits 20 and matches re-clicking 8v8", () => {
    const untouchedForm = makeForm({ playersPerTeam: "8", maxPlayers: "" });
    const reclickedMax = computeMaxPlayersAfterFormatChange(8, "", 8);
    const reclickedForm = makeForm({ playersPerTeam: "8", maxPlayers: String(reclickedMax) });

    const untouched = buildPickupSubmitPayload({
      form: untouchedForm,
      resolvedTitle: "周日晚 世茂广场 8人制散人局",
      holdingDate: BASE_START,
      matchEndTime: BASE_END,
      isVenueMode: false,
      isEdit: false,
    });
    const reclicked = buildPickupSubmitPayload({
      form: reclickedForm,
      resolvedTitle: "周日晚 世茂广场 8人制散人局",
      holdingDate: BASE_START,
      matchEndTime: BASE_END,
      isVenueMode: false,
      isEdit: false,
    });

    expect(resolvePickupMaxPlayers(8, "")).toEqual(20);
    expect(untouched.createPayload.host_capacity_limit).toEqual(20);
    expect(reclicked.createPayload.host_capacity_limit).toEqual(20);
    expect(untouched.createPayload).toEqual(reclicked.createPayload);
  });

  test("3. switches to 5, 7, 11 and custom formats while keeping substitute count", () => {
    // 默认 8 人制（+4 替补位）切到 5、7、11、自定义 6、9
    expect(computeMaxPlayersAfterFormatChange(8, "", 5)).toEqual(14);
    expect(computeMaxPlayersAfterFormatChange(8, "", 7)).toEqual(18);
    expect(computeMaxPlayersAfterFormatChange(8, "", 11)).toEqual(26);
    expect(computeMaxPlayersAfterFormatChange(8, "", 6)).toEqual(16);
    expect(computeMaxPlayersAfterFormatChange(8, "", 9)).toEqual(22);

    // 手动将 8 人制改为 22 人（+6 替补位），再切到 5 人制与自定义 9 人制仍保持 +6 替补位
    expect(computeMaxPlayersAfterFormatChange(8, "22", 5)).toEqual(16);
    expect(computeMaxPlayersAfterFormatChange(8, "22", 9)).toEqual(24);
  });

  test("4. manual max players adjustment stays consistent across display, preview, create and update", () => {
    const form = makeForm({ playersPerTeam: "8", maxPlayers: "24" });
    const displayedMax = resolvePickupMaxPlayers(8, form.maxPlayers);
    const { createPayload, updatePayload } = buildPickupSubmitPayload({
      form,
      resolvedTitle: "周日晚 世茂广场 8人制散人局",
      holdingDate: BASE_START,
      matchEndTime: BASE_END,
      isVenueMode: false,
      isEdit: true,
    });

    expect(displayedMax).toEqual(24);
    expect(createPayload.host_capacity_limit).toEqual(24);
    expect(updatePayload.host_capacity_limit).toEqual(24);
    expect(updatePayload.max_players).toEqual(24);
  });

  test("5. pickup match edit preserves existing max_players capacity", () => {
    const detail = makeMatchDetail({
      publicationMode: "online_pickup",
      playersPerTeam: 8,
      groupMaxPlayers: 22,
    });
    const hydrated = extractPickupEditForm(detail, false);
    expect(hydrated.maxPlayers).toEqual("22");
    expect(resolvePickupMaxPlayers(8, hydrated.maxPlayers)).toEqual(22);

    const validationError = validatePickupForm({
      resolvedTitle: hydrated.title,
      location: hydrated.location,
      playersPerTeam: hydrated.playersPerTeam,
      maxPlayers: hydrated.maxPlayers,
      feeType: hydrated.feeType,
      feePerPerson: hydrated.feePerPerson,
      holdingDate: BASE_START,
      matchEndTime: BASE_END,
      isVenueMode: false,
    });
    expect(validationError).toEqual("");

    const { updatePayload } = buildPickupSubmitPayload({
      form: hydrated,
      resolvedTitle: hydrated.title,
      holdingDate: BASE_START,
      matchEndTime: BASE_END,
      isVenueMode: false,
      isEdit: true,
    });
    expect(updatePayload.host_capacity_limit).toEqual(22);
    expect(updatePayload.max_players).toEqual(22);
  });

  test("6 & 7. venue-hosted 8v8 with per-side max 10 edits cleanly and omits total capacity fields", () => {
    const detail = makeMatchDetail({
      publicationMode: "venue_hosted",
      playersPerTeam: 8,
      groupMaxPlayers: 10,
      feeType: "fixed_amount",
      feePerPersonCents: 3500,
    });
    const hydrated = extractPickupEditForm(detail, true);
    // 场馆模式不回填单边上限到全场 maxPlayers
    expect(hydrated.maxPlayers).toEqual("");
    expect(hydrated.paymentMode).toEqual("postpaid");

    // 修改球服颜色、时间、费用和补充说明
    const edited: PickupFormSnapshot = {
      ...hydrated,
      hostColor: "#EF4444",
      awayColor: "#111310",
      feePerPerson: "40",
      note: "穿TF碎钉，免费停车",
    };
    const nextStart = BASE_START + 30 * 60000;
    const nextEnd = BASE_END + 30 * 60000;

    const validationError = validatePickupForm({
      resolvedTitle: edited.title,
      location: edited.location,
      playersPerTeam: edited.playersPerTeam,
      maxPlayers: "10", // 即便残留非空值，场馆模式也应跳过全场上限校验
      feeType: edited.feeType,
      feePerPerson: edited.feePerPerson,
      holdingDate: nextStart,
      matchEndTime: nextEnd,
      isVenueMode: true,
    });
    expect(validationError).toEqual("");

    const { createPayload, updatePayload } = buildPickupSubmitPayload({
      form: edited,
      resolvedTitle: edited.title,
      holdingDate: nextStart,
      matchEndTime: nextEnd,
      isVenueMode: true,
      isEdit: true,
    });

    expect("host_capacity_limit" in createPayload).toEqual(false);
    expect("host_capacity_limit" in updatePayload).toEqual(false);
    expect("max_players" in updatePayload).toEqual(false);
    expect(updatePayload.payment_mode).toEqual("postpaid");
    expect(updatePayload.host_color).toEqual("#EF4444");
    expect(updatePayload.away_color).toEqual("#111310");
    expect(updatePayload.fee_per_person_cents).toEqual(4000);
    expect(updatePayload.description).toEqual("穿TF碎钉，免费停车");
  });

  test("8. fixed_amount rejects empty, zero, negative, and >2-decimal fees for both preview and submit", () => {
    const invalidFees = ["", "   ", "0", "0.0", "0.00", "-10", "-0.5", "35.123", "abc"];
    for (const feePerPerson of invalidFees) {
      const err = validatePickupForm({
        resolvedTitle: "周日晚 世茂广场 8人制散人局",
        location: "成都世茂广场足球场",
        playersPerTeam: "8",
        maxPlayers: "",
        feeType: "fixed_amount",
        feePerPerson,
        holdingDate: BASE_START,
        matchEndTime: BASE_END,
        isVenueMode: false,
      });
      expect(err).toEqual("请填写人均金额，至少 0.01 元，最多两位小数");
    }
  });

  test("9. free, offline_aa, and valid fixed_amount pass validation and build expected fee payloads", () => {
    for (const feeType of ["free", "offline_aa"] as const) {
      const err = validatePickupForm({
        resolvedTitle: "周日晚 世茂广场 8人制散人局",
        location: "成都世茂广场足球场",
        playersPerTeam: "8",
        maxPlayers: "",
        feeType,
        feePerPerson: "",
        holdingDate: BASE_START,
        matchEndTime: BASE_END,
        isVenueMode: false,
      });
      expect(err).toEqual("");

      const { createPayload } = buildPickupSubmitPayload({
        form: makeForm({ feeType, feePerPerson: "" }),
        resolvedTitle: "周日晚 世茂广场 8人制散人局",
        holdingDate: BASE_START,
        matchEndTime: BASE_END,
        isVenueMode: false,
        isEdit: false,
      });
      expect(createPayload.fee_type).toEqual(feeType);
      expect(createPayload.is_free).toEqual(feeType === "free");
      expect(createPayload.fee_per_person_cents).toEqual(0);
    }

    for (const [feeStr, expectedCents] of [["0.01", 1], ["35", 3500], ["35.5", 3550], ["35.50", 3550]] as const) {
      const err = validatePickupForm({
        resolvedTitle: "周日晚 世茂广场 8人制散人局",
        location: "成都世茂广场足球场",
        playersPerTeam: "8",
        maxPlayers: "",
        feeType: "fixed_amount",
        feePerPerson: feeStr,
        holdingDate: BASE_START,
        matchEndTime: BASE_END,
        isVenueMode: false,
      });
      expect(err).toEqual("");

      const { createPayload } = buildPickupSubmitPayload({
        form: makeForm({ feeType: "fixed_amount", feePerPerson: feeStr, paymentMode: "prepaid" }),
        resolvedTitle: "周日晚 世茂广场 8人制散人局",
        holdingDate: BASE_START,
        matchEndTime: BASE_END,
        isVenueMode: false,
        isEdit: false,
      });
      expect(createPayload.fee_type).toEqual("fixed_amount");
      expect(createPayload.is_free).toEqual(false);
      expect(createPayload.fee_per_person_cents).toEqual(expectedCents);
      expect(createPayload.payment_mode).toEqual("prepaid");
    }
  });
});
