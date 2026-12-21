# ADR-0005 - Chỉ truy cập và thao tác trong ranh giới xã Núi Cấm (kiểm bằng GPS)

Trạng thái: **Thay thế bởi ADR-0009 (21/12/2026)** - đã bỏ kiểm vị trí. Trước đó: chấp nhận hướng (15/12/2026, chủ dự án chọn "GPS: chỉ thao tác trong xã").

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

## Chi tiết thi công (15/12/2026)

- **Ranh giới không nằm trong repo.** Repo này Public, còn quyết định 3.1 ở `ban-do-3d` là không công bố ranh giới tạm. Ranh giới nạp vào
  secret `RANH_GIOI` của Worker bằng `bash tools/trien-khai/nap-secret.sh ranh-gioi <tệp GeoJSON>` (tự rút gọn cho vừa 5 KB, dung sai tối
  đa 50 m; bản OSM dùng 10 m). Thay bằng tệp chính thức: chạy lại đúng lệnh đó. Thiếu hoặc hỏng ⇒ `/api/*` trả 503, không mở toang.
  Nguồn bản tạm: © những người đóng góp OpenStreetMap, ODbL 1.0. Test chỉ dùng đa giác bịa.
- **Header** `x-vi-tri-token: vĩ độ,kinh độ,sai số,thời điểm`, làm tròn 4 chữ số (~11 m). Tên chứa "token" để Cloudflare tự che giá trị
  trong log/tail.
- **`/api/toi` được miễn** cùng `dang-xuat`: đăng xuất cần token CSRF lấy từ đó, và người đã rời xã vẫn phải đăng xuất được. Tuyến này chỉ
  trả mã, vai trò, địa bàn của chính người dùng.
- **Nhật ký không thêm cột `trong_xa`**: yêu cầu ngoài xã bị chặn trước khi ghi, nên mọi dòng từ khi bật đều đã qua kiểm vị trí.
- **Hàng đợi**: thao tác quá 24 giờ, hoặc không đo được vị trí lúc tạo, được gửi kèm vị trí HIỆN TẠI theo luật thường (chặt hơn) thay vì mất
  dữ liệu. Tạo ở ngoài xã thì bị từ chối. Hạn 24 giờ chỉ áp cho yêu cầu ghi có `idempotency-key`.
- **Excel** tải bằng `fetch` (trình duyệt) hoặc cầu nối `QlldTaiTep` (Android, `addWebMessageListener` chỉ cho `https://qlld.xanuicam.vn`),
  vì điều hướng thường không gắn được header.
- **Máy tính bàn chỉ cắm dây mạng** (không Wi-Fi, không GPS) thường có sai số định vị nhiều km nên sẽ bị từ chối: cần có Wi-Fi.

## Sửa đổi 1 (15/12/2026): vùng đệm 5 km, ranh theo bản đồ UBND

Chủ dự án chốt (ủy quyền chọn phương án): người thu thập/lập thông tin phải thao tác được khi ở các xã giáp ranh.

- **Vùng đệm 5 km** thay `max(sai số, 200 m)`: hợp lệ khi ở trong đa giác xã hoặc cách cạnh ranh không quá 5 km (`DEM_RANH_GIOI_M`).
  Sai số tối đa chấp nhận vẫn 1.000 m, nhỏ hơn vùng đệm nên không cộng thêm. Hệ quả: lớp kiểm này nay là "ở Núi Cấm hoặc vùng lân cận",
  vẫn chặn truy cập từ xa (thành phố khác, nước ngoài); quyền tài khoản và địa bàn trong claim vẫn là lớp chính.
- **Ranh xã = bản đồ của dự án UBND** (`ubnd` `frontend/src/components/banDoXa/duLieu/ranhXa.json`, OSM relation 14719015). Đã đối chiếu
  15/12/2026: trùng bản đang nạp (552 đỉnh, ~84,78 km²). `tools/trien-khai/ranh-gioi.mjs` đọc thẳng được tệp đó (lấy khối `xa`). Khi UBND
  duyệt ranh chính thức trong GIS nội bộ (`/api/gis/v1/xa`), xuất GeoJSON rồi chạy lại `nap-secret.sh ranh-gioi <tệp>`.
- Máy tính bàn sai số định vị lớn (> 1.000 m) vẫn bị từ chối như trước.
