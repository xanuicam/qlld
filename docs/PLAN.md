# Kế hoạch - Hệ thống Quản lý Lao động xã Núi Cấm (qlld)

Tên sản phẩm: **HỆ THỐNG QUẢN LÝ LAO ĐỘNG XÃ NÚI CẤM** · web `qlld.xanuicam.vn` · repo `xanuicam/qlld` (Public, chỉ mã).
Quy tắc: một phiên = MỘT Phase; xong ghi `[x]`, cập nhật `logs/STATE.md`, phiếu bàn giao, DỪNG.

## Quyết định đã chốt (chủ dự án 12/12/2026)

- Kiến trúc 0 đồng: Cloudflare Workers (Hono, TypeScript strict) + Supabase của UBND (schema riêng `qlld`) + R2; đăng nhập qua `id.xanuicam.vn` (OIDC), tài khoản tạo ở `quantri.xanuicam.vn`.
- Web là PWA (React + Vite) chạy Windows/Android/mọi trình duyệt; Android là vỏ nạp cùng mã web (chọn Tauri 2 mobile hoặc Capacitor ở ADR-0002).
- Repo Public chỉ chứa mã: tuyệt đối không dữ liệu lao động, khoá, ảnh hệ thống thật (CI quét lịch sử Git).
- Mẫu tham khảo chức năng: qlld.ttvlangiang.gov.vn (xem `docs/DAC-TA/KHAO-SAT-MAU.md`). Khung kỹ thuật tham chiếu: `~/projects/ubnd-ap-an-hoa`.

## Phase 0 - Khảo sát + kế hoạch [x]

- [x] Khảo sát mẫu, ghi đặc tả (không dữ liệu thật)
- [x] Kế hoạch phase + STATE + phiếu bàn giao

## Phase 1 - Khung repo + hạ tầng [x]

- [x] Tạo `xanuicam/qlld` (Public), CODEOWNERS, pre-push hook
- [x] 👤 Bảo vệ nhánh `main` + gộp PR #1: ruleset `bao-ve-main` (id 29413683) do chủ dự án tạo 13/12/2026
- [x] Monorepo npm workspaces: `apps/api`, `apps/web`, `packages/shared`, `packages/db`
- [x] CI: lint, type-check, test, quét bí mật + dữ liệu cá nhân trong lịch sử Git; action ghim SHA
- [x] ADR-0001 kiến trúc, ADR-0002 vỏ Android, THREAT_MODEL.md
- [x] Nghiệm thu: CI xanh trên PR đầu tiên

## Phase 2 - CSDL + xác thực + phân quyền [x]

- [x] Migration schema `qlld` (địa bàn, kỳ nhập liệu, hộ, đối tượng, danh mục mã, nhật ký bất biến)
- [x] OIDC với id.xanuicam.vn, phiên cookie, CSRF, giới hạn tần suất
- [x] Ma trận quyền theo địa bàn (tỉnh/huyện/xã/thôn) ở `packages/shared`; mọi route có `canQuyen`
- [x] Nghiệm thu: test quyền theo địa bàn, nhật ký ghi mọi sửa/xoá
- [x] 👤 Nối hạ tầng thật (dời sang Phase 6): client OIDC `qlld` ở id.xanuicam.vn (phiếu XD), Supabase schema `qlld` + adapter `KhoPhien` Postgres, secret Worker - xong 15/12/2026 (đăng nhập thật qua Hyperdrive, Phase 8)

## Phase 3 - Danh mục + Hộ gia đình [x]

- [x] Danh mục: học vấn, CMKT, nhóm nghề, ngành, lý do không tham gia (nạp từ đặc tả)
- [x] CRUD hộ: danh sách + lọc địa bàn/số sổ/loại hộ/tìm kiếm/trùng mã hộ, phân trang, phím tắt F7-F10
- [x] Xoá mềm + khôi phục, loại biến động
- [ ] 👤 Cung cấp TÊN chính thức cho các mã nhóm công việc (hiện tên tạm "Mã <ma>") và danh mục loại biến động chính thức (hiện tập khởi đầu) - không chặn Phase 4. 20/12/2026: đã đối chiếu, mã 614-619, 641-671 không có trong danh mục nghề nghiệp quốc gia (Quyết định 34/2020/QĐ-TTg) ⇒ là mã riêng của hệ thống mẫu, phải lấy tên từ hệ thống đó

## Phase 4 - Đối tượng (nhân khẩu) + kiểm tra lỗi [x]

- [x] CRUD đối tượng theo hộ, ràng buộc logic việc làm/thất nghiệp/không HĐKT
- [x] 9 luật kiểm tra dữ liệu lỗi + sửa hàng loạt có xác nhận
- [x] Sáp nhập/chuyển hộ giữa địa bàn, đánh lại mã hộ, cập nhật số sổ (giao dịch + nhật ký)
- [x] Giao diện thêm/sửa/xoá thành viên và biến động hộ (Phase 4 chỉ có API, bổ sung ở Phase 8)

## Phase 5 - Báo cáo + xuất dữ liệu [x]

- [x] Danh sách: có việc làm, thất nghiệp, không HĐKT, lao động nước ngoài
- [x] Biểu tổng hợp có sẵn + tuỳ biến, tổng hợp biến động, chỉ tiêu nông thôn mới
- [x] Xuất Excel/PDF theo mẫu Thông tư 01/2022/TT-BLĐTBXH, xuất sổ cấp thôn
- [x] Ánh xạ cột theo mẫu Thông tư 01/2022/TT-BLĐTBXH: KHÔNG làm (20/12/2026) - Thông tư bị bãi bỏ từ 15/01/2027 (Thông tư
      31/2026/TT-BNV). Mẫu 04 của Thông tư là báo cáo của Sở, không phải của xã
- [ ] 👤 ⏰ TRƯỚC 15/01/2027: văn bản giao UBND xã tiếp tục thu thập thông tin lao động (căn cứ mới, `docs/BVDLCN.md` mục 2a) và mẫu báo cáo
      cấp trên yêu cầu (nếu có); xác nhận định nghĩa "lao động nước ngoài" (cột `lam_viec_nuoc_ngoai`/`nuoc_lam_viec` là giả định); ngưỡng
      đạt chỉ tiêu NTM

## Phase 6 - Giao diện website + trang chủ [x]

- [x] Trang chủ: lịch ngày/tháng/năm, thống kê, ảnh/video giới thiệu, bố cục sạch, mọi cỡ màn hình (TV→điện thoại)
- [x] Giao diện cùng hệ với UBND; logo/favicon tạm (15/12/2026: thay bằng logo UBND xã Núi Cấm, `tools/tao-bieu-tuong.mjs`; bỏ tên tỉnh khỏi giao diện); tối ưu realtime (SSE/WebSocket qua Durable Object nếu vừa gói free)
- [x] Subdomain `qlld.xanuicam.vn` (Pages + DNS), xem lại cổng deploy
- [x] 👤 Triển khai thật `qlld.xanuicam.vn`: tạo Environment `production` + secret Cloudflare (xem `docs/TRIEN-KHAI.md`), client OIDC + Supabase - xong 13-15/12/2026
- [ ] 👤 Ảnh/video giới thiệu cho trang chủ (khai ở `apps/web/public/gioi-thieu.json`)

## Phase 7 - PWA + vỏ Android [x]

- [x] PWA offline-first cho nhập liệu, đồng bộ khi có mạng, xung đột có quy tắc
- [x] Vỏ Android (Capacitor, `apps/android`): build debug không ký đạt (APK 4,6 MB, gói `vn.xanuicam.qlld`, chỉ quyền INTERNET); job CI `android-debug`
- [ ] 👤 Ký bản phát hành bằng khoá của chủ dự án (ngoài repo), thử bằng adb/emulator sau khi `qlld.xanuicam.vn` chạy (Phase 8), hồ sơ Google Play + Data safety (Phase 9)

## Phase 8 - Kiểm thử toàn diện bằng agent (phiên mới) [ ]

- [x] Entry Worker thật: adapter Postgres (TLS bắt buộc), kho phiên Postgres, OIDC từ env, vai trò `qlld_app`
- [x] Cả bộ test chạy trên Postgres thật, có job CI
- [x] Thử trên trình duyệt thật với Worker + Postgres cục bộ: 25 bước đạt (`docs/KIEM-THU.md`)
- [x] Rà độc lập mã Phase 2-7, sửa nhóm CAO (trừ phần chờ IdP) và phần lớn nhóm VỪA
- [x] Từ bản rà: xoá có kiểm phiên bản, bản đã xoá chỉ người khôi phục được mới xem, báo cáo biến động theo giờ Việt Nam
- [x] Rà nốt `TrangChu`, `DanhSachDoiTuong`, `BaoCao`, `KiemTra`, `tools` và sửa lỗi tìm thấy (`trinh-duyet-tre.mjs`: 6 bước đạt)
- [x] Huỷ phiên khi đổi/thu hồi quyền: phía nhận của qlld (ADR-0006, `POST /api/oidc/dang-xuat-kenh-sau`) và phía gửi của `ubnd` (PR
      #1404, #1405) đều chạy thật. Production 16/12/2026: 4/4 lượt báo (1 đổi mật khẩu, 3 đổi quyền qlld) nhận 200 sau 2-3 giây, qlld bắt
      đăng nhập lại
- [ ] 👤 Nghiệm thu nốt huỷ phiên trên production: GỠ HẲN quyền qlld của tài khoản thử ở `quantri.xanuicam.vn` thì phiên đang mở nhận
      401 trong 1 phút; làm lại với khoá tài khoản (hai ca này mới có test, chưa thử thật;
      đọc mã `ubnd` 20/12/2026: gỡ quyền đi cùng tuyến và cùng giao dịch với ca đổi quyền đã đạt, chỉ khác chữ lý do)
- [x] Xác nhận lượt dọn dữ liệu đêm (cron 02:15) đã chạy: 21/12/2026 02:15:53 giờ VN, `wrangler tail` ghi sự kiện `cron "15 19 * * *"`, `outcome: ok` và dòng log `don_du_lieu` (không có `don_du_lieu_loi`)
- [x] Khi có Worker thật: đo xuất Excel lớn; giới hạn tần suất (KHÔNG theo IP trụ sở: cán bộ dùng mạng di động khắp xã, ADR-0005 - giữ hạn theo phiên/người dùng). 13/12/2026 kết nối tới pooler bằng `qlld_app` từ máy agent đạt, nhưng 14/12 Worker thật lỗi `TLS_HANDSHAKE_FAILED` (CA riêng Supabase) ⇒ chuyển sang Hyperdrive (ADR-0004, PR #29, #30): 15/12/2026 Worker đọc/ghi CSDL qua Hyperdrive đạt. Thay CA gốc Supabase trước 26/04/2031. 15/12/2026 (tối): đo xuất Excel 50.000 dòng x 15 cột trên máy: bản cũ 13,3 giây, chuỗi XML ~68 MB (có thể vượt 128 MB bộ nhớ Worker) ⇒ viết lại bộ ghi xlsx: sinh XML theo lô 1.000 dòng, nén bằng `CompressionStream` gốc, tự đóng gói ZIP: 50.000 dòng 0,8 giây, 10.000 dòng 0,2 giây; Python `zipfile` và Excel thật mở đúng 50.003 dòng. Giới hạn tần suất: theo IP chỉ còn chặn dội trước xác thực (3.000/phút), sau xác thực 300/phút theo người dùng, danh sách phân trang (`/bao-cao/danh-sach`, `/kiem-tra`) 60/phút, xuất dữ liệu 20/phút theo người dùng. Bộ đếm vẫn riêng từng isolate: binding Rate Limiting của Cloudflare chưa rõ có ở gói của tài khoản UBND và cũng chỉ đếm theo từng điểm, Durable Object để khi cần. Chưa đo 50.000 dòng trên Worker thật vì phải ghi chừng ấy dòng giả vào CSDL thật
- [x] Thử lại trên `qlld.xanuicam.vn` thật (chờ IdP `ubnd`, Supabase, secret) và vỏ Android bằng adb. 15/12/2026: đăng nhập thật qua `id.xanuicam.vn` ĐẠT (phiên `quan_ly`/`an-giang`, sau phiếu LO-0036 bên `ubnd` và Hyperdrive); vỏ Android trên M32 thật ĐẠT (qua xác minh Cloudflare của `id.`, đăng nhập, báo cáo, xuất Excel). Chiều 15/12/2026 (chủ dự án cho phép): nhập liệu thật trên M32 ĐẠT - thêm hộ `THU-0001`, thêm thành viên, sửa hộ, Kiểm tra dữ liệu lỗi nêu đúng 4 lỗi, xuất Excel 1 hộ 1 khẩu, xoá hộ (xoá mềm: bản ghi và nhật ký thử còn trong CSDL). Phát hiện: báo cáo/Excel ghi đường dẫn thô `an-giang/nui-cam/<ấp>` thay tên ấp ⇒ đã sửa; hộp xác nhận của WebView hiện nút tiếng Anh `CANCEL/OK` ⇒ Phase 8b
- [x] Vỏ Android: thêm tải tệp (chỉ từ `qlld.xanuicam.vn`, kèm cookie) và cầu nối in ở `MainActivity`; biên dịch được
- [x] Thử vỏ Android trên máy ảo (TLS giả cho `qlld.xanuicam.vn`, `tools/kiem-thu/android/`): đạt đăng nhập, in, xoá tệp, chặn tải từ máy chủ khác; sửa màn hình trắng trên WebView < 111 và chặn proxy HTML của Capacitor (trên WebView cũ làm hỏng đăng nhập OIDC và tải tệp)
- [x] Thử tải Excel trên máy có WebView >= 111 (máy thật hoặc máy ảo ảnh mới): WebView 66 của máy ảo bỏ cookie `SameSite=Strict` khi `getCookie`, `DownloadManager` nhận 401. 15/12/2026 ĐẠT trên Samsung M32 thật (Android 13, WebView 158), site thật: xuất `tong-hop-2026.xlsx` hợp lệ, `DownloadManager` SUCCESS
- [x] Máy ảo Android: tài khoản đã vào nhóm `kvm` (13/12/2026)
- [x] Rà bảo mật theo nhóm OWASP ASVS trên mã nguồn (`docs/RA-BAO-MAT.md`)
- [x] Dự thảo hồ sơ BVDLCN (`docs/BVDLCN.md`), hướng dẫn hạ tầng và token (`docs/HUONG-DAN-HA-TANG.md`), script `tools/trien-khai/` (kiểm, gộp migration, sinh kết nối DB, nạp secret)
- [x] Giới hạn vị trí trong ranh giới xã Núi Cấm bằng GPS (ADR-0005, chủ dự án chốt 15/12/2026): ranh giới tạm OSM 14719015 từ `~/projects/ban-do-3d/data/boundary/nui-cam.geojson` (ghi nguồn ODbL) - Worker kiểm header vị trí (2 phút, sai số <= 1.000 m, đệm max(sai số, 200 m)) - giao diện `navigator.geolocation` + thông báo tiếng Việt - Android quyền vị trí, WebView geolocation chỉ cho `qlld.xanuicam.vn`, `DownloadManager` gắn header - hàng đợi ngoại tuyến lưu vị trí lúc tạo (tối đa 24 giờ) - không lưu toạ độ, cập nhật BVDLCN/THREAT_MODEL - test + thử trên M32 trong xã. 15/12/2026: mã, test và trình duyệt thật ở cục bộ ĐẠT, APK build được. Chiều 15/12/2026: đã nạp `RANH_GIOI`, gộp PR #33, triển khai; M32 trong xã ĐẠT (hỏi quyền, báo khi tắt định vị, Thử lại, xem báo cáo, xuất Excel); `wrangler tail` che toạ độ (`REDACTED`). Chưa thử ngoài thực địa: đứng ngoài xã (chỉ thử bằng vị trí giả ở cục bộ)
- [x] Ranh giới xã theo bản đồ dự án UBND + vùng đệm 5 km cho người ở xã giáp ranh (chủ dự án ủy quyền 15/12/2026, ADR-0005 sửa đổi 1). Bản đồ UBND (`ranhXa.json`, OSM 14719015) trùng bản đang nạp; ranh pháp lý khi UBND duyệt trong GIS nội bộ thì nạp lại bằng `nap-secret.sh ranh-gioi`
- [x] Chốt các mục còn trống trong `docs/BVDLCN.md` (chủ dự án uỷ quyền 16/12/2026): căn cứ Điều 19.1.c Luật 91/2025, miễn hồ sơ chuyển dữ liệu ra nước ngoài (Điều 20.6.a), thời hạn lưu giữ + hàm dọn mỗi đêm (migration 0008, cron Worker), đầu mối Văn phòng HĐND và UBND xã. Migration 0008 đã chạy trên Supabase thật 16/12/2026 08:22 (anon, authenticated, service_role không gọi được hàm dọn)
- [x] Observatory/SSL Labs và header thật sau khi triển khai: 13/12/2026 Observatory A+ (135, 12/12), SSL Labs A+ cả 4 địa chỉ (chỉ TLS 1.2/1.3), HTTP 301 sang HTTPS, đủ header

## Phase 8b - Giao diện ứng dụng điện thoại chuyên nghiệp [x]

Chủ dự án yêu cầu 15/12/2026: app Android đủ cấu trúc của một ứng dụng điện thoại chuyên nghiệp, gọn, logic, menu chuyển đổi
hoàn chỉnh. Vỏ Android tải giao diện từ `qlld.xanuicam.vn`, nên phần lớn việc nằm ở giao diện web chế độ điện thoại (màn
<= 40rem hoặc trong vỏ Android); máy tính giữ bố cục hiện tại. Bố cục đề xuất chờ chủ dự án chốt trước khi làm.

- [x] Khung: thanh trên gọn (logo UBND + "QL lao động" + biểu tượng trạng thái đồng bộ/vị trí), thanh điều hướng dưới 5 mục
      Trang chủ · Hộ · Đối tượng · Báo cáo · Thêm; ẩn mục theo quyền; vùng an toàn (tai thỏ, thanh cử chỉ)
- [x] Màn "Thêm": tài khoản (vai trò, địa bàn), Biến động hộ, Kiểm tra dữ liệu lỗi, Đồng bộ (thao tác chờ, xung đột), Vị trí và
      quyền, Giới thiệu (phiên bản app + giao diện, đơn vị vận hành UBND xã Núi Cấm, cách dùng dữ liệu), Đăng xuất
- [x] Điều hướng theo lịch sử trình duyệt: nút Quay lại của Android lùi đúng màn, ở Trang chủ thì hỏi trước khi thoát; giữ
      vị trí cuộn và bộ lọc khi quay lại danh sách
- [x] Danh sách hộ, đối tượng, kiểm tra lỗi dạng thẻ trên điện thoại (thay bảng rộng); nút nổi "Thêm hộ"; kéo xuống để tải lại
- [x] Biểu mẫu một cột, thanh Lưu cố định cuối màn, bàn phím số cho trường số, không bị bàn phím che ô đang nhập
- [x] Báo cáo: chọn biểu bằng danh sách, bảng cuộn ngang có cột đầu cố định; Xuất Excel/PDF trong menu
- [x] Hộp xác nhận/thông báo tự dựng tiếng Việt thay `window.confirm` (WebView Android hiện nút `CANCEL/OK` tiếng Anh)
- [x] Vỏ Android: màu thanh trạng thái/điều hướng theo giao diện, trang báo mất mạng khi mở lần đầu, hiện phiên bản app trong
      màn Giới thiệu (cầu nối), tăng `versionCode`/`versionName`
- [x] Tiêu chí nghiệm thu: kịch bản Chromium cỡ 360x800 và 412x915 qua mọi màn không tràn ngang, nút >= 44px, đạt WCAG AA;
      `trinh-duyet*.mjs` cập nhật theo điều hướng mới và đạt; thử trên M32 thật (mọi mục menu, Quay lại, nhập hộ, xuất Excel) - 15/12/2026 cục bộ ĐẠT: `trinh-duyet-dien-thoai.mjs` (mới) 2 cỡ x 18 bước - mọi màn không tràn ngang, vùng bấm >= 44px, axe WCAG 2.2 AA 0 vi phạm, Quay lại/hỏi thoát, giữ từ khoá + vị trí cuộn, hộp xác nhận tiếng Việt (Huỷ
      mặc định khi xoá), kéo để tải lại, menu Xuất; `trinh-duyet.mjs`, `-tre`, `-vi-tri` đạt với điều hướng mới. APK
      1.1 (mã 2) biên dịch được. 15/12/2026 tối, M32 thật + site thật ĐẠT: đủ 5 mục điều hướng và 5 màn con của Thêm,
      Quay lại lùi đúng màn + hỏi trước khi thoát, giữ từ khoá khi quay lại, thêm hộ + thành viên (bàn phím không che ô
      đang nhập), xuất Excel, In/Lưu PDF, báo đúng khi tắt định vị. Lỗi thấy và đã sửa (PR #40, Android 1.1.1 mã 3):
      "Đã lưu." bị thanh Lưu che, biểu tượng thanh trạng thái màu đen, Trang chủ hiện "Phạm vi: an-giang"

## Phase 9 - Phát hành + thu hồi token [ ]

- [x] Deploy production sau `--kiem`: 16/12/2026 `tools/trien-khai/kiem.sh` ĐỦ ĐIỀU KIỆN (token máy active tới 14/01/2027, 2 secret
      Environment `production`, `qlld_app` truy vấn được, DNS, `/api/suc-khoe` 200, OIDC discovery 200); Worker chạy đúng `main` qua CI
- [x] Đánh dấu phát hành `v26.12.1601` (thẻ gắn trên commit gộp PR #51 vào `main`, sau khi CI triển khai) (khuôn `YY.M.DDNN`, `CHANGELOG.md`; phiên bản web/API/Android = `26.12.1601`, Android
      `versionCode` 26121601)
- [x] Báo chủ dự án thu hồi token tạm 16/12/2026: token máy `qlld-may-agent` (hạn 14/01/2027) còn cần để xem `wrangler tail` khi thử
      XD-0071 và lượt dọn đêm đầu tiên ⇒ thu hồi ngay sau đó; token CI giữ tới hạn 12/01/2027 rồi thay
- [ ] Trước khi gán quyền qlld cho cán bộ thật: 👤 thử thật gỡ hẳn quyền + khoá tài khoản thử (mục còn lại của Phase 8; phía gửi `ubnd` XD-0071 đã chạy trên production từ 16/12/2026)
- [x] Trang tải APK thay cho Google Play (chủ dự án quyết định 21/12/2026, ADR-0007): `/tai-ung-dung` (tĩnh, không cần đăng nhập), liên kết
      từ trang chủ (ẩn trong vỏ Android), lệnh `tools/android/phat-hanh-apk.sh`. Bản release có R8 dựng được (1,7 MB), 4 hàm cầu nối
      `QlldAndroid` còn nguyên tên
- [x] Khoá ký tạo 21/12/2026 (chủ dự án, `--tao-khoa`); `v26.12.1601` đã có `qlld.apk` + `.sha256` trên Release: tải qua liên kết công khai,
      băm khớp, gói `vn.xanuicam.qlld` 26.12.1601, chứng thư SHA-256 `25e803ca…f55e` (`apps/android/chung-thu-ky.sha256`)
- [x] Phát hành `v26.12.2201` (APK không quyền vị trí, ADR-0009; kích hoạt bắt buộc cập nhật ADR-0010): PR phiên bản + CHANGELOG ⇒ gộp,
      gắn thẻ ⇒ Release nháp ⇒ `phat-hanh-apk.sh v26.12.2201` ⇒ công khai ⇒ PR `apps/android/ban-phat-hanh.json`. 22/12/2026: máy cài
      lại đã có khoá ký (khôi phục), cài JDK 21 (`~/tools/jdk-21`) + Android SDK (`~/Android/Sdk`, build-tools 37.0.0) có kiểm băm; script chạy với Node 24 (Capacitor CLI cần >= 24). Release công
      khai: tải qua `releases/latest` băm khớp, `vn.xanuicam.qlld` 26.12.2201 (mã 26122201), chỉ quyền INTERNET, cùng chứng thư
      `25e803ca…f55e`; `ban-phat-hanh.json` lên 26122201 ⇒ APK cũ bị yêu cầu cập nhật
- [ ] 👤 Sao lưu mã hoá khoá ký + tệp mật khẩu ra ngoài repo (lệnh mẫu script in khi tạo khoá)
- [x] Cài thử APK đã ký trên máy thật (chưa có máy nối adb 21/12/2026). Máy đã cài bản debug phải gỡ trước (khác chữ ký)
      22/12/2026 trên M32 (Android 13): bản debug 1.1.1 (mã 3) sau đăng nhập hiện hộp thoại bắt buộc "Cần cập nhật ứng dụng"
      (26.12.2201), nút Quay lại không đóng; gỡ bản debug, cài `qlld.apk` tải từ `releases/latest` (băm khớp): 26.12.2201, không
      DEBUGGABLE, chỉ quyền INTERNET; đăng nhập, không còn hộp thoại, không hỏi vị trí; Hộ 4.687 hộ địa chỉ chuẩn; Giới thiệu đúng
      phiên bản; xuất Excel Biểu tổng hợp hợp lệ. Chưa đăng nhập thì app tới trang đăng nhập trước, hộp thoại hiện sau khi đăng nhập
- [ ] ⏰ Google Play: hoãn (ADR-0007), làm khi chủ dự án cần

## Phase 10 - Ấp cũ, tổ cũ sau sáp nhập + nhập dữ liệu hộ [ ]

Chủ dự án giao 21/12/2026 (ADR-0008). Nguồn: 12 tệp "Quản lý Hộ gia đình" theo ấp cũ (4.687 hộ); tệp "Nhân khẩu" là bản sao nên bỏ.

- [x] Migration 0009: danh mục `ap_cu` (12 ấp, ấp mới có thể về), bảng `to_cu`, cột hộ `ap_cu`, `to_cu`, `so_khau_so`, `so_so` cho phép
      trống, khoá duy nhất mã hộ theo (ấp mới, ấp cũ, kỳ); quyền `qlld_app`; test migration
- [x] API: tạo/sửa hộ có ấp cũ, tổ (kiểm nhất quán ấp cũ - ấp mới), lọc ấp cũ/tổ/chưa có tổ/chưa xác định ấp mới, sắp xếp theo ấp cũ, tổ;
      trùng mã theo phạm vi mới; danh mục ấp cũ cho giao diện; test
- [x] Giao diện: cột/nhãn "Ấp mới · (ấp cũ, tổ)", bộ lọc, biểu mẫu chọn ấp cũ + tổ, số khẩu "đã nhập / theo sổ"
- [x] Đối chiếu: lọc "Chưa có tổ", "Chưa xác định ấp mới" ở danh sách hộ; số khẩu "đã nhập/theo sổ"; báo cáo "Hộ theo ấp cũ, tổ" (xem
      và Excel), cột ấp cũ, tổ ở sổ cấp ấp, danh sách, biểu tuỳ biến
- [x] Công cụ nhập `tools/nhap-du-lieu/`: đọc xlsx, tách tổ, chạy thử in báo cáo (không in dữ liệu cá nhân), ghi một giao dịch + nhật ký; test
- [x] Nhập 4.687 hộ lên production 21/12/2026 (PR #64 đã triển khai): một giao dịch, 4.687 dòng nhật ký; đối chiếu trên CSDL khớp tệp
      nguồn từng ấp cũ (tổng 16.316 khẩu theo sổ); 461 hộ của Vồ Bà, Rau Tần, Tân An tạm ở cấp xã
- [x] Rà độc lập (subagent opus): không lỗi chặn; đã sửa 2 mục trung bình (bỏ ấp cũ của hộ tạm cấp xã, mã ấp cũ lạ trả 500) và các mục
      nhỏ (chỉ ghi trường đổi khi sửa hộ, số sổ trống ở màn đối tượng/kiểm tra, cảnh báo đánh lại mã, bộ đọc xlsx, hậu tố mã)
- [x] 👤 Chạy migration 0010 (`~/qlld-migration-0010.sql`): chủ dự án chạy 21/12/2026; agent kiểm trên CSDL thật có chỉ mục
      `ho_ma_goc_ap_cu` và trigger `kiem_ap_cu` bản mới
- [ ] 👤 Bảng tổ của Vồ Bà (gồm Rau Tần) và Tân An về ấp mới nào ⇒ nạp `to_cu`, chuyển các hộ đang ở cấp xã

Chạy thử công cụ trên dữ liệu thật 21/12/2026: 4.687 hộ, 16.316 khẩu theo sổ (khớp nguồn); 2 mã trùng trong cùng ấp cũ (Tà Lọt 55,
Vồ Bà 113) nhập với hậu tố `-2`; 461 hộ của ấp bị tách (Vồ Bà, Rau Tần, Tân An) tạm ở cấp xã.

Tiêu chí nghiệm thu: mọi hộ nguồn có mặt đúng ấp cũ, tổ (nếu có), ấp mới hoặc "chưa xác định"; tổng hộ/khẩu theo sổ từng ấp cũ khớp tệp
nguồn; cán bộ ấp chỉ thấy hộ ấp mình; lint, test, build đạt.

## Phase 11 - Tối giản GPS + trang tải APK [ ]

Chủ dự án giao 21/12/2026 (làm ở phiên mới).

- [x] Rà lại ADR-0005 (giới hạn vị trí trong xã) và chọn một trong hai, ưu tiên phương án đơn giản, ít lỗi, ít xung đột nhất:
      (a) bỏ hẳn cơ chế bắt bật GPS; (b) chỉ yêu cầu GPS khi tài khoản THÊM/SỬA/XOÁ dữ liệu của ấp mình phụ trách (vai trò nhập liệu);
      tài khoản lãnh đạo, vai trò xem, cấp xã xem và giám sát dữ liệu từng ấp trên toàn xã KHÔNG cần GPS. Bỏ hay nới một kiểm soát bảo
      mật ⇒ viết ADR-0009 (rủi ro, bù đắp: đăng nhập id.xanuicam.vn, phân quyền địa bàn, nhật ký, giới hạn tần suất) và cập nhật
      `docs/RA-BAO-MAT.md`, `docs/BVDLCN.md` (mục vị trí), test vị trí API + giao diện
      ⇒ Chọn (a) bỏ hẳn (ADR-0009): máy bàn cắm dây ở trụ sở sai số > 1 km nên (b) vẫn chặn cán bộ nhập liệu, mà vẫn giữ phần mã dễ
      lỗi (hàng đợi mang vị trí, secret ranh giới). Bỏ cả quyền vị trí của APK; test API "không cần header vị trí", hàng đợi đưa thao
      tác lỗi vị trí cũ về chờ; rà độc lập Opus: không lỗi chặn, đã sửa các mục nên sửa
- [x] (không áp dụng: đã bỏ GPS) Nếu giữ GPS: thông báo tối giản đúng một câu "Tính năng này cần bật GPS để tiếp tục" (bỏ các khối hướng dẫn dài), không chặn màn
      xem
- [x] Bỏ mọi nội dung, thông báo, liên kết tới trang tải APK trên website (dòng "tải ứng dụng" ở trang chủ)
- [x] Tối giản `/tai-ung-dung`: bỏ mục "Dữ liệu dùng chung với website", "Kiểm tra tệp" và câu "Cần Android 8 trở lên. Tệp nhỏ, tải
      từ trang phát hành chính thức của dự án"; giữ logo, tiêu đề, nút tải, các bước cài ngắn gọn (giữ một câu "không cài APK do
      người khác gửi qua Zalo" trong bước 1: chống APK giả mạo)
- [ ] Lint, test, build; triển khai; kiểm trên site thật (tài khoản lãnh đạo không GPS, tài khoản nhập liệu) và vỏ Android
      21/12/2026: lint, 212 test, build, CI 4/4, 3 kịch bản trình duyệt không quyền định vị (24/24, 7/7, 35/35) đạt; PR #66 đã triển khai
      (`baa3408`): `Permissions-Policy: geolocation=()`, gói JS không còn mã định vị, `/tai-ung-dung` đã gọn, `/api/*` chạy không cần
      `RANH_GIOI`. Còn 👤: đăng nhập thật bằng tài khoản lãnh đạo + nhập liệu (không bật GPS), vỏ Android (APK cũ: xuất Excel); xoá secret
      `RANH_GIOI` (`npx wrangler secret delete RANH_GIOI` trong `apps/api`, auto mode chặn agent); APK mới không quyền vị trí khi phát hành kế

Tiêu chí nghiệm thu: lãnh đạo xem/giám sát toàn xã không bị hỏi GPS; quy tắc GPS (nếu còn) chỉ áp cho thao tác ghi và chỉ một câu
thông báo; trang chủ không còn liên kết tải APK; `/tai-ung-dung` chỉ còn nút tải + cách cài.

## Phase 12 - Giới thiệu gọn, bắt buộc cập nhật, chuẩn hoá địa chỉ + họ tên [x]

Chủ dự án giao 21/12/2026.

- [x] Màn Giới thiệu chỉ còn khối "Hệ thống quản lý lao động xã Núi Cấm" (Ứng dụng Android, Giao diện, Đơn vị vận hành); bỏ mục
      "Cách dùng dữ liệu" (`docs/BVDLCN.md` không nhắc màn này; thông báo cho người dân vẫn ở mục 7 để niêm yết)
- [x] Bắt buộc cập nhật (ADR-0010): bản kê `/phien-ban.json` (không cache) sinh lúc build; giao diện web cũ hơn bản đang chạy ⇒
      hộp thoại bắt buộc "Cập nhật ngay" (tải lại); APK cũ hơn bản đã phát hành (`apps/android/ban-phat-hanh.json`, do
      `tools/android/phat-hanh-apk.sh` ghi sau khi tải tệp lên) ⇒ hộp thoại bắt buộc "Tải bản mới"; kiểm lúc mở, lúc quay lại app,
      mỗi 15 phút; test
- [x] Địa chỉ thường trú của hộ = "Tổ N, ấp X, xã Núi Cấm, tỉnh An Giang" do máy chủ dựng từ tổ cũ, ấp cũ (không có thì ấp mới), xã,
      tỉnh; bỏ ô nhập tự do (biểu mẫu chỉ hiện xem trước); chuyển hộ, nhập dữ liệu cũng dựng lại; test
- [x] Họ tên chuẩn hoá chữ hoa đầu từ ("NGUYỄN VĂN A" ⇒ "Nguyễn Văn A") khi lưu hộ, thành viên; Kiểm tra lỗi báo họ tên chủ hộ có
      chữ số/ký hiệu
- [x] Công cụ `tools/nhap-du-lieu/chuan-hoa-ho.mjs` (đã viết; chạy thử trên production 21/12/2026 sau rà độc lập - chỉ hộ chưa xoá, kỳ đang mở, có khoá bảng, gồm họ tên thành viên: 4.687 hộ, họ tên 4.687, địa chỉ 4.687,
      0 hộ thiếu danh mục) (chạy thử mặc định, `--ghi` một giao dịch + nhật ký) và chạy trên production, đối chiếu số đếm -
      22/12/2026 (chủ dự án cho phép): `--ghi` chuẩn hoá 4.687/4.687 hộ (họ tên 4.687, địa chỉ 4.687, 4.687 dòng nhật ký
      `chuan_hoa`); chạy thử lại 0 hộ cần đổi; đếm trên CSDL: 4.687/4.687 địa chỉ đúng mẫu "(Tổ N, )ấp X, xã Núi Cấm, tỉnh An
      Giang" (1.941 hộ có tổ), 0 họ tên chủ hộ còn viết hoa toàn bộ
- [x] Lint, test, build, rà độc lập; triển khai; kiểm trên site thật - 22/12/2026: PR #68 gộp (`cc5f7ff`), Triển khai đạt; site thật
      `/phien-ban.json` `no-store`, `giao_dien` trùng tệp JS + CSS vào của `/`, `/api/suc-khoe` 200, `/api/toi` 401
      21/12/2026: lint, typecheck, 226 test (PGlite + Postgres 18 thật), build; 3 kịch bản trình duyệt đạt (24/24, 7/7, 35/35 - lượt
      đầu 34/35 mục giữ vị trí cuộn, chạy lại 2 lượt đạt: chập chờn đã biết); giả lập bản kê mới: hộp thoại web và APK hiện, Esc
      không đóng
      22/12/2026 (máy cài lại sau sự cố SSD 21/12): rà độc lập lượt 2 (Opus) trên bản cuối: không lỗi chặn; đã sửa 4 mục nên sửa -
      hộp thoại chờ khi biểu mẫu hộ/thành viên còn chữ chưa lưu (cả loại APK), bước gỡ app nhắc chờ gửi hết hàng đợi, mã bản dựng
      = tệp JS vào băm theo nội dung (gói JS bỏ mã commit: commit chỉ sửa API/tài liệu không bắt tải lại), build kiểm
      `ban-phat-hanh.json` (tên `YY.M.DDNN`, mã khớp tên, <= `versionCode`) - và các mục nhỏ. Lint, typecheck, 229 test, build;
      3 kịch bản trình duyệt 0 hỏng; thử hộp thoại với bản kê giả 5/5 (không chặn khi còn chữ chưa lưu, Esc không đóng, Cập nhật
      ngay tải lại hết hộp thoại)

Tiêu chí nghiệm thu: Giới thiệu không còn "Cách dùng dữ liệu"; mở bản cũ sau khi triển khai bản mới thấy hộp thoại bắt buộc; mọi hộ
trên production có địa chỉ đúng mẫu, họ tên chữ hoa đầu từ.
