# Bảo vệ dữ liệu cá nhân - DỰ THẢO để chủ dự án và UBND xã quyết định

Trạng thái: các mục đã chốt ngày 16/12/2026 (chủ dự án uỷ quyền chọn phương án, chỉ định đầu mối). Căn cứ đối chiếu Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (hiệu lực 01/01/2026). Tài liệu không thay cho ý kiến pháp lý; khi Chính phủ ban hành danh mục dữ liệu nhạy cảm và thời hạn trả lời yêu cầu, rà lại mục 2 và 5.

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
"Tình trạng việc làm" và "làm việc ở nước ngoài": Luật giao Chính phủ ban hành danh mục dữ liệu nhạy cảm (Điều 2 khoản 3). Hệ thống **xử lý như dữ liệu nhạy cảm** để an toàn: chỉ cán bộ được giao địa bàn xem, ghi nhật ký mọi lần xem sổ ấp và xuất Excel, giới hạn tần suất xuất, giới hạn vị trí trong xã.

## 2a. Mục đích và căn cứ

- **Mục đích:** thu thập, cập nhật thông tin cung - cầu lao động theo Thông tư 01/2022/TT-BLĐTBXH; tổng hợp báo cáo; theo dõi chỉ tiêu lao động trong bộ tiêu chí nông thôn mới.
- **Mục đích dùng vị trí cán bộ:** chỉ để giới hạn truy cập trong xã và vùng 5 km quanh ranh xã; không dùng theo dõi, chấm công. Cán bộ được báo trước: hộp hỏi quyền của máy, màn **Thêm › Vị trí và quyền** giải thích mục đích và việc máy chủ không lưu vị trí; khi giao tài khoản, Văn phòng phổ biến điều này cho cán bộ.
- **Căn cứ:** Luật 91/2025/QH15 **Điều 19 khoản 1 điểm c** - xử lý không cần sự đồng ý để "phục vụ hoạt động của cơ quan nhà nước, hoạt động quản lý nhà nước theo quy định của pháp luật"; nhiệm vụ thu thập thông tin cung - cầu lao động theo Thông tư 01/2022/TT-BLĐTBXH.
- **⏰ Trước 15/01/2027 phải đổi căn cứ:** Thông tư 31/2026/TT-BNV (20/11/2026) bãi bỏ toàn bộ Thông tư 01/2022/TT-BLĐTBXH từ ngày 15/01/2027 ([Cổng TTĐT Chính phủ](https://xaydungchinhsach.chinhphu.vn/bo-noi-vu-bai-bo-33-van-ban-quy-pham-phap-luat-119261125101832027.htm), mục 13). Khung mới là Luật Việc làm 2025 và Nghị định 318/2025/NĐ-CP: người lao động tự đăng ký qua VNeID hoặc vieclam.gov.vn; chưa tìm thấy quy định giao UBND cấp xã thu thập theo hộ. UBND xã cần có văn bản giao nhiệm vụ còn hiệu lực (của tỉnh, hoặc kế hoạch, quyết định của xã) để tiếp tục thu thập sau ngày này; có rồi thì sửa mục 2a và câu thông báo ở mục 7. Chưa có thì dừng nhập mới từ 15/01/2027.
- **Cơ chế giám sát** (Điều 19 khoản 2): phân quyền theo vai trò và địa bàn, nhật ký bất biến mọi thao tác ghi, xem sổ ấp và xuất dữ liệu; đầu mối ở mục 5 rà nhật ký xuất dữ liệu hằng tháng.
- **Đánh giá tác động xử lý:** UBND xã là cơ quan nhà nước có thẩm quyền nên được miễn (Điều 21 khoản 6). Tài liệu này và `THREAT_MODEL.md` vẫn được giữ làm hồ sơ nội bộ.

## 3. Nơi lưu và chuyển dữ liệu ra nước ngoài

- **Vị trí CSDL:** project Supabase của UBND. Supabase không có vùng đặt tại Việt Nam, nên dữ liệu **được lưu ngoài Việt Nam** (vùng cụ thể xem ở Project Settings › General, ghi vào sổ hạ tầng của UBND).
- **Cloudflare:** Worker xử lý yêu cầu tại điểm biên gần người dùng và không lưu dữ liệu.
- **Hồ sơ đánh giá tác động chuyển dữ liệu xuyên biên giới:** được miễn vì đây là việc chuyển của cơ quan nhà nước có thẩm quyền (Điều 20 khoản 6 điểm a). Chọn giữ Supabase: dữ liệu mã hoá khi truyền (TLS kiểm chứng chứng chỉ, ADR-0004) và khi lưu (mặc định của Supabase), chỉ vai trò tối thiểu quyền `qlld_app` truy cập.
- **Khi phải chuyển về Việt Nam** (văn bản hướng dẫn yêu cầu dữ liệu của cơ quan nhà nước lưu trong nước, hoặc UBND có máy chủ đạt chuẩn): đổi chuỗi kết nối của Hyperdrive, không sửa mã.
- **Nếu chuyển CSDL:** mã nguồn chỉ cần một chuỗi kết nối Postgres có TLS, nên đổi nơi lưu không phải sửa mã.

## 4. Thời hạn lưu giữ (đã chốt, tự dọn mỗi đêm)

Luật yêu cầu lưu trong thời gian phù hợp mục đích (Điều 3 khoản 3) và xoá khi hết hạn (Điều 14). Mỗi đêm 02:15 Worker gọi hàm `qlld.don_du_lieu_het_han()` (migration 0008):

| Dữ liệu                         | Thời hạn                                        | Khi hết hạn                                                   |
| ------------------------------- | ----------------------------------------------- | ------------------------------------------------------------- |
| Hộ và người lao động của một kỳ | 5 năm sau năm của kỳ (kỳ 2026 giữ tới hết 2031) | xoá hẳn                                                       |
| Bản ghi đã xoá mềm              | 90 ngày (để khôi phục khi xoá nhầm)             | xoá hẳn                                                       |
| Nhật ký thao tác                | 5 năm; bản ghi bị xoá hẳn thì bỏ ngay           | bỏ giá trị trước/sau, giữ thời điểm, người làm, loại thao tác |
| Phiên đăng nhập                 | 8 giờ                                           | xoá sau 1 ngày                                                |
| Phản hồi chống gửi trùng        | 30 ngày                                         | xoá                                                           |

Báo cáo tổng hợp (số liệu, không có tên người) đã nộp lên cấp trên do văn thư lưu theo chế độ lưu trữ của xã, ngoài hệ thống này. Hàm dọn chạy bằng quyền chủ bảng. Vai trò ứng dụng `qlld_app` không sửa được nhật ký, không tự chọn được ngày xoá mềm (luôn là lúc xoá) và không đổi được kỳ của hộ, nên không dùng hàm dọn để xoá hẳn dữ liệu còn hạn được; chỉ chủ bảng (quản trị CSDL) vượt được các khoá này. Bản xoá mềm chỉ bị xoá hẳn khi nhật ký có đúng lượt xoá đó qua phần mềm; bản xoá mềm không có dòng nhật ký (dấu hiệu sửa CSDL trực tiếp) được giữ lại, đầu mối rà hằng tháng: `select id, da_xoa_luc from qlld.ho h where da_xoa_luc is not null and not exists (select 1 from qlld.nhat_ky n where n.ban_ghi = h.id::text and n.hanh_dong = 'xoa_mem');`. Sau khi chạy migration 0008, kiểm `select has_function_privilege(r, 'qlld.don_du_lieu_het_han()', 'execute') from unnest(array['anon','authenticated','service_role']) r;` đều là `false`.

## 5. Quyền của người có dữ liệu

- **Xem, sửa:** cán bộ có quyền `sua` sửa trực tiếp; mọi thay đổi đều ghi nhật ký.
- **Xoá:** cán bộ quản lý xoá mềm. Xoá hẳn hiện chưa có giao diện: làm thủ công trong CSDL và ghi biên bản.
- **Đầu mối:** Nguyễn Trang Tình Sử - Văn phòng HĐND và UBND xã Núi Cấm. Tiếp nhận yêu cầu xem, sửa, xoá, khiếu nại về dữ liệu cá nhân, trực tiếp tại trụ sở UBND xã.
- **Thời hạn trả lời:** không quá 10 ngày làm việc kể từ ngày nhận yêu cầu (Luật giao Chính phủ quy định chi tiết, Điều 4 khoản 5; văn bản hướng dẫn quy định ngắn hơn thì theo văn bản đó). Không thực hiện được thì trả lời bằng văn bản nêu lý do; với yêu cầu xoá, đó là khi có lý do chính đáng như dữ liệu phải giữ cho báo cáo kỳ chưa khoá (Điều 14 khoản 5).

## 6. Sự cố

- **Dấu hiệu:** xuất Excel bất thường (xem nhật ký `xuat_xlsx`, `xem_so_thon`), đăng nhập lạ ở `id.xanuicam.vn`, lộ chuỗi kết nối.
- **Xử lý ngay:**
  - đổi mật khẩu vai trò `qlld_app` bằng `tao-ket-noi-db.mjs` (xoá `qlld-supabase.env` trước), rồi `nap-secret.sh worker`;
  - thu hồi token Cloudflare;
  - huỷ mọi phiên: `delete from qlld.phien;`.
- **Thông báo:** chậm nhất **72 giờ** kể từ khi phát hiện, gửi cơ quan chuyên trách bảo vệ dữ liệu cá nhân (Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao - A05, Bộ Công an), khi vi phạm có thể gây tổn hại quốc phòng, an ninh quốc gia, trật tự, an toàn xã hội hoặc xâm phạm tính mạng, sức khoẻ, danh dự, nhân phẩm, tài sản của người dân (Điều 23 khoản 1). Hạ tầng (Cloudflare, Supabase) là bên xử lý, báo cho UBND xã.
- **Đầu mối sự cố:** Nguyễn Trang Tình Sử - Văn phòng HĐND và UBND xã Núi Cấm; người phát triển hệ thống hỗ trợ kỹ thuật và lập biên bản.
- **Mẫu thông báo** (điền rồi gửi kèm biên bản):

  > UBND xã Núi Cấm thông báo vi phạm dữ liệu cá nhân trong hệ thống quản lý lao động (qlld.xanuicam.vn). Thời điểm phát hiện: .... Mô tả: .... Loại và số lượng dữ liệu, số người bị ảnh hưởng (ước tính): .... Biện pháp đã thực hiện: .... Đầu mối liên hệ: Nguyễn Trang Tình Sử - Văn phòng HĐND và UBND xã Núi Cấm.

## 7. Thông báo cho người dân (mẫu ngắn, để niêm yết)

> UBND xã Núi Cấm thu thập họ tên, giới tính, ngày sinh, trình độ học vấn, chuyên môn và tình trạng việc làm của thành viên hộ gia đình để thực hiện thống kê cung - cầu lao động theo Thông tư 01/2022/TT-BLĐTBXH. Dữ liệu chỉ cán bộ được phân công theo địa bàn truy cập, mọi thao tác đều được ghi lại. Người dân có quyền yêu cầu xem, sửa thông tin của mình tại Nguyễn Trang Tình Sử - Văn phòng HĐND và UBND xã Núi Cấm, trả lời trong 10 ngày làm việc. Thời hạn lưu giữ: 5 năm sau năm của kỳ thu thập; sau đó dữ liệu được xoá.
