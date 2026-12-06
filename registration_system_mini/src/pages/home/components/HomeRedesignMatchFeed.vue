<script setup lang="ts">
import { ref, watch } from "vue";
import { useMinioImages } from "@/composables/useMinioImages";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import {
  HOME_REDESIGN_ASSETS,
  type HomeRedesignMatchItem,
  type HomeRedesignTabKey,
} from "../homeRedesignState";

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

const { minioImageSrc } = useMinioImages();
const failedCovers = ref<Record<string, boolean>>({});
const failedAvatars = ref<Record<string, boolean>>({});

watch(
  () => props.items.map((item) => item.id).join(","),
  () => {
    failedCovers.value = {};
    failedAvatars.value = {};
  },
);

function coverSrc(item: HomeRedesignMatchItem): string {
  if (item.coverUrl && !failedCovers.value[item.id]) {
    const resolved = minioImageSrc(item.coverUrl);
    if (resolved) return resolved;
  }
  return item.fallbackCoverUrl;
}

function handleCoverError(item: HomeRedesignMatchItem) {
  if (item.coverUrl && minioImageSrc(item.coverUrl) && !failedCovers.value[item.id]) {
    failedCovers.value = { ...failedCovers.value, [item.id]: true };
  }
}

function avatarSrc(matchId: string, userId: number, url: string): string {
  const key = `${matchId}-${userId}`;
  if (!url || failedAvatars.value[key]) return "";
  return minioImageSrc(url);
}

function handleAvatarError(matchId: string, userId: number, url: string) {
  const key = `${matchId}-${userId}`;
  if (url && minioImageSrc(url)) {
    failedAvatars.value = { ...failedAvatars.value, [key]: true };
  }
}

function handleCardTap(item: HomeRedesignMatchItem) {
  if (!item.canOpenDetail || props.navigatingMatchId === item.id) return;
  emit("matchTap", item.sourceCard);
}

function emptyCopy(): string {
  if (props.activeTab === "ongoing") return "暂无进行中的比赛";
  if (props.activeTab === "ended") return "暂无历史战报";
  return "暂无约球活动";
}
</script>

<template>
  <view class="feed-section">
    <!-- 全宽均匀分布的 3 分类 Tab + 蓝紫手绘波浪下划线 -->
    <view class="home-tabs">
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
          :src="HOME_REDESIGN_ASSETS.tabWave"
          mode="aspectFit"
          aria-hidden="true"
        />
      </view>
    </view>

    <!-- 赛事卡片列表 -->
    <view v-if="items.length" class="match-list">
      <view
        v-for="item in items"
        :key="item.id"
        class="match-row-card"
        :class="{ 'match-row-card--tapping': navigatingMatchId === item.id }"
        hover-class="match-row-card--pressed"
        :hover-stay-time="100"
        @tap="handleCardTap(item)"
      >
        <view class="match-row-top">
          <view class="match-thumb">
            <image
              class="match-thumb__img"
              :src="coverSrc(item)"
              webp
              mode="aspectFill"
              lazy-load
              @error="handleCoverError(item)"
            />
            <view class="match-thumb__scrim" aria-hidden="true" />
            <text class="match-thumb__date">{{ item.monthDay }}</text>
            <text class="match-thumb__time">{{ item.timeLabel }}</text>
          </view>

          <view class="match-row-info">
            <text class="match-row-title">{{ item.title }}</text>
            <view class="match-row-venue">
              <image class="match-row-venue__pin" src="/static/icons/lucide/map-pin.png" mode="aspectFit" aria-hidden="true" />
              <text class="match-row-venue__text">{{ item.venue }}</text>
            </view>
            <view class="match-row-tags">
              <text
                class="match-badge"
                :class="item.kindTone === 'green' ? 'match-badge--green' : 'match-badge--primary'"
              >
                {{ item.kindLabel }}
              </text>
              <text v-if="item.formatLabel" class="match-badge match-badge--muted">{{ item.formatLabel }}</text>
              <text v-if="item.feeLabel" class="match-badge match-badge--muted">{{ item.feeLabel }}</text>
              <text v-if="item.scoreLabel" class="match-badge match-badge--score">比分 {{ item.scoreLabel }}</text>
            </view>
          </view>
        </view>

        <view class="match-row-foot">
          <view class="match-row-prog-left">
            <view v-if="item.avatars.length" class="mini-stack">
              <view
                v-for="(av, idx) in item.avatars"
                :key="`${item.id}-${av.id}-${idx}`"
                class="mini-av"
                :style="{ background: av.bgColor }"
              >
                <image
                  v-if="avatarSrc(item.id, av.id, av.avatarUrl)"
                  class="mini-av__img"
                  :src="avatarSrc(item.id, av.id, av.avatarUrl)"
                  mode="aspectFill"
                  @error="handleAvatarError(item.id, av.id, av.avatarUrl)"
                />
                <text v-else class="mini-av__text">{{ av.initial }}</text>
              </view>
            </view>
            <view class="match-row-prog-bar-wrap">
              <text class="match-row-prog-text">{{ item.progressText }}</text>
              <view v-if="item.showProgressBar" class="match-row-prog-track">
                <view
                  class="match-row-prog-fill"
                  :class="{ 'match-row-prog-fill--warn': !item.isReady }"
                  :style="{ width: `${item.progressPct}%` }"
                />
              </view>
            </view>
          </view>

          <view
            class="match-row-cta"
            :class="`match-row-cta--${item.ctaVariant}`"
          >
            <text class="match-row-cta__text">{{ item.ctaLabel }}</text>
          </view>
        </view>
      </view>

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
      <view
        v-else-if="activeTab === 'upcoming'"
        class="feed-empty__action"
        hover-class="feed-more-link--pressed"
        @tap="emit('more', 'upcoming')"
      >
        <text class="feed-empty__action-text">去约球大厅逛逛 ›</text>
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
  padding: 0 6rpx 26rpx;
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
  width: 124rpx;
  height: 22rpx;
  pointer-events: none;
}

.match-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  padding: 12rpx 0 24rpx;
}

.match-row-card {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 26rpx 28rpx;
  border-radius: 36rpx;
  background: #ffffff;
  box-shadow: 0 8rpx 36rpx rgba(31, 41, 88, 0.055);
  box-sizing: border-box;
  transition: opacity 100ms ease, background-color 100ms ease;
}

.match-row-card--pressed,
.match-row-card--tapping {
  opacity: 0.92;
  background: #fafbff;
}

.match-row-top {
  display: flex;
  align-items: stretch;
  gap: 24rpx;
}

.match-thumb {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
  width: 144rpx;
  min-height: 144rpx;
  padding-bottom: 12rpx;
  border-radius: 28rpx;
  overflow: hidden;
  background: #1e293b;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.14);
  box-sizing: border-box;
}

.match-thumb__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
}

.match-thumb__scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.08) 0%, rgba(15, 23, 42, 0.25) 45%, rgba(15, 23, 42, 0.82) 100%);
  pointer-events: none;
}

.match-thumb__date,
.match-thumb__time {
  position: relative;
  z-index: 2;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}

.match-thumb__date {
  font-size: 20rpx;
  opacity: 0.92;
  line-height: 1.15;
}

.match-thumb__time {
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.12;
  text-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.42);
}

.match-row-info {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  flex: 1;
  min-width: 0;
  gap: 8rpx;
}

.match-row-title {
  color: #111827;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

/* 完整球场名称，不截断、允许自然换行。 */
.match-row-venue {
  display: flex;
  align-items: flex-start;
  gap: 6rpx;
}

.match-row-venue__pin {
  width: 24rpx;
  height: 24rpx;
  margin-top: 4rpx;
  flex-shrink: 0;
  opacity: 0.72;
}

.match-row-venue__text {
  flex: 1;
  min-width: 0;
  color: #475569;
  font-size: 24rpx;
  line-height: 1.38;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.match-row-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}

.match-badge {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 12rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.3;
}

.match-badge--primary {
  background: #eef0ff;
  color: #3b4be0;
}

.match-badge--green {
  background: #e8f8ee;
  color: #137a3a;
}

.match-badge--muted {
  background: #f1f5f9;
  color: #475569;
}

.match-badge--score {
  background: #fff6e0;
  color: #9a5b08;
  font-variant-numeric: tabular-nums;
}

.match-row-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid #eef1f6;
}

.match-row-prog-left {
  display: flex;
  align-items: center;
  gap: 14rpx;
  flex: 1;
  min-width: 0;
}

.mini-stack {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.mini-av {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44rpx;
  height: 44rpx;
  margin-left: -12rpx;
  overflow: hidden;
  border: 3rpx solid #ffffff;
  border-radius: 999rpx;
  box-sizing: border-box;
}

.mini-av:first-child {
  margin-left: 0;
}

.mini-av__img {
  width: 100%;
  height: 100%;
}

.mini-av__text {
  color: #ffffff;
  font-size: 18rpx;
  font-weight: 700;
  line-height: 1;
}

.match-row-prog-bar-wrap {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  flex: 1;
  min-width: 120rpx;
  max-width: 280rpx;
}

.match-row-prog-text {
  color: #475569;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.match-row-prog-track {
  height: 10rpx;
  border-radius: 999rpx;
  background: #edf1f7;
  overflow: hidden;
}

.match-row-prog-fill {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #16b954 0%, #22c55e 100%);
}

.match-row-prog-fill--warn {
  background: linear-gradient(90deg, #f59e0b 0%, #facc15 100%);
}

.match-row-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  height: 60rpx;
  padding: 0 28rpx;
  border-radius: 999rpx;
}

.match-row-cta--primary {
  background: linear-gradient(135deg, #6574ff 0%, #505ef2 100%);
  color: #ffffff;
  box-shadow: 0 8rpx 20rpx rgba(88, 102, 246, 0.26);
}

.match-row-cta--joined {
  background: #e8f8ee;
  color: #137a3a;
}

.match-row-cta--muted {
  background: #f1f5f9;
  color: #475569;
}

.match-row-cta__text {
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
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
  color: #5260f0;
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
  background: #eef0ff;
}

.feed-empty__action-text {
  color: #3b4be0;
  font-size: 25rpx;
  font-weight: 600;
}
</style>
