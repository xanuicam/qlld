import { describe, expect, it } from 'vitest';
import {
  apDungSuaTheoLuat,
  doiTuongSuaSchema,
  doiTuongTaoSchema,
  kiemTraLoi,
  loiRangBuoc,
  type DoiTuongDuLieu,
} from './doi-tuong';

const tot: DoiTuongDuLieu = {
  gioi_tinh: 'nam',
  hoc_van: '418',
  cmkt: '5110',
  nganh: 'NN',
  nhom_nghe: null,
  co_viec_lam: true,
  that_nghiep: false,
  khong_hdkt: false,
  loai_that_nghiep: null,
  ly_do_khong_hdkt: null,
};
const voi = (p: Partial<DoiTuongDuLieu>): DoiTuongDuLieu => ({ ...tot, ...p });

describe('kiemTraLoi - 9 luật', () => {
  it('dữ liệu tốt không vi phạm luật nào', () => {
    expect(kiemTraLoi(tot)).toEqual([]);
  });
  it('từng luật', () => {
    expect(kiemTraLoi(voi({ hoc_van: null }))).toContain(1);
    expect(kiemTraLoi(voi({ cmkt: null }))).toContain(2);
    expect(kiemTraLoi(voi({ nganh: null }))).toContain(3);
    expect(kiemTraLoi(voi({ nganh: null, co_viec_lam: false, khong_hdkt: true }))).not.toContain(3);
    expect(kiemTraLoi(voi({ that_nghiep: true }))).toEqual([4]);
    expect(kiemTraLoi(voi({ khong_hdkt: true }))).toEqual([5]);
    expect(kiemTraLoi(voi({ co_viec_lam: false, that_nghiep: true, khong_hdkt: true }))).toEqual([
      6,
    ]);
    expect(kiemTraLoi(voi({ co_viec_lam: false }))).toEqual([7]);
    expect(kiemTraLoi(voi({ hoc_van: '417', cmkt: '5107' }))).toEqual([8]);
    expect(kiemTraLoi(voi({ hoc_van: '417', cmkt: '5104' }))).toEqual([]);
    expect(kiemTraLoi(voi({ gioi_tinh: null }))).toEqual([9]);
  });
  it('luật 8 không báo khi chưa có học vấn (đã là luật 1)', () => {
    expect(kiemTraLoi(voi({ hoc_van: null, cmkt: '5110' }))).toEqual([1]);
  });
});

describe('ràng buộc khi ghi', () => {
  it('chặn nhiều trạng thái và trường phụ thuộc sai chỗ', () => {
    expect(loiRangBuoc(voi({ that_nghiep: true }))).toBe('trang_thai_lao_dong_xung_dot');
    expect(loiRangBuoc(voi({ loai_that_nghiep: '01' }))).toBe(
      'loai_that_nghiep_chi_khi_that_nghiep',
    );
    expect(loiRangBuoc(voi({ ly_do_khong_hdkt: '1201' }))).toBe('ly_do_chi_khi_khong_hdkt');
    expect(loiRangBuoc(tot)).toBeNull();
  });
  it('schema tạo từ chối mã danh mục lạ và xung đột; áp mặc định', () => {
    const goc = { ho_id: '0b8d5a3e-5c9a-4f7a-9d11-2f1b6f0f1e11', ho_ten: 'A' };
    const ok = doiTuongTaoSchema.safeParse(goc);
    expect(ok.success && ok.data.co_viec_lam).toBe(false);
    expect(doiTuongTaoSchema.safeParse({ ...goc, hoc_van: '999' }).success).toBe(false);
    expect(
      doiTuongTaoSchema.safeParse({ ...goc, co_viec_lam: true, that_nghiep: true }).success,
    ).toBe(false);
    expect(doiTuongTaoSchema.safeParse({ ...goc, ngay_sinh: '2020-13-45' }).success).toBe(false);
  });
  it('schema sửa KHÔNG áp mặc định (không ghi đè trường khác)', () => {
    const r = doiTuongSuaSchema.safeParse({ ho_ten: 'B' });
    expect(r.success && Object.keys(r.data)).toEqual(['ho_ten']);
    expect(doiTuongSuaSchema.safeParse({}).success).toBe(false);
  });
});

describe('apDungSuaTheoLuat', () => {
  it('sửa đúng trường được phép và hết luật', () => {
    const r = apDungSuaTheoLuat(voi({ gioi_tinh: null }), 9, { gioi_tinh: 'nu' });
    expect(r.ok && r.moi.gioi_tinh).toBe('nu');
  });
  it('từ chối trường ngoài luật, không còn lỗi, vẫn còn lỗi', () => {
    expect(apDungSuaTheoLuat(voi({ gioi_tinh: null }), 9, { hoc_van: '416' })).toEqual({
      ok: false,
      ly_do: 'truong_khong_cho_phep',
    });
    expect(apDungSuaTheoLuat(tot, 9, { gioi_tinh: 'nu' })).toEqual({
      ok: false,
      ly_do: 'khong_con_loi',
    });
    expect(apDungSuaTheoLuat(voi({ hoc_van: '417', cmkt: '5107' }), 8, { hoc_van: '416' })).toEqual(
      {
        ok: false,
        ly_do: 'van_con_loi',
      },
    );
  });
  it('luật 4: chọn giữ thất nghiệp thì tắt việc làm và đặt loại thất nghiệp', () => {
    const r = apDungSuaTheoLuat(voi({ that_nghiep: true }), 4, {
      trang_thai: 'that_nghiep',
      loai_that_nghiep: '01',
    });
    expect(r.ok && [r.moi.co_viec_lam, r.moi.that_nghiep, r.moi.loai_that_nghiep]).toEqual([
      false,
      true,
      '01',
    ]);
  });
  it('luật 8 sửa được bằng cách đặt học vấn THPT', () => {
    const r = apDungSuaTheoLuat(voi({ hoc_van: '417', cmkt: '5107' }), 8, { hoc_van: '418' });
    expect(r.ok).toBe(true);
  });
});
