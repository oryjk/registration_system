<script setup lang="ts">
import { usePageRefresh } from "@/composables/usePageRefresh";
import { useAccentTheme } from "@/stores/theme";
import { computed, ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import AppTabHeader from "@/components/AppTabHeader.vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
// #ifdef MP-WEIXIN
import RunningLoader from "@/components/ui/RunningLoader.vue";
// #endif
import HomeMatchList from "@/pages/home/components/HomeMatchList.vue";
import { useTeamContext } from "@/stores/teamContext";
import type { AppMatchSummary } from "@/types/match";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import { getCustomNavMetrics } from "@/utils/customNav";
import { loadAllMyMatches } from "../myMatchesData";
import { buildUserMatchCards, type UserMatchScope } from "./userMatchesState";

const { themePageStyle } = useAccentTheme();

const metaPageStyle = computed(() => {
  // #ifdef MP-WEIXIN
  return `${themePageStyle.value};overflow:hidden`;
  // #endif
  // #ifndef MP-WEIXIN
  return themePageStyle.value;
  // #endif
});

const { ensureSessionReady } = useTeamContext();
const navMetrics = getCustomNavMetrics();

const isLoading = ref(false);
const errorMessage = ref("");
const matchScope = ref<UserMatchScope>("future");
const rawMatches = ref<AppMatchSummary[]>([]);
const hasLoadedOnce = ref(false);
const navigatingMatchId = ref("");

const futureMatches = computed<HomeMatchCardViewModel[]>(() =>
  buildUserMatchCards({ matches: rawMatches.value, scope: "future" }),
);
const pastMatches = computed<HomeMatchCardViewModel[]>(() =>
  buildUserMatchCards({ matches: rawMatches.value, scope: "past" }),
);
const matches = computed<HomeMatchCardViewModel[]>(() =>
  matchScope.value === "past" ? pastMatches.value : futureMatches.value,
);

const contentStyle = computed(() => ({
  paddingTop: `${navMetrics.pageTopPadding + 8}px`,
}));

const scopeOptions = [
  { label: "未结束", value: "future" },
  { label: "已结束", value: "past" },
];

const heroCopy = computed(() =>
  matchScope.value === "future"
    ? "展示进行中及待开始的比赛，按时间顺序排列。"
    : "展示已经结束的比赛，方便回看历史记录。",
);
const emptyText = computed(() =>
  matchScope.value === "future" ? "暂时没有未结束的相关比赛。" : "暂时没有已结束的相关比赛。",
);

function handleScopeChange(value: string) {
  matchScope.value = value === "past" ? "past" : "future";
  if (!hasLoadedOnce.value) {
    void loadPageData();
  }
}

// #ifdef MP-WEIXIN
const scopeIndex = computed(() => (matchScope.value === "past" ? 1 : 0));

function handleScopeSwiperChange(event: { detail?: { current?: number } }) {
  const nextIndex = event?.detail?.current;
  if (typeof nextIndex !== "number") return;
  const nextScope: UserMatchScope = nextIndex === 1 ? "past" : "future";
  if (nextScope !== matchScope.value) {
    handleScopeChange(nextScope);
  }
}
// #endif

function handleMatchTap(match: HomeMatchCardViewModel) {
  if (navigatingMatchId.value) return;

  navigatingMatchId.value = match.id;
  uni.navigateTo({
    url: match.detailUrl,
    complete: () => {
      setTimeout(() => {
        navigatingMatchId.value = "";
      }, 300);
    },
  });
}

async function loadPageData() {
  isLoading.value = true;
  errorMessage.value = "";

  try {
    await ensureSessionReady();
    rawMatches.value = await loadAllMyMatches();
    hasLoadedOnce.value = true;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "我的比赛加载失败";
  } finally {
    isLoading.value = false;
  }
}

onShow(() => {
  void loadPageData();
});
usePageRefresh(loadPageData);
</script>

<template>
  <page-meta :page-style="metaPageStyle" />
  <view class="app-theme-scope ui-card-page my-matches-page" :style="themePageStyle">
    <AppTabHeader title="我的比赛" showBack />
    <view class="my-matches-content" :style="contentStyle">
      <view class="my-matches-pinned">
        <text class="match-list-note">{{ heroCopy }}</text>

        <SegmentedControl
          :model-value="matchScope"
          :options="scopeOptions"
          class="scope-segment"
          @update:model-value="handleScopeChange"
        />
      </view>

      <!-- #ifdef MP-WEIXIN -->
      <view v-if="isLoading && !hasLoadedOnce" class="my-matches-status">
        <RunningLoader text="正在热身" />
      </view>
      <view v-else-if="errorMessage" class="my-matches-status">
        <view class="empty-card ui-card-panel" @tap="loadPageData">
          <text class="empty-text">{{ errorMessage }}，点击重试</text>
        </view>
      </view>
      <view v-else class="my-matches-body">
        <swiper
          class="my-matches-swiper"
          :current="scopeIndex"
          :duration="260"
          @change="handleScopeSwiperChange"
        >
          <swiper-item class="my-matches-swiper__item">
            <scroll-view class="my-matches-scroll" scroll-y enhanced :show-scrollbar="false">
              <view id="my-matches-pane-future" class="my-matches-pane">
                <HomeMatchList
                  v-if="futureMatches.length"
                  :matches="futureMatches"
                  :grouped="true"
                  :hide-stage-label="true"
                  :navigating-match-id="navigatingMatchId"
                  @match-tap="handleMatchTap"
                />
                <view v-else class="empty-card ui-card-panel">
                  <text class="empty-text">暂时没有未结束的相关比赛。</text>
                </view>
              </view>
            </scroll-view>
          </swiper-item>
          <swiper-item class="my-matches-swiper__item">
            <scroll-view class="my-matches-scroll" scroll-y enhanced :show-scrollbar="false">
              <view id="my-matches-pane-past" class="my-matches-pane">
                <HomeMatchList
                  v-if="pastMatches.length"
                  :matches="pastMatches"
                  :grouped="true"
                  :hide-stage-label="true"
                  :navigating-match-id="navigatingMatchId"
                  @match-tap="handleMatchTap"
                />
                <view v-else class="empty-card ui-card-panel">
                  <text class="empty-text">暂时没有已结束的相关比赛。</text>
                </view>
              </view>
            </scroll-view>
          </swiper-item>
        </swiper>
      </view>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <view v-if="isLoading" class="empty-card ui-card-panel">
        <text class="empty-text">正在加载我的比赛...</text>
      </view>
      <view v-else-if="errorMessage" class="empty-card ui-card-panel" @tap="loadPageData">
        <text class="empty-text">{{ errorMessage }}，点击重试</text>
      </view>
      <view v-else-if="!matches.length" class="empty-card ui-card-panel">
        <text class="empty-text">{{ emptyText }}</text>
      </view>
      <HomeMatchList
        v-else
        :matches="matches"
        :hide-stage-label="matchScope === 'past'"
        :navigating-match-id="navigatingMatchId"
        @match-tap="handleMatchTap"
      />
      <!-- #endif -->
    </view>
  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
@import "@/styles/list-surfaces.css";
.my-matches-page {
  min-height: 100vh;
  padding: 0 28rpx 96rpx;
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.empty-card {
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-card);
  background: var(--ui-color-surface);
  box-shadow: var(--ui-shadow-raised);
}

.scope-segment {
  margin-top: 18rpx;
}

.empty-card {
  margin-top: 18rpx;
  padding: 44rpx 28rpx;
  text-align: center;
}

.empty-text {
  color: var(--ui-color-text-muted);
  font-size: 28rpx;
  line-height: 1.5;
  font-weight: 500;
}

/* #ifdef H5 */
.my-matches-page {
  width: 100%;
  max-width: 750rpx;
  margin: 0 auto;
}

.my-matches-page :deep(.app-tab-header-shell) {
  left: 50%;
  right: auto;
  width: 100%;
  max-width: 750rpx;
  transform: translateX(-50%);
}
/* #endif */
.match-list-note { display: block; color: var(--ui-color-text-muted); font-size: 23rpx; line-height: 1.5; margin: 4rpx 4rpx 16rpx; }

/* #ifdef MP-WEIXIN */
.my-matches-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
  box-sizing: border-box;
}
.my-matches-content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}
.my-matches-pinned {
  flex-shrink: 0;
  padding: 0 var(--ui-page-padding-inline) 8rpx;
  box-sizing: border-box;
}
.my-matches-status {
  padding: 0 var(--ui-page-padding-inline);
  box-sizing: border-box;
}
.my-matches-body {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
}
.my-matches-swiper {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.my-matches-swiper__item,
.my-matches-scroll {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
.my-matches-pane {
  width: 100%;
  padding: 0 var(--ui-page-padding-inline) calc(var(--ui-page-padding-bottom) + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
}
.empty-card { margin-top: var(--ui-card-gap); padding: var(--ui-space-10) var(--ui-card-padding); border: var(--ui-panel-border); border-radius: var(--ui-card-radius); background: var(--ui-card-bg); box-shadow: var(--ui-card-shadow); }
.empty-text { font-size: var(--ui-text-body); font-weight: var(--ui-font-weight-body); line-height: var(--ui-line-height-body); }
.match-list-note { margin: var(--ui-space-1) 0 var(--ui-space-4); font-size: var(--ui-text-body); line-height: var(--ui-line-height-body); }
.match-list-note,.empty-text { color: var(--ui-color-text-secondary); }
/* #endif */
</style>
