import { useSyncExternalStore } from 'react';
import { cauNoiAndroid } from './android';

// Chế độ điện thoại: màn hẹp (<= 40rem) hoặc đang chạy trong vỏ Android. Máy tính giữ bố cục cũ.
const HEP = '(max-width: 40rem)';
const mq = typeof matchMedia === 'function' ? matchMedia(HEP) : null;

export const laDienThoai = (): boolean => cauNoiAndroid() !== undefined || (mq?.matches ?? false);

function theoDoi(cb: () => void): () => void {
  mq?.addEventListener('change', cb);
  return () => mq?.removeEventListener('change', cb);
}

export function useDienThoai(): boolean {
  return useSyncExternalStore(theoDoi, laDienThoai, () => false);
}

const O_NHAP =
  'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), select, textarea';

// Gắn lớp `dt` (chế độ điện thoại), `ban-phim-mo` (bàn phím ảo đang mở) lên <html>,
// và cuộn ô đang nhập ra giữa màn khi bàn phím bật lên để không bị che.
export function apDungCheDo(): void {
  const html = document.documentElement;
  const datLop = () => html.classList.toggle('dt', laDienThoai());
  datLop();
  theoDoi(datLop);
  if (cauNoiAndroid()) html.classList.add('vo-android');

  let caoNhat = window.innerHeight;
  let rong = window.innerWidth;
  const doBanPhim = () => {
    const cao = window.visualViewport?.height ?? window.innerHeight;
    // Đổi hướng màn hình thì lấy lại mốc.
    if (cao > caoNhat || Math.abs(window.innerWidth - rong) > 50) caoNhat = cao;
    rong = window.innerWidth;
    const mo =
      laDienThoai() && cao < caoNhat * 0.75 && document.activeElement?.matches(O_NHAP) === true;
    html.classList.toggle('ban-phim-mo', mo);
  };
  window.visualViewport?.addEventListener('resize', doBanPhim);
  window.addEventListener('resize', doBanPhim);
  document.addEventListener('focusout', () => setTimeout(doBanPhim, 50));

  document.addEventListener('focusin', (e) => {
    const o = e.target;
    if (!laDienThoai() || !(o instanceof HTMLElement) || !o.matches(O_NHAP)) return;
    // Chờ bàn phím mở xong (WebView thu nhỏ khung nhìn) rồi mới cuộn.
    const y0 = window.scrollY;
    setTimeout(() => {
      doBanPhim();
      // Người dùng (hoặc trình duyệt) đã tự cuộn trong lúc chờ: không giành lại vị trí.
      if (document.activeElement !== o || Math.abs(window.scrollY - y0) > 2) return;
      // Chỉ cuộn khi ô bị thanh trên, thanh Lưu/điều hướng dưới hoặc bàn phím che; ô đang thấy rõ thì để nguyên.
      const cao = window.visualViewport?.height ?? window.innerHeight;
      const k = o.getBoundingClientRect();
      if (k.top < 72 || k.bottom > cao - 88)
        o.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 350);
  });
}
