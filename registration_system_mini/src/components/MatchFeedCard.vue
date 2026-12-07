<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useMinioImages } from "@/composables/useMinioImages";
import { HOME_MATCH_THUMBNAIL_POOL } from "@/config/homeVisualAssets";

export interface MatchFeedBadge {
  label: string;
  tone: "green" | "primary" | "warning" | "muted" | "score";
}

export interface MatchFeedAvatar {
  id: string | number;
  initial: string;
  avatarUrl?: string;
  bgColor: string;
}

const props = defineProps<{
  id: string;
  title: string;
  venue: string;
  monthDay: string;
  timeLabel: string;
  coverUrl?: string;
  fallbackCoverUrl?: string;
  badges: MatchFeedBadge[];
  avatars: MatchFeedAvatar[];
  progressText: string;
  progressPct?: number;
  showProgressBar?: boolean;
  isReady?: boolean;
  ctaLabel: string;
  ctaVariant?: "primary" | "joined" | "muted";
  navigating?: boolean;
}>();

const emit = defineEmits<{
  (event: "tapCard"): void;
}>();

const { minioImageSrc } = useMinioImages();
const primaryCoverFailed = ref(false);
const fallbackCoverFailed = ref(false);
const failedAvatarKeys = ref<Record<string, boolean>>({});

watch(
  () => [props.id, props.coverUrl, props.fallbackCoverUrl],
  () => {
    primaryCoverFailed.value = false;
    fallbackCoverFailed.value = false;
    failedAvatarKeys.value = {};
  },
);

const resolvedFallbackUrl = computed(() => {
  if (props.fallbackCoverUrl) return props.fallbackCoverUrl;
  let hash = 2166136261;
  for (let i = 0; i < props.id.length; i++) {
    hash = Math.imul(hash ^ props.id.charCodeAt(i), 16777619) >>> 0;
  }
  return HOME_MATCH_THUMBNAIL_POOL[hash % HOME_MATCH_THUMBNAIL_POOL.length] ?? HOME_MATCH_THUMBNAIL_POOL[0];
});

const activeCoverUrl = computed(() => {
  if (props.coverUrl && !primaryCoverFailed.value) return props.coverUrl;
  if (!fallbackCoverFailed.value) return resolvedFallbackUrl.value;
  return "";
});

const activeCoverSrc = computed(() => (activeCoverUrl.value ? minioImageSrc(activeCoverUrl.value) : ""));

function handleCoverError() {
  if (!activeCoverSrc.value) return;
  if (props.coverUrl && !primaryCoverFailed.value) {
    primaryCoverFailed.value = true;
    return;
  }
  fallbackCoverFailed.value = true;
}

function avatarSrc(av: MatchFeedAvatar, idx: number): string {
  const key = `${av.id}-${idx}`;
  if (!av.avatarUrl || failedAvatarKeys.value[key]) return "";
  return minioImageSrc(av.avatarUrl);
}

function handleAvatarError(av: MatchFeedAvatar, idx: number) {
  const key = `${av.id}-${idx}`;
  if (av.avatarUrl && minioImageSrc(av.avatarUrl)) {
    failedAvatarKeys.value = { ...failedAvatarKeys.value, [key]: true };
  }
}

function badgeClass(tone: MatchFeedBadge["tone"]): string {
  if (tone === "green") return "feed-badge--green";
  if (tone === "primary") return "feed-badge--primary";
  if (tone === "warning") return "feed-badge--warning";
  if (tone === "score") return "feed-badge--score";
  return "feed-badge--muted";
}

const ctaClass = computed(() => {
  if (props.ctaVariant === "joined") return "feed-cta--joined";
  if (props.ctaVariant === "muted") return "feed-cta--muted";
  return "feed-cta--primary";
});

const clampedPct = computed(() => Math.max(0, Math.min(100, props.progressPct ?? 0)));
</script>

<template>
  <view
    class="feed-card"
    :class="{ 'feed-card--tapping': navigating }"
    hover-class="feed-card--pressed"
    :hover-stay-time="100"
    @tap="emit('tapCard')"
  >
    <view class="feed-card__top">
      <view class="feed-thumb">
        <image
          v-if="activeCoverSrc"
          class="feed-thumb__img"
          :src="activeCoverSrc"
          mode="aspectFill"
          lazy-load
          @error="handleCoverError"
        />
        <view class="feed-thumb__scrim" aria-hidden="true" />
        <text class="feed-thumb__date">{{ monthDay }}</text>
        <text class="feed-thumb__time">{{ timeLabel }}</text>
      </view>

      <view class="feed-info">
        <text class="feed-title">{{ title }}</text>
        <view class="feed-venue">
          <image class="feed-venue__pin" src="/static/icons/lucide/map-pin.png" mode="aspectFit" aria-hidden="true" />
          <text class="feed-venue__text">{{ venue || "球场待定" }}</text>
        </view>
        <view v-if="badges.length" class="feed-tags">
          <text
            v-for="(badge, idx) in badges"
            :key="`${id}-b-${idx}`"
            class="feed-badge"
            :class="badgeClass(badge.tone)"
          >
            {{ badge.label }}
          </text>
        </view>
      </view>
    </view>

    <view class="feed-foot">
      <view class="feed-prog-left">
        <view v-if="avatars.length" class="feed-avatar-stack">
          <view
            v-for="(av, idx) in avatars.slice(0, 5)"
            :key="`${id}-a-${av.id}-${idx}`"
            class="feed-avatar"
            :style="{ background: av.bgColor }"
          >
            <image
              v-if="avatarSrc(av, idx)"
              class="feed-avatar__img"
              :src="avatarSrc(av, idx)"
              mode="aspectFill"
              @error="handleAvatarError(av, idx)"
            />
            <text v-else class="feed-avatar__text">{{ av.initial }}</text>
          </view>
        </view>
        <view class="feed-prog-wrap">
          <text class="feed-prog-text">{{ progressText }}</text>
          <view v-if="showProgressBar" class="feed-prog-track">
            <view
              class="feed-prog-fill"
              :class="{ 'feed-prog-fill--warn': !isReady }"
              :style="{ width: `${clampedPct}%` }"
            />
          </view>
        </view>
      </view>

      <view class="feed-cta" :class="ctaClass">
        <text class="feed-cta__text">{{ ctaLabel }}</text>
      </view>
    </view>

    <slot name="extra" />
  </view>
</template>

<style scoped>
.feed-card {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 24rpx;
  border-radius: 34rpx;
  border: 2rpx solid rgba(120, 134, 210, 0.1);
  background: #ffffff;
  box-shadow: 0 8rpx 26rpx rgba(30, 41, 82, 0.055);
  box-sizing: border-box;
  transition: opacity 120ms ease;
}

.feed-card--pressed,
.feed-card--tapping {
  opacity: 0.86;
}

.feed-card__top {
  display: flex;
  align-items: stretch;
  gap: 22rpx;
}

.feed-thumb {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
  width: 152rpx;
  height: 152rpx;
  padding: 14rpx 8rpx;
  border-radius: 24rpx;
  overflow: hidden;
  background: linear-gradient(145deg, #273259 0%, #171d38 100%);
  box-sizing: border-box;
}

.feed-thumb__img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
}

.feed-thumb__scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(12, 16, 36, 0.08) 0%, rgba(12, 16, 36, 0.72) 100%);
  pointer-events: none;
}

.feed-thumb__date {
  position: relative;
  z-index: 2;
  color: rgba(255, 255, 255, 0.9);
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.feed-thumb__time {
  position: relative;
  z-index: 2;
  margin-top: 2rpx;
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.6rpx;
  font-variant-numeric: tabular-nums;
}

.feed-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8rpx;
}

.feed-title {
  display: block;
  color: #1b2234;
  font-size: 31rpx;
  font-weight: 700;
  line-height: 1.3;
  word-break: break-word;
}

.feed-venue {
  display: flex;
  align-items: flex-start;
  gap: 8rpx;
  min-width: 0;
}

.feed-venue__pin {
  flex-shrink: 0;
  width: 24rpx;
  height: 24rpx;
  margin-top: 5rpx;
  opacity: 0.72;
}

.feed-venue__text {
  flex: 1;
  min-width: 0;
  color: #5b6478;
  font-size: 24rpx;
  font-weight: 400;
  line-height: 1.4;
  word-break: break-word;
}

.feed-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
}

.feed-badge {
  display: inline-flex;
  align-items: center;
  padding: 4rpx 14rpx;
  border-radius: 12rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.3;
}

.feed-badge--green {
  background: #eafaf0;
  color: #129447;
}

.feed-badge--primary {
  background: #eef0ff;
  color: #5260f0;
}

.feed-badge--warning {
  background: #fff4e5;
  color: #c25e00;
}

.feed-badge--muted {
  background: #f3f5fa;
  color: #5b6478;
  font-weight: 500;
}

.feed-badge--score {
  background: #fef3c7;
  color: #b45309;
  font-variant-numeric: tabular-nums;
}

.feed-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding-top: 18rpx;
  border-top: 2rpx solid #f1f3f9;
}

.feed-prog-left {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.feed-avatar-stack {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  padding-left: 10rpx;
}

.feed-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44rpx;
  height: 44rpx;
  margin-left: -10rpx;
  border-radius: 999rpx;
  border: 3rpx solid #ffffff;
  overflow: hidden;
  box-sizing: border-box;
}

.feed-avatar__img {
  width: 100%;
  height: 100%;
}

.feed-avatar__text {
  color: #ffffff;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.feed-prog-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.feed-prog-text {
  display: block;
  overflow: hidden;
  color: #5b6478;
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}

.feed-prog-track {
  width: 100%;
  max-width: 210rpx;
  height: 10rpx;
  border-radius: 999rpx;
  background: #edf1f8;
  overflow: hidden;
}

.feed-prog-fill {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #1fd166 0%, #12a84b 100%);
}

.feed-prog-fill--warn {
  background: linear-gradient(90deg, #f59e0b 0%, #f97316 100%);
}

.feed-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  height: 60rpx;
  padding: 0 28rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
}

.feed-cta--primary {
  background: linear-gradient(135deg, #6876ff 0%, #5563f5 100%);
  box-shadow: 0 8rpx 18rpx rgba(88, 102, 246, 0.24);
}

.feed-cta--joined {
  background: #eafaf0;
}

.feed-cta--muted {
  background: #f1f4fa;
}

.feed-cta__text {
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.feed-cta--primary .feed-cta__text {
  color: #ffffff;
}

.feed-cta--joined .feed-cta__text {
  color: #129447;
}

.feed-cta--muted .feed-cta__text {
  color: #5b6478;
}
</style>
