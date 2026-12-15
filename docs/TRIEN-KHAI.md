# Triển khai qlld.xanuicam.vn

Hướng dẫn từng bước cho chủ dự án (token, Supabase, OIDC): `docs/HUONG-DAN-HA-TANG.md`. Kiểm: `bash tools/trien-khai/kiem.sh`.

Điều kiện trước khi chạy workflow `Triển khai` lần đầu (việc của chủ dự án 👤, không đưa giá trị vào repo/chat):

1. Environment `production` trên GitHub, nhánh `main` duy nhất được phép; nên bật required reviewer.
2. Environment secret: `CLOUDFLARE_API_TOKEN` (chỉ quyền Workers Scripts:Edit, hạn <= 30 ngày; tên miền riêng gắn tay một lần, xem `docs/HUONG-DAN-HA-TANG.md` bước 3.4), `CLOUDFLARE_ACCOUNT_ID`.
3. Client OIDC `qlld` ở id.xanuicam.vn (phiếu XD trong repo ubnd) và Supabase schema `qlld` + adapter `Db`/`KhoPhien` Postgres: Worker hiện trả 503 cho `/api/*` (trừ `/api/suc-khoe`) khi chưa cấu hình, nên triển khai sớm không lộ dữ liệu.
4. Chạy `npm run build` cục bộ; `wrangler deploy --dry-run` phải qua (đã nằm trong build).

## Secret và biến của Worker (đọc ở `apps/api/src/index.ts`)

- Secret: `DATABASE_URL` (pooler giao dịch Supabase, cổng 6543), nhập bằng `wrangler secret put DATABASE_URL` qua stdin. Đăng nhập bằng vai trò `qlld_app` (migration 0006, tối thiểu quyền), KHÔNG dùng `postgres`/chủ bảng: người quản trị chạy `alter role qlld_app login password ...` trong phiên psql riêng. Mã luôn bắt buộc TLS; bật thêm "Enforce SSL" ở Supabase.
- KHÔNG thêm schema `qlld` vào "Exposed schemas" của Supabase (PostgREST).
- Biến: `OIDC_CLIENT_ID` (bắt buộc). Tuỳ chọn, mặc định khớp mã nguồn IdP ở repo `ubnd` (`backend/src/modules/oidc/oidcController.ts`; 13/12/2026 khớp discovery thật, client `qlld` lên ở PR #1396 của `ubnd`; `OIDC_CLIENT_ID = "qlld"` đặt trong `[vars]` của `wrangler.toml`): `OIDC_ISSUER` = `https://id.xanuicam.vn/api/oidc`, `OIDC_AUTHORIZE_URL` = `https://id.xanuicam.vn/authorize`, `OIDC_TOKEN_URL` = `<issuer>/token`, `OIDC_JWKS_URL` = `<issuer>/jwks`, `OIDC_REDIRECT_URI`.
- Secret `RANH_GIOI` (ADR-0005): `bash tools/trien-khai/nap-secret.sh ranh-gioi <tệp GeoJSON>`. Nạp TRƯỚC khi triển khai bản có kiểm vị trí. Không commit tệp ranh giới (repo Public).
- Thiếu kết nối CSDL, `OIDC_CLIENT_ID` hoặc `RANH_GIOI` ⇒ `/api/*` trả 503.
- Chạy migration `packages/db/src/migrations/*.sql` theo thứ tự lên schema `qlld` trước lần đầu.

Kiểm thử cục bộ: `docs/KIEM-THU.md`.

Sau triển khai: kiểm `https://qlld.xanuicam.vn/api/suc-khoe` = 200, header CSP có mặt, Mozilla Observatory/SSL Labs (Phase 8), rồi thu hồi token tạm.
