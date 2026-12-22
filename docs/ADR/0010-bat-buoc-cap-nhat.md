# ADR-0010 - Bắt buộc cập nhật khi có phiên bản mới

Trạng thái: Chấp nhận (21/12/2026). Chủ dự án giao Phase 12: có bản mới thì người dùng phải thấy hộp thoại yêu cầu cập nhật,
theo cách làm của hệ sinh thái TsuMIND (bản kê phiên bản + trình cập nhật bắt buộc).

## Bối cảnh

- Giao diện web (cả trong vỏ Android) tải từ `qlld.xanuicam.vn`: điều hướng đi mạng trước nên lần mở sau đã là bản mới, nhưng trang
  để mở lâu (điện thoại giữ app trong nền nhiều ngày) vẫn chạy bản cũ, gọi API đã đổi hợp đồng.
- Vỏ APK chỉ đổi khi người dùng cài tệp mới; máy giữ APK cũ thiếu sửa lỗi của vỏ (Quay lại, tải tệp, quyền đã bỏ ở ADR-0009).
- Không có Google Play (ADR-0007) nên không có cơ chế cập nhật của cửa hàng.

## Quyết định

1. **Bản kê** `/phien-ban.json`, sinh lúc build giao diện (`apps/web/vite.config.ts`), `Cache-Control: no-store`, không nằm trong
   bộ nhớ của service worker: `{ "giao_dien": <mã bản dựng>, "android": { "ma": <versionCode>, "ten": <versionName> } }`.
   Mã bản dựng = đường dẫn tệp JS vào (`/assets/index-<băm nội dung>.js`, đọc từ `index.html` đã build); trang đang mở lấy mã của
   mình từ thẻ `<script type="module">`. Băm theo nội dung nên commit chỉ sửa API, tài liệu không bắt ai tải lại; vì thế gói JS
   không nhúng mã commit (màn Giới thiệu hiện số phiên bản + băm này). Build kiểm `ban-phat-hanh.json`: tên dạng `YY.M.DDNN`, mã
   khớp tên và không lớn hơn `versionCode` trong `build.gradle`, sai thì dừng build.
2. **`android` lấy từ `apps/android/ban-phat-hanh.json`**, không từ `build.gradle`: `tools/android/phat-hanh-apk.sh` ghi tệp này SAU
   khi đã tải `qlld.apk` lên Release; commit qua PR sau khi Release công khai. Nhờ vậy không bao giờ bắt người dùng tải một bản chưa
   có trên trang phát hành.
3. **Trang kiểm** lúc mở, khi ứng dụng hiện lại (`visibilitychange`, có mạng lại) và mỗi 15 phút
   (`apps/web/src/giao-dien/HopThoaiCapNhat.tsx`):
   - vỏ APK có `versionCode` nhỏ hơn bản đã phát hành (APK đầu tiên không có `phienBan()` coi là 0) ⇒ hộp thoại "Cần cập nhật ứng
     dụng", nút "Tải bản mới" mở `releases/download/v<ten>/qlld.apk` bằng trình duyệt của máy, kèm 3 bước cài (bước gỡ app cũ
     nhắc chờ gửi hết thao tác: gỡ app xoá hàng đợi chưa gửi);
   - mã bản dựng khác bản đang chạy trên máy chủ ⇒ hộp thoại "Đã có phiên bản mới", nút "Cập nhật ngay" (hỏi service worker bản mới
     rồi tải lại trang).
     Hộp thoại không có nút đóng; Esc và nút Quay lại của Android không tắt được.
4. Không đọc được bản kê (mất mạng, bản máy chủ cũ chưa có tệp, nội dung sai định dạng) ⇒ không chặn: làm việc ngoại tuyến vẫn được.

## Hệ quả

- Thao tác chưa gửi nằm trong hàng đợi IndexedDB nên tải lại không mất. Để chữ đang gõ dở không mất, hộp thoại bản giao diện mới
  và yêu cầu cài APK chỉ hiện khi không còn biểu mẫu hộ/thành viên có chữ chưa lưu (`giao-dien/bieu-mau-ban.ts`) và người dùng đã
  ngừng gõ 2 phút (kiểm lại mỗi 30 giây). Đang bắt buộc cập nhật thì không mở hộp
  xác nhận nào khác đè lên; Chrome cho đóng `<dialog>` ở lần Esc/Quay lại thứ hai (CloseWatcher) nên hộp thoại tự mở lại.
- Liên kết tải theo thẻ của bản trong bản kê (`releases/download/v<ten>/qlld.apk`), không theo `releases/latest`.
- Không thêm kết nối mạng mới: bản kê cùng tên miền; tệp APK vẫn từ trang phát hành GitHub như `/tai-ung-dung` (ADR-0007).
- Quy trình phát hành APK thêm một bước: công khai Release ⇒ commit `apps/android/ban-phat-hanh.json` ⇒ gộp, triển khai.
- Không ký bản kê: nó chỉ quyết định có hiện hộp thoại hay không; tệp APK được Android kiểm chữ ký (cùng khoá mới cài đè được) và có
  `qlld.apk.sha256` trên Release.
