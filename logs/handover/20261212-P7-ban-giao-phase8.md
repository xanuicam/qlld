# Phiếu bàn giao P7 -> P8 (12/12/2026)

Nhánh `p7-pwa-android` (xếp trên `p6-giao-dien`).

Đã làm: `api/chong-trung.ts`, `phien-ban.ts`, migration `0005`; `web/offline/*` (hang-doi.ts lõi thuần có test, kho-indexeddb, dong-bo, TrangThaiDongBo), `sw/sw.template.js` + plugin Vite sinh `out/sw.js`, manifest, `tools/tao-bieu-tuong.mjs`; `apps/android` (Capacitor 9, `server.url` = site thật).

Điểm cần kiểm ở Phase 8 (chưa thử trên trình duyệt/thiết bị thật):

- Luồng offline thật: tạo hộ khi ngoại tuyến -> mở lại -> đồng bộ; xung đột hai tab/hai máy; đăng xuất khi còn hàng đợi.
- Service worker đăng ký ở `/sw.js` (header `no-cache`), cập nhật phiên bản, CSP `worker-src`.
- Android: cài APK debug, đăng nhập OIDC trong WebView (`allowNavigation` id.xanuicam.vn), cookie `__Host-`, mở lại khi mất mạng.
- Giới hạn đã biết: hộ tạo offline chưa đồng bộ KHÔNG sửa tiếp/thêm thành viên được (sửa sau khi xếp hàng sẽ tạo thao tác mới, có thể báo trùng mã); offline chỉ hỗ trợ form hộ (tạo/sửa), chưa phủ đối tượng.
- Build Android cần JDK 21 (`JAVA_HOME=$HOME/tools/jdk-21`); Gradle tải qua mạng lần đầu.
