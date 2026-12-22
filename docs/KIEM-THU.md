# Kiểm thử cục bộ

Chỉ dùng dữ liệu bịa; không trỏ bất kỳ bước nào vào CSDL thật.

## Bộ test

- `npm test`: chạy trên PGlite.
- `QLLD_TEST_PG=postgres://<vai_tro>@127.0.0.1:<cổng>/postgres npm test`: chạy cùng bộ test qua đúng adapter production (`postgres.js`) trên Postgres thật. BẮT BUỘC xanh khi sửa SQL: PGlite từng che hai lỗi (jsonb mã hoá hai lần; khôi phục hộ mất thành viên vì lệch micro giây). CI chạy cả hai.

## Giao diện trên trình duyệt thật

1. Cụm Postgres tạm: `initdb -D <thư mục> -A trust -U qlld`, `pg_ctl ... -o "-p 55432 -c listen_addresses=127.0.0.1" start`, tạo CSDL `qlld`, chạy lần lượt `packages/db/src/migrations/*.sql`, rồi `alter role qlld_app login`.
2. Thêm địa bàn thử `AG/NC` (xã), `AG/NC/T1`, `AG/NC/T2` (thôn) và một kỳ nhập liệu đang mở.
3. IdP giả: `node tools/kiem-thu/idp-gia.mjs 8788 quan_ly AG/NC`.
4. `apps/api/.dev.vars` (đã gitignore): `DATABASE_URL=postgres://qlld_app@127.0.0.1:55432/qlld`, `OIDC_CLIENT_ID=qlld-dev`, `OIDC_ISSUER=http://127.0.0.1:8788`, `OIDC_AUTHORIZE_URL=http://127.0.0.1:8788/authorize`, `OIDC_JWKS_URL=http://127.0.0.1:8788/.well-known/jwks.json`, `OIDC_REDIRECT_URI=http://localhost:8787/api/dang-nhap/callback`.
5. `npm run build --workspace=@qlld/web`, rồi `npm run dev --workspace=@qlld/api`. Worker có binding Hyperdrive nên đặt thêm `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgres://qlld_app:x@127.0.0.1:55432/qlld`; thiếu thì `wrangler dev` không khởi động. `.dev.vars` của lượt thử Android trỏ `id.xanuicam.vn`: đổi lại `OIDC_*` như bước 4, không thì kịch bản treo ở trang đăng nhập thật. Build lại giao diện thì khởi động lại `wrangler dev` (có lúc trả 404 cho `/` sau khi thư mục `out` bị thay).
6. `PLAYWRIGHT_TU=<tệp trong gói có playwright> node tools/kiem-thu/trinh-duyet.mjs`.
7. `PLAYWRIGHT_TU=... node tools/kiem-thu/trinh-duyet-tre.mjs`: máy chủ trả lời chậm/lỗi và ẩn chức năng theo vai trò. API giả lập trong trình duyệt nên chỉ cần bước 5.
8. `PLAYWRIGHT_TU=... node tools/kiem-thu/trinh-duyet-dien-thoai.mjs` (cần bước 1-5; gói của `PLAYWRIGHT_TU` phải có cả `axe-core`, hoặc đặt `QLLD_AXE=<axe.min.js>`): chế độ điện thoại ở 360x800 và 412x915 - tràn ngang, vùng bấm >= 44px, axe WCAG 2.2 AA, Quay lại theo lịch sử, giữ bộ lọc + cuộn, hộp xác nhận, kéo để tải lại, menu Xuất. Kịch bản tạo 8 hộ: chạy `trinh-duyet.mjs` TRƯỚC trên CSDL mới (hộ thử của nó phải nằm ở trang 1). 15/12/2026: cả 4 kịch bản đạt (gồm `trinh-duyet-vi-tri.mjs`, đã bỏ ở Phase 11). 21/12/2026 (Phase 11, không cấp quyền định vị cho trình duyệt): `trinh-duyet.mjs` 24/24, `trinh-duyet-tre.mjs` 7/7, `trinh-duyet-dien-thoai.mjs` 35/35. Nếu `.dev.vars` không áp được URL IdP giả (đăng nhập chuyển sang `id.` thật), truyền bằng `npx wrangler dev --var OIDC_AUTHORIZE_URL:... --var OIDC_REDIRECT_URI:...`.

Lưu ý viết kịch bản: các màn chính đã mở được giữ lại (ẩn bằng `hidden`) để giữ bộ lọc, nên bộ chọn theo nhãn/chữ có thể khớp cả phần tử ẩn - thêm `.filter({ visible: true })` hoặc khoanh trong `main` khi dùng `getByRole` (vốn bỏ qua phần tử ẩn).

## Vỏ Android trên máy ảo (không cần hạ tầng thật)

Máy ảo API 28 ảnh `default` (cho phép `adb root`). Máy ảo thường dùng chung với phiên khác: hỏi trước (phiếu), và luôn trả lại.

1. Làm bước 1-2 ở trên (Postgres thử). `tools/kiem-thu/android/may-ao.sh chung-chi`: CA + chứng chỉ cho `qlld.xanuicam.vn`, `id.xanuicam.vn` ở `~/.cache/qlld-android-thu` (hạn 7 ngày, không vào repo).
2. `apps/api/.dev.vars`: như bước 4 nhưng `OIDC_ISSUER=https://id.xanuicam.vn`, `OIDC_AUTHORIZE_URL=https://id.xanuicam.vn/authorize`, `OIDC_TOKEN_URL=http://127.0.0.1:8788/token`, `OIDC_REDIRECT_URI=https://qlld.xanuicam.vn/api/dang-nhap/callback`.
3. `IDP_GOC=https://id.xanuicam.vn node tools/kiem-thu/idp-gia.mjs 8788 quan_ly AG/NC`, `node tools/kiem-thu/android/tls-gia.mjs ~/.cache/qlld-android-thu 8443`, `npm run dev --workspace=@qlld/api`.
4. Thử từ máy chủ trước: `curl --cacert ~/.cache/qlld-android-thu/ca.crt --connect-to qlld.xanuicam.vn:443:127.0.0.1:8443 --connect-to id.xanuicam.vn:443:127.0.0.1:8443 -L https://qlld.xanuicam.vn/api/dang-nhap`.
5. `may-ao.sh gan emulator-5554` (bind-mount tạm hosts + CA hệ thống, `adb reverse tcp:443 tcp:8443`), `JAVA_HOME=~/tools/jdk-21 npm run build:debug --workspace=@qlld/android` (Java mặc định của máy là 17, Capacitor 9 cần 21: lỗi `invalid source release: 21`), cài APK (máy quá tải thì `adb push` rồi `adb shell pm install -r`, vì `adb install` có lúc treo), mở ứng dụng.
6. WebView của máy thấp hơn 111 (ảnh android-28 có WebView 66): ứng dụng hiện trang `webview-cu.html`, đúng thiết kế. Muốn thử phần mã gốc trên WebView cũ: tạm đặt `minWebViewVersion` 60 (không commit), chạy TLS giả với `THU_TRANG=1` để `/` là `tools/kiem-thu/android/trang-thu.html` (ES5; đăng nhập, in, xoá tệp; Excel trong vỏ Android đi qua cầu nối `QlldTaiTep`). Xem cookie trong WebView (chỉ tên, cờ, độ dài; không in giá trị): `sqlite3 /data/data/vn.xanuicam.qlld/app_webview/Cookies 'select host_key,name,is_secure,is_httponly,firstpartyonly,length(value) from cookies'`.
7. Xong: `may-ao.sh tra emulator-5554` (gỡ mount, reverse, gói, `adb unroot`).

### Kết quả 13/12/2026 (máy ảo android-28, WebView 66)

Lỗi đăng nhập/tải tệp do proxy HTML của Capacitor chỉ xảy ra trên WebView không hỗ trợ `DOCUMENT_START_SCRIPT` (WebView cũ; WebView mới chèn JS bằng `addDocumentStartJavaScript`, không proxy). Bản sửa trong `MainActivity` là phòng thủ thêm.

| Bước                         | Kết quả                                                                                                                                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WebView 66 với cấu hình thật | Trang `webview-cu.html` hiện đúng, không cần mạng (trước khi sửa: màn hình trắng, `SyntaxError: Unexpected token ?`)                                                                     |
| Đăng nhập OIDC qua TLS giả   | Đạt ngay lần đầu, sau khi sửa `MainActivity` (trước khi sửa: callback thiếu cookie, 401, Capacitor tự tải lại mới được)                                                                  |
| Tải từ máy chủ khác          | Bị chặn, hiện Toast, không gửi cookie (trước khi sửa: Capacitor hiển thị tệp như trang HTML)                                                                                             |
| In                           | Đạt: màn in hệ thống, xem trước đúng trang                                                                                                                                               |
| Xoá tệp đã tải               | Đạt                                                                                                                                                                                      |
| Tải Excel cùng máy chủ       | CHƯA đạt trên WebView 66: `DownloadManager` nhận 401 vì `CookieManager.getCookie()` của WebView cũ bỏ cookie `SameSite=Strict`. Phải thử lại trên máy thật hoặc máy ảo có WebView >= 111 |

## Thử trên M32 thật sau PR #42 (15/12/2026, 22:00)

Android 1.1.1 (mã 3), `qlld.xanuicam.vn` bản có bộ ghi xlsx mới. adb qua `adb.exe` Windows, bọc vòng thử lại khi cầu WSL lỗi `UtilAcceptVsock` (máy bận); chụp màn hình bằng `screencap` lưu trên máy rồi `pull` (không dùng `exec-out` qua `$(...)`: hỏng dữ liệu nhị phân).

| Bước                               | Kết quả                                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Màu biểu tượng thanh trạng thái    | Đạt: biểu tượng trắng trên nền xanh                                                                           |
| Xuất Excel biểu tổng hợp (bản mới) | Đạt: `tong-hop-2026-2.xlsx` 2.789 byte, `zipfile.testzip` sạch, đủ 6 phần, tiêu đề và cột tiếng Việt đúng     |
| Xoá mềm hộ thử `THU-8B01`          | Đạt: chọn hộ, hộp xác nhận tiếng Việt, danh sách còn 0 hộ 0 khẩu                                              |
| Chạm thân thẻ hộ                   | LỖI: chỉ nút mũi tên mở hộ, chạm thân thẻ không làm gì ⇒ sửa: vùng bấm của nút mở phủ cả thẻ, ô chọn nằm trên |
| Trả máy về như cũ                  | Định vị tắt, `stay_on_while_plugged_in` = 0, xoá tệp chụp tạm                                                 |

## APK đã ký 26.12.2201 trên M32 thật (22/12/2026)

- `adb.exe` Windows (platform-tools r37.0.4 trong `%LOCALAPPDATA%\Android`, máy cài lại nên cấp quyền gỡ lỗi USB lại).
- Bản debug 1.1.1 (mã 3): chưa đăng nhập thì tới `id.xanuicam.vn`; đăng nhập xong hiện hộp thoại bắt buộc "Cần cập nhật ứng dụng"
  ghi 26.12.2201, nút "Tải bản mới"; phím Quay lại không đóng hộp thoại.
- Gỡ bản debug, cài `qlld.apk` từ `releases/latest` (băm khớp): `versionCode` 26122201, không cờ DEBUGGABLE, quyền chỉ `INTERNET`.
- Đăng nhập: không hộp thoại cập nhật, không hỏi quyền vị trí; Hộ: 4.687 hộ, địa chỉ "Tổ N, ấp X, xã Núi Cấm, tỉnh An Giang"; Giới
  thiệu: Android 26.12.2201 (mã 26122201), giao diện 26.12.2201; Báo cáo > Xuất > Xuất Excel: `tong-hop-2026.xlsx` hợp lệ (11 dòng).
- Thấy: mô tả mục Giới thiệu ở màn Thêm còn chữ "dữ liệu" (đã bỏ ở Phase 12) ⇒ sửa.
