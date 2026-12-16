import { cauNoiAndroid } from '../giao-dien/android';

declare const __PHIEN_BAN_GIAO_DIEN__: string | undefined;

const phienBanGiaoDien =
  typeof __PHIEN_BAN_GIAO_DIEN__ === 'string' ? __PHIEN_BAN_GIAO_DIEN__ : 'dev';

function phienBanApp(): string | null {
  const a = cauNoiAndroid();
  if (!a) return null;
  try {
    return a.phienBan?.() ?? 'bản cũ (cần cập nhật)';
  } catch {
    return null;
  }
}

export function ManGioiThieu() {
  const app = phienBanApp();
  return (
    <section aria-labelledby="tieu-de-gt" className="man-chu">
      <h2 id="tieu-de-gt">Giới thiệu</h2>
      <div className="the gioi-thieu-app">
        <img src="/logo.png" alt="" width="64" height="64" />
        <div>
          <strong>Hệ thống quản lý lao động xã Núi Cấm</strong>
          <dl>
            {app && (
              <>
                <dt>Ứng dụng Android</dt>
                <dd>{app}</dd>
              </>
            )}
            <dt>Giao diện</dt>
            <dd>{phienBanGiaoDien}</dd>
            <dt>Đơn vị vận hành</dt>
            <dd>Ủy ban nhân dân xã Núi Cấm</dd>
          </dl>
        </div>
      </div>
      <h3>Cách dùng dữ liệu</h3>
      <ul>
        <li>
          Dữ liệu hộ và người lao động lưu trên máy chủ dữ liệu do UBND xã thuê (Supabase, đặt ngoài
          Việt Nam, có mã hoá), chỉ dùng cho công tác thống kê lao động, việc làm của xã. Giữ 5 năm
          sau năm của kỳ thu thập rồi tự xoá.
        </li>
        <li>
          Mỗi tài khoản chỉ thấy địa bàn được giao; mọi thay đổi đều được ghi nhật ký (ai, lúc nào).
        </li>
        <li>
          Thay đổi nhập khi mất mạng được lưu tạm trên máy và tự gửi khi có mạng. Đăng xuất sẽ xoá
          dữ liệu tạm và tệp Excel đã tải khỏi máy.
        </li>
        <li>Vị trí chỉ dùng để kiểm tra máy ở trong xã; máy chủ không lưu lại.</li>
        <li>Ứng dụng không có quảng cáo, không gửi dữ liệu cho bên thứ ba.</li>
        <li>
          Yêu cầu xem, sửa, xoá thông tin cá nhân: Nguyễn Trang Tình Sử - Văn phòng HĐND và UBND xã
          Núi Cấm.
        </li>
      </ul>
    </section>
  );
}
