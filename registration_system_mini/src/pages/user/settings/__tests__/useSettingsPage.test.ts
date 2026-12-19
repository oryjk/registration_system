export {};
const { beforeEach, describe, expect, mock, test }: any = await import("bun:test");
const { ref } = await import("vue");
import type { BackendMiniReviewStatus } from "@/types/backend";

let serverStatus: BackendMiniReviewStatus = {
  project_code: "registration_system_mini",
  version: "1.1.7",
  is_reviewing: false,
  status_text: "已过审（小程序端切换）",
};
const putCalls: Array<{ projectCode: string; version: string; isReviewing: boolean }> = [];
const toastCalls: string[] = [];

const currentUser = ref<{ id: number } | null>({ id: 4 });

mock.module("@/api/miniReview", () => ({
  getMiniReviewStatus: async (_projectCode: string, _version: string) => ({ ...serverStatus }),
  putMiniReviewReviewStatus: async (projectCode: string, version: string, isReviewing: boolean) => {
    putCalls.push({ projectCode, version, isReviewing });
    serverStatus = {
      project_code: projectCode,
      version,
      is_reviewing: isReviewing,
      status_text: isReviewing ? "审核中（小程序端切换）" : "已过审（小程序端切换）",
    };
    return { ...serverStatus };
  },
}));

mock.module("@/api/user", () => ({
  updateMyProfile: async () => ({}),
}));

mock.module("@/stores/teamContext", () => ({
  useTeamContext: () => ({
    currentUser,
    ensureSessionReady: async () => {},
    refreshSessionContext: async () => {},
  }),
}));

mock.module("@/config/runtimeConfig", () => ({
  loadMiniAppRuntimeConfig: async () => ({
    debug: {
      clear_profile_enabled: false,
      review_status_toggle_enabled: true,
    },
  }),
}));

(globalThis as { uni?: unknown }).uni = {
  showToast: ({ title }: { title: string }) => {
    toastCalls.push(title);
  },
};

const { useMiniReviewStatus, preloadMiniReviewStatus } = await import("@/stores/miniReview");
const { useSettingsPage } = await import("../useSettingsPage");

describe("settings mini-review status toggle", () => {
  beforeEach(() => {
    putCalls.length = 0;
    toastCalls.length = 0;
    currentUser.value = { id: 4 };
    serverStatus = {
      project_code: "registration_system_mini",
      version: "1.1.7",
      is_reviewing: false,
      status_text: "已过审（小程序端切换）",
    };
    const store = useMiniReviewStatus();
    store.manualReviewOverride.value = false;
    store.reviewStatus.value = null;
    store.reviewMode.value = false;
  });

  test("switches from 已过审 back to 审核中 and preserves override across preload calls", async () => {
    const store = useMiniReviewStatus();
    const page = useSettingsPage();

    await preloadMiniReviewStatus();
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    await page.loadPageData();
    expect(page.reviewToggleEnabled.value).toEqual(true);
    expect(page.reviewMode.value).toEqual(false);

    const selectReviewing = page.handleSelectReviewStatus(true);
    expect(page.confirmDialogVisible.value).toEqual(true);
    page.handleConfirmPrimary();
    await selectReviewing;

    expect(putCalls.length).toEqual(1);
    expect(putCalls[0]?.isReviewing).toEqual(true);
    expect(page.reviewMode.value).toEqual(true);
    expect(store.reviewMode.value).toEqual(true);
    expect(store.shouldHideCreationEntrances.value).toEqual(true);
    expect(toastCalls.at(-1)).toEqual("已切为审核中");

    // 切到其他页面再次触发 preloadMiniReviewStatus() 不得把已手动切换的审核态冲回 false。
    await preloadMiniReviewStatus();
    expect(store.reviewMode.value).toEqual(true);
    expect(store.shouldHideCreationEntrances.value).toEqual(true);

    // 再切回「已过审」后立即恢复入口显示。
    const selectApproved = page.handleSelectReviewStatus(false);
    page.handleConfirmPrimary();
    await selectApproved;

    expect(putCalls.length).toEqual(2);
    expect(putCalls[1]?.isReviewing).toEqual(false);
    expect(page.reviewMode.value).toEqual(false);
    expect(store.reviewMode.value).toEqual(false);
    expect(store.shouldHideCreationEntrances.value).toEqual(false);
    expect(toastCalls.at(-1)).toEqual("已切为已过审");
  });

  test("loads real server status on entry and allows activating local review mode when bypassed", async () => {
    serverStatus = {
      project_code: "registration_system_mini",
      version: "1.1.7",
      is_reviewing: true,
      status_text: "审核中（小程序端切换）",
    };

    const store = useMiniReviewStatus();
    const page = useSettingsPage();

    await preloadMiniReviewStatus();
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    await page.loadPageData();
    // 设置页展示服务端真实状态「审核中」，但未点击切换前保持开发版启动默认放行。
    expect(page.reviewMode.value).toEqual(true);
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    // 点击「审核中」可将本机同步切入审核态预览。
    const activateReviewing = page.handleSelectReviewStatus(true);
    expect(page.confirmDialogVisible.value).toEqual(true);
    page.handleConfirmPrimary();
    await activateReviewing;

    expect(store.shouldHideCreationEntrances.value).toEqual(true);
    expect(page.reviewMode.value).toEqual(true);
  });
});
