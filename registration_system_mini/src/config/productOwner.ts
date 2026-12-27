// 超级管理员 / 产品负责人账号列表：
// - 4: Carl Wang（王睿）
// - 82: 最灵活的胖纸（王睿，老革命 70 后队长）
// - 117: ChengDu028
// 豁免审核态功能隐藏，并可见「我的 → 设置」入口及页内运营/身份切换工具。
// 与后端审核切换白名单（MINI_REVIEW_CONTROL_USER_IDS）、身份切换白名单
//（IMPERSONATION_ALLOWED_USER_IDS，默认 "4,82,117"）保持一致。
export const PRODUCT_OWNER_USER_ID = 4;
export const PRODUCT_OWNER_USER_IDS = [PRODUCT_OWNER_USER_ID, 82, 117] as const;

export function isProductOwnerUser(userId?: number | null): boolean {
  return typeof userId === "number" && (PRODUCT_OWNER_USER_IDS as readonly number[]).includes(userId);
}
