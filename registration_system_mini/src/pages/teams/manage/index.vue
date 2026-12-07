<script setup lang="ts">
import { useMinioImages } from "@/composables/useMinioImages";
import { computed } from "vue";
import { useAccentTheme } from "@/stores/theme";
// #ifdef MP-WEIXIN
import { useSwipeTabHeight } from "@/composables/useSwipeTabHeight";
// #endif
import AppTabHeader from "@/components/AppTabHeader.vue";
import AppButton from "@/components/ui/AppButton.vue";
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import AppSurface from "@/components/ui/AppSurface.vue";
import MemberAttendancePopup from "./components/MemberAttendancePopup.vue";
import MemberEditPopup from "./components/MemberEditPopup.vue";
import MemberFundActionPopup from "./components/MemberFundActionPopup.vue";
import TeamActivityAttendancePanel from "./components/TeamActivityAttendancePanel.vue";
import TeamDissolvePanel from "./components/TeamDissolvePanel.vue";
import TeamJoinPasswordPanel from "./components/TeamJoinPasswordPanel.vue";
import TeamMemberManager from "./components/TeamMemberManager.vue";
import TeamProfilePanel from "./components/TeamProfilePanel.vue";
import { attendanceStatusClass } from "./teamManageState";
import { useTeamManagePage } from "./useTeamManagePage";

const { minioImageSrc } = useMinioImages();

const {
  currentTeam,
  activeMode,
  isManagementBlocked,
  canManageCurrentTeam,
  canShowCreateTeamEntry,
  submitting,
  heroTitle,
  heroCopy,
  pageStyle,
  modeOptions,
  teamProfileForm,
  isUploadingLogo,
  canUpdateTeamProfile,
  joinPasswordForm,
  requiresPassword,
  canSubmitJoinPassword,
  canManageMembers,
  userSearching,
  userSearchKeyword,
  userSearchResults,
  selectedCandidate,
  editMemberPopupVisible,
  memberForm,
  editMemberForm,
  editingMember,
  fundActionMode,
  fundActionMember,
  fundActionForm,
  closeFundActionPopup,
  handleOpenFundAction,
  handleSubmitFundAction,
  leadershipMembers,
  regularMembers,
  frozenMembers,
  attendancePopupVisible,
  attendanceLoading,
  attendanceRecords,
  attendanceMember,
  attendanceSummary,
  attendanceGroups,
  activityAttendanceLoading,
  activityMatches,
  expandedActivityId,
  matchAttendanceById,
  toggleActivityMatch,
  memberName,
  memberAvatarUrl,
  memberInitial,
  attendanceStatusLabel,
  formatAttendanceDate,
  isCurrentMember,
  isCaptainMember,
  candidateActionLabel,
  toggleAttendanceYear,
  closeAttendancePopup,
  closeEditMemberPopup,
  handleModeChange,
  goCreateTeam,
  goJoinTeam,
  handleUpdateTeamProfile,
  handleUploadTeamLogo,
  handleUpdateJoinPassword,
  handleClearJoinPassword,
  joinPasswordDialogVisible,
  joinPasswordDialogState,
  handleJoinPasswordPrimary,
  handleJoinPasswordSecondary,
  handleJoinPasswordClose,
  canDissolveTeam,
  dissolveDialogVisible,
  dissolveDialogState,
  handleDissolveTeam,
  handleDissolvePrimary,
  handleDissolveSecondary,
  handleDissolveClose,
  handleDissolveLinkItem,
  handleEditMember,
  handleSearchUsers,
  handleCandidateTap,
  handleAddMember,
  handleUpdateMember,
  handleRemoveMember,
  handleToggleMemberStatus,
  handleOpenMemberAttendance,
} = useTeamManagePage();

function handleGoBack() {
  uni.navigateBack({ delta: 1 });
}

// #ifdef MP-WEIXIN
const manageModeIndex = computed(() => {
  const idx = modeOptions.value.findIndex((item) => item.value === activeMode.value);
  return idx >= 0 ? idx : 0;
});

const manageMeasureKey = computed(() =>
  [
    activeMode.value,
    modeOptions.value.map((item) => item.value).join(","),
    leadershipMembers.value.length,
    regularMembers.value.length,
    frozenMembers.value.length,
    userSearchResults.value.length,
    activityMatches.value.length,
    expandedActivityId.value,
    Object.keys(matchAttendanceById.value).length,
    activityAttendanceLoading.value ? "1" : "0",
    canDissolveTeam.value ? "1" : "0",
  ].join("|"),
);

const { swiperStyle: manageSwiperStyle } = useSwipeTabHeight({
  getActiveSelector: () => `#team-manage-pane-${activeMode.value}`,
  deps: manageMeasureKey,
  minHeightPx: 260,
  settleDelayMs: 100,
});

function handleManageSwiperChange(event: { detail?: { current?: number } }) {
  const nextIndex = event?.detail?.current;
  if (typeof nextIndex !== "number") return;
  const next = modeOptions.value[nextIndex];
  if (next && next.value !== activeMode.value) {
    handleModeChange(next.value);
  }
}
// #endif

// page-meta：主题变量覆盖 + 出勤弹窗打开时锁定滚动。
const { themePageStyle } = useAccentTheme();
const metaPageStyle = computed(() =>
  [themePageStyle.value, attendancePopupVisible.value ? "overflow: hidden;" : ""].filter(Boolean).join(";"),
);
</script>

<template>
  <page-meta :page-style="metaPageStyle" />
  <view class="app-theme-scope ui-card-page team-manage-page" :style="[themePageStyle, pageStyle]">
    <AppTabHeader title="球队管理" showBack />

    <view class="team-manage-content">
      <!-- mp-weixin 陷阱：不能用 custom-class + 父级 scoped 给子组件根节点做布局（样式隔离挡住，
           布局退化为纵向堆叠）。AppSurface 只承担表面皮肤，横排布局放在页面自己模板的包裹 view 上。 -->
      <AppSurface variant="outlined" flush class="team-manage-hero-surface">
        <view class="team-manage-hero">
          <view class="team-manage-hero__copy">
            <text class="team-manage-title">{{ heroTitle }}</text>
            <text class="team-manage-copy">{{ heroCopy }}</text>
          </view>
          <view class="team-manage-hero__mark">
            <image
              v-if="currentTeam?.logoUrl"
              class="team-manage-hero__logo"
              :src="minioImageSrc(currentTeam.logoUrl)"
              mode="aspectFill"
            />
            <text v-else>{{ currentTeam?.name?.slice(0, 1) || "队" }}</text>
          </view>
        </view>
      </AppSurface>

      <template v-if="canManageCurrentTeam">
        <view class="manage-tabs">
        <SegmentedControl
          :model-value="activeMode"
          :options="modeOptions"
          @change="handleModeChange"
        />
        </view>

        <!-- #ifdef MP-WEIXIN -->
        <swiper
          class="manage-swiper"
          :current="manageModeIndex"
          :duration="260"
          :style="manageSwiperStyle"
          @change="handleManageSwiperChange"
        >
          <swiper-item v-for="mode in modeOptions" :key="mode.value" class="manage-swiper__item">
            <view :id="`team-manage-pane-${mode.value}`" class="manage-swiper-pane">
              <view v-if="mode.value === 'profile'" class="team-profile-sections">
                <TeamProfilePanel
                  :current-team="currentTeam"
                  :can-manage-members="canManageMembers"
                  :form="teamProfileForm"
                  :can-update="canUpdateTeamProfile"
                  :submitting="submitting"
                  :uploading-logo="isUploadingLogo"
                  @submit="handleUpdateTeamProfile"
                  @upload-logo="handleUploadTeamLogo"
                />

                <TeamJoinPasswordPanel
                  v-if="canManageMembers"
                  :requires-password="requiresPassword"
                  :form="joinPasswordForm"
                  :can-submit="canSubmitJoinPassword"
                  :submitting="submitting"
                  @submit="handleUpdateJoinPassword"
                  @clear="handleClearJoinPassword"
                />

                <TeamDissolvePanel
                  v-if="canDissolveTeam"
                  :submitting="submitting"
                  @dissolve="handleDissolveTeam"
                />
              </view>

              <TeamMemberManager
                v-else-if="mode.value === 'members'"
                :current-team="currentTeam"
                :can-manage-members="canManageMembers"
                v-model:user-search-keyword="userSearchKeyword"
                :user-searching="userSearching"
                :user-search-results="userSearchResults"
                :selected-candidate="selectedCandidate"
                :member-form="memberForm"
                :leadership-members="leadershipMembers"
                :regular-members="regularMembers"
                :frozen-members="frozenMembers"
                :submitting="submitting"
                :member-name="memberName"
                :member-avatar-url="memberAvatarUrl"
                :member-initial="memberInitial"
                :is-current-member="isCurrentMember"
                :is-captain-member="isCaptainMember"
                :candidate-action-label="candidateActionLabel"
                @search-users="handleSearchUsers"
                @candidate-tap="handleCandidateTap"
                @add-member="handleAddMember"
                @open-member-attendance="handleOpenMemberAttendance"
                @edit-member="handleEditMember"
                @toggle-member-status="handleToggleMemberStatus"
                @remove-member="handleRemoveMember"
              />

              <TeamActivityAttendancePanel
                v-else-if="mode.value === 'attendance'"
                :current-team="currentTeam"
                :loading="activityAttendanceLoading"
                :matches="activityMatches"
                :expanded-activity-id="expandedActivityId"
                :match-attendance-by-id="matchAttendanceById"
                :format-attendance-date="formatAttendanceDate"
                @toggle-activity="toggleActivityMatch"
              />
            </view>
          </swiper-item>
        </swiper>
        <!-- #endif -->
        <!-- #ifndef MP-WEIXIN -->
        <view v-if="activeMode === 'profile'" class="team-profile-sections">
          <TeamProfilePanel
            :current-team="currentTeam"
            :can-manage-members="canManageMembers"
            :form="teamProfileForm"
            :can-update="canUpdateTeamProfile"
            :submitting="submitting"
            :uploading-logo="isUploadingLogo"
            @submit="handleUpdateTeamProfile"
            @upload-logo="handleUploadTeamLogo"
          />

          <TeamJoinPasswordPanel
            v-if="canManageMembers"
            :requires-password="requiresPassword"
            :form="joinPasswordForm"
            :can-submit="canSubmitJoinPassword"
            :submitting="submitting"
            @submit="handleUpdateJoinPassword"
            @clear="handleClearJoinPassword"
          />

          <TeamDissolvePanel
            v-if="canDissolveTeam"
            :submitting="submitting"
            @dissolve="handleDissolveTeam"
          />
        </view>

        <TeamMemberManager
          v-else-if="activeMode === 'members'"
          :current-team="currentTeam"
          :can-manage-members="canManageMembers"
          v-model:user-search-keyword="userSearchKeyword"
          :user-searching="userSearching"
          :user-search-results="userSearchResults"
          :selected-candidate="selectedCandidate"
          :member-form="memberForm"
          :leadership-members="leadershipMembers"
          :regular-members="regularMembers"
          :frozen-members="frozenMembers"
          :submitting="submitting"
          :member-name="memberName"
          :member-avatar-url="memberAvatarUrl"
          :member-initial="memberInitial"
          :is-current-member="isCurrentMember"
          :is-captain-member="isCaptainMember"
          :candidate-action-label="candidateActionLabel"
          @search-users="handleSearchUsers"
          @candidate-tap="handleCandidateTap"
          @add-member="handleAddMember"
          @open-member-attendance="handleOpenMemberAttendance"
          @edit-member="handleEditMember"
          @toggle-member-status="handleToggleMemberStatus"
          @remove-member="handleRemoveMember"
        />

        <TeamActivityAttendancePanel
          v-else-if="activeMode === 'attendance'"
          :current-team="currentTeam"
          :loading="activityAttendanceLoading"
          :matches="activityMatches"
          :expanded-activity-id="expandedActivityId"
          :match-attendance-by-id="matchAttendanceById"
          :format-attendance-date="formatAttendanceDate"
          @toggle-activity="toggleActivityMatch"
        />
        <!-- #endif -->
      </template>

      <AppSurface v-else-if="isManagementBlocked" variant="outlined">
        <view class="manage-blocked">
          <text class="manage-blocked__title">暂无管理权限</text>
          <text class="manage-blocked__copy">只有队长或领队可以管理球队，普通队员可在球队主页查看球队信息。</text>
          <AppButton variant="outline" block @click="handleGoBack">返回上一页</AppButton>
        </view>
      </AppSurface>

      <AppSurface v-else variant="outlined">
        <view class="manage-blocked">
          <text class="manage-blocked__title">还没有球队</text>
          <text class="manage-blocked__copy">创建一支球队成为队长，或搜索加入现有球队后再回来管理。</text>
          <!-- #ifdef MP-WEIXIN -->
          <AppButton v-if="canShowCreateTeamEntry" variant="lime" block @click="goCreateTeam">创建球队</AppButton>
          <!-- #endif -->
          <!-- #ifndef MP-WEIXIN -->
          <AppButton icon="plus" v-if="canShowCreateTeamEntry" variant="lime" block @click="goCreateTeam">创建球队</AppButton>
          <!-- #endif -->
          <!-- #ifdef MP-WEIXIN -->
          <AppButton variant="outline" block @click="goJoinTeam">加入球队</AppButton>
          <!-- #endif -->
          <!-- #ifndef MP-WEIXIN -->
          <AppButton icon="user-add" variant="outline" block @click="goJoinTeam">加入球队</AppButton>
          <!-- #endif -->
        </view>
      </AppSurface>
    </view>

    <MemberEditPopup
      v-model="editMemberPopupVisible"
      :member="editingMember"
      :member-name="editingMember ? memberName(editingMember.user_id) : '队员'"
      :form="editMemberForm"
      :submitting="submitting"
      @close="closeEditMemberPopup"
      @submit="handleUpdateMember"
      @recharge="handleOpenFundAction('recharge')"
      @consume="handleOpenFundAction('consume')"
    />

    <MemberFundActionPopup
      :model-value="fundActionMode !== null"
      :mode="fundActionMode || 'recharge'"
      :member="fundActionMember"
      :member-name="fundActionMember ? memberName(fundActionMember.user_id) : '队员'"
      :form="fundActionForm"
      :submitting="submitting"
      @update:model-value="(value: boolean) => { if (!value) closeFundActionPopup(); }"
      @close="closeFundActionPopup"
      @submit="handleSubmitFundAction"
    />

    <MemberAttendancePopup
      v-model="attendancePopupVisible"
      :member="attendanceMember"
      :member-name="attendanceMember ? memberName(attendanceMember.user_id) : '队员'"
      :member-avatar-url="attendanceMember ? memberAvatarUrl(attendanceMember.user_id) : ''"
      :member-initial="attendanceMember ? memberInitial(attendanceMember.user_id) : '队'"
      :loading="attendanceLoading"
      :records="attendanceRecords"
      :summary="attendanceSummary"
      :groups="attendanceGroups"
      :format-attendance-date="formatAttendanceDate"
      :attendance-status-class="attendanceStatusClass"
      :attendance-status-label="attendanceStatusLabel"
      @close="closeAttendancePopup"
      @toggle-year="toggleAttendanceYear"
    />

    <ConfirmDialog
      :visible="joinPasswordDialogVisible"
      :title="joinPasswordDialogState.title"
      :message="joinPasswordDialogState.message"
      :highlight="joinPasswordDialogState.highlight"
      :primary-text="joinPasswordDialogState.primaryText"
      :secondary-text="joinPasswordDialogState.secondaryText"
      :primary-tone="joinPasswordDialogState.primaryTone"
      @primary="handleJoinPasswordPrimary"
      @secondary="handleJoinPasswordSecondary"
      @close="handleJoinPasswordClose"
    />

    <ConfirmDialog
      :visible="dissolveDialogVisible"
      :title="dissolveDialogState.title"
      :message="dissolveDialogState.message"
      :highlight="dissolveDialogState.highlight"
      :link-items="dissolveDialogState.links"
      :image-src="dissolveDialogState.imageSrc"
      :primary-text="dissolveDialogState.primaryText"
      :secondary-text="dissolveDialogState.secondaryText"
      :primary-tone="dissolveDialogState.primaryTone"
      @primary="handleDissolvePrimary"
      @secondary="handleDissolveSecondary"
      @close="handleDissolveClose"
      @link-item="handleDissolveLinkItem"
    />
  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
.team-profile-sections {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  margin-top: 0;
}

/* #ifdef MP-WEIXIN */
.manage-swiper {
  width: calc(100% + 16rpx);
  margin: 0 -8rpx;
  transition: height 220ms cubic-bezier(0.33, 0, 0.2, 1);
}
.manage-swiper__item,
.manage-swiper-pane {
  width: 100%;
  box-sizing: border-box;
}
.manage-swiper-pane {
  padding: 0 8rpx 20rpx;
}
/* #endif */

.team-manage-page {
  min-height: 100vh;
  padding: 0 28rpx 112rpx;
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.team-manage-content {
  width: 100%;
  max-width: 900rpx;
  margin: 0 auto;
  box-sizing: border-box;
}

/* 宿主节点只承担外边距；横排布局与内边距在包裹 view 上（mp 样式隔离安全）。 */
.team-manage-hero-surface {
  margin: 0 0 20rpx;
}

.team-manage-hero {
  display: flex;
  align-items: center;
  gap: 22rpx;

  padding: 26rpx 28rpx;
}

.team-manage-hero__copy {
  flex: 1;
  min-width: 0;
}

.team-manage-title {
  display: block;

  color: var(--ui-color-text);

  font-size: 34rpx;
  font-weight: 600;
  line-height: 1.4;
  word-break: break-word;
}

.team-manage-copy {
  display: block;

  margin-top: 8rpx;

  color: var(--ui-color-text-muted);

  font-size: 22rpx;
  font-weight: 400;
  line-height: 1.55;
}

.team-manage-hero__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  width: 72rpx;

  height: 72rpx;

  border: 0;
  border-radius: var(--ui-radius-button);

  background: var(--ui-color-neutral-bg);
  color: var(--ui-color-text);
  font-size: 40rpx;
  font-weight: 600;
  box-sizing: border-box;
  overflow: hidden;
}

.team-manage-hero__logo {
  width: 100%;
  height: 100%;
}

.manage-tabs {
  margin-bottom: 24rpx;
}

.manage-blocked {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.manage-blocked__title {
  color: var(--ui-color-text);
  font-size: 34rpx;
  font-weight: 600;
}

.manage-blocked__copy {
  color: var(--ui-color-text-muted);
  font-size: 24rpx;
  font-weight: 400;
  line-height: 1.55;
}

@media (max-width: 560rpx) {
  .team-manage-hero__mark {
    width: 88rpx;
    height: 88rpx;
    font-size: 34rpx;
  }
}

/* #ifdef MP-WEIXIN */
/* 微信端复用统一排版尺度；H5 保留原有样式。 */
.team-profile-sections { gap: var(--ui-section-gap); }
.team-manage-page { padding: 0 var(--ui-page-padding-inline) var(--ui-page-padding-bottom); }
.team-manage-hero-surface { margin: 0 0 var(--ui-space-5); }
.team-manage-hero { gap: var(--ui-list-row-gap); padding: var(--ui-card-padding); }
.team-manage-title { font-size: var(--ui-text-heading); font-weight: var(--ui-font-weight-heading); line-height: var(--ui-line-height-tight); }
.team-manage-copy { margin-top: var(--ui-space-2); font-size: var(--ui-text-sm); font-weight: var(--ui-font-weight-body); line-height: var(--ui-line-height-body); }
.team-manage-hero__mark { font-size: var(--ui-text-heading); font-weight: var(--ui-font-weight-heading); width: var(--ui-avatar-size-lg); height: var(--ui-avatar-size-lg); }
.manage-tabs { margin-bottom: var(--ui-section-gap); }
.manage-blocked { gap: var(--ui-space-3); }
.manage-blocked__title { font-size: var(--ui-text-heading); font-weight: var(--ui-font-weight-heading); }
.manage-blocked__copy { font-size: var(--ui-text-body); font-weight: var(--ui-font-weight-body); line-height: var(--ui-line-height-body); }
/* #endif */

/* #ifdef MP-WEIXIN */
.team-manage-copy, .manage-blocked__copy { color: var(--ui-color-text-secondary); }
.team-manage-title, .manage-blocked__title { overflow-wrap: anywhere; }
/* #endif */
</style>
