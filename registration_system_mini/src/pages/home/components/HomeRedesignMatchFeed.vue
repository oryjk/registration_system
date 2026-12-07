<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import MatchFeedCard, { type MatchFeedBadge } from "@/components/MatchFeedCard.vue";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import type { HomeRedesignMatchItem, HomeRedesignTabKey } from "../homeRedesignState";

const props = defineProps<{
  activeTab: HomeRedesignTabKey;
  tabItems: Record<HomeRedesignTabKey, HomeRedesignMatchItem[]>;
  selectedDateKey: string;
  isGuestMode: boolean;
  navigatingMatchId?: string;
}>();

const emit = defineEmits<{
  (event: "selectTab", tab: HomeRedesignTabKey): void;
  (event: "matchTap", match: HomeMatchCardViewModel): void;
  (event: "resetDate"): void;
  (event: "more", tab: HomeRedesignTabKey): void;
}>();

const TABS: ReadonlyArray<{ key: HomeRedesignTabKey; label: string }> = [
  { key: "upcoming", label: "热门约球" },
  { key: "ongoing", label: "进行中" },
  { key: "ended", label: "历史战报" },
];

/** 绿茵主色手绘折线波浪下划线（内联 SVG Data URI，高清无锯齿、零网络请求）。 */
const GREEN_TAB_WAVE_DATA_URI =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="116" height="26" viewBox="0 0 116 26" fill="none">' +
      '<path d="M4.2 20.2 C16.5 11.6, 30.5 6.4, 39.2 6.5 C42.5 6.6, 43.2 14.6, 46.5 14.6 C52.5 14.6, 64.5 6.7, 75.2 6.5 C78.6 6.4, 76.6 10.8, 70.8 14.8 C65.2 18.6, 67.2 19.8, 71.8 18.0 C84.5 13.2, 98.5 9.2, 113.5 7.1" ' +
      'stroke="#16b954" stroke-width="8.2" stroke-linecap="butt" stroke-linejoin="round"/></svg>',
  );

const MIN_SWIPER_HEIGHT_PX = 210;
const instance = getCurrentInstance();
const swiperHeightPx = ref<number>(MIN_SWIPER_HEIGHT_PX);
let measureTimer: ReturnType<typeof setTimeout> | null = null;
let measureVersion = 0;

const activeIndex = computed(() => {
  const idx = TABS.findIndex((tab) => tab.key === props.activeTab);
  return idx >= 0 ? idx : 0;
});

const waveTrackStyle = computed(() => ({
  transform: `translateX(${activeIndex.value * 100}%)`,
}));

const swiperStyle = computed(() => ({
  height: `${Math.max(swiperHeightPx.value, MIN_SWIPER_HEIGHT_PX)}px`,
}));

const contentSignature = computed(() =>
  [
    props.activeTab,
    props.selectedDateKey,
    props.isGuestMode ? "1" : "0",
    ...TABS.map((t) => `${t.key}:${(props.tabItems[t.key] ?? []).map((item) => item.id).join(",")}`),
  ].join("|"),
);

function paneId(tab: HomeRedesignTabKey): string {
  return `home-feed-pane-${tab}`;
}

function itemsForTab(tab: HomeRedesignTabKey): HomeRedesignMatchItem[] {
  return props.tabItems[tab] ?? [];
}

function runHeightMeasurement(targetTab: HomeRedesignTabKey, version: number) {
  const proxy = instance?.proxy;
  if (!proxy || typeof uni.createSelectorQuery !== "function") return;
  const query = uni.createSelectorQuery().in(proxy);
  query
    .select(`#${paneId(targetTab)}`)
    .boundingClientRect((rect) => {
      if (version !== measureVersion) return;
      const box = Array.isArray(rect) ? rect[0] : rect;
      if (box && typeof box.height === "number" && box.height > 0) {
        swiperHeightPx.value = Math.max(Math.ceil(box.height), MIN_SWIPER_HEIGHT_PX);
      }
    })
    .exec();
}

function scheduleMeasureActivePane() {
  const targetTab = props.activeTab;
  const version = ++measureVersion;
  if (measureTimer) {
    clearTimeout(measureTimer);
    measureTimer = null;
  }
  void nextTick(() => {
    runHeightMeasurement(targetTab, version);
    // 二次兜底测量：等待图片/字体撑开首帧后再校准一次高度，防止底部裁切。
    measureTimer = setTimeout(() => {
      measureTimer = null;
      runHeightMeasurement(targetTab, version);
    }, 80);
  });
}

function handleSwiperChange(event: { detail?: { current?: number } }) {
  const nextIndex = event?.detail?.current;
  if (typeof nextIndex !== "number") return;
  const nextTab = TABS[nextIndex];
  if (nextTab && nextTab.key !== props.activeTab) {
    emit("selectTab", nextTab.key);
  }
}

watch(contentSignature, () => {
  scheduleMeasureActivePane();
});

onMounted(() => {
  scheduleMeasureActivePane();
});

onBeforeUnmount(() => {
  measureVersion++;
  if (measureTimer) {
    clearTimeout(measureTimer);
    measureTimer = null;
  }
});

function buildBadges(item: HomeRedesignMatchItem): MatchFeedBadge[] {
  const badges: MatchFeedBadge[] = [
    { label: item.kindLabel, tone: item.kindTone === "green" ? "green" : "primary" },
  ];
  if (item.formatLabel) badges.push({ label: item.formatLabel, tone: "muted" });
  if (item.feeLabel) badges.push({ label: item.feeLabel, tone: "muted" });
  if (item.scoreLabel) badges.push({ label: `比分 ${item.scoreLabel}`, tone: "score" });
  return badges;
}

function handleCardTap(item: HomeRedesignMatchItem) {
  if (!item.canOpenDetail || props.navigatingMatchId === item.id) return;
  emit("matchTap", item.sourceCard);
}

function emptyCopy(tab: HomeRedesignTabKey): string {
  if (props.isGuestMode && tab !== "upcoming") {
    return "登录后查看进行中与历史战报";
  }
  if (tab === "upcoming") {
    return props.selectedDateKey === "all" ? "暂无约球活动" : "该日期暂无约球活动";
  }
  if (tab === "ongoing") return "当前暂无进行中的比赛";
  return "暂无历史战报";
}

function moreCopy(tab: HomeRedesignTabKey): string {
  if (tab === "upcoming") return "进入约球大厅查看更多 ›";
  if (tab === "ongoing") return "查看全部进行中比赛 ›";
  return "查看全部历史战报 ›";
}
</script>

<template>
  <view class="feed-section">
    <!-- 分类 Tab：3 等分均布 + 文字平滑缩放 + 共享绿茵波浪滑飞 -->
    <view class="home-tabs" role="tablist">
      <view
        v-for="tab in TABS"
        :key="tab.key"
        class="home-tab"
        :class="{ 'home-tab--active': activeTab === tab.key }"
        role="tab"
        :aria-selected="activeTab === tab.key"
        @tap="emit('selectTab', tab.key)"
      >
        <text class="home-tab__label">{{ tab.label }}</text>
      </view>
      <view class="home-tabs__wave-track" :style="waveTrackStyle" aria-hidden="true">
        <image class="home-tab__wave" :src="GREEN_TAB_WAVE_DATA_URI" mode="aspectFit" />
      </view>
    </view>

    <!-- 支持左右滑动切换三种 Tab 状态，切换时列表左右平滑飞出/滑入 -->
    <swiper
      class="feed-swiper"
      :current="activeIndex"
      :duration="260"
      :style="swiperStyle"
      @change="handleSwiperChange"
    >
      <swiper-item v-for="tab in TABS" :key="tab.key" class="feed-swiper__item">
        <view :id="paneId(tab.key)" class="feed-pane">
          <view v-if="itemsForTab(tab.key).length" class="match-list">
            <MatchFeedCard
              v-for="item in itemsForTab(tab.key)"
              :key="`${tab.key}-${item.id}`"
              :id="item.id"
              :title="item.title"
              :venue="item.venue"
              :month-day="item.monthDay"
              :time-label="item.timeLabel"
              :cover-url="item.coverUrl"
              :fallback-cover-url="item.fallbackCoverUrl"
              :badges="buildBadges(item)"
              :avatars="item.avatars"
              :progress-text="item.progressText"
              :progress-pct="item.progressPct"
              :show-progress-bar="item.showProgressBar"
              :is-ready="item.isReady"
              :cta-label="item.ctaLabel"
              :cta-variant="item.ctaVariant"
              :navigating="navigatingMatchId === item.id"
              @tap-card="handleCardTap(item)"
            />

            <view
              class="feed-more-link"
              hover-class="feed-more-link--pressed"
              :hover-stay-time="100"
              @tap="emit('more', tab.key)"
            >
              <text class="feed-more-link__text">{{ moreCopy(tab.key) }}</text>
            </view>
          </view>

          <!-- 空态 -->
          <view v-else class="feed-empty">
            <text class="feed-empty__text">{{ emptyCopy(tab.key) }}</text>
            <view
              v-if="tab.key === 'upcoming' && selectedDateKey !== 'all' && !isGuestMode"
              class="feed-empty__action"
              hover-class="feed-more-link--pressed"
              @tap="emit('resetDate')"
            >
              <text class="feed-empty__action-text">查看近期全部比赛 ›</text>
            </view>
          </view>
        </view>
      </swiper-item>
    </swiper>
  </view>
</template>

<style scoped>
.feed-section {
  display: flex;
  flex-direction: column;
}

.home-tabs {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: flex-end;
  padding: 26rpx 0 28rpx;
}

.home-tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rpx 6rpx;
}

.home-tab__label {
  display: inline-block;
  color: #5b6478;
  font-size: 30rpx;
  font-weight: 500;
  line-height: 1.25;
  transform: scale(1);
  transform-origin: center bottom;
  transition:
    transform 240ms cubic-bezier(0.34, 1.45, 0.64, 1),
    color 220ms ease;
}

.home-tab--active .home-tab__label {
  color: #111827;
  font-weight: 700;
  transform: scale(1.15);
}

.home-tabs__wave-track {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 33.3333%;
  height: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: transform 260ms cubic-bezier(0.34, 1.28, 0.64, 1);
  will-change: transform;
}

.home-tab__wave {
  width: 116rpx;
  height: 26rpx;
  pointer-events: none;
}

.feed-swiper {
  width: calc(100% + 20rpx);
  margin: 0 -10rpx;
  transition: height 220ms cubic-bezier(0.33, 0, 0.2, 1);
}

.feed-swiper__item {
  width: 100%;
  box-sizing: border-box;
}

.feed-pane {
  width: 100%;
  padding: 0 10rpx;
  box-sizing: border-box;
}

.match-list {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
  padding: 12rpx 0 24rpx;
}

.feed-more-link {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16rpx 0 8rpx;
}

.feed-more-link--pressed {
  opacity: 0.7;
}

.feed-more-link__text {
  color: #137a3a;
  font-size: 25rpx;
  font-weight: 600;
}

.feed-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  padding: 84rpx 40rpx;
}

.feed-empty__text {
  color: #94a0b8;
  font-size: 28rpx;
  font-weight: 500;
}

.feed-empty__action {
  padding: 12rpx 28rpx;
  border-radius: 999rpx;
  background: #e8f8ee;
}

.feed-empty__action-text {
  color: #137a3a;
  font-size: 25rpx;
  font-weight: 600;
}
</style>
