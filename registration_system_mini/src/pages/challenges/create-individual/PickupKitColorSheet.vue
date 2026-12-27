<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { KIT_COLOR_OPTIONS, findKitColorName, normalizeKitColorHex } from "@/utils/kitColors";
import { PICKUP_KIT_PRESETS } from "./pickupCreateState";
import PickupJerseyIcon from "./PickupJerseyIcon.vue";

const props = defineProps<{
  visible: boolean;
  colorA: string;
  colorB: string;
  themeStyle?: string;
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "confirm", payload: { colorA: string; colorB: string }): void;
}>();

const activeSlot = ref<"A" | "B">("A");
const draftA = ref("");
const draftB = ref("");

watch(
  () => props.visible,
  (open) => {
    if (!open) return;
    activeSlot.value = "A";
    draftA.value = normalizeKitColorHex(props.colorA);
    draftB.value = normalizeKitColorHex(props.colorB);
  },
);

const labelA = computed(() => findKitColorName(draftA.value) || "点击选色");
const labelB = computed(() => findKitColorName(draftB.value) || "点击选色");
const activeColor = computed(() => (activeSlot.value === "A" ? draftA.value : draftB.value));
const isSameColorWarning = computed(() => Boolean(draftA.value && draftB.value && draftA.value === draftB.value));

function isPresetActive(colorA: string, colorB: string): boolean {
  return draftA.value === colorA && draftB.value === colorB;
}

function applyPreset(colorA: string, colorB: string) {
  draftA.value = colorA;
  draftB.value = colorB;
}

function selectColor(hex: string) {
  if (activeSlot.value === "A") {
    draftA.value = hex;
    if (!draftB.value) activeSlot.value = "B";
  } else {
    draftB.value = hex;
  }
}

function handleClear() {
  draftA.value = "";
  draftB.value = "";
  activeSlot.value = "A";
}

function handleConfirm() {
  emit("confirm", { colorA: draftA.value, colorB: draftB.value });
  emit("close");
}
</script>

<template>
  <wd-root-portal v-if="visible">
    <view class="app-theme-scope kit-mask" :style="themeStyle" @tap="emit('close')" @touchmove.stop.prevent>
      <view class="kit-sheet" @tap.stop>
        <view class="kit-sheet__head">
          <text class="kit-sheet__title">球服颜色（两队区分）</text>
          <view class="kit-sheet__close" hover-class="kit-pressed" @tap="emit('close')">
            <text class="kit-sheet__close-x">✕</text>
          </view>
        </view>

        <view class="kit-slots">
          <view
            class="kit-slot"
            :class="{ 'kit-slot--active': activeSlot === 'A' }"
            hover-class="kit-pressed"
            @tap="activeSlot = 'A'"
          >
            <PickupJerseyIcon :color="draftA" size="md" />
            <view class="kit-slot__copy">
              <text class="kit-slot__name">球服一</text>
              <text class="kit-slot__val">{{ labelA }}</text>
            </view>
          </view>

          <view
            class="kit-slot"
            :class="{ 'kit-slot--active': activeSlot === 'B' }"
            hover-class="kit-pressed"
            @tap="activeSlot = 'B'"
          >
            <PickupJerseyIcon :color="draftB" size="md" />
            <view class="kit-slot__copy">
              <text class="kit-slot__name">球服二</text>
              <text class="kit-slot__val">{{ labelB }}</text>
            </view>
          </view>
        </view>

        <view class="kit-presets">
          <view
            v-for="preset in PICKUP_KIT_PRESETS"
            :key="preset.label"
            class="kit-preset"
            :class="{ 'kit-preset--active': isPresetActive(preset.colorA, preset.colorB) }"
            hover-class="kit-pressed"
            @tap="applyPreset(preset.colorA, preset.colorB)"
          >
            <text>{{ preset.label }}</text>
          </view>
        </view>

        <view class="kit-palette">
          <view
            v-for="option in KIT_COLOR_OPTIONS"
            :key="option.value"
            class="kit-swatch"
            :class="{ 'kit-swatch--active': activeColor === option.value }"
            hover-class="kit-pressed"
            @tap="selectColor(option.value)"
          >
            <view class="kit-swatch__dot" :style="{ backgroundColor: option.value }" />
            <text class="kit-swatch__label">{{ option.shortName }}</text>
          </view>
        </view>

        <text v-if="isSameColorWarning" class="kit-warn">两队颜色相同，建议选区分明显的两种颜色</text>

        <view class="kit-clear-row">
          <text class="kit-clear" @tap="handleClear">暂不指定（清除颜色）</text>
        </view>

        <view class="kit-confirm-btn" hover-class="kit-pressed" @tap="handleConfirm">
          <text class="kit-confirm-btn__text">完成</text>
        </view>
      </view>
    </view>
  </wd-root-portal>
</template>

<style scoped>
.kit-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  background: rgba(3, 27, 32, 0.42);
}

.kit-sheet {
  width: 100%;
  padding: 36rpx 36rpx calc(36rpx + env(safe-area-inset-bottom));
  border-radius: 44rpx 44rpx 0 0;
  background: #ffffff;
  box-sizing: border-box;
}

.kit-sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.kit-sheet__title {
  color: #142035;
  font-size: 34rpx;
  font-weight: 700;
}

.kit-sheet__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56rpx;
  height: 56rpx;
  border-radius: 999rpx;
  background: #f3f5f8;
}

.kit-sheet__close-x {
  color: #69768a;
  font-size: 26rpx;
  line-height: 1;
}

.kit-slots {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
  margin-bottom: 24rpx;
}

.kit-slot {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 22rpx 24rpx;
  border: 3rpx solid transparent;
  border-radius: 24rpx;
  background: #f5f7fa;
  box-sizing: border-box;
}

.kit-slot--active {
  border-color: #16b954;
  background: #e8f8ee;
}

.kit-slot__copy {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.kit-slot__name {
  color: #142035;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1.25;
}

.kit-slot__val {
  color: #69768a;
  font-size: 23rpx;
  line-height: 1.25;
}

.kit-presets {
  display: flex;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.kit-preset {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 58rpx;
  border-radius: 16rpx;
  background: #f4f5f8;
  color: #4b5667;
  font-size: 24rpx;
  font-weight: 500;
}

.kit-preset--active {
  background: #e8f8ee;
  color: #087736;
  font-weight: 600;
  box-shadow: inset 0 0 0 2rpx rgba(20, 185, 87, 0.2);
}

.kit-palette {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 20rpx 10rpx;
  padding: 8rpx 0 12rpx;
}

.kit-swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.kit-swatch__dot {
  width: 60rpx;
  height: 60rpx;
  border-radius: 999rpx;
  border: 2rpx solid rgba(15, 23, 42, 0.16);
  box-sizing: border-box;
}

.kit-swatch--active .kit-swatch__dot {
  box-shadow: 0 0 0 4rpx #ffffff, 0 0 0 8rpx #16b954;
}

.kit-swatch__label {
  color: #69768a;
  font-size: 22rpx;
  line-height: 1.2;
  white-space: nowrap;
}

.kit-swatch--active .kit-swatch__label {
  color: #087736;
  font-weight: 700;
}

.kit-warn {
  display: block;
  margin-top: 12rpx;
  color: #b45309;
  font-size: 24rpx;
  line-height: 1.4;
}

.kit-clear-row {
  margin-top: 14rpx;
  margin-bottom: 24rpx;
}

.kit-clear {
  color: #087736;
  font-size: 26rpx;
  font-weight: 500;
}

.kit-confirm-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 90rpx;
  border-radius: 999rpx;
  background: #16b954;
}

.kit-confirm-btn__text {
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
}

.kit-pressed {
  opacity: 0.76;
}
</style>
