# ADR-0005 - Chỉ truy cập và thao tác trong ranh giới xã Núi Cấm (kiểm bằng GPS)

Trạng thái: Chấp nhận hướng (15/12/2026, chủ dự án chọn "GPS: chỉ thao tác trong xã"). Chi tiết thi công ở PLAN Phase 8 mục "Giới hạn vị trí".

## Bối cảnh

Chủ dự án (15/12/2026): qlld cho người được phân quyền truy cập, đăng nhập và thao tác **tại vị trí bất kỳ trong ranh giới xã Núi
Cấm, tỉnh An Giang**. Hiện chỉ có lớp tài khoản + quyền; `id.xanuicam.vn` chặn ngoài Việt Nam và VPN. Vị trí theo IP của mạng
di động chỉ ra tỉnh (có khi ra TP.HCM) nên không phân biệt được trong hay ngoài xã. Chỉ toạ độ GPS của thiết bị làm được.

## Quyết định

1. **Máy chủ quyết**: mọi `/api/*` có dữ liệu (trừ `/api/suc-khoe`, luồng `/api/dang-nhap*`, `/api/dang-xuat`) đòi header vị trí
   (vĩ độ, kinh độ, sai số mét, thời điểm đo). Worker kiểm: thời điểm đo không quá 2 phút, sai số không quá 1.000 m, điểm nằm trong
   đa giác ranh giới mở rộng thêm `max(sai số, 200 m)` để không chặn nhầm người đứng sát ranh. Sai ⇒ 403 `ngoai_ranh_gioi` hoặc
   428 `can_vi_tri`, giao diện báo tiếng Việt và hướng dẫn bật định vị.
2. **Giao diện**: `navigator.geolocation` (độ chính xác cao), gắn header cho mọi lời gọi API; Android khai `ACCESS_FINE_LOCATION`
   - xin quyền lúc chạy, WebView cho phép geolocation chỉ với `qlld.xanuicam.vn`. Tải Excel qua `DownloadManager` gắn cùng header.
3. **Hàng đợi ngoại tuyến**: thao tác ghi lưu kèm vị trí và thời điểm lúc tạo; máy chủ chấp nhận vị trí cũ tối đa 24 giờ cho đúng
   các mục đồng bộ (đánh dấu riêng), vẫn phải trong ranh giới.
4. **Dữ liệu cá nhân**: toạ độ chỉ dùng để kiểm rồi bỏ, KHÔNG ghi CSDL/log; nhật ký kiểm toán chỉ ghi kết quả (`trong_xa`). Cập nhật
   `docs/BVDLCN.md` (mục đích, không lưu) và `THREAT_MODEL`.
5. **Ranh giới**: tạm dùng OpenStreetMap relation 14719015 (ODbL, ghi nguồn), cùng bản repo `ban-do-3d` đang dùng, trạng thái
   CHƯA DUYỆT. 👤 Thay bằng tệp chính thức của UBND xã/Sở khi có; đổi tệp không cần sửa mã.
6. **Giới hạn đã biết**: GPS giả lập được trên máy đã can thiệp, nên đây là lớp kiểm THÊM, không thay quyền tài khoản. Không dùng
   vị trí theo IP để chặn (chặn nhầm cán bộ trong xã).

## Hệ quả

- Người dùng phải cho phép định vị; từ chối ⇒ không dùng được (đúng yêu cầu).
- Giới hạn tần suất không dựa vào "IP chung của trụ sở" nữa (cán bộ dùng mạng di động khắp xã): giữ hạn theo phiên/người dùng.
- Test: điểm trong/ngoài/sát ranh, sai số lớn, thời điểm cũ, thiếu header, mục đồng bộ cũ; thử thật trên M32 ở trong xã.
