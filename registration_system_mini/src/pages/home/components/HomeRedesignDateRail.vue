<script setup lang="ts">
import { computed } from "vue";
import type { HomeRedesignDateOption } from "../homeRedesignState";

const props = defineProps<{
  days: HomeRedesignDateOption[];
  selectedKey: string;
}>();

const emit = defineEmits<{
  (event: "select", key: string): void;
}>();

function isChipActive(day: HomeRedesignDateOption, idx: number): boolean {
  if (props.selectedKey === "all") return idx === 0;
  return props.selectedKey === day.key;
}

const thumbStyle = computed(() => {
  const total = Math.max(props.days.length, 1);
  const idx = props.selectedKey === "all"
    ? 0
    : Math.max(0, props.days.findIndex((item) => item.key === props.selectedKey));
  const maxOffset = 66; // 100% - 34% thumb width
  const left = total > 1 ? Math.round((idx / (total - 1)) * maxOffset) : 0;
  return { marginLeft: `${left}%` };
});
</script>

<template>
  <view class="date-rail-wrap">
    <scroll-view class="date-rail-scroll" scroll-x :show-scrollbar="false" enhanced>
      <view class="date-rail">
        <view
          v-for="(day, idx) in days"
          :key="day.key"
          class="date-chip"
          :class="{ 'date-chip--active': isChipActive(day, idx) }"
          hover-class="date-chip--pressed"
          :hover-stay-time="100"
          role="button"
          :aria-label="`${day.top} ${day.day}`"
          @tap="emit('select', day.key)"
        >
          <text class="date-chip__top">{{ day.top }}</text>
          <text class="date-chip__day">{{ day.day }}</text>
          <view
            class="date-chip__dot"
            :class="{
              'date-chip__dot--empty': !day.hasMatch,
              'date-chip__dot--active': isChipActive(day, idx),
            }"
          />
        </view>
      </view>
    </scroll-view>
    <view class="date-rail-track" aria-hidden="true">
      <view class="date-rail-track__thumb" :style="thumbStyle" />
    </view>
  </view>
</template>

<style scoped>
.date-rail-wrap {
  padding: 28rpx 0 8rpx;
}

.date-rail-scroll {
  width: 100%;
  white-space: nowrap;
}

.date-rail {
  display: inline-flex;
  align-items: stretch;
  gap: 8rpx;
  padding-bottom: 12rpx;
}

.date-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  flex-shrink: 0;
  width: 112rpx;
  padding: 16rpx 8rpx 18rpx;
  border-radius: 26rpx;
  background: transparent;
  color: #1b2234;
  box-sizing: border-box;
  transition: background-color 160ms ease, opacity 100ms ease;
}

.date-chip--pressed {
  opacity: 0.78;
}

.date-chip--active {
  background: linear-gradient(180deg, #5e6cf8 0%, #5260f0 100%);
  color: #ffffff;
  box-shadow: 0 12rpx 28rpx rgba(88, 102, 246, 0.28);
}

.date-chip__top {
  font-size: 25rpx;
  font-weight: 600;
  line-height: 1.1;
}

.date-chip__day {
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.date-chip__dot {
  width: 9rpx;
  height: 9rpx;
  margin-top: 2rpx;
  border-radius: 999rpx;
  background: #5b6cf9;
}

.date-chip__dot--empty {
  opacity: 0;
}

.date-chip__dot--active {
  background: rgba(255, 255, 255, 0.92);
}

.date-rail-track {
  height: 10rpx;
  margin: 4rpx 4rpx 0;
  border-radius: 999rpx;
  background: #e8ecf4;
  overflow: hidden;
}

.date-rail-track__thumb {
  width: 34%;
  height: 100%;
  border-radius: 999rpx;
  background: #d5dce9;
  transition: margin-left 180ms cubic-bezier(0.33, 0, 0.2, 1);
}
</style>
