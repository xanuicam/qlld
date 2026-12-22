import { cauNoiAndroid } from './android';

// Bắt buộc cập nhật (ADR-0010). Bản kê /phien-ban.json sinh lúc build (vite.config.ts), không cache:
//   giao_dien: mã bản dựng của giao diện đang chạy trên máy chủ = đường dẫn tệp JS vào (/assets/index-<băm>.js). Băm theo
//              nội dung nên commit chỉ sửa API/tài liệu không bắt ai tải lại;
//   android:   bản APK mới nhất ĐÃ phát hành (apps/android/ban-phat-hanh.json, do tools/android/phat-hanh-apk.sh ghi).
// Trang đang mở có mã bản dựng khác ⇒ phải tải lại; vỏ APK cũ hơn bản đã phát hành ⇒ phải cài bản mới.

// Tệp JS vào (+ tệp CSS) của trang đang chạy, ghép như vite.config.ts. Chạy dev (/src/main.tsx) hoặc không thấy thẻ script:
// 'dev', không bao giờ bắt tải lại.
export function maTuScript(src: string | null | undefined, css: string[] = []): string {
  if (!src || !/^\/assets\/[\w.-]+\.js$/.test(src)) return 'dev';
  return [src, ...css.filter((h) => /^\/assets\/[\w.-]+\.css$/.test(h))].join(' ');
}
export const MA_BAN_DUNG =
  typeof document === 'undefined'
    ? 'dev'
    : maTuScript(
        document.querySelector('script[type="module"][src]')?.getAttribute('src'),
        Array.from(
          document.querySelectorAll('link[rel="stylesheet"][href]'),
          (l) => l.getAttribute('href') ?? '',
        ),
      );

// Theo thẻ của bản trong bản kê, không dùng releases/latest: Release sau không kèm APK thì latest trả 404.
export const lienKetApk = (ten: string): string =>
  `https://github.com/xanuicam/qlld/releases/download/v${encodeURIComponent(ten)}/qlld.apk`;

export interface BanKe {
  giao_dien: string;
  android?: { ma: number; ten: string };
}

export type CanCapNhat = { loai: 'android'; ten: string } | { loai: 'giao_dien' } | null;

// "26.12.1601 (mã 26121601)" ⇒ 26121601. APK chưa có phienBan() (bản đầu) coi là 0: luôn cũ.
export function maApk(phienBan: string | null | undefined): number {
  const m = /mã\s+(\d+)/.exec(phienBan ?? '');
  return m ? Number(m[1]) : 0;
}

export function laBanKe(x: unknown): x is BanKe {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  if (typeof o['giao_dien'] !== 'string' || !o['giao_dien']) return false;
  const a = o['android'];
  if (a === undefined) return true;
  if (typeof a !== 'object' || a === null) return false;
  const ad = a as Record<string, unknown>;
  return Number.isInteger(ad['ma']) && typeof ad['ten'] === 'string';
}

// maAndroid: null khi chạy trong trình duyệt thường (không có vỏ APK).
export function xetCapNhat(banKe: BanKe, maHienTai: string, maAndroid: number | null): CanCapNhat {
  if (maAndroid !== null && banKe.android && maAndroid < banKe.android.ma) {
    return { loai: 'android', ten: banKe.android.ten };
  }
  if (maHienTai !== 'dev' && banKe.giao_dien !== maHienTai) return { loai: 'giao_dien' };
  return null;
}

export async function docBanKe(): Promise<BanKe | null> {
  try {
    const r = await fetch('/phien-ban.json', { cache: 'no-store', credentials: 'omit' });
    if (!r.ok) return null;
    const j: unknown = await r.json(); // bản cũ chưa có tệp: máy chủ trả trang SPA, parse lỗi ⇒ null
    return laBanKe(j) ? j : null;
  } catch {
    return null; // mất mạng: không chặn làm việc ngoại tuyến
  }
}

export function maAndroidHienTai(): number | null {
  const a = cauNoiAndroid();
  if (!a) return null;
  try {
    return maApk(a.phienBan?.());
  } catch {
    return 0;
  }
}

// Tải lại để lấy bản mới: hỏi service worker bản mới trước (vỏ ứng dụng lưu sẵn), rồi điều hướng lại (mạng trước).
export async function taiLaiBanMoi(): Promise<void> {
  try {
    const dk = await navigator.serviceWorker?.getRegistration();
    await dk?.update();
  } catch {
    /* vẫn tải lại */
  }
  location.reload();
}

let dangBatBuoc = false;
export const coCapNhatBatBuoc = (): boolean => dangBatBuoc;
export const datCapNhatBatBuoc = (v: boolean): void => {
  dangBatBuoc = v;
};
