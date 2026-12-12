import { describe, expect, it } from 'vitest';
import { trongTuoiLaoDong, tuoiNghiHuuToiDaThang, tuoiThang } from './tuoi-lao-dong';

describe('tuổi nghỉ hưu theo lộ trình', () => {
  it('nam: 60t3th (2021) tăng 3 tháng/năm, trần 62; nữ: 55t4th tăng 4 tháng/năm, trần 60', () => {
    expect(tuoiNghiHuuToiDaThang('nam', 2021)).toBe(60 * 12 + 3);
    expect(tuoiNghiHuuToiDaThang('nam', 2026)).toBe(61 * 12 + 6);
    expect(tuoiNghiHuuToiDaThang('nam', 2040)).toBe(62 * 12);
    expect(tuoiNghiHuuToiDaThang('nu', 2021)).toBe(55 * 12 + 4);
    expect(tuoiNghiHuuToiDaThang('nu', 2026)).toBe(57 * 12);
    expect(tuoiNghiHuuToiDaThang('nu', 2040)).toBe(60 * 12);
  });
});

describe('tuoiThang', () => {
  it('tính tại 31/12', () => {
    expect(tuoiThang('2011-12-31', 2026)).toBe(15 * 12);
    expect(tuoiThang('2011-01-15', 2026)).toBe(15 * 12 + 11);
    expect(tuoiThang('2012-01-01', 2026)).toBe(14 * 12 + 11);
    expect(tuoiThang('khong-phai-ngay', 2026)).toBeNull();
    expect(tuoiThang('2011-13-01', 2026)).toBeNull();
  });
});

describe('trongTuoiLaoDong', () => {
  it('biên dưới 15 tuổi và biên trên theo giới', () => {
    expect(trongTuoiLaoDong('nam', '2011-12-31', 2026)).toBe(true);
    expect(trongTuoiLaoDong('nam', '2012-01-01', 2026)).toBe(false);
    // nữ 2026 tối đa dưới 57 tuổi: sinh 1969-12-31 = 56t12th... 57 tuổi tròn là 684 tháng
    expect(trongTuoiLaoDong('nu', '1969-12-31', 2026)).toBe(false); // 684 tháng
    expect(trongTuoiLaoDong('nu', '1970-01-15', 2026)).toBe(true); // 683 tháng
    expect(trongTuoiLaoDong('nam', '1965-07-01', 2026)).toBe(true); // 737 tháng < 738
    expect(trongTuoiLaoDong('nam', '1965-01-01', 2026)).toBe(false); // 743 tháng
  });
  it('thiếu giới tính hoặc ngày sinh thì không tính', () => {
    expect(trongTuoiLaoDong(null, '1990-01-01', 2026)).toBe(false);
    expect(trongTuoiLaoDong('nam', null, 2026)).toBe(false);
  });
});
