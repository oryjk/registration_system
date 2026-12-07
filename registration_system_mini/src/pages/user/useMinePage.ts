import { beijingStartOfDay, parseDateValue } from "@/utils/datetime";
import { computed, ref } from "vue";
import { getTeamAttendanceSummary } from "@/api/team";
import { getTeamFundBalances } from "@/api/teamFund";
import { getWallet } from "@/api/wallet";
import type { MineMatchSummary, MineStatItem } from "./mineTypes";
import {
  buildMineAttendanceSummary,
  createEmptyMineAttendanceSummary,
  type MineAttendanceSummaryViewModel,
  type MineAttendanceTab,
} from "./mineAttendanceState";
import { buildMineOverviewState } from "./mineOverviewState";
import { loadAllMyMatches } from "./myMatchesData";
import { useNotificationCenter } from "@/stores/notificationCenter";
import { useTeamContext } from "@/stores/teamContext";
import { useMiniReviewStatus } from "@/stores/miniReview";
import { clearSession, resetLocalSession } from "@/stores/appSession";
import { useConfirmDialog } from "@/components/ui/useConfirmDialog";
import { PRODUCT_OWNER_USER_ID } from "@/config/productOwner";
import { hasManualLogout } from "@/utils/authStorage";
import { getCustomNavMetrics } from "@/utils/customNav";
import { getCurrentYearDateRange } from "@/utils/dateRange";
import { useMineImpersonation } from "./mineImpersonation";
import {
  resolveUserDisplayName,
} from "@/utils/viewModels";

export function useMinePage() {
  const {
    currentTeam,
    currentUser,
    teamProfiles,
    switchTeam,
    ensureSessionReady,
    ensureTeamDetailLoaded,
    refreshSessionContext,
  } = useTeamContext();
  const { shouldHideCreationEntrances } = useMiniReviewStatus();
  const { unreadCount, setUnreadCount, syncUnreadCount } = useNotificationCenter();
  const {
    confirmDialogVisible,
    confirmDialogState,
    confirm,
    handleConfirmPrimary,
    handleConfirmSecondary,
    handleConfirmClose,
  } = useConfirmDialog();
  const navMetrics = getCustomNavMetrics();

  // 身份切换（impersonate）调试面板：产品负责人可切换为任意用户复现问题，切换态下任何人可见恢复入口。
  const {
    impersonating,
    impersonationPanelVisible,
    impersonationCanSwitch,
    impersonationCurrentName,
    impersonationKeyword,
    impersonationResults,
    impersonationSearching,
    impersonationSwitching,
    impersonationRestoring,
    impersonationSearched,
    syncImpersonationState,
    handleImpersonationSearch,
    handleImpersonationSwitch,
    handleImpersonationRestore,
  } = useMineImpersonation({
    currentUser,
    confirm,
    reload: () => loadPageData(),
  });

  const isLoading = ref(false);
  const isSwitchingTeam = ref(false);
  const hasLoadedOnce = ref(false);
  const errorMessage = ref("");
  const myMatches = ref<MineMatchSummary[]>([]);
  const overviewDigest = ref({
    activityCount: 0,
    teamCount: 0,
    totalHoursLabel: "0h",
  });
  const walletSummary = ref({
    balanceLabel: "¥0.00",
    totalExpenseLabel: "¥0.00",
    latestExpenseLabel: "暂无支出",
  });
  const attendanceSummary = ref<MineAttendanceSummaryViewModel>(createEmptyMineAttendanceSummary(false));
  let attendanceLoadVersion = 0;

  const displayName = computed(() => resolveUserDisplayName(currentUser.value));
  // 「设置」入口只对产品负责人账号显示，页内为运营/验证工具集合。
  const settingsEntryVisible = computed(() => currentUser.value?.id === PRODUCT_OWNER_USER_ID);
  const showInitialLoadingState = computed(() => isLoading.value && !hasLoadedOnce.value);
  const visibleErrorMessage = computed(() => currentUser.value ? errorMessage.value : "");
  const contentStyle = computed(() => ({
    paddingTop: `${navMetrics.pageTopPadding + 8}px`,
  }));
  const currentTeamJoinedDaysLabel = computed(() => {
    const joinedAt = currentTeam.value?.joinedAt;
    if (!joinedAt) return "";

    const joinedTime = parseDateTime(joinedAt);
    if (!Number.isFinite(joinedTime)) return "";

    const todayStart = todayStartTimestamp();
    const joinedStart = beijingStartOfDay(joinedTime);
    const days = Math.max(1, Math.floor((todayStart - joinedStart) / 86_400_000) + 1);
    return `${days} 天`;
  });
  const mineStats = computed<MineStatItem[]>(() => [
    {
      key: "matches",
      label: "今年比赛",
      value: String(overviewDigest.value.activityCount),
      unit: "次",
      tone: "accent",
    },
    {
      key: "teams",
      label: "加入球队",
      value: String(overviewDigest.value.teamCount),
      unit: "支",
      tone: "plain",
    },
    {
      key: "hours",
      label: "今年时长",
      value: overviewDigest.value.totalHoursLabel,
      tone: "plain",
    },
    {
      key: "joinedDays",
      label: "加入当前球队",
      value: currentTeamJoinedDaysLabel.value || "0 天",
      tone: "plain",
    },
  ]);

  function parseDateTime(value: string) {
    return parseDateValue(value).getTime();
  }

  function todayStartTimestamp() {
    return beijingStartOfDay();
  }

  function resetPageState(message = "已退出登录，请点击顶部卡片重新登录") {
    hasLoadedOnce.value = false;
    isSwitchingTeam.value = false;
    errorMessage.value = message;
    myMatches.value = [];
    overviewDigest.value = {
      activityCount: 0,
      teamCount: 0,
      totalHoursLabel: "0h",
    };
    walletSummary.value = {
      balanceLabel: "¥0.00",
      totalExpenseLabel: "¥0.00",
      latestExpenseLabel: "暂无支出",
    };
    attendanceLoadVersion += 1;
    attendanceSummary.value = createEmptyMineAttendanceSummary(false);
    setUnreadCount(0);
  }

  async function loadAttendanceSummary(teamId: number | undefined, userId: number | undefined) {
    let shouldLoadAttendance = false;
    // #ifdef MP-WEIXIN
    shouldLoadAttendance = true;
    // #endif
    if (!shouldLoadAttendance) return;

    const requestVersion = ++attendanceLoadVersion;
    if (!teamId || !userId) {
      attendanceSummary.value = createEmptyMineAttendanceSummary(false);
      return;
    }

    try {
      const [allTimeSummary, yearSummary] = await Promise.all([
        getTeamAttendanceSummary(teamId),
        getTeamAttendanceSummary(teamId, getCurrentYearDateRange()),
      ]);
      if (
        requestVersion !== attendanceLoadVersion
        || hasManualLogout()
        || currentTeam.value?.id !== teamId
        || currentUser.value?.id !== userId
      ) {
        return;
      }
      attendanceSummary.value = buildMineAttendanceSummary(allTimeSummary, yearSummary, userId, true);
    } catch {
      if (requestVersion !== attendanceLoadVersion) return;
      attendanceSummary.value = createEmptyMineAttendanceSummary(true);
    }
  }

  async function loadPageData(options?: { preserveContent?: boolean }) {
    const preserveContent = !!options?.preserveContent && hasLoadedOnce.value;
    syncImpersonationState();

    if (preserveContent) {
      isSwitchingTeam.value = true;
    } else {
      isLoading.value = true;
    }
    errorMessage.value = "";

    try {
      if (hasManualLogout()) {
        resetPageState("登录后可以查看你的比赛、出勤、钱包和球队数据");
        hasLoadedOnce.value = true;
        return;
      }

      await ensureSessionReady();
      const activeTeamId = currentTeam.value?.id;
      if (activeTeamId) {
        await ensureTeamDetailLoaded(activeTeamId);
      }
      let shouldFetchTeamFundBalances = false;
      // #ifdef MP-WEIXIN
      shouldFetchTeamFundBalances = true;
      // #endif
      const [matches, wallet, teamFundBalances] = await Promise.all([
        loadAllMyMatches(),
        getWallet(),
        shouldFetchTeamFundBalances ? getTeamFundBalances().catch(() => null) : Promise.resolve(null),
      ]);
      const overview = buildMineOverviewState(matches, wallet, new Date(), teamFundBalances);

      myMatches.value = overview.matches;
      overviewDigest.value = {
        activityCount: overview.activityCount,
        teamCount: teamProfiles.value.length,
        totalHoursLabel: overview.totalHoursLabel,
      };
      walletSummary.value = overview.walletSummary;
      // 微信端个人中心内嵌统计摘要：与主流程并行刷新，不阻断资料/球队/比赛首屏展示。
      void loadAttendanceSummary(currentTeam.value?.id, currentUser.value?.id);
      // 未读角标以服务端为准：进入「我的」只同步真实未读数，不再本地清零（清零只发生在消息中心已读/退出登录）。
      void syncUnreadCount({ skipEnsure: true }).catch(() => {});
      hasLoadedOnce.value = true;
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : "个人中心数据加载失败";
    } finally {
      if (preserveContent) {
        isSwitchingTeam.value = false;
      } else {
        isLoading.value = false;
      }
    }
  }

  function handleSwitchTeam(teamId: number) {
    if (!teamId || currentTeam.value?.id === teamId || isSwitchingTeam.value) return;
    switchTeam(teamId);
    void loadPageData({ preserveContent: true });
  }

  function handleEditProfile() {
    uni.navigateTo({ url: "/pages/profile/setup/index?mode=edit" });
  }

  function handleCompleteProfile() {
    uni.navigateTo({ url: "/pages/profile/setup/index" });
  }

  function openSettings() {
    uni.navigateTo({ url: "/pages/user/settings/index" });
  }

  function openTeamDetail(teamId?: number) {
    const targetId = teamId ?? currentTeam.value?.id;
    if (!targetId) return;
    uni.navigateTo({ url: `/pages/teams/detail/index?teamId=${targetId}` });
  }

  function openTeamManage(teamId?: number) {
    return openTeamDetail(teamId);
  }

  function openUserMatches() {
    uni.navigateTo({ url: "/pages/user/matches/index" });
  }

  function openMatchDetail(matchId: string) {
    uni.navigateTo({ url: `/pages/matches/detail?id=${matchId}` });
  }

  function openBilling() {
    uni.navigateTo({ url: "/pages/billing/index" });
  }

  function openNotifications() {
    uni.navigateTo({ url: "/pages/notifications/index" });
  }

  function openTeamStats(tab: MineAttendanceTab = "records") {
    let useNonTabNavigation = false;
    // #ifdef MP-WEIXIN
    useNonTabNavigation = true;
    // #endif
    if (useNonTabNavigation) {
      uni.navigateTo({ url: `/pages/teams/index?tab=${tab}` });
      return;
    }
    uni.switchTab({ url: "/pages/teams/index" });
  }

  function openMyHonor() {
    if (!currentTeam.value || !currentUser.value) return;
    uni.navigateTo({ url: `/pages/honors/index?teamId=${currentTeam.value.id}` });
  }

  function confirmDialog(options: { title: string; content: string; confirmText?: string; danger?: boolean }): Promise<boolean> {
    return confirm(options);
  }

  async function handleLogin() {
    if (currentUser.value) return;
    uni.showLoading({ title: "登录中...", mask: true });
    try {
      await refreshSessionContext();
      await loadPageData();
    } catch (error) {
      uni.showToast({ title: error instanceof Error ? error.message : "登录失败", icon: "none" });
    } finally {
      uni.hideLoading();
    }
  }

  async function handleLogout() {
    if (!currentUser.value) {
      resetPageState();
      return;
    }
    const confirmed = await confirmDialog({
      title: "退出登录",
      content: "退出后会清空本地会话，需要你手动再次点击顶部卡片重新登录。",
    });    if (!confirmed) return;
    clearSession();
    resetPageState();
    uni.showToast({ title: "已退出登录", icon: "none" });
  }

  // 清空本机数据兜底：清掉登录态与本地偏好后原地静默重建会话（微信登录无感）。
  async function handleClearLocalData() {
    const confirmed = await confirmDialog({
      title: "清空本机数据",
      content: "将清除登录态与本地偏好（当前球队、身份选择），随后自动重新登录。遇到页面异常、数据错乱等疑难问题时使用。",
      confirmText: "清空并重登",
      danger: true,
    });
    if (!confirmed) return;

    uni.showLoading({ title: "重置中...", mask: true });
    try {
      resetLocalSession();
      await refreshSessionContext();
      await loadPageData();
      uni.showToast({ title: "已重置本机数据", icon: "none" });
    } catch (error) {
      // 重置本身已完成；重建失败时回到未登录视图，可点顶部卡片重试。
      uni.showToast({
        title: error instanceof Error ? error.message : "已重置，恢复登录失败，请点击顶部卡片登录",
        icon: "none",
        duration: 3000,
      });
    } finally {
      uni.hideLoading();
    }
  }


  return {
    currentTeam,
    currentUser,
    teamProfiles,
    shouldHideCreationEntrances,
    isLoading,
    isSwitchingTeam,
    myMatches,
    displayName,
    showInitialLoadingState,
    visibleErrorMessage,
    contentStyle,
    currentTeamJoinedDaysLabel,
    mineStats,
    attendanceSummary,
    walletSummary,
    settingsEntryVisible,
    impersonating,
    impersonationPanelVisible,
    impersonationCanSwitch,
    impersonationCurrentName,
    impersonationKeyword,
    impersonationResults,
    impersonationSearching,
    impersonationSwitching,
    impersonationRestoring,
    impersonationSearched,
    handleImpersonationSearch,
    handleImpersonationSwitch,
    handleImpersonationRestore,
    confirmDialogVisible,
    confirmDialogState,
    handleConfirmPrimary,
    handleConfirmSecondary,
    handleConfirmClose,
    loadPageData,
    handleEditProfile,
    handleCompleteProfile,
    openSettings,
    handleLogin,
    handleLogout,
    handleClearLocalData,
    handleSwitchTeam,
    openTeamManage,
    openUserMatches,
    openMatchDetail,
    openBilling,
    openNotifications,
    openTeamStats,
    openMyHonor,
    unreadCount,
  };
}
