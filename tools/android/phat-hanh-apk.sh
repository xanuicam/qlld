#!/usr/bin/env bash
# Ký APK phát hành bằng khoá của chủ dự án (ngoài repo, ADR-0002) và đính vào GitHub Release (ADR-0007).
# Trang /tai-ung-dung trỏ tới releases/latest/download/qlld.apk, nên MỖI bản phát hành phải chạy lệnh này.
#
#   tools/android/phat-hanh-apk.sh --tao-khoa   # một lần: tạo khoá ký (hỏi mật khẩu, không in ra)
#   tools/android/phat-hanh-apk.sh v26.12.1601  # chạy từ main: build thẻ trong worktree tạm, ký, kiểm, đính vào Release
#
# Release mới: tạo dạng nháp (`gh release create <thẻ> --draft`), chạy lệnh này, rồi mới công khai - nếu không, nút tải
# (releases/latest) trả 404 trong lúc chờ.
#
# Mất khoá = máy đã cài không cập nhật được nữa (phải gỡ rồi cài lại). Sao lưu bản mã hoá `age -p` của tệp .jks
# và tệp mật khẩu ra nơi an toàn ngay sau khi tạo.
set -euo pipefail

REPO=xanuicam/qlld
THU_MUC_KHOA="$HOME/.config/tsumind/khoa-ky/qlld"
# Tên theo docs/HUONG-DAN-HA-TANG.md bước 7 (khoá tạo theo hướng dẫn cũ vẫn dùng được).
KHOA="$THU_MUC_KHOA/upload.jks"
TEP_MK="$HOME/.config/tsumind/qlld-android-upload.env" # ANDROID_KEYSTORE_PASSWORD=...
BI_DANH=upload
GOC="$(cd "$(dirname "$0")/../.." && pwd)"
VAN_TAY_CHUAN="$GOC/apps/android/chung-thu-ky.sha256" # vân tay SHA-256 chứng thư ký (công khai)

loi() { echo "LỖI: $*" >&2; exit 1; }

# Đọc mật khẩu từ tệp KEY=VALUE mà KHÔNG nạp bằng `.` (ký tự đặc biệt trong mật khẩu không bị shell diễn giải).
doc_mat_khau() {
  local dong
  IFS= read -r dong < "$TEP_MK" || [ -n "$dong" ] || loi "tệp mật khẩu rỗng: $TEP_MK"
  [ "${dong%%=*}" = ANDROID_KEYSTORE_PASSWORD ] || loi "tệp $TEP_MK phải có dòng đầu ANDROID_KEYSTORE_PASSWORD=..."
  ANDROID_KEYSTORE_PASSWORD="${dong#ANDROID_KEYSTORE_PASSWORD=}"
  export ANDROID_KEYSTORE_PASSWORD
}

tao_khoa() {
  [ -e "$KHOA" ] && loi "đã có khoá $KHOA - không tạo đè (tạo đè = mất khả năng cập nhật)."
  [ -e "$TEP_MK" ] && loi "đã có $TEP_MK mà chưa có khoá - kiểm tra lại bản khôi phục, không ghi đè."
  command -v keytool >/dev/null || loi "thiếu keytool (cài JDK)."
  # Lệnh `!` của Claude Code, CI... không có bàn phím: read thoát im lặng, nên báo rõ.
  [ -t 0 ] || loi "cần gõ mật khẩu: chạy lệnh này trong cửa sổ terminal riêng (Ubuntu/WSL), không qua dấu ! của Claude Code."
  mkdir -p -m 700 "$THU_MUC_KHOA"
  local mk mk2
  read -rs -p "Mật khẩu khoá ký (>= 12 ký tự; chữ, số, . _ - @ +): " mk; echo
  read -rs -p "Nhập lại: " mk2; echo
  [ "$mk" = "$mk2" ] || loi "hai lần nhập không khớp."
  [ "${#mk}" -ge 12 ] || loi "mật khẩu quá ngắn."
  [[ "$mk" =~ ^[A-Za-z0-9._@+-]+$ ]] || loi "mật khẩu chỉ dùng chữ, số và . _ - @ + (để tệp KEY=VALUE an toàn khi công cụ khác nạp)."
  (umask 077; printf 'ANDROID_KEYSTORE_PASSWORD=%s\n' "$mk" > "$TEP_MK")
  ANDROID_KEYSTORE_PASSWORD="$mk" keytool -genkeypair -keystore "$KHOA" -storetype PKCS12 \
    -alias "$BI_DANH" -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=QL lao dong Nui Cam, O=UBND xa Nui Cam, C=VN" \
    -storepass:env ANDROID_KEYSTORE_PASSWORD -keypass:env ANDROID_KEYSTORE_PASSWORD
  chmod 600 "$KHOA" "$TEP_MK"
  echo "Đã tạo khoá: $KHOA (mật khẩu ở $TEP_MK, quyền 600)."
  echo "Việc tiếp: sao lưu mã hoá, ví dụ: tar -C ~/.config/tsumind -c khoa-ky/qlld qlld-android-upload.env | age -p > ~/qlld-khoa-ky.tar.age"
  echo "  rồi chép ~/qlld-khoa-ky.tar.age ra ổ ngoài/đám mây (KHÔNG đặt trong thư mục repo) và nhớ mật khẩu age."
}

# Chạy từ bản checkout `main` (script và vân tay chứng thư ở đây); mã của thẻ được build trong một git worktree tạm.
phat_hanh() {
  local the="$1" bt
  [[ "$the" =~ ^v[0-9]{2}\.[0-9]{1,2}\.[0-9]{4}$ ]] || loi "thẻ phải dạng vYY.M.DDNN, ví dụ v26.12.1601."
  [ -f "$KHOA" ] && [ -f "$TEP_MK" ] || loi "chưa có khoá ký - chạy: $0 --tao-khoa"
  bt="$(ls -d "${ANDROID_HOME:?thiếu ANDROID_HOME}"/build-tools/* | sort -V | tail -1)"
  cd "$GOC"
  git fetch -q --tags origin
  git rev-parse -q --verify "$the^{commit}" >/dev/null || loi "không có thẻ $the."
  GH_TOKEN="$(gh auth token --user tsumind-tsudev)" gh release view "$the" -R "$REPO" >/dev/null || loi "chưa có Release $the."

  # Capacitor cần JDK 21; máy có JDK 17 mặc định thì dùng bản 21 cài riêng nếu có.
  if ! java -version 2>&1 | grep -qE 'version "(2[1-9]|[3-9][0-9])'; then
    [ -x "$HOME/tools/jdk-21/bin/java" ] || loi "cần JDK 21 (đặt JAVA_HOME)."
    export JAVA_HOME="$HOME/tools/jdk-21" PATH="$HOME/tools/jdk-21/bin:$PATH"
  fi

  RA="$(mktemp -d)"
  trap 'git -C "$GOC" worktree remove --force "$RA/src" 2>/dev/null; rm -rf "$RA"' EXIT
  git worktree add -q --detach "$RA/src" "$the"
  grep -q "versionName \"${the#v}\"" "$RA/src/apps/android/android/app/build.gradle" || loi "versionName của thẻ khác ${the#v}."
  (
    cd "$RA/src"
    npm ci --no-audit --no-fund
    npm run build --workspace=@qlld/web
    cd apps/android && npx cap sync android && cd android && ./gradlew assembleRelease --no-daemon -q
  )

  "$bt/zipalign" -p -f 4 "$RA/src/apps/android/android/app/build/outputs/apk/release/app-release-unsigned.apk" "$RA/can.apk"
  doc_mat_khau
  "$bt/apksigner" sign --ks "$KHOA" --ks-key-alias "$BI_DANH" \
    --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEYSTORE_PASSWORD \
    --out "$RA/qlld.apk" "$RA/can.apk"
  unset ANDROID_KEYSTORE_PASSWORD
  "$bt/apksigner" verify --min-sdk-version 26 "$RA/qlld.apk"

  local van_tay
  van_tay="$("$bt/apksigner" verify --print-certs "$RA/qlld.apk" | sed -n 's/^.*Signer.*certificate SHA-256 digest: //p' | sort -u)"
  # apksigner cũ in "Signer #1 certificate ...", bản 37 in "V3.0 Signer: certificate ..."; một khoá thì chỉ một giá trị.
  [ "$(printf '%s\n' "$van_tay" | wc -l)" -eq 1 ] || loi "APK có nhiều chứng thư ký - không hỗ trợ."
  [ -n "$van_tay" ] || loi "không đọc được vân tay chứng thư."
  if [ -f "$VAN_TAY_CHUAN" ]; then
    [ "$van_tay" = "$(cat "$VAN_TAY_CHUAN")" ] || loi "APK ký bằng khoá KHÁC khoá đã phát hành - dừng, máy đã cài sẽ không cập nhật được."
  else
    echo "$van_tay" > "$VAN_TAY_CHUAN"
    echo "Lần đầu: đã ghi vân tay vào $VAN_TAY_CHUAN - commit tệp này (qua PR)."
  fi

  (cd "$RA" && sha256sum qlld.apk > qlld.apk.sha256)
  GH_TOKEN="$(gh auth token --user tsumind-tsudev)" gh release upload "$the" -R "$REPO" --clobber \
    "$RA/qlld.apk" "$RA/qlld.apk.sha256"
  echo "Xong: $the đã có qlld.apk ($(du -h "$RA/qlld.apk" | cut -f1)). Vân tay chứng thư SHA-256: $van_tay"

  # Bắt buộc cập nhật (ADR-0010): ghi bản APK mới nhất cho /phien-ban.json. Commit tệp này (qua PR) SAU khi Release đã công
  # khai: gộp + triển khai xong thì mọi máy cài bản cũ hơn bị yêu cầu cài bản này.
  local ma
  ma="$(sed -n 's/^ *versionCode \([0-9]*\).*/\1/p' "$RA/src/apps/android/android/app/build.gradle")"
  [ -n "$ma" ] || loi "không đọc được versionCode."
  printf '{\n  "ma": %s,\n  "ten": "%s"\n}\n' "$ma" "${the#v}" > "$GOC/apps/android/ban-phat-hanh.json"
  echo "Đã ghi apps/android/ban-phat-hanh.json (mã $ma)."
  echo "CHÚ Ý: KHÔNG build/triển khai web từ cây này trước khi công khai Release $the (người dùng sẽ bị dẫn tới liên kết 404)."
  echo "Thứ tự: công khai Release ⇒ commit tệp này qua PR ⇒ gộp, triển khai."
}

case "${1:-}" in
  --tao-khoa) tao_khoa ;;
  v*) phat_hanh "$1" ;;
  *) sed -n '2,9p' "$0"; exit 2 ;;
esac
