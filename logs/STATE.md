# STATE - qlld

- Phase 0-7 đã gộp vào `main` (PR #3, #9). CHƯA triển khai production: Environment `production` chưa có secret, workflow Triển khai đang đỏ vì lý do đó.
- Phase 8 ĐANG LÀM (12/12/2026): phần làm được ở cục bộ đã xong (PR #10, #11, #12 và nhánh `p8-ra-bao-mat`). 140 test xanh; 25 + 7 bước trình duyệt đạt ở cục bộ. CHƯA thử trên Worker, Supabase, IdP thật, và chưa thử vỏ Android trên thiết bị.
- Hồ sơ duyệt: #9 được gộp khi chưa đọc đủ diff; đã rà bù ở Phase 8, nay phủ nốt `TrangChu`, `DanhSachDoiTuong`, `BaoCao`, `KiemTra`, `tools`. Cổng quét dữ liệu cá nhân từng bỏ lọt mọi tệp tên có dấu, đã sửa; quét lại toàn lịch sử: sạch.
- Kiểm hạ tầng 12/12/2026: Environment `production` 0 secret; `qlld.xanuicam.vn` chưa có DNS; phiếu OIDC còn MỞ, `main` của `ubnd` chưa có client `qlld`; không thấy dấu hiệu có Supabase cho qlld.
- Rà bảo mật trên mã nguồn: `docs/RA-BAO-MAT.md`. Thử vỏ Android bị chặn ở máy này vì máy ảo cần quyền `/dev/kvm`: 👤 chạy `sudo usermod -aG kvm tsumind` rồi khởi động lại WSL, hoặc cắm điện thoại. Đã biết: xuất Excel và in không chạy trong vỏ Capacitor, phải sửa trước khi phát hành Android.
- Bước tiếp: vỏ Android và `qlld.xanuicam.vn` đều cần hạ tầng bên dưới. Có hạ tầng thì làm các mục `[ ]` còn lại của Phase 8 rồi Phase 9.
- Đang chờ: (1) repo `ubnd`: client OIDC `qlld`, scope + claim, bật `OIDC_ENABLED` (phiếu `20261212-XD-qlld-client-oidc.md` ở repo đó); (2) 👤 Supabase (chạy migration, đặt mật khẩu `qlld_app`) và secret `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `DATABASE_URL`; (3) 👤 bảo vệ nhánh `main`; (4) 👤 tên nhóm công việc, loại biến động, mẫu biểu TT 01/2022, định nghĩa lao động nước ngoài, ngưỡng NTM; (5) 👤 ảnh/video giới thiệu; (6) 👤 khoá ký Android + hồ sơ Google Play.
- PR #2 (TypeScript 7) đã đóng: `typescript-eslint` 8.75 chưa hỗ trợ; nâng cấp khi có bản tương thích.
