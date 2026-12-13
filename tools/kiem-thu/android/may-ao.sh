#!/usr/bin/env bash
# Thử vỏ Android trên máy ảo (API 28, ảnh "default" cho phép adb root) mà không cần hạ tầng thật.
#   may-ao.sh chung-chi        sinh CA + chứng chỉ cho qlld.xanuicam.vn, id.xanuicam.vn (ở ~/.cache, không vào repo)
#   may-ao.sh gan  [serial]    adb root, bind-mount tạm hosts + CA vào máy ảo, adb reverse tcp:443
#   may-ao.sh tra  [serial]    gỡ mọi thứ trên (máy ảo dùng chung: BẮT BUỘC chạy khi xong), gỡ gói, adb unroot
# Mọi thay đổi là bind-mount trong RAM: khởi động lại máy ảo cũng xoá sạch.
set -euo pipefail
THU_MUC="${QLLD_ANDROID_THU:-$HOME/.cache/qlld-android-thu}"
lenh="${1:-}"
serial="${2:-emulator-5554}"
a() { adb -s "$serial" "$@"; }

case "$lenh" in
chung-chi)
  install -d -m 700 "$THU_MUC"
  cd "$THU_MUC"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 7 \
    -subj "/CN=qlld thu cuc bo - KHONG TIN" -keyout ca.key -out ca.crt \
    -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign"
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -subj "/CN=qlld.xanuicam.vn" \
    -keyout may-chu.key -out may-chu.csr
  printf 'subjectAltName=DNS:qlld.xanuicam.vn,DNS:id.xanuicam.vn\nextendedKeyUsage=serverAuth\n' >ext.cnf
  openssl x509 -req -in may-chu.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 7 \
    -extfile ext.cnf -out may-chu.crt
  chmod 600 ./*.key
  # Android 9 tìm CA hệ thống theo tên <subject_hash_old>.0
  cp ca.crt "$(openssl x509 -in ca.crt -noout -subject_hash_old).0"
  echo "Đã sinh ở $THU_MUC (hạn 7 ngày)."
  ;;
gan)
  ca=$(ls "$THU_MUC"/*.0)
  a root >/dev/null
  a wait-for-device
  if a shell 'grep -q " /system/etc/hosts " /proc/mounts'; then
    echo "Đã gắn từ trước; chạy '$0 tra $serial' trước khi gắn lại." >&2
    exit 1
  fi
  a shell 'mkdir -p /data/local/tmp/qlld/cacerts && cp /system/etc/security/cacerts/* /data/local/tmp/qlld/cacerts/'
  a push "$ca" /data/local/tmp/qlld/cacerts/ >/dev/null
  a shell 'cp /system/etc/hosts /data/local/tmp/qlld/hosts &&
    printf "127.0.0.1 qlld.xanuicam.vn\n127.0.0.1 id.xanuicam.vn\n" >> /data/local/tmp/qlld/hosts &&
    chmod 644 /data/local/tmp/qlld/hosts /data/local/tmp/qlld/cacerts/* &&
    chcon -R u:object_r:system_file:s0 /data/local/tmp/qlld &&
    mount -o bind /data/local/tmp/qlld/cacerts /system/etc/security/cacerts &&
    mount -o bind /data/local/tmp/qlld/hosts /system/etc/hosts'
  a reverse tcp:443 tcp:8443
  echo "Đã gắn trên $serial. Xong việc chạy: $0 tra $serial"
  ;;
tra)
  a reverse --remove tcp:443 || true
  a shell 'umount /system/etc/hosts; umount /system/etc/security/cacerts; rm -rf /data/local/tmp/qlld' || true
  a uninstall vn.xanuicam.qlld >/dev/null 2>&1 || true
  a unroot >/dev/null || true
  a wait-for-device
  if a shell 'grep -q xanuicam /system/etc/hosts'; then echo "CẢNH BÁO: hosts vẫn còn tên xanuicam" >&2; else echo "hosts đã sạch"; fi
  ;;
*)
  sed -n '2,6p' "$0"
  exit 2
  ;;
esac
