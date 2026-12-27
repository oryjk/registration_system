import { computed, ref } from "vue";
import { getMiniReviewStatus } from "@/api/miniReview";
import { MINI_PROGRAM_VERSION } from "@/config/generatedMiniProgramVersion";
import { PRODUCT_OWNER_USER_ID } from "@/config/productOwner";
import { useTeamContext } from "@/stores/teamContext";
import type { BackendMiniReviewStatus } from "@/types/backend";

const forceMiniReviewMode = String(import.meta.env.VITE_FORCE_MINI_REVIEW_MODE || "").trim().toLowerCase() === "true";
const bypassMiniReviewMode = !forceMiniReviewMode && String(import.meta.env.VITE_MINI_REVIEW_BYPASS || "").trim().toLowerCase() === "true";
const reviewStatus = ref<BackendMiniReviewStatus | null>(null);
const reviewMode = ref(false);
const reviewStatusLoading = ref(false);
const shouldCheckMiniReview = Boolean(import.meta.env.PROD) && !bypassMiniReviewMode;
const reviewStatusReady = ref(forceMiniReviewMode || !shouldCheckMiniReview);
const reviewStatusAvailable = ref(forceMiniReviewMode || bypassMiniReviewMode);
const manualReviewOverride = ref(false);
const { currentUser } = useTeamContext();
/** 超级管理员账号（ID=4）豁免审核态功能隐藏，审核中仍可见全部功能；代用普通身份时按目标账号生效。 */
const isReviewExemptUser = computed(() => currentUser.value?.id === PRODUCT_OWNER_USER_ID);
const shouldHideCreationEntrances = computed(() => {
  if (isReviewExemptUser.value) {
    return false;
  }
  return manualReviewOverride.value
    ? reviewMode.value
    : forceMiniReviewMode || (shouldCheckMiniReview && (!reviewStatusReady.value || !reviewStatusAvailable.value || reviewMode.value));
});

let reviewStatusPromise: Promise<BackendMiniReviewStatus | null> | null = null;

/** 直接查询服务端当前版本的真实审核状态，不受开发版 bypass 短路影响。 */
export async function fetchRemoteMiniReviewStatus() {
  const status = await getMiniReviewStatus("registration_system_mini", MINI_PROGRAM_VERSION);
  if (shouldCheckMiniReview || manualReviewOverride.value) {
    reviewStatus.value = status;
    reviewMode.value = status.is_reviewing;
    reviewStatusReady.value = true;
    reviewStatusAvailable.value = true;
  }
  return status;
}

/** 手动切换审核状态后立即同步本地状态；开发版（bypass）下启用手动覆写以便本机实时验证。 */
export function applyManualReviewStatus(status: BackendMiniReviewStatus) {
  reviewStatus.value = status;
  reviewMode.value = status.is_reviewing;
  reviewStatusLoading.value = false;
  reviewStatusReady.value = true;
  reviewStatusAvailable.value = true;
  if (!shouldCheckMiniReview) {
    manualReviewOverride.value = true;
  }
  console.info(`[mini-review] manual override: version=${status.version}, reviewing=${status.is_reviewing}`);
}

export async function preloadMiniReviewStatus(force = false) {
  if (manualReviewOverride.value) {
    if (!force) {
      return reviewStatus.value;
    }
    if (reviewStatusPromise) {
      return reviewStatusPromise;
    }
    reviewStatusPromise = (async () => {
      reviewStatusLoading.value = true;
      try {
        const status = await fetchRemoteMiniReviewStatus();
        console.info(`[mini-review] loaded (manual override): version=${MINI_PROGRAM_VERSION}, reviewing=${status.is_reviewing}`);
        return status;
      } catch (_error) {
        console.warn(`[mini-review] failed (manual override): version=${MINI_PROGRAM_VERSION}`);
        return reviewStatus.value;
      } finally {
        reviewStatusLoading.value = false;
        reviewStatusPromise = null;
      }
    })();
    return reviewStatusPromise;
  }

  if (forceMiniReviewMode) {
    reviewStatus.value = {
      project_code: "registration_system_mini",
      version: MINI_PROGRAM_VERSION,
      is_reviewing: true,
      status_text: "开发环境强制审核态",
    };
    reviewMode.value = true;
    reviewStatusLoading.value = false;
    reviewStatusReady.value = true;
    reviewStatusAvailable.value = true;
    console.info(`[mini-review] forced in dev: version=${MINI_PROGRAM_VERSION}, reviewing=true`);
    return reviewStatus.value;
  }

  if (bypassMiniReviewMode) {
    reviewStatus.value = {
      project_code: "registration_system_mini",
      version: MINI_PROGRAM_VERSION,
      is_reviewing: false,
      status_text: "开发版默认开放全部入口",
    };
    reviewMode.value = false;
    reviewStatusLoading.value = false;
    reviewStatusReady.value = true;
    reviewStatusAvailable.value = true;
    console.info(`[mini-review] bypassed in dev upload: version=${MINI_PROGRAM_VERSION}, reviewing=false`);
    return reviewStatus.value;
  }

  if (!shouldCheckMiniReview) {
    reviewStatus.value = null;
    reviewMode.value = false;
    reviewStatusLoading.value = false;
    reviewStatusReady.value = true;
    reviewStatusAvailable.value = false;
    console.info("[mini-review] skipped: non-production env");
    return null;
  }

  if (reviewStatusPromise && !force) {
    return reviewStatusPromise;
  }

  reviewStatusPromise = (async () => {
    reviewStatusLoading.value = true;
    try {
      const status = await getMiniReviewStatus("registration_system_mini", MINI_PROGRAM_VERSION);
      reviewStatus.value = status;
      reviewMode.value = status.is_reviewing;
      reviewStatusAvailable.value = true;
      console.info(`[mini-review] loaded: version=${MINI_PROGRAM_VERSION}, reviewing=${status.is_reviewing}`);
      return status;
    } catch (_error) {
      reviewStatus.value = null;
      reviewMode.value = false;
      reviewStatusAvailable.value = false;
      console.warn(`[mini-review] failed: version=${MINI_PROGRAM_VERSION}`);
      return null;
    } finally {
      reviewStatusLoading.value = false;
      reviewStatusReady.value = true;
      reviewStatusPromise = null;
    }
  })();

  return reviewStatusPromise;
}

export function useMiniReviewStatus() {
  return {
    forceMiniReviewMode,
    bypassMiniReviewMode,
    shouldCheckMiniReview,
    manualReviewOverride,
    isReviewExemptUser,
    reviewStatusReady,
    reviewStatusAvailable,
    reviewStatus,
    reviewMode,
    reviewStatusLoading,
    shouldHideCreationEntrances,
    preloadMiniReviewStatus,
    fetchRemoteMiniReviewStatus,
    applyManualReviewStatus,
  };
}
