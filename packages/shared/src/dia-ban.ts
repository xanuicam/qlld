// Cấp địa bàn, từ cao xuống thấp. Quyền được xét theo cấp + mã địa bàn (xem Phase 2).
export const CAP_DIA_BAN = ['tinh', 'huyen', 'xa', 'thon'] as const;
export type CapDiaBan = (typeof CAP_DIA_BAN)[number];

export function capCao(a: CapDiaBan, b: CapDiaBan): boolean {
  return CAP_DIA_BAN.indexOf(a) < CAP_DIA_BAN.indexOf(b);
}
