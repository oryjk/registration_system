<script setup lang="ts">
import { computed, getCurrentInstance } from "vue";
import { useMinioImages } from "@/composables/useMinioImages";
import { HOME_REDESIGN_ASSETS } from "../homeRedesignState";

const { minioImageSrc } = useMinioImages();
const findGameSrc = computed(() => minioImageSrc(HOME_REDESIGN_ASSETS.findGame));
const pickupGatherSrc = computed(() => minioImageSrc(HOME_REDESIGN_ASSETS.pickupGather));
const venueMapSrc = computed(() => minioImageSrc(HOME_REDESIGN_ASSETS.venueMap));
const createTeamSrc = computed(() => minioImageSrc(HOME_REDESIGN_ASSETS.createTeam));

const props = defineProps<{
  creationAllowed: boolean;
  busy?: boolean;
}>();

const emit = defineEmits<{
  (event: "browse"): void;
  (event: "createPickup"): void;
  (event: "venueMap"): void;
  (event: "teamCenter"): void;
}>();

const instance = getCurrentInstance();
// 供 HomeOnboardingTour 在本组件作用域内定位高亮入口。
defineExpose({ getQueryScope: () => instance?.proxy });

function handleTap(action: "browse" | "createPickup" | "venueMap" | "teamCenter") {
  if (props.busy) return;
  if (action === "browse") emit("browse");
  else if (action === "createPickup") emit("createPickup");
  else if (action === "venueMap") emit("venueMap");
  else emit("teamCenter");
}
</script>

<template>
  <view class="quick-grid" :class="{ 'quick-grid--three': !creationAllowed }">
    <view
      id="home-onboarding-browse"
      class="quick-card quick-card--hall"
      hover-class="quick-card--pressed"
      :hover-stay-time="100"
      role="button"
      aria-label="约球大厅，找野球或约对手"
      @tap="handleTap('browse')"
    >
      <view class="quick-card__icon-box">
        <image v-if="findGameSrc" class="quick-card__img quick-card__img--ball" :src="findGameSrc" mode="aspectFit" aria-hidden="true" />
      </view>
      <text class="quick-card__title">约球大厅</text>
    </view>

    <view
      v-if="creationAllowed"
      id="home-entry-pickup-create"
      class="quick-card quick-card--pickup"
      hover-class="quick-card--pressed"
      :hover-stay-time="100"
      role="button"
      aria-label="散人组局，发起散人约球"
      @tap="handleTap('createPickup')"
    >
      <view class="quick-card__icon-box">
        <image v-if="pickupGatherSrc" class="quick-card__img quick-card__img--gather" :src="pickupGatherSrc" mode="aspectFit" aria-hidden="true" />
      </view>
      <text class="quick-card__title">散人组局</text>
    </view>

    <view
      id="home-entry-venue-map"
      class="quick-card quick-card--map"
      hover-class="quick-card--pressed"
      :hover-stay-time="100"
      role="button"
      aria-label="球场地图，发现周边好球场"
      @tap="handleTap('venueMap')"
    >
      <view class="quick-card__icon-box">
        <image v-if="venueMapSrc" class="quick-card__img quick-card__img--map" :src="venueMapSrc" mode="aspectFit" aria-hidden="true" />
      </view>
      <text class="quick-card__title">球场地图</text>
    </view>

    <view
      id="home-onboarding-team-center"
      class="quick-card quick-card--team"
      hover-class="quick-card--pressed"
      :hover-stay-time="100"
      role="button"
      aria-label="球队中心，建队或加入战队"
      @tap="handleTap('teamCenter')"
    >
      <view class="quick-card__icon-box">
        <image v-if="createTeamSrc" class="quick-card__img quick-card__img--shield" :src="createTeamSrc" mode="aspectFit" aria-hidden="true" />
      </view>
      <text class="quick-card__title">球队中心</text>
    </view>
  </view>
</template>

<style scoped>
.quick-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16rpx;
  padding: 32rpx 0 4rpx;
  overflow: visible;
}

.quick-grid--three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20rpx;
}

.quick-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 136rpx;
  padding: 0 8rpx 20rpx;
  border-radius: 32rpx;
  border: 2rpx solid transparent;
  box-shadow: 0 6rpx 20rpx rgba(24, 55, 100, 0.04);
  box-sizing: border-box;
  overflow: visible;
  transition: opacity 100ms ease, transform 100ms ease;
}

.quick-card--pressed {
  opacity: 0.88;
  transform: scale(0.97);
}

/* 柔和四色浅底 + 极弱透明边框，保留品牌辨识度同时保持首屏轻盈 */
.quick-card--hall {
  background: linear-gradient(165deg, #f0fdf4 0%, #dcf7e6 100%);
  border-color: rgba(22, 185, 84, 0.07);
  color: #136e36;
}

.quick-card--pickup {
  background: linear-gradient(165deg, #fff7f0 0%, #ffe9d6 100%);
  border-color: rgba(234, 88, 12, 0.07);
  color: #b8420c;
}

.quick-card--map {
  background: linear-gradient(165deg, #f0f8ff 0%, #ddeeff 100%);
  border-color: rgba(43, 140, 240, 0.07);
  color: #1a5da8;
}

.quick-card--team {
  background: linear-gradient(165deg, #fffbeb 0%, #ffefc9 100%);
  border-color: rgba(217, 130, 11, 0.07);
  color: #9a5806;
}

/* 上沿微探头 3D 图标位姿 */
.quick-card__icon-box {
  position: absolute;
  top: -20rpx;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 88rpx;
  pointer-events: none;
}

.quick-card__img {
  display: block;
  pointer-events: none;
  filter: drop-shadow(0 8rpx 12rpx rgba(24, 34, 78, 0.13));
}

.quick-card__img--ball {
  width: 84rpx;
  height: 84rpx;
}

.quick-card__img--gather {
  width: 90rpx;
  height: 90rpx;
}

.quick-card__img--map {
  width: 96rpx;
  height: 84rpx;
}

.quick-card__img--shield {
  width: 84rpx;
  height: 84rpx;
}

.quick-card__title {
  position: relative;
  z-index: 1;
  color: inherit;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: 0.2rpx;
  white-space: nowrap;
}
</style>
