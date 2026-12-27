<script setup lang="ts">
import { watch } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { useOnboardingIllustrations } from "@/composables/useOnboardingIllustrations";
import { useAccentTheme } from "@/stores/theme";
import AppTabHeader from "@/components/AppTabHeader.vue";
import ProfileCompletionDialog from "@/components/ProfileCompletionDialog.vue";
import TeamJoinedNextSteps from "../onboarding/TeamJoinedNextSteps.vue";
import TeamJoinPanel from "../components/TeamJoinPanel.vue";
import { useTeamJoinPage } from "./useTeamJoinPage";

const { themePageStyle } = useAccentTheme();

const {
  joinedTeam,
  goJoinedTeam,
  goFindMatches,
  pageStyle,
  searching,
  hasSearched,
  loadError,
  searchKeyword,
  searchResults,
  selectedTeam,
  selectedTeamIsMember,
  joinedTeamIds,
  selectedTeamRequiresPassword,
  joinPassword,
  canJoin,
  submitting,
  canShowCreateEntry,
  profileGateVisible,
  handleProfileGateCompleted,
  handleProfileGateCancel,
  handleSearchTeams,
  handleSelectTeam,
  handleJoinTeam,
  goCreateTeam,
} = useTeamJoinPage();

const { illustrations, illustrationRevision, refreshIllustrations } = useOnboardingIllustrations();
watch(() => joinedTeam.value, (ready) => { if (ready) void refreshIllustrations(); });
onShow(() => { if (joinedTeam.value) void refreshIllustrations(); });
</script>

<template>
  <page-meta :page-style="themePageStyle" />
  <view class="app-theme-scope ui-card-page team-join-page" :style="[themePageStyle, pageStyle]">
    <AppTabHeader title="加入球队" showBack />

    <view class="team-join-content">
      <TeamJoinedNextSteps
        v-if="joinedTeam"
        :image-revision="illustrationRevision"
        :image-url="illustrations.team"
        @team="goJoinedTeam"
        @matches="goFindMatches"
      />
      <template v-else>
        <!-- #ifndef MP-WEIXIN -->
        <text class="team-page-note">找到一起踢球的伙伴，搜索名称即可加入。</text>
        <!-- #endif -->

        <TeamJoinPanel
          v-model:search-keyword="searchKeyword"
          v-model:join-password="joinPassword"
          :searching="searching"
          :inactive="false"
          :has-searched="hasSearched"
          :load-error="loadError"
          :show-create-entry="canShowCreateEntry"
          :search-results="searchResults"
          :selected-team="selectedTeam"
          :selected-team-is-member="selectedTeamIsMember"
          :joined-team-ids="joinedTeamIds"
          :selected-team-requires-password="selectedTeamRequiresPassword"
          :can-join="canJoin"
          :submitting="submitting"
          @search="handleSearchTeams"
          @select-team="handleSelectTeam"
          @join="handleJoinTeam"
          @create-team="goCreateTeam"
        />

        <!-- #ifndef MP-WEIXIN -->
        <view
          v-if="canShowCreateEntry"
          class="team-join-alt ui-subtle-control"
          hover-class="team-join-alt--pressed"
          @tap="goCreateTeam"
        >
          <text class="team-join-alt__label">没有找到？创建自己的球队</text>
          <text class="ui-arrow-text team-join-alt__arrow">→</text>
        </view>
        <!-- #endif -->
      </template>
    </view>

    <ProfileCompletionDialog
      v-if="profileGateVisible"
      :visible="profileGateVisible"
      @completed="handleProfileGateCompleted"
      @cancel="handleProfileGateCancel"
    />
  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
@import "@/styles/list-surfaces.css";
.team-join-page {
  min-height: 100vh;
  padding: 0 28rpx 112rpx;
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.team-join-content {
  width: 100%;
  max-width: 900rpx;
  margin: 0 auto;
  box-sizing: border-box;
}

.team-join-alt {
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

.team-join-alt--pressed {
  transform: scale(0.98);
  box-shadow: none;
}

.team-join-alt__label {
  color: var(--ui-color-text-muted);
  font-size: 26rpx;
  font-weight: 500;
}

.team-join-alt__arrow {
  color: var(--ui-color-text);
  font-size: 26rpx;
  font-weight: 600;
}


.team-page-note { display: block; margin: 4rpx 4rpx 20rpx; color: var(--ui-color-text-muted); font-size: 24rpx; line-height: 1.5; }

/* #ifdef MP-WEIXIN */
.team-join-page {
  background: #ffffff;
  padding: 0 0 calc(240rpx + env(safe-area-inset-bottom, 0px));
}
.team-join-content {
  max-width: none;
}
.team-page-note {
  margin: var(--ui-space-1) var(--ui-space-1) var(--ui-space-5);
  font-size: var(--ui-text-body);
  line-height: var(--ui-line-height-body);
}
/* #endif */
</style>
