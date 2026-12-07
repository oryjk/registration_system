<script setup lang="ts">
import { useMinioImages } from "@/composables/useMinioImages";
import AppButton from "@/components/ui/AppButton.vue";

const { minioImageSrc } = useMinioImages();
withDefaults(defineProps<{
  src: string;
  name: string;
  hint: string;
  actionLabel: string;
  loading?: boolean;
  disabled?: boolean;
  removable?: boolean;
}>(), { loading: false, disabled: false, removable: false });
const emit = defineEmits<{ (event: 'pick'): void; (event: 'remove'): void }>();
</script>

<template>
  <!-- #ifdef MP-WEIXIN -->
  <view class="team-logo-field team-logo-field--mp">
    <view
      class="team-logo-field__preview team-logo-field__preview--mp"
      :class="{ 'team-logo-field__preview--empty': !src }"
      @tap="!disabled && !loading && emit('pick')"
    >
      <image v-if="src" class="team-logo-field__img" :src="minioImageSrc(src)" mode="aspectFit" />
      <view v-else class="team-logo-field__placeholder">
        <text class="team-logo-field__initial">{{ name.trim().slice(0, 1) || "队" }}</text>
      </view>
    </view>
    <view class="team-logo-field__copy">
      <text class="team-logo-field__title">{{ src ? "已选择队徽" : "上传球队队徽" }}</text>
      <text class="team-logo-field__hint">jpg/png/webp，1MB 以内</text>
    </view>
    <view class="team-logo-field__actions team-logo-field__actions--mp">
      <view
        class="team-logo-pill team-logo-pill--primary"
        :class="{ 'team-logo-pill--disabled': disabled || loading }"
        hover-class="team-logo-pill--pressed"
        @tap="!disabled && !loading && emit('pick')"
      >
        <text>{{ loading ? "上传中" : src ? "更换" : actionLabel }}</text>
      </view>
      <view
        v-if="removable && src"
        class="team-logo-pill team-logo-pill--ghost"
        :class="{ 'team-logo-pill--disabled': disabled || loading }"
        hover-class="team-logo-pill--pressed"
        @tap="!disabled && !loading && emit('remove')"
      >
        <text>移除</text>
      </view>
    </view>
  </view>
  <!-- #endif -->
  <!-- #ifndef MP-WEIXIN -->
  <view class="team-logo-field">
    <view class="team-logo-field__preview">
      <image v-if="src" :src="minioImageSrc(src)" mode="aspectFit" />
      <text v-else>{{ name.trim().slice(0, 1) || '队' }}</text>
    </view>
    <view class="team-logo-field__main">
      <text class="team-logo-field__hint">{{ hint }}</text>
      <view class="team-logo-field__actions">
        <AppButton icon="image" size="sm" variant="outline" :loading="loading" :disabled="disabled || loading" @click="emit('pick')">{{ loading ? '上传中...' : actionLabel }}</AppButton>
        <AppButton v-if="removable && src" size="sm" variant="outline" :disabled="disabled || loading" @click="emit('remove')">移除</AppButton>
      </view>
    </view>
  </view>
  <!-- #endif -->
</template>

<style scoped>
.team-logo-field { display: flex; align-items: center; gap: 20rpx; padding: 12rpx 0; }
.team-logo-field__preview { display: flex; align-items: center; justify-content: center; width: 104rpx; height: 104rpx; flex-shrink: 0; overflow: hidden; border-radius: var(--ui-radius-button); background: var(--ui-color-neutral-bg); color: var(--ui-color-text); font-size: 38rpx; font-weight: 600; }
.team-logo-field__preview image { width: 100%; height: 100%; }
.team-logo-field__main { flex: 1; min-width: 0; }
.team-logo-field__hint { display: block; color: var(--ui-color-text-muted); font-size: 22rpx; line-height: 1.5; }
.team-logo-field__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 14rpx; margin-top: 12rpx; }

/* #ifdef MP-WEIXIN */
.team-logo-field--mp {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 18rpx 20rpx;
  border-radius: 24rpx;
  background: #f6f8fb;
  border: 2rpx solid #e9eef5;
  box-sizing: border-box;
}
.team-logo-field__preview--mp {
  width: 92rpx;
  height: 92rpx;
  border-radius: 24rpx;
  background: #ffffff;
  border: 2rpx solid #e2e8f0;
  box-sizing: border-box;
}
.team-logo-field__preview--empty {
  background: #ecfdf3;
  border: 2rpx dashed #86efac;
}
.team-logo-field__img {
  width: 100%;
  height: 100%;
  display: block;
}
.team-logo-field__placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}
.team-logo-field__initial {
  color: #137a3a;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1;
}
.team-logo-field__copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6rpx;
}
.team-logo-field__title {
  color: #111827;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.25;
}
.team-logo-field--mp .team-logo-field__hint {
  color: #8c96ad;
  font-size: 21rpx;
  line-height: 1.3;
}
.team-logo-field__actions--mp {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  flex-shrink: 0;
  gap: 12rpx;
  margin-top: 0;
}
.team-logo-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 64rpx;
  padding: 0 22rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  box-sizing: border-box;
}
.team-logo-pill--primary {
  background: #16b954;
  color: #ffffff;
}
.team-logo-pill--ghost {
  background: #ffffff;
  color: #64748b;
  border: 2rpx solid #e2e8f0;
}
.team-logo-pill--pressed {
  opacity: 0.78;
}
.team-logo-pill--disabled {
  opacity: 0.5;
}
/* #endif */
</style>
