import { describe, expect, it } from 'vitest';
import { chuanHoaHoTen } from './ho-ten';
import { hoTaoSchema, hoSuaSchema } from './ho';
import { doiTuongTaoSchema } from './doi-tuong';

describe('chuẩn hoá họ tên', () => {
  it('viết hoa chữ đầu mỗi từ, bỏ khoảng trắng thừa', () => {
    expect(chuanHoaHoTen('  NGUYỄN   VĂN ÁNH ')).toBe('Nguyễn Văn Ánh');
    expect(chuanHoaHoTen('trần thị đào')).toBe('Trần Thị Đào');
    expect(chuanHoaHoTen('CHAU SÓC-KHA')).toBe('Chau Sóc-Kha');
    expect(chuanHoaHoTen("H'LINH NIÊ")).toBe("H'Linh Niê");
  });

  it('dạng tổ hợp (NFD) đổi về NFC', () => {
    expect(chuanHoaHoTen('LÊ VĂN TÙNG'.normalize('NFD'))).toBe('Lê Văn Tùng');
  });

  it('schema hộ và thành viên tự chuẩn hoá', () => {
    const h = hoTaoSchema.parse({
      ma_ho: 'H1',
      dia_ban: 'an-giang/nui-cam/an-hoa',
      loai_ho: 'HK',
      ho_ten_chu_ho: 'PHẠM VĂN MINH',
      ky_nam: 2026,
    });
    expect(h.ho_ten_chu_ho).toBe('Phạm Văn Minh');
    expect(hoSuaSchema.parse({ ho_ten_chu_ho: 'võ thị lan' }).ho_ten_chu_ho).toBe('Võ Thị Lan');
    expect(
      doiTuongTaoSchema.parse({ ho_id: '0b8d5a3e-5c9a-4f7a-9d11-2f1b6f0f1e11', ho_ten: 'ĐỖ AN' })
        .ho_ten,
    ).toBe('Đỗ An');
  });
});
