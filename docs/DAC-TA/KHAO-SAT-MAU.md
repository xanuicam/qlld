# Khảo sát hệ thống mẫu (12/12/2026) - chỉ cấu trúc, KHÔNG dữ liệu thật

Nguồn: hệ thống nhập tin cung - cầu lao động theo Thông tư 01/2022 (DNN/ASP.NET WebForms, postback). Tài khoản cấp huyện.

## Bố cục

Thanh trên (tên hệ thống, giờ, đơn vị, ảnh đại diện, đổi mật khẩu, đăng xuất) · menu trái 2 nhóm · trang chủ hiện đồng hồ.

## Menu

1. CSDL cung lao động: Quản lý hộ gia đình · Quản lý đối tượng · Kiểm tra dữ liệu lỗi
2. Báo cáo CSDL cung LĐ: Danh sách có việc làm · thất nghiệp · không hoạt động kinh tế (HĐKT) · LĐ làm việc ở nước ngoài ·
   Chỉ tiêu nông thôn mới · Thống kê thị trường LĐ (cũ, 2024) · Chi tiết thị trường LĐ · Biểu tổng hợp có sẵn · Biểu tổng hợp
   tuỳ biến · Tổng hợp biến động · Kho báo cáo tổng hợp · LĐ ngoại tỉnh theo khu vực/nơi làm việc, theo ngành, theo nhóm tuổi

## Quản lý hộ gia đình

- Tiêu đề hiện tổng số hộ và số khẩu; "Kỳ nhập liệu năm N".
- Bộ lọc nối tầng: Tỉnh > Huyện > Phường/Xã > Thôn/Khóm/Tổ; Số sổ (01-30); Loại hộ (HK, KT3); ô tìm (mã hộ, tên chủ hộ); tích "Trùng lặp mã hộ".
- Nút: Tìm kiếm · Xuất dữ liệu · Xuất sổ cấp Thôn · Sáp nhập toàn Thôn/tổ · Xoá hộ (chọn nhiều).
- Bảng: chọn, sửa, số sổ, mã hộ, họ tên chủ hộ, địa chỉ, số khẩu, loại hộ, loại biến động. Phân trang 35 dòng.
- Form sửa hộ: danh sách hộ cùng thôn bên trái, thông tin hộ (chủ hộ, địa chỉ, địa bàn, loại hộ, số sổ); phím F7 Quay lại, F8 Lưu, F9 Thêm thành viên, F10 Thêm hộ mới.

## Quản lý đối tượng (nhân khẩu)

Lọc như hộ + tìm mã/họ tên đối tượng; Xuất dữ liệu; Thêm mới; Sáp nhập hộ sang địa bàn khác; Chuyển hộ sang địa bàn khác;
Đánh lại mã hộ cho thôn; Cập nhật số sổ hàng loạt.

## Kiểm tra dữ liệu lỗi - 9 loại

1 thiếu trình độ học vấn · 2 thiếu CMKT · 3 thiếu ngành nghề · 4 vừa có việc làm vừa thất nghiệp · 5 vừa có việc làm vừa không HĐKT ·
6 vừa thất nghiệp vừa không HĐKT · 7 không VL, không TN, không HĐKT · 8 chưa tốt nghiệp 12 nhưng có trình độ từ trung cấp · 9 chưa có giới tính.
Mỗi loại có thao tác sửa hàng loạt cho các dòng đã chọn; chọn số dòng/trang 35-200.

## Danh mục mã (giữ nguyên mã để tương thích báo cáo)

- Trình độ học vấn: 415 Chưa xong Tiểu học · 416 Tiểu học · 417 THCS · 418 THPT
- CMKT: 5101 Chưa qua đào tạo · 5102 CNKT không bằng · 5103 Chứng chỉ <3 tháng · 5104 Sơ cấp · 5106 TC nghề · 5107 Trung cấp · 5108 CĐ nghề · 5109 Cao đẳng · 5110 Đại học · 5111 Trên đại học
- Ngành: NN (nông-lâm-thuỷ sản) · CNXD (công nghiệp, xây dựng) · TMDV (thương mại, dịch vụ)
- Nhóm công việc: mã 6100, 611-619, 621-624, 631-634, 641-642, 651-652, 661, 671 ... (lấy đủ danh mục ở Phase 3)
- Loại thất nghiệp: 01 đã từng làm việc · 02 chưa từng làm việc
- Lý do không tham gia HĐKT: 1201 nội trợ · 1202 đi học · 1203 khuyết tật · 112 nghỉ hưu · 1204 khác
- Loại hộ: HK, KT3 · Số sổ: 01-30

## Điểm yếu của mẫu cần vượt qua

Postback toàn trang, chạy HTTP không mã hoá, thông báo lỗi nghèo ("gặp lỗi: 15"), lọc chậm, giao diện không thích ứng điện thoại,
xoá hàng loạt không có khôi phục/nhật ký, trang báo cáo trống khi lỗi.

## Chưa khảo sát (Phase 5 bổ sung khi cần, hỏi chủ dự án)

Form thêm/sửa chi tiết thành viên và từng biểu báo cáo (cần người dùng mở giúp hoặc cung cấp mẫu Excel).
