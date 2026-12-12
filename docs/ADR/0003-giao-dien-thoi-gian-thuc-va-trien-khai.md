# ADR-0003 - Phục vụ giao diện, cập nhật gần thời gian thực, triển khai

Trạng thái: Chấp nhận (12/12/2026, chủ dự án uỷ quyền tự chọn phương án tối ưu). Bổ sung ADR-0001.

## Quyết định

1. **Một Worker phục vụ cả API và giao diện tĩnh** (Workers Static Assets, `run_worker_first = ["/api/*"]`) thay vì Pages + Worker riêng.
   Lý do: cùng nguồn gốc nên cookie `__Host-` (không cho đặt Domain) và CSRF hoạt động mà không cần CORS; một lần triển khai, một cổng kiểm, ít cấu hình DNS/route hơn; vẫn 0 đồng.
2. **Cập nhật số liệu trang chủ bằng thăm dò nhẹ 60 giây + ETag/304**, tạm dừng khi thẻ bị ẩn, KHÔNG dùng SSE/WebSocket/Durable Object ở bản đầu.
   Lý do: số liệu lao động đổi theo nhịp nhập của cán bộ (phút-giờ), không cần mili-giây; 304 gần như không tốn CPU; SSE giữ kết nối mở và Durable Object làm tăng độ phức tạp, bề mặt tấn công và rủi ro vượt hạn mức gói free, lại không kiểm thử được trong môi trường Node của CI. Nâng cấp khi có yêu cầu thực (nhiều người cùng chỉnh một danh sách).
3. **CSP chặt qua `_headers`**: `default-src 'none'`, script/style chỉ `'self'`; riêng `style-src-attr 'unsafe-inline'` cho thuộc tính `style` (độ rộng cột biểu đồ), không mở cho thẻ `<style>`/script.
4. **Cổng triển khai**: workflow `trien-khai.yml` chỉ chạy sau khi `Kiểm tra` xanh trên `main` (hoặc chạy tay), Environment `production`, secret theo tên (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`), action ghim SHA.

## Hệ quả

- Giới hạn Worker gói free (3 MB nén; hiện ~158 KiB gzip) kiểm bởi `npm run build`.
- Phương tiện giới thiệu (ảnh/video) KHÔNG nằm trong repo Public: chủ dự án tải lên và khai trong `apps/web/public/gioi-thieu.json` khi triển khai (hoặc R2 sau này).
- Triển khai thật cần: DNS `qlld.xanuicam.vn` (custom domain tự tạo bản ghi), token tầng 2 của tài khoản Cloudflare UBND, client OIDC, Supabase (xem `docs/TRIEN-KHAI.md`).
