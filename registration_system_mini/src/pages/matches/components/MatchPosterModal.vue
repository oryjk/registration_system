<script setup lang="ts">
import AppIcon from "@/components/ui/AppIcon.vue";

defineProps<{
  visible: boolean;
  imagePath: string;
  isGenerating: boolean;
  errorMessage: string;
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "retry"): void;
  (event: "preview"): void;
  (event: "shareFriends"): void;
  (event: "saveAlbum"): void;
}>();
</script>

<template>
  <view v-if="visible" class="poster-overlay" @tap="emit('close')">
    <view class="poster-modal" @tap.stop>
      <view class="poster-modal__top">
        <text class="poster-modal__title">比赛海报预览</text>
        <view class="poster-modal__close" hover-class="poster-modal__close--pressed" @tap="emit('close')">
          <AppIcon name="x" size="30rpx" tone="inverse" />
        </view>
      </view>

      <view class="poster-frame">
        <view v-if="isGenerating" class="poster-state">
          <text class="poster-state__text">正在生成高清全幅海报…</text>
        </view>
        <view v-else-if="errorMessage" class="poster-state">
          <text class="poster-state__text">{{ errorMessage }}</text>
          <button class="poster-retry-btn" hover-class="poster-btn--pressed" @tap="emit('retry')">
            重新生成
          </button>
        </view>
        <image
          v-else-if="imagePath"
          class="poster-img"
          :src="imagePath"
          mode="widthFix"
          show-menu-by-longpress
          @tap="emit('preview')"
        />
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
  background: rgba(9, 13, 24, 0.86);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 28rpx 36rpx calc(32rpx + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
}

.poster-modal {
  width: 100%;
  max-width: 680rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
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
  width: 64rpx;
  height: 64rpx;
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
  border-radius: 36rpx;
  overflow: hidden;
  background: #1a0633;
  box-shadow: 0 36rpx 88rpx rgba(0, 0, 0, 0.55), 0 0 0 2rpx rgba(255, 255, 255, 0.14);
}

.poster-img {
  display: block;
  width: 100%;
}

.poster-state {
  min-height: 460rpx;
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

.poster-hint {
  font-size: 24rpx;
  color: rgba(226, 232, 240, 0.78);
}

.poster-actions {
  width: 100%;
  background: rgba(255, 255, 255, 0.98);
  border-radius: 32rpx;
  padding: 24rpx 20rpx 20rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  box-sizing: border-box;
}

.poster-action-btn {
  margin: 0;
  padding: 8rpx 4rpx;
  border: 0;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  line-height: 1.25;
}

.poster-action-btn::after {
  border: 0;
}

.poster-action-btn[disabled] {
  opacity: 0.45;
}

.poster-action-circle {
  width: 88rpx;
  height: 88rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.poster-action-circle--wechat {
  background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
}

.poster-action-circle--album {
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
}

.poster-action-label {
  font-size: 24rpx;
  font-weight: 600;
  color: #111827;
}

.poster-btn--pressed {
  opacity: 0.78;
}
</style>
