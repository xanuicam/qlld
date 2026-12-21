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

## Bổ sung (12/12/2026, Phase 7): nạp site trực tiếp thay vì gói tệp web vào APK

Cookie phiên `__Host-qlld_phien` là `SameSite=Strict` và `Secure` (ADR-0001) nên chỉ đi kèm yêu cầu CÙNG nguồn gốc. Nếu gói `apps/web/out` vào APK
(nguồn gốc `https://localhost`), gọi API sang `qlld.xanuicam.vn` thành cross-site: cookie không đi, phải nới CORS + SameSite, làm yếu bảo mật.

Quyết định: Capacitor `server.url = https://qlld.xanuicam.vn` (WebView nạp thẳng site, cùng nguồn gốc), `allowNavigation` chỉ `qlld.xanuicam.vn` và `id.xanuicam.vn` (đăng nhập OIDC).
Khả năng ngoại tuyến do service worker + hàng đợi IndexedDB trong WebView (đã chạy lần đầu có mạng thì mở lại được khi mất mạng).
Cứng hoá: `allowBackup=false` (dữ liệu không lên sao lưu Google), `usesCleartextTraffic=false`, `webContentsDebuggingEnabled=false`, chỉ quyền INTERNET.

Rủi ro chấp nhận/ghi nhận: (1) cửa hàng có thể coi ứng dụng bọc web là "chức năng tối thiểu" - đối phó bằng ngoại tuyến thật, biểu tượng/splash riêng, và hồ sơ mô tả đúng (Phase 9);
(2) lần mở đầu tiên bắt buộc có mạng; (3) khoá ký phát hành do chủ dự án giữ ngoài repo, CI chỉ build debug không ký.

Bổ sung 21/12/2026: phát hành APK trực tiếp qua trang tải thay vì Google Play, vẫn ký trên máy chủ dự án (ADR-0007).
