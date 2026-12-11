# STATE - qlld

- Phase 0, 1, 2, 3 XONG (12/12/2026). Phase 3: migration `0002_danh_muc.sql` (nạp danh mục, khớp `packages/shared/src/danh-muc.ts`, có test đối chiếu), API `/api/ho` (danh sách lọc/tìm/phân trang 35/trùng mã, CRUD, xoá mềm + khôi phục, nhật ký cùng giao dịch), `/api/dia-ban`, `/api/ky`; web: danh sách hộ + form hộ với F7-F10. 45 test xanh.
- Bước tiếp: Phase 4 (Đối tượng/nhân khẩu + 9 luật kiểm tra lỗi + sáp nhập/chuyển hộ). Dùng lại mẫu của `apps/api/src/ho.ts` (canQuyen theo địa bàn của hộ cha, nhật ký trong giao dịch, 404 khi ngoài phạm vi). F9 "thêm thành viên" hiện chỉ báo chờ Phase 4.
- Việc chờ chủ dự án 👤: (1) gộp PR #3 (Phase 2) rồi PR Phase 3 (xếp trên nhau); (2) bật bảo vệ nhánh main; (3) client OIDC `qlld` (phiếu XD ở repo ubnd), Supabase, secret Worker - chặn nối thật, không chặn Phase 4 (làm trên PGlite); (4) tên chính thức nhóm công việc + loại biến động.
