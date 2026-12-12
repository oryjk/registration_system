import { computed, ref, watch, type ComputedRef, type Ref } from "vue";
import type { AvatarItem } from "@/components/ui/avatarTypes";
import type { ConfirmDialogOptions } from "@/components/ui";
import type { BackendActivity } from "@/types/backend";
import type { MatchLineupRecord } from "@/types/lineup";
import type { AppMatchSummary, AppTeamApplication } from "@/types/match";
import type { MatchTeamGroupSummary } from "./detailData";
import type { VenueSideCard } from "./venueSideState";
import { resolveDetailTabs, type MatchDetailTabKey } from "./detailRedesignState";
import type { RosterTabKey } from "./components/MatchRosterSheet.vue";
import type { MatchFullPosterInput } from "./matchPosterCompose";
import { useMatchFullPoster } from "./useMatchFullPoster";

type MaybeReadonlyRef<T> = Ref<T> | ComputedRef<T>;

export interface UseMatchDetailRedesignOptions {
  pageInstance: unknown;
  match: MaybeReadonlyRef<BackendActivity | null>;
  sourceMatch: MaybeReadonlyRef<AppMatchSummary | null>;
  matchTeamGroups: MaybeReadonlyRef<MatchTeamGroupSummary[]>;
  registrationGroupId: MaybeReadonlyRef<string>;
  homeTeamLabel: MaybeReadonlyRef<string>;
  displayOpponentLabel: MaybeReadonlyRef<string>;
  homeTeamLogoUrl: MaybeReadonlyRef<string>;
  awayTeamLogoUrl: MaybeReadonlyRef<string>;
  homeTeamColor: MaybeReadonlyRef<string>;
  awayTeamColor: MaybeReadonlyRef<string>;
  matchClockLabel: MaybeReadonlyRef<string>;
  matchLocation: MaybeReadonlyRef<string>;
  matchFeeLabel: MaybeReadonlyRef<string>;
  isPickupMatch: MaybeReadonlyRef<boolean>;
  usesSignupSheet: MaybeReadonlyRef<boolean>;
  isVenueMatch: MaybeReadonlyRef<boolean>;
  venueSideCards: MaybeReadonlyRef<VenueSideCard[]>;
  participantPreview: MaybeReadonlyRef<AvatarItem[]>;
  teamMemberCounts: MaybeReadonlyRef<{ joined: number; leave: number; pending: number }>;
  savedLineup: MaybeReadonlyRef<MatchLineupRecord | null>;
  matchApplications: MaybeReadonlyRef<AppTeamApplication[]>;
  canEditMatch: MaybeReadonlyRef<boolean>;
  canManageApplications: MaybeReadonlyRef<boolean>;
  canManageTeamRegistrations?: MaybeReadonlyRef<boolean>;
  canRecordScore: MaybeReadonlyRef<boolean>;
  recordedScore: MaybeReadonlyRef<{ host: number; away: number } | null>;
  canManageShareBg: MaybeReadonlyRef<boolean>;
  canFinishMatch: MaybeReadonlyRef<boolean>;
  canCancelMatch: MaybeReadonlyRef<boolean>;
  fallbackShareImageUrl?: MaybeReadonlyRef<string>;
  confirmRegistrationAction: (options: ConfirmDialogOptions) => Promise<boolean>;
  handleSelectTeamMemberStand: (stand: 0 | 1 | 2) => Promise<void>;
  handleSignupSheetCancelRegistration: () => Promise<void>;
}

/**
 * 微信小程序比赛详情页（暗夜球场战报改版）的页面编排状态：
 * 收拢 4-Tab 显隐与激活态、全名单抽屉、全幅分享海报预览及二次确认操作，保持 detail.vue 简洁。
 */
export function useMatchDetailRedesign(options: UseMatchDetailRedesignOptions) {
  const hasTeamRoster = computed(() => {
    const counts = options.teamMemberCounts.value;
    return counts.joined + counts.leave + counts.pending > 0;
  });

  const myRegistrationTeamLabel = computed(() => {
    const activeGroup = options.matchTeamGroups.value.find(
      (group) => group.id === options.registrationGroupId.value,
    );
    if (activeGroup?.kind === "guest_team") {
      return options.sourceMatch.value?.away_team_name || options.displayOpponentLabel.value;
    }
    return options.homeTeamLabel.value;
  });

  const pendingApplicationCount = computed(
    () => options.matchApplications.value.filter((item) => item.status === "pending").length,
  );

  const canShowManageTab = computed(
    () =>
      options.canEditMatch.value ||
      options.canManageApplications.value ||
      Boolean(options.canManageTeamRegistrations?.value) ||
      options.canRecordScore.value ||
      options.canManageShareBg.value ||
      ((options.canFinishMatch.value || options.canCancelMatch.value) && !!options.sourceMatch.value),
  );

  const tabs = computed(() =>
    resolveDetailTabs({
      publicationMode: options.sourceMatch.value?.publication_mode,
      hasSavedLineup: !!options.savedLineup.value,
      canManage: canShowManageTab.value,
      pendingApplicationCount: pendingApplicationCount.value,
    }),
  );

  const activeTab = ref<MatchDetailTabKey>("signup");
  watch(tabs, (nextTabs) => {
    if (!nextTabs.some((tab) => tab.key === activeTab.value)) {
      activeTab.value = "signup";
    }
  });

  const rosterSheetVisible = ref(false);
  const rosterSheetTab = ref<RosterTabKey>("joined");
  const rosterSheetTitle = ref("参赛名单");
  const rosterSheetHasTeamTabs = ref(true);
  const rosterSheetSimpleList = ref<AvatarItem[]>([]);

  function openRosterSheet(payload?: {
    tab: RosterTabKey;
    title: string;
    hasTeamTabs: boolean;
    simpleList?: AvatarItem[];
  }) {
    if (payload) {
      rosterSheetTab.value = payload.tab;
      rosterSheetTitle.value = payload.title;
      rosterSheetHasTeamTabs.value = payload.hasTeamTabs;
      rosterSheetSimpleList.value = payload.simpleList ?? [];
    } else {
      rosterSheetTab.value = "joined";
      rosterSheetHasTeamTabs.value = hasTeamRoster.value && !options.usesSignupSheet.value;
      rosterSheetTitle.value = rosterSheetHasTeamTabs.value
        ? `${myRegistrationTeamLabel.value} · 参赛名单`
        : options.usesSignupSheet.value
          ? "已报名球友名单"
          : "参赛名单";
      rosterSheetSimpleList.value = options.participantPreview.value;
    }
    rosterSheetVisible.value = true;
  }

  function closeRosterSheet() {
    rosterSheetVisible.value = false;
  }

  const fullPosterInput = computed<MatchFullPosterInput | null>(() => {
    const current = options.match.value;
    if (!current) return null;
    const venueLeft = options.isVenueMatch.value ? options.venueSideCards.value[0] : undefined;
    const venueRight = options.isVenueMatch.value ? options.venueSideCards.value[1] : undefined;
    return {
      matchId: options.sourceMatch.value?.id || String(current.id || ""),
      name: current.name,
      publicationMode: options.sourceMatch.value?.publication_mode,
      playersPerTeam: current.players_per_team,
      homeTeamLabel: venueLeft?.title || options.homeTeamLabel.value,
      homeTeamLogoUrl: options.isVenueMatch.value ? "" : options.homeTeamLogoUrl.value,
      homeShirtColor: options.homeTeamColor.value,
      homeShortsColor: options.sourceMatch.value?.host_shorts_color || "",
      homeSocksColor: options.sourceMatch.value?.host_socks_color || "",
      awayTeamLabel: venueRight?.title || options.displayOpponentLabel.value,
      awayTeamLogoUrl: options.isVenueMatch.value ? "" : options.awayTeamLogoUrl.value,
      awayShirtColor: options.awayTeamColor.value,
      awayShortsColor: options.sourceMatch.value?.away_shorts_color || "",
      awaySocksColor: options.sourceMatch.value?.away_socks_color || "",
      isAwayEmpty: options.isVenueMatch.value && venueRight?.title === "虚位以待",
      startTime: current.start_time || current.holding_date,
      endTime: current.end_time,
      clockLabel: options.matchClockLabel.value,
      location: options.matchLocation.value || current.location,
      feeLabel: options.matchFeeLabel.value,
      isPickupMatch: options.isPickupMatch.value,
      recordedScore: options.recordedScore.value,
      customBgImageUrl: options.sourceMatch.value?.share_bg_image_url || "",
    };
  });

  const fullPoster = useMatchFullPoster({
    pageInstance: options.pageInstance,
    posterInput: fullPosterInput,
    fallbackShareImageUrl: options.fallbackShareImageUrl,
  });

  function handleHeroBack() {
    uni.navigateBack({
      fail: () => {
        uni.switchTab({ url: "/pages/home/index" });
      },
    });
  }

  async function handleSwitchTeamToLeave() {
    const confirmed = await options.confirmRegistrationAction({
      title: "改为请假",
      content: "确认取消当前报名并改为请假吗？",
      confirmText: "确认请假",
      cancelText: "再想想",
      danger: true,
    });
    if (!confirmed) return;
    await options.handleSelectTeamMemberStand(2);
  }

  async function handleCancelPickupFromBar() {
    const confirmed = await options.confirmRegistrationAction({
      title: "取消报名",
      content: "确认取消本场散人约球报名吗？",
      confirmText: "取消报名",
      cancelText: "再想想",
      danger: true,
    });
    if (!confirmed) return;
    await options.handleSignupSheetCancelRegistration();
  }

  function closeOverlays() {
    rosterSheetVisible.value = false;
    fullPoster.closePosterModal();
  }

  return {
    hasTeamRoster,
    myRegistrationTeamLabel,
    tabs,
    activeTab,
    rosterSheetVisible,
    rosterSheetTab,
    rosterSheetTitle,
    rosterSheetHasTeamTabs,
    rosterSheetSimpleList,
    openRosterSheet,
    closeRosterSheet,
    fullPoster,
    handleHeroBack,
    handleSwitchTeamToLeave,
    handleCancelPickupFromBar,
    closeOverlays,
  };
}
