import { cauNoiAndroid } from './android';
import { coCapNhatBatBuoc } from './cap-nhat';
import { sauHienTai } from './dieu-huong';
import { dongHopThoaiDangMo, xacNhan } from './hop-thoai';

// MainActivity gọi window.qlldQuayLai() khi bấm nút Quay lại của Android; trả true là trang đã tự xử lý.
// Thứ tự: đóng hộp thoại đang mở › lùi một màn › ở Trang chủ thì hỏi trước khi thoát.
export function ganNutQuayLaiAndroid(): void {
  (window as { qlldQuayLai?: () => boolean }).qlldQuayLai = () => {
    // Bắt buộc cập nhật: Quay lại không đóng được hộp thoại, cũng không lùi màn phía sau.
    if (coCapNhatBatBuoc()) return true;
    if (dongHopThoaiDangMo()) return true;
    if (sauHienTai() > 0) {
      history.back();
      return true;
    }
    void xacNhan('Thoát ứng dụng Quản lý lao động?', { dongY: 'Thoát', huy: 'Ở lại' }).then(
      (thoat) => {
        if (thoat) cauNoiAndroid()?.thoat?.();
      },
    );
    return true;
  };
}
