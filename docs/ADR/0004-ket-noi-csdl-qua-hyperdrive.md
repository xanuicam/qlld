# ADR-0004 - Worker nối Supabase qua Hyperdrive

Trạng thái: Chấp nhận (14/12/2026, chủ dự án uỷ quyền khắc phục triệt để lỗi đăng nhập). Bổ sung ADR-0001 (adapter Postgres).

## Bối cảnh

Lần đăng nhập thật đầu tiên (14/12/2026 16:45 UTC) qua hết OIDC nhưng callback trả 500: tạo phiên trong CSDL lỗi
`TLS_HANDSHAKE_FAILED`. Chứng chỉ của pooler Supabase (`*.pooler.supabase.com`) do **CA riêng của Supabase** ký
(`Supabase Root 2021 CA`), không phải CA công khai. Bắt tay TLS trong Worker (`connect()` + `startTls`) chỉ tin CA công khai và
không cho nạp CA riêng. Postgres.js trên Node với `ssl: 'require'` mã hoá nhưng **không kiểm chứng** chứng chỉ, nên phép đo
13/12 từ máy agent đạt mà không phát hiện được lỗi này.

## Quyết định

1. Worker nối CSDL qua **Cloudflare Hyperdrive** (binding `HYPERDRIVE`), cách Cloudflare và Supabase cùng khuyên dùng.
2. Chặng Hyperdrive → Supabase: `sslmode=verify-full` với CA gốc Supabase nạp vào Cloudflare (`tools/trien-khai/supabase-root-2021-ca.crt`,
   SHA-256 `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`, hết hạn 26/04/2031;
   khớp cả chuỗi chứng chỉ của pooler lẫn tệp Supabase công bố). Tư thế bảo mật **tăng**: trước đây chỉ mã hoá, nay kiểm chứng cả máy chủ.
3. Origin là pooler **chế độ phiên** (cổng 5432) bằng vai trò `qlld_app` (Hyperdrive tự gộp kết nối; Supabase khuyên không dùng
   chế độ giao dịch phía sau Hyperdrive).
4. **Tắt bộ đệm truy vấn** của Hyperdrive (`caching disabled`): dữ liệu cá nhân và phân quyền theo địa bàn phải luôn đọc mới.
5. Chặng Worker → Hyperdrive nằm trong mạng Cloudflare, không bắt tay TLS (`tuyChonTls(url, true)`). Chỉ chuỗi kết nối do binding
   cấp mới được miễn; URL tự nhập (`DATABASE_URL`) vẫn bắt buộc TLS như cũ và giữ làm đường dự phòng khi chưa có binding.

## Hệ quả

- Token máy agent cần thêm quyền Account › **Hyperdrive** › Edit và Account › **SSL and Certificates** › Edit (nạp CA) -
  `docs/HUONG-DAN-HA-TANG.md` mục 3.6. Token CI không đổi.
- `wrangler.toml` khai `[[hyperdrive]]` với id cấu hình (không phải bí mật). Mật khẩu `qlld_app` nằm trong cấu hình Hyperdrive,
  đổi mật khẩu thì cập nhật cấu hình đó (`wrangler hyperdrive update`).
- CA gốc Supabase hết hạn 2031: hook sổ hạn không theo dõi tệp này; ghi vào PLAN để thay trước hạn.
- Test chạy với Postgres thật trên CI vẫn dùng đường `DATABASE_URL` (không có Hyperdrive).
