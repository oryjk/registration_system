<script setup lang="ts">
// #ifdef MP-WEIXIN
import { computed } from "vue";
import DateWeatherRail, { type DateWeatherRailItem } from "@/components/DateWeatherRail.vue";
import { buildHallDateRailOptions } from "../hallMatchState";
// #endif
import type { DailyWeatherDisplay } from "@/utils/weatherDisplay";
import type { HallCalendarDay } from "../hallMatchState";

const props = defineProps<{
  days: HallCalendarDay[];
  selectedKey: string;
  weatherByDate?: Readonly<Record<string, DailyWeatherDisplay>>;
  matchDateKeys?: readonly string[];
}>();

const emit = defineEmits<{
  (event: "select", key: string): void;
}>();

// #ifdef MP-WEIXIN
const railItems = computed<DateWeatherRailItem[]>(() =>
  buildHallDateRailOptions({
    days: props.days,
    weatherByDate: props.weatherByDate,
    matchDateKeys: props.matchDateKeys,
  }),
);
// #endif
</script>

<template>
  <!-- #ifdef MP-WEIXIN -->
  <DateWeatherRail
    :items="railItems"
    :active-key="selectedKey"
    embedded
    @select="emit('select', $event)"
  />
  <!-- #endif -->
  <!-- #ifndef MP-WEIXIN -->
  <scroll-view class="hall-calendar" scroll-x :show-scrollbar="false">
    <view class="hall-calendar-track">
      <view
        :class="['hall-calendar-item', 'ui-subtle-control', selectedKey === '' ? 'hall-calendar-item-active' : '']"
        @tap="emit('select', '')"
      >
        <text class="hall-calendar-badge">全部</text>
        <text class="hall-calendar-day">不限</text>
      </view>
      <view
        v-for="day in days"
        :key="day.key"
        :class="['hall-calendar-item', 'ui-subtle-control', selectedKey === day.key ? 'hall-calendar-item-active' : '']"
        @tap="emit('select', day.key)"
      >
        <text class="hall-calendar-badge">{{ day.badgeLabel }}</text>
        <text class="hall-calendar-day">{{ day.dayNumber }}</text>
      </view>
    </view>
  </scroll-view>
  <!-- #endif -->
</template>

<style scoped>
/* #ifndef MP-WEIXIN */
@import "@/styles/list-surfaces.css";
.hall-calendar {
  width: 100%;
  white-space: nowrap;
}

.hall-calendar-track {
  display: inline-flex;
  gap: 14rpx;
  padding: 4rpx;
}

.hall-calendar-item {
  display: flex;
  width: 104rpx;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  padding: 14rpx 0;
  border: 2rpx solid var(--ui-color-line);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  box-sizing: border-box;
  transition: background-color var(--ui-motion-switch-duration) var(--ui-motion-ease-out), color var(--ui-motion-switch-duration) var(--ui-motion-ease-out), border-color var(--ui-motion-switch-duration) var(--ui-motion-ease-out);
}

.hall-calendar-item-active {
  border-color: var(--ui-color-text);
  background: var(--ui-color-text);
}

.hall-calendar-badge {
  font-size: 20rpx;
  font-weight: 400;
  color: var(--ui-color-text-muted);
}

.hall-calendar-item-active .hall-calendar-badge {
  color: var(--ui-color-accent-soft);
}

.hall-calendar-day {
  font-size: 34rpx;
  font-weight: 600;
  color: var(--ui-color-text);
  font-variant-numeric: tabular-nums;
}

.hall-calendar-item-active .hall-calendar-day {
  color: var(--ui-color-text-inverse);
}
/* #endif */
</style>
