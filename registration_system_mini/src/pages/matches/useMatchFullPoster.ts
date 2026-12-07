import { computed, getCurrentScope, nextTick, onScopeDispose, ref, type ComputedRef, type Ref } from "vue";
import { onUnload } from "@dcloudio/uni-app";
import { getMatchDetailMiniCode } from "@/api/lineup";
import type { MiniProgramEnv } from "@/types/lineup";
import { createMatchShareImageLoader } from "./matchShareCardCompose";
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

/**
 * 仅在微信小程序端按需生成全幅比赛邀请卡，并管理左右滑动切换 10 套风格与当次会话缓存。
 * 与 5:4 微信卡片分享（useMatchShareCard）使用独立 canvas，互不干扰。
 */
export function useMatchFullPoster(options: UseMatchFullPosterOptions) {
  const canvasId = options.canvasId || MATCH_FULL_POSTER_CANVAS_ID;
  const modalVisible = ref(false);
  const posterImagePath = ref("");
  /** 本次打开弹窗期间按风格 ID 缓存已合成的临时图路径，左右回滑零延迟秒出。 */
  const posterImagePaths = ref<Record<string, string>>({});
  const isGenerating = ref(false);
  const errorMessage = ref("");
  const selectedPresetId = ref<MatchPosterPresetId>(readStoredBuiltinPreset());

  const presetOptions = computed(() =>
    buildPosterPresetOptions(options.posterInput.value?.customBgImageUrl),
  );

  let renderVersion = 0;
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

  async function renderPosterWithPreset(presetId: MatchPosterPresetId, forceRegenerate = false) {
    const input = options.posterInput.value;
    if (!input) return;

    const cachedPath = !forceRegenerate ? posterImagePaths.value[presetId] : "";
    if (cachedPath) {
      renderVersion++;
      errorMessage.value = "";
      isGenerating.value = false;
      posterImagePath.value = cachedPath;
      return;
    }

    errorMessage.value = "";
    posterImagePath.value = "";
    isGenerating.value = true;

    const version = ++renderVersion;
    const snapshot: MatchFullPosterInput = {
      ...input,
      presetId,
    };

    try {
      const [, miniCodeUrl] = await Promise.all([
        nextTick(),
        snapshot.miniCodeUrl ? Promise.resolve(snapshot.miniCodeUrl) : resolveMatchMiniCodeUrl(snapshot.matchId),
      ]);
      if (disposed || version !== renderVersion) return;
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
      }
    } catch (error) {
      if (!disposed && version === renderVersion) {
        errorMessage.value = error instanceof Error ? error.message : "海报生成失败，请重试";
      }
    } finally {
      if (!disposed && version === renderVersion) {
        isGenerating.value = false;
      }
    }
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
    modalVisible.value = false;
    isGenerating.value = false;
  }

  function previewPosterImage() {
    if (!posterImagePath.value) return;
    uni.previewImage({
      urls: [posterImagePath.value],
      current: posterImagePath.value,
    });
  }

  function sharePosterToFriends() {
    if (!posterImagePath.value) return;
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
        path: posterImagePath.value,
        fail: (err) => {
          const msg = err?.errMsg || "";
          if (/cancel/i.test(msg)) return;
          previewPosterImage();
        },
      });
      return;
    }
    // #endif
    previewPosterImage();
  }

  async function savePosterToAlbum() {
    if (!posterImagePath.value) return;
    try {
      await new Promise<void>((resolve, reject) => {
        uni.saveImageToPhotosAlbum({
          filePath: posterImagePath.value,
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
    imageLoader.clear();
  }

  if (getCurrentScope()) {
    onScopeDispose(cleanup);
  }
  onUnload(cleanup);

  return {
    canvasId,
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
