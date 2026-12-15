# Bảo vệ dữ liệu cá nhân - DỰ THẢO để chủ dự án và UBND xã quyết định

Trạng thái: dự thảo kỹ thuật (12/12/2026), chưa được người có thẩm quyền duyệt. Tài liệu này không thay cho ý kiến pháp lý. Trước khi dùng, đối chiếu với Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 và các văn bản hướng dẫn hiện hành.

## 1. Bên xử lý

- Bên kiểm soát dữ liệu: UBND xã Núi Cấm (đề xuất).
- Bên xử lý: hạ tầng Cloudflare (Worker, chỉ chuyển tiếp) và Supabase (lưu CSDL).
- Bên phát triển: chủ dự án.

## 2. Dữ liệu được xử lý (theo lược đồ `packages/db/src/migrations`)

| Nhóm           | Trường                                                                                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hộ gia đình    | mã hộ, số sổ, loại hộ, họ tên chủ hộ, địa chỉ, ấp, loại biến động                                                                                                                 |
| Thành viên     | họ tên, giới tính, ngày sinh, trình độ học vấn, chuyên môn kỹ thuật, ngành, nhóm nghề, tình trạng việc làm, lý do không hoạt động kinh tế, làm việc ở nước ngoài và nước làm việc |
| Cán bộ sử dụng | mã người dùng từ `id.xanuicam.vn`, vai trò, địa bàn; nhật ký thao tác (thời điểm, giá trị trước và sau)                                                                           |

Ngoài các bảng trên:

- Bảng `yeu_cau_da_xu_ly` giữ phản hồi của thao tác ghi (có dữ liệu cá nhân) trong 30 ngày, để chống gửi trùng.
- Trên thiết bị cán bộ: hàng đợi ngoại tuyến (IndexedDB) giữ thay đổi chưa đồng bộ, xoá khi gửi xong hoặc khi đăng xuất. Trên Android, tệp Excel tải về nằm trong thư mục của ứng dụng và bị xoá khi đăng xuất hoặc gỡ ứng dụng.

- Vị trí thiết bị của cán bộ (ADR-0005): gửi kèm mỗi yêu cầu để kiểm có ở trong xã, máy chủ kiểm xong bỏ ngay, **không lưu** vào CSDL hay log. Thao tác nhập khi ngoại tuyến giữ vị trí lúc nhập trong hàng đợi trên máy, xoá cùng hàng đợi. Khi tải Excel trên ứng dụng Android, vị trí nằm trong yêu cầu tải mà trình tải của hệ điều hành giữ trên máy. Để đo vị trí, trình duyệt/hệ điều hành có thể dùng dịch vụ định vị của nhà cung cấp (vd. Google): theo thiết lập của máy, ngoài hệ thống này.

Hệ thống **không** thu số định danh cá nhân, số điện thoại, ảnh hay dữ liệu sinh trắc.
"Tình trạng việc làm" và "làm việc ở nước ngoài" cần được xem xét có thuộc nhóm dữ liệu nhạy cảm theo Luật hay không.

## 2a. Mục đích và căn cứ

- **Mục đích:** thu thập, cập nhật thông tin cung - cầu lao động theo Thông tư 01/2022/TT-BLĐTBXH; tổng hợp báo cáo; theo dõi chỉ tiêu lao động trong bộ tiêu chí nông thôn mới.
- **Mục đích dùng vị trí cán bộ:** chỉ để giới hạn truy cập trong xã và vùng 5 km quanh ranh xã; không dùng theo dõi, chấm công. ☐ Thông báo cho cán bộ trước khi dùng.
- **Căn cứ đề xuất:** thực hiện nhiệm vụ của cơ quan nhà nước theo quy định của pháp luật. Cần xác định điều khoản cụ thể của Luật 91/2025/QH15 cho phép xử lý không cần sự đồng ý trong trường hợp này.
- ☐ Chủ dự án/UBND chốt căn cứ.

## 3. Nơi lưu và chuyển dữ liệu ra nước ngoài

- **Vị trí CSDL:** CHƯA XÁC ĐỊNH. Xem vùng (Region) của project Supabase UBND ở Project Settings › General. Project Supabase luôn đặt ngoài Việt Nam (ví dụ vùng Singapore `ap-southeast-1`), nên nhiều khả năng dữ liệu được lưu ngoài Việt Nam.
- **Cloudflare:** Worker xử lý yêu cầu tại điểm biên gần người dùng và không lưu dữ liệu.
- ☐ Lập hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài theo Luật, **hoặc** chuyển CSDL về máy chủ đặt tại Việt Nam.
- **Nếu chuyển CSDL:** mã nguồn chỉ cần một chuỗi kết nối Postgres có TLS, nên đổi nơi lưu không phải sửa mã.

## 4. Thời hạn lưu giữ (cần quyết định)

Hiện trạng: bản ghi xoá mềm, nhật ký (gồm giá trị trước và sau), phiên đăng nhập hết hạn được dọn sau 1 ngày. Hai mục đầu được giữ **vô thời hạn**.

Đề xuất, chọn hoặc sửa:

- Dữ liệu từng kỳ: giữ theo thời hạn lưu trữ hồ sơ báo cáo lao động của xã (☐ số năm).
- Bản ghi đã xoá mềm: xoá hẳn sau ☐ 90 ngày.
- Nhật ký: giữ ☐ 5 năm. Sau đó chỉ giữ thời điểm và loại thao tác, bỏ giá trị trước và sau.

Khi chốt, agent thêm tác vụ dọn định kỳ. Nhật ký hiện bị khoá bất biến bằng trigger, nên việc dọn phải dùng một vai trò quản trị riêng.

## 5. Quyền của người có dữ liệu

- **Xem, sửa:** cán bộ có quyền `sua` sửa trực tiếp; mọi thay đổi đều ghi nhật ký.
- **Xoá:** cán bộ quản lý xoá mềm. Xoá hẳn hiện chưa có giao diện: làm thủ công trong CSDL và ghi biên bản.
- **Đầu mối:** ☐ ghi tên cán bộ đầu mối tiếp nhận yêu cầu, cùng thời hạn trả lời.

## 6. Sự cố

- **Dấu hiệu:** xuất Excel bất thường (xem nhật ký `xuat_xlsx`, `xem_so_thon`), đăng nhập lạ ở `id.xanuicam.vn`, lộ chuỗi kết nối.
- **Xử lý ngay:**
  - đổi mật khẩu vai trò `qlld_app` bằng `tao-ket-noi-db.mjs` (xoá `qlld-supabase.env` trước), rồi `nap-secret.sh worker`;
  - thu hồi token Cloudflare;
  - huỷ mọi phiên: `delete from qlld.phien;`.
- **Thông báo:** báo cơ quan có thẩm quyền trong thời hạn Luật quy định. Nghị định 13/2023 trước đây quy định 72 giờ; cần đối chiếu Luật 91/2025.
- ☐ Ghi đầu mối liên hệ và mẫu thông báo.

## 7. Thông báo cho người dân (mẫu ngắn, để niêm yết)

> UBND xã Núi Cấm thu thập họ tên, giới tính, ngày sinh, trình độ học vấn, chuyên môn và tình trạng việc làm của thành viên hộ gia đình để thực hiện thống kê cung - cầu lao động theo Thông tư 01/2022/TT-BLĐTBXH. Dữ liệu chỉ cán bộ được phân công theo địa bàn truy cập, mọi thao tác đều được ghi lại. Người dân có quyền yêu cầu xem, sửa thông tin của mình tại ☐ (bộ phận/cán bộ). Thời hạn lưu giữ: ☐.
