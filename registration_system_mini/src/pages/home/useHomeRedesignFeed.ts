import { computed, ref, type Ref } from "vue";
import { listMatches } from "@/api/match";
import type { AppMatchPublicationMode, AppMatchSummary } from "@/types/match";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import { toHomeMatchCard } from "./homeMatchState";
import {
  buildHomeDateRail,
  buildHomeRedesignHero,
  fromHomeCardToRedesignItem,
  fromPublicMatchToRedesignItem,
  mergeUpcomingFeedItems,
  type HomeRedesignMatchItem,
  type HomeRedesignTabKey,
} from "./homeRedesignState";
import type { HomeMatchDetailEntry } from "./useHomeActionDeckDetails";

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
  let publicLoadVersion = 0;

  function clearPublicFeed() {
    publicLoadVersion++;
    publicMatches.value = [];
  }

  async function loadPublicFeed() {
    const version = ++publicLoadVersion;
    try {
      const response = await listMatches({
        scope: "all",
        status: "registering",
        startsAfter: new Date(),
        publicationModes: [...PUBLIC_FEED_MODES],
        page: 1,
        pageSize: 20,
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

  const publicUpcomingItems = computed<HomeRedesignMatchItem[]>(() =>
    publicMatches.value.map((summary) =>
      fromPublicMatchToRedesignItem(summary, toHomeMatchCard(summary, "upcoming")),
    ),
  );

  const allUpcomingFeedItems = computed<HomeRedesignMatchItem[]>(() =>
    mergeUpcomingFeedItems({
      myUpcoming: myUpcomingItems.value,
      publicUpcoming: publicUpcomingItems.value,
      heroMatchId: options.heroNextMatch.value?.id ?? null,
      selectedDateKey: "all",
    }),
  );

  const dateRailDays = computed(() => {
    const keys = new Set<string>();
    if (!options.isGuestMode.value) {
      for (const item of allUpcomingFeedItems.value) {
        if (item.dateKey) keys.add(item.dateKey);
      }
    }
    return buildHomeDateRail(new Date(options.now.value), keys);
  });

  const ongoingItems = computed<HomeRedesignMatchItem[]>(() => {
    const heroIds = new Set(options.upcomingMatches.value.map((m) => m.id));
    return options.ongoingMatches.value
      .filter((match) => !heroIds.has(match.id))
      .map((card) => fromHomeCardToRedesignItem(card));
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
    clearPublicFeed,
    selectDate,
    selectTab,
    resetDateFilter,
  };
}
