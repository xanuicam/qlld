# STATE - qlld

- Phase 0-6 XONG (12/12/2026). Phase 6: trang chủ (đồng hồ, lịch tháng/năm, số liệu + biểu đồ cột một hue có bảng thay thế, khu ảnh/video đọc từ `gioi-thieu.json`), `/api/thong-ke/trang-chu` có ETag/304 + thăm dò 60 giây (ADR-0003), logo/favicon tạm, CSP chặt qua `_headers`, Worker phục vụ cả giao diện tĩnh, workflow `trien-khai.yml` (ghim SHA, Environment production). 96 test xanh.
- Bước tiếp: Phase 7 (PWA offline-first + vỏ Android). Theo ADR-0002 chọn vỏ Android; ký khoá do chủ dự án giữ, KHÔNG tạo/xoay khoá ký; thử bằng adb cần thiết bị/emulator.
- Việc chờ chủ dự án 👤: (1) gộp PR theo thứ tự #3, #4, #5, PR Phase 5, PR Phase 6 (xếp chồng); (2) bảo vệ nhánh main; (3) client OIDC + Supabase + secret Worker + Environment production; (4) tên chính thức nhóm công việc + loại biến động; (5) mẫu biểu TT 01/2022, định nghĩa lao động nước ngoài, ngưỡng NTM; (6) ảnh/video giới thiệu.
