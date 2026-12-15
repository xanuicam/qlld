#!/usr/bin/env bash
# Nạp bí mật vào nơi dùng QUA STDIN, không in giá trị:
#   - token Cloudflare cho CI  -> Environment secret `production` của GitHub
#   - DATABASE_URL             -> secret của Worker `qlld` (wrangler secret put)
#   - ranh giới xã (GeoJSON)   -> secret RANH_GIOI của Worker (ADR-0005; không commit vì repo Public)
# Dùng: bash tools/trien-khai/nap-secret.sh github|worker|ranh-gioi <tep.geojson>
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
  ranh-gioi)
    C=~/.config/tsumind/qlld-cloudflare-may.env
    [ -f "$C" ] || { echo "Thiếu $C"; exit 1; }
    [ -f "${2:-}" ] || { echo 'Thiếu tệp GeoJSON ranh giới.'; exit 2; }
    GON=$(node "$(dirname "$0")/ranh-gioi.mjs" "$2")
    set -a; . "$C"; set +a
    cd "$(dirname "$0")/../../apps/api"
    printf '%s' "$GON" | npx wrangler secret put RANH_GIOI >/dev/null
    echo 'Đã đặt secret RANH_GIOI cho Worker qlld.'
    ;;
  *)
    echo 'Cách dùng: bash tools/trien-khai/nap-secret.sh github|worker|ranh-gioi <tep.geojson>'
    exit 2
    ;;
esac
