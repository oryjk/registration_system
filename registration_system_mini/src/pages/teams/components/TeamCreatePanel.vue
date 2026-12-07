<script setup lang="ts">
import TeamLogoField from "./TeamLogoField.vue";
import AppButton from "@/components/ui/AppButton.vue";
import SectionHeader from "@/components/ui/SectionHeader.vue";
import AppSurface from "@/components/ui/AppSurface.vue";

const props = withDefaults(defineProps<{
  form: {
    name: string;
    description: string;
    joinPassword: string;
  };
  /** 可选 Logo 的本地临时路径（预览用，提交时由页面层上传）。 */
  logoLocalPath: string;
  reviewMode: boolean;
  reviewTeamNameOptions: string[];
  canCreate: boolean;
  submitting: boolean;
  hideSubmit?: boolean;
}>(), {
  hideSubmit: false,
});

const emit = defineEmits<{
  (event: "submit"): void;
  (event: "pickLogo"): void;
  (event: "removeLogo"): void;
  (event: "keyboardHeightChange", height: number): void;
}>();

function handleSubmit() {
  emit("submit");
}

function handleKeyboardHeightChange(event: { detail?: { height?: number } }) {
  const height = Number(event?.detail?.height ?? 0);
  emit("keyboardHeightChange", Number.isFinite(height) && height > 0 ? height : 0);
}

function handleInputBlur() {
  emit("keyboardHeightChange", 0);
}
</script>

<template>
  <AppSurface custom-class="form-card">
    <SectionHeader title="球队资料" />
    <view class="form-field">
      <text class="form-label">球队名称</text>
      <picker v-if="reviewMode" :range="reviewTeamNameOptions" :value="Math.max(reviewTeamNameOptions.indexOf(form.name), 0)" @change="form.name = reviewTeamNameOptions[Number($event.detail.value)] || reviewTeamNameOptions[0] || ''">
        <view class="form-input form-picker">{{ form.name || "请选择球队名称" }}</view>
      </picker>
      <input
        v-else
        v-model="form.name"
        class="form-input"
        placeholder="例如：周末野球 FC"
        :adjust-position="true"
        :cursor-spacing="100"
        @keyboardheightchange="handleKeyboardHeightChange"
        @blur="handleInputBlur"
      />
    </view>
    <view v-if="!reviewMode" class="form-field">
      <text class="form-label">球队 Logo（可选）</text>
      <TeamLogoField :src="logoLocalPath" :name="form.name" hint="jpg/png/webp，1MB 以内；创建球队时随表单一起上传。" :action-label="logoLocalPath ? '重新选择' : '选择 Logo'" :disabled="submitting" removable @pick="emit('pickLogo')" @remove="emit('removeLogo')" />
    </view>
    <view v-if="!reviewMode" class="form-field">
      <text class="form-label">球队介绍</text>
      <textarea
        v-model="form.description"
        class="form-textarea"
        placeholder="一句话说明球队风格、城市或比赛时间"
        :adjust-position="true"
        :cursor-spacing="140"
        @keyboardheightchange="handleKeyboardHeightChange"
        @blur="handleInputBlur"
      />
    </view>
    <view class="form-field">
      <text class="form-label">入队密码</text>
      <input
        v-model="form.joinPassword"
        class="form-input"
        placeholder="可选，留空则无需密码"
        password
        :adjust-position="true"
        :cursor-spacing="140"
        @keyboardheightchange="handleKeyboardHeightChange"
        @blur="handleInputBlur"
      />
    </view>
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="!props.hideSubmit" class="team-create-submit">
    <!-- #endif -->
      <!-- #ifdef MP-WEIXIN -->
      <AppButton block :disabled="!canCreate" :loading="submitting" @click="handleSubmit">
        {{ submitting ? "创建中..." : "创建球队" }}
      </AppButton>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <AppButton icon="plus" block :disabled="!canCreate" :loading="submitting" @click="handleSubmit">
        {{ submitting ? "创建中..." : "创建球队" }}
      </AppButton>
      <!-- #endif -->
    <!-- #ifdef MP-WEIXIN -->
    </view>
    <!-- #endif -->
  </AppSurface>
</template>

<style scoped>
@import "@/styles/form-controls.css";
.form-card {
  padding: 6rpx 24rpx 24rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-card);
  box-shadow: var(--ui-shadow-card);
}

.form-field {
  margin-top: 26rpx;
}

.form-label {
  display: block;
  margin-bottom: 10rpx;
  color: var(--ui-color-text);
  font-size: 24rpx;
  font-weight: 600;
}

.form-picker {
  display: flex;
  align-items: center;
}

/* #ifndef MP-WEIXIN */
:deep(.ui-button--block) {
  margin-top: 28rpx;
}
/* #endif */

/* #ifdef MP-WEIXIN */
.form-card {
  padding: 28rpx 28rpx 32rpx;
  border: 0;
  border-radius: 32rpx;
  background: #ffffff;
  box-shadow: 0 10rpx 30rpx rgba(31, 41, 88, 0.055);
}
.form-field { margin-top: 28rpx; }
.form-label {
  margin-bottom: 12rpx;
  color: #1f2937;
  font-size: 26rpx;
  font-weight: 600;
}
.form-input,
.form-textarea {
  background: #f6f8fb;
  border: 2rpx solid #e9eef5;
  border-radius: 22rpx;
  color: #111827;
  font-size: 28rpx;
}
.form-input {
  height: 88rpx;
  padding: 0 24rpx;
}
.form-textarea {
  height: 168rpx;
  min-height: 168rpx;
  padding: 20rpx 24rpx;
  line-height: 1.5;
}
.team-create-submit { padding-top: 32rpx; }
/* #endif */
</style>
