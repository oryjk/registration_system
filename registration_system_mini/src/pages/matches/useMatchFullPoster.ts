import { computed, getCurrentScope, nextTick, onScopeDispose, ref, watch, type ComputedRef, type Ref } from "vue";
import { onUnload } from "@dcloudio/uni-app";
import { getMatchDetailMiniCode } from "@/api/lineup";
import type { MiniProgramEnv } from "@/types/lineup";
import { MATCH_SHARE_CARD_CANVAS_ID, createMatchShareImageLoader } from "./matchShareCardCompose";
import {
  MATCH_FULL_POSTER_CANVAS_ID,
  composeMatchFullPoster,
  type MatchFullPosterInput,
} from "./matchPosterCompose";
import {
  DEFAULT_MATCH_POSTER_PRESET_ID,
  buildPosterPresetOptions,
  isBuiltinPosterPresetId,
  type MatchPosterBuiltinPresetId,
  type MatchPosterPresetId,
} from "./matchPosterPresets";

type MaybeReadonlyRef<T> = Ref<T> | ComputedRef<T>;

const STORAGE_KEY_POSTER_PRESET = "match_poster_preset_id_v1";

export interface UseMatchFullPosterOptions {
  pageInstance: unknown;
  posterInput: MaybeReadonlyRef<MatchFullPosterInput | null>;
  canvasId?: string;
  /** 微信转发 5:4 卡片独立隐藏 canvas（与弹窗全幅海报互不抢占）。 */
  shareCardCanvasId?: string;
  /** 转发卡片未就绪时的静态回落封面。 */
  fallbackShareImageUrl?: MaybeReadonlyRef<string>;
}

function readStoredBuiltinPreset(): MatchPosterBuiltinPresetId {
  try {
    const saved = uni.getStorageSync(STORAGE_KEY_POSTER_PRESET);
    if (typeof saved === "string" && isBuiltinPosterPresetId(saved)) {
      return saved;
    }
  } catch {
    // 忽略本地存储读取异常
  }
  return DEFAULT_MATCH_POSTER_PRESET_ID;
}

function persistBuiltinPreset(presetId: MatchPosterBuiltinPresetId) {
  try {
    uni.setStorageSync(STORAGE_KEY_POSTER_PRESET, presetId);
  } catch {
    // 忽略本地存储写入异常
  }
}

function resolveCurrentMiniProgramEnv(): MiniProgramEnv {
  // #ifdef MP-WEIXIN
  try {
    const env = uni.getAccountInfoSync()?.miniProgram?.envVersion;
    if (env === "develop" || env === "trial") return env;
  } catch {
    // 模拟器或基础库异常时回退正式版
  }
  // #endif
  return "release";
}

function serializePosterInputKey(input: MatchFullPosterInput | null, presetId: MatchPosterPresetId): string {
  if (!input) return "";
  return JSON.stringify([
    input.matchId ?? "",
    input.name,
    input.publicationMode ?? "",
    input.playersPerTeam ?? null,
    input.homeTeamLabel,
    input.homeTeamLogoUrl ?? "",
    input.homeShirtColor ?? "",
    input.homeShortsColor ?? "",
    input.homeSocksColor ?? "",
    input.awayTeamLabel,
    input.awayTeamLogoUrl ?? "",
    input.awayShirtColor ?? "",
    input.awayShortsColor ?? "",
    input.awaySocksColor ?? "",
    input.isAwayEmpty ? 1 : 0,
    input.startTime ?? "",
    input.endTime ?? "",
    input.clockLabel,
    input.location,
    input.feeLabel,
    input.isPickupMatch ? 1 : 0,
    input.recordedScore ? `${input.recordedScore.host}:${input.recordedScore.away}` : "",
    input.customBgImageUrl ?? "",
    presetId,
  ]);
}

/**
 * 微信小程序比赛邀请卡与微信转发卡片统一引擎：
 * - 弹窗内支持 750×680 全幅海报左右滑动切换 10 套风格与会话缓存；
 * - 后台同步按当前风格合成 850×680（5:4）同款转发卡片，分享给好友与海报完全一致。
 */
export function useMatchFullPoster(options: UseMatchFullPosterOptions) {
  const canvasId = options.canvasId || MATCH_FULL_POSTER_CANVAS_ID;
  const shareCardCanvasId = options.shareCardCanvasId || MATCH_SHARE_CARD_CANVAS_ID;
  const modalVisible = ref(false);
  const posterImagePath = ref("");
  /** 本次打开弹窗期间按风格 ID 缓存已合成的临时图路径，左右回滑零延迟秒出。 */
  const posterImagePaths = ref<Record<string, string>>({});
  const isGenerating = ref(false);
  const errorMessage = ref("");
  const selectedPresetId = ref<MatchPosterPresetId>(readStoredBuiltinPreset());

  // 微信转发 5:4 同款海报卡片状态
  const composedShareCardPath = ref("");
  const composedShareCardKey = ref("");

  const presetOptions = computed(() =>
    buildPosterPresetOptions(options.posterInput.value?.customBgImageUrl),
  );

  const effectiveSharePresetId = computed<MatchPosterPresetId>(() => {
    const hasCustom = Boolean(options.posterInput.value?.customBgImageUrl?.trim());
    if (selectedPresetId.value === "custom" && !hasCustom) {
      return readStoredBuiltinPreset();
    }
    return selectedPresetId.value;
  });

  const shareCardRenderKey = computed(() =>
    serializePosterInputKey(options.posterInput.value, effectiveSharePresetId.value),
  );

  const shareCardImageUrl = computed(() => {
    // #ifdef MP-WEIXIN
    if (composedShareCardPath.value && composedShareCardKey.value === shareCardRenderKey.value) {
      return composedShareCardPath.value;
    }
    // #endif
    return options.fallbackShareImageUrl?.value ?? "";
  });

  let renderVersion = 0;
  let shareRenderVersion = 0;
  let lastQueuedShareKey = "";
  let activeRenderPromise: Promise<string> | null = null;
  let disposed = false;
  const imageLoader = createMatchShareImageLoader();
  const miniCodeUrlCache = new Map<string, string>();
  const miniCodePending = new Map<string, Promise<string>>();

  async function resolveMatchMiniCodeUrl(matchId?: string): Promise<string> {
    const cleanId = (matchId ?? "").trim();
    if (!cleanId) return "";
    const env = resolveCurrentMiniProgramEnv();
    const cacheKey = `${cleanId}:${env}`;
    const cached = miniCodeUrlCache.get(cacheKey);
    if (cached) return cached;
    const inflight = miniCodePending.get(cacheKey);
    if (inflight) return inflight;

    const promise = getMatchDetailMiniCode(cleanId, env)
      .then((res) => {
        const url = res?.image_url?.trim() || "";
        if (url) miniCodeUrlCache.set(cacheKey, url);
        return url;
      })
      .catch(() => "")
      .finally(() => {
        miniCodePending.delete(cacheKey);
      });
    miniCodePending.set(cacheKey, promise);
    return promise;
  }

  async function refreshShareCard(refreshOptions?: { force?: boolean }): Promise<void> {
    if (disposed) return;
    const input = options.posterInput.value;
    const key = shareCardRenderKey.value;
    if (!input || !key) {
      shareRenderVersion++;
      lastQueuedShareKey = "";
      composedShareCardPath.value = "";
      composedShareCardKey.value = "";
      return;
    }

    // #ifdef MP-WEIXIN
    const force = !!refreshOptions?.force;
    if (!force && (key === lastQueuedShareKey || (key === composedShareCardKey.value && composedShareCardPath.value))) {
      return;
    }
    if (force && input.customBgImageUrl?.trim()) {
      imageLoader.evict(input.customBgImageUrl.trim());
    }

    const version = ++shareRenderVersion;
    const presetId = effectiveSharePresetId.value;
    lastQueuedShareKey = key;

    const snapshot: MatchFullPosterInput = {
      ...input,
      presetId,
      outputAspect: "share54",
    };

    try {
      const [, miniCodeUrl] = await Promise.all([
        nextTick(),
        snapshot.miniCodeUrl ? Promise.resolve(snapshot.miniCodeUrl) : resolveMatchMiniCodeUrl(snapshot.matchId),
      ]);
      if (disposed || version !== shareRenderVersion || shareCardRenderKey.value !== key) return;
      if (miniCodeUrl) {
        snapshot.miniCodeUrl = miniCodeUrl;
      }

      const tempPath = await composeMatchFullPoster(
        shareCardCanvasId,
        options.pageInstance,
        snapshot,
        imageLoader.load,
        () => !disposed && version === shareRenderVersion && shareCardRenderKey.value === key,
      );
      if (!disposed && version === shareRenderVersion && shareCardRenderKey.value === key) {
        composedShareCardPath.value = tempPath;
        composedShareCardKey.value = key;
      }
    } catch {
      if (version === shareRenderVersion && lastQueuedShareKey === key) {
        lastQueuedShareKey = "";
      }
    }
    // #endif
  }

  async function renderPosterWithPreset(presetId: MatchPosterPresetId, forceRegenerate = false): Promise<string> {
    const input = options.posterInput.value;
    if (!input) return "";

    const cachedPath = !forceRegenerate ? posterImagePaths.value[presetId] : "";
    if (cachedPath) {
      renderVersion++;
      activeRenderPromise = null;
      errorMessage.value = "";
      isGenerating.value = false;
      posterImagePath.value = cachedPath;
      return cachedPath;
    }

    errorMessage.value = "";
    isGenerating.value = true;

    const version = ++renderVersion;
    const snapshot: MatchFullPosterInput = {
      ...input,
      presetId,
      outputAspect: "poster",
    };

    const job = (async () => {
      try {
        const [, miniCodeUrl] = await Promise.all([
          nextTick(),
          snapshot.miniCodeUrl ? Promise.resolve(snapshot.miniCodeUrl) : resolveMatchMiniCodeUrl(snapshot.matchId),
        ]);
        if (disposed || version !== renderVersion) return "";
        if (miniCodeUrl) {
          snapshot.miniCodeUrl = miniCodeUrl;
        }

        const tempPath = await composeMatchFullPoster(
          canvasId,
          options.pageInstance,
          snapshot,
          imageLoader.load,
          () => !disposed && version === renderVersion,
        );
        if (!disposed && version === renderVersion) {
          posterImagePaths.value = {
            ...posterImagePaths.value,
            [presetId]: tempPath,
          };
          posterImagePath.value = tempPath;
          return tempPath;
        }
        return "";
      } catch (error) {
        if (!disposed && version === renderVersion) {
          errorMessage.value = error instanceof Error ? error.message : "海报生成失败，请重试";
        }
        return "";
      } finally {
        if (!disposed && version === renderVersion) {
          isGenerating.value = false;
          activeRenderPromise = null;
        }
      }
    })();

    activeRenderPromise = job;
    return job;
  }

  async function resolveCurrentPosterPath(): Promise<string> {
    const cached = posterImagePaths.value[selectedPresetId.value];
    if (cached) return cached;
    if (activeRenderPromise) {
      const generated = await activeRenderPromise;
      if (generated) return generated;
    }
    return posterImagePaths.value[selectedPresetId.value] || posterImagePath.value || "";
  }

  async function openPosterModal() {
    const input = options.posterInput.value;
    if (!input) return;

    // 每次重新打开弹窗清空旧图缓存，确保展示最新比赛时间、球服与比分。
    posterImagePaths.value = {};
    posterImagePath.value = "";

    const hasCustomBg = Boolean(input.customBgImageUrl?.trim());
    if (hasCustomBg && !modalVisible.value) {
      selectedPresetId.value = "custom";
    } else if (!hasCustomBg && selectedPresetId.value === "custom") {
      selectedPresetId.value = readStoredBuiltinPreset();
    }

    modalVisible.value = true;
    await renderPosterWithPreset(selectedPresetId.value, true);
  }

  async function selectPreset(presetId: MatchPosterPresetId) {
    if (presetId === selectedPresetId.value && posterImagePaths.value[presetId] && !errorMessage.value) {
      posterImagePath.value = posterImagePaths.value[presetId]!;
      return;
    }
    selectedPresetId.value = presetId;
    if (isBuiltinPosterPresetId(presetId)) {
      persistBuiltinPreset(presetId);
    }
    if (!modalVisible.value) return;
    await renderPosterWithPreset(presetId, false);
  }

  async function retryPoster() {
    await renderPosterWithPreset(selectedPresetId.value, true);
  }

  function closePosterModal() {
    renderVersion++;
    activeRenderPromise = null;
    modalVisible.value = false;
    isGenerating.value = false;
  }

  async function previewPosterImage() {
    const path = await resolveCurrentPosterPath();
    if (!path) return;
    uni.previewImage({
      urls: [path],
      current: path,
    });
  }

  async function sharePosterToFriends() {
    const path = await resolveCurrentPosterPath();
    if (!path) {
      uni.showToast({ title: "海报正在生成，请稍候", icon: "none" });
      return;
    }
    // #ifdef MP-WEIXIN
    const wxApi = (
      globalThis as unknown as {
        wx?: {
          showShareImageMenu?: (opts: {
            path: string;
            success?: () => void;
            fail?: (err: { errMsg?: string }) => void;
          }) => void;
        };
      }
    ).wx;
    if (wxApi?.showShareImageMenu) {
      wxApi.showShareImageMenu({
        path,
        fail: (err) => {
          const msg = err?.errMsg || "";
          if (/cancel/i.test(msg)) return;
          void previewPosterImage();
        },
      });
      return;
    }
    // #endif
    void previewPosterImage();
  }

  async function savePosterToAlbum() {
    const path = await resolveCurrentPosterPath();
    if (!path) {
      uni.showToast({ title: "海报正在生成，请稍候", icon: "none" });
      return;
    }
    try {
      await new Promise<void>((resolve, reject) => {
        uni.saveImageToPhotosAlbum({
          filePath: path,
          success: () => resolve(),
          fail: reject,
        });
      });
      uni.showToast({ title: "邀请卡已保存到相册", icon: "success" });
    } catch (error) {
      const detail = error && typeof error === "object" && "errMsg" in error ? String(error.errMsg) : "";
      if (/cancel/i.test(detail)) return;
      if (/auth|deny|denied/i.test(detail)) {
        uni.showModal({
          title: "需要相册权限",
          content: "允许保存到相册后，可以保存这张比赛邀请卡。",
          confirmText: "去设置",
          success: (result) => {
            if (result.confirm) uni.openSetting({});
          },
        });
        return;
      }
      uni.showToast({ title: "保存失败，可长按图片保存", icon: "none" });
    }
  }

  function cleanup() {
    if (disposed) return;
    disposed = true;
    renderVersion++;
    shareRenderVersion++;
    lastQueuedShareKey = "";
    activeRenderPromise = null;
    imageLoader.clear();
  }

  // #ifdef MP-WEIXIN
  watch(
    () => Boolean(options.posterInput.value?.customBgImageUrl?.trim()),
    (hasCustom, prevHasCustom) => {
      if (hasCustom && !prevHasCustom) {
        selectedPresetId.value = "custom";
      } else if (!hasCustom && selectedPresetId.value === "custom") {
        selectedPresetId.value = readStoredBuiltinPreset();
      }
    },
  );

  watch(
    shareCardRenderKey,
    (nextKey) => {
      if (!nextKey) {
        shareRenderVersion++;
        lastQueuedShareKey = "";
        composedShareCardPath.value = "";
        composedShareCardKey.value = "";
        return;
      }
      void refreshShareCard();
    },
    { immediate: true },
  );
  // #endif

  if (getCurrentScope()) {
    onScopeDispose(cleanup);
  }
  onUnload(cleanup);

  return {
    canvasId,
    shareCardCanvasId,
    shareCardImageUrl,
    refreshShareCard,
    modalVisible,
    posterImagePath,
    posterImagePaths,
    isGenerating,
    errorMessage,
    presetOptions,
    selectedPresetId,
    openPosterModal,
    retryPoster,
    selectPreset,
    closePosterModal,
    previewPosterImage,
    sharePosterToFriends,
    savePosterToAlbum,
  };
}
