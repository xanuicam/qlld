import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db } from '@qlld/db';
import { diaChiSql } from './dia-chi';
import { canQuyen, phanTichDiaBan, type NguoiDung } from '@qlld/shared';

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

const laThon = z.string().refine((s) => phanTichDiaBan(s)?.cap === 'thon', 'phải là cấp ấp');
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
    }
    for (const nam of new Set(dong.map((h) => h.ky_nam))) await kiemKyMo(tx, nam);
    return dong;
  }

  // Hộ giữ ấp cũ, tổ cũ khi nơi đến vẫn là ấp mới của ấp cũ đó (theo bảng tổ nếu có); dời sang nơi khác thì bỏ
  // (ADR-0008: ấp cũ, tổ cũ chỉ dùng để đối chiếu nơi ở trước sáp nhập).
  const GIU_AP_CU = (dich: string) => `(t.ap_cu is not null and coalesce(
      (select tc.ap_moi from qlld.to_cu tc where tc.ap_cu = t.ap_cu and tc.so_to = t.to_cu),
      case when exists (select 1 from qlld.ap_cu a where a.ma = t.ap_cu and ${dich}::text = any(a.ap_moi))
        then ${dich}::text end
    ) = ${dich}::text)`;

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
        and coalesce(dich.ap_cu, '') = case when ${GIU_AP_CU('$1')} then t.ap_cu else '' end
       where t.id = any($2::uuid[])`,
      [dich, can.map((h) => h.id)],
    );
    const trongLo = new Map<string, number>();
    for (const h of can) {
      const k = `${h.ky_nam}|${h.ma_ho}|${String(h['ap_cu'] ?? '')}`;
      trongLo.set(k, (trongLo.get(k) ?? 0) + 1);
    }
    const tuTrung = [...trongLo.entries()].filter(([, n]) => n > 1).map(([k]) => k.split('|')[1]!);
    if (trung.length > 0 || tuTrung.length > 0) {
      throw new LoiNghiepVu(409, 'trung_ma_ho', {
        voi_dich: trung.slice(0, 50).map((t) => t.ma_ho),
        trong_lo: tuTrung.slice(0, 50),
      });
    }
    // Một câu lệnh cho cả lô (thôn hàng trăm hộ): mỗi hộ hai dòng nhật ký, dưới địa bàn nhận và địa bàn nguồn để truy vết
    // được từ cả hai phía. CTE `truoc` đọc ảnh trước khi cập nhật.
    await tx.query(
      `with truoc as (select * from qlld.ho where id = any($1::uuid[])),
            sau as (update qlld.ho h set dia_ban = $2, sua_luc = now(),
                      ap_cu = case when ${GIU_AP_CU('$2')} then t.ap_cu end,
                      to_cu = case when ${GIU_AP_CU('$2')} then t.to_cu end,
                      dia_chi = ${diaChiSql(
                        '$2::text',
                        `case when ${GIU_AP_CU('$2')} then t.ap_cu end`,
                        `case when ${GIU_AP_CU('$2')} then t.to_cu end`,
                      )}
                    from truoc t where h.id = t.id returning h.*)
       insert into qlld.nhat_ky(nguoi_dung, hanh_dong, bang, ban_ghi, dia_ban, truoc, sau)
       select $3::text, v.hanh_dong, 'ho', t.id::text, v.dia_ban, to_jsonb(t), to_jsonb(s)
       from truoc t join sau s on s.id = t.id
       cross join lateral (values (1, 'chuyen_dia_ban', s.dia_ban), (2, 'chuyen_di', t.dia_ban))
         as v(stt, hanh_dong, dia_ban)
       order by t.id, v.stt`,
      [can.map((h) => h.id), dich, nguoi.id],
    );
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
        const doi = ho
          .map((h, i) => ({
            id: h.id,
            cu: h.ma_ho,
            moi: `${tien_to}${String(bat_dau + i).padStart(4, '0')}`,
          }))
          .filter((x) => x.cu !== x.moi);
        if (doi.length > 0) {
          const ids = doi.map((x) => x.id);
          // Hai bước: đặt mã tạm duy nhất (= id) rồi mã cuối, tránh va chạm khoá duy nhất giữa chừng.
          // Hộ giữ nguyên mã thì không đụng tới (không đổi sua_luc, không gây xung đột giả cho người đang sửa).
          await tx.query('update qlld.ho set ma_ho = id::text where id = any($1::uuid[])', [ids]);
          await tx.query(
            `with moi as (select * from unnest($1::uuid[], $2::text[], $3::text[]) as x(id, cu, moi)),
                  truoc as (select m.cu, h.* from qlld.ho h join moi m on m.id = h.id),
                  sau as (update qlld.ho h set ma_ho = m.moi, sua_luc = now()
                          from moi m where h.id = m.id returning h.*)
             insert into qlld.nhat_ky(nguoi_dung, hanh_dong, bang, ban_ghi, dia_ban, truoc, sau)
             select $4::text, 'danh_lai_ma_ho', 'ho', t.id::text, s.dia_ban,
                    (to_jsonb(t) - 'cu') || jsonb_build_object('ma_ho', t.cu), to_jsonb(s)
             from truoc t join sau s on s.id = t.id order by t.id`,
            [ids, doi.map((x) => x.cu), doi.map((x) => x.moi), nguoi.id],
          );
        }
        return c.json({ tong: ho.length, da_doi: doi.length });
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
        const ids = ho.filter((h) => h.so_so !== p.data.so_so).map((h) => h.id);
        await tx.query(
          `with truoc as (select * from qlld.ho where id = any($1::uuid[])),
                sau as (update qlld.ho h set so_so = $2::int, sua_luc = now()
                        from truoc t where h.id = t.id returning h.*)
           insert into qlld.nhat_ky(nguoi_dung, hanh_dong, bang, ban_ghi, dia_ban, truoc, sau)
           select $3::text, 'cap_nhat_so_so', 'ho', t.id::text, s.dia_ban, to_jsonb(t), to_jsonb(s)
           from truoc t join sau s on s.id = t.id order by t.id`,
          [ids, p.data.so_so, nguoi.id],
        );
        return c.json({ da_doi: ids.length });
      }),
    );
  });

  return r;
}
