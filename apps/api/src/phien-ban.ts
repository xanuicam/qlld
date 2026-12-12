import type { Context } from 'hono';

export const TIEU_DE_CO_SO = 'x-co-so-sua-luc';

// So phiên bản bản ghi bằng mili giây (JS Date không giữ micro giây của Postgres).
// Trả Response lỗi nếu client gửi cơ sở lỗi thời/sai định dạng, ngược lại null (không gửi cơ sở = ghi đè, hành vi cũ).
export function kiemPhienBan(
  c: Context,
  hienTai: Date | string,
  banHienTai: unknown,
): Response | null {
  const co = c.req.header(TIEU_DE_CO_SO);
  if (co === undefined) return null;
  const a = Date.parse(co);
  const b = new Date(hienTai).getTime();
  if (Number.isNaN(a)) return c.json({ loi: 'co_so_sai_dinh_dang' }, 400);
  if (a !== b) return c.json({ loi: 'xung_dot', ban_hien_tai: banHienTai }, 409);
  return null;
}
