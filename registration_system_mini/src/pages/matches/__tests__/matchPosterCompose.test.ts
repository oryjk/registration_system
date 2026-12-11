import { describe, expect, test } from "bun:test";
import {
  MATCH_FULL_POSTER_HEIGHT,
  MATCH_FULL_POSTER_WIDTH,
  MATCH_POSTER_SHARE_HEIGHT,
  MATCH_POSTER_SHARE_WIDTH,
  composeMatchFullPoster,
  type MatchFullPosterInput,
} from "../matchPosterCompose";
import { MATCH_POSTER_PRESETS, buildPosterPresetOptions } from "../matchPosterPresets";
import { resolveMatchDetailIdFromOptions } from "../detailData";

function createFakeCanvasEnv() {
  const fillTexts: string[] = [];
  const drawnImages: Array<{ src: string; w: number; h: number }> = [];
  const fillRects: Array<{ x: number; y: number; w: number; h: number; style: unknown }> = [];
  const fillStyles: string[] = [];

  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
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
    fill() {
      if (typeof ctx.fillStyle === "string") fillStyles.push(ctx.fillStyle);
    },
    stroke() {},
    strokeText() {},
    translate() {},
    scale() {},
    setLineDash() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createRadialGradient() {
      return { addColorStop() {} };
    },
    fillRect(x: number, y: number, w: number, h: number) {
      fillRects.push({ x, y, w, h, style: ctx.fillStyle });
    },
    fillText(text: string) {
      fillTexts.push(text);
    },
    measureText(text: string) {
      const m = /(\d+(?:\.\d+)?)px/.exec(ctx.font);
      const sz = m ? Number(m[1]) : 16;
      return { width: text.length * sz * 0.65 };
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

  const exportCalls: Array<{ width?: number; height?: number; destWidth?: number; destHeight?: number }> = [];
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
    canvasToTempFilePath: ({
      width,
      height,
      destWidth,
      destHeight,
      success,
    }: {
      width?: number;
      height?: number;
      destWidth?: number;
      destHeight?: number;
      success: (res: { tempFilePath: string }) => void;
    }) => {
      exportCalls.push({ width, height, destWidth, destHeight });
      success({ tempFilePath: "/tmp/full-poster.png" });
    },
  };

  return {
    fillTexts,
    drawnImages,
    fillRects,
    fillStyles,
    exportCalls,
    canvasNode,
    restore() {
      (globalThis as Record<string, unknown>).uni = origUni;
    },
  };
}

describe("composeMatchFullPoster", () => {
  test("renders 750x680 Black-Gold football stadium poster without VS and draws real wxacode", async () => {
    const env = createFakeCanvasEnv();
    try {
      const input: MatchFullPosterInput = {
        matchId: "123e4567-e89b-12d3-a456-426614174000",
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
        presetId: "blackgold",
        miniCodeUrl: "https://oryjk.cn:18443/registration/match-mini-codes/real-code.png",
      };

      const path = await composeMatchFullPoster(
        "match-full-poster-canvas",
        {},
        input,
        async (src) => ({ path: src, width: 1000, height: 907 }),
      );

      expect(path).toEqual("/tmp/full-poster.png");
      expect(env.canvasNode.width).toEqual(MATCH_FULL_POSTER_WIDTH);
      expect(env.canvasNode.height).toEqual(MATCH_FULL_POSTER_HEIGHT);
      expect(env.exportCalls).toEqual([
        {
          width: MATCH_FULL_POSTER_WIDTH,
          height: MATCH_FULL_POSTER_HEIGHT,
          destWidth: MATCH_FULL_POSTER_WIDTH,
          destHeight: MATCH_FULL_POSTER_HEIGHT,
        },
      ]);
      // 确认无底部白色块且已移除冗余 VS 文案。
      const whiteBottomRect = env.fillRects.find((r) => r.style === "#ffffff" && r.y > 400);
      expect(whiteBottomRect).toEqual(undefined);
      expect(env.fillTexts.some((t) => t.trim().toUpperCase() === "VS")).toEqual(false);
      expect(env.fillTexts.some((t) => t.includes("邀 请 卡"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("周日夜场友谊赛"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("洺悦御府"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("神秘之师"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("19:00"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("滨江体育公园 2号场"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("查收本场邀请"))).toEqual(true);
      expect(env.drawnImages.some((img) => img.src.includes("real-code.png"))).toEqual(true);
    } finally {
      env.restore();
    }
  });

  test("renders default Warmup (对阵预热) poster layout with hexagonal VS cards, date/venue bar, and battle report mode", async () => {
    const env = createFakeCanvasEnv();
    try {
      const path = await composeMatchFullPoster(
        "match-full-poster-canvas",
        {},
        {
          name: "2026春季贺岁杯",
          publicationMode: "offline_confirmed",
          playersPerTeam: 8,
          homeTeamLabel: "洛悦御府",
          homeShirtColor: "#ffffff",
          homeShortsColor: "#111310",
          awayTeamLabel: "云山竞技",
          awayShirtColor: "#2f6bff",
          startTime: "2026-12-08T12:20:00Z",
          clockLabel: "20:20",
          location: "悦享动运动公园",
          feeLabel: "队费扣除",
          miniCodeUrl: "https://oryjk.cn:18443/registration/match-mini-codes/real-code.png",
        },
        async (src) => ({ path: src, width: 1000, height: 800 }),
      );
      expect(path).toEqual("/tmp/full-poster.png");
      expect(env.fillTexts.includes("2026春季贺岁杯")).toEqual(true);
      expect(env.fillTexts.includes("8人制足球赛")).toEqual(true);
      expect(env.fillTexts.includes("洛悦御府")).toEqual(true);
      expect(env.fillTexts.includes("云山竞技")).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("2026.12.08") && t.includes("20:20"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("悦享动运动公园"))).toEqual(true);
      // 商业预热版式用矢量球衣/球裤/球袜图标表达球服，不再输出「白衣·黑裤」文字
      expect(env.fillTexts.some((t) => t.includes("白衣") || t.includes("黑裤"))).toEqual(false);
      expect(env.fillStyles.includes("#111310")).toEqual(true);
      expect(env.fillStyles.includes("#2f6bff")).toEqual(true);
      expect(env.drawnImages.some((img) => img.src.includes("real-code.png"))).toEqual(true);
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
        async (src) => ({ path: src, width: 1000, height: 907 }),
      );

      expect(path).toEqual("/tmp/full-poster.png");
      expect(env.fillTexts.includes("3 : 2")).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("直达本场战报"))).toEqual(true);
    } finally {
      env.restore();
    }
  });

  test("renders vector shirt, shorts, and socks icons with full kit summary", async () => {
    const env = createFakeCanvasEnv();
    try {
      await composeMatchFullPoster(
        "match-full-poster-canvas",
        {},
        {
          name: "尖峰杯焦点战",
          publicationMode: "offline_confirmed",
          playersPerTeam: 8,
          homeTeamLabel: "洺悦御府",
          homeShirtColor: "#2f6bff",
          homeShortsColor: "#111310",
          homeSocksColor: "#ffffff",
          awayTeamLabel: "云山竞技",
          awayShirtColor: "#ffffff",
          awayShortsColor: "#ef4444",
          startTime: "2026-12-06T11:00:00Z",
          endTime: "2026-12-06T13:00:00Z",
          clockLabel: "19:00",
          location: "滨江体育公园",
          feeLabel: "队费扣除",
          presetId: "blackgold",
        },
        async (src) => ({ path: src, width: 1000, height: 907 }),
      );

      expect(env.fillTexts.some((t) => t.includes("蓝衣") && t.includes("黑裤") && t.includes("白袜"))).toEqual(true);
      expect(env.fillTexts.some((t) => t.includes("白衣") && t.includes("红裤"))).toEqual(true);
      // 球衣、球裤、球袜均使用自身色值填充绘制矢量图形。
      expect(env.fillStyles.includes("#2f6bff")).toEqual(true);
      expect(env.fillStyles.includes("#111310")).toEqual(true);
      expect(env.fillStyles.includes("#ef4444")).toEqual(true);
    } finally {
      env.restore();
    }
  });

  test("supports all 12 built-in poster presets (2 commercial warmup/showdown + 10 classic) and overrides customBg when explicit preset selected", async () => {
    expect(MATCH_POSTER_PRESETS.length).toEqual(12);
    expect(MATCH_POSTER_PRESETS[0]?.id).toEqual("warmup");
    expect(MATCH_POSTER_PRESETS[1]?.id).toEqual("showdown");
    expect(MATCH_POSTER_PRESETS.filter((p) => p.tone === "dark").length).toEqual(6);
    expect(MATCH_POSTER_PRESETS.filter((p) => p.tone === "light").length).toEqual(6);
    expect(buildPosterPresetOptions().length).toEqual(12);
    expect(buildPosterPresetOptions("https://example.com/custom.jpg")[0]?.id).toEqual("custom");

    for (const preset of MATCH_POSTER_PRESETS) {
      const env = createFakeCanvasEnv();
      try {
        const path = await composeMatchFullPoster(
          "match-full-poster-canvas",
          {},
          {
            name: "周末友谊赛",
            publicationMode: "offline_confirmed",
            playersPerTeam: 8,
            homeTeamLabel: "洺悦御府",
            homeShirtColor: "#ffffff",
            homeShortsColor: "#2f6bff",
            awayTeamLabel: "对手待定",
            startTime: "2026-12-06T11:00:00Z",
            clockLabel: "19:00",
            location: "滨江体育公园",
            feeLabel: "队费扣除",
            customBgImageUrl: "https://example.com/custom-bg.jpg",
            presetId: preset.id,
          },
          async (src) => ({ path: src, width: 1000, height: 907 }),
        );
        expect(path).toEqual("/tmp/full-poster.png");
        expect(env.drawnImages.some((img) => img.src === preset.bgUrl)).toEqual(true);
        expect(env.drawnImages.some((img) => img.src === "https://example.com/custom-bg.jpg")).toEqual(false);
      } finally {
        env.restore();
      }
    }
  });
  test("exports exact 850x680 5:4 share card with mirrored side bleeds for commercial warmup/showdown presets", async () => {
    for (const presetId of ["warmup", "showdown"] as const) {
      const env = createFakeCanvasEnv();
      try {
        const path = await composeMatchFullPoster(
          "match-share-card-canvas",
          {},
          {
            name: "周末友谊赛",
            publicationMode: "offline_confirmed",
            playersPerTeam: 8,
            homeTeamLabel: "洺悦御府",
            homeShirtColor: "#ffffff",
            awayTeamLabel: "对手待定",
            startTime: "2026-12-06T11:00:00Z",
            clockLabel: "19:00",
            location: "滨江体育公园",
            feeLabel: "队费扣除",
            presetId,
            outputAspect: "share54",
          },
          async (src) => ({ path: src, width: 1000, height: 907 }),
        );
        expect(path).toEqual("/tmp/full-poster.png");
        expect(env.canvasNode.width).toEqual(MATCH_POSTER_SHARE_WIDTH);
        expect(env.canvasNode.height).toEqual(MATCH_POSTER_SHARE_HEIGHT);
        expect(env.exportCalls).toEqual([
          {
            width: MATCH_POSTER_SHARE_WIDTH,
            height: MATCH_POSTER_SHARE_HEIGHT,
            destWidth: MATCH_POSTER_SHARE_WIDTH,
            destHeight: MATCH_POSTER_SHARE_HEIGHT,
          },
        ]);
      } finally {
        env.restore();
      }
    }
  });
});

describe("resolveMatchDetailIdFromOptions", () => {
  test("restores 32-char compact hex scene into standard lowercase UUID", () => {
    expect(
      resolveMatchDetailIdFromOptions({ scene: "123E4567E89B12D3A456426614174000" }),
    ).toEqual("123e4567-e89b-12d3-a456-426614174000");
    expect(
      resolveMatchDetailIdFromOptions({ scene: encodeURIComponent("123e4567e89b12d3a456426614174000") }),
    ).toEqual("123e4567-e89b-12d3-a456-426614174000");
    expect(
      resolveMatchDetailIdFromOptions({ id: "123e4567-e89b-12d3-a456-426614174000" }),
    ).toEqual("123e4567-e89b-12d3-a456-426614174000");
  });
});
