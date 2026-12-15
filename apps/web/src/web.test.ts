import { describe, expect, it } from 'vitest';
import { phimTatSangHanhDong } from '@qlld/shared';
import { docCsrfTuFragment } from './api';
import { nhanNguoiDung } from './nhan-nguoi-dung';
import { diaBanCon, LOC_MAC_DINH, taoTruyVan, tongSoTrang } from './ho/loc';

describe('docCsrfTuFragment', () => {
  it('đọc token, giải mã, bỏ qua fragment không có csrf', () => {
    expect(docCsrfTuFragment('#csrf=abc-_123')).toBe('abc-_123');
    expect(docCsrfTuFragment('#a=1&csrf=x%2By')).toBe('x+y');
    expect(docCsrfTuFragment('#khac=1')).toBe('');
    expect(docCsrfTuFragment('')).toBe('');
    expect(docCsrfTuFragment('#csrf=%E0%A4%A')).toBe('');
  });
});

describe('taoTruyVan', () => {
  it('bỏ trường rỗng, giữ phân trang, mã hoá ký tự đặc biệt', () => {
    expect(taoTruyVan(LOC_MAC_DINH)).toBe('trang=1&kich_thuoc=35');
    const q = taoTruyVan({ ...LOC_MAC_DINH, q: ' 100% ', trung_ma: true, so_so: '3', trang: 2 });
    expect(q).toContain('q=100%25');
    expect(q).toContain('trung_ma=1');
    expect(q).toContain('so_so=3');
    expect(q).toContain('trang=2');
  });
});

describe('phân trang + địa bàn', () => {
  it('tongSoTrang tối thiểu 1', () => {
    expect(tongSoTrang(0, 35)).toBe(1);
    expect(tongSoTrang(36, 35)).toBe(2);
  });
  it('diaBanCon chỉ lấy cấp con trực tiếp', () => {
    const ds = ['A/B', 'A/B/C', 'A/B/C/D', 'A/B/E'].map((d) => ({
      duong_dan: d,
      cap: 'x',
      ten: d,
    }));
    expect(diaBanCon(ds, 'A/B').map((d) => d.duong_dan)).toEqual(['A/B/C', 'A/B/E']);
  });
});

describe('phím tắt F7-F10', () => {
  it('ánh xạ đúng và bỏ qua phím khác', () => {
    expect(phimTatSangHanhDong('F7')).toBe('quay_lai');
    expect(phimTatSangHanhDong('F8')).toBe('luu');
    expect(phimTatSangHanhDong('F9')).toBe('them_thanh_vien');
    expect(phimTatSangHanhDong('F10')).toBe('them_ho_moi');
    expect(phimTatSangHanhDong('F5')).toBeNull();
    expect(phimTatSangHanhDong('toString')).toBeNull();
  });
});

describe('nhãn người dùng ở thanh trên', () => {
  const muc = [
    { duong_dan: 'an-giang', cap: 'tinh', ten: 'Tỉnh An Giang' },
    { duong_dan: 'an-giang/nui-cam', cap: 'xa', ten: 'Xã Núi Cấm' },
  ];
  it('phạm vi tỉnh hay xã đều hiện là xã, không nhắc tên tỉnh', () => {
    for (const diaBan of ['an-giang', 'an-giang/nui-cam'])
      for (const ds of [muc, []])
        expect(nhanNguoiDung({ id: '5', vaiTro: 'quan_ly', diaBan }, ds)).toBe(
          'Quản lý · Xã Núi Cấm',
        );
  });
  it('ấp: hiện tên ấp; chưa nạp danh mục thì không hiện đường dẫn thô', () => {
    const ap = { duong_dan: 'an-giang/nui-cam/ap-1', cap: 'thon', ten: 'Ấp Một' };
    expect(nhanNguoiDung({ id: '5', vaiTro: 'nhap', diaBan: ap.duong_dan }, muc.concat(ap))).toBe(
      'Nhập liệu · Ấp Một',
    );
    expect(nhanNguoiDung({ id: '5', vaiTro: 'nhap', diaBan: ap.duong_dan }, [])).not.toContain('/');
  });
});
