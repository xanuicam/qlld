import { describe, expect, it } from 'vitest';
import { canQuyen, phanTichDiaBan, trongPhamVi, type NguoiDung } from './quyen';

const xa: NguoiDung = { id: 'u1', vaiTro: 'quan_ly', diaBan: 'AG/TB/NC' };
const nhapThon: NguoiDung = { id: 'u2', vaiTro: 'nhap', diaBan: 'AG/TB/NC/T1' };
const chiXem: NguoiDung = { id: 'u3', vaiTro: 'xem', diaBan: 'AG/TB/NC' };

describe('phanTichDiaBan', () => {
  it('nhận đúng cấp theo độ sâu', () => {
    expect(phanTichDiaBan('AG')?.cap).toBe('tinh');
    expect(phanTichDiaBan('AG/TB/NC')?.cap).toBe('xa');
    expect(phanTichDiaBan('AG/TB/NC/T1')?.cap).toBe('thon');
  });
  it('từ chối rỗng, quá sâu, ký tự lạ', () => {
    expect(phanTichDiaBan('')).toBeNull();
    expect(phanTichDiaBan('a/b/c/d/e')).toBeNull();
    expect(phanTichDiaBan('AG/../X')).toBeNull();
    expect(phanTichDiaBan('AG//X')).toBeNull();
  });
});

describe('trongPhamVi', () => {
  it('bằng hoặc con thì đúng; anh em, cha, tiền tố giả thì sai', () => {
    expect(trongPhamVi('AG/TB/NC', 'AG/TB/NC')).toBe(true);
    expect(trongPhamVi('AG/TB/NC', 'AG/TB/NC/T1')).toBe(true);
    expect(trongPhamVi('AG/TB/NC', 'AG/TB')).toBe(false);
    expect(trongPhamVi('AG/TB/NC', 'AG/TB/NC2')).toBe(false);
    expect(trongPhamVi('AG/TB/NC', 'AG/TB/KH')).toBe(false);
  });
});

describe('canQuyen', () => {
  it('quản lý xã làm được mọi việc trong xã và thôn con', () => {
    expect(canQuyen(xa, 'xoa', 'AG/TB/NC/T1')).toBe(true);
    expect(canQuyen(xa, 'xem_nhat_ky', 'AG/TB/NC')).toBe(true);
  });
  it('không vượt địa bàn', () => {
    expect(canQuyen(xa, 'xem', 'AG/TB/KH')).toBe(false);
    expect(canQuyen(nhapThon, 'sua', 'AG/TB/NC/T2')).toBe(false);
    expect(canQuyen(nhapThon, 'xem', 'AG/TB/NC')).toBe(false);
  });
  it('vai trò nhập không xoá, không xuất', () => {
    expect(canQuyen(nhapThon, 'sua', 'AG/TB/NC/T1')).toBe(true);
    expect(canQuyen(nhapThon, 'xoa', 'AG/TB/NC/T1')).toBe(false);
    expect(canQuyen(nhapThon, 'xuat', 'AG/TB/NC/T1')).toBe(false);
  });
  it('vai trò xem chỉ xem', () => {
    expect(canQuyen(chiXem, 'xem', 'AG/TB/NC/T1')).toBe(true);
    expect(canQuyen(chiXem, 'them', 'AG/TB/NC/T1')).toBe(false);
  });
  it('mặc định từ chối: chưa đăng nhập, địa bàn rác', () => {
    expect(canQuyen(null, 'xem', 'AG/TB/NC')).toBe(false);
    expect(canQuyen(xa, 'xem', '')).toBe(false);
    expect(canQuyen(xa, 'xem', 'AG/TB/NC/../KH')).toBe(false);
  });
});
