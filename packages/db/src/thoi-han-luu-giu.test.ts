import { describe, expect, it } from 'vitest';
import { taoDbThuNghiem } from './pglite';

async function dung() {
  const db = await taoDbThuNghiem();
  await db.query(
    `insert into qlld.dia_ban values ('AG','tinh','An Giang'),('AG/NC','xa','Núi Cấm')`,
  );
  const namNay = new Date().getFullYear();
  await db.query(`insert into qlld.ky_nhap_lieu(nam) values ($1),($2)`, [namNay, namNay - 6]);
  const ho = async (ma: string, ky: number, xoa: string | null) => {
    const [r] = await db.query<{ id: string }>(
      `insert into qlld.ho(ma_ho,dia_ban,so_so,loai_ho,ho_ten_chu_ho,ky_nam,da_xoa_luc)
       values ($1,'AG/NC',1,'HK','Hộ thử',$2,$3::timestamptz) returning id`,
      [ma, ky, xoa],
    );
    const [d] = await db.query<{ id: string }>(
      `insert into qlld.doi_tuong(ho_id,ho_ten) values ($1,'Người thử') returning id`,
      [r!.id],
    );
    for (const id of [r!.id, d!.id]) {
      await db.query(
        `insert into qlld.nhat_ky(nguoi_dung,hanh_dong,bang,ban_ghi,truoc,sau)
         values ('u','sua','ho',$1,'{"ten":"cu"}','{"ten":"moi"}')`,
        [id],
      );
    }
    return { ho: r!.id, dt: d!.id };
  };
  return { db, namNay, ho };
}

const don = async (db: Awaited<ReturnType<typeof taoDbThuNghiem>>) =>
  (await db.query<{ kq: Record<string, number> }>(`select qlld.don_du_lieu_het_han() as kq`))[0]!
    .kq;

describe('migration 0008: thời hạn lưu giữ', () => {
  it('xoá hẳn bản xoá mềm quá 90 ngày và dữ liệu kỳ quá 5 năm, giữ phần còn hạn', async () => {
    const { db, namNay, ho } = await dung();
    const con = await ho('CON', namNay, null);
    const moiXoa = await ho('MOI', namNay, new Date(Date.now() - 10 * 864e5).toISOString());
    const quaHan = await ho('QUA', namNay, new Date(Date.now() - 100 * 864e5).toISOString());
    const kyCu = await ho('CU', namNay - 6, null);
    expect(await don(db)).toMatchObject({ ho: 2, doi_tuong: 2, nhat_ky: 4 });
    const conLai = (await db.query<{ id: string }>(`select id from qlld.ho`)).map((r) => r.id);
    expect(conLai.sort()).toEqual([con.ho, moiXoa.ho].sort());
    const nk = await db.query<{ ban_ghi: string; truoc: unknown }>(
      `select ban_ghi, truoc from qlld.nhat_ky`,
    );
    expect(nk).toHaveLength(8); // nhật ký không mất dòng nào
    for (const r of nk) {
      const daXoa = [quaHan.ho, quaHan.dt, kyCu.ho, kyCu.dt].includes(r.ban_ghi);
      expect(r.truoc === null).toBe(daXoa);
    }
    expect(await don(db)).toMatchObject({ ho: 0, doi_tuong: 0, nhat_ky: 0 });
  });

  it('nhật ký quá 5 năm chỉ còn thời điểm và loại thao tác', async () => {
    const { db } = await dung();
    await db.query(
      `insert into qlld.nhat_ky(luc,nguoi_dung,hanh_dong,bang,ban_ghi,truoc,sau)
       values (now() - interval '6 years','u','sua','ho','x','{"a":1}','{"a":2}')`,
    );
    await don(db);
    const [r] = await db.query<Record<string, unknown>>(`select * from qlld.nhat_ky`);
    expect(r).toMatchObject({ nguoi_dung: 'u', hanh_dong: 'sua', truoc: null, sau: null });
  });

  it('ngoài hàm dọn, nhật ký vẫn bất biến kể cả khi tự đặt cờ', async () => {
    const { db } = await dung();
    await db.query(
      `insert into qlld.nhat_ky(nguoi_dung,hanh_dong,bang,ban_ghi,truoc) values ('u','a','ho','1','{}')`,
    );
    await expect(db.query(`update qlld.nhat_ky set truoc = null`)).rejects.toThrow(/bat bien/);
    await db.query(`select set_config('qlld.dang_don','co',false)`);
    await expect(
      db.query(`update qlld.nhat_ky set hanh_dong = 'b', truoc = null, sau = null`),
    ).rejects.toThrow(/bat bien/);
    await expect(db.query(`delete from qlld.nhat_ky`)).rejects.toThrow(/bat bien/);
  });
});
