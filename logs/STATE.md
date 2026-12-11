# STATE - qlld

- Phase 0, 1, 2 XONG (12/12/2026). Phase 2 = phần mã thuần: migration `0001_khoi_tao.sql` (kiểm bằng PGlite), ma trận quyền `packages/shared/src/quyen.ts`, OIDC+PKCE, phiên cookie `__Host-`, CSRF, giới hạn tần suất, `canQuyenRoute`. 25 test xanh.
- Bước tiếp: Phase 3 (Danh mục + Hộ gia đình): nạp danh mục từ `docs/DAC-TA/KHAO-SAT-MAU.md`, CRUD hộ qua repository trên PGlite trước, gắn `canQuyenRoute` + nhật ký.
- Việc chờ chủ dự án 👤: (1) gộp PR Phase 2 (PR #1 đã gộp); (2) bật bảo vệ nhánh main; (3) client OIDC `qlld` (phiếu XD ở repo ubnd), Supabase, secret Worker - chặn nối thật, không chặn Phase 3 (làm trên PGlite).
