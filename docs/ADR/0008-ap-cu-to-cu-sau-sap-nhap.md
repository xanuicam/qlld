# ADR-0008 - Ghi ấp cũ, tổ cũ của từng hộ sau sáp nhập xã

Trạng thái: Chấp nhận (21/12/2026; chủ dự án uỷ quyền chọn phương án, chốt: chỉ dùng dữ liệu "Quản lý Hộ gia đình", hộ không có
tổ thì để trống, tạm theo hiện trạng gộp đã biết, bảng tổ của ấp tách đôi gửi sau).

## Bối cảnh

Xã Núi Cấm (01/7/2025) gộp xã An Hảo và xã Tân Lập. 12 ấp cũ thành 7 ấp mới:

| Ấp cũ (xã cũ)             | Ấp mới                                                   |
| ------------------------- | -------------------------------------------------------- |
| An Hòa (An Hảo)           | An Hòa (giữ nguyên)                                      |
| An Thạnh, Tà Lọt (An Hảo) | An Thạnh                                                 |
| An Lợi, An Đông (An Hảo)  | An Lợi                                                   |
| Thiên Tuế (An Hảo)        | Thiên Tuế                                                |
| Vồ Đầu (An Hảo)           | Vồ Đầu                                                   |
| Vồ Bà (An Hảo)            | một phần Vồ Đầu, một phần Thiên Tuế                      |
| Rau Tần (An Hảo)          | đã nhập hết vào Vồ Bà trước 01/7/2025, nên đi theo Vồ Bà |
| Tân Thành (Tân Lập)       | Tân Thành                                                |
| Tân Định (Tân Lập)        | Tân Định                                                 |
| Tân An (Tân Lập)          | một phần Tân Thành, một phần Tân Định                    |

Dữ liệu nguồn (xuất từ hệ thống cũ, 12 tệp theo ấp cũ, 4.687 hộ): mã hộ đánh số riêng trong từng ấp cũ (1.002 mã trùng giữa các
ấp); "Số sổ" là quyển sổ (~50 hộ), không phải tổ; tổ chỉ nằm trong chữ của địa chỉ, ~41% hộ không ghi; 70 hộ không có số sổ. Tệp
"Nhân khẩu" đi kèm là bản sao tệp hộ nên không dùng. Cán bộ cần đối chiếu theo ấp cũ, tổ cũ (sổ giấy, hiểu biết địa bàn) trong khi
số liệu chính thức và phân quyền theo ấp mới.

## Quyết định

1. Danh mục `qlld.ap_cu` (12 ấp: mã, tên, xã cũ, mảng `ap_moi` các ấp mới có thể về, ghi chú). Một phần tử = gộp toàn bộ; hai phần
   tử = ấp bị tách.
2. Bảng `qlld.to_cu` (ấp cũ, số tổ, ấp mới): bảng tổ của ấp bị tách, chủ dự án cung cấp sau; có dòng thì hộ của tổ đó tự về đúng ấp mới.
3. Hộ thêm `ap_cu` (null = hộ mới lập sau sáp nhập), `to_cu` (số tổ cũ, null = chưa biết), `so_khau_so` (số khẩu ghi trong sổ nguồn,
   để đối chiếu với số thành viên đã nhập). `so_so` cho phép trống.
4. Địa bàn (`dia_ban`) vẫn là ấp mới - phân quyền, báo cáo chính thức và `id.xanuicam.vn` không đổi. Riêng hộ của ấp bị tách mà
   chưa biết về ấp nào thì tạm để ở cấp xã ("chưa xác định ấp mới"): chỉ cán bộ cấp xã thấy và chuyển về ấp đúng (thao tác chuyển hộ
   có sẵn, có nhật ký). Không đoán.
5. Mã hộ giữ nguyên mã gốc để đối chiếu sổ; không trùng trong phạm vi (ấp mới, ấp cũ, kỳ). Lọc "trùng mã" xét theo cùng phạm vi đó.
6. Ràng buộc nhất quán do máy chủ kiểm: có `ap_cu` thì `dia_ban` phải là một ấp trong `ap_moi` của nó (hoặc cấp xã khi ấp cũ bị
   tách); không có `ap_cu` thì `dia_ban` phải là ấp.
7. Giao diện luôn hiện cả hai: "Ấp mới · (ấp cũ, tổ)"; lọc theo ấp cũ, tổ, "chưa có tổ", "chưa xác định ấp mới"; biểu mẫu chọn ấp
   cũ + tổ, ấp mới tự điền (ấp bị tách thì chọn trong hai ấp). Báo cáo thêm bảng tổng hợp theo ấp cũ, tổ để đối chiếu.
8. Nhập dữ liệu: công cụ `tools/nhap-du-lieu/` đọc thẳng tệp xlsx (bộ đọc tối giản, không thêm thư viện), tách tổ từ địa chỉ, chạy
   thử in báo cáo trước, ghi một giao dịch kèm nhật ký. Dữ liệu nguồn không vào repo. Loại biến động nguồn "Biến động khác" thành
   `khac`; "Cập nhật", "Thêm mới thành viên" là trạng thái sửa của hệ thống cũ, không phải biến động hộ, nên bỏ.

## Phương án đã loại

- Thêm ấp cũ vào cây địa bàn (`an-giang/nui-cam/<ấp cũ>`): lẫn với ấp mới trong phân quyền và báo cáo chính thức, phải sửa cả `ubnd`.
- Đánh lại mã hộ theo ấp mới khi nhập: mất khả năng đối chiếu sổ giấy (vẫn làm được sau bằng thao tác "đánh lại mã hộ" sẵn có).
- Gán tạm hộ ấp bị tách vào một ấp mới: sai địa bàn, cán bộ ấp khác xem được dữ liệu không thuộc mình.

## Hệ quả

- Migration 0009 (chủ dự án chạy trên Supabase như 0008). Số khẩu hiển thị hai số: thành viên đã nhập / theo sổ.
- Có bảng tổ của ấp bị tách thì nạp vào `qlld.to_cu` rồi chuyển các hộ đang ở cấp xã theo bảng.
