# ADR-0007 - Phát hành APK trực tiếp qua trang tải, chưa lên Google Play

Trạng thái: Chấp nhận (21/12/2026, chủ dự án quyết định: "chưa cần đưa Android lên Google Play, thay vào đó là một trang có thể tải
file .apk").

## Bối cảnh

Vỏ Android (ADR-0002) mở thẳng `https://qlld.xanuicam.vn`, nên dữ liệu, tài khoản, phân quyền và giao diện đã trùng với bản website;
APK chỉ là lớp vỏ, hiếm khi đổi. Người dùng là cán bộ xã, ấp được cấp tài khoản, không phải công chúng: hồ sơ Google Play (Data safety,
chính sách, xét duyệt) tốn công mà không thêm gì cho nhóm này.

## Quyết định

1. Trang tĩnh `https://qlld.xanuicam.vn/tai-ung-dung` (không JS, không cần đăng nhập, `noindex`) có nút tải và hướng dẫn cài. Trang chủ
   của website có liên kết tới đó, ẩn khi đang chạy trong vỏ Android.
2. Tệp nằm ở GitHub Release của repo công khai `xanuicam/qlld`, tên cố định `qlld.apk` (+ `qlld.apk.sha256`); trang trỏ tới
   `releases/latest/download/qlld.apk`. Vì vậy **mọi** bản phát hành phải đính kèm APK, nếu không nút tải sẽ hỏng.
3. Giữ ADR-0002: khoá ký ở máy chủ dự án, ngoài repo; CI vẫn chỉ build debug không ký. Chủ dự án chạy `tools/android/phat-hanh-apk.sh
<thẻ>`: build từ đúng thẻ, R8, `zipalign`, `apksigner` (mật khẩu qua biến môi trường, không in), kiểm chữ ký, đính vào Release.
4. Vân tay SHA-256 của chứng thư ký (công khai) ghi ở `apps/android/chung-thu-ky.sha256` từ lần đầu; lần sau script từ chối nếu khoá
   khác, vì Android không cho cập nhật đè APK ký bằng khoá khác.

## Phương án đã loại

- Ký trong CI bằng khoá đặt ở GitHub Secrets: tự động hơn nhưng đưa khoá ra khỏi máy chủ dự án, trái ADR-0002; APK hiếm đổi nên không
  đáng.
- Phục vụ APK từ chính Worker (tệp tĩnh): mỗi lần triển khai phải có APK đã ký trong `web/out`, buộc CI giữ khoá.
- Google Play: để sau, khi có nhu cầu (Play App Signing nhận lại đúng khoá này làm khoá ký ứng dụng).

## Hệ quả

- Cài lần đầu phải cho phép "cài từ nguồn này" và có thể gặp cảnh báo Play Protect; trang hướng dẫn từng bước.
- Mất khoá ký = máy đã cài phải gỡ rồi cài lại. Khoá và mật khẩu phải có bản sao lưu mã hoá (`age -p`).
- Phát hành mới = tạo Release dạng nháp, chủ dự án chạy script với thẻ đó (từ `main`, build trong worktree tạm), rồi mới công khai.
  Riêng `v26.12.1601` đã công khai: nút tải trả 404 tới khi chạy script lần đầu.
