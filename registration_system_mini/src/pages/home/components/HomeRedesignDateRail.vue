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

const hasAnyWeather = computed(() => props.days.some((day) => !!day.weather));

function isChipActive(day: HomeRedesignDateOption, idx: number): boolean {
  if (props.selectedKey === "all") return idx === 0;
  return props.selectedKey === day.key;
}

function dayAriaLabel(day: HomeRedesignDateOption): string {
  if (day.weather) {
    return `${day.top} ${day.day} ${day.weather.label} ${day.weather.tempText}`;
  }
  return `${day.top} ${day.day}`;
}
</script>

<template>
  <view class="date-rail-wrap">
    <scroll-view class="date-rail-scroll" scroll-x :show-scrollbar="false" enhanced>
      <view class="date-rail">
        <view
          v-for="(day, idx) in days"
          :key="day.key"
          class="date-chip"
          :class="{
            'date-chip--active': isChipActive(day, idx),
            'date-chip--with-weather': hasAnyWeather,
          }"
          hover-class="date-chip--pressed"
          :hover-stay-time="100"
          role="button"
          :aria-label="dayAriaLabel(day)"
          @tap="emit('select', day.key)"
        >
          <text class="date-chip__top">{{ day.top }}</text>
          <text class="date-chip__day">{{ day.day }}</text>
          <view v-if="day.weather" class="date-chip__weather">
            <image
              class="date-chip__weather-icon"
              :src="isChipActive(day, idx) ? day.weather.activeIconSrc : day.weather.iconSrc"
              mode="aspectFit"
              aria-hidden="true"
            />
            <text
              class="date-chip__temp"
              :class="{ 'date-chip__temp--active': isChipActive(day, idx) }"
            >
              {{ day.weather.tempText }}
            </text>
          </view>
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

.date-chip--with-weather {
  gap: 6rpx;
  padding: 14rpx 6rpx 14rpx;
}

.date-chip--pressed {
  opacity: 0.78;
}

.date-chip--active {
  background: #16b954;
  color: #ffffff;
  box-shadow: 0 12rpx 28rpx rgba(22, 185, 84, 0.28);
}

.date-chip__top {
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.1;
}

.date-chip__day {
  font-size: 25rpx;
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.date-chip__weather {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  margin-top: 6rpx;
}

.date-chip__weather-icon {
  display: block;
  width: 28rpx;
  height: 28rpx;
  flex-shrink: 0;
}

.date-chip__temp {
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.1;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.date-chip__temp--active {
  color: rgba(255, 255, 255, 0.92);
}

.date-chip__dot {
  width: 9rpx;
  height: 9rpx;
  margin-top: 2rpx;
  border-radius: 999rpx;
  background: #16b954;
}

.date-chip__dot--empty {
  opacity: 0;
}

.date-chip__dot--active {
  background: rgba(255, 255, 255, 0.92);
}
</style>
