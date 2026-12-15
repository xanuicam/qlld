import { useEffect } from 'react';
import { phimTatSangHanhDong, type HanhDongPhimTat } from '@qlld/shared';
import { coHopThoaiDangMo } from './giao-dien/hop-thoai';

/** Gắn phím F7-F10 (theo hệ thống mẫu). Chặn hành vi mặc định của trình duyệt chỉ với các phím này. */
export function usePhimTatFormHo(xuLy: (h: HanhDongPhimTat) => void): void {
  useEffect(() => {
    const khiBam = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const h = phimTatSangHanhDong(e.key);
      if (!h) return;
      // Đang mở hộp xác nhận: như window.confirm cũ, không cho phím tắt rời màn/lưu/xoá trắng biểu mẫu.
      if (coHopThoaiDangMo()) return;
      e.preventDefault();
      xuLy(h);
    };
    window.addEventListener('keydown', khiBam);
    return () => window.removeEventListener('keydown', khiBam);
  }, [xuLy]);
}
