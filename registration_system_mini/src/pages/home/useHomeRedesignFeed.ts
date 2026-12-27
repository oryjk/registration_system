import { computed, ref, watch, type Ref } from "vue";
import { listMatches } from "@/api/match";
import type { AppDailyWeatherItem } from "@/api/weather";
import { fetchCachedDailyWeather, weatherGridCacheKey } from "@/utils/weatherDisplay";
import type { AppMatchPublicationMode, AppMatchSummary } from "@/types/match";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import { resolveMatchPhase, toHomeMatchCard } from "./homeMatchState";
import {
  buildHomeDateRail,
  buildHomeRedesignHero,
  fromHomeCardToRedesignItem,
  fromPublicMatchToRedesignItem,
  indexHomeDailyWeather,
  mergeOngoingFeedItems,
  mergeUpcomingFeedItems,
  resolveHomeWeatherCoordinates,
  type HomeRedesignMatchItem,
  type HomeRedesignTabKey,
  type HomeWeatherCoordinates,
} from "./homeRedesignState";
import type { HomeMatchDetailEntry } from "./useHomeActionDeckDetails";

const WEATHER_FORECAST_DAYS = 7;

const PUBLIC_FEED_MODES: AppMatchPublicationMode[] = [
  "online_team",
  "online_individual",
  "online_pickup",
  "venue_hosted",
];

export interface UseHomeRedesignFeedOptions {
  upcomingMatches: Readonly<Ref<HomeMatchCardViewModel[]>>;
  ongoingMatches: Readonly<Ref<HomeMatchCardViewModel[]>>;
  endedMatches: Readonly<Ref<HomeMatchCardViewModel[]>>;
  heroNextMatch: Readonly<Ref<HomeMatchCardViewModel | null>>;
  details: Readonly<Ref<Record<string, HomeMatchDetailEntry>>>;
  now: Readonly<Ref<number>>;
  isGuestMode: Readonly<Ref<boolean>>;
}

export function useHomeRedesignFeed(options: UseHomeRedesignFeedOptions) {
  const selectedDateKey = ref("all");
  const selectedTab = ref<HomeRedesignTabKey>("upcoming");
  const publicMatches = ref<AppMatchSummary[]>([]);
  const dailyWeatherItems = ref<AppDailyWeatherItem[]>([]);
  let publicLoadVersion = 0;
  let weatherLoadVersion = 0;
  let weatherLastFetchedKey = "";

  const weatherCoords = computed<HomeWeatherCoordinates | null>(() =>
    resolveHomeWeatherCoordinates({
      upcomingMatches: options.upcomingMatches.value,
      details: options.details.value,
      publicMatches: publicMatches.value,
    }),
  );

  async function loadDailyWeather(loadOptions?: { force?: boolean }) {
    const coords = weatherCoords.value;
    const gridKey = weatherGridCacheKey(coords);
    const version = ++weatherLoadVersion;
    try {
      const days = await fetchCachedDailyWeather({
        coords,
        days: WEATHER_FORECAST_DAYS,
        force: loadOptions?.force,
      });
      if (version !== weatherLoadVersion) return;
      weatherLastFetchedKey = gridKey;
      dailyWeatherItems.value = days;
    } catch {
      if (version !== weatherLoadVersion) return;
      // 首页天气为增强信息，加载失败静默降级，不阻塞比赛主链路。
    }
  }

  // 当首页比赛列表或详情补全后首次拿到有效场地坐标（且与上次请求的网格不同）时，自动补拉对应片区天气。
  watch(
    () => weatherGridCacheKey(weatherCoords.value),
    (nextKey, prevKey) => {
      if (!weatherLastFetchedKey || nextKey === prevKey || nextKey === weatherLastFetchedKey) return;
      void loadDailyWeather();
    },
  );

  function clearPublicFeed() {
    publicLoadVersion++;
    publicMatches.value = [];
  }

  async function loadPublicFeed() {
    const version = ++publicLoadVersion;
    try {
      // 拉取所有未结束的公开约球（含正在进行中与待开赛），前端按时间阶段分别归入「热门约球」与「进行中」。
      const response = await listMatches({
        scope: "all",
        endsAfter: new Date(),
        publicationModes: [...PUBLIC_FEED_MODES],
        page: 1,
        pageSize: 30,
      });
      if (version !== publicLoadVersion) return;
      publicMatches.value = response.items ?? [];
    } catch {
      if (version !== publicLoadVersion) return;
      // 公共约球为增强内容，加载失败静默降级，不阻断首页本队比赛主链路。
    }
  }

  const heroItems = computed(() => {
    const nowDate = new Date(options.now.value);
    const detailMap = options.details.value;
    return options.upcomingMatches.value.map((card) =>
      buildHomeRedesignHero(card, detailMap[card.id]?.detail ?? null, nowDate),
    );
  });

  const myUpcomingItems = computed<HomeRedesignMatchItem[]>(() => {
    const detailMap = options.details.value;
    return options.upcomingMatches.value.map((card) =>
      fromHomeCardToRedesignItem(card, detailMap[card.id]?.detail ?? null),
    );
  });

  const publicUpcomingItems = computed<HomeRedesignMatchItem[]>(() => {
    const nowDate = new Date(options.now.value);
    return publicMatches.value
      .filter((summary) => resolveMatchPhase(summary, nowDate) === "upcoming")
      .map((summary) => fromPublicMatchToRedesignItem(summary, toHomeMatchCard(summary, "upcoming"), "upcoming"));
  });

  const publicOngoingItems = computed<HomeRedesignMatchItem[]>(() => {
    const nowDate = new Date(options.now.value);
    return publicMatches.value
      .filter((summary) => resolveMatchPhase(summary, nowDate) === "ongoing")
      .map((summary) => fromPublicMatchToRedesignItem(summary, toHomeMatchCard(summary, "ongoing"), "ongoing"));
  });

  const allUpcomingFeedItems = computed<HomeRedesignMatchItem[]>(() =>
    mergeUpcomingFeedItems({
      myUpcoming: myUpcomingItems.value,
      publicUpcoming: publicUpcomingItems.value,
      heroMatchId: options.heroNextMatch.value?.id ?? null,
      selectedDateKey: "all",
    }),
  );

  const weatherByDate = computed(() =>
    indexHomeDailyWeather(dailyWeatherItems.value, new Date(options.now.value)),
  );

  const dateRailDays = computed(() => {
    const keys = new Set<string>();
    if (!options.isGuestMode.value) {
      for (const item of allUpcomingFeedItems.value) {
        if (item.dateKey) keys.add(item.dateKey);
      }
    }
    return buildHomeDateRail(new Date(options.now.value), keys, weatherByDate.value);
  });

  const ongoingItems = computed<HomeRedesignMatchItem[]>(() => {
    const heroIds = new Set(options.upcomingMatches.value.map((m) => m.id));
    return mergeOngoingFeedItems({
      myOngoing: options.ongoingMatches.value.map((card) => fromHomeCardToRedesignItem(card)),
      publicOngoing: publicOngoingItems.value,
      excludeIds: heroIds,
    });
  });

  const endedItems = computed<HomeRedesignMatchItem[]>(() =>
    options.endedMatches.value.map((card) => fromHomeCardToRedesignItem(card)),
  );

  const upcomingTabItems = computed<HomeRedesignMatchItem[]>(() => {
    if (options.isGuestMode.value) return [];
    return mergeUpcomingFeedItems({
      myUpcoming: myUpcomingItems.value,
      publicUpcoming: publicUpcomingItems.value,
      heroMatchId: options.heroNextMatch.value?.id ?? null,
      selectedDateKey: selectedDateKey.value,
    });
  });

  const tabItems = computed<Record<HomeRedesignTabKey, HomeRedesignMatchItem[]>>(() => {
    if (options.isGuestMode.value) {
      return { upcoming: [], ongoing: [], ended: [] };
    }
    return {
      upcoming: upcomingTabItems.value,
      ongoing: ongoingItems.value,
      ended: endedItems.value,
    };
  });

  const visibleListItems = computed<HomeRedesignMatchItem[]>(() => tabItems.value[selectedTab.value]);

  function selectDate(dateKey: string) {
    selectedDateKey.value = dateKey;
    selectedTab.value = "upcoming";
  }

  function selectTab(tab: HomeRedesignTabKey) {
    selectedTab.value = tab;
  }

  function resetDateFilter() {
    selectedDateKey.value = "all";
  }

  return {
    selectedDateKey,
    selectedTab,
    heroItems,
    dateRailDays,
    visibleListItems,
    tabItems,
    ongoingCount: computed(() => ongoingItems.value.length),
    endedCount: computed(() => endedItems.value.length),
    loadPublicFeed,
    loadDailyWeather,
    clearPublicFeed,
    selectDate,
    selectTab,
    resetDateFilter,
  };
}
