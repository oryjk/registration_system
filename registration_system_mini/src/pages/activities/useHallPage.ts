import { computed, ref } from "vue";
import { listMatches } from "@/api/match";
// #ifdef MP-WEIXIN
import type { AppDailyWeatherItem } from "@/api/weather";
import {
  fetchCachedDailyWeather,
  indexDailyWeather,
  type WeatherCoordinates,
} from "@/utils/weatherDisplay";
// #endif
import type { DailyWeatherDisplay } from "@/utils/weatherDisplay";
import { toHomeMatchCard } from "@/pages/home/homeMatchState";
import { useMiniReviewStatus } from "@/stores/miniReview";
import { useTeamContext } from "@/stores/teamContext";
import { getAccessToken, hasManualLogout } from "@/utils/authStorage";
import type { AppMatchPublicationMode, AppMatchSummary } from "@/types/match";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import {
  buildHallCalendarDays,
  collectHallMatchDateKeys,
  filterHallMatches,
  resolveHallWeatherCoordinates,
  toHallMatchCard,
  toBeijingMidnightDate,
  type HallCalendarDay,
  type HallMatchCardViewModel,
  type HallMatchKindFilter,
  type HallMatchSizeFilter,
} from "./hallMatchState";

const HALL_PAGE_SIZE = 20;
const HALL_ENDED_REFERENCE_LIMIT = 3;
// #ifdef MP-WEIXIN
const HALL_WEATHER_FORECAST_DAYS = 7;
// #endif
let hallPublicationModes: AppMatchPublicationMode[] = ["online_team", "online_individual", "online_pickup"];
// #ifdef MP-WEIXIN
hallPublicationModes = [...hallPublicationModes, "venue_hosted"];
// #endif
const HALL_PUBLICATION_MODES = hallPublicationModes;

interface HallPaginationState {
  page: number;
  total: number;
}

function createInitialPagination(): HallPaginationState {
  return { page: 1, total: 0 };
}

function isPaginationComplete(sourceMatches: AppMatchSummary[], pagination: HallPaginationState): boolean {
  // total=0 是服务端明确告知没有数据；否则以已加载条数对比总数判断。
  if (pagination.total === 0) {
    return true;
  }
  return sourceMatches.length >= pagination.total;
}

export function useHallPage() {
  const { ensureSessionReady, currentIdentity, currentTeam, currentUser } = useTeamContext();
  const { shouldHideCreationEntrances } = useMiniReviewStatus();

  const isLoading = ref(false);
  const isRefreshing = ref(false);
  const isLoadingMore = ref(false);
  const hasLoadedOnce = ref(false);
  const errorMessage = ref("");
  const isGuestMode = ref(true);
  const sourceMatches = ref<AppMatchSummary[]>([]);
  const endedReferenceMatches = ref<AppMatchSummary[]>([]);
  const pagination = ref<HallPaginationState>(createInitialPagination());
  const activeKind = ref<HallMatchKindFilter>("all");
  const activeSize = ref<HallMatchSizeFilter>(0);
  const selectedDateKey = ref("");
  const calendarDays = ref<HallCalendarDay[]>(buildHallCalendarDays(new Date()));
  const knownMatchDateKeys = ref<string[]>([]);
  const nowTick = ref(Date.now());
  // #ifdef MP-WEIXIN
  const dailyWeatherItems = ref<AppDailyWeatherItem[]>([]);
  const weatherCoords = ref<WeatherCoordinates | null>(null);
  let weatherLoadVersion = 0;
  // #endif

  let loadVersion = 0;
  // 会话数据已由 useTeamContext 持有；切换日期只需要重新拉比赛。
  let validatedSessionToken: string | null = null;
  let windowTimer: ReturnType<typeof setInterval> | null = null;

  const showInitialLoadingState = computed(() => isLoading.value && !hasLoadedOnce.value);
  // 发布面板对所有登录用户开放（散人也能发布散人约球）；仅审核隐藏期统一关闭。
  const canOpenPublishSheet = computed(() => !shouldHideCreationEntrances.value);
  // 球队比赛以当前球队名义发布：微信端与创建页同样判断当前球队是否可管理（队长/领队）。
  const hasPublishIdentity = computed(() => {
    let hasIdentity = !!currentIdentity.value;
    // #ifdef MP-WEIXIN
    hasIdentity = !!currentTeam.value?.canManageTeam;
    // #endif
    return hasIdentity;
  });
  // 场馆可发布不属于任何球队的场馆组局，与球队身份相互独立。
  const hasVenueIdentity = computed(() => {
    let hasIdentity = false;
    // #ifdef MP-WEIXIN
    hasIdentity = !!currentUser.value?.is_venue;
    // #endif
    return hasIdentity;
  });
  // 按钮判定依赖当前球队身份：主队成员见"去报名"，其他球队队长见"接约"，其余见"查看详情"。
  const hallViewer = computed(() => ({
    teamId: currentTeam.value?.id ?? null,
    isCaptain: !!currentTeam.value?.isCaptain,
  }));
  const hallCards = computed<HallMatchCardViewModel[]>(() => {
    const cards = sourceMatches.value.map((match) =>
      toHallMatchCard(match, hallViewer.value, nowTick.value),
    );
    return filterHallMatches(cards, sourceMatches.value, activeKind.value, activeSize.value);
  });
  const endedReferenceCards = computed<HomeMatchCardViewModel[]>(() =>
    endedReferenceMatches.value.map((match) => toHomeMatchCard(match, "ended")),
  );
  const hasMore = computed(() => !isPaginationComplete(sourceMatches.value, pagination.value));
  const sourceMatchCount = computed(() => sourceMatches.value.length);
  const matchDateKeys = computed(() => knownMatchDateKeys.value);
  const weatherByDate = computed<Record<string, DailyWeatherDisplay>>(() => {
    let map: Record<string, DailyWeatherDisplay> = {};
    // #ifdef MP-WEIXIN
    map = indexDailyWeather(dailyWeatherItems.value, new Date(nowTick.value));
    // #endif
    return map;
  });

  // #ifdef MP-WEIXIN
  async function loadDailyWeather(options?: { force?: boolean }) {
    const version = ++weatherLoadVersion;
    try {
      const days = await fetchCachedDailyWeather({
        coords: weatherCoords.value,
        days: HALL_WEATHER_FORECAST_DAYS,
        force: options?.force,
      });
      if (version !== weatherLoadVersion) return;
      dailyWeatherItems.value = days;
    } catch {
      if (version !== weatherLoadVersion) return;
      // 大厅天气为增强信息，加载失败静默降级，不阻塞比赛主链路。
    }
  }
  // #endif

  function fetchHallPage(page: number) {
    return listMatches({
      scope: "all",
      status: "registering",
      // 后端 start_time 存 UTC 时刻；时间过滤统一传 UTC 时刻。
      startsAfter: new Date(),
      publicationModes: [...HALL_PUBLICATION_MODES],
      dateStart: selectedDateKey.value ? toBeijingMidnightDate(selectedDateKey.value) ?? undefined : undefined,
      page,
      pageSize: HALL_PAGE_SIZE,
    });
  }

  function fetchEndedReferences() {
    return listMatches({
      scope: "all",
      status: "ended",
      publicationModes: [...HALL_PUBLICATION_MODES],
      page: 1,
      pageSize: HALL_ENDED_REFERENCE_LIMIT,
    });
  }

  async function loadPageData(options?: { preserveContent?: boolean; reuseSession?: boolean; forceWeather?: boolean }) {
    const version = ++loadVersion;
    const preserveContent = !!options?.preserveContent && hasLoadedOnce.value;
    calendarDays.value = buildHallCalendarDays(new Date());

    if (preserveContent) {
      isRefreshing.value = true;
    } else {
      isLoading.value = true;
    }
    errorMessage.value = "";

    try {
      if (hasManualLogout()) {
        if (version !== loadVersion) return;
        isGuestMode.value = true;
        sourceMatches.value = [];
        endedReferenceMatches.value = [];
        knownMatchDateKeys.value = [];
        // #ifdef MP-WEIXIN
        weatherCoords.value = null;
        // #endif
        pagination.value = createInitialPagination();
        hasLoadedOnce.value = true;
        return;
      }

      isGuestMode.value = false;
      if (!options?.reuseSession || validatedSessionToken !== getAccessToken()) {
        await ensureSessionReady();
        if (version !== loadVersion) return;
        validatedSessionToken = getAccessToken();
      }

      const response = await fetchHallPage(1);
      if (version !== loadVersion) return;

      sourceMatches.value = response.items;
      pagination.value = { page: 1, total: response.total };
      if (!selectedDateKey.value) {
        knownMatchDateKeys.value = collectHallMatchDateKeys(response.items);
      } else {
        const nextKeys = new Set(knownMatchDateKeys.value);
        if (response.items.length > 0) {
          nextKeys.add(selectedDateKey.value);
        } else if (response.total === 0) {
          nextKeys.delete(selectedDateKey.value);
        }
        knownMatchDateKeys.value = [...nextKeys];
      }
      // #ifdef MP-WEIXIN
      const nextWeatherCoords = resolveHallWeatherCoordinates(response.items);
      if (!selectedDateKey.value) {
        weatherCoords.value = nextWeatherCoords;
      } else if (nextWeatherCoords && !weatherCoords.value) {
        weatherCoords.value = nextWeatherCoords;
      }
      void loadDailyWeather({ force: options?.forceWeather });
      // #endif

      // 只有「全大厅确实没有可加入比赛」时才补历史参考。
      // 日期筛选导致的空结果属于 filtered empty，不展示历史卡片以免混淆。
      const shouldLoadEndedReferences =
        response.total === 0
        && response.items.length === 0
        && !selectedDateKey.value;
      if (shouldLoadEndedReferences) {
        try {
          const endedResponse = await fetchEndedReferences();
          if (version !== loadVersion) return;
          endedReferenceMatches.value = endedResponse.items;
        } catch (_error) {
          if (version !== loadVersion) return;
          // 历史比赛只是空状态增强；失败不影响大厅主体和发布入口。
          endedReferenceMatches.value = [];
        }
      } else {
        endedReferenceMatches.value = [];
      }

      hasLoadedOnce.value = true;
    } catch (error) {
      if (version !== loadVersion) return;
      errorMessage.value = error instanceof Error ? error.message : "约队大厅加载失败";
    } finally {
      if (version !== loadVersion) return;
      if (preserveContent) {
        isRefreshing.value = false;
      } else {
        isLoading.value = false;
      }
    }
  }

  async function loadMore() {
    if (isLoadingMore.value || !hasMore.value || isGuestMode.value) return;

    const version = loadVersion;
    isLoadingMore.value = true;
    try {
      const response = await fetchHallPage(pagination.value.page + 1);
      if (version !== loadVersion) return;

      const merged = new Map(sourceMatches.value.map((match) => [match.id, match]));
      for (const item of response.items) {
        merged.set(item.id, item);
      }
      sourceMatches.value = [...merged.values()];
      pagination.value = { page: pagination.value.page + 1, total: response.total };
      const nextKeys = new Set(knownMatchDateKeys.value);
      for (const key of collectHallMatchDateKeys(response.items)) {
        nextKeys.add(key);
      }
      knownMatchDateKeys.value = [...nextKeys];
      // #ifdef MP-WEIXIN
      if (!weatherCoords.value) {
        const nextWeatherCoords = resolveHallWeatherCoordinates(response.items);
        if (nextWeatherCoords) {
          weatherCoords.value = nextWeatherCoords;
          void loadDailyWeather();
        }
      }
      // #endif
    } catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : "加载更多失败",
        icon: "none",
      });
    } finally {
      isLoadingMore.value = false;
    }
  }

  function selectKind(kind: HallMatchKindFilter) {
    activeKind.value = kind;
  }

  function selectSize(size: HallMatchSizeFilter) {
    activeSize.value = size;
  }

  function selectDate(key: string) {
    if (key === selectedDateKey.value) return;
    selectedDateKey.value = key;
    void loadPageData({ preserveContent: hasLoadedOnce.value, reuseSession: true });
  }

  function resetHallFilters() {
    const hadDateFilter = !!selectedDateKey.value;
    activeKind.value = "all";
    activeSize.value = 0;
    selectedDateKey.value = "";
    if (hadDateFilter) {
      void loadPageData({ preserveContent: hasLoadedOnce.value, reuseSession: true });
    }
  }

  async function handleLogin() {
    try {
      await ensureSessionReady(true);
      validatedSessionToken = getAccessToken();
      await loadPageData({ preserveContent: false, reuseSession: true });
    } catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : "登录失败",
        icon: "none",
      });
    }
  }

  function stopWindowTimer() {
    if (!windowTimer) return;
    clearInterval(windowTimer);
    windowTimer = null;
  }

  function startWindowTimer() {
    nowTick.value = Date.now();
    stopWindowTimer();
    windowTimer = setInterval(() => {
      nowTick.value = Date.now();
    }, 1_000);
  }

  return {
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasLoadedOnce,
    showInitialLoadingState,
    errorMessage,
    isGuestMode,
    canOpenPublishSheet,
    hasPublishIdentity,
    hasVenueIdentity,
    hallCards,
    endedReferenceCards,
    hallViewer,
    nowTick,
    hasMore,
    sourceMatchCount,
    calendarDays,
    matchDateKeys,
    weatherByDate,
    activeKind,
    activeSize,
    selectedDateKey,
    loadPageData,
    loadMore,
    selectKind,
    selectSize,
    selectDate,
    resetHallFilters,
    handleLogin,
    startWindowTimer,
    stopWindowTimer,
  };
}
