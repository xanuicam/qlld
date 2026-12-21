import { describe, expect, it } from 'vitest';
import { bienDongSangBang, chiTieuSangBang, danhSachSangBang, tongHopSangBang } from './chuan-hoa';

describe('chuẩn hoá báo cáo', () => {
  it('tổng hợp: cột theo thứ tự API, có dòng tổng cộng', () => {
    const b = tongHopSangBang({
      ky_nam: 2026,
      cot: [
        { ma: 'so_ho', ten: 'Số hộ' },
        { ma: 'so_nguoi', ten: 'Số khẩu' },
      ],
      muc: [{ dia_ban: 'A/B/C/T1', so_ho: 2, so_nguoi: 7 }],
      tong: { so_ho: 2, so_nguoi: 7 },
    });
    expect(b.cot).toEqual(['Địa bàn', 'Số hộ', 'Số khẩu']);
    expect(b.hang).toEqual([
      ['A/B/C/T1', 2, 7],
      ['Tổng cộng', 2, 7],
    ]);
    expect(b.tieuDe).toContain('2026');
  });
  it('danh sách: giá trị thiếu thành null, đủ 12 cột (có ấp cũ, tổ)', () => {
    const muc = [{ ho_ten: 'A', so_so: 3, ten_ap_cu: 'Ấp An Đông', to_cu: 7 }];
    const b = danhSachSangBang({ tieu_de: 'DS', ky_nam: 2026, muc, tong: 1 });
    expect(b.hang[0]).toHaveLength(12);
    expect(b.hang[0]?.[6]).toBe('A');
    expect(b.hang[0]?.slice(1, 3)).toEqual(['Ấp An Đông', 7]);
    expect(b.hang[0]?.[0]).toBeNull();
    expect(b.canhBao).toBeUndefined();
  });
  it('danh sách bị cắt thì có cảnh báo kèm số lượng', () => {
    const b = danhSachSangBang({ tieu_de: 'DS', ky_nam: 2026, muc: [{ ho_ten: 'A' }], tong: 250 });
    expect(b.canhBao).toContain('1/250');
  });
  it('biến động và chỉ tiêu', () => {
    expect(
      bienDongSangBang({
        tu: '2026-01-01',
        den: '2026-12-31',
        muc: [{ thang: '2026-03', bang: 'ho', hanh_dong: 'them', so_luong: 4 }],
      }).hang,
    ).toEqual([['2026-03', 'ho', 'them', 4]]);
    const c = chiTieuSangBang({
      ky_nam: 2026,
      trong_tuoi_lao_dong: 0,
      ty_le_lao_dong_co_viec_lam: null,
      ty_le_co_viec_lam_qua_dao_tao: 66.7,
      ghi_chu: 'x',
    });
    expect(c.hang[1]?.[1]).toBe('chưa đủ dữ liệu');
    expect(c.hang[2]?.[1]).toBe('66.7%');
  });
});
