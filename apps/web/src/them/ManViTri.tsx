import { useState, useSyncExternalStore } from 'react';
import { HUONG_DAN } from '../ThongBaoViTri';
import { docTrangThaiViTri, layViTri, theoDoiViTri } from '../vi-tri';

const MO_TA = {
  binh_thuong: 'Máy đang ở trong xã Núi Cấm. Có thể xem và nhập dữ liệu.',
  dang_do: 'Đang xác định vị trí…',
  ngoai_ranh_gioi: 'Máy đang cách ranh xã Núi Cấm hơn 5 km: không xem, nhập được dữ liệu.',
  can_vi_tri: 'Chưa xác nhận được vị trí trong xã.',
} as const;

export function ManViTri({ thuLai }: { thuLai: () => void }) {
  const t = useSyncExternalStore(theoDoiViTri, docTrangThaiViTri);
  const [dang, setDang] = useState(false);
  return (
    <section aria-labelledby="tieu-de-vt" className="man-chu">
      <h2 id="tieu-de-vt">Vị trí và quyền</h2>
      <div className="the">
        <p className={t.ma === 'binh_thuong' ? 'tin' : undefined}>
          <strong>{MO_TA[t.ma]}</strong>
        </p>
        {t.ma === 'can_vi_tri' && <p>{HUONG_DAN[t.lyDo ?? 'thieu']}</p>}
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
          {dang ? 'Đang đo lại…' : 'Đo lại vị trí'}
        </button>
      </div>
      <h3>Vì sao cần vị trí</h3>
      <p>
        Theo quy định của UBND xã, hệ thống chỉ cho xem và nhập dữ liệu khi máy ở trong ranh giới xã
        Núi Cấm. Mỗi lần gọi máy chủ, ứng dụng gửi kèm vị trí để kiểm tra; máy chủ không lưu vị trí.
      </p>
      <h3>Quyền ứng dụng dùng</h3>
      <ul>
        <li>
          <strong>Vị trí chính xác</strong>: bắt buộc. Bật trong Cài đặt › Ứng dụng › QL lao động ›
          Quyền › Vị trí, chọn “Chỉ khi dùng ứng dụng” và bật “Dùng vị trí chính xác”.
        </li>
        <li>
          <strong>Internet</strong>: để kết nối máy chủ của xã. Tệp Excel tải về nằm trong thư mục
          riêng của ứng dụng.
        </li>
      </ul>
      <p>Ứng dụng không dùng máy ảnh, danh bạ hay bộ nhớ chung của máy.</p>
    </section>
  );
}
