<script setup lang="ts">
import { getCurrentInstance } from "vue";
import { HOME_REDESIGN_ASSETS } from "../homeRedesignState";

const props = defineProps<{
  creationAllowed: boolean;
  busy?: boolean;
}>();

const emit = defineEmits<{
  (event: "browse"): void;
  (event: "venueMap"): void;
  (event: "teamCenter"): void;
}>();

const instance = getCurrentInstance();
// 供 HomeOnboardingTour 在本组件作用域内定位高亮入口。
defineExpose({ getQueryScope: () => instance?.proxy });

function handleTap(action: "browse" | "venueMap" | "teamCenter") {
  if (props.busy) return;
  if (action === "browse") emit("browse");
  else if (action === "venueMap") emit("venueMap");
  else emit("teamCenter");
}
</script>

<template>
  <view class="quick-grid">
    <view
      id="home-onboarding-browse"
      class="quick-card quick-card--purple"
      hover-class="quick-card--pressed"
      :hover-stay-time="100"
      role="button"
      aria-label="约球大厅，找野球或约对手"
      @tap="handleTap('browse')"
    >
      <image class="quick-card__bg" :src="HOME_REDESIGN_ASSETS.quickBgPurple" webp mode="scaleToFill" aria-hidden="true" />
      <image class="quick-card__img quick-card__img--ball" :src="HOME_REDESIGN_ASSETS.findGame" webp mode="aspectFit" aria-hidden="true" />
      <text class="quick-card__title">约球大厅</text>
      <text class="quick-card__sub">找野球 · 约对手</text>
    </view>

    <view
      id="home-entry-venue-map"
      class="quick-card quick-card--blue"
      hover-class="quick-card--pressed"
      :hover-stay-time="100"
      role="button"
      aria-label="球场地图，发现周边好球场"
      @tap="handleTap('venueMap')"
    >
      <image class="quick-card__bg" :src="HOME_REDESIGN_ASSETS.quickBgBlue" webp mode="scaleToFill" aria-hidden="true" />
      <image class="quick-card__img quick-card__img--map" :src="HOME_REDESIGN_ASSETS.venueMap" webp mode="aspectFit" aria-hidden="true" />
      <text class="quick-card__title">球场地图</text>
      <text class="quick-card__sub">发现周边好球场</text>
    </view>

    <view
      id="home-onboarding-team-center"
      class="quick-card quick-card--green"
      hover-class="quick-card--pressed"
      :hover-stay-time="100"
      role="button"
      aria-label="球队中心，建队或加入战队"
      @tap="handleTap('teamCenter')"
    >
      <image class="quick-card__bg" :src="HOME_REDESIGN_ASSETS.quickBgGreen" webp mode="scaleToFill" aria-hidden="true" />
      <image class="quick-card__img quick-card__img--shield" :src="HOME_REDESIGN_ASSETS.createTeam" webp mode="aspectFit" aria-hidden="true" />
      <text class="quick-card__title">球队中心</text>
      <text class="quick-card__sub">{{ creationAllowed ? "建队或加入战队" : "加入已有战队" }}</text>
    </view>
  </view>
</template>

<style scoped>
.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20rpx;
  padding: 40rpx 0 8rpx;
  overflow: visible;
}

.quick-card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 8rpx;
  height: 180rpx;
  padding: 0 18rpx 24rpx 22rpx;
  box-sizing: border-box;
  overflow: visible;
  transition: opacity 100ms ease;
}

.quick-card--pressed {
  opacity: 0.88;
}

.quick-card__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}

.quick-card--purple .quick-card__bg {
  filter: drop-shadow(0 14rpx 24rpx rgba(124, 134, 255, 0.26));
}

.quick-card--blue .quick-card__bg {
  filter: drop-shadow(0 14rpx 24rpx rgba(104, 184, 255, 0.26));
}

.quick-card--green .quick-card__bg {
  filter: drop-shadow(0 14rpx 24rpx rgba(120, 214, 88, 0.24));
}

.quick-card__img {
  position: absolute;
  z-index: 2;
  pointer-events: none;
  filter: drop-shadow(0 10rpx 14rpx rgba(24, 34, 78, 0.16));
}

.quick-card__img--ball {
  top: -24rpx;
  right: -4rpx;
  width: 96rpx;
  height: 96rpx;
}

.quick-card__img--map {
  top: -18rpx;
  right: -6rpx;
  width: 108rpx;
  height: 92rpx;
}

.quick-card__img--shield {
  top: -22rpx;
  right: -2rpx;
  width: 94rpx;
  height: 94rpx;
}

.quick-card__title {
  position: relative;
  z-index: 1;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.15;
  text-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.12);
}

.quick-card__sub {
  position: relative;
  z-index: 1;
  overflow: hidden;
  color: rgba(255, 255, 255, 0.94);
  font-size: 21rpx;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
