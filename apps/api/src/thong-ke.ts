import { Hono } from 'hono';
import type { Db } from '@qlld/db';
import { canQuyen, tuoiNghiHuuToiDaThang, type NguoiDung } from '@qlld/shared';
import { bamSha256 } from './bao-mat';
import { TRONG_PHAM_VI, TRONG_TUOI_LD } from './bao-cao-sql';

// Thống kê gọn cho trang chủ. Có ETag: client hỏi lại mỗi phút, không đổi thì 304 (gần như không tốn tài nguyên gói free).
export function tuyenThongKe(db: Db) {
  const r = new Hono<{ Variables: { nguoi: NguoiDung } }>();
  r.get('/trang-chu', async (c) => {
    const nguoi = c.get('nguoi');
    if (!canQuyen(nguoi, 'xem', nguoi.diaBan)) return c.json({ loi: 'khong_du_quyen' }, 403);
    const ky = (
      await db.query<{ nam: number | null }>('select max(nam)::int as nam from qlld.ky_nhap_lieu')
    )[0]?.nam;
    if (!ky) return c.json({ ky_nam: null, so_ho: 0, so_nguoi: 0 });
    const d = (
      await db.query<Record<string, number>>(
        `select count(distinct h.id)::int as so_ho,
          count(d.id)::int as so_nguoi,
          count(d.id) filter (where ${TRONG_TUOI_LD})::int as trong_tuoi_ld,
          count(d.id) filter (where d.co_viec_lam)::int as co_viec_lam,
          count(d.id) filter (where d.that_nghiep)::int as that_nghiep,
          count(d.id) filter (where d.khong_hdkt)::int as khong_hdkt,
          count(d.id) filter (where d.co_viec_lam and d.nganh = 'NN')::int as nn,
          count(d.id) filter (where d.co_viec_lam and d.nganh = 'CNXD')::int as cnxd,
          count(d.id) filter (where d.co_viec_lam and d.nganh = 'TMDV')::int as tmdv
         from qlld.ho h left join qlld.doi_tuong d on d.ho_id = h.id and d.da_xoa_luc is null
         where h.da_xoa_luc is null and h.ky_nam = $2 and ${TRONG_PHAM_VI('h.dia_ban', '$1')}`,
        [nguoi.diaBan, ky, tuoiNghiHuuToiDaThang('nam', ky), tuoiNghiHuuToiDaThang('nu', ky)],
      )
    )[0]!;
    const than = JSON.stringify({ ky_nam: ky, ...d });
    const etag = `"${(await bamSha256(than)).slice(0, 16)}"`;
    c.header('etag', etag);
    c.header('cache-control', 'private, no-cache');
    if (c.req.header('if-none-match') === etag) return c.body(null, 304);
    return c.body(than, 200, { 'content-type': 'application/json; charset=UTF-8' });
  });
  return r;
}
