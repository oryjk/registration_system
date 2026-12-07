<script setup lang="ts">
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
// #endif
import AppButton from "@/components/ui/AppButton.vue";
defineProps<{ modelValue: string; placeholder?: string; loading?: boolean }>();
const emit = defineEmits<{
  (event: "update:modelValue", value: string): void;
  (event: "search"): void;
  (event: "clear"): void;
}>();
function updateInput(event: Event) {
  const value = (event as Event & { detail?: { value?: string } }).detail?.value ?? "";
  emit("update:modelValue", value);
  if (!value) emit("clear");
}
</script>

<template>
  <view class="hall-search-row">
    <view class="hall-search-field ui-subtle-control">
      <!-- #ifdef MP-WEIXIN -->
      <AppIcon name="search" size="var(--ui-icon-md)" tone="muted" />
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <wd-icon name="search-line" size="30rpx" color="var(--ui-color-text-muted)" />
      <!-- #endif -->
      <input :value="modelValue" class="hall-search-input" :placeholder="placeholder || '搜索比赛名称或地点'" placeholder-class="hall-search-placeholder" confirm-type="search" @input="updateInput" @confirm="emit('search')" />
      <button v-if="modelValue" class="hall-search-clear" aria-label="清空搜索" @tap="emit('clear')"><!-- #ifdef MP-WEIXIN -->
<AppIcon name="x" size="var(--ui-icon-xs)" tone="muted" />
<!-- #endif -->
<!-- #ifndef MP-WEIXIN -->
<wd-icon name="close" size="26rpx" />
<!-- #endif --></button>
    </view>
    <view class="hall-search-submit">
      <!-- #ifdef MP-WEIXIN -->
      <button
        class="hall-search-btn"
        hover-class="hall-search-btn--pressed"
        :disabled="loading"
        @tap="emit('search')"
      >
        {{ loading ? "搜索中" : "搜索" }}
      </button>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <AppButton variant="lime" :loading="loading" @click="emit('search')">搜索</AppButton>
      <!-- #endif -->
    </view>
  </view>
</template>

<style scoped>
@import "@/styles/list-surfaces.css";
.hall-search-row { display: flex; align-items: center; gap: 16rpx; margin-bottom: 24rpx; width: 100%; }
.hall-search-field { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12rpx; height: 88rpx; padding: 0 16rpx 0 20rpx; border: var(--ui-border-default); border-radius: var(--ui-radius-button); background: var(--ui-color-surface); box-sizing: border-box; }
.hall-search-input { flex: 1; min-width: 0; height: 100%; color: var(--ui-color-text); font-size: 26rpx; }
.hall-search-placeholder { color: var(--ui-color-text-disabled); }
.hall-search-clear { flex-shrink: 0; display: flex; align-items: center; justify-content: center; margin: 0; padding: 0; width: 52rpx; height: 64rpx; background: transparent; color: var(--ui-color-text-muted); }
.hall-search-clear::after { border: 0; }
.hall-search-submit { flex-shrink: 0; }

/* #ifdef MP-WEIXIN */
.hall-search-row { padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; box-sizing: border-box; gap: 16rpx; margin-bottom: 20rpx; }
.hall-search-field { border: 2rpx solid rgba(120, 134, 210, 0.16); border-radius: 999rpx; background: rgba(255, 255, 255, 0.94); box-shadow: 0 6rpx 20rpx rgba(30, 41, 82, 0.05); height: 78rpx; padding: 0 22rpx; gap: 12rpx; }
.hall-search-clear { width: 56rpx; height: 56rpx; }
.hall-search-input { font-size: 26rpx; color: #1b2234; }
.hall-search-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 78rpx;
  min-width: 124rpx;
  margin: 0;
  padding: 0 32rpx;
  border: 0;
  border-radius: 999rpx;
  background: #16b954;
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1;
  box-shadow: 0 6rpx 16rpx rgba(22, 185, 84, 0.24);
  box-sizing: border-box;
}
.hall-search-btn::after { border: 0; }
.hall-search-btn--pressed { opacity: 0.86; }
.hall-search-btn[disabled] { opacity: 0.6; }
/* #endif */
</style>
