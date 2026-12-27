import { describe, expect, test } from "bun:test";
import { sourcePath } from "@/test/sourcePaths";
import { registeredPages } from "@/test/registeredPages";

declare const Bun: {
  file(path: string): {
    text(): Promise<string>;
  };
};

describe("activities page sections", () => {
  test("renders the match hall with calendar strip and quick filters", async () => {
    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();
    const state = await Bun.file(sourcePath("pages/activities/hallMatchState.ts")).text();

    expect(source.includes("<HallCalendarStrip")).toEqual(true);
    expect(source.includes("<HallQuickFilters")).toEqual(true);
    expect(source.includes("<HallMatchList")).toEqual(true);
    expect(state.includes('"球队约队"')).toEqual(true);
    expect(state.includes('"散人约局"')).toEqual(true);
    expect(state.includes("registration_groups")).toEqual(true);
  });

  test("navigates hall cards to the match detail page", async () => {
    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();
    const state = await Bun.file(sourcePath("pages/activities/hallMatchState.ts")).text();
    const card = await Bun.file(sourcePath("pages/activities/components/HallMatchCard.vue")).text();

    expect(source.includes('card.actionKind === "accept" ? card.applyUrl : card.detailUrl')).toEqual(true);
    expect(state.includes("/pages/matches/detail?id=")).toEqual(true);
    expect(state.includes("/pages/matches/apply-team/index?id=")).toEqual(true);
    expect(card.includes("ui-border-default")).toEqual(true);
    expect(card.includes("RegistrationProgressSummary")).toEqual(true);
    expect(card.includes(':stop-propagation="false"')).toEqual(true);
    expect(source.includes("acceptChallenge")).toEqual(false);
    expect(source.includes("cancelIndividualChallengeAcceptance")).toEqual(false);
  });

  test("opens a publish type sheet with dual creation entries", async () => {
    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();
    const publishTypeSheet = await Bun.file(sourcePath("pages/activities/components/PublishTypeSheet.vue")).text();

    expect(source.includes("function openPublishTypeSheet")).toEqual(true);
    // 面板对登录用户开放（含散人）；球队约队按钮按身份禁用并弹 neo 引导弹窗。
    expect(source.includes("canOpenPublishSheet")).toEqual(true);
    expect(source.includes("hasPublishIdentity")).toEqual(true);
    expect(source.includes("MATCH_CREATION_IDENTITY_HINT")).toEqual(true);
    expect(source.includes("<ConfirmDialog")).toEqual(true);
    expect(publishTypeSheet.includes("publish-menu-overlay")).toEqual(true);
    expect(publishTypeSheet.includes("publish-menu-overlay-open")).toEqual(true);
    expect(publishTypeSheet.includes("publish-menu-action")).toEqual(true);
    expect(publishTypeSheet.includes("var(--ui-motion-overlay-duration) var(--ui-motion-ease-out)")).toEqual(true);
    expect(source.includes("handlePublishTeamChallenge")).toEqual(true);
    expect(source.includes("handlePublishIndividualChallenge")).toEqual(true);
    // 球队约队走创建比赛页；散人约球走独立的散人发布页（online_pickup）。
    expect(source.includes('url: "/pages/matches/create/index"')).toEqual(true);
    expect(source.includes('url: "/pages/challenges/create-individual/index"')).toEqual(true);
    expect(source.includes("<MatchPublishForm")).toEqual(false);
    expect(source.includes("showCreateForm")).toEqual(false);
  });

  test("guides empty, filtered-empty, and search-empty states toward a useful next step", async () => {
    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();
    const searchResults = await Bun.file(sourcePath("pages/activities/components/HallSearchResults.vue")).text();
    const emptyState = await Bun.file(sourcePath("pages/activities/components/HallEmptyState.vue")).text();

    expect(source.includes("const hallEmptyMode = computed")).toEqual(true);
    expect(source.includes("还没人发起合适的比赛")).toEqual(true);
    expect(source.includes("这个条件下暂时没有比赛")).toEqual(true);
    expect(source.includes("resetHallFilters")).toEqual(true);
    expect(source.includes("handleSuggestedPublish")).toEqual(true);
    expect(source.includes(':create-label="suggestedCreateLabel"')).toEqual(true);

    expect(searchResults.includes('(event: "clear"): void;')).toEqual(true);
    expect(searchResults.includes('(event: "create"): void;')).toEqual(true);
    expect(searchResults.includes("没找到匹配的比赛")).toEqual(true);
    expect(searchResults.includes("清空搜索")).toEqual(true);

    expect(emptyState.includes("<AppSurface")).toEqual(true);
    expect(emptyState.includes("<AppButton")).toEqual(true);

    // 真正空大厅补最近已结束比赛作为创建参考；筛选空状态不展示历史列表。
    expect(source.includes('v-if="hallEmptyMode === \'empty\' && endedReferenceCards.length"')).toEqual(true);
    expect(source.includes('<SectionHeader title="已结束的比赛"')).toEqual(true);
    expect(source.includes("<HomeMatchList")).toEqual(true);
    expect(source.includes(':matches="endedReferenceCards"')).toEqual(true);
    expect(source.includes('@match-tap="openEndedReferenceMatch"')).toEqual(true);
  });

  test("keeps the load-more entry when client filters empty the current page", async () => {
    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();
    const logic = await Bun.file(sourcePath("pages/activities/useHallPage.ts")).text();

    // 类型/人数是前端过滤，只作用于已加载页；过滤后为空但仍有下一页时，“加载更多”不能消失。
    expect(source.includes('v-if="hasMore && hallCards.length"')).toEqual(false);
    expect(source.includes('v-if="hasMore"')).toEqual(true);
    expect(source.includes("这个条件下暂时没有比赛")).toEqual(true);
    expect(source.includes(':primary-label="hallEmptyPrimaryLabel"')).toEqual(true);
    // 服务端 total=0 表示确实没有数据，避免空大厅出现无效的“加载更多”。
    expect(logic.includes("return pagination.page > 1;")).toEqual(false);
    expect(logic.includes("if (pagination.total === 0) {")).toEqual(true);
  });

  test("registers individual challenge creation page", async () => {
    const pages = await Bun.file(sourcePath("pages.json")).text();
    const source = await Bun.file(sourcePath("pages/challenges/create-individual/index.vue")).text();
    const stateSource = await Bun.file(sourcePath("pages/challenges/create-individual/pickupCreateState.ts")).text();

    expect(registeredPages(JSON.parse(pages)).some((page) => page.path === "pages/challenges/create-individual/index")).toEqual(true);
    // 散人约球对接 Go 后端：POST /matches，publication_mode=online_pickup（无球队概念）；支持编辑已发布的散人局。
    expect(source.includes('import { createMatch, getMatchDetail, updateMyMatch } from "@/api/match";')).toEqual(true);
    expect(source.includes("buildPickupSubmitPayload")).toEqual(true);
    expect(stateSource.includes('"online_pickup"')).toEqual(true);
    expect(source.includes("createChallenge")).toEqual(false);
    expect(source.includes("challengeKind")).toEqual(false);
    expect(source.includes("now.setDate(now.getDate() + 1)")).toEqual(false);
    // 时间选择与创建比赛（散人对手）共用 MatchScheduleFields：7 日横滑卡 + 更多日期日历。
    expect(source.includes('import MatchScheduleFields from "@/components/MatchScheduleFields.vue";')).toEqual(true);
    expect(source.includes("<MatchScheduleFields")).toEqual(true);
    expect(source.includes("form.date = defaultPublishDate();")).toEqual(false);
    expect(source.includes("请先在我的页面选择球队或场馆身份")).toEqual(false);
    expect(source.includes("所有参与者都是散人")).toEqual(true);
    expect(source.includes('import { preloadMiniReviewStatus, useMiniReviewStatus } from "@/stores/miniReview"')).toEqual(true);
    expect(source.includes("async function guardReviewMode")).toEqual(true);
    expect(source.includes("await preloadMiniReviewStatus();")).toEqual(true);
    expect(source.includes("if (!shouldHideCreationEntrances.value) return false;")).toEqual(true);
    expect(source.includes("审核状态下暂不开放散人约球")).toEqual(true);
    expect(source.includes("审核状态下暂不开放球队约队")).toEqual(false);
    expect(source.includes("uni.navigateBack")).toEqual(true);
    expect(source.includes('uni.switchTab({ url: "/pages/home/index" });')).toEqual(true);
    expect(source.includes('const reviewGateReady = ref(false);')).toEqual(true);
    expect(source.includes('v-if="reviewGateReady"')).toEqual(true);
    // 编辑已发布散人局时不再重复过审核门控，仅新发布需要。
    expect(source.includes("async function handleSubmit() {\n  if (!editId.value && await guardReviewMode()) return;")).toEqual(true);
  });

  test("supports map location picking when creating an individual challenge", async () => {
    const source = await Bun.file(sourcePath("pages/challenges/create-individual/index.vue")).text();
    const venueField = await Bun.file(sourcePath("pages/challenges/create-individual/IndividualVenueField.vue")).text();
    const venuePicker = await Bun.file(sourcePath("composables/useVenuePicker.ts")).text();

    expect(venuePicker.includes("uni.chooseLocation")).toEqual(true);
    expect(source.includes("function handleLocationInput")).toEqual(true);
    // 微信端复用 VenuePickerSheet 弹层；H5 保留原字段。
    expect(source.includes("<VenuePickerSheet")).toEqual(true);
    expect(source.includes("<PickupKitColorSheet")).toEqual(true);
    expect(source.includes("<IndividualVenueField")).toEqual(true);
    expect(source.includes('@manual-input="handleLocationInput"')).toEqual(true);
    expect(source.includes('@choose-location="venuePicker.chooseLocation"')).toEqual(true);
    expect(venueField.includes('@tap="handleChooseLocation"')).toEqual(true);
    expect(venueField.includes('@focus="handleFocus"')).toEqual(true);
    expect(venueField.includes("没有历史？打开地图选择")).toEqual(true);
    expect(source.includes("locationLatitude: null as number | null")).toEqual(true);
    expect(source.includes("locationLongitude: null as number | null")).toEqual(true);
    expect(source.includes("location_latitude: form.locationLatitude ?? undefined")).toEqual(true);
    expect(source.includes("location_longitude: form.locationLongitude ?? undefined")).toEqual(true);
    expect(source.includes("rememberVenue(currentUser.value?.id ?? null")).toEqual(true);
  });

  test("mine profile keeps team switch without the identity switcher card", async () => {
    const minePageSource = await Bun.file(sourcePath("pages/user/index.vue")).text();
    const minePageComposableSource = await Bun.file(sourcePath("pages/user/useMinePage.ts")).text();
    const identityPanelSource = await Bun.file(sourcePath("pages/user/components/MineTeamIdentityPanel.vue")).text();

    // 发布身份卡片已下线：身份自动跟随当前球队解析，发布页仅展示，不再提供手动切换。
    expect(minePageSource.includes("<MineTeamIdentityPanel")).toEqual(true);
    expect(minePageSource.includes("switchIdentity")).toEqual(false);
    expect(minePageComposableSource.includes("switchIdentity")).toEqual(false);
    expect(identityPanelSource.includes("发布身份")).toEqual(false);
    expect(identityPanelSource.includes("switchIdentity")).toEqual(false);
    // 切换球队入口保留：当前球队卡片打开底部切换弹层，进入详情走「我的球队」列表。
    expect(identityPanelSource.includes('emit("switchTeam", teamId)')).toEqual(true);
    expect(identityPanelSource.includes("MineTeamSwitchSheet")).toEqual(true);
    expect(identityPanelSource.includes("SegmentedControl")).toEqual(false);
  });

  test("pickup publish page works without any team identity", async () => {
    const source = await Bun.file(sourcePath("pages/challenges/create-individual/index.vue")).text();

    // 散人约球无球队概念：发布不依赖球队/场馆身份，任何登录用户可发。
    expect(source.includes("canSwitchIdentity")).toEqual(false);
    expect(source.includes("switchIdentity")).toEqual(false);
    expect(source.includes("host_team_id")).toEqual(false);
    expect(source.includes("payment_mode: form.paymentMode")).toEqual(true);
  });

  test("uses the home next-match artwork for the true empty hall state without the ambiguous dot", async () => {
    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();
    const emptyState = await Bun.file(sourcePath("pages/activities/components/HallEmptyState.vue")).text();

    expect(source.includes('import { loadMiniAppRuntimeConfig } from "@/config/runtimeConfig";')).toEqual(true);
    expect(source.includes("config.home.next_match_social_image_url")).toEqual(true);
    expect(source.includes(':background-image-url="hallEmptyMode === \'empty\' ? hallEmptyBackgroundImageUrl : \'\'"')).toEqual(true);
    expect(emptyState.includes("backgroundImageUrl?: string")).toEqual(true);
    expect(emptyState.includes("hall-empty-state__ball")).toEqual(false);
  });

  test("enables sharing for the challenge hall with the default share cover", async () => {
    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();

    expect(source.includes("onShareAppMessage")).toEqual(true);
    expect(source.includes("onShareTimeline")).toEqual(true);
    expect(source.includes('const shareTitle = "约队大厅：看看可报名的散人局";')).toEqual(true);
    expect(source.includes('const sharePath = "/pages/activities/index";')).toEqual(true);
    expect(source.includes("imageUrl: shareImageUrl.value")).toEqual(true);
  });

  test("match card lists share the card list spacing token", async () => {
    const tokens = await Bun.file(sourcePath("styles/design-tokens.css")).text();
    const homeList = await Bun.file(sourcePath("pages/home/components/HomeMatchList.vue")).text();
    const hallList = await Bun.file(sourcePath("pages/activities/components/HallMatchList.vue")).text();

    expect(tokens.includes("--ui-card-list-gap: 20rpx;")).toEqual(true);
    expect(tokens.includes("--ui-card-list-offset: 24rpx;")).toEqual(true);
    expect(homeList.includes("gap: var(--ui-card-list-gap);")).toEqual(true);
    expect(hallList.includes("gap: var(--ui-card-list-gap);")).toEqual(true);
  });

  test("requires login before showing the hall list", async () => {    const source = await Bun.file(sourcePath("pages/activities/index.vue")).text();
    const composable = await Bun.file(sourcePath("pages/activities/useHallPage.ts")).text();

    expect(source.includes("登录后查看约队大厅")).toEqual(true);
    expect(source.includes("handleLogin")).toEqual(true);
    expect(composable.includes("hasManualLogout")).toEqual(true);
    expect(composable.includes("isGuestMode")).toEqual(true);
    expect(composable.includes("publicationModes: [")).toEqual(true);
    expect(composable.includes("status: \"registering\"")).toEqual(true);
    expect(composable.includes("startsAfter: new Date()")).toEqual(true);
  });
});
