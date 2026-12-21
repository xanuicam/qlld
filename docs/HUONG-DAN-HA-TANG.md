# Hướng dẫn chủ dự án chuẩn bị hạ tầng cho qlld

Làm theo thứ tự. Mỗi bước ghi rõ **ai làm**. Không dán giá trị bí mật vào chat, commit hay phiếu: chỉ ghi vào tệp quyền `600` như hướng dẫn. Agent chỉ đọc tệp qua `set -a; . <tệp>; set +a` và nạp qua stdin.

Kiểm bất cứ lúc nào (chỉ đọc, không in giá trị): `bash tools/trien-khai/kiem.sh`.

## Bước 1 - Bảo vệ nhánh `main` (chủ dự án, 1 lệnh)

Hook không cho agent ghi ruleset. Tệp đã soạn sẵn ở `~/.cache/qlld-ruleset.json`: chặn xoá nhánh, chặn force-push, bắt buộc qua PR và 4 check CI. Chạy:

```bash
GH_TOKEN=$(gh auth token --user tsumind-tsudev) gh api -X POST repos/xanuicam/qlld/rulesets --input ~/.cache/qlld-ruleset.json
```

## Bước 2 - Quyền máy ảo Android (chủ dự án, 2 lệnh)

```bash
sudo usermod -aG kvm tsumind
```

Sau đó, trong PowerShell của Windows: `wsl --shutdown`, rồi mở lại terminal. Kiểm: `id -nG` có chữ `kvm`. Cách thay thế: cắm điện thoại Android đã bật "Gỡ lỗi USB" và chia sẻ vào WSL bằng `usbipd`.

## Bước 3 - Hai token Cloudflare của tài khoản UBND (chủ dự án)

Tên miền `xanuicam.vn` nằm ở tài khoản Cloudflare của UBND, nên token là loại **riêng dự án** (tầng 2, ADR-0003). Cần **hai** token: CI và máy agent không dùng chung.

### 3.1 Lấy Account ID

Cloudflare Dashboard › chọn tài khoản UBND › trang **Account home** › cột phải có **Account ID** (32 ký tự). Account ID không phải bí mật, nhưng vẫn ghi vào cùng tệp cho gọn.

### 3.2 Tạo token CI (dùng để `wrangler deploy` trong GitHub Actions)

1. Dashboard › **Manage Account › Account API Tokens › Create Token › Create Custom Token**.
   Nếu tài khoản chưa có mục "Account API Tokens" thì dùng **My Profile › API Tokens › Create Token** (token người dùng, chọn đúng tài khoản UBND ở bước 3).
2. Tên: `qlld-ci-deploy`.
3. Quyền (Permissions):
   - Account › **Workers Scripts** › **Edit**. Chỉ quyền này.
   - **Không** cấp DNS Edit. Token có quyền đó sửa được cả `id.xanuicam.vn`, tức chiếm được trang đăng nhập của UBND nếu token bị lộ. Tên miền riêng sẽ gắn tay một lần ở bước 3.4.
4. Account Resources: **Include › tài khoản UBND**.
5. Client IP Address Filtering: **để trống** (máy chạy GitHub Actions đổi IP liên tục).
6. TTL: từ hôm nay tới **tối đa 30 ngày** sau.
7. **Create Token** › chép giá trị (chỉ hiện một lần).

Ghi vào tệp (không đi qua lịch sử lệnh):

```bash
install -m 600 /dev/null ~/.config/tsumind/qlld-cloudflare-ci.env
nano ~/.config/tsumind/qlld-cloudflare-ci.env
```

Nội dung, đúng hai dòng:

```
CLOUDFLARE_API_TOKEN=<giá trị token CI>
CLOUDFLARE_ACCOUNT_ID=<Account ID>
```

### 3.3 Tạo token máy agent (đặt secret cho Worker, kiểm trạng thái)

Như 3.2, khác ở các điểm sau:

- Tên `qlld-may-agent`.
- Quyền: chỉ Account › **Workers Scripts** › **Edit** (đủ cho `wrangler secret put`).
- **Client IP Address Filtering**: Include IP hiện tại của máy. Xem IP bằng `curl -s https://api.ipify.org`.
- TTL **tối đa 30 ngày**.

Ghi vào `~/.config/tsumind/qlld-cloudflare-may.env` (cũng `install -m 600 ...`, cùng hai khoá `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).

### 3.4 Gắn tên miền riêng (một lần, sau lần triển khai đầu tiên)

Khi agent báo Worker `qlld` đã có trên Cloudflare: Dashboard › **Workers & Pages › qlld › Settings › Domains & Routes › Add › Custom domain** › nhập `qlld.xanuicam.vn` › **Add domain**. Cloudflare tự tạo bản ghi DNS và chứng chỉ.

### 3.5 Ghi hạn token vào sổ hạn

Chạy `python3 ~/.claude/hooks/so-han.py --help` rồi `so-han.py them ...` cho cả hai token, để hook nhắc trước khi hết hạn 14 ngày.

### 3.6 Thêm quyền Hyperdrive cho token máy agent (ADR-0004)

Worker không nối thẳng được pooler Supabase (chứng chỉ do CA riêng của Supabase ký), nên đi qua Cloudflare Hyperdrive.
Dashboard › **My Profile › API Tokens** › token `qlld-may-agent` › **Edit** › thêm hai dòng quyền:

- Account › **Hyperdrive** › **Edit**
- Account › **SSL and Certificates** › **Edit** (để nạp CA gốc của Supabase)

Giữ nguyên lọc IP và hạn. Bấm **Continue to summary › Update token**: giá trị token KHÔNG đổi, không phải sửa tệp `.env`.
Sau đó agent tự nạp CA, tạo cấu hình Hyperdrive và gắn vào Worker.

## Bước 4 - Supabase của UBND: schema `qlld` và vai trò `qlld_app` (chủ dự án, khoảng 10 phút)

Agent không cần, và không nên giữ, mật khẩu quản trị CSDL của UBND. Bạn tự chạy SQL trong giao diện Supabase. Agent chỉ nhận chuỗi kết nối của vai trò `qlld_app`, vai trò tối thiểu quyền.

1. **Sinh khối SQL** (trên máy, trong `~/projects/qlld`):
   ```bash
   node tools/trien-khai/gop-migration.mjs > ~/qlld-migration.sql
   ```
   Khối này gồm 6 migration trong một giao dịch. Nếu schema `qlld` đã có, khối tự dừng và không sửa gì.
2. Supabase Dashboard › project của UBND › **SQL Editor › New query** › dán toàn bộ nội dung `~/qlld-migration.sql` › **Run**. Kết quả phải là "Success. No rows returned". Sau đó xoá tệp: `rm ~/qlld-migration.sql`.
3. **Lấy hai thông tin không bí mật**:
   - Project ref: **Project Settings › General › Reference ID** (khoảng 20 ký tự thường).
   - Máy pooler: nút **Connect** › **Transaction pooler** › phần host, dạng `aws-0-ap-southeast-1.pooler.supabase.com`.
4. **Sinh mật khẩu và chuỗi kết nối** (không in ra màn hình):
   ```bash
   node tools/trien-khai/tao-ket-noi-db.mjs <project_ref> <may_pooler>
   ```
   Lệnh ghi `~/.config/tsumind/qlld-supabase.env` (giữ lại) và `~/.config/tsumind/qlld-dat-mat-khau.sql`.
5. Mở `qlld-dat-mat-khau.sql` bằng `nano`, chép dòng `alter role ...` vào SQL Editor, **Run**. Dòng này chỉ chứa chuỗi băm SCRAM-SHA-256, không có mật khẩu rõ, nên lịch sử SQL Editor và log của Postgres không giữ mật khẩu. Sau đó xoá: `shred -u ~/.config/tsumind/qlld-dat-mat-khau.sql`.
6. **Bật bắt buộc SSL**: Project Settings › Database › **SSL Configuration › Enforce SSL on incoming connections**. Bật cài đặt này không ảnh hưởng backend `ubnd` nếu backend đó đã dùng SSL. Nếu chưa chắc, hỏi phiên `ubnd` trước.
7. **KHÔNG** thêm `qlld` vào Settings › API › **Exposed schemas**.
8. **Địa bàn và kỳ nhập liệu thật** (13/12/2026: không còn cấp huyện; mã địa bàn là `tỉnh/xã/ấp`, mã ấp trùng mã `ubnd` đang dùng). Một khối SQL gồm migration 0007 (bỏ cấp huyện) và địa bàn xã Núi Cấm (7 ấp) cùng kỳ nhập liệu 2026:
   ```bash
   { node tools/trien-khai/gop-migration.mjs --tu 0007; cat packages/db/src/du-lieu/dia-ban-nui-cam.sql; } > ~/qlld-migration.sql
   ```
   Dán toàn bộ `~/qlld-migration.sql` vào SQL Editor › **Run** (kết quả "Success. No rows returned"), rồi `rm ~/qlld-migration.sql`. Chạy lại không hỏng gì. Claim `qlld_dia_ban` do `id.xanuicam.vn` cấp phải đúng một trong các mã: `an-giang`, `an-giang/nui-cam`, `an-giang/nui-cam/<mã ấp>` với mã ấp `an-hoa`, `an-thanh`, `an-loi`, `thien-tue`, `vo-dau`, `tan-thanh`, `tan-dinh`.

## Bước 5 - Nhà cung cấp đăng nhập `id.xanuicam.vn` (phiên agent ở repo `ubnd`)

Việc này sửa máy chủ đăng nhập của `ubnd`, nên làm ở một phiên riêng. Mở terminal mới:

```bash
cd ~/projects/ubnd && claude
```

Gõ: `Làm phiếu logs/handover/20261212-XD-qlld-client-oidc.md: thêm client OIDC qlld (web, redirect https), scope qlld, claim qlld_vai_tro + qlld_dia_ban và nơi gán ở quantri, bật OIDC_ENABLED, cho Worker qlld gọi /api/oidc/token qua Cloudflare. Điền mục Kết quả của phiếu khi xong.`

Lưu ý: repo `ubnd` đang ở nhánh `docs/kg6-docs-go-chu-kiosk`, có 1 commit chưa đẩy từ 3 ngày trước. Phiên đó cần xử lý nhánh này trước.

## Bước 6 - Phiên qlld kế tiếp (agent)

Khi đã có các tệp ở bước 3-4 (bước 5 có thể làm song song), mở phiên ở `~/projects/qlld` và gõ:
`tiếp Phase 8: chạy tools/trien-khai/kiem.sh, nạp secret, triển khai, thử qlld.xanuicam.vn và Android, rồi Phase 9`.

Agent sẽ:

1. Chạy `bash tools/trien-khai/nap-secret.sh github` để đặt token CI vào Environment `production`.
2. Chạy lại workflow Triển khai, chờ `/api/suc-khoe` = 200. Báo chủ dự án gắn tên miền riêng (bước 3.4).
3. Chạy `bash tools/trien-khai/nap-secret.sh worker` để đặt `DATABASE_URL`, và thêm `OIDC_CLIENT_ID = "qlld"` vào `[vars]` của `wrangler.toml` khi `ubnd` đã xong.
4. Thử đăng nhập thật, các màn hình, Observatory/SSL Labs, vỏ Android; rồi sang Phase 9.

## Bước 7 - Phát hành APK Android (chủ dự án, ADR-0007)

- Tạo khoá ký MỘT LẦN trong cửa sổ terminal riêng (Ubuntu/WSL), không qua dấu `!` của Claude Code vì lệnh cần gõ mật khẩu (hỏi mật khẩu, không in; khoá ở `~/.config/tsumind/khoa-ky/qlld/upload.jks`, mật khẩu ở
  `~/.config/tsumind/qlld-android-upload.env`, quyền 600). Đã có khoá theo hướng dẫn cũ ở đúng chỗ đó thì bỏ qua bước này:
  ```bash
  tools/android/phat-hanh-apk.sh --tao-khoa
  ```
  Sao lưu ngay bản mã hoá (`age -p`) của khoá + tệp mật khẩu ra nơi an toàn. Mất khoá = máy đã cài không cập nhật được.
- Mỗi bản phát hành: tạo Release dạng nháp (`--draft`), rồi từ bản checkout `main` chạy `tools/android/phat-hanh-apk.sh <thẻ>` (script tự
  build mã của thẻ trong worktree tạm), xong mới công khai Release. Lần đầu, commit tệp `apps/android/chung-thu-ky.sha256` script vừa
  tạo (qua PR).
- Google Play: hoãn (ADR-0007). Khi cần: bật Play App Signing, tải lên đúng khoá này, khai Data safety theo `docs/BVDLCN.md` mục 2.

## Sau khi xong việc

Thu hồi token tạm khi không cần nữa. Token CI giữ tới khi tự hết hạn, rồi tạo token mới để thay.
