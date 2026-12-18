/** 龙泉在线只接收一次性票据，登录 token 不参与 URL 构建。 */
export function buildLongquanUrl(gameUrl: string, code?: string): string {
  return `${gameUrl}?app=match${code ? `&ticket=${encodeURIComponent(code)}` : ""}`;
}

export async function resolveLongquanUrl(
  gameUrl: string,
  loggedIn: boolean,
  issueCode: () => Promise<{ code: string }>,
): Promise<string> {
  if (loggedIn) {
    try {
      const { code } = await issueCode();
      return buildLongquanUrl(gameUrl, code);
    } catch {
      // 签发失败仍允许游客进入。
    }
  }
  return buildLongquanUrl(gameUrl);
}
