# STATE - qlld

- Phase 0-7 đã gộp vào `main` (PR #3, #9). CHƯA triển khai production: Environment `production` chưa có secret, workflow Triển khai đang đỏ vì lý do đó.
- Phase 8 ĐANG LÀM (12/12/2026), nhánh `p8-noi-ha-tang`, PR #10: entry Worker thật, adapter Postgres, kho phiên, vai trò `qlld_app` (migration 0006), khoá chống trùng cùng giao dịch, hàng đợi offline theo người dùng, đăng xuất thật, giao diện thành viên + biến động hộ. 130 test xanh trên PGlite và Postgres thật; 25 bước trình duyệt đạt ở cục bộ.
- Hồ sơ duyệt: #9 được gộp khi chưa đọc đủ diff; đã rà bù bằng bản rà độc lập ở Phase 8 (chưa phủ `TrangChu`, `DanhSachDoiTuong`, `tools`, một phần `BaoCao`/`KiemTra`).
- Bước tiếp: các mục `[ ]` của Phase 8 trong PLAN làm được ngay; sau đó chờ hạ tầng.
- Đang chờ: (1) repo `ubnd`: client OIDC `qlld`, scope + claim, bật `OIDC_ENABLED` (phiếu `20261212-XD-qlld-client-oidc.md` ở repo đó); (2) 👤 Supabase (chạy migration, đặt mật khẩu `qlld_app`) và secret `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `DATABASE_URL`; (3) 👤 bảo vệ nhánh `main`; (4) 👤 tên nhóm công việc, loại biến động, mẫu biểu TT 01/2022, định nghĩa lao động nước ngoài, ngưỡng NTM; (5) 👤 ảnh/video giới thiệu; (6) 👤 khoá ký Android + hồ sơ Google Play.
- PR #2 (Dependabot, TypeScript 7, MAJOR) chưa xử lý.
