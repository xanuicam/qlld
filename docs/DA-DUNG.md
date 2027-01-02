# Hệ đã dừng

4.687 hộ đã chuyển sang `dancu`, đối chiếu khớp 02/01/2027: 3.977 hộ chép bằng công cụ của `dancu`, 710 hộ An Hòa lấy từ hệ An Hòa cũ.
Kỳ nhập liệu ở đây đã khoá từ 31/12/2026.

## Đang chạy thế nào

Biến `CHUYEN_HUONG` ở `apps/api/wrangler.toml` bật chế độ dừng:

- Mở trang bất kỳ: 302 sang `https://dancu.xanuicam.vn/`, không kèm đường dẫn hay tham số.
- API: 410 `da_dung`. Không chuyển tiếp thao tác ghi.
- `/sw.js`: bản tự gỡ, xoá vỏ ứng dụng đã lưu. Thao tác ngoại tuyến chưa gửi vẫn nằm trên máy người dùng.
- `/phien-ban.json`: báo bản khác để trang đang mở tải lại.
- Lịch dọn dữ liệu quá hạn hằng đêm vẫn chạy cho tới khi bỏ schema `qlld`.

## Mở lại

1. Xoá dòng `CHUYEN_HUONG`, gộp vào `main` (CI xanh thì tự triển khai).
2. Cần ghi dữ liệu thì mở lại kỳ nhập liệu. Dữ liệu sửa ở đây sau ngày chuyển không tự sang `dancu`.

Chỉ mở lại được khi schema `qlld` và client OIDC `qlld` ở `ubnd` còn.
