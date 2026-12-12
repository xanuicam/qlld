# Phiếu bàn giao P4 -> P5 (12/12/2026)

Nhánh `p4-doi-tuong` (xếp trên `p3-ho-gia-dinh`).

Đã làm: `shared/doi-tuong.ts`; `api/doi-tuong.ts`, `kiem-tra.ts`, `bien-dong.ts`, `nhat-ky.ts` (dùng chung), `thu-nghiem.ts` (tiện ích test); `web/kiem-tra/KiemTra.tsx`, `web/doi-tuong/DanhSachDoiTuong.tsx`, menu ở `App.tsx`.

Quyết định đáng nhớ:

- Luật 3 (thiếu ngành nghề) chỉ áp cho đối tượng CÓ việc làm (giả định hợp lý từ khảo sát; đổi ở `CHECK[3]` + `LUAT_SQL[3]`, test đối chiếu sẽ bắt lệch).
- Luật 8: "từ trung cấp" = mã CMKT 5106-5111; không báo khi chưa có học vấn (đã là luật 1).
- Ràng buộc khi ghi chỉ cấm trạng thái lao động xung đột (luật 4-6) và trường phụ thuộc sai chỗ; luật 1,2,3,7,8,9 cho nhập dở rồi bị đánh dấu ở kiểm tra.
- Bản ghi con xét quyền theo địa bàn hộ cha; ngoài phạm vi trả 404. Thao tác lô (chuyển, số sổ, đánh lại mã) cần vai trò quan_ly (`sap_nhap`), hoàn tác cả lô khi có một hộ lỗi.
- Sáp nhập thôn chỉ chuyển hộ (giữ bản ghi địa bàn nguồn); trùng mã hộ bị chặn - phải đánh lại mã trước.
- Sửa hàng loạt chỉ nhận trường được phép theo luật (`TRUONG_SUA_THEO_LUAT`) và chỉ khi kết quả hết đúng luật đó.

Phase 5 cần hỏi chủ dự án: mẫu Excel/PDF chính thức của Thông tư 01/2022/TT-BLĐTBXH; định nghĩa và nguồn dữ liệu "lao động nước ngoài" (CSDL chưa có trường); danh sách chỉ tiêu nông thôn mới. Nếu chưa có, làm biểu theo cấu trúc phổ biến và ghi rõ giả định.
