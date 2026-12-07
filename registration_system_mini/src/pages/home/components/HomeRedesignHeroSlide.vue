<script setup lang="ts">
import { ref, watch } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import { useMinioImages } from "@/composables/useMinioImages";
import { HOME_REDESIGN_ASSETS, type HomeRedesignHeroViewModel } from "../homeRedesignState";

const props = defineProps<{
  item: HomeRedesignHeroViewModel;
  paged?: boolean;
  navigating?: boolean;
}>();

const emit = defineEmits<{
  (event: "tapCard"): void;
}>();

const { minioImageSrc } = useMinioImages();
const failedImages = ref<Record<string, boolean>>({});

watch(
  () => props.item.id,
  () => {
    failedImages.value = {};
  },
);

function resolveRemoteImage(key: string, url?: string): string {
  if (!url || failedImages.value[key]) return "";
  return minioImageSrc(url);
}

function markImageFailed(key: string, url?: string) {
  if (url && minioImageSrc(url)) {
    failedImages.value = { ...failedImages.value, [key]: true };
  }
}

function handleTap() {
  if (!props.navigating) emit("tapCard");
}
</script>

<template>
  <view
    class="next-match-banner"
    :class="{ 'next-match-banner--paged': paged }"
    hover-class="next-match-banner--pressed"
    :hover-stay-time="100"
    @tap="handleTap"
  >
    <image v-if="minioImageSrc(HOME_REDESIGN_ASSETS.heroBg)" class="hero-bg-img" :src="minioImageSrc(HOME_REDESIGN_ASSETS.heroBg)" mode="aspectFill" aria-hidden="true" />
    <view class="hero-tint" aria-hidden="true" />

    <!-- 对阵主区（按用户确认去掉顶部双胶囊 label，直接突出对阵、时间与球场） -->
    <view v-if="item.isTeamMatch" class="next-match-board">
      <view class="next-match-team">
        <view class="team-crest">
          <image
            v-if="resolveRemoteImage('home', item.homeLogoUrl)"
            class="team-crest__img team-crest__img--logo"
            :src="resolveRemoteImage('home', item.homeLogoUrl)"
            mode="aspectFit"
            @error="markImageFailed('home', item.homeLogoUrl)"
          />
          <view v-else class="team-crest__fallback">
            <text class="team-crest__initial">{{ item.homeInitial }}</text>
          </view>
        </view>
        <text class="next-match-team__name">{{ item.homeName }}</text>
      </view>

      <view class="next-match-mid">
        <text class="next-match-mid__date">{{ item.dateLabel }}</text>
        <text class="next-match-mid__time">{{ item.timeLabel }}</text>
        <view class="next-match-mid__venue-row">
          <image class="next-match-mid__pin" src="/static/icons/lucide/map-pin.png" mode="aspectFit" aria-hidden="true" />
          <text class="next-match-mid__venue">{{ item.venue }}</text>
        </view>
      </view>

      <view class="next-match-team">
        <view class="team-crest">
          <image
            v-if="resolveRemoteImage('away', item.awayLogoUrl)"
            class="team-crest__img team-crest__img--logo"
            :src="resolveRemoteImage('away', item.awayLogoUrl)"
            mode="aspectFit"
            @error="markImageFailed('away', item.awayLogoUrl)"
          />
          <image
            v-else-if="minioImageSrc(HOME_REDESIGN_ASSETS.mysteryCrest)"
            class="team-crest__img"
            :src="minioImageSrc(HOME_REDESIGN_ASSETS.mysteryCrest)"
            mode="aspectFit"
          />
          <view v-else class="team-crest__fallback team-crest__fallback--away">
            <text class="team-crest__initial">{{ item.awayInitial }}</text>
          </view>
        </view>
        <text class="next-match-team__name">{{ item.awayName }}</text>
      </view>
    </view>

    <view v-else class="next-match-solo">
      <text class="next-match-solo__title">{{ item.title }}</text>
      <text class="next-match-mid__date">{{ item.dateLabel }}</text>
      <text class="next-match-mid__time">{{ item.timeLabel }}</text>
      <view class="next-match-mid__venue-row next-match-mid__venue-row--wide">
        <image class="next-match-mid__pin" src="/static/icons/lucide/map-pin.png" mode="aspectFit" aria-hidden="true" />
        <text class="next-match-mid__venue next-match-mid__venue--wide">{{ item.venue }}</text>
      </view>
    </view>

    <!-- 底部头像栈 + 报名进度 + 跳转按钮 -->
    <view class="next-match-foot">
      <view class="next-match-avatars">
        <view v-if="item.avatars.length" class="mini-stack">
          <view
            v-for="(av, avIdx) in item.avatars"
            :key="`${item.id}-${av.id}-${avIdx}`"
            class="mini-av"
            :style="{ background: av.bgColor }"
          >
            <image
              v-if="resolveRemoteImage(`av-${av.id}`, av.avatarUrl)"
              class="mini-av__img"
              :src="resolveRemoteImage(`av-${av.id}`, av.avatarUrl)"
              mode="aspectFill"
              @error="markImageFailed(`av-${av.id}`, av.avatarUrl)"
            />
            <text v-else class="mini-av__text">{{ av.initial }}</text>
          </view>
        </view>
        <text class="next-match-count">{{ item.progressText }}</text>
      </view>
      <view
        class="next-match-go"
        :class="[
          `next-match-go--${item.ctaVariant}`,
          { 'next-match-go--pulse': item.ctaPulse },
        ]"
      >
        <view v-if="item.ctaVariant === 'joined'" class="next-match-go__dot" aria-hidden="true" />
        <text class="next-match-go__text">{{ item.ctaLabel }}</text>
        <AppIcon
          v-if="item.ctaVariant === 'joined' || item.ctaVariant === 'subtle'"
          name="chevron-right"
          size="22rpx"
          tone="muted"
        />
      </view>
    </view>
  </view>
</template>

<style scoped>
.next-match-banner {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 316rpx;
  padding: 34rpx 30rpx 26rpx;
  background-color: #dcfce7;
  color: #0b2419;
  box-sizing: border-box;
  overflow: hidden;
}

.next-match-banner--paged {
  height: 344rpx;
  padding-bottom: 42rpx;
}

.next-match-banner--pressed {
  opacity: 0.94;
}

.hero-bg-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}

.hero-tint {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.34) 50%, rgba(255, 255, 255, 0.56) 100%);
  pointer-events: none;
}

.next-match-board {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 256rpx minmax(0, 1fr);
  align-items: center;
  gap: 8rpx;
  padding-bottom: 14rpx;
}

.next-match-team {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}

.team-crest {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 108rpx;
  height: 108rpx;
  flex-shrink: 0;
}

.team-crest__img {
  width: 108rpx;
  height: 108rpx;
  filter: drop-shadow(0 6rpx 12rpx rgba(15, 42, 28, 0.22));
}

.team-crest__img--logo {
  width: 108rpx;
  height: 108rpx;
  background: transparent;
  filter: drop-shadow(0 6rpx 12rpx rgba(15, 42, 28, 0.22));
}

.team-crest__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  border-radius: 28rpx;
  border: 3rpx solid rgba(255, 255, 255, 0.88);
  background: #16b954;
  box-shadow: 0 8rpx 20rpx rgba(16, 122, 56, 0.22);
}

.team-crest__fallback--away {
  background: #2563eb;
}

.team-crest__initial {
  color: #ffffff;
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1;
}

.next-match-team__name {
  max-width: 100%;
  overflow: hidden;
  color: #0b2419;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-shadow: 0 2rpx 8rpx rgba(255, 255, 255, 0.90);
}

.next-match-mid {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  text-align: center;
  min-width: 0;
}

.next-match-solo {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding-bottom: 12rpx;
  text-align: center;
}

.next-match-solo__title {
  max-width: 100%;
  overflow: hidden;
  color: #0b2419;
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.25;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-shadow: 0 2rpx 8rpx rgba(255, 255, 255, 0.90);
}

.next-match-mid__date {
  color: #14532d;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.2;
  text-shadow: 0 2rpx 8rpx rgba(255, 255, 255, 0.92);
}

.next-match-mid__time {
  font-family: "Helvetica Neue", "PingFang SC", -apple-system, BlinkMacSystemFont, sans-serif;
  color: #0b2419;
  font-size: 68rpx;
  font-weight: 400;
  line-height: 1.04;
  letter-spacing: -1rpx;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 2rpx 10rpx rgba(255, 255, 255, 0.90);
}

.next-match-mid__venue-row {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  max-width: 252rpx;
}

.next-match-mid__venue-row--wide {
  max-width: 560rpx;
}

.next-match-mid__pin {
  width: 22rpx;
  height: 22rpx;
  flex-shrink: 0;
  opacity: 0.78;
}

.next-match-mid__venue {
  overflow: hidden;
  color: #1e4633;
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-shadow: 0 2rpx 8rpx rgba(255, 255, 255, 0.92);
}

.next-match-mid__venue--wide {
  max-width: 520rpx;
}

.next-match-foot {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid rgba(15, 42, 28, 0.12);
}

.next-match-avatars {
  display: flex;
  align-items: center;
  gap: 12rpx;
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
  border: 3rpx solid rgba(255, 255, 255, 0.94);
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

.next-match-count {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #133a27;
  font-size: 22rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.next-match-go {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  flex-shrink: 0;
  height: 54rpx;
  padding: 0 24rpx;
  border-radius: 999rpx;
  background: #16b954;
  color: #ffffff;
  box-shadow: 0 6rpx 16rpx rgba(22, 185, 84, 0.24);
  box-sizing: border-box;
}

.next-match-go--pay {
  background: #f97316;
  color: #ffffff;
  box-shadow: 0 6rpx 16rpx rgba(234, 88, 12, 0.24);
}

.next-match-go--joined {
  padding: 0 18rpx 0 20rpx;
  background: rgba(255, 255, 255, 0.90);
  color: #137a3a;
  border: 1rpx solid rgba(255, 255, 255, 0.96);
  box-shadow: 0 4rpx 12rpx rgba(15, 42, 28, 0.08);
}

.next-match-go--subtle {
  padding: 0 18rpx 0 22rpx;
  background: rgba(255, 255, 255, 0.88);
  color: #133a27;
  border: 1rpx solid rgba(255, 255, 255, 0.94);
  box-shadow: 0 4rpx 12rpx rgba(15, 42, 28, 0.08);
}

.next-match-go__dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 999rpx;
  background: #16b954;
  flex-shrink: 0;
}

.next-match-go__text {
  color: inherit;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

/* 脉冲动效仅使用 box-shadow 与 opacity，避免可点击按钮出现 transform: scale 抖动。 */
.next-match-go--pulse {
  animation: heroCtaPulse 1.8s ease-in-out infinite;
}

@keyframes heroCtaPulse {
  0%, 100% {
    opacity: 1;
    box-shadow: 0 6rpx 20rpx rgba(22, 185, 84, 0.36), 0 0 0 0 rgba(30, 201, 92, 0.42);
  }
  50% {
    opacity: 0.94;
    box-shadow: 0 8rpx 28rpx rgba(22, 185, 84, 0.46), 0 0 0 12rpx rgba(30, 201, 92, 0);
  }
}
</style>
