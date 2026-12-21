import { useEffect, useRef, useState } from 'react';
import {
  datCapNhatBatBuoc,
  docBanKe,
  lienKetApk,
  MA_BAN_DUNG,
  maAndroidHienTai,
  taiLaiBanMoi,
  xetCapNhat,
  type CanCapNhat,
} from './cap-nhat';

const CHU_KY_KIEM = 15 * 60 * 1000;
// Bản giao diện mới: chờ người dùng ngừng gõ 2 phút rồi mới chặn, để kịp bấm Lưu (tải lại làm mất chữ chưa lưu).
const CHO_NGUNG_GO = 2 * 60 * 1000;
const KIEM_LAI_SAU = 30 * 1000;

let goLanCuoi = 0;
if (typeof document !== 'undefined') {
  document.addEventListener('input', () => (goLanCuoi = Date.now()), true);
}

// Hộp thoại bắt buộc cập nhật (ADR-0010): không có nút đóng, phím Esc/Quay lại không tắt được.
// Kiểm lúc mở, lúc quay lại ứng dụng (tab/app hiện lại) và mỗi 15 phút.
export function HopThoaiCapNhat() {
  const [can, setCan] = useState<CanCapNhat>(null);
  const [dangTai, setDangTai] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let huy = false;
    let hoan: number | undefined;
    const kiem = async () => {
      const bk = await docBanKe();
      if (huy || !bk) return;
      const kq = xetCapNhat(bk, MA_BAN_DUNG, maAndroidHienTai());
      if (!kq) return;
      if (kq.loai === 'giao_dien' && Date.now() - goLanCuoi < CHO_NGUNG_GO) {
        window.clearTimeout(hoan);
        hoan = window.setTimeout(() => void kiem(), KIEM_LAI_SAU);
        return;
      }
      datCapNhatBatBuoc(true);
      setCan(kq);
    };
    void kiem();
    const khiHien = () => {
      if (document.visibilityState === 'visible') void kiem();
    };
    document.addEventListener('visibilitychange', khiHien);
    window.addEventListener('online', khiHien);
    const t = window.setInterval(() => void kiem(), CHU_KY_KIEM);
    return () => {
      huy = true;
      document.removeEventListener('visibilitychange', khiHien);
      window.removeEventListener('online', khiHien);
      window.clearInterval(t);
      window.clearTimeout(hoan);
    };
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (d && can && !d.open) d.showModal();
  }, [can]);

  return (
    <dialog
      ref={ref}
      className="hop-thoai cap-nhat"
      aria-labelledby="cap-nhat-tieu-de"
      aria-describedby="cap-nhat-noi-dung"
      onCancel={(e) => e.preventDefault()}
      // Chrome (CloseWatcher) chỉ cho chặn cancel một lần: Esc lần hai/cử chỉ Quay lại vẫn đóng được ⇒ mở lại ngay.
      onClose={() => {
        if (can) ref.current?.showModal();
      }}
    >
      {can?.loai === 'android' && (
        <>
          <h2 id="cap-nhat-tieu-de">Cần cập nhật ứng dụng</h2>
          <div id="cap-nhat-noi-dung">
            <p>Đã có phiên bản {can.ten}. Vui lòng cài bản mới để tiếp tục sử dụng.</p>
            <ol>
              <li>Bấm "Tải bản mới", chờ tải xong tệp qlld.apk.</li>
              <li>Mở tệp vừa tải, chọn Cài đặt (Cập nhật).</li>
              <li>Nếu máy báo không cài được: gỡ ứng dụng cũ rồi cài lại.</li>
            </ol>
          </div>
          <div className="nut-hop-thoai">
            {/* Tên miền ngoài allowNavigation: vỏ Capacitor mở bằng trình duyệt của máy để tải tệp. */}
            <a className="nut" href={lienKetApk(can.ten)} rel="noopener">
              Tải bản mới
            </a>
          </div>
        </>
      )}
      {can?.loai === 'giao_dien' && (
        <>
          <h2 id="cap-nhat-tieu-de">Đã có phiên bản mới</h2>
          <p id="cap-nhat-noi-dung">
            Hệ thống vừa được cập nhật. Bấm "Cập nhật ngay" để dùng phiên bản mới nhất. Thao tác đã
            lưu tạm trên máy (chưa gửi) vẫn được giữ.
          </p>
          <div className="nut-hop-thoai">
            <button
              type="button"
              disabled={dangTai}
              autoFocus
              onClick={() => {
                setDangTai(true);
                void taiLaiBanMoi();
              }}
            >
              {dangTai ? 'Đang cập nhật…' : 'Cập nhật ngay'}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
