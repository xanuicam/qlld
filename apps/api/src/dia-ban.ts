import { Hono } from 'hono';
import type { Db } from '@qlld/db';
import type { NguoiDung } from '@qlld/shared';

// Danh sách địa bàn nằm trong phạm vi người dùng (cho bộ lọc nối tầng ở giao diện).
// Phạm vi lấy từ phiên, không nhận từ client nên không cần canQuyen riêng; mọi người đã đăng nhập đều có ít nhất quyền xem phạm vi của mình.
export function tuyenDiaBan(db: Db) {
  const r = new Hono<{ Variables: { nguoi: NguoiDung } }>();
  r.get('/', async (c) => {
    const { diaBan } = c.get('nguoi');
    const muc = await db.query(
      `select duong_dan, cap, ten from qlld.dia_ban
       where duong_dan = $1 or left(duong_dan, length($1) + 1) = $1 || '/'
       order by duong_dan`,
      [diaBan],
    );
    return c.json({ muc });
  });
  // Danh mục ấp cũ trước sáp nhập + bảng tổ của ấp bị tách (ADR-0008): dữ liệu chung, không phải dữ liệu cá nhân.
  r.get('/ap-cu', async (c) => {
    const muc = await db.query(
      'select ma, ten, xa_cu, ap_moi, ghi_chu from qlld.ap_cu order by thu_tu, ma',
    );
    const to = await db.query('select ap_cu, so_to, ap_moi from qlld.to_cu order by ap_cu, so_to');
    return c.json({ muc, to });
  });
  return r;
}

export function tuyenKy(db: Db) {
  const r = new Hono();
  r.get('/', async (c) => {
    const muc = await db.query('select nam, trang_thai from qlld.ky_nhap_lieu order by nam desc');
    return c.json({ muc });
  });
  return r;
}
