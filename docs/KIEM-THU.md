# Kiểm thử cục bộ

Chỉ dùng dữ liệu bịa; không trỏ bất kỳ bước nào vào CSDL thật.

## Bộ test

- `npm test`: chạy trên PGlite.
- `QLLD_TEST_PG=postgres://<vai_tro>@127.0.0.1:<cổng>/postgres npm test`: chạy cùng bộ test qua đúng adapter production (`postgres.js`) trên Postgres thật. BẮT BUỘC xanh khi sửa SQL: PGlite từng che hai lỗi (jsonb mã hoá hai lần; khôi phục hộ mất thành viên vì lệch micro giây). CI chạy cả hai.

## Giao diện trên trình duyệt thật

1. Cụm Postgres tạm: `initdb -D <thư mục> -A trust -U qlld`, `pg_ctl ... -o "-p 55432 -c listen_addresses=127.0.0.1" start`, tạo CSDL `qlld`, chạy lần lượt `packages/db/src/migrations/*.sql`, rồi `alter role qlld_app login`.
2. Thêm địa bàn thử `AG/TB/NC` (xã), `AG/TB/NC/T1`, `AG/TB/NC/T2` (thôn) và một kỳ nhập liệu đang mở.
3. IdP giả: `node tools/kiem-thu/idp-gia.mjs 8788 quan_ly AG/TB/NC`.
4. `apps/api/.dev.vars` (đã gitignore): `DATABASE_URL=postgres://qlld_app@127.0.0.1:55432/qlld`, `OIDC_CLIENT_ID=qlld-dev`, `OIDC_ISSUER=http://127.0.0.1:8788`, `OIDC_AUTHORIZE_URL=http://127.0.0.1:8788/authorize`, `OIDC_JWKS_URL=http://127.0.0.1:8788/.well-known/jwks.json`, `OIDC_REDIRECT_URI=http://localhost:8787/api/dang-nhap/callback`.
5. `npm run build --workspace=@qlld/web`, rồi `npm run dev --workspace=@qlld/api`. Build lại giao diện thì khởi động lại `wrangler dev` (có lúc trả 404 cho `/` sau khi thư mục `out` bị thay).
6. `PLAYWRIGHT_TU=<tệp trong gói có playwright> node tools/kiem-thu/trinh-duyet.mjs`.
7. `PLAYWRIGHT_TU=... node tools/kiem-thu/trinh-duyet-tre.mjs`: máy chủ trả lời chậm/lỗi và ẩn chức năng theo vai trò. API giả lập trong trình duyệt nên chỉ cần bước 5.
