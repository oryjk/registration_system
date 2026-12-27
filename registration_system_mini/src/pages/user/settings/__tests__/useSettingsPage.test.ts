export {};
const { beforeEach, describe, expect, mock, test }: any = await import("bun:test");
const { ref } = await import("vue");
import type { BackendMiniReviewStatus } from "@/types/backend";

let serverStatus: BackendMiniReviewStatus = {
  project_code: "registration_system_mini",
  version: "1.1.8",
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

describe("settings mini-review status toggle and super-admin exemption", () => {
  beforeEach(() => {
    putCalls.length = 0;
    toastCalls.length = 0;
    currentUser.value = { id: 4 };
    serverStatus = {
      project_code: "registration_system_mini",
      version: "1.1.8",
      is_reviewing: false,
      status_text: "已过审（小程序端切换）",
    };
    const store = useMiniReviewStatus();
    store.manualReviewOverride.value = false;
    store.reviewStatus.value = null;
    store.reviewMode.value = false;
  });

  test("super admin (user id 4) keeps all features visible even when switching server status to reviewing", async () => {
    const store = useMiniReviewStatus();
    const page = useSettingsPage();

    await preloadMiniReviewStatus();
    expect(store.isReviewExemptUser.value).toEqual(true);
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    await page.loadPageData();
    expect(page.reviewToggleEnabled.value).toEqual(true);
    expect(page.reviewMode.value).toEqual(false);

    // 超级管理员将服务端切回「审核中」：服务端状态变为 true，但超管自身保持豁免（仍可见全部功能）。
    const selectReviewing = page.handleSelectReviewStatus(true);
    expect(page.confirmDialogVisible.value).toEqual(true);
    page.handleConfirmPrimary();
    await selectReviewing;

    expect(putCalls.length).toEqual(1);
    expect(putCalls[0]?.isReviewing).toEqual(true);
    expect(page.reviewMode.value).toEqual(true);
    expect(store.reviewMode.value).toEqual(true);
    expect(store.shouldHideCreationEntrances.value).toEqual(false);
    expect(toastCalls.at(-1)).toEqual("已切为审核中");

    // 切到普通用户（如调试代用其他身份）或未登录态时，审核态限制立即生效。
    currentUser.value = { id: 99 };
    expect(store.isReviewExemptUser.value).toEqual(false);
    expect(store.shouldHideCreationEntrances.value).toEqual(true);

    currentUser.value = null;
    expect(store.shouldHideCreationEntrances.value).toEqual(true);

    // 切回用户 ID 4、82 或 117 后，立刻恢复全功能可见。
    for (const adminId of [82, 117]) {
      currentUser.value = { id: adminId };
      expect(store.isReviewExemptUser.value).toEqual(true);
      expect(store.shouldHideCreationEntrances.value).toEqual(false);
      expect(page.isOwner.value).toEqual(true);
    }

    currentUser.value = { id: 4 };
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    // 切到其他页面再次触发 preloadMiniReviewStatus() 仍保留真实 reviewMode 且超管持续豁免。
    await preloadMiniReviewStatus();
    expect(store.reviewMode.value).toEqual(true);
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    // 再切回「已过审」后，普通用户也恢复显示。
    const selectApproved = page.handleSelectReviewStatus(false);
    page.handleConfirmPrimary();
    await selectApproved;

    expect(putCalls.length).toEqual(2);
    expect(putCalls[1]?.isReviewing).toEqual(false);
    expect(page.reviewMode.value).toEqual(false);
    expect(store.reviewMode.value).toEqual(false);
    currentUser.value = { id: 99 };
    expect(store.shouldHideCreationEntrances.value).toEqual(false);
    expect(toastCalls.at(-1)).toEqual("已切为已过审");
  });

  test("loads real server status on entry and allows super admin to switch reviewing -> approved", async () => {
    serverStatus = {
      project_code: "registration_system_mini",
      version: "1.1.8",
      is_reviewing: true,
      status_text: "审核中（小程序端切换）",
    };

    const store = useMiniReviewStatus();
    const page = useSettingsPage();

    await preloadMiniReviewStatus();
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    await page.loadPageData();
    // 设置页展示服务端真实状态「审核中」，同时超管本账号保持豁免。
    expect(page.reviewMode.value).toEqual(true);
    expect(store.shouldHideCreationEntrances.value).toEqual(false);

    // 服务端已是审核中时，再次点击「审核中」不重复发请求。
    await page.handleSelectReviewStatus(true);
    expect(putCalls.length).toEqual(0);

    // 点击「已过审」正常触发切换。
    const approve = page.handleSelectReviewStatus(false);
    expect(page.confirmDialogVisible.value).toEqual(true);
    page.handleConfirmPrimary();
    await approve;

    expect(putCalls.length).toEqual(1);
    expect(putCalls[0]?.isReviewing).toEqual(false);
    expect(page.reviewMode.value).toEqual(false);
  });
});
