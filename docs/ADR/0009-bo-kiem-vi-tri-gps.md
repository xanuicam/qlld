# ADR-0009 - Bỏ kiểm vị trí GPS (thay ADR-0005)

Trạng thái: Chấp nhận (21/12/2026). Chủ dự án giao Phase 11, uỷ quyền chọn giữa (a) bỏ hẳn và (b) chỉ đòi GPS khi vai trò nhập liệu
thêm/sửa/xoá dữ liệu ấp mình; tiêu chí: đơn giản, ít lỗi, ít xung đột nhất. Thay thế ADR-0005 (kể cả sửa đổi 1).

## Bối cảnh

ADR-0005 bắt mọi `/api/*` có dữ liệu gửi toạ độ GPS nằm trong xã Núi Cấm hoặc vùng đệm 5 km. Sau một tuần chạy thật:

- Lãnh đạo và cán bộ xã xem, giám sát toàn xã cũng bị hỏi GPS: máy tính bàn chỉ có dây mạng (không Wi-Fi) sai số > 1.000 m nên bị
  chặn hẳn; điện thoại tắt định vị thì không xem được gì.
- Lớp kiểm này yếu theo thiết kế: toạ độ và giờ đo do thiết bị tự khai nên giả lập được (ADR-0005 mục 6); vùng đệm 5 km khiến nó chỉ
  còn là "ở Núi Cấm hoặc lân cận".
- Mã đi kèm nhiều và dễ lỗi: header vị trí ở mọi lời gọi, vị trí lúc tạo của hàng đợi ngoại tuyến (hạn 24 giờ, đồng hồ máy lệch,
  tạm dừng hàng đợi), cầu nối tải Excel của Android phải mang header, secret `RANH_GIOI` (thiếu thì cả API 503), trang hướng dẫn bật
  định vị, quyền vị trí trong APK.

## Quyết định

Chọn **(a) bỏ hẳn kiểm vị trí**, cho mọi vai trò và mọi thao tác.

Vì sao không chọn (b): cán bộ nhập liệu thường nhập ở trụ sở ấp/xã bằng máy bàn, đúng nhóm máy GPS sai số lớn nên vẫn bị chặn khi
ghi; (b) giữ gần như toàn bộ phần mã dễ lỗi (hàng đợi mang vị trí, header, secret ranh giới) chỉ để đổi lấy một lớp kiểm vốn giả
lập được.

Thi công:

- Worker bỏ middleware kiểm vị trí và secret `RANH_GIOI`; header `x-vi-tri-token` của giao diện/APK cũ (nếu còn gửi) bị bỏ qua.
- Giao diện bỏ đo vị trí, thông báo bật GPS, màn **Thêm › Vị trí và quyền**, biểu tượng vị trí ở thanh trên; hàng đợi ngoại tuyến
  không còn giữ vị trí; `Permissions-Policy: geolocation=()`.
- Vỏ Android bỏ quyền `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION`, từ chối mọi yêu cầu định vị của WebView; cầu nối tải Excel
  không cần `vi_tri`. Để APK v26.12.1601 đã cài vẫn tải được Excel (bản đó bắt buộc trường `vi_tri`), giao diện gửi `vi_tri: '0'`;
  bỏ trường này khi không còn ai dùng APK cũ.
- Xoá công cụ `ranh-gioi.mjs`, chế độ `nap-secret.sh ranh-gioi`, kịch bản `trinh-duyet-vi-tri.mjs`.

## Rủi ro và bù đắp

Rủi ro chính quay lại như trước ADR-0005: tài khoản hợp lệ (mất máy, lộ mật khẩu) dùng được từ nơi khác trong Việt Nam. Các lớp còn
lại, đều do máy chủ quyết:

1. **Đăng nhập chỉ qua `id.xanuicam.vn`** (OIDC, PKCE, ES256): IdP chặn truy cập ngoài Việt Nam và VPN, khoá thiết bị/tài khoản.
   Lớp này chỉ áp LÚC ĐĂNG NHẬP: phiên qlld đã cấp dùng được từ bất kỳ đâu tới khi hết hạn (8 giờ) hoặc bị thu hồi.
2. **Phân quyền theo vai trò + địa bàn** (claim `qlld_dia_ban`): cán bộ ấp chỉ thấy, chỉ sửa hộ ấp mình; lộ một tài khoản ấp không
   lộ cả xã.
3. **Huỷ phiên khi thu hồi quyền** (ADR-0006): IdP báo, qlld xoá mọi phiên trong 2-3 giây; phiên tự hết hạn sau 8 giờ.
4. **Nhật ký bất biến** mọi thao tác ghi, xem sổ ấp, xuất Excel; đầu mối rà nhật ký xuất hằng tháng (`docs/BVDLCN.md` mục 2a).
5. **Giới hạn tần suất** theo người dùng (300/phút, liệt kê 60/phút, xuất 20/phút) và theo IP trước xác thực: chặn vét dữ liệu hàng
   loạt dù có tài khoản.

Lợi ích bảo mật/riêng tư đi kèm: không còn thu toạ độ cán bộ (bớt một loại dữ liệu cá nhân, bớt mục đích phải thông báo), APK không
xin quyền vị trí, bớt một secret và một đường lỗi 503 toàn API.

Mở lại khi: có sự cố dùng tài khoản từ xa, hoặc UBND yêu cầu lại. Khi đó ưu tiên lớp ở IdP (xác thực hai bước, thiết bị tin cậy)
hơn GPS.

## Hệ quả

- `THREAT_MODEL.md` #13, #14, `docs/BVDLCN.md` (mục vị trí), `docs/RA-BAO-MAT.md`, `docs/TRIEN-KHAI.md` cập nhật theo.
- Sau khi bản này lên production: xoá secret `RANH_GIOI` khỏi Worker (`npx wrangler secret delete RANH_GIOI` trong `apps/api`).
- APK mới (không quyền vị trí) phát hành bằng `tools/android/phat-hanh-apk.sh`; APK cũ vẫn chạy với giao diện mới.
