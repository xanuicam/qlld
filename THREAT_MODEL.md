# Mô hình đe doạ - qlld (v0.1, 12/12/2026)

Tài sản: dữ liệu hộ/nhân khẩu/việc làm (dữ liệu cá nhân), tài khoản cán bộ, nhật ký, khoá/token hạ tầng.

| #   | Đe doạ                             | Biện pháp                                                                                                 |
| --- | ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Lộ dữ liệu cá nhân qua repo Public | `.gitignore` chặn tệp dữ liệu; CI `kiem:du-lieu` + Gitleaks quét toàn lịch sử; pre-push hook; repo chỉ mã |
| 2   | Cán bộ xem/sửa ngoài địa bàn       | Ma trận quyền theo địa bàn ở `packages/shared`, mọi route `canQuyen`, test quyền (Phase 2)                |
| 3   | Chiếm phiên, CSRF, XSS             | Cookie `HttpOnly/Secure/SameSite`, CSRF token, `secureHeaders`, CSP chặt, không `innerHTML`               |
| 4   | Sửa/xoá dữ liệu không dấu vết      | Nhật ký bất biến (INSERT-only), xoá mềm + khôi phục                                                       |
| 5   | Lạm dụng API (dò, vét)             | Giới hạn tần suất, phân trang bắt buộc, xác thực mọi route trừ `/api/suc-khoe`                            |
| 6   | SQL injection                      | Truy vấn tham số hoá, không ghép chuỗi; xác thực đầu vào bằng schema                                      |
| 7   | Lộ bí mật CI/hạ tầng               | Secret chỉ ở Environment secret; action ghim SHA; token có hạn, phạm vi hẹp; không in giá trị             |
| 8   | Phụ thuộc có lỗ hổng/độc hại       | Dependabot, `npm audit --audit-level=high` chặn CI, lockfile                                              |
| 9   | Mất khoá ký Android                | Khoá ngoài repo, mã hoá khi sao lưu, chủ dự án giữ                                                        |
| 10  | Nhập sai/trùng gây sai số liệu     | 9 luật kiểm tra dữ liệu lỗi, ràng buộc DB, nhật ký (Phase 4)                                              |

Rủi ro chấp nhận: phụ thuộc gói free Cloudflare/Supabase (giám sát hạn mức ở Phase 8).
