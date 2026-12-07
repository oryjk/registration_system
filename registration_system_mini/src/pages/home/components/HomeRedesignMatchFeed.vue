<script setup lang="ts">
import MatchFeedCard, { type MatchFeedBadge } from "@/components/MatchFeedCard.vue";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import type { HomeRedesignMatchItem, HomeRedesignTabKey } from "../homeRedesignState";

const props = defineProps<{
  activeTab: HomeRedesignTabKey;
  items: HomeRedesignMatchItem[];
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

function emptyCopy(): string {
  if (props.isGuestMode && props.activeTab !== "upcoming") {
    return "登录后查看进行中与历史战报";
  }
  if (props.activeTab === "upcoming") {
    return props.selectedDateKey === "all" ? "暂无约球活动" : "该日期暂无约球活动";
  }
  if (props.activeTab === "ongoing") return "当前暂无进行中的比赛";
  return "暂无历史战报";
}
</script>

<template>
  <view class="feed-section">
    <!-- 分类 Tab：全宽均匀分布 + 鲜活绿茵下划线 -->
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
        <image
          v-if="activeTab === tab.key"
          class="home-tab__wave"
          :src="GREEN_TAB_WAVE_DATA_URI"
          mode="aspectFit"
          aria-hidden="true"
        />
      </view>
    </view>

    <!-- 赛事卡片列表（复用共享 MatchFeedCard） -->
    <view v-if="items.length" class="match-list">
      <MatchFeedCard
        v-for="item in items"
        :key="item.id"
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
        @tap="emit('more', activeTab)"
      >
        <text class="feed-more-link__text">
          {{ activeTab === "upcoming" ? "进入约球大厅查看更多 ›" : activeTab === "ongoing" ? "查看全部进行中比赛 ›" : "查看全部历史战报 ›" }}
        </text>
      </view>
    </view>

    <!-- 空态 -->
    <view v-else class="feed-empty">
      <text class="feed-empty__text">{{ emptyCopy() }}</text>
      <view
        v-if="activeTab === 'upcoming' && selectedDateKey !== 'all' && !isGuestMode"
        class="feed-empty__action"
        hover-class="feed-more-link--pressed"
        @tap="emit('resetDate')"
      >
        <text class="feed-empty__action-text">查看近期全部比赛 ›</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.feed-section {
  display: flex;
  flex-direction: column;
}

.home-tabs {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 26rpx 10rpx 12rpx;
}

.home-tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 6rpx 28rpx;
}

.home-tab__label {
  color: #5b6478;
  font-size: 30rpx;
  font-weight: 500;
  line-height: 1.25;
}

.home-tab--active .home-tab__label {
  color: #111827;
  font-size: 34rpx;
  font-weight: 700;
}

.home-tab__wave {
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 116rpx;
  height: 26rpx;
  pointer-events: none;
}

.home-tab__wave-fallback {
  position: absolute;
  left: 50%;
  bottom: 6rpx;
  transform: translateX(-50%);
  width: 68rpx;
  height: 8rpx;
  border-radius: 999rpx;
  background: #16b954;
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
