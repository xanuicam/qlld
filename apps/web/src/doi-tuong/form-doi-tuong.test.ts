import { describe, expect, it } from 'vitest';
import { doiTuongTaoSchema, loiRangBuoc, TRANG_THAI_LD } from '@qlld/shared';
import { doiTuongTrong, hopLeDeGui, sangMayChu, tuMayChu } from './form-doi-tuong';

const ho_id = '2e336b96-e7ee-448e-938e-3d0e96b90248';
const day = {
  ...doiTuongTrong(),
  ho_ten: ' Người thử ',
  gioi_tinh: 'nu',
  ngay_sinh: '1990-05-01',
  hoc_van: '418',
  cmkt: '5101',
  nganh: 'NN',
  nhom_nghe: '611',
  loai_that_nghiep: '01',
  ly_do_khong_hdkt: '1201',
  lam_viec_nuoc_ngoai: true,
  nuoc_lam_viec: 'Nước thử',
};

describe('biểu mẫu thành viên', () => {
  it('đổi trạng thái khi mọi ô phụ đã điền: chỉ gửi trường đúng trạng thái, luôn hợp lệ với API', () => {
    for (const trang_thai of ['', ...TRANG_THAI_LD] as const) {
      const g = sangMayChu({ ...day, trang_thai });
      expect(loiRangBuoc(g)).toBeNull();
      expect(doiTuongTaoSchema.safeParse({ ...g, ho_id }).success).toBe(true);
    }
    expect(sangMayChu({ ...day, trang_thai: 'that_nghiep' })).toMatchObject({
      nganh: null,
      ly_do_khong_hdkt: null,
      lam_viec_nuoc_ngoai: false,
      nuoc_lam_viec: null,
      loai_that_nghiep: '01',
    });
  });

  it('đọc từ máy chủ rồi gửi lại không đổi dữ liệu, kể cả ngày sinh dạng ISO', () => {
    const g = sangMayChu({ ...day, trang_thai: 'co_viec_lam' });
    const doc = { ...g, id: ho_id, sua_luc: 'v1', ngay_sinh: '1990-05-01T00:00:00.000Z' };
    expect(sangMayChu(tuMayChu(doc))).toEqual(g);
  });

  it('thiếu họ tên thì chưa gửi được', () => {
    expect(hopLeDeGui(doiTuongTrong())).toBe(false);
    expect(hopLeDeGui({ ...doiTuongTrong(), ho_ten: 'A' })).toBe(true);
  });
});
