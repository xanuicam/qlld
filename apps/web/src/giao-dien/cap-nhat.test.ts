import { describe, expect, it } from 'vitest';
import { laBanKe, lienKetApk, maApk, maTuScript, xetCapNhat } from './cap-nhat';

const bk = { giao_dien: 'abc123', android: { ma: 26122101, ten: '26.12.2101' } };

describe('bắt buộc cập nhật (ADR-0010)', () => {
  it('đọc mã APK từ phienBan() của vỏ Android', () => {
    expect(maApk('26.12.1601 (mã 26121601)')).toBe(26121601);
    expect(maApk('bản cũ (cần cập nhật)')).toBe(0);
    expect(maApk(undefined)).toBe(0);
  });

  it('APK cũ hơn bản đã phát hành: phải cài bản mới (ưu tiên hơn tải lại giao diện)', () => {
    expect(xetCapNhat(bk, 'khac', 26121601)).toEqual({ loai: 'android', ten: '26.12.2101' });
  });

  it('APK bằng hoặc mới hơn: chỉ xét giao diện', () => {
    expect(xetCapNhat(bk, 'abc123', 26122101)).toBeNull();
    expect(xetCapNhat(bk, 'abc123', 26129999)).toBeNull();
    expect(xetCapNhat(bk, 'cu', 26122101)).toEqual({ loai: 'giao_dien' });
  });

  it('trình duyệt thường không bị hỏi cài APK; bản dev không bị bắt tải lại', () => {
    expect(xetCapNhat(bk, 'abc123', null)).toBeNull();
    expect(xetCapNhat(bk, 'dev', null)).toBeNull();
  });

  it('liên kết APK theo thẻ của bản đã phát hành', () => {
    expect(lienKetApk('26.12.2101')).toBe(
      'https://github.com/xanuicam/qlld/releases/download/v26.12.2101/qlld.apk',
    );
  });

  it('mã bản dựng là tệp JS vào; bản dev không có mã', () => {
    expect(maTuScript('/assets/index-B1x_9a.js')).toBe('/assets/index-B1x_9a.js');
    expect(maTuScript('/src/main.tsx')).toBe('dev');
    expect(maTuScript(null)).toBe('dev');
    expect(maTuScript('https://ngoai.example/assets/x.js')).toBe('dev');
    expect(maTuScript('/assets/index-a.js', ['/assets/index-b.css', 'https://x/y.css'])).toBe(
      '/assets/index-a.js /assets/index-b.css',
    );
  });

  it('bản kê sai định dạng bị bỏ qua', () => {
    expect(laBanKe(bk)).toBe(true);
    expect(laBanKe({ giao_dien: 'x' })).toBe(true);
    expect(laBanKe('<!doctype html>')).toBe(false);
    expect(laBanKe({ giao_dien: '' })).toBe(false);
    expect(laBanKe({ giao_dien: 'x', android: { ma: '1', ten: 'a' } })).toBe(false);
  });
});
