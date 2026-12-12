import { usePageRefresh } from "@/composables/usePageRefresh";
import { updateTeamMemberRegistration } from "@/api/match";
import { ApiRequestError } from "@/utils/request";
import { formatDetailFee, isDetailRegistrationReadOnly } from "./detailPresentation";
import { computed, ref } from "vue";
import { onLoad, onUnload } from "@dcloudio/uni-app";
import { MATCH_API_ID_PATTERN, loadAuthenticatedMatchDetailContext, loadPublicMatchDetailData, resolveMatchDetailIdFromOptions, toRegistrationStandCode, type MatchTeamGroupSummary } from "./detailData";
import { useMatchRegistrationPayment } from "./useMatchRegistrationPayment";
import { useTeamContext } from "@/stores/teamContext";
import { hasManualLogout } from "@/utils/authStorage";
import type {
  BackendActivity,
  BackendRegistration,
  BackendTeam,
  BackendTeamMember,
  BackendUser,
} from "@/types/backend";
import type { AppMatchGroupDetail, AppMatchSummary } from "@/types/match";
import { getCustomNavMetrics } from "@/utils/customNav";
import { buildMatchTeamProgress } from "./detailTeamProgress";
import { resolveUserDisplayName, toStandLabel } from "@/utils/viewModels";
import {
  avatarColor,
  byRegistrationTimeAsc,
  buildTeamMemberRegistrationGroups,
  formatClock,
  formatCountdown,
  resolveRegistrationCapacityState,
  resolveRegistrationWindow,
} from "./detailState";
import { useMatchJoinTeam } from "./useMatchJoinTeam";
import { useMatchRegistration } from "./useMatchRegistration";
import { useMatchGuestLogin } from "./useMatchGuestLogin";
import { useMatchTeamLogos } from "./useMatchTeamLogos";
import { useMatchFinish } from "./useMatchFinish";
import { useMatchScore } from "./useMatchScore";
import { useMatchVenueSides } from "./useMatchVenueSides";
import { useConfirmDialog } from "@/components/ui/useConfirmDialog";
import type { ConfirmDialogOptions } from "@/components/ui";

export function useMatchDetailPage() {
  const { currentTeam, currentUser, ensureSessionReady, myTeams } = useTeamContext();
  const {
    confirmDialogVisible,
    confirmDialogState,
    confirm: openConfirmDialog,
    handleConfirmPrimary,
    handleConfirmSecondary,
    handleConfirmClose,
  } = useConfirmDialog();

  const navMetrics = getCustomNavMetrics();
  const matchId = ref("");
  const isLoading = ref(false);
  const errorMessage = ref("");
  const submittingStatus = ref(false);
  const match = ref<BackendActivity | null>(null);
  // 新比赛接口的原始对象：接约申请管理依赖 publication_mode / opponent_state，转换后的 activity 不带这些字段。
  const sourceMatch = ref<AppMatchSummary | null>(null);
  // 球队约队的主/客队报名分组（双方各自的进度）。
  const matchTeamGroups = ref<MatchTeamGroupSummary[]>([]);
  const registrations = ref<BackendRegistration[]>([]);
  const usersById = ref<Record<number, BackendUser>>({});
  const teamsById = ref<Record<number, BackendTeam>>({});
  const currentTeamMembers = ref<BackendTeamMember[]>([]);
  const currentTeamMembersTeamId = ref<number | null>(null);
  const sourceTeamRegistrationCount = ref(0);
  const currentStatus = ref("待定");
  const nowTick = ref(Date.now());
  const isGuestMode = ref(false);
  const registrationGroupId = ref("");
  const hasOpenIndividualGroup = ref(false);
  const preferredRegistrationGroupId = ref("");
  const publicationModeLabel = ref("其他类型");
  const selectedGroupMinPlayers = ref<number | null>(null);
  const selectedGroupMaxPlayers = ref<number | null>(null);
  const selectedGroupKind = ref<AppMatchGroupDetail["kind"] | null>(null);
  const venueGroups = ref<AppMatchGroupDetail[]>([]);

  let countdownTimer: ReturnType<typeof setInterval> | null = null;

  // 底部留白复用全局 token：悬浮操作栏占位 + 与内容间距，兼容全面屏安全区。
  const pageStyle = computed(() => ({
    paddingBottom: "var(--ui-action-bar-clearance)",
  }));

  const contentStyle = computed(() => ({
    paddingTop: `${navMetrics.pageTopPadding + 8}px`,
  }));

  const joinedRegistrations = computed(() => registrations.value.filter((item) => item.stand === 1));
  // 报名人数按人头计：散人约球一人可代多人（registration_count > 1）。
  const joinedCount = computed(() =>
    joinedRegistrations.value.reduce((total, item) => total + item.registration_count, 0) + sourceTeamRegistrationCount.value,
  );
  // 本人当前报名占用的人数；散人约球调整人数面板用它预填与计算费用。
  const myRegistrationCount = computed(() =>
    registrations.value.find((item) => item.user_id === currentUser.value?.id && item.stand === 1)?.registration_count ?? 1,
  );
  const isPickupMatch = computed(() => sourceMatch.value?.publication_mode === "online_pickup");
  const isVenueHosted = computed(() => sourceMatch.value?.publication_mode === "venue_hosted");
  // 散人约球和场馆组局的散人边都可以一人代多人，走人数选择面板。
  const usesSignupSheet = computed(() => isPickupMatch.value
    || (isVenueHosted.value && selectedGroupKind.value === "individual_opponent"));
  const requiredPlayers = computed(() => match.value?.players_per_team ?? 0);
  const maxPlayers = computed(() => {
    const configuredCapacity = match.value?.team_capacity_limit;
    if (!Number.isFinite(configuredCapacity) || (configuredCapacity ?? 0) <= 0) {
      return requiredPlayers.value;
    }
    return Math.max(configuredCapacity ?? requiredPlayers.value, requiredPlayers.value);
  });

  const registrationCapacityState = computed(() =>
    resolveRegistrationCapacityState({
      joinedCount: joinedCount.value,
      teamCapacityLimit: match.value?.team_capacity_limit,
      currentStatus: currentStatus.value,
    }),
  );
  const canSubmitIndividualRegistration = computed(() => !registrationCapacityState.value.isFull);

  const matchClockLabel = computed(() => (match.value ? formatClock(match.value.holding_date) : ""));

  const registrationWindow = computed(() => {
    if (!match.value) {
      return { state: "closed" as const, countdownTarget: null };
    }
    if (!sourceMatch.value) return { state: "closed" as const, countdownTarget: null };
    return resolveRegistrationWindow({
      now: nowTick.value,
      isRegistering: sourceMatch.value.status === "registering",
      registrationStartAt: sourceMatch.value.registration_start_at,
      registrationEndAt: sourceMatch.value.registration_end_at,
      matchEndAt: sourceMatch.value.end_time,
    });
  });

  const registrationWindowState = computed(() => registrationWindow.value.state);
  const isRegistrationClosed = computed(() => registrationWindowState.value !== "open");
  const isRegistrationReadOnly = computed(() => isDetailRegistrationReadOnly(sourceMatch.value, isRegistrationClosed.value, nowTick.value));

  const {
    myRegistrationPaid,
    submittingPayment,
    requiresPrepaidPayment,
    pendingPaymentFeeLabel,
    applyMyRegistrationPaid,
    payRegistrationFee,
  } = useMatchRegistrationPayment({ match, sourceMatch, currentStatus, myRegistrationCount });

  // 散人约球报名人数面板：选择人数（含代报）后提交，费用按人数合计。
  const signupSheetVisible = ref(false);
  const signupMaxCount = computed(() => Math.max(
    maxPlayers.value - joinedCount.value + (currentStatus.value === "参加" ? myRegistrationCount.value : 0),
    1,
  ));
  const matchFeeLabel = computed(() => formatDetailFee(sourceMatch.value));
  const feePerPersonLabel = computed(() => {
    const cents = sourceMatch.value?.fee_per_person_cents ?? 0;
    return cents > 0 ? `¥${(cents / 100).toFixed(2)}` : "";
  });
  function openSignupSheet() {
    signupSheetVisible.value = true;
  }
  function closeSignupSheet() {
    signupSheetVisible.value = false;
  }
  const countdownText = computed(() => {
    const window = registrationWindow.value;
    if (window.state === "closed") return "报名已结束";
    if (window.countdownTarget === null) return "报名进行中";
    const countdown = formatCountdown(window.countdownTarget - nowTick.value);
    return window.state === "not_started" ? `距开放 ${countdown}` : `距截止 ${countdown}`;
  });

  const rosterMatchesRegistrationTeam = computed(() => currentTeamMembersTeamId.value != null
    && matchTeamGroups.value.some(group => group.id === registrationGroupId.value && group.teamId === currentTeamMembersTeamId.value));

  const participantPreview = computed(() =>
    [...joinedRegistrations.value].sort(byRegistrationTimeAsc).map((item) => {
      // 刚报名时 usersById 还没有当前用户（接口只带已有参赛者），回退到会话资料，
      // 保证报名成功后头像和昵称立即可见，不用等刷新。
      const user = usersById.value[item.user_id]
        ?? (item.user_id === currentUser.value?.id ? currentUser.value : undefined);
      const displayName = resolveUserDisplayName(user);
      return {
        id: item.user_id,
        teamId: matchTeamGroups.value.find(group => group.id === registrationGroupId.value)?.teamId ?? undefined,
        name: item.registration_count > 1 ? `${displayName}（${item.registration_count}人）` : displayName,
        avatarUrl: user?.avatar_url ?? "",
        tone: avatarColor(item.user_id),
        teamAttendanceRank: item.team_attendance_rank
          ?? (rosterMatchesRegistrationTeam.value
            ? currentTeamMembers.value.find(member => member.user_id === item.user_id && member.status === 1)?.attendance_rank ?? undefined : undefined),
        teamParticipationPoints: item.team_participation_points
          ?? (rosterMatchesRegistrationTeam.value
            ? currentTeamMembers.value.find(member => member.user_id === item.user_id && member.status === 1)?.participation_points : undefined),
        teamCumulativeParticipationPoints: item.team_cumulative_participation_points
          ?? (rosterMatchesRegistrationTeam.value
            ? currentTeamMembers.value.find(member => member.user_id === item.user_id && member.status === 1)?.cumulative_participation_points : undefined),
        teamParticipationRank: item.team_participation_rank
          ?? (rosterMatchesRegistrationTeam.value
            ? currentTeamMembers.value.find(member => member.user_id === item.user_id && member.status === 1)?.participation_rank ?? undefined : undefined),
        teamAttendedCount: item.team_attended_count
          ?? (rosterMatchesRegistrationTeam.value
            ? currentTeamMembers.value.find(member => member.user_id === item.user_id && member.status === 1)?.attended_count : undefined),
        // 新报名的乐观记录尚无会员字段，只从同一个报名球队的名册补齐。
        isPaidMember: (item.is_paid_member ?? (rosterMatchesRegistrationTeam.value
          && currentTeamMembers.value.find(member => member.user_id === item.user_id && member.status === 1)?.is_paid_member)) === true,
      };
    }),
  );

  const teamProgressItems = computed(() => buildMatchTeamProgress(
    sourceMatch.value,
    matchTeamGroups.value,
    registrationGroupId.value,
    joinedCount.value,
    participantPreview.value,
  ));
  const activeTeamMembers = computed(() => currentTeamMembers.value.filter((member) => member.status === 1));
  const teamMemberRegistrationGroups = computed(() => buildTeamMemberRegistrationGroups({
    members: activeTeamMembers.value,
    rosterMatchesRegistrationTeam: rosterMatchesRegistrationTeam.value,
    teamId: rosterMatchesRegistrationTeam.value ? currentTeamMembersTeamId.value ?? undefined : undefined,
    registrations: registrations.value,
    usersById: usersById.value,
    currentUserId: currentUser.value?.id,
  }));

  const matchKindLabel = computed(() => publicationModeLabel.value);
  // 主队取约队队名；散人约球无球队概念，主客队统一「待定」。
  const homeTeamLabel = computed(() => (isPickupMatch.value ? "待定" : sourceMatch.value?.host_team_name || currentTeam.value?.name || "主队"));
  const displayOpponentLabel = computed(() => (isPickupMatch.value ? "待定" : match.value?.opposing || opponentTeam.value?.name || "对手待定"));
  const homeTeamColor = computed(() => match.value?.color?.trim() || "");
  const awayTeamColor = computed(() => match.value?.opposing_color?.trim() || "");
  const matchLocation = computed(() => match.value?.location || "");

  const opponentTeam = computed(() => {
    if (!match.value || !currentTeam.value) return null;
    const teamIds = [match.value.home_team_id, match.value.away_team_id].filter(
      (value): value is number => typeof value === "number",
    );
    const opponentId = teamIds.find((teamId) => teamId !== currentTeam.value?.id);
    return opponentId ? teamsById.value[opponentId] ?? null : null;
  });

  const { homeTeamLogoUrl, awayTeamLogoUrl } = useMatchTeamLogos({
    sourceMatch,
    teamsById,
    opponentTeam,
    isPickupMatch,
  });

  // 纯球队组比赛 + 用户不是主/客队成员：个人报名没有可提交的组，引导先加入球队。
  const joinTeamSheet = useMatchJoinTeam(computed(() => {
    const source = sourceMatch.value;
    if (!source?.host_team_id) return null;
    return { id: source.host_team_id, name: source.host_team_name || "该球队" };
  }));
  const needsTeamToRegister = computed(() => {
    if (!sourceMatch.value || hasOpenIndividualGroup.value) return false;
    const matchTeamIds = [sourceMatch.value?.host_team_id, sourceMatch.value?.away_team_id]
      .filter((teamId): teamId is number => typeof teamId === "number");
    if (!matchTeamIds.length) return false;
    return !myTeams.value.some((team) => matchTeamIds.includes(team.id));
  });
  const individualCtaLabel = computed(() => {
    if (isGuestMode.value) return "登录后报名";
    if (needsTeamToRegister.value) return "加入球队后可报名";
    if (registrationCapacityState.value.isFull && currentStatus.value !== "参加") return "报名已满";
    if (currentStatus.value !== "参加") return "立即报名";
    // 散人约球已报名：已支付锁定为只读，未支付可调整人数。
    if (usesSignupSheet.value) return myRegistrationPaid.value ? "已报名" : "调整人数";
    return "取消报名";
  });
  function openMatchLocation() {
    if (!match.value || match.value.location_latitude == null || match.value.location_longitude == null) {
      uni.showToast({
        title: "暂无可打开的地图定位",
        icon: "none",
      });
      return;
    }

    uni.openLocation({
      latitude: Number(match.value.location_latitude),
      longitude: Number(match.value.location_longitude),
      name: match.value.name,
      address: match.value.location,
    });
  }

  function confirmRegistrationAction(options: ConfirmDialogOptions) {
    return openConfirmDialog(options);
  }

  const {
    handleGuestLogin,
    handleSessionLoginCompleted,
  } = useMatchGuestLogin({ reload: loadPageData });

  const {
    handleSelectIndividualSignup,
    handleSignupSheetConfirm,
    handleSignupSheetCancelRegistration,
    handleSelectTeamMemberStand,
  } = useMatchRegistration({
    match,
    registrations,
    currentStatus,
    currentUser,
    submittingStatus,
    isGuestMode,
    registrationGroupId,
    needsTeamToRegister,
    openJoinTeamSheet: joinTeamSheet.open,
    canSubmitIndividualRegistration,
    registrationWindowState: computed(() => isRegistrationReadOnly.value && registrationWindowState.value === "open" ? "closed" : registrationWindowState.value),
    ensureSessionReady,
    handleGuestLogin,
    confirmRegistrationAction,
    requiresPrepaidPayment,
    payRegistrationFee,
    isPickupMatch: usesSignupSheet,
    myRegistrationPaid,
    openSignupSheet,
    closeSignupSheet,
    // 场馆组局由服务端决定排到哪边，报名后要重新读取实际所在的报名组。
    reloadAfterChange: () => isVenueHosted.value ? loadPageData({ preserveContent: true }) : Promise.resolve(),
  });

  const venueSides = useMatchVenueSides({
    sourceMatch,
    groups: venueGroups,
    viewer: computed(() => ({
      userId: currentUser.value?.id,
      teamId: currentTeam.value?.id ?? null,
      canManageTeam: !!currentTeam.value?.canManageTeam,
    })),
    nowTick,
    registrationOpen: computed(() => registrationWindowState.value === "open" && !isGuestMode.value),
    confirm: confirmRegistrationAction,
    reload: loadPageData,
  });

  const matchFinish = useMatchFinish({
    sourceMatch,
    currentTeam,
    currentUserId: computed(() => currentUser.value?.id),
    isGuestMode,
    submittingStatus,
    nowTick,
    reload: loadPageData,
  });

  // 比赛管理员（管理端设置的微信用户）录入比分：游客模式不可见。
  const matchScore = useMatchScore({
    sourceMatch,
    // 场馆组局的比分由发布比赛的场馆录入。
    isMatchAdmin: computed(() => !isGuestMode.value && (currentUser.value?.is_match_admin === true
      || (isVenueHosted.value && sourceMatch.value?.created_by_user_id === currentUser.value?.id))),
    reload: loadPageData,
  });

  // 球队管理者（队长/领队）或比赛管理员在详情管理页代改本队队员报名状态。
  const canManageTeamRegistrations = computed(() =>
    !isGuestMode.value
    && Boolean(registrationGroupId.value)
    && rosterMatchesRegistrationTeam.value
    && (Boolean(currentTeam.value?.canManageTeam) || currentUser.value?.is_match_admin === true),
  );
  const updatingMemberUserId = ref<number | null>(null);

  async function handleManageTeamMemberStatus(payload: { userId: number; status: "attending" | "leave" | "unknown" }) {
    if (!canManageTeamRegistrations.value || !matchId.value || !registrationGroupId.value) return;
    if (updatingMemberUserId.value != null) return;
    updatingMemberUserId.value = payload.userId;
    try {
      await updateTeamMemberRegistration(matchId.value, registrationGroupId.value, payload.userId, payload.status);
      await loadPageData({ preserveContent: true });
      const label = payload.status === "attending" ? "已报名" : payload.status === "leave" ? "请假" : "未报名";
      uni.showToast({ title: `已更新为${label}`, icon: "none" });
    } catch (error) {
      const msg = error instanceof ApiRequestError
        ? error.message
        : error instanceof Error
          ? error.message
          : "修改报名状态失败";
      uni.showToast({ title: msg || "修改报名状态失败", icon: "none" });
    } finally {
      updatingMemberUserId.value = null;
    }
  }

  async function loadPageData(options?: { preserveContent?: boolean }) {
    const preserveContent = !!options?.preserveContent && !!match.value;
    isLoading.value = !preserveContent;
    errorMessage.value = "";

    try {
      if (MATCH_API_ID_PATTERN.test(matchId.value)) {
        await ensureSessionReady();
      }
      const publicData = await loadPublicMatchDetailData(matchId.value, currentUser.value?.id, {
        preferredGroupId: preferredRegistrationGroupId.value,
        currentTeamId: currentTeam.value?.id,
      });
      const { activity, activityUsers } = publicData;

      match.value = activity;
      registrations.value = activityUsers;
      usersById.value = publicData.usersById;
      sourceTeamRegistrationCount.value = publicData.sourceTeamRegistrationCount;
      registrationGroupId.value = publicData.registrationGroupId;
      hasOpenIndividualGroup.value = publicData.hasOpenIndividualGroup;
      publicationModeLabel.value = publicData.publicationModeLabel;
      sourceMatch.value = publicData.sourceMatch;
      matchTeamGroups.value = publicData.teamGroups;
      selectedGroupMinPlayers.value = publicData.selectedGroupMinPlayers;
      selectedGroupMaxPlayers.value = publicData.selectedGroupMaxPlayers;
      selectedGroupKind.value = publicData.selectedGroupKind;
      venueGroups.value = publicData.venueGroups;
      currentStatus.value = toStandLabel(toRegistrationStandCode(publicData.myRegistration?.status));
      applyMyRegistrationPaid(!!publicData.myRegistration?.paid);
      teamsById.value = {};
      currentTeamMembers.value = [];
      currentTeamMembersTeamId.value = null;
      isGuestMode.value = hasManualLogout();

      if (isGuestMode.value) {
        return;
      }

      try {
        await ensureSessionReady();

        const context = await loadAuthenticatedMatchDetailContext({
          activity,
          activityUsers,
          myRegistration: publicData.myRegistration,
          currentTeamId: currentTeam.value?.id,
          registrationTeamId: publicData.teamGroups.find(group => group.id === publicData.registrationGroupId)?.teamId ?? null,
          currentUserId: currentUser.value?.id,
        });

        isGuestMode.value = false;
        teamsById.value = context.teamsById;
        currentTeamMembers.value = context.currentTeamMembers;
        currentTeamMembersTeamId.value = context.currentTeamMembersTeamId;
        currentStatus.value = toStandLabel(context.currentUserStand);
      } catch (_sessionError) {
        isGuestMode.value = true;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "比赛报名页加载失败";
      if (preserveContent) {
        uni.showToast({ title: message, icon: "none" });
      } else {
        errorMessage.value = message;
      }
    } finally {
      isLoading.value = false;
    }
  }

  function startCountdownTimer() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(() => {
      nowTick.value = Date.now();
    }, 1000);
  }

  onLoad((options) => {
    matchId.value = resolveMatchDetailIdFromOptions(options as Record<string, unknown> | undefined);
    preferredRegistrationGroupId.value = options?.groupId ?? "";
    startCountdownTimer();
    uni.$on("session:login-completed", handleSessionLoginCompleted);
    void loadPageData();
  });

  usePageRefresh(() => loadPageData({ preserveContent: true }));

  onUnload(() => {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    uni.$off("session:login-completed", handleSessionLoginCompleted);
  });

  return {
    matchId,
    loadPageData,
    pageStyle,
    contentStyle,
    errorMessage,
    isLoading,
    match,
    sourceMatch,
    currentStatus,
    teamProgressItems,
    matchTeamGroups,
    isRegistrationClosed,
    isRegistrationReadOnly,
    registrationWindowState,
    matchKindLabel,
    publicationModeLabel,
    homeTeamLabel,
    displayOpponentLabel,
    homeTeamColor,
    awayTeamColor,
    homeTeamLogoUrl,
    awayTeamLogoUrl,
    matchClockLabel,
    matchLocation,
    joinedCount,
    requiredPlayers,
    selectedGroupMinPlayers,
    selectedGroupMaxPlayers,
    maxPlayers,
    countdownText,
    participantPreview,
    teamMemberRegistrationGroups,
    registrationCapacityState,
    canSubmitIndividualRegistration,
    submittingStatus,
    pendingPaymentFeeLabel,
    submittingPayment,
    handlePayRegistration: payRegistrationFee,
    confirmRegistrationAction,
    confirmDialogVisible,
    confirmDialogState,
    handleConfirmPrimary,
    handleConfirmSecondary,
    handleConfirmClose,
    individualCtaLabel,
    isGuestMode,
    needsTeamToRegister,
    registrationGroupId,
    isPickupMatch,
    usesSignupSheet,
    ...venueSides,
    myRegistrationPaid,
    signupSheetVisible,
    signupMaxCount,
    myRegistrationCount,
    feePerPersonLabel,
    matchFeeLabel,
    closeSignupSheet,
    handleSignupSheetConfirm,
    handleSignupSheetCancelRegistration,
    currentTeam,
    currentUser,
    opponentTeam,
    openMatchLocation,
    handleSelectIndividualSignup,
    joinTeamSheet,
    handleSelectTeamMemberStand,
    ...matchFinish,
    matchScore,
    canManageTeamRegistrations,
    updatingMemberUserId,
    handleManageTeamMemberStatus,
  };
}
