import type { CapDiaBan } from './dia-ban';
import { CAP_DIA_BAN } from './dia-ban';

// Vai trò trong hệ thống, từ thấp lên cao. Phạm vi địa bàn xét riêng (xem canQuyen).
export const VAI_TRO = ['xem', 'nhap', 'quan_ly'] as const;
export type VaiTro = (typeof VAI_TRO)[number];

export const HANH_DONG = [
  'xem',
  'them',
  'sua',
  'xoa',
  'khoi_phuc',
  'xuat',
  'kiem_tra',
  'sap_nhap',
  'xem_nhat_ky',
] as const;
export type HanhDong = (typeof HANH_DONG)[number];

// Ma trận vai trò -> hành động được phép. Một chỗ duy nhất; thêm hành động phải thêm cả ba hàng.
export const MA_TRAN_QUYEN: Record<VaiTro, readonly HanhDong[]> = {
  xem: ['xem'],
  nhap: ['xem', 'them', 'sua', 'kiem_tra'],
  quan_ly: [...HANH_DONG],
};

// Địa bàn là chuỗi mã nối bằng "/" từ cấp cao xuống: "T" (tỉnh), "T/X" (xã), "T/X/A" (ấp/thôn).
// Mã chỉ gồm chữ, số, gạch dưới, gạch ngang.
const MA_HOP_LE = /^[A-Za-z0-9_-]+$/;

export interface DiaBan {
  cap: CapDiaBan;
  duongDan: string;
}

export function phanTichDiaBan(duongDan: string): DiaBan | null {
  if (!duongDan) return null;
  const phan = duongDan.split('/');
  if (phan.length > CAP_DIA_BAN.length) return null;
  if (!phan.every((p) => MA_HOP_LE.test(p))) return null;
  const cap = CAP_DIA_BAN[phan.length - 1];
  return cap ? { cap, duongDan } : null;
}

export interface NguoiDung {
  id: string;
  vaiTro: VaiTro;
  // Địa bàn gốc được giao; mọi địa bàn con thuộc nó đều trong phạm vi.
  diaBan: string;
}

// Địa bàn đích nằm trong (hoặc bằng) phạm vi của người dùng.
export function trongPhamVi(phamVi: string, dich: string): boolean {
  const a = phanTichDiaBan(phamVi);
  const b = phanTichDiaBan(dich);
  if (!a || !b) return false;
  return dich === phamVi || dich.startsWith(phamVi + '/');
}

// Mặc định TỪ CHỐI: sai vai trò, hành động lạ, địa bàn sai định dạng hoặc ngoài phạm vi đều trả false.
export function canQuyen(
  nguoi: NguoiDung | null | undefined,
  hanhDong: HanhDong,
  diaBanDich: string,
): boolean {
  if (!nguoi) return false;
  const duoc = MA_TRAN_QUYEN[nguoi.vaiTro];
  if (!duoc || !duoc.includes(hanhDong)) return false;
  return trongPhamVi(nguoi.diaBan, diaBanDich);
}
