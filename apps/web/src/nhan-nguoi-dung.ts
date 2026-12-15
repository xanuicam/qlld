import type { NguoiDung, VaiTro } from '@qlld/shared';
import type { MucDiaBan } from './ho/loc';

// Nhãn ở thanh trên: vai trò + tên địa bàn (vd. "Quản lý · Tỉnh An Giang"), không hiện mã người dùng/đường dẫn thô.
const TEN_VAI_TRO: Record<VaiTro, string> = { xem: 'Xem', nhap: 'Nhập liệu', quan_ly: 'Quản lý' };

export function nhanNguoiDung(nguoi: NguoiDung, diaBan: readonly MucDiaBan[]): string {
  const ten = diaBan.find((m) => m.duong_dan === nguoi.diaBan)?.ten ?? nguoi.diaBan;
  return `${TEN_VAI_TRO[nguoi.vaiTro]} · ${ten}`;
}
