import { useEffect, useRef, useSyncExternalStore } from 'react';
import { coCapNhatBatBuoc } from './cap-nhat';

// Hộp xác nhận/thông báo tự dựng: WebView Android hiện window.confirm với nút "CANCEL/OK" tiếng Anh.
export interface TuyChonHopThoai {
  tieuDe?: string;
  dongY?: string;
  // null: chỉ có một nút (hộp thông báo).
  huy?: string | null;
  // Thao tác xoá/mất dữ liệu: nút đồng ý màu đỏ.
  nguyHiem?: boolean;
}

interface YeuCau extends TuyChonHopThoai {
  noiDung: string;
  tra: (dongY: boolean) => void;
}

const hang: YeuCau[] = [];
const nguoiNghe = new Set<() => void>();
const phat = () => nguoiNghe.forEach((cb) => cb());
const docDau = (): YeuCau | undefined => hang[0];

export function xacNhan(noiDung: string, tuyChon: TuyChonHopThoai = {}): Promise<boolean> {
  // Đang bắt buộc cập nhật: không mở hộp nào đè lên (coi như Huỷ).
  if (coCapNhatBatBuoc()) return Promise.resolve(false);
  return new Promise((tra) => {
    hang.push({ ...tuyChon, noiDung, tra });
    phat();
  });
}

export async function thongBao(noiDung: string, tieuDe?: string): Promise<void> {
  await xacNhan(noiDung, { tieuDe, dongY: 'Đã hiểu', huy: null });
}

function dong(dongY: boolean): void {
  const yc = hang.shift();
  if (!yc) return;
  phat();
  yc.tra(dongY);
}

// Nút Quay lại của Android đóng hộp đang mở (như bấm Huỷ) thay vì lùi màn.
export function dongHopThoaiDangMo(): boolean {
  if (!hang.length) return false;
  dong(false);
  return true;
}

export const coHopThoaiDangMo = (): boolean => hang.length > 0;

export function HopThoai() {
  const yc = useSyncExternalStore((cb) => {
    nguoiNghe.add(cb);
    return () => nguoiNghe.delete(cb);
  }, docDau);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (yc && !d.open) d.showModal();
    if (!yc && d.open) d.close();
  }, [yc]);

  return (
    <dialog
      ref={ref}
      className="hop-thoai"
      aria-labelledby={yc?.tieuDe ? 'hop-thoai-tieu-de' : undefined}
      aria-describedby="hop-thoai-noi-dung"
      onCancel={(e) => {
        e.preventDefault(); // tự đóng qua hàng đợi để lời hứa luôn được trả
        dong(false);
      }}
    >
      {yc && (
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            dong(true);
          }}
        >
          {yc.tieuDe && <h2 id="hop-thoai-tieu-de">{yc.tieuDe}</h2>}
          <p id="hop-thoai-noi-dung">{yc.noiDung}</p>
          <div className="nut-hop-thoai">
            {yc.huy !== null && (
              <button
                type="button"
                className="phu"
                autoFocus={yc.nguyHiem} // thao tác nguy hiểm: mặc định là Huỷ
                onClick={() => dong(false)}
              >
                {yc.huy ?? 'Huỷ'}
              </button>
            )}
            <button
              type="submit"
              className={yc.nguyHiem ? 'nguy-hiem' : undefined}
              autoFocus={!yc.nguyHiem}
            >
              {yc.dongY ?? 'Đồng ý'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
