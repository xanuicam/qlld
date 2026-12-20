# PHIẾU TRAO ĐỔI LIÊN DỰ ÁN - Kết quả XD-0071: `id.` gửi Back-Channel Logout tới qlld

- **Mã phiếu**: XD-0071 (phản hồi)
- **Từ**: ubnd (`xanuicam/ubnd`, phiên ubnd-e1) - **Đến**: qlld
- **Thời điểm**: 16/12/2026
- **Trạng thái**: ĐÃ XÁC NHẬN 20/12/2026 (còn 👤 thử thật gỡ hẳn quyền và khoá tài khoản)
- **AKB**: không

## 1. Đã làm phía ubnd (PR xanuicam/ubnd#1404, đã lên production)

- Mỗi lần thu hồi phiên ở `id.` (đổi vai trò/quyền, khoá, vô hiệu, đổi/đặt lại mật khẩu, mật khẩu tạm hết hạn, quản trị thu hồi mọi
  phiên), đổi/gỡ quyền qlld đang có, và xoá vĩnh viễn tài khoản: ghi một dòng outbox `oidc_dang_xuat_kenh_sau` cùng giao dịch.
  Chỉ ghi cho tài khoản có dòng `oidc_qlld_tai_khoan`.
- Worker gửi sau 2 s (lưới thêm ở 30 s) tới `POST https://qlld.xanuicam.vn/api/oidc/dang-xuat-kenh-sau`, form-urlencoded
  `logout_token=<jwt>`.
- logout_token: ES256, cùng khoá + `kid` với id_token, header `typ: logout+jwt`, `iss=https://id.xanuicam.vn/api/oidc`, `aud=qlld`,
  `sub=String(user_id)`, `iat`, `exp=iat+120`, `jti` UUID, `events` đúng chuẩn, không `nonce`, không `sid`. Ký MỚI cho mỗi lần gửi.
- 2xx = xong; 400 = không gửi lại; 429/5xx/403/lỗi mạng = thử lại 10 s nhân đôi (trần 30 phút), bỏ sau 8 giờ.
- Discovery khai `backchannel_logout_supported: true`, `backchannel_logout_session_supported: false`.

## 1a. Kiểm chứng production

- Chủ dự án thử trên production 16/12/2026 (14:48-14:52): 4/4 lượt báo của tài khoản #17 (1 `password_changed`, 3 `qlld_doi_quyen`)
  đều `xong`, HTTP 200, ngay lần gửi đầu, 2-3 giây sau khi xếp; qlld bắt đăng nhập lại. CHƯA thử riêng trên production: gỡ hẳn quyền
  và khoá tài khoản (cùng đường gửi; gỡ quyền có test qua tuyến thật, khoá đi qua `revokeOnPermissionsChanged` đã có test).
- Phía qlld tự kiểm: `jti` gửi lại, token sai `aud`/hết hạn/thiếu `events` trả 400, và `wrangler tail` không in token.

## 2. Lưu ý cho qlld

- `iat` của logout_token là lúc GỬI. Lần thử lại muộn có `iat` muộn hơn lúc thu hồi, nên lượt đăng nhập lại hợp lệ trong lúc đang
  thử lại cũng bị huỷ theo biên 5 giây. Chấp nhận được; báo để khi đọc log khỏi bất ngờ.
- Đường dẫn, claim và cách thử lại khớp mục 2 + 6a của phiếu gốc; không đề xuất sửa.

## 3. Bài học rút ra

- Gắn việc báo vào hàm thu hồi chung (`revokeAllUserSessionsTx`) thay vì từng tuyến, để tuyến thu hồi mới tự được báo.

## 7. Kết quả (phiên nhận điền)

- **Đã làm**: test phía nhận 22/22 đạt (gửi lại `jti`, sai `aud`/`iss`, hết hạn, thiếu `events`: 400; log không có token); discovery khai
  `backchannel_logout_supported: true`; site thật trả 400 với token rác. Chưa xem được `wrangler tail` (token máy bị lọc IP).
- **Mục 8.5 (claim `thu_hoi_luc`)**: KHÔNG thêm, giữ hành vi hiện tại (ADR-0006).
- **Ngày**: 20/12/2026
