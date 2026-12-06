import { getCurrentScope, nextTick, onScopeDispose, ref, type ComputedRef, type Ref } from "vue";
import { onUnload } from "@dcloudio/uni-app";
import { createMatchShareImageLoader } from "./matchShareCardCompose";
import {
  MATCH_FULL_POSTER_CANVAS_ID,
  composeMatchFullPoster,
  type MatchFullPosterInput,
} from "./matchPosterCompose";

type MaybeReadonlyRef<T> = Ref<T> | ComputedRef<T>;

export interface UseMatchFullPosterOptions {
  pageInstance: unknown;
  posterInput: MaybeReadonlyRef<MatchFullPosterInput | null>;
  canvasId?: string;
}

/**
 * 仅在微信小程序端按需生成全幅暗夜球场分享海报并管理预览弹层状态。
 * 与 5:4 微信卡片分享（useMatchShareCard）使用独立 canvas，互不干扰。
 */
export function useMatchFullPoster(options: UseMatchFullPosterOptions) {
  const canvasId = options.canvasId || MATCH_FULL_POSTER_CANVAS_ID;
  const modalVisible = ref(false);
  const posterImagePath = ref("");
  const isGenerating = ref(false);
  const errorMessage = ref("");

  let renderVersion = 0;
  let disposed = false;
  const imageLoader = createMatchShareImageLoader();

  async function openPosterModal() {
    const input = options.posterInput.value;
    if (!input) return;

    modalVisible.value = true;
    errorMessage.value = "";
    posterImagePath.value = "";
    isGenerating.value = true;

    const version = ++renderVersion;
    const snapshot: MatchFullPosterInput = { ...input };

    try {
      await nextTick();
      if (disposed || version !== renderVersion) return;

      const tempPath = await composeMatchFullPoster(
        canvasId,
        options.pageInstance,
        snapshot,
        imageLoader.load,
        () => !disposed && version === renderVersion,
      );
      if (!disposed && version === renderVersion) {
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
      uni.showToast({ title: "海报已保存到相册", icon: "success" });
    } catch (error) {
      const detail = error && typeof error === "object" && "errMsg" in error ? String(error.errMsg) : "";
      if (/cancel/i.test(detail)) return;
      if (/auth|deny|denied/i.test(detail)) {
        uni.showModal({
          title: "需要相册权限",
          content: "允许保存到相册后，可以保存这张比赛海报。",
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
    isGenerating,
    errorMessage,
    openPosterModal,
    closePosterModal,
    previewPosterImage,
    sharePosterToFriends,
    savePosterToAlbum,
  };
}
