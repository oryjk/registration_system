import { computed, ref } from "vue";
import { useConfirmDialog } from "@/components/ui/useConfirmDialog";
import { putMiniReviewReviewStatus } from "@/api/miniReview";
import { updateMyProfile } from "@/api/user";
import { useTeamContext } from "@/stores/teamContext";
import { useMiniReviewStatus } from "@/stores/miniReview";
import { MINI_PROGRAM_VERSION } from "@/config/generatedMiniProgramVersion";
import { PRODUCT_OWNER_USER_ID } from "@/config/productOwner";
import { loadMiniAppRuntimeConfig } from "@/config/runtimeConfig";
import type { BackendMiniReviewStatus } from "@/types/backend";

const MINI_PROJECT_CODE = "registration_system_mini";

/** 「我的 → 设置」页：产品负责人专用的运营/验证工具集合。 */
export function useSettingsPage() {
  const { currentUser, ensureSessionReady, refreshSessionContext } = useTeamContext();
  const {
    reviewMode,
    shouldHideCreationEntrances,
    fetchRemoteMiniReviewStatus,
    applyManualReviewStatus,
  } = useMiniReviewStatus();

  const isLoading = ref(false);
  const isUpdatingReviewStatus = ref(false);
  const clearProfileEnabled = ref(false);
  const reviewToggleEnabled = ref(false);
  const displayedReviewMode = ref(reviewMode.value);
  const {
    confirmDialogVisible,
    confirmDialogState,
    confirm: confirmDialog,
    handleConfirmPrimary,
    handleConfirmSecondary,
    handleConfirmClose,
    handleConfirmLink,
  } = useConfirmDialog();

  const isOwner = computed(() => currentUser.value?.id === PRODUCT_OWNER_USER_ID);

  async function loadPageData() {
    isLoading.value = true;
    try {
      await ensureSessionReady();
      const runtimeConfig = await loadMiniAppRuntimeConfig();
      // 各设置项仍由管理端「系统设置」开关控制，页面只负责收拢入口。
      clearProfileEnabled.value = runtimeConfig.debug.clear_profile_enabled;
      reviewToggleEnabled.value =
        runtimeConfig.debug.review_status_toggle_enabled && isOwner.value;
      if (reviewToggleEnabled.value) {
        try {
          const remoteStatus = await fetchRemoteMiniReviewStatus();
          displayedReviewMode.value = remoteStatus.is_reviewing;
        } catch {
          displayedReviewMode.value = reviewMode.value;
        }
      }
    } finally {
      isLoading.value = false;
    }
  }

  async function handleClearProfile() {
    if (!currentUser.value) return;
    const confirmed = await confirmDialog({
      title: "清除头像和昵称",
      content: "验证用入口：清除后头像和昵称会被清空，回到未完善资料状态。",
      danger: true,
    });
    if (!confirmed) return;
    try {
      await updateMyProfile({ nickname: "", avatar_url: "" });
      await refreshSessionContext();
      uni.showToast({ title: "已清除，完善提示应重新出现", icon: "none" });
    } catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : "清除失败",
        icon: "none",
      });
    }
  }

  async function handleSelectReviewStatus(targetReviewing: boolean) {
    if (isUpdatingReviewStatus.value) return;
    // 服务端展示态与本机生效态均已是目标值时忽略重复点击；
    // 开发版启动默认放行（bypass）但服务端已在审核中时，允许点击「审核中」让本机立即切入审核态。
    if (
      targetReviewing === displayedReviewMode.value
      && shouldHideCreationEntrances.value === targetReviewing
    ) {
      return;
    }
    const nextLabel = targetReviewing ? "审核中" : "已过审";
    const confirmed = await confirmDialog({
      title: "切换审核状态",
      content: `当前版本 ${MINI_PROGRAM_VERSION} 将切换为「${nextLabel}」，全量用户的创建入口显隐会立即变化。`,
      highlight: `「${nextLabel}」`,
    });
    if (!confirmed) return;
    isUpdatingReviewStatus.value = true;
    try {
      const updated = await putMiniReviewReviewStatus(
        MINI_PROJECT_CODE,
        MINI_PROGRAM_VERSION,
        targetReviewing,
      );
      const effectiveStatus: BackendMiniReviewStatus = updated ?? {
        project_code: MINI_PROJECT_CODE,
        version: MINI_PROGRAM_VERSION,
        is_reviewing: targetReviewing,
        status_text: targetReviewing ? "审核中（小程序端切换）" : "已过审（小程序端切换）",
      };
      applyManualReviewStatus(effectiveStatus);
      displayedReviewMode.value = effectiveStatus.is_reviewing;
      uni.showToast({
        title: effectiveStatus.is_reviewing ? "已切为审核中" : "已切为已过审",
        icon: "none",
      });
    } catch (error) {
      uni.showToast({
        title: error instanceof Error ? error.message : "切换失败",
        icon: "none",
      });
    } finally {
      isUpdatingReviewStatus.value = false;
    }
  }

  return {
    currentUser,
    isLoading,
    isOwner,
    clearProfileEnabled,
    reviewToggleEnabled,
    reviewMode: displayedReviewMode,
    confirmDialogVisible,
    confirmDialogState,
    handleConfirmPrimary,
    handleConfirmSecondary,
    handleConfirmClose,
    handleConfirmLink,
    loadPageData,
    handleClearProfile,
    handleSelectReviewStatus,
  };
}
