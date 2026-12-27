<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, provide, ref, watch } from "vue";
import { useAccentTheme } from "@/stores/theme";
import { usePullRefresh } from "@/composables/usePullRefresh";
import { APP_SCROLL_CONTROLLER, createAppScrollAnchor } from "@/components/appScroll";
import { onHide, onLoad, onShareAppMessage, onShareTimeline, onShow, onUnload } from "@dcloudio/uni-app";
import AppTabHeader from "@/components/AppTabHeader.vue";
import AppPullScrollView from "@/components/AppPullScrollView.vue";
import BottomTabBar from "@/components/BottomTabBar.vue";
import { tabBarMotion } from "@/components/tabBarMotion";
import AvatarPreviewDialog from "@/components/ui/AvatarPreviewDialog.vue";
import type { AvatarItem } from "@/components/ui/avatarTypes";
import { ownHonorAvatarTeam, resolveHonorSource, honorSharePath } from "@/utils/honorState";
// #ifndef MP-WEIXIN
import HomeSectionHeader from "./components/HomeSectionHeader.vue";
import HomeEmptyHero from "./components/HomeEmptyHero.vue";
import HomeVenueMapEntry from "./components/HomeVenueMapEntry.vue";
import HomeActionMatchCarousel from "./components/HomeActionMatchCarousel.vue";
import HomeMatchList from "./components/HomeMatchList.vue";
import HomeTeamSwitcher from "./components/HomeTeamSwitcher.vue";
// #endif
import HomeOnboardingTour from "./components/HomeOnboardingTour.vue";
// #ifdef MP-WEIXIN
import HomeRedesignNav from "./components/HomeRedesignNav.vue";
import HomeRedesignHero from "./components/HomeRedesignHero.vue";
import HomeRedesignQuickCards from "./components/HomeRedesignQuickCards.vue";
import HomeRedesignDateRail from "./components/HomeRedesignDateRail.vue";
import HomeRedesignMatchFeed from "./components/HomeRedesignMatchFeed.vue";
import HomeTeamCenterSheet, { type TeamCenterActionKey } from "./components/HomeTeamCenterSheet.vue";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import { useMiniAppEntry } from "@/stores/miniAppEntry";
import { useHomeRedesignFeed } from "./useHomeRedesignFeed";
import type { HomeRedesignTabKey } from "./homeRedesignState";
// #endif
import { useHomeActionDeckDetails } from "./useHomeActionDeckDetails";
import RunningLoader from "@/components/ui/RunningLoader.vue";
import { getMatchHome } from "@/api/match";
import { useNotificationCenter } from "@/stores/notificationCenter";
import { useMiniReviewStatus } from "@/stores/miniReview";
import { useTeamContext } from "@/stores/teamContext";
import type { AppMatchUiPhase } from "@/types/match";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import { getAccessToken, hasManualLogout } from "@/utils/authStorage";
// #ifdef MP-WEIXIN
import { createWebViewCode } from "@/api/auth";
// #endif
import { getCustomNavMetrics } from "@/utils/customNav";
import { useShareCover } from "@/composables/useShareCover";

import {
  buildHomeMatchSections,
  type HomeMatchSectionViewModel,
} from "./homeMatchState";
import { useHomeOnboardingGuide } from "./useHomeOnboardingGuide";
import { useHomeOnboardingTour } from "./useHomeOnboardingTour";
import { consumeHomeOnboardingTourRequest } from "@/utils/onboardingTourStorage";
import { resolveHomeEmptyHeroState, type HomeEmptyHeroAction } from "./homeEmptyHeroState";
import { useOnboardingNavigation } from "@/composables/useOnboardingNavigation";
import { createHomeRuntimeConfigCycle } from "./homeRuntimeConfigCycle";
import { useOnboardingIllustrations } from "@/composables/useOnboardingIllustrations";
import { useHomeNextMatchSocialImage } from "./useHomeNextMatchSocialImage";
// #ifdef MP-WEIXIN
import { useHomeShareCard } from "./useHomeShareCard";
// #endif

const { shareImageUrl, refreshShareCover } = useShareCover("home");

// #ifdef MP-WEIXIN
let openingLongquan = false;
async function openLongquanGame() {
  if (openingLongquan || shouldHideCreationEntrances.value) return;
  openingLongquan = true;
  try {
    let query = "guest=1";
    if (getAccessToken()) {
      try {
        const { code } = await createWebViewCode();
        if (code) query = `ticket=${encodeURIComponent(code)}`;
      } catch {
        // 签发失败仍允许游客态进入
      }
    }
    uni.navigateTo({ url: `/pages/webview/longquan?${query}` });
  } finally {
    openingLongquan = false;
  }
}
// #endif

const { themePageStyle } = useAccentTheme();
const previewAvatar = ref<AvatarItem | null>(null);
const avatarPreviewVisible = ref(false);
const avatarPreviewRendered = ref(false);
function openAvatarPreview(avatar: AvatarItem) {
  previewAvatar.value = { ...avatar };
  avatarPreviewVisible.value = true;
}

const { ensureSessionReady, currentUser, teamProfiles, currentTeam, switchTeam } = useTeamContext();
const canSharePreviewAvatar = computed(() => !!ownHonorAvatarTeam(previewAvatar.value, currentUser.value?.id));
function sharePreviewAvatar() {
  const teamId = ownHonorAvatarTeam(previewAvatar.value, currentUser.value?.id);
  if (!teamId) return;
  avatarPreviewVisible.value = false;
  uni.navigateTo({ url: `/pages/honors/index?teamId=${teamId}` });
}
const { syncUnreadCount } = useNotificationCenter();
const { shouldHideCreationEntrances, reviewStatusReady } = useMiniReviewStatus();
// 首页 runtime config 按加载周期缓存插画请求；
// 每轮 loadPageData reset 开启新周期，下拉刷新/隔时回访可拿到换图后的新配置，失败也可重试。
const homeRuntimeConfig = createHomeRuntimeConfigCycle();
const onboardingGuide = useHomeOnboardingGuide({
  // #ifdef MP-WEIXIN
  rememberIntent: false,
  // #endif
});
const guidanceNavigation = useOnboardingNavigation();
const { illustrations, illustrationRevision, refreshIllustrations } = useOnboardingIllustrations(homeRuntimeConfig.load);
const { nextMatchSocialImageUrl, ensureSocialImageLoaded } = useHomeNextMatchSocialImage({
  loadRuntimeConfig: homeRuntimeConfig.load,
});

const isLoading = ref(false);
const isRefreshing = ref(false);
const hasLoadedOnce = ref(false);
const hasLoadedMatchData = ref(false);
const errorMessage = ref("");
const isGuestMode = ref(false);
const navigatingMatchId = ref("");
const hiddenAt = ref<number | null>(null);
const pendingReloadFromEvent = ref(false);
const HIDDEN_RELOAD_THRESHOLD_MS = 2 * 60 * 1000;
const upcomingMatches = ref<HomeMatchCardViewModel[]>([]);
const ongoingMatches = ref<HomeMatchCardViewModel[]>([]);
const endedMatches = ref<HomeMatchCardViewModel[]>([]);
let homeLoadVersion = 0;

type MatchSectionPhase = Exclude<AppMatchUiPhase, "excluded">;

const navMetrics = getCustomNavMetrics();
const contentStyle = computed(() => ({
  paddingTop: `${navMetrics.pageTopPadding + 8}px`,
}));
const showInitialLoadingState = computed(() => isLoading.value && !hasLoadedOnce.value);
const showHomeLoadError = computed(() => !hasLoadedMatchData.value && !!errorMessage.value);
const emptyHeroState = computed(() => resolveHomeEmptyHeroState({
  // #ifdef MP-WEIXIN
  uniformChoices: true,
  // #endif
  isGuest: isGuestMode.value,
  hasTeam: teamProfiles.value.length > 0,
  canManageTeam: !!currentTeam.value?.canManageTeam,
  creationAllowed: !shouldHideCreationEntrances.value,
  intent: onboardingGuide.intent.value,
  memberCount: currentTeam.value?.memberCount,
}));
// L1「球队即标题」：登录且有球队时标题位显示球队身份；≥2 支可下拉切换，单队纯展示。
const showTeamSwitcher = computed(() => !isGuestMode.value && teamProfiles.value.length >= 1);
// D 风格主次层级：待处理叠卡只承载 upcoming；进行中/已结束留在各自的查看型分区，
// 没有待处理时进行中比赛仍显示在「进行中的比赛」区域，不顶替成大卡。
const actionDeckMatches = computed(() => upcomingMatches.value);
const actionDeckIndex = ref(0);
watch(actionDeckMatches, (matches, previous) => {
  const previousId = previous?.[actionDeckIndex.value]?.id;
  const next = matches.findIndex((match) => match.id === previousId);
  actionDeckIndex.value = next >= 0 ? next : 0;
});
const heroNextMatch = computed(() => actionDeckMatches.value[actionDeckIndex.value] ?? null);
const deckDetails = useHomeActionDeckDetails(actionDeckMatches, actionDeckIndex);
const actionMatchCardTimestamp = ref(Date.now());
// #ifdef MP-WEIXIN
const redesignFeed = useHomeRedesignFeed({
  upcomingMatches,
  ongoingMatches,
  endedMatches,
  heroNextMatch,
  details: deckDetails.entries,
  now: actionMatchCardTimestamp,
  isGuestMode,
});
const mpContentStyle = computed(() => ({
  paddingTop: `${navMetrics.pageTopPadding + 4}px`,
}));
// #endif
const additionalOngoingMatches = computed(() => ongoingMatches.value.filter((match) => !actionDeckMatches.value.some((item) => item.id === match.id)));
const tourPageVisible = ref(false);
const skipAutomaticTour = ref(false);
const homeTour = useHomeOnboardingTour({
  // #ifdef MP-WEIXIN
  repeatWithoutTeam: computed(() => teamProfiles.value.length === 0),
  entryVersion: useMiniAppEntry().entryVersion,
  // #endif
  userId: computed(() => currentUser.value?.id ?? null),
  ready: computed(() => hasLoadedMatchData.value && !isLoading.value && !isRefreshing.value && reviewStatusReady.value && !avatarPreviewRendered.value),
  pageVisible: tourPageVisible,
  skipAutomatic: skipAutomaticTour,
  errorMessage,
});
const onboardingHero = ref<{ getQueryScope?: () => object | undefined } | null>(null);
const tourScope = computed(() => onboardingHero.value?.getQueryScope?.() ?? undefined);
const displayedHeroState = computed(() => homeTour.active.value
  ? resolveHomeEmptyHeroState({ isGuest: false, hasTeam: false, canManageTeam: false, creationAllowed: !shouldHideCreationEntrances.value, intent: null })
  : emptyHeroState.value);
const shareTitle = "约球开踢：组队、报名、上场";
const sharePath = "/pages/home/index";

// #ifdef MP-WEIXIN
const homeShareCard = useHomeShareCard({
  pageInstance: getCurrentInstance(),
  ready: hasLoadedMatchData,
  isGuestMode,
  inviterName: computed(() => currentUser.value?.nickname || ""),
  currentTeam,
  upcomingMatches,
  heroNextMatch,
  fallbackImageUrl: shareImageUrl,
});
// #endif

onShow(() => {
  void refreshShareCover();
  // #ifdef MP-WEIXIN
  void homeShareCard.refreshHomeShareCard();
  // #endif
});

function clearMatchSections() {
  upcomingMatches.value = [];
  ongoingMatches.value = [];
  endedMatches.value = [];
}

function withKnownTeamLogos(items: HomeMatchCardViewModel[]): HomeMatchCardViewModel[] {
  if (!teamProfiles.value.length) return items;
  const logoByName = new Map(
    teamProfiles.value
      .filter((team) => !!team.name && !!team.logoUrl)
      .map((team) => [team.name.trim(), team.logoUrl]),
  );
  return items.map((item) => {
    if (item.hostTeamLogoUrl || !item.hostTeamName) return item;
    const matchedLogo = logoByName.get(item.hostTeamName.trim());
    return matchedLogo ? { ...item, hostTeamLogoUrl: matchedLogo } : item;
  });
}

function applyMatchSection(section: HomeMatchSectionViewModel) {
  const items = withKnownTeamLogos(section.items);
  switch (section.phase) {
    case "upcoming":
      upcomingMatches.value = items;
      return;
    case "ongoing":
      ongoingMatches.value = items;
      return;
    case "ended":
      endedMatches.value = items.slice(0, 3);
      return;
  }
}

function openTab(path: string) {
  uni.switchTab({ url: path });
}

function openBrowseMatches() {
  // 普通浏览不记录身份；只在用户明确选择任务时保存偏好。
  // #ifdef MP-WEIXIN
  uni.navigateTo({
    url: "/pages/activities/index",
    fail: () => {
      openTab("/pages/activities/index");
    },
  });
  return;
  // #endif
  openTab("/pages/activities/index");
}

// #ifdef MP-WEIXIN
function openVenueMap() {
  void guidanceNavigation.navigateTo("/pages/venues/map");
}

const teamCenterSheetVisible = ref(false);

function openTeamCenter() {
  const hasCurrentTeam = !!currentTeam.value;
  const canCreate = !shouldHideCreationEntrances.value;
  if (!hasCurrentTeam && !canCreate) {
    void openJoinTeam();
    return;
  }
  teamCenterSheetVisible.value = true;
}

function handleTeamCenterSelect(key: TeamCenterActionKey) {
  teamCenterSheetVisible.value = false;
  if (key === "current-team") {
    openTeamDetail();
    return;
  }
  if (key === "join-team") {
    void openJoinTeam();
    return;
  }
  if (key === "create-team") {
    void openCreateTeam();
  }
}

function handleRedesignEmptyHeroAction() {
  if (!shouldHideCreationEntrances.value && currentTeam.value?.canManageTeam) {
    openCreateMatch();
    return;
  }
  openBrowseMatches();
}

function handleRedesignMore(tab: HomeRedesignTabKey) {
  if (tab === "upcoming") {
    openBrowseMatches();
    return;
  }
  openMatchList(tab);
}
// #endif

async function openCreateTeam() {
  if (shouldHideCreationEntrances.value) return false;
  return guidanceNavigation.navigateTo("/pages/teams/create/index?from=onboarding");
}

function openJoinTeam() {
  return guidanceNavigation.navigateTo("/pages/teams/join/index");
}

function openTeamDetail() {
  if (!currentTeam.value) return;
  void guidanceNavigation.navigateTo(`/pages/teams/detail/index?teamId=${currentTeam.value.id}`);
}

function openHelp() {
  uni.navigateTo({ url: "/pages/user/help/index" });
}

function openCreatePickup() {
  if (shouldHideCreationEntrances.value) return;
  void guidanceNavigation.navigateTo("/pages/challenges/create-individual/index");
}

function openCreateMatch() {
  if (shouldHideCreationEntrances.value || !currentTeam.value?.canManageTeam) return;
  void guidanceNavigation.navigateTo("/pages/matches/create/index");
}

async function handleTaskChoice(action: HomeEmptyHeroAction) {
  if (guidanceNavigation.busy.value) return;
  if (action === "browse") {
    // #ifndef MP-WEIXIN
    if (!teamProfiles.value.length) onboardingGuide.setIntent("player");
    // #endif
    openBrowseMatches();
  } else if (action === "create-team" || action === "join-team") {
    const opened = await (action === "create-team" ? openCreateTeam() : openJoinTeam());
    // #ifndef MP-WEIXIN
    if (opened && !teamProfiles.value.length) {
      onboardingGuide.setIntent(action === "create-team" ? "captain" : "member");
    }
    // #endif
  }
}

function openMatchList(phase: MatchSectionPhase) {
  uni.navigateTo({ url: `/pages/home/matches/index?phase=${phase}` });
}

function handleMatchTap(match: HomeMatchCardViewModel) {
  if (!match.canOpenDetail || navigatingMatchId.value) return;

  navigatingMatchId.value = match.id;
  uni.navigateTo({
    url: match.detailUrl,
    fail: () => {
      navigatingMatchId.value = "";
    },
  });
}

function handleRetryLoad() {
  void loadPageData();
}

async function loadPageData(options?: { preserveContent?: boolean }) {
  actionMatchCardTimestamp.value = Date.now();
  const loadVersion = ++homeLoadVersion;
  const preserveContent = !!options?.preserveContent && hasLoadedOnce.value;
  // 每轮首页加载开启新的 runtime config 周期并触发插画加载（增强体验，静默失败，
  // 不 await：不阻塞比赛数据主链路）。
  homeRuntimeConfig.reset();
  ensureSocialImageLoaded();
  void refreshIllustrations();

  if (preserveContent) {
    isRefreshing.value = true;
  } else {
    isLoading.value = true;
  }
  errorMessage.value = "";

  try {
    if (hasManualLogout()) {
      if (loadVersion !== homeLoadVersion) return;
      isGuestMode.value = true;
      clearMatchSections();
      // #ifdef MP-WEIXIN
      redesignFeed.clearPublicFeed();
      void redesignFeed.loadDailyWeather({ force: preserveContent });
      // #endif
      hasLoadedMatchData.value = true;
      hasLoadedOnce.value = true;
      return;
    }

    isGuestMode.value = false;
    await ensureSessionReady();
    if (loadVersion !== homeLoadVersion) return;
    if (!currentUser.value) {
      isGuestMode.value = true;
      clearMatchSections();
      // #ifdef MP-WEIXIN
      redesignFeed.clearPublicFeed();
      void redesignFeed.loadDailyWeather({ force: preserveContent });
      // #endif
      hasLoadedMatchData.value = true;
      hasLoadedOnce.value = true;
      return;
    }
    // #ifdef MP-WEIXIN
    void redesignFeed.loadPublicFeed();
    // #endif
    const response = await getMatchHome();
    if (loadVersion !== homeLoadVersion) return;
    const sections = buildHomeMatchSections(response, new Date());
    if (loadVersion !== homeLoadVersion) return;

    clearMatchSections();
    for (const section of sections) {
      applyMatchSection(section);
    }
    // #ifdef MP-WEIXIN
    void redesignFeed.loadDailyWeather({ force: preserveContent });
    // #endif

    errorMessage.value = "";
    hasLoadedMatchData.value = true;
    hasLoadedOnce.value = true;
    void syncUnreadCount({ skipEnsure: true }).catch(() => {
      // Notification count is nice-to-have for the home screen.
    });
  } catch (error) {
    if (loadVersion !== homeLoadVersion) return;
    errorMessage.value = error instanceof Error ? error.message : "首页数据加载失败";
    if (!preserveContent) {
      hasLoadedMatchData.value = false;
    }
    uni.showToast({
      title: errorMessage.value,
      icon: "none",
    });
  } finally {
    if (loadVersion !== homeLoadVersion) return;
    if (preserveContent) {
      isRefreshing.value = false;
    } else {
      isLoading.value = false;
    }
  }
}

function handleSessionLoginCompleted() {
  void loadPageData({ preserveContent: true });
}

function handleHomeDataMayChanged() {
  pendingReloadFromEvent.value = true;
}

onShow(() => {
  tabBarMotion.show("home");
  actionMatchCardTimestamp.value = Date.now();
  // H5 路由切换时 onShow 可能早于 TabBar 挂载，此时无需隐藏。
  uni.hideTabBar({ animation: false, fail: () => {} });

  if (!hasLoadedOnce.value) {
    void loadPageData();
    return;
  }

  if (pendingReloadFromEvent.value) {
    pendingReloadFromEvent.value = false;
    hiddenAt.value = null;
    void loadPageData({ preserveContent: true });
    return;
  }

  const hiddenDuration = hiddenAt.value === null ? 0 : Date.now() - hiddenAt.value;
  hiddenAt.value = null;
  if (hiddenDuration < HIDDEN_RELOAD_THRESHOLD_MS) return;
  void loadPageData({ preserveContent: true });
});

onHide(() => {
  tourPageVisible.value = false;
  avatarPreviewVisible.value = false;
  hiddenAt.value = Date.now();
  if (navigatingMatchId.value) {
    navigatingMatchId.value = "";
  }
});

// scroll-view 自定义下拉：页面本体不滚动，固定 header 不随下拉拖动。
const { refreshing, handleRefresherRefresh } = usePullRefresh(() => loadPageData({ preserveContent: hasLoadedOnce.value }));
// 滚动锚点提升到页面根：AppTabHeader 与滚动容器是兄弟节点，provide 必须来自页面。
const { anchor: appScrollAnchor, controller: appScrollController } = createAppScrollAnchor();
provide(APP_SCROLL_CONTROLLER, appScrollController);
watch(homeTour.active, async (active) => {
  if (!active) return;
  await nextTick();
  if (homeTour.active.value) appScrollController.scrollToTop();
});

// 在数据加载的 onShow 之后处理重播，避免旧的成功状态抢先启动后又被刷新中断。
onShow(() => {
  if (consumeHomeOnboardingTourRequest()) homeTour.requestReplay();
  tourPageVisible.value = true;
});

onLoad((options) => {
  if (options?.scene) {
    skipAutomaticTour.value = true;
    const source = resolveHonorSource({ scene: options.scene });
    if (source && 'code' in source) uni.navigateTo({ url: honorSharePath(source.code) });
  }
  uni.$on("session:login-completed", handleSessionLoginCompleted);
  uni.$on("home:data-may-changed", handleHomeDataMayChanged);
});

onUnload(() => {
  uni.$off("session:login-completed", handleSessionLoginCompleted);
  uni.$off("home:data-may-changed", handleHomeDataMayChanged);
  onboardingGuide.dispose();
  homeTour.dispose();
});

onShareAppMessage(() => {
  // #ifdef MP-WEIXIN
  return {
    title: homeShareCard.shareTitle.value,
    path: sharePath,
    imageUrl: homeShareCard.shareCardImageUrl.value,
  };
  // #endif
  // #ifndef MP-WEIXIN
  return {
    title: shareTitle,
    path: sharePath,
    imageUrl: shareImageUrl.value,
  };
  // #endif
});

onShareTimeline(() => {
  // #ifdef MP-WEIXIN
  return {
    title: homeShareCard.shareTitle.value,
    query: "",
    imageUrl: homeShareCard.shareCardImageUrl.value,
  };
  // #endif
  // #ifndef MP-WEIXIN
  return {
    title: shareTitle,
    query: "",
    imageUrl: shareImageUrl.value,
  };
  // #endif
});
</script>

<template>
  <!-- 页面本体锁定不滚动（滚动在 AppPullScrollView 内），原生下拉不再触发，header 不随下拉移动。 -->
  <page-meta :page-style="`${themePageStyle};overflow:hidden`" />
  <view class="app-theme-scope ui-card-page home-page" :style="themePageStyle">
    <!-- #ifdef MP-WEIXIN -->
    <HomeRedesignNav
      :show-team-switcher="showTeamSwitcher"
      :teams="teamProfiles"
      :current-team-id="currentTeam?.id"
      @switch-team="switchTeam"
    />
    <!-- #endif -->

    <!-- #ifndef MP-WEIXIN -->
    <AppTabHeader title="首页">
      <!-- mp 端 slot 内容不吃子组件 scoped 样式，回落标题用页面自己的类保持同款字号。 -->
      <template #title>
        <view class="home-title-row">
          <view class="home-title-team">
            <HomeTeamSwitcher
              v-if="showTeamSwitcher"
              :teams="teamProfiles"
              :current-team-id="currentTeam?.id"
              @switch-team="switchTeam"
            />
            <text v-else class="home-header-title">首页</text>
          </view>

        </view>
      </template>
    </AppTabHeader>
    <!-- #endif -->

    <AppPullScrollView ref="appScrollAnchor" :refreshing="refreshing" :locked="avatarPreviewRendered || homeTour.active.value" @refresh="handleRefresherRefresh">
      <!-- #ifdef MP-WEIXIN -->
      <view class="home-mp-canvas" :style="mpContentStyle">
        <RunningLoader v-if="showInitialLoadingState" />

        <view v-else class="home-mp-body">
          <view v-if="isRefreshing && !refreshing" class="home-refresh-mask">
            <view class="home-refresh-chip">更新中...</view>
          </view>

          <HomeRedesignHero
            :items="redesignFeed.heroItems.value"
            :index="actionDeckIndex"
            :force-empty="homeTour.active.value"
            :creation-allowed="!shouldHideCreationEntrances"
            :can-create-team-match="!!currentTeam?.canManageTeam"
            :navigating-match-id="navigatingMatchId"
            @change="actionDeckIndex = $event"
            @match-tap="handleMatchTap"
            @empty-action="handleRedesignEmptyHeroAction"
          />

          <HomeRedesignQuickCards
            ref="onboardingHero"
            :creation-allowed="!shouldHideCreationEntrances"
            :busy="guidanceNavigation.busy.value"
            @browse="openBrowseMatches"
            @create-pickup="openCreatePickup"
            @venue-map="openVenueMap"
            @team-center="openTeamCenter"
          />

          <view v-if="!shouldHideCreationEntrances" class="game-entry" hover-class="game-entry--pressed" @tap="openLongquanGame">
            <view class="game-entry__icon" aria-hidden="true" />
            <text class="game-entry__name">龙泉在线</text>
            <text class="game-entry__hint">横屏联机</text>
            <text class="game-entry__action">开始游戏 ›</text>
          </view>

          <view v-if="showHomeLoadError" class="home-empty home-empty-compact">
            <view>{{ errorMessage }}</view>
            <view class="home-empty-action" @tap="handleRetryLoad">点击重试</view>
          </view>

          <template v-else>
            <HomeRedesignDateRail
              :days="redesignFeed.dateRailDays.value"
              :selected-key="redesignFeed.selectedDateKey.value"
              @select="redesignFeed.selectDate"
            />

            <HomeRedesignMatchFeed
              :active-tab="redesignFeed.selectedTab.value"
              :tab-items="redesignFeed.tabItems.value"
              :selected-date-key="redesignFeed.selectedDateKey.value"
              :is-guest-mode="isGuestMode"
              :navigating-match-id="navigatingMatchId"
              @select-tab="redesignFeed.selectTab"
              @match-tap="handleMatchTap"
              @reset-date="redesignFeed.resetDateFilter"
              @more="handleRedesignMore"
            />
          </template>
        </view>
      </view>
      <!-- #endif -->

      <!-- #ifndef MP-WEIXIN -->
      <view class="home-content" :style="contentStyle">
      <RunningLoader v-if="showInitialLoadingState" />

      <view v-else>
        <view v-if="isRefreshing && !refreshing" class="home-refresh-mask">
          <view class="home-refresh-chip">更新中...</view>
        </view>

        <HomeActionMatchCarousel
          v-if="heroNextMatch && !homeTour.active.value"
          :matches="actionDeckMatches"
          :index="actionDeckIndex"
          :details="deckDetails.entries.value"
          :navigating-match-id="navigatingMatchId"
          :now="actionMatchCardTimestamp"
          @change="actionDeckIndex = $event"
          @match-tap="handleMatchTap"
          @retry="deckDetails.reload"
          @avatar-select="openAvatarPreview"
        />

        <HomeEmptyHero
          v-else-if="homeTour.active.value || (hasLoadedMatchData && !ongoingMatches.length)"
          ref="onboardingHero"
          :state="displayedHeroState"
          :collapsed="homeTour.active.value ? false : onboardingGuide.collapsed.value"
          :busy="guidanceNavigation.busy.value"
          :compact="homeTour.active.value"
          :social-image-url="nextMatchSocialImageUrl"
          :onboarding-images="illustrations"
          :image-revision="illustrationRevision"
          @browse="openBrowseMatches"
          @create-team="openCreateTeam"
          @create-match="openCreateMatch"
          @create-pickup="openCreatePickup"
          @join-team="openJoinTeam"
          @invite-team="openTeamDetail"
          @view-team="openTeamDetail"
          @select-task="handleTaskChoice"
          @reset-intent="onboardingGuide.resetIntent"
          @collapse="onboardingGuide.collapse"
          @expand="onboardingGuide.expand"
          @help="openHelp"
        />

        <HomeVenueMapEntry />

        <view v-if="showHomeLoadError" class="home-empty home-empty-compact">
          <view>{{ errorMessage }}</view>
          <view class="home-empty-action" @tap="handleRetryLoad">点击重试</view>
        </view>

        <template v-else>
          <!-- 待处理比赛统一由上方行动卡展示；下方列表仅保留进行中与已结束的查看入口。 -->
          <HomeSectionHeader v-if="!isGuestMode && additionalOngoingMatches.length" title="进行中的比赛" :action-label="ongoingMatches.length ? '更多' : undefined" @action='openMatchList("ongoing")' />
          <HomeMatchList
            v-if="!isGuestMode && additionalOngoingMatches.length"
            :matches="additionalOngoingMatches"
            hide-stage-label
            :navigating-match-id="navigatingMatchId"
            @match-tap="handleMatchTap"
          />
          <HomeSectionHeader v-if="!isGuestMode && endedMatches.length" title="已结束的比赛" action-label="更多" @action='openMatchList("ended")' />
          <HomeMatchList
            v-if="!isGuestMode && endedMatches.length"
            :matches="endedMatches"
            hide-stage-label
            :navigating-match-id="navigatingMatchId"
            @match-tap="handleMatchTap"
          />
        </template>
      </view>
    </view>
      <!-- #endif -->
    </AppPullScrollView>

    <BottomTabBar current="home" />

    <!-- 显式转布尔，避免把有循环引用的 Vue 实例写入小程序 setData。 -->
    <HomeOnboardingTour
      v-if="homeTour.active.value && !!tourScope"
      :scope="tourScope"
      :creation-allowed="!shouldHideCreationEntrances"
      :theme-style="themePageStyle"
      :suspended="homeTour.confirmingSkip.value"
      @finish="homeTour.finish"
      @skip="homeTour.requestSkip"
      @error="homeTour.stop"
    />

    <!-- #ifdef MP-WEIXIN -->
    <HomeTeamCenterSheet
      :visible="teamCenterSheetVisible"
      :current-team-name="currentTeam?.name"
      :creation-allowed="!shouldHideCreationEntrances"
      @close="teamCenterSheetVisible = false"
      @select="handleTeamCenterSelect"
    />
    <ConfirmDialog
      :visible="homeTour.confirmingSkip.value"
      title="如何跳过新手引导？"
      :show-close="false"
      message="仅本次跳过，下次进入仍会提示。永久跳过后不再自动提示，你仍可从使用帮助重新查看。"
      primary-text="仅本次跳过"
      secondary-text="永久跳过"
      @primary="homeTour.skipOnce"
      @secondary="homeTour.skipPermanently"
      @close="homeTour.cancelSkip"
    />
    <!-- #endif -->

    <AvatarPreviewDialog :visible="avatarPreviewVisible" :avatar="previewAvatar" :can-share="canSharePreviewAvatar" @share="sharePreviewAvatar" @close="avatarPreviewVisible = false" @presence="avatarPreviewRendered = $event" />

    <!-- #ifdef MP-WEIXIN -->
    <canvas id="home-share-card-canvas" type="2d" class="home-share-card-canvas" />
    <!-- #endif -->
  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
@import "@/styles/list-surfaces.css";

.home-page {
  min-height: 100vh;
  /* 左右留白放进滚动内容里：页面根节点带内边距会把 scroll-view 连同滚动条一起往里推。 */
  padding: 0;
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.home-content {
  position: relative;
  padding-right: 28rpx;
  padding-left: 28rpx;
  /* 滚动收进 AppPullScrollView 后，底栏留白由滚动内容自己承担。 */
  padding-bottom: var(--ui-tabbar-clearance);
}

.home-refresh-mask {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 8;
  display: flex;
  justify-content: flex-end;
  width: 100%;
  pointer-events: none;
}

.home-refresh-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 132rpx;
  height: 48rpx;
  padding: 0 18rpx;
  border-radius: var(--ui-radius-round);
  background: var(--ui-color-text);
  color: var(--ui-color-text-inverse);
  font-size: 22rpx;
  font-weight: 500;
}

.home-header-title {
  color: var(--ui-color-text);
  font-size: 34rpx;
  font-weight: 600;
}

/* 标题行只展示球队身份。 */
.home-title-row {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.home-title-team {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.home-empty {
  margin-top: 24rpx;
  padding: 28rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  color: var(--ui-color-text-muted);
  font-size: 26rpx;
  line-height: 1.6;
}

.home-empty-compact {
  margin-bottom: 12rpx;
  padding: 22rpx 24rpx;
  font-size: 24rpx;
}

.home-empty-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 16rpx;
  padding: 10rpx 18rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
  font-size: 24rpx;
  font-weight: 500;
}

/* #ifdef H5 */
.home-page {
  width: 100%;
  max-width: 750rpx;
  margin: 0 auto;
}

.home-page :deep(.app-tab-header-shell) {
  left: 50%;
  right: auto;
  width: 100%;
  max-width: 750rpx;
  transform: translateX(-50%);
}
/* #endif */
/* #ifdef MP-WEIXIN */
.home-page {
  background: #f6f7fb;
}

.home-mp-canvas {
  position: relative;
  min-height: 100vh;
  padding-right: 32rpx;
  padding-left: 32rpx;
  padding-bottom: calc(var(--ui-tabbar-clearance) + 32rpx);
  background: linear-gradient(180deg, #9ae8b8 0%, #c6f2d6 196rpx, #ecf9f1 408rpx, #f6f7fb 620rpx, #f6f7fb 100%);
  box-sizing: border-box;
}

.home-mp-body {
  position: relative;
}

.game-entry {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 18rpx;
  padding: 16rpx 26rpx;
  border-radius: 26rpx;
  border: 2rpx solid rgba(15, 23, 42, 0.04);
  background: rgba(255, 255, 255, 0.90);
  box-shadow: 0 4rpx 16rpx rgba(24, 55, 100, 0.038);
  transition: opacity 100ms ease, background-color 120ms ease;
}
.game-entry__icon {
  width: 42rpx;
  height: 42rpx;
  border-radius: 14rpx;
  flex-shrink: 0;
  background-color: #eef2ff;
  background-image: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%234f46e5%22 stroke-width=%222.1%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Crect x=%222.5%22 y=%226.5%22 width=%2219%22 height=%2211%22 rx=%225.5%22/%3E%3Cpath d=%22M7.5 10v4M5.5 12h4%22/%3E%3Ccircle cx=%2215.5%22 cy=%2211%22 r=%221.2%22 fill=%22%234f46e5%22 stroke=%22none%22/%3E%3Ccircle cx=%2217.8%22 cy=%2213%22 r=%221.2%22 fill=%22%234f46e5%22 stroke=%22none%22/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: center;
  background-size: 26rpx 26rpx;
}
.game-entry__name {
  color: #1e293b;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.2;
}
.game-entry__hint {
  flex: 1;
  color: #64748b;
  font-size: 22rpx;
  font-weight: 400;
}
.game-entry__action {
  color: #137a3a;
  font-size: 23rpx;
  font-weight: 600;
}
.game-entry--pressed {
  background: var(--ui-color-accent-soft);
}

.home-content { padding-right: var(--ui-home-inset); padding-left: var(--ui-home-inset); }
.home-empty { border: var(--ui-panel-border); border-radius: var(--ui-card-radius); background: var(--ui-card-bg); box-shadow: var(--ui-card-shadow); }
.home-share-card-canvas {
  position: fixed;
  top: -9999px;
  left: -9999px;
  width: 1000px;
  height: 800px;
  pointer-events: none;
}
/* #endif */
</style>
