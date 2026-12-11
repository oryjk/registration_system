<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import type { MatchPosterPresetId, MatchPosterPresetOption } from "../matchPosterPresets";

const props = withDefaults(
  defineProps<{
    visible: boolean;
    mode?: "poster" | "share";
    shareCardReady?: boolean;
    imagePath: string;
    imagePaths: Record<string, string>;
    isGenerating: boolean;
    errorMessage: string;
    presets: readonly MatchPosterPresetOption[];
    selectedPresetId: MatchPosterPresetId;
  }>(),
  {
    mode: "poster",
    shareCardReady: true,
  },
);

const isShareMode = computed(() => props.mode === "share");
const modalTitle = computed(() => (isShareMode.value ? "选择微信分享样式" : "比赛邀请卡"));
const modalHint = computed(() =>
  isShareMode.value
    ? "左右滑动切换样式 · 微信转发卡片将直接展示当前选中样式"
    : "左右滑动切换风格 · 支持转发微信卡片、发原图或保存",
);

const emit = defineEmits<{
  (event: "close"): void;
  (event: "retry"): void;
  (event: "preview"): void;
  (event: "shareFriends"): void;
  (event: "saveAlbum"): void;
  (event: "selectPreset", presetId: MatchPosterPresetId): void;
}>();

const activeIndex = computed(() => {
  const idx = props.presets.findIndex((item) => item.id === props.selectedPresetId);
  return idx >= 0 ? idx : 0;
});

const activePreset = computed(() => props.presets[activeIndex.value] ?? props.presets[0] ?? null);

function handleSwiperChange(event: { detail?: { current?: number } }) {
  const nextIndex = event?.detail?.current;
  if (typeof nextIndex !== "number") return;
  const nextPreset = props.presets[nextIndex];
  if (nextPreset && nextPreset.id !== props.selectedPresetId) {
    emit("selectPreset", nextPreset.id);
  }
}

function stepPreset(delta: -1 | 1) {
  const total = props.presets.length;
  if (total <= 1) return;
  const nextIndex = (activeIndex.value + delta + total) % total;
  const nextPreset = props.presets[nextIndex];
  if (nextPreset) {
    emit("selectPreset", nextPreset.id);
  }
}
</script>

<template>
  <view v-if="visible" class="poster-overlay" @tap="emit('close')">
    <view class="poster-modal" @tap.stop>
      <view class="poster-modal__top">
        <text class="poster-modal__title">{{ modalTitle }}</text>
        <view class="poster-modal__close" hover-class="poster-modal__close--pressed" @tap="emit('close')">
          <AppIcon name="x" size="30rpx" tone="inverse" />
        </view>
      </view>

      <!-- 支持直接在海报卡片上左右滑动切换背景风格 -->
      <view class="poster-frame">
        <swiper
          v-if="presets.length > 0"
          class="poster-swiper"
          :current="activeIndex"
          circular
          :duration="260"
          @change="handleSwiperChange"
        >
          <swiper-item v-for="item in presets" :key="item.id" class="poster-swiper__item">
            <image
              v-if="imagePaths[item.id]"
              class="poster-img"
              :src="imagePaths[item.id]"
              mode="aspectFill"
              show-menu-by-longpress
              @tap="emit('preview')"
            />
            <view
              v-else-if="item.id === selectedPresetId && errorMessage && !isGenerating"
              class="poster-state"
            >
              <text class="poster-state__text">{{ errorMessage }}</text>
              <button class="poster-retry-btn" hover-class="poster-btn--pressed" @tap="emit('retry')">
                重新生成
              </button>
            </view>
            <view v-else class="poster-placeholder">
              <image class="poster-placeholder__bg" :src="item.bgUrl" mode="aspectFill" />
              <view class="poster-placeholder__scrim" />
              <view class="poster-placeholder__pill">
                <text class="poster-placeholder__text">正在生成「{{ item.name }}」…</text>
              </view>
            </view>
          </swiper-item>
        </swiper>
      </view>

      <!-- 极简风格指示条：左右箭头 + 当前风格名 + 轻圆点（无底部缩略图列表） -->
      <view v-if="presets.length > 1 && activePreset" class="poster-indicator">
        <view class="poster-indicator__bar">
          <view
            class="poster-indicator__arrow"
            hover-class="poster-btn--pressed"
            role="button"
            aria-label="上一个背景风格"
            @tap="stepPreset(-1)"
          >
            <AppIcon name="chevron-left" size="28rpx" tone="inverse" />
          </view>

          <view class="poster-indicator__meta">
            <text class="poster-indicator__name">{{ activePreset.name }}</text>
            <text class="poster-indicator__count">{{ activeIndex + 1 }} / {{ presets.length }}</text>
          </view>

          <view
            class="poster-indicator__arrow"
            hover-class="poster-btn--pressed"
            role="button"
            aria-label="下一个背景风格"
            @tap="stepPreset(1)"
          >
            <AppIcon name="chevron-right" size="28rpx" tone="inverse" />
          </view>
        </view>

        <view class="poster-dots" aria-hidden="true">
          <view
            v-for="(item, idx) in presets"
            :key="item.id"
            class="poster-dot"
            :class="{ 'poster-dot--active': idx === activeIndex }"
          />
        </view>
      </view>

      <text class="poster-hint">{{ modalHint }}</text>

      <!-- 分享模式：突出「转发当前样式给微信好友/群」（open-type="share"），下方附带原图/相册快捷项 -->
      <view v-if="isShareMode" class="poster-actions poster-actions--share">
        <button
          class="poster-share-primary-btn"
          open-type="share"
          hover-class="poster-btn--pressed"
          :disabled="!shareCardReady"
        >
          <AppIcon name="share-2" size="32rpx" tone="inverse" />
          <text class="poster-share-primary-btn__text">
            {{ shareCardReady ? "转发当前样式给微信好友 / 群" : "正在生成当前分享卡片…" }}
          </text>
        </button>

        <view class="poster-share-secondary-row">
          <button
            class="poster-share-secondary-btn"
            hover-class="poster-btn--pressed"
            @tap="emit('shareFriends')"
          >
            <AppIcon name="send" size="26rpx" />
            <text class="poster-share-secondary-btn__text">发海报原图</text>
          </button>
          <view class="poster-share-secondary-divider" aria-hidden="true" />
          <button
            class="poster-share-secondary-btn"
            hover-class="poster-btn--pressed"
            @tap="emit('saveAlbum')"
          >
            <AppIcon name="image" size="26rpx" />
            <text class="poster-share-secondary-btn__text">保存到相册</text>
          </button>
        </view>
      </view>

      <!-- 海报模式：三列并行支持「发微信卡片」「发海报原图」「保存到相册」 -->
      <view v-else class="poster-actions poster-actions--triple">
        <button
          class="poster-action-btn"
          open-type="share"
          hover-class="poster-btn--pressed"
          :disabled="!shareCardReady"
        >
          <view class="poster-action-circle poster-action-circle--card">
            <AppIcon name="share-2" size="36rpx" tone="inverse" />
          </view>
          <text class="poster-action-label">发微信卡片</text>
        </button>

        <button
          class="poster-action-btn"
          hover-class="poster-btn--pressed"
          @tap="emit('shareFriends')"
        >
          <view class="poster-action-circle poster-action-circle--wechat">
            <AppIcon name="send" size="36rpx" tone="inverse" />
          </view>
          <text class="poster-action-label">发海报原图</text>
        </button>

        <button
          class="poster-action-btn"
          hover-class="poster-btn--pressed"
          @tap="emit('saveAlbum')"
        >
          <view class="poster-action-circle poster-action-circle--album">
            <AppIcon name="image" size="36rpx" tone="inverse" />
          </view>
          <text class="poster-action-label">保存到相册</text>
        </button>
      </view>
    </view>
  </view>
</template>

<style scoped>
.poster-overlay {
  position: fixed;
  inset: 0;
  z-index: 160;
  background: rgba(9, 13, 24, 0.88);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24rpx 32rpx calc(28rpx + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
}

.poster-modal {
  width: 680rpx;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}

.poster-modal__top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.poster-modal__title {
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 700;
}

.poster-modal__close {
  width: 62rpx;
  height: 62rpx;
  border-radius: 999rpx;
  border: 2rpx solid rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
}

.poster-modal__close--pressed {
  opacity: 0.75;
}

.poster-frame {
  width: 680rpx;
  height: 617rpx;
  max-width: 100%;
  border-radius: 32rpx;
  overflow: hidden;
  background: transparent;
  box-shadow: 0 32rpx 80rpx rgba(0, 0, 0, 0.55);
}

.poster-swiper {
  width: 100%;
  height: 100%;
}

.poster-swiper__item {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.poster-img {
  display: block;
  width: 100%;
  height: 100%;
}

.poster-placeholder {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.poster-placeholder__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.poster-placeholder__scrim {
  position: absolute;
  inset: 0;
  background: rgba(9, 13, 24, 0.42);
}

.poster-placeholder__pill {
  position: relative;
  z-index: 2;
  padding: 14rpx 28rpx;
  border-radius: 999rpx;
  background: rgba(15, 23, 42, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.poster-placeholder__text {
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 600;
}

.poster-state {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  padding: 40rpx;
  text-align: center;
  box-sizing: border-box;
}

.poster-state__text {
  color: rgba(226, 232, 240, 0.88);
  font-size: 27rpx;
  line-height: 1.5;
}

.poster-retry-btn {
  margin: 0;
  padding: 0 36rpx;
  height: 72rpx;
  line-height: 72rpx;
  border-radius: 999rpx;
  border: 0;
  background: #16b954;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
}

.poster-retry-btn::after {
  border: 0;
}

.poster-indicator {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
}

.poster-indicator__bar {
  display: inline-flex;
  align-items: center;
  gap: 18rpx;
  padding: 6rpx 10rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.10);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.poster-indicator__arrow {
  width: 48rpx;
  height: 48rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.10);
  display: flex;
  align-items: center;
  justify-content: center;
}

.poster-indicator__meta {
  display: inline-flex;
  align-items: baseline;
  gap: 10rpx;
  min-width: 180rpx;
  justify-content: center;
}

.poster-indicator__name {
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 700;
}

.poster-indicator__count {
  color: rgba(226, 232, 240, 0.68);
  font-size: 22rpx;
  font-weight: 600;
}

.poster-dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}

.poster-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.28);
  transition: all 0.2s ease;
}

.poster-dot--active {
  width: 28rpx;
  background: #16b954;
}

.poster-hint {
  font-size: 23rpx;
  color: rgba(226, 232, 240, 0.74);
}

.poster-actions {
  width: 100%;
  background: rgba(255, 255, 255, 0.98);
  border-radius: 30rpx;
  padding: 22rpx 20rpx 18rpx;
  box-sizing: border-box;
}

.poster-actions--triple {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
}

.poster-actions--share {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 20rpx 22rpx 16rpx;
}

.poster-share-primary-btn {
  margin: 0;
  width: 100%;
  height: 86rpx;
  padding: 0 28rpx;
  border: 0;
  border-radius: 999rpx;
  background: linear-gradient(135deg, #16b954 0%, #059669 100%);
  box-shadow: 0 12rpx 26rpx rgba(22, 185, 84, 0.34);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  line-height: 1;
  box-sizing: border-box;
}

.poster-share-primary-btn::after {
  border: 0;
}

.poster-share-primary-btn[disabled] {
  opacity: 0.62;
}

.poster-share-primary-btn__text {
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 700;
  letter-spacing: 0.4rpx;
}

.poster-share-secondary-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.poster-share-secondary-btn {
  flex: 1;
  margin: 0;
  height: 58rpx;
  padding: 0 12rpx;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  line-height: 1;
}

.poster-share-secondary-btn::after {
  border: 0;
}

.poster-share-secondary-btn__text {
  color: #334155;
  font-size: 24rpx;
  font-weight: 600;
}

.poster-share-secondary-divider {
  width: 2rpx;
  height: 24rpx;
  background: rgba(148, 163, 184, 0.45);
}

.poster-action-circle--card {
  background: linear-gradient(135deg, #16b954 0%, #10b981 100%);
  box-shadow: 0 10rpx 24rpx rgba(22, 185, 84, 0.34);
}

.poster-action-btn {
  margin: 0;
  padding: 6rpx 4rpx;
  border: 0;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  line-height: 1.2;
}

.poster-action-btn::after {
  border: 0;
}

.poster-action-btn[disabled] {
  opacity: 0.45;
}

.poster-action-circle {
  width: 84rpx;
  height: 84rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.poster-action-circle--wechat {
  background: #2563eb;
  box-shadow: 0 10rpx 24rpx rgba(37, 99, 235, 0.30);
}

.poster-action-circle--album {
  background: #0f766e;
  box-shadow: 0 10rpx 24rpx rgba(15, 118, 110, 0.28);
}

.poster-action-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #1e293b;
}

.poster-btn--pressed {
  opacity: 0.82;
}
</style>
