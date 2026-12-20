# ADR-0006 - Huỷ phiên khi `id.` đổi hoặc thu hồi quyền

Trạng thái: Chấp nhận (15/12/2026, chủ dự án uỷ quyền chọn phương án). Phía gửi ở `ubnd` chạy production từ 16/12/2026 (XD-0071).

## Bối cảnh

qlld lấy vai trò và địa bàn từ id_token lúc đăng nhập rồi giữ phiên riêng 8 giờ. Client `qlld` không có refresh token, nên cán bộ bị gỡ
quyền hoặc khoá tài khoản vẫn xem, xuất được dữ liệu cá nhân tới khi phiên hết hạn.

## Quyết định

Nhận thông báo theo chuẩn **OpenID Connect Back-Channel Logout 1.0** tại `POST /api/oidc/dang-xuat-kenh-sau`.

1. Xác thực duy nhất là chữ ký ES256 của `id.` trên `logout_token` (JWKS hiện có): kiểm `iss`, `aud`, `exp`, `iat` không quá 120 giây (lệch
   đồng hồ 10 giây), `typ` = `logout+jwt`, `events`, `sub`, `jti`; có `nonce` thì từ chối. Không bí mật dùng chung, không cookie, không CORS.
2. Token đúng thì xoá mọi phiên có `nguoi_dung = sub` và trả `200`, kể cả khi không có phiên nào.
3. `400`: token sai hoặc `jti` đã dùng, gửi lại vô ích. `429`/`5xx`: lỗi tạm thời (gồm không tải được JWKS và `kid` chưa có trong JWKS vì `id.` vừa xoay khoá), bên gửi thử lại. Token chỉ sống
   120 giây nên **mỗi lần thử phải ký token mới** (`jti`, `iat` mới).
4. Dấu thu hồi (băm `jti`, `iat`) ghi vào bảng sẵn có `qlld.yeu_cau_da_xu_ly` dưới tên `thu-hoi:<sub>`: không cần migration, dọn chung 30 ngày.
5. Chặn lượt đăng nhập đang dở: sau khi ghi phiên, nếu có lần thu hồi với `iat` từ (`iat` của id_token - 5 giây) trở đi thì bỏ phiên vừa tạo. Biên 5 giây vì `id.` đọc
   quyền trước rồi mới ký; đổi lại, đăng nhập lại trong 5 giây sau khi bị thu hồi sẽ bị từ chối. Dấu được
   commit **trước** câu xoá phiên, phiên được ghi **trước** lúc kiểm dấu, nên thứ tự chạy xen kẽ phía qlld không để sót. Còn sót
   nếu `id.` mất hơn 5 giây từ lúc đọc quyền tới lúc ký, hoặc các tiến trình của `id.` lệch đồng hồ hơn mức đó.

## Phương án đã loại

- Hỏi lại `id.` định kỳ: client công khai không có token để hỏi, vẫn trễ theo chu kỳ.
- Rút phiên còn 15-30 phút: chuyển hướng liên tục, hỏng biểu mẫu đang nhập và hàng đợi ngoại tuyến.

## Hệ quả

- Lượt báo gửi lại muộn mang `iat` mới nên có thể huỷ cả phiên đăng nhập lại hợp lệ. Chấp nhận: người dùng chỉ phải đăng nhập lại.
  Không thêm claim riêng `thu_hoi_luc` (20/12/2026): giữ đúng chuẩn, và huỷ thừa an toàn hơn bỏ sót.
- Lỡ mất thông báo (bên gửi bỏ cuộc) thì phiên vẫn tự hết sau 8 giờ. Huỷ tay: `delete from qlld.phien where nguoi_dung = '<sub>';`.
- Dữ liệu đã tải về máy (tệp Excel) không thu hồi được.
