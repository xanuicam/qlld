import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db } from '@qlld/db';
import {
  canQuyen,
  doiTuongLocSchema,
  doiTuongSuaSchema,
  doiTuongTaoSchema,
  loiRangBuoc,
  type DoiTuongDuLieu,
  type HanhDong,
  type NguoiDung,
} from '@qlld/shared';
import { ghiNhatKy } from './nhat-ky';
import { kiemPhienBan } from './phien-ban';

type Env = { Variables: { nguoi: NguoiDung } };

interface DongDoiTuong extends DoiTuongDuLieu {
  id: string;
  ho_id: string;
  dia_ban: string;
  ky_nam: number;
  ho_da_xoa_luc: unknown;
  da_xoa_luc: unknown;
  [k: string]: unknown;
}

const idSchema = z.uuid();
const thoatLike = (s: string) => s.replace(/[\\%_]/g, (m) => '\\' + m);
const TRONG_PHAM_VI = (cot: string, tham: string) =>
  `(${cot} = ${tham} or left(${cot}, length(${tham}) + 1) = ${tham} || '/')`;

// Cột đối tượng được phép ghi (tên cột cố định, giá trị luôn qua tham số).
const COT_GHI = [
  'ho_ten',
  'gioi_tinh',
  'ngay_sinh',
  'hoc_van',
  'cmkt',
  'nganh',
  'nhom_nghe',
  'co_viec_lam',
  'that_nghiep',
  'khong_hdkt',
  'loai_that_nghiep',
  'ly_do_khong_hdkt',
  'lam_viec_nuoc_ngoai',
  'nuoc_lam_viec',
] as const;

const SELECT_DT = `select d.*, h.dia_ban, h.ky_nam, h.da_xoa_luc as ho_da_xoa_luc
  from qlld.doi_tuong d join qlld.ho h on h.id = d.ho_id`;

export const tachDuLieu = (d: DoiTuongDuLieu): DoiTuongDuLieu => ({
  gioi_tinh: d.gioi_tinh,
  hoc_van: d.hoc_van,
  cmkt: d.cmkt,
  nganh: d.nganh,
  nhom_nghe: d.nhom_nghe,
  co_viec_lam: d.co_viec_lam,
  that_nghiep: d.that_nghiep,
  khong_hdkt: d.khong_hdkt,
  loai_that_nghiep: d.loai_that_nghiep,
  ly_do_khong_hdkt: d.ly_do_khong_hdkt,
  lam_viec_nuoc_ngoai: d.lam_viec_nuoc_ngoai === true,
  nuoc_lam_viec: d.nuoc_lam_viec ?? null,
});

async function docJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

async function kyDangMo(tx: Db, nam: number) {
  const k = await tx.query<{ trang_thai: string }>(
    'select trang_thai from qlld.ky_nhap_lieu where nam = $1',
    [nam],
  );
  return k[0]?.trang_thai === 'mo';
}

export function tuyenDoiTuong(db: Db) {
  const r = new Hono<Env>();

  // Quyền của đối tượng xét theo địa bàn của HỘ CHA; ngoài phạm vi hoặc không có đều trả 404.
  async function layDong(
    tx: Db,
    c: Context<Env>,
    id: string,
    hanhDong: HanhDong,
    khoa = false,
  ): Promise<DongDoiTuong | null> {
    const d = (
      await tx.query<DongDoiTuong>(
        `${SELECT_DT} where d.id = $1 ${khoa ? 'for update of d' : ''}`,
        [id],
      )
    )[0];
    if (!d || !canQuyen(c.get('nguoi'), hanhDong, d.dia_ban)) return null;
    return d;
  }

  r.get('/', async (c) => {
    const nguoi = c.get('nguoi');
    const p = doiTuongLocSchema.safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const loc = p.data;
    const phamVi = loc.dia_ban ?? nguoi.diaBan;
    if (!canQuyen(nguoi, 'xem', phamVi)) return c.json({ loi: 'khong_du_quyen' }, 403);

    const tham: unknown[] = [phamVi, loc.ky_nam ?? null];
    const dk: string[] = [
      'd.da_xoa_luc is null',
      'h.da_xoa_luc is null',
      TRONG_PHAM_VI('h.dia_ban', '$1'),
      'h.ky_nam = coalesce($2::int, (select max(nam) from qlld.ky_nhap_lieu))',
    ];
    if (loc.ho_id) dk.push(`d.ho_id = $${tham.push(loc.ho_id)}`);
    if (loc.so_so !== undefined) dk.push(`h.so_so = $${tham.push(loc.so_so)}`);
    if (loc.loai_ho) dk.push(`h.loai_ho = $${tham.push(loc.loai_ho)}`);
    if (loc.q) {
      const n = tham.push(`%${thoatLike(loc.q)}%`);
      dk.push(`(d.ho_ten ilike $${n} escape '\\' or h.ma_ho ilike $${n} escape '\\')`);
    }
    const tu = `from qlld.doi_tuong d join qlld.ho h on h.id = d.ho_id where ${dk.join(' and ')}`;
    const tong = (await db.query<{ n: number }>(`select count(*)::int as n ${tu}`, tham))[0]?.n;
    const lim = tham.push(loc.kich_thuoc);
    const off = tham.push((loc.trang - 1) * loc.kich_thuoc);
    const muc = await db.query(
      `select d.*, h.ma_ho, h.ho_ten_chu_ho, h.dia_ban, h.so_so ${tu}
       order by h.dia_ban, h.so_so, h.ma_ho, d.ho_ten, d.id limit $${lim} offset $${off}`,
      tham,
    );
    return c.json({ muc, tong: tong ?? 0, trang: loc.trang, kich_thuoc: loc.kich_thuoc });
  });

  r.get('/:id', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const d = await layDong(db, c, id.data, 'xem');
    const daXoa = d && (d.da_xoa_luc || d.ho_da_xoa_luc);
    if (!d || (daXoa && !canQuyen(c.get('nguoi'), 'khoi_phuc', d.dia_ban)))
      return c.json({ loi: 'khong_co' }, 404);
    return c.json(d);
  });

  r.post('/', async (c) => {
    const nguoi = c.get('nguoi');
    const p = doiTuongTaoSchema.safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const v = p.data;
    return db.giaoDich(async (tx) => {
      const ho = (
        await tx.query<{ dia_ban: string; ky_nam: number; da_xoa_luc: unknown }>(
          'select dia_ban, ky_nam, da_xoa_luc from qlld.ho where id = $1 for update',
          [v.ho_id],
        )
      )[0];
      if (!ho || !canQuyen(nguoi, 'them', ho.dia_ban)) return c.json({ loi: 'khong_co' }, 404);
      if (ho.da_xoa_luc) return c.json({ loi: 'ho_da_xoa' }, 409);
      if (!(await kyDangMo(tx, ho.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
      const cot = ['ho_id', ...COT_GHI];
      const gt = cot.map((k) => (v as Record<string, unknown>)[k]);
      const moi = (
        await tx.query<{ id: string }>(
          `insert into qlld.doi_tuong(${cot.join(',')})
           values (${cot.map((_, i) => `$${i + 1}`).join(',')}) returning *`,
          gt,
        )
      )[0]!;
      await ghiNhatKy(tx, nguoi, 'doi_tuong', 'them', moi.id, ho.dia_ban, null, moi);
      return c.json(moi, 201);
    });
  });

  r.put('/:id', async (c) => {
    const nguoi = c.get('nguoi');
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const p = doiTuongSuaSchema.safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const thayDoi = Object.entries(p.data).filter(([, val]) => val !== undefined);
    return db.giaoDich(async (tx) => {
      const truoc = await layDong(tx, c, id.data, 'sua', true);
      if (!truoc) return c.json({ loi: 'khong_co' }, 404);
      const xd = kiemPhienBan(c, truoc['sua_luc'] as Date | string, truoc);
      if (xd) return xd;
      if (truoc.da_xoa_luc || truoc.ho_da_xoa_luc) return c.json({ loi: 'da_xoa' }, 409);
      if (!(await kyDangMo(tx, truoc.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
      const hop = { ...tachDuLieu(truoc), ...Object.fromEntries(thayDoi) } as DoiTuongDuLieu;
      if (loiRangBuoc(hop) !== null) return c.json({ loi: 'rang_buoc_lao_dong' }, 400);
      const set = thayDoi.map(([k], i) => `${k} = $${i + 2}`).join(', ');
      const sau = (
        await tx.query<{ id: string }>(
          `update qlld.doi_tuong set ${set}, sua_luc = now() where id = $1 returning *`,
          [id.data, ...thayDoi.map(([, val]) => val)],
        )
      )[0]!;
      await ghiNhatKy(tx, nguoi, 'doi_tuong', 'sua', sau.id, truoc.dia_ban, truoc, sau);
      return c.json(sau);
    });
  });

  r.delete('/:id', async (c) => {
    const nguoi = c.get('nguoi');
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    return db.giaoDich(async (tx) => {
      const truoc = await layDong(tx, c, id.data, 'xoa', true);
      if (!truoc) return c.json({ loi: 'khong_co' }, 404);
      if (truoc.da_xoa_luc) return c.json({ loi: 'da_xoa' }, 409);
      const xd = kiemPhienBan(c, truoc['sua_luc'] as Date | string, truoc);
      if (xd) return xd;
      if (!(await kyDangMo(tx, truoc.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
      const sau = (
        await tx.query<{ id: string }>(
          'update qlld.doi_tuong set da_xoa_luc = now() where id = $1 returning *',
          [id.data],
        )
      )[0]!;
      await ghiNhatKy(tx, nguoi, 'doi_tuong', 'xoa_mem', sau.id, truoc.dia_ban, truoc, sau);
      return c.json({ ok: true });
    });
  });

  r.post('/:id/khoi-phuc', async (c) => {
    const nguoi = c.get('nguoi');
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ loi: 'tham_so_sai' }, 400);
    return db.giaoDich(async (tx) => {
      const truoc = await layDong(tx, c, id.data, 'khoi_phuc', true);
      if (!truoc) return c.json({ loi: 'khong_co' }, 404);
      if (!truoc.da_xoa_luc) return c.json({ loi: 'chua_xoa' }, 409);
      if (truoc.ho_da_xoa_luc) return c.json({ loi: 'ho_da_xoa' }, 409);
      if (!(await kyDangMo(tx, truoc.ky_nam))) return c.json({ loi: 'ky_khong_mo' }, 409);
      const sau = (
        await tx.query<{ id: string }>(
          'update qlld.doi_tuong set da_xoa_luc = null, sua_luc = now() where id = $1 returning *',
          [id.data],
        )
      )[0]!;
      await ghiNhatKy(tx, nguoi, 'doi_tuong', 'khoi_phuc', sau.id, truoc.dia_ban, truoc, sau);
      return c.json(sau);
    });
  });

  return r;
}
