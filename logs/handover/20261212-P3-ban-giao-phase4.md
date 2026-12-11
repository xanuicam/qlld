# Phiếu bàn giao P3 -> P4 (12/12/2026)

Nhánh `p3-ho-gia-dinh` (xếp trên `p2-csdl-xac-thuc`, PR #3).

Đã làm: `0002_danh_muc.sql`; `packages/shared`: `danh-muc.ts`, `ho.ts` (zod: tạo/sửa/lọc, phím tắt); `packages/db`: `Db` + `pglite.ts` (adapter test); `apps/api`: `ho.ts`, `dia-ban.ts`; `apps/web`: `api.ts` (CSRF trong bộ nhớ), `ho/DanhSachHo.tsx`, `ho/FormHo.tsx`, `styles.css`.

Quy ước cho Phase 4:

- Quyền của bản ghi con (đối tượng) xét theo `dia_ban` của hộ cha; ngoài phạm vi trả 404.
- Mọi thao tác ghi: `db.giaoDich` + `ghiNhatKy` cùng giao dịch (hàm đang nằm trong `ho.ts`; tách ra dùng chung khi thêm bảng `doi_tuong`: cột `bang` hiện cố định 'ho').
- Schema sửa một phần KHÔNG được dùng `.partial()` trên schema có `.default()` (zod áp default, ghi đè dữ liệu) - xem `ho.ts` trong shared (`hoGoc`). Tra bảng phím/ánh xạ bằng `Object.hasOwn`.
- Dùng PGlite để kiểm SQL, không tạo role trên Postgres cục bộ của máy.
- F9 chưa làm (cần màn thành viên).
