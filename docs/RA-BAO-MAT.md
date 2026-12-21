# Rà bảo mật trước triển khai (12/12/2026)

Phạm vi: mã nguồn trên `main` sau PR #13, đối chiếu theo nhóm của OWASP ASVS. Đây là tự rà, không phải chứng nhận. Các mục cần máy chủ thật ghi ở cuối.

## Đối chiếu theo nhóm ASVS

| Nhóm                 | Kết quả  | Bằng chứng                                                                                                                                                                                                                                       |
| -------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mã hoá đầu ra, tiêm  | Đạt      | SQL tham số hoá, phần ghép chuỗi chỉ là hằng trong mã; React tự thoát, không dùng `innerHTML`; Excel ghi `inlineStr` nên không thành công thức                                                                                                   |
| Kiểm dữ liệu vào     | Đạt      | Schema `zod` ở mọi tuyến ghi; thao tác hàng loạt tối đa 200 id; thân yêu cầu tối đa 256 KB                                                                                                                                                       |
| Giao diện web        | Đạt      | CSP `default-src 'none'`, `script-src 'self'`; `frame-ancestors 'none'`; HSTS; `nosniff`; chống CSRF bằng token và `SameSite=Strict`                                                                                                             |
| Xác thực             | Đạt\*    | OIDC Authorization Code + PKCE S256, `state`, `nonce`, kiểm `iss`/`aud`/chữ ký; chưa gọi được IdP thật                                                                                                                                           |
| Quản lý phiên        | Một phần | Mã phiên 256 bit, CSDL chỉ lưu băm, cookie `__Host-`, hạn 8 giờ, đăng xuất xoá ở máy chủ. Đổi quyền ở IdP huỷ phiên ngay (ADR-0006); chưa thử thật ca gỡ hẳn quyền                                                                               |
| Phân quyền           | Đạt      | Mặc định từ chối; `canQuyen` theo vai trò và địa bàn ở máy chủ cho từng bản ghi; ẩn nút chỉ để dễ dùng                                                                                                                                           |
| Mật mã, truyền thông | Đạt      | Web Crypto; bắt buộc TLS tới CSDL. Chế độ `require` mã hoá nhưng không xác minh chứng chỉ máy chủ: xem việc còn lại                                                                                                                              |
| Ghi log, xử lý lỗi   | Đạt      | Nhật ký chỉ thêm, có trigger chặn sửa/xoá; lỗi máy chủ chỉ ghi loại và mã, không ghi nội dung                                                                                                                                                    |
| Bảo vệ dữ liệu       | Đạt      | `no-store` cho phản hồi API (trừ thống kê tổng hợp trang chủ: `private, no-cache`, không có dữ liệu từng người); xuất Excel và lấy cả sổ thôn chỉ vai trò quản lý và đều ghi nhật ký; dữ liệu chờ đồng bộ xoá khi đăng xuất; Android tắt sao lưu |
| Cấu hình, phụ thuộc  | Đạt      | Action ghim SHA; `npm audit` 0 lỗ hổng; vai trò CSDL `qlld_app` tối thiểu quyền; quét bí mật và dữ liệu cá nhân toàn lịch sử                                                                                                                     |

## Bảo vệ dữ liệu cá nhân

Phần kỹ thuật đã có: giới hạn theo địa bàn và vai trò, nhật ký xem được ai đổi gì, xoá mềm, mã hoá đường truyền, không gửi dữ liệu cho bên thứ ba ngoài hạ tầng lưu trữ.

Cần chủ dự án hoặc người phụ trách pháp chế của xã quyết định theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (tài liệu này không thay cho ý kiến pháp lý):

- [ ] Căn cứ xử lý và thông báo cho người dân về dữ liệu được thu thập.
- [ ] Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân, và đánh giá chuyển dữ liệu ra nước ngoài nếu CSDL đặt ngoài Việt Nam.
- [ ] Thời hạn lưu giữ. Hiện dữ liệu xoá mềm và nhật ký (có cả giá trị trước/sau) được giữ vô thời hạn.
- [ ] Quy trình trả lời yêu cầu xem, sửa, xoá của người dân, và quy trình báo sự cố.

## Việc kỹ thuật còn lại

- [x] Bỏ kiểm vị trí GPS 21/12/2026 (ADR-0009 thay ADR-0005): lớp này giả lập được và chặn nhầm máy bàn, lãnh đạo. Rủi ro còn: tài khoản bị lộ dùng được từ nơi khác trong Việt Nam; bù bằng đăng nhập qua `id.` (chặn ngoài Việt Nam, VPN), quyền theo địa bàn, huỷ phiên khi thu hồi, nhật ký, giới hạn tần suất. Cần thêm lớp thì làm ở IdP (xác thực hai bước), không quay lại GPS.
- [x] Thu hồi quyền có hiệu lực sớm: `id.` báo, qlld huỷ phiên sau 2-3 giây (ADR-0006, XD-0071; production 16/12/2026). Còn thử thật ca gỡ hẳn quyền và khoá tài khoản.
- [ ] Xác minh chứng chỉ khi nối pooler Supabase (`verify-full` với CA của Supabase): cần thử với pooler thật.
- [ ] Giới hạn tần suất đếm riêng trong từng isolate của Worker nên không phải giới hạn toàn cục. 15/12/2026: đổi sang đếm theo người dùng sau xác thực (300/phút, xuất dữ liệu 20/phút), theo IP chỉ trước xác thực (3.000/phút, vì CGNAT). Cần giới hạn toàn cục thì dùng Durable Object (binding Rate Limiting chỉ đếm theo từng điểm Cloudflare).
- [ ] Mozilla Observatory, SSL Labs và kiểm header thật sau khi có `qlld.xanuicam.vn`.
- [ ] Vỏ Android: `QlldAndroid` (`addJavascriptInterface`) gọi được từ mọi khung, mọi nguồn gốc trong WebView; `androidBridge` của Capacitor mở cho `localhost`, `qlld.xanuicam.vn`, `id.xanuicam.vn` (`allowNavigation`). Hiện chấp nhận được: `inTrang`/`xoaTepTai` ít hại, plugin Capacitor chỉ đọc `document.cookie` (không thấy cookie HttpOnly). Khi thêm hàm cầu nối mới phải kiểm nguồn gốc (`WebViewCompat.addWebMessageListener` với danh sách nguồn gốc) thay vì `addJavascriptInterface`.
