# Phiếu bàn giao P5 -> P6 (12/12/2026)

Nhánh `p5-bao-cao` (xếp trên `p4-doi-tuong`).

Đã làm: migration `0004_lao_dong_nuoc_ngoai.sql`; `shared/tuoi-lao-dong.ts`; `api/bao-cao.ts`, `xlsx.ts`; `web/bao-cao/*`; mở rộng `doi-tuong.ts` (hai trường nước ngoài + ràng buộc).

Quyết định đáng nhớ:

- Excel dựng phía server để quyền theo địa bàn ở API (JSON cần `xem`, Excel cần `xuat` = quan_ly); mọi lần xuất ghi `nhat_ky` (`bang='bao_cao'`, `xuat_xlsx`) vì dữ liệu cá nhân rời hệ thống. Ô chuỗi dùng `inlineStr` nên chuỗi bắt đầu bằng `=` không bị coi là công thức.
- PDF = in của trình duyệt (CSS `@media print`, A4 ngang): đúng tiếng Việt, không nhúng font vào Worker (giới hạn 3 MB; bản build hiện 917 KiB, gzip 157 KiB).
- Tuổi lao động tính tại 31/12 của kỳ, cùng một công thức ở TS và SQL; nguồn duy nhất của trần tuổi là `tuoiNghiHuuToiDaThang`.
- Biểu tuỳ biến: chiều nhóm là bảng whitelist biểu thức SQL cố định, client chỉ gửi khoá.
- Chỉ tiêu NTM chỉ trả tỷ lệ tính được, KHÔNG tự đặt ngưỡng đạt.
- Postgres từ chối tham số không được dùng trong câu lệnh: truyền đúng số tham số (xem AKB).

Phase 6: làm phần giao diện/trang chủ trước; deploy thật cần `--kiem` + token Cloudflare UBND (xem `tai-khoan-may.tsv`/quy tắc token tầng 2 cho dự án khách `ubnd*`).
