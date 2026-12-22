import { useEffect, useId } from 'react';

// Biểu mẫu đang có chữ chưa lưu (chưa gửi, chưa xếp hàng đợi). Hộp thoại bắt buộc cập nhật (ADR-0010) chờ tới khi không còn
// biểu mẫu nào như vậy: tải lại trang làm mất chữ chưa lưu.
const dangBan = new Set<string>();

export const coBieuMauBan = (): boolean => dangBan.size > 0;

export function useBieuMauBan(ban: boolean): void {
  const khoa = useId();
  useEffect(() => {
    if (!ban) return;
    dangBan.add(khoa);
    return () => {
      dangBan.delete(khoa);
    };
  }, [khoa, ban]);
}
