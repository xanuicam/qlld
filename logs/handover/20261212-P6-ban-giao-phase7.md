# Phiếu bàn giao P6 -> P7 (12/12/2026)

Nhánh `p6-giao-dien` (xếp trên `p5-bao-cao`).

Đã làm: `apps/web/src/trang-chu/*` (TrangChu, lich.ts có test), `apps/api/src/thong-ke.ts` + `bao-cao-sql.ts` (đoạn SQL dùng chung), `public/{logo,favicon}.svg,gioi-thieu.json,_headers`, `apps/api/wrangler.toml` (assets + custom domain), `.github/workflows/trien-khai.yml`, `docs/ADR/0003-*`, `docs/TRIEN-KHAI.md`.

Cho Phase 7:

- Service worker phải tôn trọng CSP (`script-src 'self'`): đặt `sw.js` cùng nguồn gốc; thêm `manifest-src 'self'` đã có. Không cache `/api/*` có dữ liệu cá nhân trong cache chia sẻ; offline-first chỉ cho hàng đợi ghi (IndexedDB) + vỏ ứng dụng; CSRF token chỉ ở bộ nhớ nên sau tải lại phải đăng nhập lại để lấy token mới.
- Xung đột đồng bộ: dùng `sua_luc` làm phiên bản; quy tắc rõ (máy chủ thắng với trường đã đổi, trả báo cáo xung đột).
- Vỏ Android: ADR-0002; không đưa khoá ký vào repo; hồ sơ Google Play điền đúng (không có AI sinh nội dung ở tính năng ứng dụng).
