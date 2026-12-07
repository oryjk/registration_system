<script setup lang="ts">
// #ifdef MP-WEIXIN
import { computed, ref } from "vue";
import { HOME_REDESIGN_VISUAL_ASSETS } from "@/config/homeVisualAssets";
import { useMinioImages } from "@/composables/useMinioImages";
// #endif
import { useAccentTheme } from "@/stores/theme";

const { themePageStyle } = useAccentTheme();
withDefaults(defineProps<{ text?: string; compact?: boolean }>(), { text: "正在进入球场", compact: false });

// #ifdef MP-WEIXIN
const { minioImageSrc } = useMinioImages();
const ballImgFailed = ref(false);

/** 3D 绿茵卡通足球兜底 SVG（首帧未命中缓存时即刻显示，零闪烁）。 */
const FALLBACK_CARTOON_BALL_SVG =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none">' +
      '<defs><radialGradient id="b" cx="35%" cy="30%" r="70%">' +
      '<stop offset="0%" stop-color="#ffffff"/><stop offset="70%" stop-color="#eefcf3"/><stop offset="100%" stop-color="#c6f2d6"/>' +
      "</radialGradient></defs>" +
      '<circle cx="48" cy="48" r="40" fill="url(#b)" stroke="#16b954" stroke-width="5"/>' +
      '<polygon points="48,31 61,40 56,55 40,55 35,40" fill="#16b954"/>' +
      '<path d="M48 31V10M61 40L83 32M56 55L71 76M40 55L25 76M35 40L13 32" stroke="#16b954" stroke-width="3.5" stroke-linecap="round"/>' +
      '<ellipse cx="35" cy="28" rx="9" ry="5" transform="rotate(-28 35 28)" fill="#ffffff" fill-opacity="0.85"/>' +
      "</svg>",
  );

const cartoonBallSrc = computed(() => {
  if (ballImgFailed.value) return FALLBACK_CARTOON_BALL_SVG;
  return minioImageSrc(HOME_REDESIGN_VISUAL_ASSETS.findGame) || FALLBACK_CARTOON_BALL_SVG;
});
// #endif
</script>

<template>
  <view
    :class="['app-theme-scope', 'ui-runner', compact ? 'ui-runner--compact' : '']"
    :style="themePageStyle"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <!-- #ifdef MP-WEIXIN -->
    <view class="ui-runner__stage" aria-hidden="true">
      <view class="ui-runner__ball">
        <image
          class="ui-runner__ball-img"
          :src="cartoonBallSrc"
          mode="aspectFit"
          @error="ballImgFailed = true"
        />
      </view>
      <view class="ui-runner__shadow" />
    </view>
    <view class="ui-runner__caption">
      <text class="ui-runner__text">{{ text }}</text>
      <view class="ui-runner__dots" aria-hidden="true">
        <view class="ui-runner__dot ui-runner__dot--1" />
        <view class="ui-runner__dot ui-runner__dot--2" />
        <view class="ui-runner__dot ui-runner__dot--3" />
      </view>
    </view>
    <!-- #endif -->

    <!-- #ifndef MP-WEIXIN -->
    <view class="ui-runner__scene" aria-hidden="true">
      <view class="ui-runner__track" />
      <view class="ui-runner__orbit" />
      <view class="ui-runner__ball">
        <view class="ui-runner__patch ui-runner__patch--center" />
        <view class="ui-runner__patch ui-runner__patch--top" />
        <view class="ui-runner__patch ui-runner__patch--right" />
        <view class="ui-runner__patch ui-runner__patch--bottom" />
        <view class="ui-runner__patch ui-runner__patch--left" />
      </view>
    </view>
    <text class="ui-runner__text">{{ text }}</text>
    <!-- #endif -->
  </view>
</template>

<style scoped>
.ui-runner { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24rpx; min-height: 320rpx; padding: 48rpx 24rpx; box-sizing: border-box; background: transparent; }

/* #ifdef MP-WEIXIN */
.ui-runner__stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  width: 128rpx;
  height: 124rpx;
}

.ui-runner__ball {
  width: 96rpx;
  height: 96rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: mpBallBounce 0.92s cubic-bezier(0.36, 0, 0.24, 1) infinite;
  will-change: transform;
}

.ui-runner__ball-img {
  width: 100%;
  height: 100%;
  filter: drop-shadow(0 8rpx 16rpx rgba(22, 185, 84, 0.24));
}

.ui-runner__shadow {
  width: 68rpx;
  height: 14rpx;
  margin-top: 2rpx;
  border-radius: 999rpx;
  background: rgba(22, 185, 84, 0.26);
  animation: mpBallShadow 0.92s cubic-bezier(0.36, 0, 0.24, 1) infinite;
  will-change: transform, opacity;
}

.ui-runner__caption {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}

.ui-runner__text {
  color: #475569;
  font-size: 25rpx;
  font-weight: 500;
  line-height: 1.4;
  text-align: center;
}

.ui-runner__dots {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
}

.ui-runner__dot {
  width: 8rpx;
  height: 8rpx;
  border-radius: 999rpx;
  background: #16b954;
  opacity: 0.3;
  animation: mpDotPulse 1.1s ease-in-out infinite;
}

.ui-runner__dot--2 {
  animation-delay: 0.18s;
}

.ui-runner__dot--3 {
  animation-delay: 0.36s;
}

.ui-runner--compact {
  display: inline-flex;
  flex-direction: row;
  gap: 12rpx;
  width: auto;
  max-width: 100%;
  min-height: 0;
  padding: 12rpx 22rpx;
  border: 0;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 8rpx 22rpx rgba(15, 42, 28, 0.08);
}

.ui-runner--compact .ui-runner__stage {
  width: 44rpx;
  height: 44rpx;
  justify-content: center;
  flex-shrink: 0;
}

.ui-runner--compact .ui-runner__ball {
  width: 42rpx;
  height: 42rpx;
  animation: mpBallWobble 1.1s ease-in-out infinite;
}

.ui-runner--compact .ui-runner__shadow {
  display: none;
}

.ui-runner--compact .ui-runner__text {
  font-size: 23rpx;
  white-space: nowrap;
}

@keyframes mpBallBounce {
  0%, 100% {
    transform: translateY(0) scaleX(1.07) scaleY(0.93) rotate(-6deg);
  }
  18% {
    transform: translateY(-22rpx) scaleX(0.96) scaleY(1.04) rotate(8deg);
  }
  48% {
    transform: translateY(-30rpx) scaleX(1) scaleY(1) rotate(14deg);
  }
  82% {
    transform: translateY(-6rpx) scaleX(0.98) scaleY(1.02) rotate(2deg);
  }
}

@keyframes mpBallShadow {
  0%, 100% {
    transform: scaleX(1.08);
    opacity: 0.52;
  }
  48% {
    transform: scaleX(0.58);
    opacity: 0.22;
  }
}

@keyframes mpBallWobble {
  0%, 100% {
    transform: translateY(0) rotate(-8deg);
  }
  50% {
    transform: translateY(-5rpx) rotate(10deg);
  }
}

@keyframes mpDotPulse {
  0%, 80%, 100% {
    opacity: 0.25;
    transform: scale(0.85);
  }
  40% {
    opacity: 1;
    transform: scale(1.15);
  }
}
/* #endif */

/* #ifndef MP-WEIXIN */
.ui-runner__scene { position: relative; display: flex; align-items: center; justify-content: center; width: 112rpx; height: 112rpx; }
.ui-runner__track, .ui-runner__orbit { position: absolute; inset: 0; border: 3rpx solid var(--ui-color-line); border-radius: 50%; box-sizing: border-box; }
.ui-runner__orbit { border-color: var(--ui-color-accent) transparent transparent; animation: loader-orbit 1.2s linear infinite; }
.ui-runner__ball { position: relative; width: 58rpx; height: 58rpx; overflow: hidden; border: 2rpx solid var(--ui-color-text); border-radius: 50%; background: var(--ui-color-surface); box-sizing: border-box; }
.ui-runner__patch { position: absolute; width: 20rpx; height: 20rpx; border-radius: 5rpx; background: var(--ui-color-text); transform: rotate(45deg); }
.ui-runner__patch--center { top: 17rpx; left: 17rpx; width: 19rpx; height: 19rpx; }
.ui-runner__patch--top { top: -12rpx; left: 17rpx; }
.ui-runner__patch--right { top: 17rpx; right: -12rpx; }
.ui-runner__patch--bottom { bottom: -12rpx; left: 17rpx; }
.ui-runner__patch--left { top: 17rpx; left: -12rpx; }
.ui-runner__text { color: var(--ui-color-text-muted); font-size: 24rpx; font-weight: 400; line-height: 1.5; text-align: center; }
.ui-runner--compact { display: inline-flex; flex-direction: row; gap: 12rpx; width: auto; max-width: 100%; min-height: 0; padding: 12rpx 20rpx; border: var(--ui-border-default); border-radius: var(--ui-radius-round); background: var(--ui-color-surface); box-shadow: var(--ui-shadow-soft); }
.ui-runner--compact .ui-runner__scene { width: 48rpx; height: 48rpx; flex-shrink: 0; }
.ui-runner--compact .ui-runner__track, .ui-runner--compact .ui-runner__orbit { border-width: 2rpx; }
.ui-runner--compact .ui-runner__ball { width: 24rpx; height: 24rpx; }
.ui-runner--compact .ui-runner__patch { width: 8rpx; height: 8rpx; border-radius: 2rpx; }
.ui-runner--compact .ui-runner__patch--center { top: 6rpx; left: 6rpx; }
.ui-runner--compact .ui-runner__patch--top { top: -5rpx; left: 6rpx; }
.ui-runner--compact .ui-runner__patch--right { top: 6rpx; right: -5rpx; }
.ui-runner--compact .ui-runner__patch--bottom { bottom: -5rpx; left: 6rpx; }
.ui-runner--compact .ui-runner__patch--left { top: 6rpx; left: -5rpx; }
.ui-runner--compact .ui-runner__text { font-size: 23rpx; white-space: nowrap; }
@keyframes loader-orbit { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ui-runner__orbit { animation: none; } }
/* #endif */
</style>
