<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { DAY_MS, beijingDateKey, beijingDateParts, beijingStartOfDay, formatTimeLabel,
  formatWeekdayLabel, mergeBeijingDate, mergeBeijingTime, pad } from "@/utils/datetime";
import type { DailyWeatherDisplay } from "@/utils/weatherDisplay";

// 比赛日期与起止时间：日期走近 7 日横滑卡 + 更多日期 picker，时间走两个 time picker。
// 日期变更时同步保持已选的开始/结束钟点。
const props = defineProps<{
  holdingDate: number;
  matchEndTime: number;
  timeValidMessage?: string;
  compact?: boolean;
  weatherByDate?: Readonly<Record<string, DailyWeatherDisplay>>;
}>();

const emit = defineEmits<{
  (event: "update:holdingDate", value: number): void;
  (event: "update:matchEndTime", value: number): void;
}>();

function displayTimeLabel(value: number) {
  return value ? formatTimeLabel(value) : "";
}

function formatPickerDateValue(value: number) {
  return beijingDateKey(value || Date.now());
}

function formatPickerTimeValue(value: number) {
  return formatTimeLabel(value || Date.now());
}

function mergeDate(baseValue: number, pickerValue: string) {
  return mergeBeijingDate(baseValue, pickerValue);
}

function mergeTime(baseValue: number, pickerValue: string, fallbackBase: number) {
  return mergeBeijingTime(baseValue || fallbackBase, pickerValue);
}

function buildRecentDateOptions() {
  const today = beijingStartOfDay();
  return Array.from({ length: 7 }, (_, index) => {
    const timestamp = today + index * DAY_MS;
    const date = beijingDateParts(timestamp);
    return {
      value: timestamp,
      topLabel: index === 0 ? "今天" : formatWeekdayLabel(timestamp),
      dayLabel: pad(date.day),
      monthLabel: `${pad(date.month)}月`,
      pickerValue: beijingDateKey(timestamp),
    };
  });
}

const recentDateOptions = computed(() => buildRecentDateOptions());
const hasAnyWeather = computed(() => {
  // #ifdef MP-WEIXIN
  return recentDateOptions.value.some((option) => Boolean(props.weatherByDate?.[option.pickerValue]));
  // #endif
  // #ifndef MP-WEIXIN
  return false;
  // #endif
});
const selectedDateValue = computed(() => formatPickerDateValue(props.holdingDate));
const selectedOutsideRecent = computed(() => {
  let outside = false;
  // #ifdef MP-WEIXIN
  outside = Boolean(props.holdingDate)
    && !recentDateOptions.value.some((option) => option.pickerValue === selectedDateValue.value);
  // #endif
  return outside;
});
const moreDateLabel = computed(() => selectedOutsideRecent.value ? formatMoreDateLabel(props.holdingDate) : "更多日期");

function formatMoreDateLabel(value: number) {
  const date = beijingDateParts(value);
  const monthDay = `${date.month}月${date.day}日`;
  return date.year === beijingDateParts(Date.now()).year ? monthDay : `${date.year}年${monthDay}`;
}

function dateOptionId(pickerValue: string) {
  return `date-option-${pickerValue}`;
}

// 一屏至少能完整显示的日期卡数量；更靠后的选中项需要滚入视野。
const FULLY_VISIBLE_DATE_COUNT = 4;
const dateScrollAnchor = ref("");
let tappedDateValue = "";

// #ifdef MP-WEIXIN
// 回填或日历选择时把选中卡滚入视野；点按的卡已经可见，不移动列表。
watch(selectedDateValue, (value) => {
  if (value === tappedDateValue) {
    tappedDateValue = "";
    return;
  }
  const options = recentDateOptions.value;
  const index = options.findIndex((option) => option.pickerValue === value);
  if (index < 0) return;
  const target = index >= FULLY_VISIBLE_DATE_COUNT ? options[index] : options[0];
  dateScrollAnchor.value = dateOptionId(target.pickerValue);
}, { immediate: true });
// #endif

function syncDate(nextDateTimestamp: number) {
  const nextHoldingDate = mergeTime(nextDateTimestamp, formatPickerTimeValue(props.holdingDate), Date.now());
  const nextMatchEndTime = mergeTime(nextDateTimestamp, formatPickerTimeValue(props.matchEndTime), Date.now());
  emit("update:holdingDate", nextHoldingDate);
  emit("update:matchEndTime", nextMatchEndTime);
}

function handleSelectDateOption(timestamp: number) {
  const pickerValue = beijingDateKey(timestamp);
  tappedDateValue = pickerValue === selectedDateValue.value ? "" : pickerValue;
  syncDate(timestamp);
}

function handleDatePickerChange(event: Event) {
  const detail = event as Event & { detail?: { value?: string } };
  const nextValue = detail.detail?.value;
  if (!nextValue) return;
  syncDate(mergeDate(props.holdingDate, nextValue));
}

function handleMatchStartTimeChange(event: Event) {
  const detail = event as Event & { detail?: { value?: string } };
  const nextValue = detail.detail?.value;
  if (!nextValue) return;
  emit("update:holdingDate", mergeTime(props.holdingDate, nextValue, props.holdingDate));
}

function handleMatchEndTimeChange(event: Event) {
  const detail = event as Event & { detail?: { value?: string } };
  const nextValue = detail.detail?.value;
  if (!nextValue) return;
  emit("update:matchEndTime", mergeTime(props.matchEndTime, nextValue, props.holdingDate));
}
</script>

<template>
  <view :class="['match-schedule-fields', { 'match-schedule-fields--compact': compact }]">
    <view class="date-head">
      <text class="date-head-title">比赛日期 · 北京时间</text>
      <picker mode="date" :value="selectedDateValue" @change="handleDatePickerChange">
        <view :class="['date-more-link', selectedOutsideRecent ? 'date-more-link--active' : '']">{{ moreDateLabel }}</view>
      </picker>
    </view>

    <scroll-view class="date-option-scroll" scroll-x scroll-with-animation :scroll-into-view="dateScrollAnchor">
      <view class="date-option-row">
        <view
          v-for="option in recentDateOptions"
          :id="dateOptionId(option.pickerValue)"
          :key="option.pickerValue"
          :class="[
            'date-option-card',
            selectedDateValue === option.pickerValue ? 'date-option-active' : '',
            hasAnyWeather ? 'date-option-card--with-weather' : '',
          ]"
          hover-class="date-option-card--pressed"
          :hover-stay-time="100"
          @tap="handleSelectDateOption(option.value)"
        >
          <text class="date-option-top">{{ option.topLabel }}</text>
          <text class="date-option-day">{{ option.dayLabel }}</text>
          <text class="date-option-month">{{ option.monthLabel }}</text>
          <!-- #ifdef MP-WEIXIN -->
          <view v-if="weatherByDate?.[option.pickerValue]" class="date-option-weather">
            <image
              class="date-option-weather-icon"
              :src="selectedDateValue === option.pickerValue
                ? weatherByDate[option.pickerValue].activeIconSrc
                : weatherByDate[option.pickerValue].iconSrc"
              mode="aspectFit"
              aria-hidden="true"
            />
            <text class="date-option-weather-temp">{{ weatherByDate[option.pickerValue].tempText }}</text>
          </view>
          <!-- #endif -->
        </view>
      </view>
    </scroll-view>

    <view class="time-tile-grid">
      <picker mode="time" :value="formatPickerTimeValue(holdingDate)" @change="handleMatchStartTimeChange">
        <view class="time-tile">
          <text class="time-tile-label">开始时间</text>
          <view class="time-tile-value-row">
            <text :class="['time-tile-value', !holdingDate ? 'time-tile-value-placeholder' : '']">
              {{ displayTimeLabel(holdingDate) || "选择时间" }}
            </text>
            <view class="time-tile-edit" aria-label="修改时间"><view class="time-tile-edit-pencil" /></view>
          </view>
        </view>
      </picker>

      <picker mode="time" :value="formatPickerTimeValue(matchEndTime)" @change="handleMatchEndTimeChange">
        <view class="time-tile">
          <text class="time-tile-label">结束时间</text>
          <view class="time-tile-value-row">
            <text :class="['time-tile-value', !matchEndTime ? 'time-tile-value-placeholder' : '']">
              {{ displayTimeLabel(matchEndTime) || "选择时间" }}
            </text>
            <view class="time-tile-edit" aria-label="修改时间"><view class="time-tile-edit-pencil" /></view>
          </view>
        </view>
      </picker>
    </view>

    <view v-if="timeValidMessage" class="form-error">
      {{ timeValidMessage }}
    </view>
  </view>
</template>

<style scoped>
.date-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 26rpx;
}

.date-head-title {
  color: var(--ui-color-text);
  font-size: 24rpx;
  font-weight: 600;
}

.date-more-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 56rpx;
  padding: 0 20rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  color: var(--ui-color-text);
  font-size: 22rpx;
  font-weight: 500;
}

.date-option-scroll {
  margin-top: 18rpx;
  white-space: nowrap;
}

.date-option-row {
  display: inline-flex;
  gap: 14rpx;
  padding-right: 4rpx;
}

.date-option-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 132rpx;
  min-height: 164rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  box-sizing: border-box;
  transition: transform var(--ui-motion-press-duration) var(--ui-motion-ease-out), background-color var(--ui-motion-switch-duration) var(--ui-motion-ease-out), border-color var(--ui-motion-switch-duration) var(--ui-motion-ease-out);
}

.date-option-card--pressed {
  transform: scale(0.98);
}

.date-option-active {
  border-color: var(--ui-color-accent);
  background: var(--ui-color-accent-soft);
}

.date-option-top {
  color: var(--ui-color-text-muted);
  font-size: 24rpx;
  font-weight: 500;
  line-height: 1.2;
}

.date-option-day {
  margin-top: 10rpx;
  color: var(--ui-color-text);
  font-size: 56rpx;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.date-option-month {
  margin-top: 8rpx;
  color: var(--ui-color-text-muted);
  font-size: 20rpx;
  font-weight: 400;
}

.date-option-active .date-option-top,
.date-option-active .date-option-month {
  color: var(--ui-color-text);
}

.time-tile-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 22rpx;
}

.time-tile {
  width: 100%;
  min-height: 108rpx;
  padding: 18rpx 22rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-surface);
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: 18rpx;
}

.time-tile-label {
  display: block;
  color: var(--ui-color-text);
  font-size: 26rpx;
  font-weight: 500;
  line-height: 1.25;
}

.time-tile-value-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.time-tile-value {
  min-width: 0;
  flex: 1;
  color: var(--ui-color-text);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.time-tile-value-placeholder {
  color: var(--ui-color-text-disabled);
}

.time-tile-edit {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36rpx;
  height: 36rpx;
  color: var(--ui-color-text-muted);
}
.time-tile-edit-pencil {
  position: relative;
  width: 12rpx;
  height: 28rpx;
  border: 3rpx solid currentColor;
  border-radius: 3rpx 3rpx 0 0;
  box-sizing: border-box;
  transform: rotate(45deg);
}
.time-tile-edit-pencil::before {
  content: "";
  position: absolute;
  top: 3rpx;
  left: 0;
  right: 0;
  border-top: 2rpx solid currentColor;
}
.time-tile-edit-pencil::after {
  content: "";
  position: absolute;
  bottom: -9rpx;
  left: -3rpx;
  width: 0;
  height: 0;
  border-left: 6rpx solid transparent;
  border-right: 6rpx solid transparent;
  border-top: 7rpx solid currentColor;
}

.form-error {
  margin-top: 16rpx;
  color: var(--ui-color-danger);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1.45;
}

.match-schedule-fields--compact .date-head { margin-top: 22rpx; }
.match-schedule-fields--compact .date-head-title { font-size: 23rpx; }
.match-schedule-fields--compact .date-more-link { height: 48rpx; padding: 0 16rpx; }
.match-schedule-fields--compact .date-option-scroll { margin-top: 14rpx; }
.match-schedule-fields--compact .date-option-row { gap: 10rpx; }
.match-schedule-fields--compact .date-option-card { width: 114rpx; min-height: 136rpx; }
.match-schedule-fields--compact .date-option-top { font-size: 21rpx; }
.match-schedule-fields--compact .date-option-day { margin-top: 6rpx; font-size: 46rpx; }
.match-schedule-fields--compact .date-option-month { margin-top: 5rpx; font-size: 19rpx; }
.match-schedule-fields--compact .time-tile-grid { gap: 12rpx; margin-top: 18rpx; }
.match-schedule-fields--compact .time-tile {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12rpx;
  min-height: 88rpx;
  padding: 14rpx 18rpx;
}
.match-schedule-fields--compact .time-tile-label { font-size: 23rpx; }
.match-schedule-fields--compact .time-tile-value-row { flex: 0 0 auto; gap: 12rpx; }
.match-schedule-fields--compact .time-tile-value { font-size: 27rpx; }


/* #ifdef MP-WEIXIN */
.date-head { gap: var(--ui-space-4); margin-top: var(--ui-section-gap); }
.date-head-title { font-size: var(--ui-text-label); font-weight: var(--ui-font-weight-heading); }
.date-more-link { min-height: var(--ui-control-min-height); padding: 0 var(--ui-space-4); border: var(--ui-input-border); background: var(--ui-color-surface); font-size: var(--ui-text-sm); }
.date-more-link--active { border-color: var(--ui-color-accent); background: var(--ui-color-accent); color: var(--ui-color-accent-fg); font-weight: var(--ui-font-weight-heading); }
.date-option-scroll { margin-top: var(--ui-space-4); }
.date-option-row { gap: var(--ui-space-3); }
.date-option-card { width: var(--ui-schedule-date-width); min-height: var(--ui-schedule-date-min-height); padding: var(--ui-space-4) var(--ui-space-3); border: var(--ui-input-border); border-radius: var(--ui-control-radius); background: var(--ui-color-surface); box-shadow: var(--ui-panel-shadow); }
/* 主题色只表达“已选中”：未选中与时间输入保持中性，选中为实色底配高对比反色字。 */
.date-option-active { border-color: var(--ui-color-accent); background: var(--ui-color-accent); color: var(--ui-color-accent-fg); }
.date-option-active .date-option-top,
.date-option-active .date-option-day,
.date-option-active .date-option-month,
.date-option-active .date-option-weather-temp { color: var(--ui-color-accent-fg); }
.date-option-top { font-size: var(--ui-text-body); font-weight: var(--ui-font-weight-medium); }
.date-option-day { margin-top: var(--ui-space-3); font-size: var(--ui-schedule-date-font-size); font-weight: var(--ui-font-weight-heading); }
.date-option-month { margin-top: var(--ui-space-2); font-size: var(--ui-text-xs); }
.date-option-card--with-weather { padding: 14rpx 8rpx; }
.date-option-weather { display: flex; align-items: center; justify-content: center; gap: 4rpx; margin-top: 10rpx; }
.date-option-weather-icon { display: block; width: 24rpx; height: 24rpx; flex-shrink: 0; }
.date-option-weather-temp { color: var(--ui-color-text-secondary); font-size: 20rpx; font-weight: 500; line-height: 1.1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.match-schedule-fields--compact .date-option-weather { margin-top: 8rpx; gap: 3rpx; }
.match-schedule-fields--compact .date-option-weather-icon { width: 22rpx; height: 22rpx; }
.match-schedule-fields--compact .date-option-weather-temp { font-size: 18rpx; }
.time-tile-grid { gap: var(--ui-space-4); margin-top: var(--ui-space-5); }
.time-tile { min-height: var(--ui-schedule-time-min-height); padding: var(--ui-space-4) var(--ui-space-5); gap: var(--ui-space-4); border: var(--ui-input-border); background: var(--ui-color-surface); }
.time-tile-label { font-size: var(--ui-text-label); font-weight: var(--ui-font-weight-medium); line-height: var(--ui-line-height-tight); }
.time-tile-value-row { gap: var(--ui-space-3); }
.time-tile-value { font-size: var(--ui-text-subtitle); font-weight: var(--ui-font-weight-heading); line-height: var(--ui-line-height-tight); }
.time-tile-edit { width: var(--ui-icon-lg); height: var(--ui-icon-lg); }
.form-error { margin-top: var(--ui-space-4); font-size: var(--ui-text-sm); font-weight: var(--ui-font-weight-medium); line-height: var(--ui-line-height-compact); }
.match-schedule-fields--compact .date-head { margin-top: var(--ui-space-5); }
.match-schedule-fields--compact .date-head-title { font-size: var(--ui-text-body); }
.match-schedule-fields--compact .date-more-link { height: auto; padding: 0 var(--ui-space-4); }
.match-schedule-fields--compact .date-option-scroll { margin-top: var(--ui-space-3); }
.match-schedule-fields--compact .date-option-row { gap: var(--ui-space-3); }
.match-schedule-fields--compact .date-option-card { width: var(--ui-schedule-date-width-compact); min-height: var(--ui-schedule-date-min-height-compact); }
.match-schedule-fields--compact .date-option-top { font-size: var(--ui-text-sm); }
.match-schedule-fields--compact .date-option-day { margin-top: var(--ui-space-2); font-size: var(--ui-text-stat); }
.match-schedule-fields--compact .date-option-month { margin-top: var(--ui-space-1); font-size: var(--ui-text-xs); }
.match-schedule-fields--compact .time-tile-grid { gap: var(--ui-space-3); margin-top: var(--ui-space-4); }
.match-schedule-fields--compact .time-tile { gap: var(--ui-space-3); min-height: var(--ui-button-height-md); padding: var(--ui-space-3) var(--ui-space-4); }
.match-schedule-fields--compact .time-tile-label { font-size: var(--ui-text-body); }
.match-schedule-fields--compact .time-tile-value-row { gap: var(--ui-space-3); }
.match-schedule-fields--compact .time-tile-value { font-size: var(--ui-text-subtitle); }
/* #endif */

/* H5 减少动态效果：日期卡直接切换选中态，无缩放位移。 */
@media (prefers-reduced-motion: reduce) {
  .date-option-card {
    transition: none;
  }

  .date-option-card--pressed {
    transform: none;
  }
}
</style>
