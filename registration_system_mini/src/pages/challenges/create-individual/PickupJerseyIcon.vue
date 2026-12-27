<script setup lang="ts">
import { computed } from "vue";
import { isLightKitColor, kitStrokeColor, normalizeKitColorHex } from "@/utils/kitColors";

const props = withDefaults(
  defineProps<{
    color?: string | null;
    outlineColor?: string;
    size?: "sm" | "md";
  }>(),
  {
    color: "",
    outlineColor: "",
    size: "sm",
  },
);

const normalizedHex = computed(() => normalizeKitColorHex(props.color));

const shirtStyle = computed(() => {
  if (normalizedHex.value) {
    const fill = normalizedHex.value;
    const stroke = kitStrokeColor(fill, false);
    const detail = isLightKitColor(fill) ? "rgba(0, 33, 77, 0.2)" : "rgba(255, 255, 255, 0.34)";
    return {
      "--pj-fill": fill,
      "--pj-stroke": stroke,
      "--pj-detail": detail,
    };
  }
  const stroke = props.outlineColor || "#94a3b8";
  return {
    "--pj-fill": props.outlineColor ? "#ffffff" : "#eef2f6",
    "--pj-stroke": stroke,
    "--pj-detail": "rgba(148, 163, 184, 0.22)",
  };
});
</script>

<template>
  <view :class="['pj-shirt', `pj-shirt--${size}`]" :style="shirtStyle" aria-hidden="true">
    <view class="pj-shirt__sleeve pj-shirt__sleeve--left" />
    <view class="pj-shirt__sleeve pj-shirt__sleeve--right" />
    <view class="pj-shirt__torso" />
    <view class="pj-shirt__join" />
    <view class="pj-shirt__collar" />
  </view>
</template>

<style scoped>
.pj-shirt {
  position: relative;
  flex-shrink: 0;
  box-sizing: border-box;
}

.pj-shirt__sleeve {
  position: absolute;
  box-sizing: border-box;
  background: var(--pj-fill);
  border: 2rpx solid var(--pj-stroke);
}

.pj-shirt__sleeve--left {
  transform: rotate(-30deg);
}

.pj-shirt__sleeve--right {
  transform: rotate(30deg);
}

.pj-shirt__torso {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  box-sizing: border-box;
  background: var(--pj-fill);
  border: 2rpx solid var(--pj-stroke);
}

.pj-shirt__join {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  background: var(--pj-fill);
}

.pj-shirt__collar {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  box-sizing: border-box;
  background: var(--pj-detail);
  border-bottom: 2rpx solid var(--pj-stroke);
  border-left: 2rpx solid var(--pj-stroke);
  border-right: 2rpx solid var(--pj-stroke);
}

.pj-shirt--sm {
  width: 34rpx;
  height: 30rpx;
}
.pj-shirt--sm .pj-shirt__sleeve { top: 3rpx; width: 10rpx; height: 13rpx; border-radius: 3rpx; }
.pj-shirt--sm .pj-shirt__sleeve--left { left: 2rpx; }
.pj-shirt--sm .pj-shirt__sleeve--right { right: 2rpx; }
.pj-shirt--sm .pj-shirt__torso { top: 2rpx; width: 19rpx; height: 27rpx; border-radius: 4rpx 4rpx 3rpx 3rpx; }
.pj-shirt--sm .pj-shirt__join { top: 4rpx; width: 21rpx; height: 10rpx; border-radius: 3rpx; }
.pj-shirt--sm .pj-shirt__collar { top: 2rpx; width: 9rpx; height: 5rpx; border-radius: 0 0 6rpx 6rpx; }

.pj-shirt--md {
  width: 52rpx;
  height: 46rpx;
}
.pj-shirt--md .pj-shirt__sleeve { top: 5rpx; width: 16rpx; height: 20rpx; border-radius: 4rpx; }
.pj-shirt--md .pj-shirt__sleeve--left { left: 3rpx; }
.pj-shirt--md .pj-shirt__sleeve--right { right: 3rpx; }
.pj-shirt--md .pj-shirt__torso { top: 3rpx; width: 30rpx; height: 42rpx; border-radius: 6rpx 6rpx 4rpx 4rpx; }
.pj-shirt--md .pj-shirt__join { top: 6rpx; width: 32rpx; height: 15rpx; border-radius: 4rpx; }
.pj-shirt--md .pj-shirt__collar { top: 3rpx; width: 14rpx; height: 8rpx; border-radius: 0 0 8rpx 8rpx; }
</style>
