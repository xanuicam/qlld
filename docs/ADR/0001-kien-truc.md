# ADR-0001 - Kiến trúc hệ thống quản lý lao động xã Núi Cấm

Trạng thái: Chấp nhận (12/12/2026, chủ dự án chốt).

## Bối cảnh

Hệ thống thay công cụ nhập liệu cung - cầu lao động cấp xã/thôn. Dữ liệu là dữ liệu cá nhân (Luật BVDLCN 91/2025/QH15,
NĐ 13/2023). Chi phí vận hành mục tiêu 0 đồng; dùng chung hạ tầng UBND xã (`*.xanuicam.vn`).

## Quyết định

- **API**: Cloudflare Workers + Hono, TypeScript `strict`. Một Worker, route `/api/*`.
- **Dữ liệu**: Supabase (Postgres) của UBND, schema riêng `qlld`; mọi truy vấn qua API, client không chạm DB trực tiếp.
- **Tệp** (ảnh, đính kèm): R2, truy cập qua API có kiểm quyền.
- **Danh tính**: OIDC với `id.xanuicam.vn`; tài khoản tạo ở `quantri.xanuicam.vn`. Phiên bằng cookie `HttpOnly`+`Secure`+`SameSite`, có CSRF.
- **Phân quyền**: theo địa bàn (tỉnh/huyện/xã/thôn), định nghĩa một chỗ ở `packages/shared`, mọi route gọi `canQuyen`.
- **Giao diện**: React + Vite, PWA (Windows/Android/trình duyệt). Android là vỏ nạp cùng mã web (ADR-0002).
- **Nhật ký**: mọi sửa/xoá ghi bảng nhật ký bất biến (chỉ INSERT).
- **Repo**: Public, chỉ chứa mã; CI quét lịch sử Git tìm dữ liệu cá nhân và bí mật.

## Hệ quả

- Không máy chủ riêng; giới hạn gói free Workers (3 MB nén) được kiểm bằng `build` trong CI.
- Phụ thuộc id.xanuicam.vn: client OIDC `qlld` phải đăng ký ở repo ubnd (phiếu XD ở Phase 2).
- Dữ liệu ở máy chủ (khác nguyên tắc "dữ liệu ở thiết bị" của sản phẩm TsuMIND vì đây là hệ thống hành chính nhiều người dùng của UBND, không thuộc hệ sản phẩm TsuMIND).
