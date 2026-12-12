import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { ghiNhatKy } from './nhat-ky';
import { kiemPhienBan } from './phien-ban';
import type { Db } from '@qlld/db';
import {
  canQuyen,
  hoLocSchema,
  hoSuaSchema,
  hoTaoSchema,
  type HanhDong,
  type NguoiDung,
} from '@qlld/shared';

type Env = { Variables: { nguoi: NguoiDung } };

interface HoDong {
  id: string;
  dia_ban: string;
  ky_nam: number;
  [k: string]: unknown;
}

const idSchema = z.uuid();

const thoatLike = (s: string) => s.replace(/[\\%_]/g, (m) => '\\' + m);

// Điều kiện "địa bàn nằm trong phạm vi $1" - không dùng LIKE vì mã địa bàn có thể chứa "_".
const TRONG_PHAM_VI = (cot: string, tham: string) =>
  `(${cot} = ${tham} or left(${cot}, length(${tham}) + 1) = ${tham} || '/')`;

const laTrungKhoa = (e: unknown) =>
  typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505';

async function docJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

export function tuyenHo(db: Db) {
  const r = new Hono<Env>();

  // Đọc một hộ; ngoài phạm vi hoặc không có đều trả 404 (không lộ sự tồn tại ngoài địa bàn).
  async function layHo(
    tx: Db,
    c: Context<Env>,
    id: string,
    hanhDong: HanhDong,
    khoaDong = false,
  ): Promise<HoDong | null> {
    const dong = (
      await tx.query<HoDong>(
        `select * from qlld.ho where id = $1 ${khoaDong ? 'for update' : ''}`,
        [id],
      )
    )[0];
    if (!dong || !canQuyen(c.get('nguoi'), hanhDong, dong.dia_ban)) return null;
    return dong;
  }

  async function kyDangMo(tx: Db, nam: number) {
    const k = await tx.query<{ trang_thai: string }>(
      'select trang_thai from qlld.ky_nhap_lieu where nam = $1',
      [nam],
    );
    return k[0]?.trang_thai === 'mo';
  }

  r.get('/', async (c) => {
    const nguoi = c.get('nguoi');
    const p = hoLocSchema.safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const loc = p.data;
    const phamVi = loc.dia_ban ?? nguoi.diaBan;
    if (!canQuyen(nguoi, 'xem', phamVi)) return c.json({ loi: 'khong_du_quyen' }, 403);
    if (loc.da_xoa && !canQuyen(nguoi, 'khoi_phuc', phamVi)) {
      return c.json({ loi: 'khong_du_quyen' }, 403);
    }

    const tham: unknown[] = [phamVi, loc.ky_nam ?? null];
    const dieuKien: string[] = [];
    dieuKien.push(loc.da_xoa ? 'da_xoa_luc is not null' : 'da_xoa_luc is null');
    if (loc.so_so !== undefined) dieuKien.push(`so_so = $${tham.push(loc.so_so)}`);
    if (loc.loai_ho) dieuKien.push(`loai_ho = $${tham.push(loc.loai_ho)}`);
    if (loc.q) {
      const mau = `%${thoatLike(loc.q)}%`;
      const n = tham.push(mau);
      dieuKien.push(`(ma_ho ilike $${n} escape '\\' or ho_ten_chu_ho ilike $${n} escape '\\')`);
    }
    if (loc.trung_ma) {
      dieuKien.push(
        `ma_ho in (select ma_ho from pham_vi where da_xoa_luc is null group by ma_ho having count(*) > 1)`,
      );
    }
    const ben = `with pham_vi as (
        select * from qlld.ho
        where ${TRONG_PHAM_VI('dia_ban', '$1')}
          and ky_nam = coalesce($2::int, (select max(nam) from qlld.ky_nhap_lieu))
      )`;
    const dk = dieuKien.join(' and ');

    const tong = (
      await db.query<{ tong_ho: number; tong_khau: number }>(
        `${ben}
         select count(*)::int as tong_ho,
                coalesce(sum((select count(*) from qlld.doi_tuong d
                              where d.ho_id = pham_vi.id and d.da_xoa_luc is null)), 0)::int as tong_khau
         from pham_vi where ${dk}`,
        tham,
      )
    )[0];

    const limit = tham.push(loc.kich_thuoc);
    const offset = tham.push((loc.trang - 1) * loc.kich_thuoc);
    const muc = await db.query(
      `${ben}
       select pham_vi.*,
              (select count(*)::int from qlld.doi_tuong d
               where d.ho_id = pham_vi.id and d.da_xoa_luc is null) as so_khau
       from pham_vi where ${dk}
       order by dia_ban, so_so, ma_ho
       limit $${limit} offset $${offset}`,
      tham,
    );
    return c.json({
      muc,
      tong_ho: tong?.tong_ho ?? 0,
      tong_khau: tong?.tong_khau ?? 0,
      trang: loc.trang,
      kich_thuoc: loc.kich_thuoc,
    });
  });

  r.get('/:id', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const ho = await layHo(db, c, id.data, 'xem');
    // Bản đã xoá chỉ dành cho người khôi phục được, như bộ lọc "Hộ đã xoá" của danh sách.
    if (!ho || (ho['da_xoa_luc'] && !canQuyen(c.get('nguoi'), 'khoi_phuc', ho.dia_ban)))
      return c.json({ loi: 'khong_co' }, 404);
    return c.json(ho);
  });

  r.post('/', async (c) => {
    const nguoi = c.get('nguoi');
    const p = hoTaoSchema.safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const v = p.data;
    if (!canQuyen(nguoi, 'them', v.dia_ban)) return c.json({ loi: 'khong_du_quyen' }, 403);
    try {
      return await db.giaoDich(async (tx) => {
        if (!(await kyDangMo(tx, v.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
        const db_ = await tx.query('select 1 from qlld.dia_ban where duong_dan = $1', [v.dia_ban]);
        if (db_.length === 0) return c.json({ loi: 'dia_ban_khong_ton_tai' }, 422);
        const moi = (
          await tx.query<HoDong>(
            `insert into qlld.ho(ma_ho,dia_ban,so_so,loai_ho,ho_ten_chu_ho,dia_chi,loai_bien_dong,ky_nam)
             values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
            [
              v.ma_ho,
              v.dia_ban,
              v.so_so,
              v.loai_ho,
              v.ho_ten_chu_ho,
              v.dia_chi,
              v.loai_bien_dong,
              v.ky_nam,
            ],
          )
        )[0]!;
        await ghiNhatKy(tx, nguoi, 'ho', 'them', moi.id, moi.dia_ban, null, moi);
        return c.json(moi, 201);
      });
    } catch (e) {
      if (laTrungKhoa(e)) return c.json({ loi: 'trung_ma_ho' }, 409);
      throw e;
    }
  });

  // Tên cột lấy từ khoá schema (danh sách cố định), giá trị luôn qua tham số.
  const COT_SUA = ['ma_ho', 'so_so', 'loai_ho', 'ho_ten_chu_ho', 'dia_chi', 'loai_bien_dong'];

  r.put('/:id', async (c) => {
    const nguoi = c.get('nguoi');
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const p = hoSuaSchema.safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const thayDoi = Object.entries(p.data).filter(
      ([k, val]) => COT_SUA.includes(k) && val !== undefined,
    );
    try {
      return await db.giaoDich(async (tx) => {
        const truoc = await layHo(tx, c, id.data, 'sua', true);
        if (!truoc) return c.json({ loi: 'khong_co' }, 404);
        const xd = kiemPhienBan(c, truoc['sua_luc'] as Date | string, truoc);
        if (xd) return xd;
        if (truoc['da_xoa_luc']) return c.json({ loi: 'ho_da_xoa' }, 409);
        if (!(await kyDangMo(tx, truoc.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
        const set = thayDoi.map(([k], i) => `${k} = $${i + 2}`).join(', ');
        const sau = (
          await tx.query<HoDong>(
            `update qlld.ho set ${set}, sua_luc = now() where id = $1 returning *`,
            [id.data, ...thayDoi.map(([, val]) => val)],
          )
        )[0]!;
        await ghiNhatKy(tx, nguoi, 'ho', 'sua', sau.id, sau.dia_ban, truoc, sau);
        return c.json(sau);
      });
    } catch (e) {
      if (laTrungKhoa(e)) return c.json({ loi: 'trung_ma_ho' }, 409);
      throw e;
    }
  });

  r.delete('/:id', async (c) => {
    const nguoi = c.get('nguoi');
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    return db.giaoDich(async (tx) => {
      const truoc = await layHo(tx, c, id.data, 'xoa', true);
      if (!truoc) return c.json({ loi: 'khong_co' }, 404);
      if (truoc['da_xoa_luc']) return c.json({ loi: 'ho_da_xoa' }, 409);
      const xd = kiemPhienBan(c, truoc['sua_luc'] as Date | string, truoc);
      if (xd) return xd;
      if (!(await kyDangMo(tx, truoc.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
      // now() cố định trong giao dịch: hộ và thành viên cùng dấu thời gian để khôi phục đúng nhóm.
      const sau = (
        await tx.query<HoDong>('update qlld.ho set da_xoa_luc = now() where id = $1 returning *', [
          id.data,
        ])
      )[0]!;
      const tv = await tx.query<{ id: string }>(
        'update qlld.doi_tuong set da_xoa_luc = now() where ho_id = $1 and da_xoa_luc is null returning id',
        [id.data],
      );
      await ghiNhatKy(tx, nguoi, 'ho', 'xoa_mem', sau.id, sau.dia_ban, truoc, {
        ...sau,
        thanh_vien: tv.map((x) => x.id),
      });
      return c.json({ ok: true });
    });
  });

  r.post('/:id/khoi-phuc', async (c) => {
    const nguoi = c.get('nguoi');
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    try {
      return await db.giaoDich(async (tx) => {
        const truoc = await layHo(tx, c, id.data, 'khoi_phuc', true);
        if (!truoc) return c.json({ loi: 'khong_co' }, 404);
        if (!truoc['da_xoa_luc']) return c.json({ loi: 'ho_chua_xoa' }, 409);
        if (!(await kyDangMo(tx, truoc.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
        // So dấu thời gian ngay trong SQL, TRƯỚC khi xoá dấu ở hộ: Date của JS chỉ tới mili giây, now() tới micro giây.
        const tv = await tx.query<{ id: string }>(
          `update qlld.doi_tuong d set da_xoa_luc = null from qlld.ho h
            where h.id = $1 and d.ho_id = h.id and d.da_xoa_luc = h.da_xoa_luc returning d.id`,
          [id.data],
        );
        const sau = (
          await tx.query<HoDong>(
            'update qlld.ho set da_xoa_luc = null, sua_luc = now() where id = $1 returning *',
            [id.data],
          )
        )[0]!;
        await ghiNhatKy(tx, nguoi, 'ho', 'khoi_phuc', sau.id, sau.dia_ban, truoc, {
          ...sau,
          thanh_vien: tv.map((x) => x.id),
        });
        return c.json(sau);
      });
    } catch (e) {
      if (laTrungKhoa(e)) return c.json({ loi: 'trung_ma_ho' }, 409);
      throw e;
    }
  });

  return r;
}
