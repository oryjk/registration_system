<script setup lang="ts">
import { computed } from "vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import type { MatchPosterPresetId, MatchPosterPresetOption } from "../matchPosterPresets";

const props = defineProps<{
  visible: boolean;
  imagePath: string;
  isGenerating: boolean;
  errorMessage: string;
  presets: readonly MatchPosterPresetOption[];
  selectedPresetId: MatchPosterPresetId;
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "retry"): void;
  (event: "preview"): void;
  (event: "shareFriends"): void;
  (event: "saveAlbum"): void;
  (event: "selectPreset", presetId: MatchPosterPresetId): void;
}>();

const activePresetName = computed(
  () => props.presets.find((item) => item.id === props.selectedPresetId)?.name || "欧冠黑金",
);
</script>

<template>
  <view v-if="visible" class="poster-overlay" @tap="emit('close')">
    <view class="poster-modal" @tap.stop>
      <view class="poster-modal__top">
        <text class="poster-modal__title">比赛邀请卡</text>
        <view class="poster-modal__close" hover-class="poster-modal__close--pressed" @tap="emit('close')">
          <AppIcon name="x" size="30rpx" tone="inverse" />
        </view>
      </view>

      <view class="poster-frame">
        <view v-if="isGenerating && !imagePath" class="poster-state">
          <text class="poster-state__text">正在生成专属邀请卡…</text>
        </view>
        <view v-else-if="errorMessage && !imagePath" class="poster-state">
          <text class="poster-state__text">{{ errorMessage }}</text>
          <button class="poster-retry-btn" hover-class="poster-btn--pressed" @tap="emit('retry')">
            重新生成
          </button>
        </view>
        <view v-else-if="imagePath" class="poster-img-wrap">
          <image
            class="poster-img"
            :src="imagePath"
            mode="widthFix"
            show-menu-by-longpress
            @tap="emit('preview')"
          />
          <view v-if="isGenerating" class="poster-switching-mask">
            <view class="poster-switching-pill">
              <text class="poster-switching-text">切换背景中…</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 背景风格切换条（支持 10 套预置暗/亮背景实时切换） -->
      <view v-if="presets.length > 1" class="poster-presets">
        <view class="poster-presets__head">
          <text class="poster-presets__label">切换背景风格</text>
          <text class="poster-presets__current">{{ activePresetName }}</text>
        </view>
        <scroll-view class="poster-presets__scroll" scroll-x enable-flex :show-scrollbar="false">
          <view class="poster-presets__list">
            <view
              v-for="item in presets"
              :key="item.id"
              class="poster-preset-item"
              :class="{ 'poster-preset-item--active': item.id === selectedPresetId }"
              hover-class="poster-btn--pressed"
              @tap="emit('selectPreset', item.id)"
            >
              <view class="poster-preset-thumb">
                <image class="poster-preset-thumb__img" :src="item.bgUrl" mode="aspectFill" lazy-load />
                <view class="poster-preset-thumb__scrim" />
                <view
                  class="poster-preset-tone"
                  :class="item.tone === 'light' ? 'poster-preset-tone--light' : 'poster-preset-tone--dark'"
                >
                  <text class="poster-preset-tone__text">{{ item.tone === 'light' ? '亮' : '暗' }}</text>
                </view>
                <view v-if="item.id === selectedPresetId" class="poster-preset-check">
                  <AppIcon name="check" size="18rpx" tone="inverse" />
                </view>
              </view>
              <text
                class="poster-preset-name"
                :class="{ 'poster-preset-name--active': item.id === selectedPresetId }"
              >
                {{ item.name }}
              </text>
            </view>
          </view>
        </scroll-view>
      </view>

      <text class="poster-hint">长按图片或点击下方按钮发送 / 保存</text>

      <view class="poster-actions">
        <button
          class="poster-action-btn"
          hover-class="poster-btn--pressed"
          :disabled="!imagePath || isGenerating"
          @tap="emit('shareFriends')"
        >
          <view class="poster-action-circle poster-action-circle--wechat">
            <AppIcon name="send" size="36rpx" tone="inverse" />
          </view>
          <text class="poster-action-label">发给群 / 好友</text>
        </button>

        <button
          class="poster-action-btn"
          hover-class="poster-btn--pressed"
          :disabled="!imagePath || isGenerating"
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
  padding: 20rpx 30rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
}

.poster-modal {
  width: 100%;
  max-width: 680rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18rpx;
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
  width: 60rpx;
  height: 60rpx;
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
  width: 100%;
  border-radius: 32rpx;
  overflow: hidden;
  background: #0a1410;
  box-shadow: 0 32rpx 80rpx rgba(0, 0, 0, 0.55), 0 0 0 2rpx rgba(255, 255, 255, 0.14);
}

.poster-img-wrap {
  position: relative;
  width: 100%;
}

.poster-img {
  display: block;
  width: 100%;
}

.poster-switching-mask {
  position: absolute;
  inset: 0;
  background: rgba(9, 13, 24, 0.34);
  display: flex;
  align-items: center;
  justify-content: center;
}

.poster-switching-pill {
  padding: 14rpx 28rpx;
  border-radius: 999rpx;
  background: rgba(15, 23, 42, 0.86);
  border: 1px solid rgba(255, 255, 255, 0.24);
}

.poster-switching-text {
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 600;
}

.poster-state {
  min-height: 440rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  padding: 40rpx;
  text-align: center;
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

.poster-presets {
  width: 100%;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 26rpx;
  padding: 14rpx 16rpx 12rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.poster-presets__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4rpx;
}

.poster-presets__label {
  font-size: 22rpx;
  font-weight: 600;
  color: rgba(226, 232, 240, 0.78);
}

.poster-presets__current {
  font-size: 22rpx;
  font-weight: 700;
  color: #4ade80;
}

.poster-presets__scroll {
  width: 100%;
  white-space: nowrap;
}

.poster-presets__list {
  display: inline-flex;
  align-items: flex-start;
  gap: 14rpx;
  padding: 2rpx 2rpx 4rpx;
}

.poster-preset-item {
  width: 112rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.poster-preset-thumb {
  position: relative;
  width: 112rpx;
  height: 82rpx;
  border-radius: 14rpx;
  overflow: hidden;
  border: 3rpx solid rgba(255, 255, 255, 0.22);
  box-sizing: border-box;
  background: #0f172a;
}

.poster-preset-item--active .poster-preset-thumb {
  border-color: #16b954;
  box-shadow: 0 0 0 2rpx rgba(22, 185, 84, 0.35);
}

.poster-preset-thumb__img {
  display: block;
  width: 100%;
  height: 100%;
}

.poster-preset-thumb__scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.14) 0%, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, 0.28) 100%);
}

.poster-preset-tone {
  position: absolute;
  top: 6rpx;
  left: 6rpx;
  padding: 2rpx 8rpx;
  border-radius: 999rpx;
  line-height: 1;
}

.poster-preset-tone--dark {
  background: rgba(15, 23, 42, 0.78);
}

.poster-preset-tone--light {
  background: rgba(255, 255, 255, 0.90);
}

.poster-preset-tone__text {
  font-size: 16rpx;
  font-weight: 700;
}

.poster-preset-tone--dark .poster-preset-tone__text {
  color: #f8fafc;
}

.poster-preset-tone--light .poster-preset-tone__text {
  color: #0f172a;
}

.poster-preset-check {
  position: absolute;
  right: 6rpx;
  bottom: 6rpx;
  width: 28rpx;
  height: 28rpx;
  border-radius: 999rpx;
  background: #16b954;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2rpx 6rpx rgba(0, 0, 0, 0.35);
}

.poster-preset-name {
  font-size: 20rpx;
  font-weight: 500;
  color: rgba(226, 232, 240, 0.76);
  line-height: 1.2;
  white-space: nowrap;
}

.poster-preset-name--active {
  color: #ffffff;
  font-weight: 700;
}

.poster-hint {
  font-size: 22rpx;
  color: rgba(226, 232, 240, 0.72);
}

.poster-actions {
  width: 100%;
  background: rgba(255, 255, 255, 0.98);
  border-radius: 28rpx;
  padding: 20rpx 20rpx 16rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  box-sizing: border-box;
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
  width: 82rpx;
  height: 82rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.poster-action-circle--wechat {
  background: linear-gradient(135deg, #22c55e 0%, #16b954 100%);
  box-shadow: 0 10rpx 24rpx rgba(22, 185, 84, 0.32);
}

.poster-action-circle--album {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  box-shadow: 0 10rpx 24rpx rgba(16, 185, 129, 0.28);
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
