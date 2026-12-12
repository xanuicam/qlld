import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db } from '@qlld/db';
import { canQuyen, phanTichDiaBan, type NguoiDung } from '@qlld/shared';
import { ghiNhatKy } from './nhat-ky';

type Env = { Variables: { nguoi: NguoiDung } };

// Lỗi nghiệp vụ: ném trong giao dịch để hoàn tác toàn bộ, bắt ở route và trả JSON.
class LoiNghiepVu extends Error {
  constructor(
    readonly trangThai: 400 | 403 | 404 | 409 | 422,
    readonly ma: string,
    readonly chiTiet?: unknown,
  ) {
    super(ma);
  }
}

const laThon = z.string().refine((s) => phanTichDiaBan(s)?.cap === 'thon', 'phải là cấp thôn');
const idsSchema = z.array(z.uuid()).min(1).max(200);
const kySchema = z.number().int().min(2000).max(2100);

interface HoDong {
  id: string;
  ma_ho: string;
  dia_ban: string;
  so_so: number;
  ky_nam: number;
  da_xoa_luc: unknown;
  [k: string]: unknown;
}

async function docJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

async function chay(c: Context, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof LoiNghiepVu) {
      return c.json({ loi: e.ma, chi_tiet: e.chiTiet }, e.trangThai);
    }
    if (typeof e === 'object' && e !== null && (e as { code?: string }).code === '23505') {
      return c.json({ loi: 'trung_ma_ho' }, 409);
    }
    throw e;
  }
}

async function kiemKyMo(tx: Db, nam: number) {
  const k = await tx.query<{ trang_thai: string }>(
    'select trang_thai from qlld.ky_nhap_lieu where nam = $1',
    [nam],
  );
  if (k[0]?.trang_thai !== 'mo') throw new LoiNghiepVu(409, 'ky_khong_mo');
}

export function tuyenBienDong(db: Db) {
  const r = new Hono<Env>();

  // Khoá và đọc các hộ theo thứ tự id (tránh deadlock); bất kỳ hộ nào không có/ngoài phạm vi/đã xoá => hoàn tác cả lô.
  async function khoaHo(
    tx: Db,
    nguoi: NguoiDung,
    ids: string[],
    hanhDong: 'sap_nhap',
  ): Promise<HoDong[]> {
    const duy = [...new Set(ids)].sort();
    const dong = await tx.query<HoDong>(
      'select * from qlld.ho where id = any($1::uuid[]) order by id for update',
      [duy],
    );
    if (dong.length !== duy.length) throw new LoiNghiepVu(404, 'khong_co');
    for (const h of dong) {
      if (!canQuyen(nguoi, hanhDong, h.dia_ban)) throw new LoiNghiepVu(404, 'khong_co');
      if (h.da_xoa_luc) throw new LoiNghiepVu(409, 'ho_da_xoa');
      await kiemKyMo(tx, h.ky_nam);
    }
    return dong;
  }

  async function chuyen(tx: Db, nguoi: NguoiDung, ho: HoDong[], dich: string): Promise<number> {
    const d = await tx.query('select 1 from qlld.dia_ban where duong_dan = $1', [dich]);
    if (d.length === 0) throw new LoiNghiepVu(422, 'dia_ban_khong_ton_tai');
    if (!canQuyen(nguoi, 'sap_nhap', dich)) throw new LoiNghiepVu(403, 'khong_du_quyen');
    const can = ho.filter((h) => h.dia_ban !== dich);
    if (can.length === 0) return 0;
    // Phát hiện trùng mã sẵn để báo rõ (cả với hộ trong lô tự trùng nhau).
    const trung = await tx.query<{ ma_ho: string; ky_nam: number }>(
      `select distinct t.ma_ho, t.ky_nam from qlld.ho t
       join qlld.ho dich on dich.dia_ban = $1 and dich.da_xoa_luc is null
        and dich.ma_ho = t.ma_ho and dich.ky_nam = t.ky_nam
       where t.id = any($2::uuid[])`,
      [dich, can.map((h) => h.id)],
    );
    const trongLo = new Map<string, number>();
    for (const h of can) {
      const k = `${h.ky_nam}|${h.ma_ho}`;
      trongLo.set(k, (trongLo.get(k) ?? 0) + 1);
    }
    const tuTrung = [...trongLo.entries()].filter(([, n]) => n > 1).map(([k]) => k.split('|')[1]!);
    if (trung.length > 0 || tuTrung.length > 0) {
      throw new LoiNghiepVu(409, 'trung_ma_ho', {
        voi_dich: trung.slice(0, 50).map((t) => t.ma_ho),
        trong_lo: tuTrung.slice(0, 50),
      });
    }
    for (const h of can) {
      const sau = (
        await tx.query<HoDong>(
          'update qlld.ho set dia_ban = $2, sua_luc = now() where id = $1 returning *',
          [h.id, dich],
        )
      )[0]!;
      await ghiNhatKy(tx, nguoi, 'ho', 'chuyen_dia_ban', h.id, dich, h, sau);
      // Nhật ký thứ hai ghi dưới địa bàn nguồn để truy vết từ phía nguồn.
      await ghiNhatKy(tx, nguoi, 'ho', 'chuyen_di', h.id, h.dia_ban, h, sau);
    }
    return can.length;
  }

  r.post('/chuyen-ho', async (c) => {
    const nguoi = c.get('nguoi');
    const p = z.object({ ho_ids: idsSchema, dia_ban_dich: laThon }).safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    return chay(c, () =>
      db.giaoDich(async (tx) => {
        const ho = await khoaHo(tx, nguoi, p.data.ho_ids, 'sap_nhap');
        return c.json({ da_chuyen: await chuyen(tx, nguoi, ho, p.data.dia_ban_dich) });
      }),
    );
  });

  r.post('/sap-nhap-thon', async (c) => {
    const nguoi = c.get('nguoi');
    const p = z
      .object({ nguon: laThon, dich: laThon, ky_nam: kySchema })
      .refine((o) => o.nguon !== o.dich, 'nguồn và đích phải khác nhau')
      .safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const { nguon, dich, ky_nam } = p.data;
    return chay(c, () =>
      db.giaoDich(async (tx) => {
        if (!canQuyen(nguoi, 'sap_nhap', nguon)) throw new LoiNghiepVu(404, 'khong_co');
        await kiemKyMo(tx, ky_nam);
        const ids = (
          await tx.query<{ id: string }>(
            'select id from qlld.ho where dia_ban = $1 and ky_nam = $2 and da_xoa_luc is null order by id for update',
            [nguon, ky_nam],
          )
        ).map((x) => x.id);
        if (ids.length === 0) return c.json({ da_chuyen: 0 });
        const ho = await khoaHo(tx, nguoi, ids, 'sap_nhap');
        return c.json({ da_chuyen: await chuyen(tx, nguoi, ho, dich) });
      }),
    );
  });

  r.post('/danh-lai-ma-ho', async (c) => {
    const nguoi = c.get('nguoi');
    const p = z
      .object({
        dia_ban: laThon,
        ky_nam: kySchema,
        tien_to: z
          .string()
          .regex(/^[A-Za-z0-9_-]{0,10}$/)
          .default(''),
        bat_dau: z.number().int().min(1).max(99999).default(1),
      })
      .safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const { dia_ban, ky_nam, tien_to, bat_dau } = p.data;
    return chay(c, () =>
      db.giaoDich(async (tx) => {
        if (!canQuyen(nguoi, 'sap_nhap', dia_ban)) throw new LoiNghiepVu(404, 'khong_co');
        await kiemKyMo(tx, ky_nam);
        const ho = await tx.query<HoDong>(
          `select * from qlld.ho where dia_ban = $1 and ky_nam = $2 and da_xoa_luc is null
           order by so_so, ma_ho, id for update`,
          [dia_ban, ky_nam],
        );
        // Hai bước: đặt mã tạm duy nhất (= id) rồi mã cuối, tránh va chạm khoá duy nhất giữa chừng.
        await tx.query(
          `update qlld.ho set ma_ho = id::text
           where dia_ban = $1 and ky_nam = $2 and da_xoa_luc is null`,
          [dia_ban, ky_nam],
        );
        let doi = 0;
        for (const [i, h] of ho.entries()) {
          const moi = `${tien_to}${String(bat_dau + i).padStart(4, '0')}`;
          const sau = (
            await tx.query<HoDong>(
              'update qlld.ho set ma_ho = $2, sua_luc = now() where id = $1 returning *',
              [h.id, moi],
            )
          )[0]!;
          if (moi !== h.ma_ho) {
            doi += 1;
            await ghiNhatKy(tx, nguoi, 'ho', 'danh_lai_ma_ho', h.id, dia_ban, h, sau);
          }
        }
        return c.json({ tong: ho.length, da_doi: doi });
      }),
    );
  });

  r.post('/cap-nhat-so-so', async (c) => {
    const nguoi = c.get('nguoi');
    const p = z
      .object({ ho_ids: idsSchema, so_so: z.number().int().min(1).max(30) })
      .safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    return chay(c, () =>
      db.giaoDich(async (tx) => {
        const ho = await khoaHo(tx, nguoi, p.data.ho_ids, 'sap_nhap');
        let doi = 0;
        for (const h of ho) {
          if (h.so_so === p.data.so_so) continue;
          const sau = (
            await tx.query<HoDong>(
              'update qlld.ho set so_so = $2, sua_luc = now() where id = $1 returning *',
              [h.id, p.data.so_so],
            )
          )[0]!;
          await ghiNhatKy(tx, nguoi, 'ho', 'cap_nhat_so_so', h.id, h.dia_ban, h, sau);
          doi += 1;
        }
        return c.json({ da_doi: doi });
      }),
    );
  });

  return r;
}
