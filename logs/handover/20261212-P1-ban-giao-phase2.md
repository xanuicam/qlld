# Phiếu bàn giao P1 -> P2 (12/12/2026)

Đã làm: repo `xanuicam/qlld` (Public), PR #1 (nhánh `p1-khung`) CI xanh: format, lint, typecheck, test, build, Gitleaks (ghim sha256), quét dữ liệu cá nhân toàn lịch sử, `npm audit`.

Chặn (cần chủ dự án):

1. `xanuicam` nằm NGOÀI phạm vi tài khoản máy (`tai-khoan-may.tsv`: UBND) nên `duyet-pr.py` trả NGOÀI-MÁY; agent không tự duyệt/gộp PR #1. Gộp PR #1 bằng tài khoản của chủ dự án.
2. Hook agent chặn `gh api` ghi bảo vệ nhánh. Sau khi gộp, đặt bảo vệ `main`: cần PR, check bắt buộc "Định dạng, lint, kiểu, test, build" và "Quét bí mật và dữ liệu cá nhân trong lịch sử Git", cấm force-push.
3. Commit đầu (`ebc7b08`) có email giả `noreply@example.invalid`; các commit sau mang noreply của tài khoản người duyệt. Nếu muốn PR của máy sạch, tạo lại commit bằng email tài khoản máy.

Bẫy: hook `[Quyền agent]` chặn lệnh Bash chứa chuỗi kiểu glob đôi sao hoặc spread-new-Set (kể cả trong heredoc/comment) - ghi tệp bằng công cụ Write.

Phase 2 cần: client OIDC `qlld` ở id.xanuicam.vn (phiếu XD vào `~/projects/ubnd/logs/handover/`), Supabase UBND (schema `qlld`).
