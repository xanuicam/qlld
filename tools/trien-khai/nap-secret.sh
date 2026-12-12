#!/usr/bin/env bash
# Nạp bí mật vào nơi dùng QUA STDIN, không in giá trị:
#   - token Cloudflare cho CI  -> Environment secret `production` của GitHub
#   - DATABASE_URL             -> secret của Worker `qlld` (wrangler secret put)
# Dùng: bash tools/trien-khai/nap-secret.sh github|worker
set -euo pipefail
REPO=xanuicam/qlld
case "${1:-}" in
  github)
    T=~/.config/tsumind/qlld-cloudflare-ci.env
    [ -f "$T" ] || { echo "Thiếu $T"; exit 1; }
    set -a; . "$T"; set +a
    for s in CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID; do
      [ -n "${!s:-}" ] || { echo "Thiếu $s trong $T"; exit 1; }
      printf '%s' "${!s}" | GH_TOKEN=$(gh auth token --user tsumind-tsudev) gh secret set "$s" -R "$REPO" --env production
      echo "Đã đặt $s (Environment production)."
    done
    ;;
  worker)
    C=~/.config/tsumind/qlld-cloudflare-may.env
    D=~/.config/tsumind/qlld-supabase.env
    for t in "$C" "$D"; do [ -f "$t" ] || { echo "Thiếu $t"; exit 1; }; done
    set -a; . "$C"; . "$D"; set +a
    [ -n "${DATABASE_URL:-}" ] || { echo "Thiếu DATABASE_URL trong $D"; exit 1; }
    cd "$(dirname "$0")/../../apps/api"
    printf '%s' "$DATABASE_URL" | npx wrangler secret put DATABASE_URL >/dev/null
    echo 'Đã đặt secret DATABASE_URL cho Worker qlld.'
    ;;
  *)
    echo 'Cách dùng: bash tools/trien-khai/nap-secret.sh github|worker'
    exit 2
    ;;
esac
