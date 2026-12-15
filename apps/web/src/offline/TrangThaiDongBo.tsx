import { useCallback, useEffect, useState } from 'react';
import { dongBoNgay, hangDoi, theoDoiHangDoi } from './dong-bo';
import type { Op } from './hang-doi';
import { xacNhan } from '../giao-dien/hop-thoai';

const nhanLoi: Record<string, string> = {
  trung_ma_ho: 'Mã hộ đã tồn tại',
  khong_co: 'Bản ghi không còn hoặc ngoài phạm vi',
  ky_khong_mo: 'Kỳ nhập liệu đã khoá',
  khong_du_quyen: 'Không đủ quyền',
  du_lieu_sai: 'Dữ liệu chưa hợp lệ',
  ngoai_ranh_gioi: 'Nhập ở ngoài ranh giới xã',
};

export interface DongBo {
  ds: Op[];
  mang: boolean;
  dang: boolean;
  dongBo: () => Promise<void>;
  lam: () => void;
}

// Bộ máy đồng bộ: chỉ gọi MỘT lần (ở App), rồi chuyển trạng thái xuống thanh trên, thanh báo, màn Đồng bộ.
// `bat`: chỉ chạy khi đã biết người dùng (hàng đợi gắn theo người, hangDoi.datNguoi phải gọi trước).
export function useDongBo(bat: boolean): DongBo {
  const [ds, setDs] = useState<Op[]>([]);
  const [mang, setMang] = useState(() => navigator.onLine);
  const [dang, setDang] = useState(false);

  const lam = useCallback(() => {
    hangDoi
      .danhSach()
      .then(setDs)
      .catch(() => setDs([]));
  }, []);

  const dongBo = useCallback(async () => {
    setDang(true);
    try {
      await dongBoNgay();
    } finally {
      setDang(false);
      lam();
    }
  }, [lam]);

  useEffect(() => {
    if (!bat) return;
    lam();
    const huy = theoDoiHangDoi(lam);
    const co = () => {
      setMang(true);
      void dongBo();
    };
    const mat = () => setMang(false);
    window.addEventListener('online', co);
    window.addEventListener('offline', mat);
    void dongBo(); // thử đồng bộ phần còn lại của phiên trước
    // Còn thao tác chờ thì thử lại định kỳ (máy chủ bận/mạng chập chờn).
    const t = window.setInterval(() => {
      if (!document.hidden && navigator.onLine) void dongBo();
    }, 30_000);
    return () => {
      huy();
      window.removeEventListener('online', co);
      window.removeEventListener('offline', mat);
      window.clearInterval(t);
    };
  }, [bat, lam, dongBo]);

  return { ds, mang, dang, dongBo, lam };
}

// Thanh báo đồng bộ. `luonHien`: dùng ở màn Đồng bộ, hiện cả khi không có gì chờ.
export function TrangThaiDongBo({
  ds,
  mang,
  dang,
  dongBo,
  lam,
  luonHien,
}: DongBo & { luonHien?: boolean }) {
  const cho = ds.filter((o) => o.trangThai === 'cho');
  const xungDot = ds.filter((o) => o.trangThai === 'xung_dot');
  const loi = ds.filter((o) => o.trangThai === 'loi');
  if (mang && ds.length === 0)
    return luonHien ? (
      <p className="tin" role="status">
        Mọi thay đổi đã được đồng bộ lên máy chủ.
      </p>
    ) : null;

  return (
    <aside className={luonHien ? 'dong-bo day-du' : 'dong-bo'} role="status" aria-live="polite">
      {!mang && (
        <p className="mat-mang">
          Đang ngoại tuyến - thay đổi sẽ được lưu trên máy và đồng bộ khi có mạng.
        </p>
      )}
      {cho.length > 0 && (
        <p>
          {cho.length} thay đổi đang chờ đồng bộ.{' '}
          <button type="button" disabled={dang || !mang} onClick={() => void dongBo()}>
            Đồng bộ ngay
          </button>
        </p>
      )}
      {/* Bỏ được cả thao tác đang chờ: một thao tác kẹt không được chặn các thao tác sau nó mãi. */}
      {cho
        .filter((o) => o.soLanThu >= 3)
        .map((o) => (
          <div key={o.id} className="xung-dot">
            <strong>Chưa gửi được:</strong> {o.nhan} (đã thử {o.soLanThu} lần).
            <span className="thao-tac">
              <button
                type="button"
                onClick={() => {
                  void xacNhan(`Bỏ "${o.nhan}"? Nội dung chưa gửi sẽ mất.`, {
                    dongY: 'Bỏ thao tác',
                    nguyHiem: true,
                  }).then((bo) => (bo ? hangDoi.bo(o.id).then(lam) : undefined));
                }}
              >
                Bỏ thao tác
              </button>
            </span>
          </div>
        ))}
      {xungDot.map((o) => (
        <div key={o.id} className="xung-dot">
          <strong>Xung đột:</strong> {o.nhan} - bản ghi đã được người khác sửa trước.
          <span className="thao-tac">
            <button
              type="button"
              onClick={() => void hangDoi.giaiQuyet(o.id, 'giu_may_chu').then(lam)}
            >
              Giữ bản máy chủ
            </button>
            <button
              type="button"
              onClick={() => void hangDoi.giaiQuyet(o.id, 'ghi_de').then(() => dongBo())}
            >
              Ghi đè bằng bản của tôi
            </button>
          </span>
        </div>
      ))}
      {loi.map((o) => (
        <div key={o.id} className="xung-dot">
          <strong>Không đồng bộ được:</strong> {o.nhan} ({nhanLoi[o.lyDo ?? ''] ?? o.lyDo}).
          <span className="thao-tac">
            <button type="button" onClick={() => void hangDoi.bo(o.id).then(lam)}>
              Bỏ thao tác
            </button>
          </span>
        </div>
      ))}
    </aside>
  );
}
