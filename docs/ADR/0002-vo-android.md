# ADR-0002 - Vỏ Android

Trạng thái: Chấp nhận (12/12/2026).

## Quyết định

Dùng **Capacitor** để đóng gói PWA thành ứng dụng Android.

## Lý do

- Nạp đúng mã web đã build (`apps/web/out`), không viết lại giao diện; một bộ mã cho Windows/Android/trình duyệt.
- Hệ sinh thái plugin trưởng thành (lưu trữ an toàn, mạng, camera), cấu hình ký bằng Gradle chuẩn.
- Tauri 2 mobile còn ít tài liệu ký/phát hành cho Android; rủi ro tiến độ cao hơn lợi ích (Rust không cần ở lớp vỏ).
- Chi phí 0: chỉ cần Android SDK + keystore (khoá ký giữ ngoài repo, do chủ dự án cấp).

## Hệ quả

- Phase 7 dựng `apps/android` (Capacitor); khoá ký KHÔNG vào repo, CI chỉ build không ký.
- Mọi gọi mạng qua HTTPS tới `qlld.xanuicam.vn`; không SDK bên thứ ba có mạng/telemetry.
