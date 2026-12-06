import { describe, expect, test } from "bun:test";
import {
  MATCH_FULL_POSTER_HEIGHT,
  MATCH_FULL_POSTER_WIDTH,
  composeMatchFullPoster,
  type MatchFullPosterInput,
} from "../matchPosterCompose";

function createFakeCanvasEnv() {
  const fillTexts: string[] = [];
  const drawnImages: Array<{ src: string; w: number; h: number }> = [];
  const fillRects: Array<{ x: number; y: number; w: number; h: number; style: unknown }> = [];

  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    shadowColor: "",
    shadowBlur: 0,
    shadowOffsetY: 0,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    arcTo() {},
    quadraticCurveTo() {},
    clip() {},
    fill() {},
    stroke() {},
    translate() {},
    scale() {},
    setLineDash() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    fillRect(x: number, y: number, w: number, h: number) {
      fillRects.push({ x, y, w, h, style: ctx.fillStyle });
    },
    fillText(text: string) {
      fillTexts.push(text);
    },
    measureText(text: string) {
      return { width: text.length * 16 };
    },
    drawImage(img: { src?: string }, ...args: number[]) {
      const w = args.length >= 8 ? args[6]! : args[2] ?? 0;
      const h = args.length >= 8 ? args[7]! : args[3] ?? 0;
      drawnImages.push({ src: img?.src || "", w, h });
    },
  };

  const canvasNode = {
    width: 0,
    height: 0,
    getContext: () => ctx,
    createImage: () => {
      const img = {
        width: 200,
        height: 200,
        onload: null as (() => void) | null,
        onerror: null as ((err: unknown) => void) | null,
        _src: "",
        get src() {
          return this._src;
        },
        set src(value: string) {
          this._src = value;
          queueMicrotask(() => this.onload?.());
        },
      };
      return img;
    },
  };

  const origUni = (globalThis as Record<string, unknown>).uni;
  const queryObj = {
    in: () => queryObj,
    select: () => ({
      fields: () => queryObj,
    }),
    exec: (cb: (res: Array<{ node: typeof canvasNode }>) => void) => cb([{ node: canvasNode }]),
  };
  (globalThis as Record<string, unknown>).uni = {
    createSelectorQuery: () => queryObj,
    canvasToTempFilePath: ({ success }: { success: (res: { tempFilePath: string }) => void }) => {
      success({ tempFilePath: "/tmp/full-poster.png" });
    },
  };

  return {
    fillTexts,
    drawnImages,
    fillRects,
    canvasNode,
    restore() {
      (globalThis as Record<string, unknown>).uni = origUni;
    },
  };
}

describe("composeMatchFullPoster", () => {
  test("renders 750x680 full-bleed dark stadium poster with mystery shield fallback and no white bottom bar", async () => {
    const env = createFakeCanvasEnv();
    try {
      const input: MatchFullPosterInput = {
        name: "周日夜场友谊赛",
        publicationMode: "offline_confirmed",
        playersPerTeam: 8,
        homeTeamLabel: "洺悦御府",
        homeShirtColor: "#ffffff",
        homeShortsColor: "#2f6bff",
        awayTeamLabel: "对手待定",
        awayShirtColor: "#111310",
        startTime: "2026-12-06T11:00:00Z",
        endTime: "2026-12-06T13:00:00Z",
        clockLabel: "19:00",
        location: "滨江体育公园 2号场",
        feeLabel: "队费扣除",
        isPickupMatch: false,
      };

      const path = await composeMatchFullPoster(
        "match-full-poster-canvas",
        {},
        input,
        async (src) => ({ path: src, width: 900, height: 672 }),
      );

      expect(path).toEqual("/tmp/full-poster.png");
      expect(env.canvasNode.width).toEqual(MATCH_FULL_POSTER_WIDTH);
      expect(env.canvasNode.height).toEqual(MATCH_FULL_POSTER_HEIGHT);
      // 确认背景铺满全画布 750x680，无底部白色块。
      const whiteBottomRect = env.fillRects.find((r) => r.style === "#ffffff" && r.y > 400);
      expect(whiteBottomRect).toEqual(undefined);
      expect(env.fillTexts.some((t) => t.includes("周日夜场友谊赛"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("洺悦御府"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("神秘之师"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("19:00"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("滨江体育公园 2号场"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("扫码立即报名"))).toEqual(true);
      expect(env.drawnImages.length >= 2).toEqual(true);
    } finally {
      env.restore();
    }
  });

  test("renders final score and battle report hint when match has recorded score", async () => {
    const env = createFakeCanvasEnv();
    try {
      const path = await composeMatchFullPoster(
        "match-full-poster-canvas",
        {},
        {
          name: "城市业余杯",
          publicationMode: "offline_confirmed",
          playersPerTeam: 8,
          homeTeamLabel: "洺悦御府",
          awayTeamLabel: "云山竞技",
          startTime: "2026-11-30T11:00:00Z",
          endTime: "2026-11-30T13:00:00Z",
          clockLabel: "19:00",
          location: "滨江体育公园",
          feeLabel: "队费扣除",
          recordedScore: { host: 3, away: 2 },
        },
        async (src) => ({ path: src, width: 900, height: 672 }),
      );

      expect(path).toEqual("/tmp/full-poster.png");
      expect(env.fillTexts.includes("3 : 2")).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("扫码看战报"))).toEqual(true);
    } finally {
      env.restore();
    }
  });
});
