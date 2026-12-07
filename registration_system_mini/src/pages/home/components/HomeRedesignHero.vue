<script setup lang="ts">
import { computed } from "vue";
import { useMinioImages } from "@/composables/useMinioImages";
import type { HomeMatchCardViewModel } from "@/types/viewModels";
import { HOME_REDESIGN_ASSETS, type HomeRedesignHeroViewModel } from "../homeRedesignState";
import HomeRedesignHeroSlide from "./HomeRedesignHeroSlide.vue";

const { minioImageSrc } = useMinioImages();
const homeBannerSrc = computed(() => minioImageSrc(HOME_REDESIGN_ASSETS.homeBanner));

const props = defineProps<{
  items: HomeRedesignHeroViewModel[];
  index: number;
  forceEmpty?: boolean;
  creationAllowed: boolean;
  canCreateTeamMatch?: boolean;
  navigatingMatchId?: string;
}>();

const emit = defineEmits<{
  (event: "change", index: number): void;
  (event: "matchTap", match: HomeMatchCardViewModel): void;
  (event: "emptyAction"): void;
}>();

function handleSwiperChange(event: { detail: { current: number } }) {
  emit("change", event.detail.current);
}

function handleDotTap(dotIndex: number) {
  if (dotIndex !== props.index) {
    emit("change", dotIndex);
  }
}
</script>

<template>
  <view class="hero-wrap">
    <!-- 空态欢迎横幅（无即将开赛或新手漫游态） -->
    <view
      v-if="forceEmpty || !items.length"
      class="hero-card hero-card--welcome"
      hover-class="hero-card--pressed"
      :hover-stay-time="100"
      @tap="emit('emptyAction')"
    >
      <image v-if="homeBannerSrc" class="welcome-bg" :src="homeBannerSrc" mode="aspectFill" aria-hidden="true" />
      <view class="welcome-scrim" aria-hidden="true" />
      <view class="welcome-content">
        <text class="welcome-kicker">「约球开踢」</text>
        <text class="welcome-title">一呼百应！</text>
        <view class="welcome-sub-row">
          <view class="welcome-pill-dot" />
          <text class="welcome-sub">Play &amp; Gather on the Pitch</text>
        </view>
        <view class="welcome-cta">
          <text class="welcome-cta-text">{{ creationAllowed && canCreateTeamMatch ? "发起球队比赛 ›" : "去约球大厅 ›" }}</text>
        </view>
      </view>
      <view class="banner-dots" aria-hidden="true">
        <view class="banner-dot banner-dot--dark banner-dot--active" />
      </view>
    </view>

    <!-- 有即将开赛：多场支持左右滑动轮播 + 底部圆点，单场直接渲染 -->
    <view v-else class="hero-card hero-card--match">
      <swiper
        v-if="items.length > 1"
        class="hero-swiper"
        :current="index"
        :duration="240"
        :circular="true"
        @change="handleSwiperChange"
      >
        <swiper-item v-for="item in items" :key="item.id">
          <HomeRedesignHeroSlide
            :item="item"
            paged
            :navigating="navigatingMatchId === item.id"
            @tap-card="emit('matchTap', item.sourceCard)"
          />
        </swiper-item>
      </swiper>

      <HomeRedesignHeroSlide
        v-else
        :item="items[0]"
        :navigating="navigatingMatchId === items[0].id"
        @tap-card="emit('matchTap', items[0].sourceCard)"
      />

      <view v-if="items.length > 1" class="banner-dots">
        <view
          v-for="(item, dotIdx) in items"
          :key="item.id"
          class="banner-dot"
          :class="{ 'banner-dot--active': dotIdx === index }"
          @tap.stop="handleDotTap(dotIdx)"
        />
      </view>
    </view>
  </view>
</template>

<style scoped>
.hero-wrap {
  padding-top: 18rpx;
}

.hero-card {
  position: relative;
  width: 100%;
  border-radius: 40rpx;
  overflow: hidden;
  box-shadow: 0 20rpx 52rpx rgba(72, 86, 178, 0.16);
}

.hero-card--pressed {
  opacity: 0.94;
}

.hero-swiper {
  width: 100%;
  height: 344rpx;
}

.banner-dots {
  position: absolute;
  left: 50%;
  bottom: 14rpx;
  transform: translateX(-50%);
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.banner-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.45);
  transition: width 180ms ease, background-color 180ms ease;
}

.banner-dot--active {
  width: 24rpx;
  background: #ffffff;
}

.banner-dot--dark {
  background: rgba(15, 23, 42, 0.28);
}

.banner-dot--dark.banner-dot--active {
  width: 14rpx;
  background: #111827;
}

/* ===== 空态阳光足球欢迎横幅 ===== */
.hero-card--welcome {
  height: 352rpx;
  background: #7c8cf8;
}

.welcome-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}

.welcome-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(95deg, rgba(60, 74, 188, 0.58) 0%, rgba(74, 88, 210, 0.26) 52%, rgba(74, 88, 210, 0) 82%);
  pointer-events: none;
}

.welcome-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100%;
  padding: 28rpx 40rpx 40rpx;
  box-sizing: border-box;
}

.welcome-kicker {
  color: #ffffff;
  font-size: 40rpx;
  font-weight: 700;
  font-style: italic;
  line-height: 1.16;
  letter-spacing: 1.2rpx;
  text-shadow: 0 6rpx 20rpx rgba(34, 48, 128, 0.45);
}

.welcome-title {
  margin-top: 6rpx;
  color: #ffffff;
  font-size: 56rpx;
  font-weight: 700;
  font-style: italic;
  line-height: 1.14;
  letter-spacing: 1.6rpx;
  text-shadow: 0 8rpx 28rpx rgba(34, 48, 128, 0.48);
}

.welcome-sub-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 14rpx;
}

.welcome-pill-dot {
  width: 18rpx;
  height: 18rpx;
  border-radius: 999rpx;
  background: #bef264;
  box-shadow: 0 0 14rpx rgba(190, 242, 100, 0.85);
}

.welcome-sub {
  color: #eef4ff;
  font-size: 22rpx;
  font-weight: 600;
  letter-spacing: 0.6rpx;
  text-shadow: 0 4rpx 12rpx rgba(24, 38, 108, 0.45);
}

.welcome-cta {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  margin-top: 20rpx;
  padding: 10rpx 24rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 6rpx 16rpx rgba(34, 48, 128, 0.20);
}

.welcome-cta-text {
  color: #3b4be0;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
}
</style>
