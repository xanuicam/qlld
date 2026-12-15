import { useState, useSyncExternalStore } from 'react';
import { docTrangThaiViTri, layViTri, theoDoiViTri, type LyDoViTri } from './vi-tri';

const BAT_LAI =
  'Bật Vị trí (GPS) trên máy và chọn "Cho phép" vị trí cho trang/ứng dụng này (trình duyệt: biểu tượng cạnh thanh địa chỉ; điện thoại: Cài đặt › Ứng dụng › Quyền › Vị trí).';
export const HUONG_DAN: Record<LyDoViTri, string> = {
  tu_choi: `Máy đang chặn quyền vị trí. ${BAT_LAI}`,
  khong_ho_tro:
    'Trình duyệt này không hỗ trợ định vị. Hãy dùng Chrome, Edge hoặc ứng dụng Android.',
  khong_do_duoc: `Máy chưa xác định được vị trí. ${BAT_LAI} Nếu đang ở trong nhà, hãy ra gần cửa sổ hoặc bật Wi-Fi.`,
  thieu: BAT_LAI,
  sai_dinh_dang: 'Máy gửi vị trí không hợp lệ. Hãy tải lại trang.',
  sai_thoi_diem: 'Giờ của máy bị lệch. Hãy bật "Ngày giờ tự động" trong cài đặt của máy.',
  sai_so_lon:
    'Vị trí đo được quá kém chính xác (sai số trên 1 km). Hãy bật Wi-Fi và GPS, hoặc ra chỗ thoáng. Trên điện thoại, kiểm tra quyền Vị trí của ứng dụng đã bật "Vị trí chính xác".',
};

// Thanh báo về vị trí (ADR-0005). `thuLai` chạy sau khi đo lại để các màn hình tải lại dữ liệu.
export function ThongBaoViTri({ thuLai }: { thuLai: () => void }) {
  const t = useSyncExternalStore(theoDoiViTri, docTrangThaiViTri);
  const [dang, setDang] = useState(false);
  if (t.ma === 'binh_thuong') return null;
  if (t.ma === 'dang_do')
    return (
      <aside className="vi-tri" role="status">
        <p>
          Đang xác định vị trí… Nếu máy hỏi, hãy chọn <strong>Cho phép</strong>. Hệ thống chỉ dùng
          được trong xã Núi Cấm; vị trí chỉ để kiểm tra, máy chủ không lưu lại.
        </p>
      </aside>
    );
  return (
    <aside className="vi-tri" role="alert">
      <p>
        {t.ma === 'ngoai_ranh_gioi' ? (
          <>
            <strong>Máy đang ở xa xã Núi Cấm.</strong> Hệ thống chỉ cho xem và nhập dữ liệu khi ở
            trong xã hoặc cách ranh xã không quá 5 km.
          </>
        ) : (
          <>
            <strong>Chưa xác nhận được vị trí trong xã.</strong> {HUONG_DAN[t.lyDo ?? 'thieu']}
          </>
        )}
      </p>
      <button
        type="button"
        disabled={dang}
        onClick={() => {
          setDang(true);
          void layViTri(true)
            .then(thuLai)
            .finally(() => setDang(false));
        }}
      >
        {dang ? 'Đang đo lại…' : 'Thử lại'}
      </button>
    </aside>
  );
}
