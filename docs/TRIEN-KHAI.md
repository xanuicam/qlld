# Triển khai qlld.xanuicam.vn

Điều kiện trước khi chạy workflow `Triển khai` lần đầu (việc của chủ dự án 👤, không đưa giá trị vào repo/chat):

1. Environment `production` trên GitHub, nhánh `main` duy nhất được phép; nên bật required reviewer.
2. Environment secret: `CLOUDFLARE_API_TOKEN` (quyền Workers Scripts:Edit + Zone DNS:Edit cho `xanuicam.vn`, hạn <= 30 ngày), `CLOUDFLARE_ACCOUNT_ID`.
3. Client OIDC `qlld` ở id.xanuicam.vn (phiếu XD trong repo ubnd) và Supabase schema `qlld` + adapter `Db`/`KhoPhien` Postgres: Worker hiện trả 503 cho `/api/*` (trừ `/api/suc-khoe`) khi chưa cấu hình, nên triển khai sớm không lộ dữ liệu.
4. Chạy `npm run build` cục bộ; `wrangler deploy --dry-run` phải qua (đã nằm trong build).

## Secret và biến của Worker (đọc ở `apps/api/src/index.ts`)

- Secret: `DATABASE_URL` (chuỗi kết nối pooler giao dịch Supabase, cổng 6543, vai trò có quyền trên schema `qlld`; bảng bật RLS nên vai trò phải là chủ bảng hoặc có policy). Nhập bằng `wrangler secret put DATABASE_URL` qua stdin.
- Biến: `OIDC_CLIENT_ID` (bắt buộc); tuỳ chọn `OIDC_ISSUER` (mặc định `https://id.xanuicam.vn`), `OIDC_AUTHORIZE_URL`, `OIDC_TOKEN_URL`, `OIDC_JWKS_URL`, `OIDC_REDIRECT_URI`. Đường dẫn mặc định `/authorize`, `/token`, `/.well-known/jwks.json` là GIẢ ĐỊNH - đối chiếu với phiếu XD của id.xanuicam.vn.
- Thiếu `DATABASE_URL` hoặc `OIDC_CLIENT_ID` ⇒ `/api/*` trả 503.
- Chạy migration `packages/db/src/migrations/*.sql` theo thứ tự lên schema `qlld` trước lần đầu.

Sau triển khai: kiểm `https://qlld.xanuicam.vn/api/suc-khoe` = 200, header CSP có mặt, Mozilla Observatory/SSL Labs (Phase 8), rồi thu hồi token tạm.
