import { describe, expect, it } from 'vitest';
import { sangDuong, tuDuong, type Man } from './dieu-huong';

describe('đường dẫn màn', () => {
  const id = '0b6f2c1e-1d2a-4c3b-9e8f-112233445566';
  const cac: Man[] = [
    { loai: 'trang-chu' },
    { loai: 'danh-sach' },
    { loai: 'form', id: null },
    { loai: 'form', id },
    { loai: 'doi-tuong' },
    { loai: 'bien-dong' },
    { loai: 'kiem-tra' },
    { loai: 'bao-cao' },
    { loai: 'them' },
    { loai: 'dong-bo' },
    { loai: 'vi-tri' },
    { loai: 'gioi-thieu' },
  ];
  it('đi và về khớp nhau', () => {
    for (const m of cac) expect(tuDuong(sangDuong(m))).toEqual(m);
  });
  it('đường lạ về Trang chủ', () => {
    expect(tuDuong('#/khong-co')).toEqual({ loai: 'trang-chu' });
    expect(tuDuong('')).toEqual({ loai: 'trang-chu' });
    expect(tuDuong('#csrf=abc')).toEqual({ loai: 'trang-chu' });
  });
  it('mã hộ sai định dạng không mở biểu mẫu', () => {
    expect(tuDuong('#/ho/<script>')).toEqual({ loai: 'trang-chu' });
    expect(tuDuong('#/ho/')).toEqual({ loai: 'danh-sach' });
  });
});
