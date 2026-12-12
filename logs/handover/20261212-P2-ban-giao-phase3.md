# Phiếu bàn giao P2 -> P3 (12/12/2026)

Đã làm (nhánh `p2-csdl-xac-thuc`, trên `main` sau khi PR #1 đã gộp):

- `packages/db/src/migrations/0001_khoi_tao.sql`: schema `qlld` (địa bàn, kỳ, danh mục, hộ, đối tượng, nhật ký, phiên); RLS bật mọi bảng; nhật ký chặn UPDATE/DELETE/TRUNCATE bằng trigger; unique mã hộ theo (địa bàn, kỳ) chỉ trên hộ chưa xoá mềm. Test `migrations.test.ts` chạy trên PGlite.
- `packages/shared/src/quyen.ts`: `canQuyen(nguoi, hanhDong, diaBan)`, mặc định từ chối; vai trò xem/nhap/quan_ly; địa bàn là đường dẫn `T/H/X/TH`.
- `apps/api`: `oidc.ts` (code+PKCE S256, state, nonce, claim `qlld_vai_tro` + `qlld_dia_ban`), `phien.ts` (cookie `__Host-qlld_phien` HttpOnly/Secure/Strict, kho lưu băm SHA-256, CSRF header `x-csrf-token`, `canQuyenRoute`), `gioi-han.ts` (cửa sổ cố định, bộ nhớ isolate), `app.ts` (`taoApp(deps)`; thiếu cấu hình ⇒ 503).

Phase 3 cần biết:

- Mọi route dữ liệu mới: `app.get(path, canQuyenRoute('xem', layDiaBan), handler)` bên trong nhóm `bao` (đã qua `xacThuc`); ghi dữ liệu phải chèn dòng `qlld.nhat_ky` cùng giao dịch.
- Kho phiên Postgres chưa viết (chờ Supabase); kho bộ nhớ chỉ cho test.
- Giới hạn tần suất chỉ theo isolate; nâng Durable Object ở Phase 6 nếu cần (THREAT_MODEL #5).
- Postgres cục bộ của máy không có role cho agent: kiểm SQL bằng PGlite, đừng tạo role trên dịch vụ đó.

Chặn: hợp đồng claim OIDC cần id.xanuicam.vn phát `qlld_vai_tro`, `qlld_dia_ban` (phiếu XD đã gửi repo ubnd).
