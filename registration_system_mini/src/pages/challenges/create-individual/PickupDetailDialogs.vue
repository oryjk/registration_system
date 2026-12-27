<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { formatTimeLabel } from "@/utils/datetime";
import {
  PICKUP_DURATION_PRESETS,
  PICKUP_NOTE_TAGS,
  formatMinutesToClock,
  type PickupPreviewKitItem,
} from "./pickupCreateState";
import PickupJerseyIcon from "./PickupJerseyIcon.vue";

export type PickupDialogKind = "title" | "time" | "format" | "limit" | "note" | "preview" | null;

export interface PickupPreviewRow {
  label: string;
  value: string;
  kits?: PickupPreviewKitItem[];
}

const props = defineProps<{
  kind: PickupDialogKind;
  themeStyle?: string;
  titleValue: string;
  autoTitle: string;
  holdingDate: number;
  matchEndTime: number;
  playersPerTeam: number;
  maxPlayers: number;
  minPlayers: number;
  noteValue: string;
  previewTitle: string;
  previewRows: PickupPreviewRow[];
  previewActionLabel?: string;
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "saveTitle", value: string): void;
  (event: "saveTime", payload: { startClock: string; endClock: string }): void;
  (event: "saveFormat", value: number): void;
  (event: "saveLimit", value: number): void;
  (event: "saveNote", value: string): void;
  (event: "confirmPreview"): void;
}>();

const draftText = ref("");
const draftStartClock = ref("20:00");
const draftEndClock = ref("22:00");
const errorText = ref("");

watch(
  () => props.kind,
  (next) => {
    errorText.value = "";
    if (next === "title") {
      draftText.value = props.titleValue || props.autoTitle;
    } else if (next === "time") {
      draftStartClock.value = formatTimeLabel(props.holdingDate);
      draftEndClock.value = formatTimeLabel(props.matchEndTime);
    } else if (next === "format") {
      draftText.value = String(props.playersPerTeam);
    } else if (next === "limit") {
      draftText.value = String(props.maxPlayers);
    } else if (next === "note") {
      draftText.value = props.noteValue;
    }
  },
);

const heading = computed(() => {
  switch (props.kind) {
    case "title":
      return "约球标题";
    case "time":
      return "比赛时间";
    case "format":
      return "每队人数";
    case "limit":
      return "报名上限";
    case "note":
      return "补充说明";
    case "preview":
      return "球友报名预览";
    default:
      return "";
  }
});

const activeDurationMinutes = computed(() => {
  const [sh, sm] = draftStartClock.value.split(":").map(Number);
  const [eh, em] = draftEndClock.value.split(":").map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return -1;
  return (eh * 60 + em) - (sh * 60 + sm);
});

function handleStartPicker(event: Event) {
  const val = (event as Event & { detail?: { value?: string } }).detail?.value;
  if (!val) return;
  draftStartClock.value = val;
  errorText.value = "";
}

function handleEndPicker(event: Event) {
  const val = (event as Event & { detail?: { value?: string } }).detail?.value;
  if (!val) return;
  draftEndClock.value = val;
  errorText.value = "";
}

function applyDuration(minutes: number) {
  const [sh, sm] = draftStartClock.value.split(":").map(Number);
  if (!Number.isFinite(sh) || !Number.isFinite(sm)) return;
  const endTotal = sh * 60 + sm + minutes;
  if (endTotal >= 24 * 60) {
    errorText.value = "请调整开场时间或手动选择结束时间";
    return;
  }
  errorText.value = "";
  draftEndClock.value = formatMinutesToClock(endTotal);
}

function appendNoteTag(tag: string) {
  const current = draftText.value.trim();
  if (current.includes(tag)) return;
  draftText.value = [current, tag].filter(Boolean).join("，").slice(0, 200);
}

function handleRestoreAutoTitle() {
  draftText.value = props.autoTitle;
  errorText.value = "";
}

function handleSave() {
  if (props.kind === "preview") {
    emit("confirmPreview");
    emit("close");
    return;
  }
  if (props.kind === "title") {
    const trimmed = draftText.value.trim();
    if (!trimmed) {
      errorText.value = "请填写约球标题";
      return;
    }
    emit("saveTitle", trimmed === props.autoTitle ? "" : trimmed);
    emit("close");
    return;
  }
  if (props.kind === "time") {
    if (!draftStartClock.value || !draftEndClock.value || draftStartClock.value >= draftEndClock.value) {
      errorText.value = "结束时间必须晚于开场时间";
      return;
    }
    emit("saveTime", { startClock: draftStartClock.value, endClock: draftEndClock.value });
    emit("close");
    return;
  }
  if (props.kind === "format") {
    const num = Number(draftText.value.trim());
    if (!Number.isSafeInteger(num) || num < 1) {
      errorText.value = "请输入正整数";
      return;
    }
    emit("saveFormat", num);
    emit("close");
    return;
  }
  if (props.kind === "limit") {
    const num = Number(draftText.value.trim());
    if (!Number.isSafeInteger(num) || num < props.minPlayers) {
      errorText.value = `报名上限不能少于 ${props.minPlayers} 人`;
      return;
    }
    emit("saveLimit", num);
    emit("close");
    return;
  }
  if (props.kind === "note") {
    emit("saveNote", draftText.value.trim());
    emit("close");
  }
}
</script>

<template>
  <wd-root-portal v-if="kind">
    <view class="app-theme-scope sheet-mask" :style="themeStyle" @tap="emit('close')" @touchmove.stop.prevent>
      <view class="sheet-card" @tap.stop>
        <view class="sheet-head">
          <text class="sheet-title">{{ heading }}</text>
          <view class="sheet-close" hover-class="sheet-pressed" @tap="emit('close')">
            <text class="sheet-close__x">✕</text>
          </view>
        </view>

        <!-- 编辑标题 -->
        <view v-if="kind === 'title'" class="sheet-body">
          <input
            v-model="draftText"
            class="sheet-input"
            maxlength="60"
            placeholder="请输入约球标题"
            placeholder-class="sheet-ph"
            focus
          />
          <view class="sheet-link-row">
            <text class="sheet-link" @tap="handleRestoreAutoTitle">恢复自动生成</text>
          </view>
        </view>

        <!-- 比赛时间 + 时长快选 -->
        <view v-else-if="kind === 'time'" class="sheet-body">
          <view class="time-pickers">
            <picker mode="time" :value="draftStartClock" @change="handleStartPicker">
              <view class="time-box">
                <text class="time-box__label">开场</text>
                <text class="time-box__val">{{ draftStartClock }}</text>
              </view>
            </picker>
            <picker mode="time" :value="draftEndClock" @change="handleEndPicker">
              <view class="time-box">
                <text class="time-box__label">结束</text>
                <text class="time-box__val">{{ draftEndClock }}</text>
              </view>
            </picker>
          </view>
          <view class="dur-pills">
            <view
              v-for="preset in PICKUP_DURATION_PRESETS"
              :key="preset.minutes"
              class="dur-pill"
              :class="{ 'dur-pill--active': activeDurationMinutes === preset.minutes }"
              hover-class="sheet-pressed"
              @tap="applyDuration(preset.minutes)"
            >
              <text>{{ preset.label }}</text>
            </view>
          </view>
        </view>

        <!-- 自定义人制 / 报名上限 -->
        <view v-else-if="kind === 'format' || kind === 'limit'" class="sheet-body">
          <input
            v-model="draftText"
            class="sheet-input"
            type="number"
            maxlength="4"
            :placeholder="kind === 'format' ? '输入每队人数' : `不少于 ${minPlayers} 人`"
            placeholder-class="sheet-ph"
            focus
          />
        </view>

        <!-- 补充说明 + 常用标签 -->
        <view v-else-if="kind === 'note'" class="sheet-body">
          <textarea
            v-model="draftText"
            class="sheet-textarea"
            maxlength="200"
            placeholder="集合时间、装备要求、停车信息等"
            placeholder-class="sheet-ph"
            :show-confirm-bar="false"
            :cursor-spacing="120"
          />
          <view class="note-tags">
            <view
              v-for="tag in PICKUP_NOTE_TAGS"
              :key="tag"
              class="note-tag"
              :class="{ 'note-tag--active': draftText.includes(tag) }"
              hover-class="sheet-pressed"
              @tap="appendNoteTag(tag)"
            >
              <text>{{ tag }}</text>
            </view>
          </view>
        </view>

        <!-- 球友报名预览 -->
        <view v-else-if="kind === 'preview'" class="sheet-body">
          <text class="preview-title">{{ previewTitle }}</text>
          <view v-for="row in previewRows" :key="row.label" class="preview-row">
            <text class="preview-row__label">{{ row.label }}</text>
            <view v-if="row.kits?.length" class="preview-kits">
              <template v-for="(kit, idx) in row.kits" :key="`${kit.label}-${idx}`">
                <text v-if="idx > 0" class="preview-kits__sep">/</text>
                <view class="preview-kit-card">
                  <PickupJerseyIcon :color="kit.color" size="sm" />
                  <view
                    class="preview-kit-swatch"
                    :style="{ backgroundColor: kit.color || '#eef2f6' }"
                    aria-hidden="true"
                  />
                  <text class="preview-kit-card__text">{{ kit.label }}</text>
                </view>
              </template>
            </view>
            <text v-else class="preview-row__val">{{ row.value }}</text>
          </view>
        </view>

        <text v-if="errorText" class="sheet-error">{{ errorText }}</text>

        <view class="sheet-save-btn" hover-class="sheet-pressed" @tap="handleSave">
          <text class="sheet-save-btn__text">{{ kind === "preview" ? (previewActionLabel || "继续编辑") : "完成" }}</text>
        </view>
      </view>
    </view>
  </wd-root-portal>
</template>

<style scoped>
.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  background: rgba(3, 27, 32, 0.42);
}

.sheet-card {
  width: 100%;
  max-height: 88vh;
  padding: 36rpx 36rpx calc(36rpx + env(safe-area-inset-bottom));
  border-radius: 44rpx 44rpx 0 0;
  background: #ffffff;
  box-sizing: border-box;
  overflow-y: auto;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24rpx;
}

.sheet-title {
  color: #142035;
  font-size: 34rpx;
  font-weight: 700;
}

.sheet-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56rpx;
  height: 56rpx;
  border-radius: 999rpx;
  background: #f3f5f8;
}

.sheet-close__x {
  color: #69768a;
  font-size: 26rpx;
  line-height: 1;
}

.sheet-body {
  margin-bottom: 24rpx;
}

.sheet-input {
  width: 100%;
  height: 88rpx;
  padding: 0 26rpx;
  border-radius: 20rpx;
  background: #f5f7fa;
  color: #17263a;
  font-size: 30rpx;
  box-sizing: border-box;
}

.sheet-textarea {
  width: 100%;
  min-height: 180rpx;
  padding: 24rpx 26rpx;
  border-radius: 20rpx;
  background: #f5f7fa;
  color: #17263a;
  font-size: 28rpx;
  line-height: 1.5;
  box-sizing: border-box;
}

.sheet-ph {
  color: #9ba5b8;
}

.sheet-link-row {
  margin-top: 18rpx;
}

.sheet-link {
  color: #087736;
  font-size: 26rpx;
  font-weight: 500;
}

.time-pickers {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
  margin-bottom: 22rpx;
}

.time-box {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding: 22rpx 26rpx;
  border-radius: 20rpx;
  background: #f5f7fa;
}

.time-box__label {
  color: #69768a;
  font-size: 24rpx;
}

.time-box__val {
  color: #142035;
  font-size: 36rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.dur-pills {
  display: flex;
  gap: 14rpx;
}

.dur-pill {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 66rpx;
  border-radius: 18rpx;
  background: #f4f5f8;
  color: #4b5667;
  font-size: 26rpx;
  font-weight: 500;
}

.dur-pill--active {
  background: #e8f8ee;
  color: #087736;
  font-weight: 600;
  box-shadow: inset 0 0 0 2rpx rgba(20, 185, 87, 0.2);
}

.note-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
  margin-top: 20rpx;
}

.note-tag {
  padding: 12rpx 22rpx;
  border-radius: 16rpx;
  background: #f4f5f8;
  color: #4b5667;
  font-size: 24rpx;
  font-weight: 500;
}

.note-tag--active {
  background: #e8f8ee;
  color: #087736;
  font-weight: 600;
}

.preview-title {
  display: block;
  margin-bottom: 18rpx;
  color: #142035;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.preview-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #edf0f4;
}

.preview-row:last-child {
  border-bottom: none;
}

.preview-row__label {
  flex-shrink: 0;
  color: #69768a;
  font-size: 26rpx;
}

.preview-row__val {
  flex: 1;
  color: #142035;
  font-size: 26rpx;
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.preview-kits {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10rpx;
}

.preview-kits__sep {
  color: #9ba9b9;
  font-size: 22rpx;
}

.preview-kit-card {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 6rpx 14rpx 6rpx 10rpx;
  border-radius: 14rpx;
  background: #f5f7fa;
  border: 1rpx solid #e6ebf1;
}

.preview-kit-swatch {
  width: 22rpx;
  height: 22rpx;
  border-radius: 6rpx;
  border: 1rpx solid rgba(15, 23, 42, 0.2);
  box-sizing: border-box;
  flex-shrink: 0;
}

.preview-kit-card__text {
  color: #142035;
  font-size: 25rpx;
  font-weight: 600;
  line-height: 1.2;
}

.sheet-error {
  display: block;
  margin-bottom: 16rpx;
  color: #bd3c16;
  font-size: 26rpx;
}

.sheet-save-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 90rpx;
  border-radius: 999rpx;
  background: #16b954;
}

.sheet-save-btn__text {
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 600;
}

.sheet-pressed {
  opacity: 0.76;
}
</style>
