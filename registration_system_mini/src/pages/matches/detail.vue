<script setup lang="ts">
import { useAccentTheme } from "@/stores/theme";
import { computed, getCurrentInstance, ref } from "vue";
import { onShow, onHide, onShareAppMessage, onShareTimeline } from "@dcloudio/uni-app";
import AvatarPreviewDialog from "@/components/ui/AvatarPreviewDialog.vue";
import { ownHonorAvatarTeam } from "@/utils/honorState";
import type { AvatarItem } from "@/components/ui/avatarTypes";
import AppTabHeader from "@/components/AppTabHeader.vue";
import AppButton from "@/components/ui/AppButton.vue";
// #ifndef MP-WEIXIN
import AppSurface from "@/components/ui/AppSurface.vue";
import SectionHeader from "@/components/ui/SectionHeader.vue";
import MatchIndividualRegistration from "./components/MatchIndividualRegistration.vue";
// #endif
import ConfirmDialog from "@/components/ui/ConfirmDialog.vue";
import MatchSignupCountSheet from "./components/MatchSignupCountSheet.vue";
import RunningLoader from "@/components/ui/RunningLoader.vue";
import MatchFinishCard from "./components/MatchFinishCard.vue";
// #ifdef MP-WEIXIN
import MatchFinishDialog from "./components/MatchFinishDialog.vue";
import MatchShareBgSheet from "./components/MatchShareBgSheet.vue";
import TeamVipSheet from "./components/TeamVipSheet.vue";
import MatchDetailHero from "./components/MatchDetailHero.vue";
import MatchDetailTabs from "./components/MatchDetailTabs.vue";
import MatchSignupTab from "./components/MatchSignupTab.vue";
import MatchLineupTab from "./components/MatchLineupTab.vue";
import MatchInfoTab from "./components/MatchInfoTab.vue";
import MatchManageTab from "./components/MatchManageTab.vue";
import MatchManageRosterCard from "./components/MatchManageRosterCard.vue";
import MatchDetailStickyBar from "./components/MatchDetailStickyBar.vue";
import MatchRosterSheet from "./components/MatchRosterSheet.vue";
import MatchPosterModal from "./components/MatchPosterModal.vue";
import { useMatchShareBg } from "./useMatchShareBg";
import { useMatchDetailRedesign } from "./useMatchDetailRedesign";
// #endif
import MatchCaptainContact from "./components/MatchCaptainContact.vue";
import MatchScoreCard from "./components/MatchScoreCard.vue";
import MatchScoreDialog from "./components/MatchScoreDialog.vue";
import MatchJoinTeamSheet from "./components/MatchJoinTeamSheet.vue";
import MatchVenueSides from "./components/MatchVenueSides.vue";
import { useShareCover } from "@/composables/useShareCover";

import { useMatchCaptainContact } from "./useMatchCaptainContact";
import { useMatchDetailLineup } from "./useMatchDetailLineup";
import { useMatchDetailPage } from "./useMatchDetailPage";
import { useMatchShareCard } from "./useMatchShareCard";
import type { MatchShareRegistrationInput } from "./matchShareCardCompose";
import { useMatchTeamApplications } from "./useMatchTeamApplications";
import MatchTeamApplications from "./components/MatchTeamApplications.vue";

const { shareImageUrl, refreshShareCover } = useShareCover("match");

defineOptions({ inheritAttrs: false });

const {
  matchId,
  pageStyle,
  contentStyle,
  errorMessage,
  isLoading,
  match,
  sourceMatch,
  matchTeamGroups,
  teamProgressItems,
  isRegistrationReadOnly,
  matchKindLabel,
  homeTeamLabel,
  displayOpponentLabel,
  homeTeamColor,
  awayTeamColor,
  homeTeamLogoUrl,
  awayTeamLogoUrl,
  matchClockLabel,
  matchLocation,
  joinedCount,
  participantPreview,
  selectedGroupMinPlayers,
  selectedGroupMaxPlayers,
  countdownText,
  currentStatus,
  teamMemberRegistrationGroups,
  submittingStatus,
  pendingPaymentFeeLabel,
  submittingPayment,
  handlePayRegistration,
  confirmRegistrationAction,
  confirmDialogVisible,
  confirmDialogState,
  handleConfirmPrimary,
  handleConfirmSecondary,
  handleConfirmClose,
  individualCtaLabel,
  canSubmitIndividualRegistration,
  isGuestMode,
  needsTeamToRegister,
  registrationGroupId,
  isPickupMatch,
  usesSignupSheet,
  isVenueMatch,
  venueSideCards,
  canClaimSide,
  venueSideBusy,
  handleClaimSide,
  handleReleaseSide,
  myRegistrationPaid,
  myRegistrationCount,
  signupSheetVisible,
  signupMaxCount,
  feePerPersonLabel,
  matchFeeLabel,
  closeSignupSheet,
  handleSignupSheetConfirm,
  handleSignupSheetCancelRegistration,
  currentTeam,
  currentUser,
  openMatchLocation,
  handleSelectIndividualSignup,
  joinTeamSheet,
  handleSelectTeamMemberStand,
  canFinishMatch,
  canCancelMatch,
  finishDialogVisible,
  finishHostScore,
  finishAwayScore,
  handleOpenFinishDialog,
  handleCloseFinishDialog,
  handleFinishMatch,
  cancelDialogVisible,
  cancelDialogState,
  handleCancelMatch,
  handleCancelPrimary,
  handleCancelSecondary,
  handleCancelClose,
  matchScore,
  canManageTeamRegistrations,
  updatingMemberUserId,
  handleManageTeamMemberStatus,
  loadPageData,
} = useMatchDetailPage();

const {
  applications: matchApplications,
  isLoading: applicationsLoading,
  isSelecting: applicationSelecting,
  loadErrorMessage: applicationsError,
  canManageApplications,
  selectOpponent: selectMatchOpponent,
} = useMatchTeamApplications(sourceMatch, loadPageData, confirmRegistrationAction);

const shareCardRegistration = computed<MatchShareRegistrationInput | null>(() => {
  const current = match.value;
  if (!current) return null;
  const fallbackRequired = current.players_per_team ?? null;
  if (teamProgressItems.value.length >= 2) {
    const [home, away] = teamProgressItems.value;
    return {
      mode: "dual",
      home: {
        label: "主队",
        joinedCount: home!.attending,
        requiredCount: home!.required ?? home!.max ?? fallbackRequired,
        avatars: (home!.avatars ?? []).map((item) => ({
          name: item.name,
          avatarUrl: item.avatarUrl,
          tone: item.tone,
        })),
      },
      away: {
        label: "客队",
        joinedCount: away!.attending,
        requiredCount: away!.required ?? away!.max ?? fallbackRequired,
        avatars: (away!.avatars ?? []).map((item) => ({
          name: item.name,
          avatarUrl: item.avatarUrl,
          tone: item.tone,
        })),
      },
    };
  }
  if (teamProgressItems.value.length === 1) {
    const first = teamProgressItems.value[0]!;
    return {
      mode: "single",
      group: {
        joinedCount: first.attending,
        requiredCount: first.required ?? first.max ?? fallbackRequired,
        avatars: (first.avatars ?? []).map((item) => ({
          name: item.name,
          avatarUrl: item.avatarUrl,
          tone: item.tone,
        })),
      },
    };
  }
  return {
    mode: "single",
    group: {
      joinedCount: joinedCount.value,
      requiredCount: selectedGroupMinPlayers.value ?? selectedGroupMaxPlayers.value ?? fallbackRequired,
      avatars: participantPreview.value.map((item) => ({
        name: item.name,
        avatarUrl: item.avatarUrl,
        tone: item.tone,
      })),
    },
  };
});

const pageInstance = getCurrentInstance();

// #ifndef MP-WEIXIN
const { shareCardImageUrl: h5ShareCardImageUrl, refreshShareCard } = useMatchShareCard({
  pageInstance,
  match,
  matchKindLabel,
  homeTeamLabel,
  displayOpponentLabel,
  homeTeamColor,
  homeShortsColor: computed(() => sourceMatch.value?.host_shorts_color || ""),
  homeSocksColor: computed(() => sourceMatch.value?.host_socks_color || ""),
  awayTeamColor,
  awayShortsColor: computed(() => sourceMatch.value?.away_shorts_color || ""),
  awaySocksColor: computed(() => sourceMatch.value?.away_socks_color || ""),
  customBgImageUrl: computed(() => sourceMatch.value?.share_bg_image_url || ""),
  matchClockLabel,
  matchLocation,
  isPickupMatch,
  isVenueMatch,
  registration: shareCardRegistration,
  fallbackImageUrl: shareImageUrl,
});
// #endif

// #ifdef MP-WEIXIN
let triggerPosterShareRefresh: (opts?: { force?: boolean }) => Promise<void> = async () => {};
const shareBg = useMatchShareBg({
  match,
  sourceMatch,
  isGuestMode,
  currentTeam,
  onShareBgChanged: () => triggerPosterShareRefresh({ force: true }),
});
// #endif

const { savedLineup, lineupSummaryText, myLineupRoleText, refreshLineup } = useMatchDetailLineup({
  matchId,
  sourceMatch,
  isGuestMode,
  currentUserId: computed(() => currentUser.value?.id),
});

onShow(() => {
  void refreshShareCover();
  // #ifdef MP-WEIXIN
  void triggerPosterShareRefresh();
  // #endif
  // #ifndef MP-WEIXIN
  void refreshShareCard();
  // #endif
  void refreshLineup();
});

const captainContact = useMatchCaptainContact();
function openMatchEditor() {
  if (!sourceMatch.value) return;
  if (isVenueMatch.value) {
    uni.navigateTo({ url: `/pages/challenges/create-individual/index?mode=venue&editId=${sourceMatch.value.id}` });
    return;
  }
  const page = isPickupMatch.value ? "/pages/challenges/create-individual/index" : "/pages/matches/create/index";
  uni.navigateTo({ url: `${page}?editId=${sourceMatch.value.id}` });
}
function openMatchLineup() {
  const id = sourceMatch.value?.id || matchId.value;
  if (!id) return;
  uni.navigateTo({ url: `/pages/matches/lineup/index?matchId=${encodeURIComponent(id)}` });
}
// 主队管理者可编辑比赛（对手名称与报名上限）；口径与接约申请的管理者判定一致。
const canEditMatch = computed(() => {
  const source = sourceMatch.value;
  if (!source || isGuestMode.value || source.status === "ended" || source.status === "cancelled") return false;
  if (source.publication_mode === "online_pickup" || source.publication_mode === "venue_hosted") return source.created_by_user_id === currentUser.value?.id;
  return !!source?.host_team_id
    && currentTeam.value?.id === source.host_team_id
    && !!currentTeam.value?.canManageTeam;
});
// 仅当详情带主队队长、且当前用户不是主队管理者（口径与接约申请一致：当前球队=主队且有管理权）时展示。
const captainContactCaptain = computed(() => {
  const source = sourceMatch.value;
  if (isGuestMode.value || !source?.host_captain) return null;
  const isHostManager = currentTeam.value?.id === source.host_team_id && !!currentTeam.value?.canManageTeam;
  return isHostManager ? null : source.host_captain;
});

// #ifdef MP-WEIXIN
const mpRedesign = useMatchDetailRedesign({
  pageInstance,
  match,
  sourceMatch,
  matchTeamGroups,
  registrationGroupId,
  homeTeamLabel,
  displayOpponentLabel,
  homeTeamLogoUrl,
  awayTeamLogoUrl,
  homeTeamColor,
  awayTeamColor,
  matchClockLabel,
  matchLocation,
  matchFeeLabel,
  isPickupMatch,
  usesSignupSheet,
  isVenueMatch,
  venueSideCards,
  participantPreview,
  teamMemberCounts: computed(() => ({
    joined: teamMemberRegistrationGroups.value.joined.length,
    leave: teamMemberRegistrationGroups.value.leave.length,
    pending: teamMemberRegistrationGroups.value.pending.length,
  })),
  savedLineup,
  matchApplications,
  canEditMatch,
  canManageApplications,
  canManageTeamRegistrations,
  canRecordScore: matchScore.canRecordScore,
  recordedScore: matchScore.recordedScore,
  canManageShareBg: shareBg.canManageShareBg,
  canFinishMatch,
  canCancelMatch,
  fallbackShareImageUrl: shareImageUrl,
  confirmRegistrationAction,
  handleSelectTeamMemberStand,
  handleSignupSheetCancelRegistration,
});
triggerPosterShareRefresh = mpRedesign.fullPoster.refreshShareCard;
// #endif

const shareCardImageUrl = computed(() => {
  // #ifdef MP-WEIXIN
  return mpRedesign.fullPoster.shareCardImageUrl.value;
  // #endif
  // #ifndef MP-WEIXIN
  return h5ShareCardImageUrl.value;
  // #endif
});

const shareTitle = computed(() => {
  if (!match.value) return "邀请你参加比赛报名";
  return `邀请你报名：${match.value.name}`;
});

const sharePath = computed(() => `/pages/matches/detail?id=${matchId.value || match.value?.id || ""}`);
const teamMemberDialogVisible = ref(false);
const previewAvatar = ref<AvatarItem | null>(null);
const avatarPreviewVisible = ref(false);
const avatarPreviewRendered = ref(false);
const canSharePreviewAvatar = computed(() => !!ownHonorAvatarTeam(previewAvatar.value, currentUser.value?.id));
function sharePreviewAvatar() {
  const teamId = ownHonorAvatarTeam(previewAvatar.value, currentUser.value?.id);
  if (!teamId) return;
  avatarPreviewVisible.value = false;
  uni.navigateTo({ url: `/pages/honors/index?teamId=${teamId}` });
}
function openAvatarPreview(avatar: AvatarItem) {
  previewAvatar.value = { ...avatar };
  avatarPreviewVisible.value = true;
}
onHide(() => {
  avatarPreviewVisible.value = false;
  // #ifdef MP-WEIXIN
  mpRedesign.closeOverlays();
  // #endif
});

function captainIsEmbedded(hasRoster: boolean) {
  // #ifdef MP-WEIXIN
  return hasRoster;
  // #endif
  // #ifndef MP-WEIXIN
  return true;
  // #endif
}

function openMatchHall() {
  // #ifdef MP-WEIXIN
  uni.navigateTo({
    url: "/pages/activities/index",
    fail: () => {
      uni.switchTab({ url: "/pages/activities/index" });
    },
  });
  // #endif
  // #ifndef MP-WEIXIN
  uni.switchTab({ url: "/pages/activities/index" });
  // #endif
}

function handleTeamMemberDialogVisibilityChange(visible: boolean) {
  teamMemberDialogVisible.value = visible;
}

// 加入球队弹框里点「联系队长」：收起加入弹框，打开给队长留言的弹窗。
function handleJoinSheetContactCaptain() {
  joinTeamSheet.requestContactCaptain();
  // #ifdef MP-WEIXIN
  mpRedesign.activeTab.value = "info";
  // #endif
  captainContact.open();
}

onShareAppMessage(() => ({
  title: shareTitle.value,
  path: sharePath.value,
  imageUrl: shareCardImageUrl.value,
}));

onShareTimeline(() => ({
  title: shareTitle.value,
  query: `id=${matchId.value || match.value?.id || ""}`,
  imageUrl: shareCardImageUrl.value,
}));

// #ifdef MP-WEIXIN
const detailTabIndex = computed(() => {
  const idx = mpRedesign.tabs.value.findIndex((t) => t.key === mpRedesign.activeTab.value);
  return idx >= 0 ? idx : 0;
});

const hasDetailStickyRibbon = computed(() =>
  Boolean(
    pendingPaymentFeeLabel.value ||
    isRegistrationReadOnly.value ||
    currentStatus.value === "参加" ||
    currentStatus.value === "请假",
  ),
);

function handleDetailTabSwiperChange(event: { detail?: { current?: number } }) {
  const nextIndex = event?.detail?.current;
  if (typeof nextIndex !== "number") return;
  const nextTab = mpRedesign.tabs.value[nextIndex];
  if (nextTab && nextTab.key !== mpRedesign.activeTab.value) {
    mpRedesign.activeTab.value = nextTab.key;
  }
}
// #endif

// page-meta：主题变量覆盖 + 任一弹层打开时锁定滚动。
const { themePageStyle } = useAccentTheme();
const metaPageStyle = computed(() => {
  let mpOverlayLocked = false;
  // #ifdef MP-WEIXIN
  mpOverlayLocked =
    shareBg.anySheetVisible.value ||
    mpRedesign.rosterSheetVisible.value ||
    mpRedesign.fullPoster.modalVisible.value;
  // #endif
  return [
    themePageStyle.value,
    avatarPreviewRendered.value ||
    teamMemberDialogVisible.value || confirmDialogVisible.value || finishDialogVisible.value || cancelDialogVisible.value || signupSheetVisible.value ||
    captainContact.popupVisible.value ||
    joinTeamSheet.sheetVisible.value ||
    matchScore.dialogVisible.value ||
    mpOverlayLocked
      ? "overflow: hidden;"
      : "",
  ].filter(Boolean).join(";");
});
</script>

<template>
  <page-meta :page-style="metaPageStyle" />
  <view class="app-theme-scope ui-card-page registration-page" :style="[themePageStyle, pageStyle]">
    <!-- #ifdef MP-WEIXIN -->
    <view class="mp-detail-page">
      <template v-if="errorMessage">
        <AppTabHeader title="比赛详情" showBack />
        <view class="registration-content" :style="contentStyle">
          <view class="registration-empty">
            <text>{{ errorMessage }}</text>
            <AppButton @click="openMatchHall">返回约球大厅</AppButton>
          </view>
        </view>
      </template>

      <template v-else-if="isLoading">
        <AppTabHeader title="比赛详情" showBack />
        <view class="registration-content" :style="contentStyle">
          <RunningLoader text="正在前往比赛" />
        </view>
      </template>

      <template v-else-if="match">
        <view class="mp-detail-pinned">
          <MatchDetailHero
            :match="match"
            :publication-mode="sourceMatch?.publication_mode"
            :match-kind-label="matchKindLabel"
            :home-team-label="homeTeamLabel"
            :display-opponent-label="displayOpponentLabel"
            :home-team-color="homeTeamColor"
            :away-team-color="awayTeamColor"
            :home-shorts-color="sourceMatch?.host_shorts_color"
            :home-socks-color="sourceMatch?.host_socks_color"
            :away-shorts-color="sourceMatch?.away_shorts_color"
            :away-socks-color="sourceMatch?.away_socks_color"
            :home-team-logo-url="homeTeamLogoUrl"
            :away-team-logo-url="awayTeamLogoUrl"
            :match-clock-label="matchClockLabel"
            :match-location="matchLocation"
            :fee-label="matchFeeLabel"
            :is-pickup-match="isPickupMatch"
            :is-venue-match="isVenueMatch"
            :venue-left-label="venueSideCards[0]?.title"
            :venue-left-caption="venueSideCards[0]?.caption"
            :venue-left-empty="venueSideCards[0]?.title === '虚位以待'"
            :venue-right-label="venueSideCards[1]?.title"
            :venue-right-caption="venueSideCards[1]?.caption"
            :venue-right-empty="venueSideCards[1]?.title === '虚位以待'"
            :recorded-score="matchScore.recordedScore.value"
            @back="mpRedesign.handleHeroBack"
            @open-location="openMatchLocation"
            @open-roster="mpRedesign.openRosterSheet()"
            @open-poster="void mpRedesign.fullPoster.openPosterModal()"
          />

          <MatchDetailTabs
            :tabs="mpRedesign.tabs.value"
            :active-tab="mpRedesign.activeTab.value"
            @select="mpRedesign.activeTab.value = $event"
          />
        </view>

        <view class="mp-detail-body">
          <swiper
            class="mp-detail-swiper"
            :current="detailTabIndex"
            :duration="260"
            @change="handleDetailTabSwiperChange"
          >
            <swiper-item v-for="tab in mpRedesign.tabs.value" :key="tab.key" class="mp-detail-swiper__item">
              <scroll-view class="mp-detail-scroll" scroll-y enhanced :show-scrollbar="false">
                <view :class="['mp-detail-pane', hasDetailStickyRibbon ? 'mp-detail-pane--with-ribbon' : '']">
                  <MatchSignupTab
                    v-if="tab.key === 'signup'"
                    :publication-mode="sourceMatch?.publication_mode"
                    :home-team-label="homeTeamLabel"
                    :my-team-label="mpRedesign.myRegistrationTeamLabel.value"
                    :selected-group-id="registrationGroupId"
                    :is-pickup-match="usesSignupSheet"
                    :is-venue-match="isVenueMatch"
                    :joined-count="joinedCount"
                    :required-players="selectedGroupMinPlayers ?? 0"
                    :max-players="selectedGroupMaxPlayers ?? 0"
                    :participant-preview="participantPreview"
                    :team-progress="teamProgressItems"
                    :team-member-groups="teamMemberRegistrationGroups"
                    @avatar-select="openAvatarPreview"
                    @open-roster="mpRedesign.openRosterSheet"
                  >
                    <template #venue-sides>
                      <MatchVenueSides
                        v-if="isVenueMatch"
                        :sides="venueSideCards"
                        :can-claim="canClaimSide"
                        :busy="venueSideBusy"
                        @claim="handleClaimSide"
                        @release="handleReleaseSide"
                      />
                    </template>
                  </MatchSignupTab>

                  <MatchLineupTab
                    v-else-if="tab.key === 'lineup'"
                    :saved-lineup="savedLineup"
                    :lineup-summary-text="lineupSummaryText"
                    :my-lineup-role-text="myLineupRoleText"
                    :can-edit-lineup="canEditMatch"
                    :current-user-id="currentUser?.id"
                    @open-lineup="openMatchLineup"
                  />

                  <MatchInfoTab
                    v-else-if="tab.key === 'info'"
                    :match="match"
                    :match-kind-label="matchKindLabel"
                    :match-clock-label="matchClockLabel"
                    :match-location="matchLocation"
                    :fee-label="matchFeeLabel"
                    :countdown-text="countdownText"
                    :is-pickup-match="isPickupMatch"
                    :home-team-label="homeTeamLabel"
                    :display-opponent-label="displayOpponentLabel"
                    :home-team-color="homeTeamColor"
                    :away-team-color="awayTeamColor"
                    :home-shorts-color="sourceMatch?.host_shorts_color"
                    :home-socks-color="sourceMatch?.host_socks_color"
                    :away-shorts-color="sourceMatch?.away_shorts_color"
                    :away-socks-color="sourceMatch?.away_socks_color"
                    @open-location="openMatchLocation"
                  >
                    <template #captain>
                      <MatchCaptainContact
                        v-if="captainContactCaptain && matchId"
                        :captain="captainContactCaptain"
                        :embedded="false"
                        :match-id="matchId"
                        :popup-visible="captainContact.popupVisible.value"
                        :content="captainContact.content.value"
                        :is-submitting="captainContact.isSubmitting.value"
                        @avatar-select="openAvatarPreview"
                        @open="captainContact.open"
                        @close="captainContact.close"
                        @update:content="captainContact.content.value = $event"
                        @submit="void captainContact.submit(matchId)"
                      />
                    </template>
                  </MatchInfoTab>

                  <MatchManageTab
                    v-else-if="tab.key === 'manage'"
                    :can-edit-match="canEditMatch"
                    :can-manage-share-bg="shareBg.canManageShareBg.value"
                    :share-bg-busy="shareBg.isBusy.value"
                    :can-record-score="matchScore.canRecordScore.value"
                    :has-recorded-score="!!matchScore.recordedScore.value"
                    :can-finish-match="canFinishMatch"
                    :can-cancel-match="canCancelMatch && !!sourceMatch"
                    :submitting-status="submittingStatus"
                    @open-lineup="openMatchLineup"
                    @open-poster="void mpRedesign.fullPoster.openPosterModal()"
                    @open-share-bg="shareBg.openShareBgManager"
                    @open-editor="openMatchEditor"
                    @open-score="matchScore.open"
                    @open-finish="handleOpenFinishDialog"
                    @cancel-match="handleCancelMatch"
                  >
                    <template #roster>
                      <MatchManageRosterCard
                        v-if="canManageTeamRegistrations"
                        :team-name="mpRedesign.myRegistrationTeamLabel.value"
                        :groups="teamMemberRegistrationGroups"
                        :disabled="match.status === 3"
                        :updating-user-id="updatingMemberUserId"
                        @change-status="void handleManageTeamMemberStatus($event)"
                      />
                    </template>
                    <template #applications>
                      <MatchTeamApplications
                        v-if="canManageApplications"
                        :applications="matchApplications"
                        :is-loading="applicationsLoading"
                        :is-selecting="applicationSelecting"
                        :load-error-message="applicationsError"
                        @select-opponent="selectMatchOpponent"
                      />
                    </template>
                    <template #finish>
                      <MatchFinishCard
                        v-if="canFinishMatch && !canCancelMatch && sourceMatch"
                        :match="sourceMatch"
                        :submitting-status="submittingStatus"
                        :can-cancel="false"
                        @open-finish-dialog="handleOpenFinishDialog"
                        @cancel-match="handleCancelMatch"
                      />
                    </template>
                    <template #score>
                      <MatchScoreCard
                        v-if="(matchScore.recordedScore.value || matchScore.canRecordScore.value) && sourceMatch"
                        :match="sourceMatch"
                        :recorded-score="matchScore.recordedScore.value"
                        :can-record="matchScore.canRecordScore.value"
                        @open-score-dialog="matchScore.open"
                      />
                    </template>
                  </MatchManageTab>
                </view>
              </scroll-view>
            </swiper-item>
          </swiper>
        </view>

        <MatchDetailStickyBar
          :registration-closed="isRegistrationReadOnly"
          :is-guest-mode="isGuestMode"
          :needs-team-to-register="needsTeamToRegister"
          :is-pickup-match="usesSignupSheet"
          :has-team-roster="mpRedesign.hasTeamRoster.value"
          :current-status="currentStatus"
          :my-team-label="mpRedesign.myRegistrationTeamLabel.value"
          :home-team-label="homeTeamLabel"
          :countdown-text="countdownText"
          :my-registration-count="myRegistrationCount"
          :my-registration-paid="myRegistrationPaid"
          :pending-payment-fee-label="pendingPaymentFeeLabel"
          :can-submit-individual-registration="canSubmitIndividualRegistration"
          :submitting-status="submittingStatus"
          :submitting-payment="submittingPayment"
          :has-recorded-score="!!matchScore.recordedScore.value"
          @open-poster="void mpRedesign.fullPoster.openPosterModal()"
          @open-share="void mpRedesign.fullPoster.openShareModal()"
          @pay-registration="handlePayRegistration"
          @select-individual-signup="handleSelectIndividualSignup"
          @cancel-pickup="void mpRedesign.handleCancelPickupFromBar()"
          @join-team-match="void handleSelectTeamMemberStand(1)"
          @leave-team-match="void handleSelectTeamMemberStand(2)"
          @switch-to-leave="void mpRedesign.handleSwitchTeamToLeave()"
        />
      </template>

      <MatchRosterSheet
        :visible="mpRedesign.rosterSheetVisible.value"
        :title="mpRedesign.rosterSheetTitle.value"
        :initial-tab="mpRedesign.rosterSheetTab.value"
        :has-team-tabs="mpRedesign.rosterSheetHasTeamTabs.value"
        :team-groups="teamMemberRegistrationGroups"
        :simple-list="mpRedesign.rosterSheetSimpleList.value"
        @close="mpRedesign.closeRosterSheet"
        @avatar-select="openAvatarPreview"
      />

      <MatchPosterModal
        :visible="mpRedesign.fullPoster.modalVisible.value"
        :mode="mpRedesign.fullPoster.modalMode.value"
        :share-card-ready="mpRedesign.fullPoster.shareCardReady.value"
        :image-path="mpRedesign.fullPoster.posterImagePath.value"
        :image-paths="mpRedesign.fullPoster.posterImagePaths.value"
        :is-generating="mpRedesign.fullPoster.isGenerating.value"
        :error-message="mpRedesign.fullPoster.errorMessage.value"
        :presets="mpRedesign.fullPoster.presetOptions.value"
        :selected-preset-id="mpRedesign.fullPoster.selectedPresetId.value"
        @close="mpRedesign.fullPoster.closePosterModal"
        @retry="void mpRedesign.fullPoster.retryPoster()"
        @select-preset="void mpRedesign.fullPoster.selectPreset($event)"
        @preview="mpRedesign.fullPoster.previewPosterImage"
        @share-friends="mpRedesign.fullPoster.sharePosterToFriends"
        @save-album="void mpRedesign.fullPoster.savePosterToAlbum()"
      />
    </view>
    <!-- #endif -->

    <!-- #ifndef MP-WEIXIN -->
    <!-- 导航标题用比赛名（加载前回落通用标题），页面卡片内不再重复大标题。 -->
    <AppTabHeader :title="match?.name || '比赛报名'" showBack />

    <view class="registration-content" :style="contentStyle">
      <view v-if="errorMessage" class="registration-empty">
        <text>{{ errorMessage }}</text>
        <AppButton @click="openMatchHall">返回约球大厅</AppButton>
      </view>
      <RunningLoader v-else-if="isLoading" text="正在前往比赛" />

      <view v-else-if="match" class="registration-shell">
      <MatchIndividualRegistration
        @avatar-select="openAvatarPreview"
        :match="match"
        :match-kind-label="matchKindLabel"
        :home-team-label="homeTeamLabel"
        :display-opponent-label="displayOpponentLabel"
        :home-team-color="homeTeamColor"
        :away-team-color="awayTeamColor"
        :home-team-logo-url="homeTeamLogoUrl"
        :away-team-logo-url="awayTeamLogoUrl"
        :match-clock-label="matchClockLabel"
        :match-location="matchLocation"
        :participant-preview="participantPreview"
        :joined-count="joinedCount"
        :required-players="selectedGroupMinPlayers ?? 0"
        :max-players="selectedGroupMaxPlayers ?? 0"
        :countdown-text="countdownText"
        :submitting-status="submittingStatus"
        :individual-cta-label="individualCtaLabel"
        :is-guest-mode="isGuestMode"
        :can-submit-individual-registration="canSubmitIndividualRegistration"
        :registration-closed="isRegistrationReadOnly"
        :is-pickup-match="usesSignupSheet"
        :hide-team-board="isVenueMatch"
        :my-registration-paid="myRegistrationPaid"
        :fee-label="matchFeeLabel"
        :team-progress="teamProgressItems"
        :pending-payment-fee-label="pendingPaymentFeeLabel"
        :pending-payment-title="currentStatus === '参加' ? `已报 ${myRegistrationCount} 人 · 报名费待支付` : ''"
        :submitting-payment="submittingPayment"
        :team-member-registration-groups="teamMemberRegistrationGroups"
        @open-location="openMatchLocation"
        @select-individual-signup="handleSelectIndividualSignup"
        @pay-registration="handlePayRegistration"
        @select-team-member-stand="handleSelectTeamMemberStand"
        @dialog-visibility-change="handleTeamMemberDialogVisibilityChange"
      >
        <template #venue-sides>
          <MatchVenueSides
            v-if="isVenueMatch"
            :sides="venueSideCards"
            :can-claim="canClaimSide"
            :busy="venueSideBusy"
            @claim="handleClaimSide"
            @release="handleReleaseSide"
          />
        </template>
        <template #captain="{ embedded }">
      <!-- 联系主队队长：入口在此，往来留言在消息中心查看。 -->
      <MatchCaptainContact
        @avatar-select="openAvatarPreview"
        v-if="captainContactCaptain && matchId"
        :captain="captainContactCaptain"
        :embedded="captainIsEmbedded(embedded)"
        :match-id="matchId"
        :popup-visible="captainContact.popupVisible.value"
        :content="captainContact.content.value"
        :is-submitting="captainContact.isSubmitting.value"
        @open="captainContact.open"
        @close="captainContact.close"
        @update:content="captainContact.content.value = $event"
        @submit="void captainContact.submit(matchId)"
      />
        </template>
      </MatchIndividualRegistration>

      <!-- 管理区收拢：编辑/接约申请/收尾集中在同一「比赛管理」分区，各功能保留原角色门控。 -->
      <view
        v-if="canEditMatch || canManageApplications || ((canFinishMatch || canCancelMatch) && sourceMatch)"
        class="match-admin-zone"
      >
        <SectionHeader title="比赛管理" />
        <AppSurface v-if="canEditMatch || (canCancelMatch && sourceMatch)" variant="outlined">
          <view class="match-manage-actions">
            <button v-if="canEditMatch" class="match-manage-action" hover-class="match-manage-action--pressed" :disabled="submittingStatus" @tap="openMatchEditor">
              修改比赛
            </button>
            <button v-if="canCancelMatch && sourceMatch" class="match-manage-action match-manage-action--cancel" hover-class="match-manage-action--pressed" :disabled="submittingStatus" @tap="handleCancelMatch">
              {{ submittingStatus ? '处理中…' : '取消比赛' }}
            </button>
          </view>
        </AppSurface>

        <!-- 接约申请是主队管理功能，不依赖“球队报名”标签（Go 比赛没有该标签）。 -->
        <MatchTeamApplications
          v-if="canManageApplications"
          :applications="matchApplications"
          :is-loading="applicationsLoading"
          :is-selecting="applicationSelecting"
          :load-error-message="applicationsError"
          @select-opponent="selectMatchOpponent"
        />
        <!-- 主队管理方在比赛过结束时间后收尾比赛。 -->
        <MatchFinishCard
          v-if="canFinishMatch && !canCancelMatch && sourceMatch"
          :match="sourceMatch"
          :submitting-status="submittingStatus"
          :can-cancel="false"
          @open-finish-dialog="handleOpenFinishDialog"
          @cancel-match="handleCancelMatch"
        />
      </view>
      <!-- 比分卡：已录入对比分时所有人可见；比赛管理员可录入/修正。 -->
      <MatchScoreCard
        v-if="(matchScore.recordedScore.value || matchScore.canRecordScore.value) && sourceMatch"
        :match="sourceMatch"
        :recorded-score="matchScore.recordedScore.value"
        :can-record="matchScore.canRecordScore.value"
        @open-score-dialog="matchScore.open"
      />
      </view>
    </view>
    <!-- #endif -->

  <ConfirmDialog
    :visible="confirmDialogVisible"
    :title="confirmDialogState.title"
    :message="confirmDialogState.message"
    :highlight="confirmDialogState.highlight"
    :primary-icon="confirmDialogState.primaryIcon"
    :secondary-icon="confirmDialogState.secondaryIcon"
    :primary-text="confirmDialogState.primaryText"
    :secondary-text="confirmDialogState.secondaryText"
    :primary-tone="confirmDialogState.primaryTone"
    :loading="submittingStatus"
    @primary="handleConfirmPrimary"
    @secondary="handleConfirmSecondary"
    @close="handleConfirmClose"
  />

  <!-- 结束比赛：主按钮=正常结束（微信端支持选填比分），次按钮=取消比赛，遮罩/× 只是关闭不改动状态。
       赛前支付的比赛不支持取消（后端同样拦截），只保留正常结束。 -->
  <!-- #ifdef MP-WEIXIN -->
  <MatchFinishDialog
    :visible="finishDialogVisible"
    :host-team-label="sourceMatch?.host_team_name || '主队'"
    :away-team-label="sourceMatch?.away_team_name || sourceMatch?.opponent_name || '客队'"
    :host-score="finishHostScore"
    :away-score="finishAwayScore"
    :can-cancel="sourceMatch?.payment_mode !== 'prepaid'"
    :submitting="submittingStatus"
    @update:host-score="finishHostScore = $event"
    @update:away-score="finishAwayScore = $event"
    @finish="handleFinishMatch('ended')"
    @cancel-match="handleFinishMatch('cancelled')"
    @close="handleCloseFinishDialog"
  />
  <!-- #endif -->
  <!-- #ifndef MP-WEIXIN -->
  <ConfirmDialog
    :visible="finishDialogVisible"
    title="结束比赛"
    message="比赛时间已过，请选择本场比赛的最终结果。"
    primary-text="比赛结束"
    :secondary-text="sourceMatch?.payment_mode === 'prepaid' ? '' : '比赛取消'"
    :loading="submittingStatus"
    @primary="handleFinishMatch('ended')"
    @secondary="handleFinishMatch('cancelled')"
    @close="handleCloseFinishDialog"
  />
  <!-- #endif -->

  <!-- 赛前取消比赛：创建者二次确认（danger），确认后提交 cancelled。 -->
  <ConfirmDialog
    :visible="cancelDialogVisible"
    :title="cancelDialogState.title"
    :message="cancelDialogState.message"
    :highlight="cancelDialogState.highlight"
    :primary-text="cancelDialogState.primaryText"
    :secondary-text="cancelDialogState.secondaryText"
    :primary-tone="cancelDialogState.primaryTone"
    :loading="submittingStatus"
    @primary="handleCancelPrimary"
    @secondary="handleCancelSecondary"
    @close="handleCancelClose"
  />

  <!-- 录入比分：比赛管理员专用。 -->
  <MatchScoreDialog
    :visible="matchScore.dialogVisible.value"
    :host-team-label="sourceMatch?.host_team_name || '主队'"
    :away-team-label="sourceMatch?.away_team_name || sourceMatch?.opponent_name || '客队'"
    :host-score="matchScore.hostScore.value"
    :away-score="matchScore.awayScore.value"
    :submitting="matchScore.isSubmitting.value"
    @close="matchScore.close"
    @update:host-score="matchScore.hostScore.value = $event"
    @update:away-score="matchScore.awayScore.value = $event"
    @submit="void matchScore.submit()"
  />

  <!-- 非比赛球队成员：加入主队球队（无密码直接加入，有密码可输入或转联系队长）。 -->
  <MatchJoinTeamSheet
    :visible="joinTeamSheet.sheetVisible.value"
    :match="sourceMatch"
    :needs-password="joinTeamSheet.needsPassword.value"
    :password="joinTeamSheet.password.value"
    :is-submitting="joinTeamSheet.isSubmitting.value"
    @close="joinTeamSheet.close"
    @confirm="void joinTeamSheet.confirmJoin()"
    @update:password="joinTeamSheet.password.value = $event"
    @contact-captain="handleJoinSheetContactCaptain"
  />

  <!-- 散人约球：报名人数选择（一人可代朋友报名，费用按人数合计）。 -->
  <MatchSignupCountSheet
    :visible="signupSheetVisible"
    :max-count="signupMaxCount"
    :current-count="currentStatus === '参加' ? myRegistrationCount : 1"
    :fee-per-person-label="feePerPersonLabel"
    :fee-type="sourceMatch?.fee_type"
    :submitting="submittingStatus"
    :can-cancel="currentStatus === '参加' && !myRegistrationPaid"
    @close="closeSignupSheet"
    @confirm="handleSignupSheetConfirm"
    @cancel-registration="handleSignupSheetCancelRegistration"
  />
  <AvatarPreviewDialog
    :visible="avatarPreviewVisible"
    :avatar="previewAvatar"
    :can-share="canSharePreviewAvatar"
    @share="sharePreviewAvatar"
    @close="avatarPreviewVisible = false"
    @presence="avatarPreviewRendered = $event"
  />
  <!-- #ifdef MP-WEIXIN -->
  <MatchShareBgSheet
    :visible="shareBg.shareBgSheetVisible.value"
    :team-name="shareBg.hostTeamName.value"
    :current-bg-url="shareBg.currentBgUrl.value"
    :backgrounds="shareBg.teamBackgrounds.value"
    :loading="shareBg.isLoadingMeta.value"
    :busy="shareBg.isBusy.value"
    :has-access="shareBg.hasCustomShareBgAccess.value"
    :vip-summary-text="shareBg.vipSummaryText.value"
    @close="shareBg.closeShareBgSheet"
    @select-default="void shareBg.handleSelectDefault()"
    @select-background="void shareBg.handleSelectBackground($event)"
    @upload-new="shareBg.handleUploadNew"
    @open-vip="shareBg.openVipSheet()"
  />
  <TeamVipSheet
    :visible="shareBg.vipSheetVisible.value"
    :team-id="shareBg.hostTeamId.value"
    :team-name="shareBg.hostTeamName.value"
    :vip-status="shareBg.teamVipStatus.value"
    :is-vip="currentTeam?.isVip"
    :vip-until="currentTeam?.vipUntil"
    :vip-credits="currentTeam?.vipCredits"
    @close="shareBg.closeVipSheet"
    @purchased="void shareBg.handleVipPurchased()"
  />
  <canvas id="match-share-card-canvas" type="2d" class="match-share-canvas" />
  <canvas id="match-full-poster-canvas" type="2d" class="match-poster-canvas" />
  <!-- #endif -->
  </view>
</template>

<style scoped>
@import "@/styles/page-surfaces.css";
.registration-page {
  min-height: 100vh;
  padding-left: 24rpx;
  padding-right: 24rpx;
  background: var(--ui-color-page);
  box-sizing: border-box;
}

.registration-shell {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

/* 管理区：独立分区收拢编辑/接约/收尾，内部各功能仍按角色单独显隐。 */
.match-admin-zone {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.match-manage-actions { display: flex; flex-wrap: wrap; gap: 16rpx; }
.match-manage-action {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 180rpx;
  min-width: 0;
  min-height: 72rpx;
  margin: 0;
  padding: 12rpx 16rpx;
  border: 0;
  border-radius: var(--ui-radius-button);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-text);
  font-size: 26rpx;
  font-weight: 500;
  line-height: 1.4;
}
.match-manage-action::after { border: 0; }
.match-manage-action--cancel { background: var(--ui-color-danger-bg); color: var(--ui-color-danger-fg); }
.match-manage-action--pressed { box-shadow: var(--ui-shadow-control-pressed); }
.match-manage-action[disabled] { opacity: 0.5; }

.registration-empty {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  align-items: center;
  justify-content: center;
  min-height: 520rpx;
  color: var(--ui-color-text-muted);
  font-size: 30rpx;
  font-weight: 400;
}

/* #ifdef H5 */
.registration-page {
  width: 100%;
  max-width: 750rpx;
  margin: 0 auto;
}

.registration-page :deep(.app-tab-header-shell) {
  left: 50%;
  right: auto;
  width: 100%;
  max-width: 750rpx;
  transform: translateX(-50%);
}
/* #endif */

/* #ifdef MP-WEIXIN */
.registration-page {
  height: 100vh;
  overflow: hidden;
  padding-left: 0;
  padding-right: 0;
  padding-bottom: 0 !important;
  background: #f5f7fb;
}

.mp-detail-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #f5f7fb;
  box-sizing: border-box;
}

.mp-detail-pinned {
  flex-shrink: 0;
  z-index: 20;
}

.mp-detail-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.mp-detail-swiper {
  width: 100%;
  height: 100%;
}

.mp-detail-swiper__item {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}

.mp-detail-scroll {
  width: 100%;
  height: 100%;
}

.mp-detail-pane {
  width: 100%;
  padding: 28rpx 24rpx calc(204rpx + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box;
}

.mp-detail-pane--with-ribbon {
  padding-bottom: calc(272rpx + env(safe-area-inset-bottom, 0px));
}

.match-share-canvas {
  position: fixed;
  left: -4000px;
  top: 0;
  width: 850px;
  height: 680px;
  pointer-events: none;
}

.match-poster-canvas {
  position: fixed;
  left: -4000px;
  top: 900px;
  width: 750px;
  height: 680px;
  pointer-events: none;
}
/* #endif */
</style>
