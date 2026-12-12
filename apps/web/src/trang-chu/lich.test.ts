import { describe, expect, it } from 'vitest';
import {
  chuyenThang,
  cungNgay,
  dinhDangNgay,
  laNamNhuan,
  luoiThang,
  soNgayTrongThang,
} from './lich';

describe('lịch', () => {
  it('năm nhuận và số ngày', () => {
    expect([1900, 2000, 2024, 2026].map(laNamNhuan)).toEqual([false, true, true, false]);
    expect(soNgayTrongThang(2024, 2)).toBe(29);
    expect(soNgayTrongThang(2026, 2)).toBe(28);
    expect(soNgayTrongThang(2026, 4)).toBe(30);
    expect(soNgayTrongThang(2026, 12)).toBe(31);
  });
  it('lưới tháng: tuần bắt đầu thứ Hai, đủ hàng, mọi ngày xuất hiện đúng một lần', () => {
    // 01/12/2026 là thứ Ba
    const l = luoiThang(2026, 12);
    expect(l[0]?.slice(0, 3)).toEqual([null, 1, 2]);
    expect(l.every((h) => h.length === 7)).toBe(true);
    expect(l.flat().filter((x) => x !== null)).toHaveLength(31);
    // 01/02/2027 là thứ Hai, tháng 28 ngày => đúng 4 hàng
    expect(luoiThang(2027, 2)).toHaveLength(4);
  });
  it('chuyển tháng qua năm', () => {
    expect(chuyenThang(2026, 12, 1)).toEqual({ nam: 2027, thang: 1 });
    expect(chuyenThang(2026, 1, -1)).toEqual({ nam: 2025, thang: 12 });
    expect(chuyenThang(2026, 6, -18)).toEqual({ nam: 2024, thang: 12 });
  });
  it('định dạng ngày tiếng Việt', () => {
    expect(dinhDangNgay(new Date(2026, 11, 12))).toBe('Thứ bảy, ngày 12 tháng 12 năm 2026');
    expect(dinhDangNgay(new Date(2026, 11, 13))).toContain('Chủ nhật');
    expect(cungNgay({ nam: 2026, thang: 12, ngay: 12 }, new Date(2026, 11, 12))).toBe(true);
  });
});
