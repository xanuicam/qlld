// Cấp địa bàn, từ cao xuống thấp. Quyền được xét theo cấp + mã địa bàn (xem Phase 2).
// Không có cấp huyện: chính quyền địa phương hai cấp (tỉnh, xã) từ 01/7/2025; dưới xã là ấp/thôn/khóm.
// Cấp suy ra từ số đoạn của mã (1 = tỉnh, 2 = xã, 3 = ấp), nên thêm/bớt cấp là đổi hợp đồng với IdP (claim qlld_dia_ban).
export const CAP_DIA_BAN = ['tinh', 'xa', 'thon'] as const;
export type CapDiaBan = (typeof CAP_DIA_BAN)[number];

export function capCao(a: CapDiaBan, b: CapDiaBan): boolean {
  return CAP_DIA_BAN.indexOf(a) < CAP_DIA_BAN.indexOf(b);
}
