import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db } from '@qlld/db';
import {
  apDungSuaTheoLuat,
  canQuyen,
  LUAT_LOI,
  suaHangLoatSchema,
  TEN_LUAT,
  type LuatLoi,
  type NguoiDung,
} from '@qlld/shared';
import { tachDuLieu } from './doi-tuong';
import { ghiNhatKy } from './nhat-ky';

type Env = { Variables: { nguoi: NguoiDung } };

// Điều kiện SQL của 9 luật. PHẢI khớp kiemTraLoi() ở packages/shared (test đối chiếu từng tổ hợp).
export const LUAT_SQL: Record<LuatLoi, string> = {
  1: 'd.hoc_van is null',
  2: 'd.cmkt is null',
  3: 'd.co_viec_lam and d.nganh is null',
  4: 'd.co_viec_lam and d.that_nghiep',
  5: 'd.co_viec_lam and d.khong_hdkt',
  6: 'd.that_nghiep and d.khong_hdkt',
  7: 'not d.co_viec_lam and not d.that_nghiep and not d.khong_hdkt',
  8: "d.hoc_van is not null and d.hoc_van <> '418' and d.cmkt in ('5106','5107','5108','5109','5110','5111')",
  9: 'd.gioi_tinh is null',
};

const TRONG_PHAM_VI = (cot: string, tham: string) =>
  `(${cot} = ${tham} or left(${cot}, length(${tham}) + 1) = ${tham} || '/')`;

const locSchema = z.object({
  dia_ban: z.string().optional(),
  ky_nam: z.coerce.number().int().min(2000).max(2100).optional(),
  luat: z.coerce
    .number()
    .int()
    .refine((n): n is LuatLoi => (LUAT_LOI as readonly number[]).includes(n))
    .optional(),
  trang: z.coerce.number().int().min(1).max(100000).default(1),
  kich_thuoc: z.coerce.number().int().min(1).max(200).default(35),
});

async function docJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

export function tuyenKiemTra(db: Db) {
  const r = new Hono<Env>();

  const nenChung = `from qlld.doi_tuong d join qlld.ho h on h.id = d.ho_id
    where d.da_xoa_luc is null and h.da_xoa_luc is null
      and ${TRONG_PHAM_VI('h.dia_ban', '$1')}
      and h.ky_nam = coalesce($2::int, (select max(nam) from qlld.ky_nhap_lieu))`;

  r.get('/tong-hop', async (c) => {
    const nguoi = c.get('nguoi');
    const p = locSchema.safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!canQuyen(nguoi, 'kiem_tra', phamVi)) return c.json({ loi: 'khong_du_quyen' }, 403);
    const cot = LUAT_LOI.map((l) => `count(*) filter (where ${LUAT_SQL[l]})::int as l${l}`).join(
      ', ',
    );
    const dong = (
      await db.query<Record<string, number>>(`select count(*)::int as tong, ${cot} ${nenChung}`, [
        phamVi,
        p.data.ky_nam ?? null,
      ])
    )[0]!;
    return c.json({
      tong_doi_tuong: dong['tong'] ?? 0,
      luat: LUAT_LOI.map((l) => ({ luat: l, ten: TEN_LUAT[l], so_luong: dong[`l${l}`] ?? 0 })),
    });
  });

  r.get('/', async (c) => {
    const nguoi = c.get('nguoi');
    const p = locSchema.safeParse(c.req.query());
    if (!p.success || p.data.luat === undefined) return c.json({ loi: 'tham_so_sai' }, 400);
    const { luat, kich_thuoc, trang } = p.data;
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!canQuyen(nguoi, 'kiem_tra', phamVi)) return c.json({ loi: 'khong_du_quyen' }, 403);
    const tham = [phamVi, p.data.ky_nam ?? null];
    const dk = `${nenChung} and (${LUAT_SQL[luat as LuatLoi]})`;
    const tong =
      (await db.query<{ n: number }>(`select count(*)::int as n ${dk}`, tham))[0]?.n ?? 0;
    const muc = await db.query(
      `select d.id, d.ho_ten, d.gioi_tinh, d.hoc_van, d.cmkt, d.nganh, d.co_viec_lam, d.that_nghiep,
              d.khong_hdkt, h.ma_ho, h.dia_ban, h.so_so
       ${dk} order by h.dia_ban, h.so_so, h.ma_ho, d.ho_ten, d.id limit $3 offset $4`,
      [...tham, kich_thuoc, (trang - 1) * kich_thuoc],
    );
    return c.json({ luat, ten: TEN_LUAT[luat as LuatLoi], muc, tong, trang, kich_thuoc });
  });

  // Sửa hàng loạt: bắt buộc xac_nhan=true; mỗi dòng kiểm lại trong giao dịch (còn vi phạm luật, trong phạm vi, kỳ mở),
  // không đạt thì bỏ qua và báo lý do; mọi dòng sửa đều có nhật ký.
  r.post('/sua-hang-loat', async (c) => {
    const nguoi = c.get('nguoi');
    const p = suaHangLoatSchema.safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const { ids, gia_tri } = p.data;
    const luat = p.data.luat as LuatLoi;
    return db.giaoDich(async (tx) => {
      const daSua: string[] = [];
      const boQua: { id: string; ly_do: string }[] = [];
      for (const id of [...new Set(ids)].sort()) {
        const d = (
          await tx.query<Record<string, unknown> & { dia_ban: string; ky_nam: number }>(
            `select d.*, h.dia_ban, h.ky_nam, h.da_xoa_luc as ho_da_xoa_luc
             from qlld.doi_tuong d join qlld.ho h on h.id = d.ho_id
             where d.id = $1 for update of d`,
            [id],
          )
        )[0];
        if (!d || !canQuyen(nguoi, 'sua', d.dia_ban)) {
          boQua.push({ id, ly_do: 'khong_co' });
          continue;
        }
        if (d['da_xoa_luc'] || d['ho_da_xoa_luc']) {
          boQua.push({ id, ly_do: 'da_xoa' });
          continue;
        }
        const ky = await tx.query<{ trang_thai: string }>(
          'select trang_thai from qlld.ky_nhap_lieu where nam = $1',
          [d.ky_nam],
        );
        if (ky[0]?.trang_thai !== 'mo') {
          boQua.push({ id, ly_do: 'ky_khong_mo' });
          continue;
        }
        const kq = apDungSuaTheoLuat(
          tachDuLieu(d as unknown as Parameters<typeof tachDuLieu>[0]),
          luat,
          gia_tri,
        );
        if (!kq.ok) {
          boQua.push({ id, ly_do: kq.ly_do });
          continue;
        }
        const cot = Object.keys(kq.moi);
        const sau = (
          await tx.query(
            `update qlld.doi_tuong set ${cot.map((k, i) => `${k} = $${i + 2}`).join(', ')}, sua_luc = now()
             where id = $1 returning *`,
            [id, ...Object.values(kq.moi)],
          )
        )[0];
        await ghiNhatKy(
          tx,
          nguoi,
          'doi_tuong',
          `sua_hang_loat_luat_${luat}`,
          id,
          d.dia_ban,
          d,
          sau,
        );
        daSua.push(id);
      }
      return c.json({ da_sua: daSua.length, bo_qua: boQua });
    });
  });

  return r;
}
