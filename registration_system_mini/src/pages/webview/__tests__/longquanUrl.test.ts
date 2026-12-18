import { describe, expect, test } from "bun:test";
import { buildLongquanUrl, resolveLongquanUrl } from "../longquanUrl";

const gameUrl = "https://match.oryjk.cn/gta-lq/";
describe("龙泉在线一次性票据", () => {
  test("纯函数编码票据", () => {
    expect(buildLongquanUrl(gameUrl, "a+b&c=?")).toEqual(`${gameUrl}?app=match&ticket=a%2Bb%26c%3D%3F`);
  });
  test("已登录签发票据", async () => {
    expect(await resolveLongquanUrl(gameUrl, true, async () => ({ code: "once" })))
      .toEqual(`${gameUrl}?app=match&ticket=once`);
  });
  test("未登录不签发且无 token", async () => {
    let calls = 0;
    const url = await resolveLongquanUrl(gameUrl, false, async () => { calls++; return { code: "unused" }; });
    expect(calls).toEqual(0);
    expect(url).toEqual(`${gameUrl}?app=match`);
    expect(url.includes("token")).toEqual(false);
  });
  test("签发失败降级且无 token", async () => {
    const url = await resolveLongquanUrl(gameUrl, true, async () => { throw new Error("offline"); });
    expect(url).toEqual(`${gameUrl}?app=match`);
    expect(url.includes("token")).toEqual(false);
  });
  test("重试重新取票", async () => {
    let calls = 0;
    const issue = async () => ({ code: `ticket-${++calls}` });
    expect(await resolveLongquanUrl(gameUrl, true, issue)).toEqual(`${gameUrl}?app=match&ticket=ticket-1`);
    expect(await resolveLongquanUrl(gameUrl, true, issue)).toEqual(`${gameUrl}?app=match&ticket=ticket-2`);
  });
});
