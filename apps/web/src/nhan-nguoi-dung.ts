import type { NguoiDung, VaiTro } from '@qlld/shared';
import { tenDiaBan, type MucDiaBan } from './ho/loc';

// Nhãn ở thanh trên: vai trò + tên địa bàn (vd. "Quản lý · Xã Núi Cấm"), không hiện mã người dùng/đường dẫn thô.
const TEN_VAI_TRO: Record<VaiTro, string> = { xem: 'Xem', nhap: 'Nhập liệu', quan_ly: 'Quản lý' };

export function nhanNguoiDung(nguoi: NguoiDung, diaBan: readonly MucDiaBan[]): string {
  return `${TEN_VAI_TRO[nguoi.vaiTro]} · ${tenDiaBan(diaBan, nguoi.diaBan)}`;
}
