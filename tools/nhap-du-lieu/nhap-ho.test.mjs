import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { taoXlsx } from '../../apps/api/src/xlsx';
import { docSheetDau } from './doc-xlsx.mjs';
import {
  AP_CU,
  apCuTheoTenTep,
  apMoiCuaDong,
  chuyenTep,
  tachTo,
  TIEU_DE,
  XA,
} from './chuyen-doi.mjs';

// Dữ liệu giả hoàn toàn (không phải người thật).
const tieuDe = (o = {}) => {
  const h = [];
  h[5] = [...TIEU_DE];
  return Object.assign(h, o);
};
const AN_DONG = AP_CU.find((a) => a.ma === 'an-dong');

describe('đọc xlsx', () => {
  it('đọc lại đúng giá trị tệp do bộ ghi xlsx của API tạo (nén deflate, chuỗi có dấu, số, ô trống)', async () => {
    const tep = await taoXlsx([
      {
        ten: 'BaoCao',
        cot: ['STT', 'Tên', 'Số'],
        hang: [
          [1, 'Nguyễn Văn Thử & <Giả>', 7],
          [2, null, 0],
        ],
      },
    ]);
    const hang = docSheetDau(Buffer.from(tep));
    const coDu = hang.filter(Boolean);
    expect(coDu).toContainEqual(['STT', 'Tên', 'Số']);
    expect(coDu).toContainEqual([1, 'Nguyễn Văn Thử & <Giả>', 7]);
    expect(coDu.some((r) => r[0] === 2 && r[2] === 0)).toBe(true);
  });
  it('từ chối tệp không phải xlsx', () => {
    expect(() => docSheetDau(Buffer.from('khong phai zip'))).toThrow(/xlsx/);
  });
});

describe('chuyển dữ liệu hộ', () => {
  it('nhận ấp cũ từ tên tệp, kể cả chữ hoa/thường', () => {
    expect(apCuTheoTenTep('ấp An Đông.xlsx')?.ma).toBe('an-dong');
    expect(apCuTheoTenTep('Ấp TÀ LỌT.xlsx')?.ma).toBe('ta-lot');
    expect(apCuTheoTenTep('ấp Không Có.xlsx')).toBeNull();
  });
  it('tách số tổ trong địa chỉ', () => {
    expect(tachTo('Tổ 4, ấp An Hòa')).toBe(4);
    expect(tachTo('ẤP AN ĐÔNG TỔ 07 XÃ AN HẢO')).toBe(7);
    expect(tachTo('tổ số 12')).toBe(12);
    expect(tachTo('Ấp An Hòa, An Hảo')).toBeNull();
    expect(tachTo('tổ 100')).toBeNull();
  });
  it('chuyển đúng các cột; số sổ trống, biến động nguồn; trùng mã nhập với hậu tố', () => {
    const h = tieuDe();
    h[6] = [1, '03', '12', 'Hộ Giả Một', 'Tổ 2, ấp An Đông', 4, 'HK', 'Biến động khác'];
    h[7] = [2, '', '13', 'Hộ Giả Hai', 'ấp An Đông', 3, 'KT3', 'Cập nhật'];
    h[8] = [3, '01', '12', 'Hộ Giả Ba', '', 2, 'HK', ''];
    h[9] = [4, '01', '', 'Thiếu mã', '', 1, 'HK', ''];
    h[10] = [null, null, null, null, null, null, null, null];
    const kq = chuyenTep(h, AN_DONG);
    expect(kq.dong).toHaveLength(3);
    expect(kq.dong[0]).toEqual({
      ap_cu: 'an-dong',
      ma_ho: '12',
      so_so: 3,
      ho_ten_chu_ho: 'Hộ Giả Một',
      dia_chi: 'Tổ 2, ấp An Đông',
      so_khau_so: 4,
      loai_ho: 'HK',
      loai_bien_dong: 'khac',
      to_cu: 2,
    });
    expect(kq.dong[1]).toMatchObject({
      so_so: null,
      loai_ho: 'KT3',
      loai_bien_dong: null,
      to_cu: null,
    });
    expect(kq.dong[2]?.ma_ho).toBe('12-2');
    expect(kq.canh_bao.map((c) => c.hang)).toEqual([8]);
    expect(kq.loi).toEqual([{ hang: 9, ly_do: 'thiếu hoặc sai mã hộ' }]);
    // Báo cáo lỗi không mang họ tên, địa chỉ.
    expect(JSON.stringify([kq.loi, kq.canh_bao])).not.toMatch(/Hộ Giả|ấp An Đông/);
  });
  it('dừng khi tiêu đề cột khác mẫu', () => {
    const h = [];
    h[5] = ['STT', 'Họ tên'];
    expect(chuyenTep(h, AN_DONG).loi[0]?.ly_do).toBe('tiêu đề cột khác mẫu');
  });
  it('ấp mới: bảng tổ > ấp gộp > tạm cấp xã khi ấp bị tách', () => {
    const tach = AP_CU.find((a) => a.ma === 'tan-an').ap_moi;
    const bangTo = new Map([['tan-an|2', 'an-giang/nui-cam/tan-dinh']]);
    expect(apMoiCuaDong({ ap_cu: 'tan-an', to_cu: 2 }, tach, bangTo)).toBe(
      'an-giang/nui-cam/tan-dinh',
    );
    expect(apMoiCuaDong({ ap_cu: 'tan-an', to_cu: 3 }, tach, bangTo)).toBe(XA);
    expect(apMoiCuaDong({ ap_cu: 'an-dong', to_cu: null }, AN_DONG.ap_moi, bangTo)).toBe(
      'an-giang/nui-cam/an-loi',
    );
  });
  it('danh mục ấp cũ của công cụ khớp migration 0009', () => {
    const sql = readFileSync(
      new URL('../../packages/db/src/migrations/0009_ap_cu_to_cu.sql', import.meta.url),
      'utf8',
    );
    for (const a of AP_CU) {
      const m = new RegExp(`\\('${a.ma}', 'Ấp ${a.ten}', '[^']+', array\\[([^\\]]+)\\]`).exec(sql);
      expect(m, a.ma).not.toBeNull();
      expect(m[1].split(',').map((x) => x.trim().replaceAll("'", ''))).toEqual(a.ap_moi);
    }
    expect((sql.match(/^\s+\('[a-z-]+', 'Ấp /gm) ?? []).length).toBe(AP_CU.length);
  });
});
