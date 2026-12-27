import { describe, expect, test } from "bun:test";
import type { AppMatchDetailResponse, AppMatchSummary } from "@/types/match";
import { resolveMatchPhase, toHomeMatchCard } from "../homeMatchState";
import {
  HOME_REDESIGN_ASSETS,
  buildHomeDateRail,
  buildHomeRedesignHero,
  fromHomeCardToRedesignItem,
  fromPublicMatchToRedesignItem,
  indexHomeDailyWeather,
  mergeOngoingFeedItems,
  mergeUpcomingFeedItems,
  pickHomeRedesignCover,
  resolveHomeWeatherCoordinates,
} from "../homeRedesignState";

const baseActionSource = {
  id: "m-hero-1",
  name: "周日夜场友谊赛",
  status: "registering" as const,
  publication_mode: "offline_confirmed" as const,
  host_team_name: "洺悦御府",
  opponent_name: "待定",
  players_per_team: 8,
  location: "滨江体育公园 2号场",
  start_time: "2026-12-06T11:00:00Z", // 北京时间 2026-12-06 19:00
  end_time: "2026-12-06T13:00:00Z",
  group: {
    id: "g-1",
    team_id: 1,
    kind: "host_team" as const,
    status: "open" as const,
    min_players: 8,
    max_players: 14,
    attending_count: 9,
    my_registration_status: "unknown" as const,
    participants: [
      { user_id: 1, nickname: "王小北", avatar_url: null, status: "attending" as const },
      { user_id: 2, nickname: "陈志豪", avatar_url: null, status: "attending" as const },
    ],
  },
};

describe("homeRedesignState", () => {
  test("pickHomeRedesignCover deterministically selects from the MinIO stadium cover pool", () => {
    const first = pickHomeRedesignCover("match-abc-123");
    expect(HOME_REDESIGN_ASSETS.covers.includes(first as typeof HOME_REDESIGN_ASSETS.covers[number])).toEqual(true);
    expect(pickHomeRedesignCover("match-abc-123")).toEqual(first);

    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      seen.add(pickHomeRedesignCover(`match-sample-${i}`));
    }
    expect(seen.size).toEqual(HOME_REDESIGN_ASSETS.covers.length);
  });

  test("buildHomeDateRail uses Beijing dates across UTC day boundaries and marks days with matches", () => {
    // 2026-12-05T17:30:00Z == 北京时间 2026-12-06 01:30
    const now = new Date("2026-12-05T17:30:00Z");
    const days = buildHomeDateRail(now, new Set(["2026-12-06", "2026-12-09"]));

    expect(days.length).toEqual(7);
    expect(days[0]).toEqual({ key: "2026-12-06", top: "今天", day: "12-06", hasMatch: true });
    expect(days[1]).toEqual({ key: "2026-12-07", top: "明天", day: "12-07", hasMatch: false });
    expect(days[3]).toEqual({ key: "2026-12-09", top: "周三", day: "12-09", hasMatch: true });
    expect(days[6]).toEqual({ key: "all", top: "全部", day: "近期", hasMatch: true });
  });

  test("buildHomeRedesignHero uses mystery crest when opponent has no logo and pulses CTA only when pending", () => {
    const now = new Date("2026-12-06T04:00:00Z"); // 北京时间 12-06 12:00
    const card = toHomeMatchCard(baseActionSource, "upcoming");
    const hero = buildHomeRedesignHero(card, null, now);

    expect(hero.homeName).toEqual("洺悦御府");
    expect(hero.awayName).toEqual("神秘之师");
    expect(hero.useMysteryCrest).toEqual(true);
    expect(hero.dateLabel).toEqual("12-06 今天");
    expect(hero.timeLabel).toEqual("19:00");
    expect(hero.ctaLabel).toEqual("去报名");
    expect(hero.ctaVariant).toEqual("primary");
    expect(hero.ctaPulse).toEqual(true);
    expect(hero.progressText).toEqual("已报 9/14人 · 剩5位");

    const joinedCard = toHomeMatchCard(
      { ...baseActionSource, group: { ...baseActionSource.group, my_registration_status: "attending" } },
      "upcoming",
    );
    const joinedHero = buildHomeRedesignHero(joinedCard, null, now);
    expect(joinedHero.ctaLabel).toEqual("已报名");
    expect(joinedHero.ctaVariant).toEqual("joined");
    expect(joinedHero.ctaPulse).toEqual(false);

    // 有客队队名（如 homie）但无 logo 时，同样展示神秘之师盾徽。
    const namedNoLogoCard = toHomeMatchCard(
      { ...baseActionSource, opponent_name: "homie" },
      "upcoming",
    );
    const namedNoLogoHero = buildHomeRedesignHero(namedNoLogoCard, null, now);
    expect(namedNoLogoHero.awayName).toEqual("homie");
    expect(namedNoLogoHero.useMysteryCrest).toEqual(true);

    const detailWithAwayLogo = {
      match: {
        id: card.id,
        name: card.title,
        status: "registering",
        publication_mode: "online_team",
        opponent_state: "confirmed",
        host_team_id: 1,
        host_team_name: "洺悦御府",
        away_team_id: 2,
        away_team_name: "云山竞技",
        away_team_logo_url: "https://cdn.example.com/yunshan.png",
        opponent_name: "云山竞技",
        players_per_team: 8,
        start_time: baseActionSource.start_time,
        end_time: baseActionSource.end_time,
        registration_start_at: null,
        registration_end_at: null,
        location: "滨江体育公园 2号场",
        location_latitude: null,
        location_longitude: null,
        description: null,
        created_at: baseActionSource.start_time,
        updated_at: baseActionSource.start_time,
      },
      groups: [
        {
          id: "g-1",
          kind: "host_team",
          team_id: 1,
          status: "open",
          min_players: 8,
          max_players: 14,
          attending_count: 9,
          my_registration: { status: "leave", registration_count: 1 },
        },
      ],
    } as AppMatchDetailResponse;
    const awayHero = buildHomeRedesignHero(card, detailWithAwayLogo, now);
    expect(awayHero.awayName).toEqual("云山竞技");
    expect(awayHero.useMysteryCrest).toEqual(false);
    expect(awayHero.ctaLabel).toEqual("改报名");
    expect(awayHero.ctaVariant).toEqual("primary");
    expect(awayHero.ctaPulse).toEqual(false);
  });

  test("mergeUpcomingFeedItems deduplicates hero match and merges public matches with date filtering", () => {
    const heroCard = toHomeMatchCard(baseActionSource, "upcoming");
    const secondTeamCard = toHomeMatchCard(
      {
        ...baseActionSource,
        id: "m-team-2",
        name: "周三晚间友谊赛",
        start_time: "2026-12-09T11:30:00Z", // 北京 12-09 19:30
        end_time: "2026-12-09T13:30:00Z",
      },
      "upcoming",
    );

    const publicSummary: AppMatchSummary = {
      id: "m-pub-1",
      name: "周日轻松野球局",
      status: "registering",
      publication_mode: "online_pickup",
      opponent_state: "recruiting",
      host_team_id: null,
      host_team_name: "",
      away_team_id: null,
      away_team_name: null,
      opponent_name: null,
      players_per_team: 8,
      start_time: "2026-12-06T12:00:00Z", // 北京 12-06 20:00
      end_time: "2026-12-06T14:00:00Z",
      registration_start_at: null,
      registration_end_at: null,
      location: "奥体中心东门 5号人造草场",
      location_latitude: null,
      location_longitude: null,
      description: null,
      fee_type: "fixed_amount",
      fee_per_person_cents: 2500,
      registration_groups: [
        {
          kind: "individual_opponent",
          team_id: null,
          min_players: 12,
          max_players: 16,
          attending_count: 11,
          participants: [{ user_id: 9, nickname: "阿强", avatar_url: null, status: "attending" }],
        },
      ],
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    };

    const duplicateOfHero: AppMatchSummary = { ...publicSummary, id: "m-hero-1" };
    const myItems = [fromHomeCardToRedesignItem(heroCard), fromHomeCardToRedesignItem(secondTeamCard)];
    const publicItems = [
      fromPublicMatchToRedesignItem(publicSummary, toHomeMatchCard(publicSummary, "upcoming")),
      fromPublicMatchToRedesignItem(duplicateOfHero, toHomeMatchCard(duplicateOfHero, "upcoming")),
    ];

    const all = mergeUpcomingFeedItems({
      myUpcoming: myItems,
      publicUpcoming: publicItems,
      heroMatchId: "m-hero-1",
      selectedDateKey: "all",
    });

    expect(all.map((m) => m.id)).toEqual(["m-pub-1", "m-team-2"]);
    expect(all[0].feeLabel).toEqual("¥25/人");
    expect(all[0].progressText).toEqual("已报 11/16人 · 差1人成行");
    expect(all[0].isReady).toEqual(false);

    const onlyDec6 = mergeUpcomingFeedItems({
      myUpcoming: myItems,
      publicUpcoming: publicItems,
      heroMatchId: "m-hero-1",
      selectedDateKey: "2026-12-06",
    });
    expect(onlyDec6.map((m) => m.id)).toEqual(["m-pub-1"]);
  });

  test("indexHomeDailyWeather and buildHomeDateRail only attach weather for today and future dates", () => {
    // 北京时间 2026-12-06 01:30
    const now = new Date("2026-12-05T17:30:00Z");
    const weatherMap = indexHomeDailyWeather(
      [
        {
          date: "2026-12-05",
          condition_code: "Rain",
          icon: "rain",
          label: "小雨",
          temp_min_c: 5,
          temp_max_c: 10,
          precip_chance: 0.7,
        },
        {
          date: "2026-12-06",
          condition_code: "Clear",
          icon: "sunny",
          label: "晴",
          temp_min_c: 6,
          temp_max_c: 16,
          precip_chance: 0.05,
        },
        {
          date: "2026-12-07",
          condition_code: "Unknown",
          icon: "unknown_icon",
          label: "多云",
          temp_min_c: 14,
          temp_max_c: 8,
          precip_chance: 0.2,
        },
      ],
      now,
    );

    expect(weatherMap["2026-12-05"]).toEqual(undefined);
    expect(weatherMap["2026-12-06"]).toEqual({
      icon: "sunny",
      iconSrc: "/static/weather-icons/sunny.png",
      activeIconSrc: "/static/weather-icons/sunny-active.png",
      label: "晴",
      tempText: "6°/16°",
    });
    expect(weatherMap["2026-12-07"]?.icon).toEqual("cloudy");
    expect(weatherMap["2026-12-07"]?.tempText).toEqual("8°/14°");

    const days = buildHomeDateRail(now, new Set(["2026-12-06"]), weatherMap);
    expect(days[0].weather?.tempText).toEqual("6°/16°");
    expect(days[1].weather?.tempText).toEqual("8°/14°");
    expect(days[2].weather).toEqual(undefined);
    // 「全部」卡片永不挂载天气
    expect(days[6].key).toEqual("all");
    expect(days[6].weather).toEqual(undefined);
  });

  test("resolveHomeWeatherCoordinates prefers nearest upcoming match then falls back to public match", () => {
    const noCoordCard = toHomeMatchCard(baseActionSource, "upcoming");
    const withCoordCard = toHomeMatchCard(
      { ...baseActionSource, id: "m-coord", location_latitude: 30.67, location_longitude: 104.08 },
      "upcoming",
    );

    expect(resolveHomeWeatherCoordinates({ upcomingMatches: [noCoordCard, withCoordCard] })).toEqual({
      latitude: 30.67,
      longitude: 104.08,
    });

    const publicWithCoord = {
      id: "m-pub-coord",
      location_latitude: 31.23,
      location_longitude: 121.47,
    } as AppMatchSummary;
    expect(
      resolveHomeWeatherCoordinates({
        upcomingMatches: [noCoordCard],
        publicMatches: [publicWithCoord],
      }),
    ).toEqual({
      latitude: 31.23,
      longitude: 121.47,
    });

    expect(resolveHomeWeatherCoordinates({ upcomingMatches: [noCoordCard], publicMatches: [] })).toEqual(null);
  });

  test("mergeOngoingFeedItems merges public ongoing matches with personal ongoing matches without duplicates", () => {
    const now = new Date("2026-12-27T12:13:00Z"); // 北京 20:13
    const publicOngoingA: AppMatchSummary = {
      id: "m-pub-ongoing-1",
      name: "世贸广场友谊赛",
      status: "registering",
      publication_mode: "online_pickup",
      opponent_state: "recruiting",
      host_team_id: null,
      host_team_name: "",
      away_team_id: null,
      away_team_name: null,
      opponent_name: null,
      players_per_team: 8,
      start_time: "2026-12-27T11:20:00Z", // 北京 19:20
      end_time: "2026-12-27T13:20:00Z", // 北京 21:20
      registration_start_at: null,
      registration_end_at: null,
      location: "成都世茂广场足球场",
      location_latitude: null,
      location_longitude: null,
      description: null,
      fee_type: "offline_aa",
      registration_groups: [
        {
          kind: "individual_opponent",
          team_id: null,
          min_players: 16,
          max_players: 20,
          attending_count: 10,
        },
      ],
      created_at: "2026-12-27T08:00:00Z",
      updated_at: "2026-12-27T08:00:00Z",
    };
    const publicOngoingB: AppMatchSummary = {
      ...publicOngoingA,
      id: "m-pub-ongoing-2",
      name: "周日晚八点散兵局",
      start_time: "2026-12-27T12:00:00Z", // 北京 20:00
      end_time: "2026-12-27T14:00:00Z", // 北京 22:00
      host_score: 2,
      away_score: 1,
    };

    expect(resolveMatchPhase(publicOngoingA, now)).toEqual("ongoing");
    expect(resolveMatchPhase(publicOngoingB, now)).toEqual("ongoing");

    const myOngoingCard = toHomeMatchCard(
      {
        ...baseActionSource,
        id: "m-pub-ongoing-1",
        name: "世贸广场友谊赛（我方）",
        start_time: publicOngoingA.start_time,
        end_time: publicOngoingA.end_time,
      },
      "ongoing",
    );

    const publicItems = [publicOngoingA, publicOngoingB].map((summary) =>
      fromPublicMatchToRedesignItem(summary, toHomeMatchCard(summary, "ongoing"), "ongoing"),
    );
    expect(publicItems[0].phase).toEqual("ongoing");
    expect(publicItems[0].progressText).toEqual("已报 10/20人 · 进行中");
    expect(publicItems[0].ctaLabel).toEqual("看详情");
    expect(publicItems[1].scoreLabel).toEqual("2 : 1");

    const merged = mergeOngoingFeedItems({
      myOngoing: [fromHomeCardToRedesignItem(myOngoingCard)],
      publicOngoing: publicItems,
    });
    // 按开赛时间倒序，且同 ID 以 myOngoing 优先不重复
    expect(merged.map((m) => m.id)).toEqual(["m-pub-ongoing-2", "m-pub-ongoing-1"]);
    expect(merged[1].title).toEqual("世贸广场友谊赛（我方）");
  });
});
