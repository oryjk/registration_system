<script setup lang="ts">
// #ifdef MP-WEIXIN
import AppIcon from "@/components/ui/AppIcon.vue";
// #endif
import { watch } from "vue";
import { onShow } from "@dcloudio/uni-app";
import OnboardingIllustration from "@/components/OnboardingIllustration.vue";
import { useOnboardingIllustrations } from "@/composables/useOnboardingIllustrations";
import { useAccentTheme } from "@/stores/theme";
import AppTabHeader from "@/components/AppTabHeader.vue";
import AppButton from "@/components/ui/AppButton.vue";
import AppSurface from "@/components/ui/AppSurface.vue";
import TeamCreatePanel from "../components/TeamCreatePanel.vue";
import { useTeamCreatePage } from "./useTeamCreatePage";
// #ifdef MP-WEIXIN
import { computed, ref } from "vue";
const keyboardHeightPx = ref(0);
function handleKeyboardHeightChange(height: number) {
  keyboardHeightPx.value = height;
}
const mpPageContainerStyle = computed(() =>
  keyboardHeightPx.value > 0
    ? { paddingBottom: `${keyboardHeightPx.value + 48}px` }
    : {},
);
// #endif

const { themePageStyle } = useAccentTheme();

const {
  pageStyle,
  createForm,
  createTeamReviewMode,
  reviewTeamNameOptions,
  canCreate,
  submitting,
  logoLocalPath,
  handlePickLogo,
  handleRemoveLogo,
  createdTeamId,
  nextStepBusy,
  canArrangeMatch,
  goInviteTeam,
  goArrangeMatch,
  handleCreateTeam,
  goJoinTeam,
} = useTeamCreatePage();

const { illustrations, illustrationRevision, refreshIllustrations } = useOnboardingIllustrations();
watch(createdTeamId, (id) => { if (id) void refreshIllustrations(); });
onShow(() => { if (createdTeamId.value) void refreshIllustrations(); });
</script>

<template>
  <page-meta :page-style="themePageStyle" />
  <view class="app-theme-scope ui-card-page team-create-page" :style="[themePageStyle, pageStyle]">
    <AppTabHeader title="创建球队" showBack />

    <view class="team-create-content" :style="mpPageContainerStyle">
      <AppSurface v-if="createdTeamId" flush>
        <view class="created-next">
          <OnboardingIllustration :revision="illustrationRevision" :src="illustrations.team" />
          <text class="created-next__status">球队创建成功</text>
          <text class="created-next__title">邀请队友，准备第一场比赛</text>
          <text class="team-page-note">进入球队主页，点击「分享邀请，拉球友入队」，把邀请卡片发给队友。</text>
          <AppButton block @click="goInviteTeam">邀请队友</AppButton>
          <AppButton v-if="canArrangeMatch" block variant="outline" :loading="nextStepBusy" @click="goArrangeMatch">先安排比赛</AppButton>
        </view>
      </AppSurface>
      <template v-else>
        <!-- #ifndef MP-WEIXIN -->
        <text class="team-page-note">创建后你将成为队长，可邀请队友加入。</text>
        <TeamCreatePanel
          :form="createForm"
          :logo-local-path="logoLocalPath"
          :review-mode="createTeamReviewMode"
          :review-team-name-options="reviewTeamNameOptions"
          :can-create="canCreate"
          :submitting="submitting"
          @pick-logo="handlePickLogo"
          @remove-logo="handleRemoveLogo"
          @submit="handleCreateTeam"
        />

        <view class="team-create-alt ui-subtle-control" hover-class="team-create-alt--pressed" @tap="goJoinTeam">
          <text class="team-create-alt__label">已有心仪的球队？去搜索加入</text>
          <text class="ui-arrow-text team-create-alt__arrow">→</text>
        </view>
        <!-- #endif -->

        <!-- #ifdef MP-WEIXIN -->
        <TeamCreatePanel
          :form="createForm"
          :logo-local-path="logoLocalPath"
          :review-mode="createTeamReviewMode"
          :review-team-name-options="reviewTeamNameOptions"
          :can-create="canCreate"
          :submitting="submitting"
          hide-submit
          @pick-logo="handlePickLogo"
          @remove-logo="handleRemoveLogo"
          @submit="handleCreateTeam"
          @keyboard-height-change="handleKeyboardHeightChange"
        />

        <view class="team-create-actions">
          <AppButton block :disabled="!canCreate" :loading="submitting" @click="handleCreateTeam">
            {{ submitting ? "创建中..." : "创建球队" }}
          </AppButton>
          <view class="team-create-alt team-create-alt--mp" hover-class="team-create-alt--pressed" @tap="goJoinTeam">
            <text class="team-create-alt__label">已有心仪的球队？去搜索加入</text>
            <AppIcon name="chevron-right" tone="muted" size="28rpx" />
          </view>
        </view>
        <!-- #endif -->
      </template>
    </view>

  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
@import "@/styles/list-surfaces.css";
.created-next { display: flex; flex-direction: column; gap: 20rpx; padding: 28rpx; }
.created-next__status { color: var(--ui-color-success-fg); font-size: 24rpx; font-weight: 600; }
.created-next__title { color: var(--ui-color-text); font-size: 32rpx; font-weight: 600; }
.team-create-page {
  min-height: 100vh;
  padding: 0 28rpx 112rpx;
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.team-create-content {
  width: 100%;
  max-width: 900rpx;
  margin: 0 auto;
  box-sizing: border-box;
}

.team-create-alt {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin-top: 26rpx;
  padding: 24rpx;
  border: var(--ui-border-default);
  border-radius: var(--ui-radius-card);
  background: var(--ui-color-surface);
}

.team-create-alt--pressed {
  transform: scale(0.98);
  box-shadow: none;
}

.team-create-alt__label {
  color: var(--ui-color-text-muted);
  font-size: 26rpx;
  font-weight: 500;
}

.team-create-alt__arrow {
  color: var(--ui-color-text);
  font-size: 26rpx;
  font-weight: 600;
}


.team-page-note { display: block; margin: 4rpx 4rpx 20rpx; color: var(--ui-color-text-muted); font-size: 24rpx; line-height: 1.5; }
/* #ifdef MP-WEIXIN */
.created-next { gap: var(--ui-list-gap); padding: var(--ui-card-padding); }
.created-next__status { font-size: var(--ui-text-body); font-weight: var(--ui-font-weight-heading); }
.created-next__title { font-size: var(--ui-text-title); font-weight: var(--ui-font-weight-heading); line-height: var(--ui-line-height-tight); overflow-wrap: anywhere; }
.team-create-page {
  background: #f4f6fb;
  padding: 0 28rpx calc(56rpx + env(safe-area-inset-bottom, 0px));
}
.team-create-actions {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  width: 100%;
  margin-top: 28rpx;
  box-sizing: border-box;
}
.team-create-alt--mp {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  width: 100%;
  height: 92rpx;
  margin-top: 0;
  padding: 0 28rpx;
  border: 2rpx solid #e6ebf2;
  border-radius: 24rpx;
  background: #ffffff;
  box-shadow: 0 6rpx 18rpx rgba(31, 41, 88, 0.04);
  box-sizing: border-box;
}
.team-create-alt--mp .team-create-alt__label {
  color: #475569;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1;
}
.team-page-note {
  margin: var(--ui-space-1) var(--ui-space-1) var(--ui-space-5);
  color: var(--ui-color-text-secondary);
  font-size: var(--ui-text-body);
  line-height: var(--ui-line-height-body);
}
/* #endif */
</style>
