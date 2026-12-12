#!/usr/bin/env bash
# Kiểm CHỈ ĐỌC trước khi triển khai qlld (Phase 9 "--kiem"). Không in giá trị bí mật nào.
# Dùng: bash tools/trien-khai/kiem.sh
set -u
CF=~/.config/tsumind/qlld-cloudflare-may.env
DB=~/.config/tsumind/qlld-supabase.env
REPO=xanuicam/qlld
loi=0
dat() { printf '  %-58s %s\n' "$1" "$2"; }
hong() { dat "$1" "THIẾU/LỖI: $2"; loi=$((loi + 1)); }

echo '1. Tệp bí mật trên máy (chỉ tên khoá, quyền)'
for t in "$CF" "$DB"; do
  if [ -f "$t" ]; then
    q=$(stat -c %a "$t")
    [ "$q" = 600 ] && dat "$t" "có, quyền 600" || hong "$t" "quyền $q, phải là 600"
  else
    hong "$t" 'chưa có'
  fi
done

echo '2. Token Cloudflare của máy'
if [ -f "$CF" ]; then
  # shellcheck disable=SC1090
  set -a; . "$CF"; set +a
  if [ -n "${CLOUDFLARE_API_TOKEN:-}" ] && [ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
    # Header đi qua stdin (-H @-) để token không nằm trong tham số dòng lệnh (ps, /proc).
    # Thử token của tài khoản trước, rồi token người dùng (đường thay thế ở bước 3.2 của hướng dẫn).
    for duong in "accounts/$CLOUDFLARE_ACCOUNT_ID" user; do
      tt=$(printf 'Authorization: Bearer %s\n' "$CLOUDFLARE_API_TOKEN" |
        curl -s -m 15 -H @- "https://api.cloudflare.com/client/v4/$duong/tokens/verify" |
        python3 -c 'import json,sys; d=json.load(sys.stdin); r=d.get("result") or {}; print(r.get("status","loi"), r.get("expires_on") or "khong-han")' 2>/dev/null)
      case "$tt" in active*) break ;; esac
    done
    case "$tt" in active*) dat 'token máy (verify)' "$tt" ;; *) hong 'token máy (verify)' "${tt:-không gọi được}" ;; esac
  else
    hong "$CF" 'cần CLOUDFLARE_API_TOKEN và CLOUDFLARE_ACCOUNT_ID'
  fi
fi

echo '3. Secret của Environment production trên GitHub (chỉ tên)'
ten=$(GH_TOKEN=$(gh auth token --user tsumind-tsudev) gh secret list -R "$REPO" --env production 2>/dev/null | cut -f1)
for s in CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID; do
  grep -qx "$s" <<<"$ten" && dat "$s" có || hong "$s" 'chưa có trong Environment production'
done

echo '4. CSDL (kết nối bằng qlld_app qua TLS)'
if [ -f "$DB" ]; then
  set -a; . "$DB"; set +a
  if [ -n "${DATABASE_URL:-}" ]; then
    kq=$(node --input-type=module -e '
      import postgres from "postgres";
      let sql;
      try {
        sql = postgres(process.env.DATABASE_URL, { ssl: "require", max: 1, prepare: false, connect_timeout: 10 });
        const [r] = await sql.unsafe("select current_user as u, (select count(*)::int from qlld.dia_ban) as dia_ban, (select count(*)::int from qlld.ky_nhap_lieu where trang_thai = $$mo$$) as ky_mo");
        console.log(`ok ${r.u} dia_ban=${r.dia_ban} ky_mo=${r.ky_mo}`);
      } catch (e) { console.log("loi " + (e.code ?? e.name)); } finally { await sql?.end({ timeout: 2 }); }' 2>&1 | tail -1)
    case "$kq" in ok*) dat 'truy vấn thử' "$kq" ;; *) hong 'truy vấn thử' "$kq" ;; esac
  fi
fi

echo '5. Tên miền và nhà cung cấp đăng nhập'
getent hosts qlld.xanuicam.vn >/dev/null && dat 'DNS qlld.xanuicam.vn' có || dat 'DNS qlld.xanuicam.vn' 'chưa có (Worker tự tạo khi triển khai lần đầu)'
st=$(curl -s -m 15 -o /dev/null -w '%{http_code}' https://qlld.xanuicam.vn/api/suc-khoe)
dat 'https://qlld.xanuicam.vn/api/suc-khoe' "$st"
st=$(curl -s -m 15 -o /dev/null -w '%{http_code}' https://id.xanuicam.vn/api/oidc/.well-known/openid-configuration)
[ "$st" = 200 ] && dat 'OIDC discovery của id.xanuicam.vn' 200 || hong 'OIDC discovery của id.xanuicam.vn' "$st (cần client qlld + OIDC_ENABLED ở ubnd)"

echo
[ "$loi" -eq 0 ] && echo 'ĐỦ ĐIỀU KIỆN triển khai.' || echo "Còn $loi mục chưa đạt."
exit "$((loi > 0))"
