# Triển khai qlld.xanuicam.vn

Điều kiện trước khi chạy workflow `Triển khai` lần đầu (việc của chủ dự án 👤, không đưa giá trị vào repo/chat):

1. Environment `production` trên GitHub, nhánh `main` duy nhất được phép; nên bật required reviewer.
2. Environment secret: `CLOUDFLARE_API_TOKEN` (quyền Workers Scripts:Edit + Zone DNS:Edit cho `xanuicam.vn`, hạn <= 30 ngày), `CLOUDFLARE_ACCOUNT_ID`.
3. Client OIDC `qlld` ở id.xanuicam.vn (phiếu XD trong repo ubnd) và Supabase schema `qlld` + adapter `Db`/`KhoPhien` Postgres: Worker hiện trả 503 cho `/api/*` (trừ `/api/suc-khoe`) khi chưa cấu hình, nên triển khai sớm không lộ dữ liệu.
4. Chạy `npm run build` cục bộ; `wrangler deploy --dry-run` phải qua (đã nằm trong build).

Sau triển khai: kiểm `https://qlld.xanuicam.vn/api/suc-khoe` = 200, header CSP có mặt, Mozilla Observatory/SSL Labs (Phase 8), rồi thu hồi token tạm.
