# Phiếu bàn giao P0 -> P1 (12/12/2026)

Đã làm: khảo sát mẫu (`docs/DAC-TA/KHAO-SAT-MAU.md`), kế hoạch (`docs/PLAN.md`), thư mục `~/projects/qlld` (git init, chưa remote).
Quyết định: Workers+Hono+Supabase UBND (schema `qlld`), PWA + vỏ Android, repo `xanuicam/qlld` Public chỉ mã.
Phiên P1 làm: tạo repo (token xanuicam qua `tsu-kv`/GH_TOKEN, không `gh auth switch`), khung monorepo, CI, ADR, THREAT_MODEL.
Cần chủ dự án: (1) token GitHub quyền tạo repo ở org xanuicam; (2) token Cloudflare zone xanuicam.vn (kho `UBND`, bó
`ubnd-cloudflare-pages`); (3) xác nhận dùng chung Supabase UBND. Việc ngoài phạm vi (id./quantri. cần đăng ký client OIDC
mới `qlld`): lập phiếu XD ở `~/projects/ubnd/logs/handover/` ở P2, KHÔNG sửa repo ubnd.
Bẫy: không chép họ tên/địa chỉ từ hệ thống mẫu vào repo; AKB slug lấy theo cwd - chạy `akb` trong `~/projects/qlld` từ P1.
