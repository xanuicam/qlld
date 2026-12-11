# STATE - qlld

- Phase 0-4 XONG (12/12/2026). Phase 4: schema/luật `packages/shared/src/doi-tuong.ts` (9 luật + ràng buộc ghi + `apDungSuaTheoLuat`), API `/api/doi-tuong`, `/api/kiem-tra` (tổng hợp, danh sách theo luật, sửa hàng loạt có xác nhận), `/api/bien-dong` (chuyển hộ, sáp nhập thôn, đánh lại mã hộ, cập nhật số sổ; giao dịch + nhật ký); web: danh sách đối tượng, kiểm tra lỗi, menu. 68 test xanh (có đối chiếu SQL với hàm JS trên 384 tổ hợp).
- Bước tiếp: Phase 5 (Báo cáo + xuất dữ liệu): danh sách có việc làm/thất nghiệp/không HĐKT/lao động nước ngoài, biểu tổng hợp, xuất Excel/PDF theo mẫu TT 01/2022. Lưu ý: chưa có mẫu biểu chính thức và chưa có trường "lao động nước ngoài" - xem phiếu P4.
- Việc chờ chủ dự án 👤: (1) gộp PR theo thứ tự #3 (Phase 2), Phase 3, Phase 4 (xếp chồng); (2) bảo vệ nhánh main; (3) client OIDC + Supabase + secret Worker; (4) tên chính thức nhóm công việc + loại biến động; (5) mẫu biểu báo cáo TT 01/2022 (Excel) và định nghĩa "lao động nước ngoài".
