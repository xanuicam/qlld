# Nhật ký thay đổi - Hệ thống Quản lý Lao động xã Núi Cấm

Phiên bản theo khuôn `YY.M.DDNN` (bộ quy ước TsuMIND, `VERSIONING.md` mục 2). Thẻ git `v<phiên bản>`.

## Chưa phát hành

- Hệ thống dừng hoạt động: địa chỉ `qlld.xanuicam.vn` chuyển sang `dancu.xanuicam.vn`.
- Thêm điều kiện sử dụng (`LICENSE`, bảo lưu mọi quyền) và chính sách báo lỗ hổng (`SECURITY.md`).

## 26.12.2201 - 22/12/2026

- Ứng dụng Android không còn xin quyền vị trí.
- Có phiên bản mới thì hiện hộp thoại bắt buộc cập nhật: giao diện tải lại ngay, ứng dụng Android cũ được hướng dẫn tải bản mới.
- Địa chỉ thường trú của hộ hiển thị thống nhất "Tổ, ấp, xã Núi Cấm, tỉnh An Giang", tự dựng từ tổ, ấp; không nhập tay.
- Họ tên chủ hộ, thành viên viết hoa chữ đầu mỗi từ; danh sách hộ có bộ lọc "Họ tên cần xem lại".
- Màn Giới thiệu chỉ còn thông tin hệ thống, phiên bản và đơn vị vận hành.
- Bỏ kiểm vị trí GPS; trang tải ứng dụng gọn lại, không còn liên kết từ trang chủ.
- Trang `qlld.xanuicam.vn/tai-ung-dung` để tải và cài ứng dụng Android (tệp `.apk`).
- Dữ liệu 4.687 hộ của 12 ấp cũ đã nhập vào hệ thống; hộ ghi rõ ấp cũ, tổ sau sáp nhập; báo cáo "Hộ theo ấp cũ, tổ".

## 26.12.1601 - 16/12/2026

Bản phát hành đầu tiên, chạy tại `https://qlld.xanuicam.vn`.

- Đăng nhập bằng tài khoản UBND xã qua `id.xanuicam.vn`. Vai trò và địa bàn (xã hoặc từng ấp) do quản trị gán ở `quantri.xanuicam.vn`;
  mỗi người chỉ xem và sửa được dữ liệu trong địa bàn được giao.
- Quản lý hộ gia đình và nhân khẩu: tình trạng việc làm, nhóm công việc, trình độ, biến động hộ; sáp nhập, chuyển hộ giữa các ấp;
  xoá mềm và khôi phục.
- Kiểm tra dữ liệu lỗi, nêu từng lỗi kèm đường dẫn tới hộ cần sửa.
- Danh sách người có việc làm, thất nghiệp, không tham gia hoạt động kinh tế; biểu tổng hợp, tổng hợp biến động, chỉ tiêu nông thôn
  mới, sổ cấp thôn; xuất Excel (kể cả danh sách lớn) và in hoặc lưu PDF.
- Chạy được trên máy tính, điện thoại (cài như ứng dụng) và ứng dụng Android; giao diện điện thoại có thanh điều hướng dưới, nút Quay
  lại lùi đúng màn, nhập liệu khi mất mạng rồi tự đồng bộ.
- Chỉ dùng được khi đang ở trong xã Núi Cấm hoặc vùng 5 km quanh ranh xã (kiểm bằng định vị của thiết bị, không lưu toạ độ).
- Bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15: màn Giới thiệu nêu nơi lưu, thời hạn lưu giữ và đầu mối liên hệ; dữ liệu quá thời hạn
  lưu giữ tự dọn mỗi đêm.

Chưa có trong bản này:

- Gỡ quyền ở `id.xanuicam.vn` chưa đăng xuất ngay khỏi hệ thống (phiên cũ còn dùng được tới 8 giờ). Phía hệ thống đã sẵn sàng, chờ
  `id.xanuicam.vn` gửi tín hiệu thu hồi. Chưa nên gán quyền cho cán bộ thật trước khi việc này xong.
- Biểu xuất theo cấu trúc chung, chưa khớp từng cột với mẫu chính thức Thông tư 01/2022/TT-BLĐTBXH; tên nhóm công việc còn tạm.
- Ứng dụng Android chưa lên Google Play (chờ khoá ký và hồ sơ cửa hàng của chủ dự án).
