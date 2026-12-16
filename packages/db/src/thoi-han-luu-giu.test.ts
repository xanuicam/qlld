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
    if (xoa) {
      await db.query(
        `insert into qlld.nhat_ky(luc,nguoi_dung,hanh_dong,bang,ban_ghi) values ($1,'u','xoa_mem','ho',$2)`,
        [xoa, r!.id],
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
    // Xoá mềm bằng SQL trực tiếp (không có dòng nhật ký xoa_mem): giữ lại để điều tra.
    const len = await ho('LEN', namNay, null);
    await db.query(`update qlld.ho set da_xoa_luc = now() - interval '200 days' where id = $1`, [
      len.ho,
    ]);
    expect(await don(db)).toMatchObject({ ho: 2, doi_tuong: 2, nhat_ky: 4 });
    const conLai = (await db.query<{ id: string }>(`select id from qlld.ho`)).map((r) => r.id);
    expect(conLai.sort()).toEqual([con.ho, moiXoa.ho, len.ho].sort());
    const nk = await db.query<{ ban_ghi: string; truoc: unknown }>(
      `select ban_ghi, truoc from qlld.nhat_ky`,
    );
    expect(nk).toHaveLength(12); // không mất dòng nào: 2 dòng sửa x 5 hộ + 2 dòng xoá mềm
    for (const r of nk) {
      const daXoa = [quaHan.ho, quaHan.dt, kyCu.ho, kyCu.dt].includes(r.ban_ghi);
      if (r.truoc !== null || daXoa) expect(r.truoc === null).toBe(daXoa);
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

describe('migration 0008: vai trò qlld_app không lợi dụng được hàm dọn', () => {
  it('không tự chọn ngày xoá, kỳ, hộ; không sửa nhật ký; vẫn gọi được hàm dọn', async () => {
    const { db, namNay, ho } = await dung();
    const h = await ho('H', namNay, null);
    await db.query('set role qlld_app');
    // Đặt lùi ngày xoá: bị ép về lúc hiện tại nên hàm dọn không xoá hẳn.
    await db.query(`update qlld.ho set da_xoa_luc = '2000-01-01' where id = $1`, [h.ho]);
    const [r] = await db.query<{ cu: boolean }>(
      `select da_xoa_luc > now() - interval '1 minute' as cu from qlld.ho where id = $1`,
      [h.ho],
    );
    expect(r!.cu).toBe(true);
    await expect(
      db.query(`update qlld.ho set da_xoa_luc = '2000-01-01' where id = $1`, [h.ho]),
    ).rejects.toThrow(/da_xoa_luc/);
    await db.query(`update qlld.ho set da_xoa_luc = null where id = $1`, [h.ho]); // khôi phục được
    await expect(
      db.query(`update qlld.ho set ky_nam = $2 where id = $1`, [h.ho, namNay - 6]),
    ).rejects.toThrow(/ky_nam/);
    await expect(
      db.query(`update qlld.doi_tuong set ho_id = gen_random_uuid() where id = $1`, [h.dt]),
    ).rejects.toThrow(/ho_id/);
    await expect(
      db.query(
        `insert into qlld.ho(ma_ho,dia_ban,so_so,loai_ho,ho_ten_chu_ho,ky_nam,da_xoa_luc)
         values ('X','AG/NC',1,'HK','x',$1,'2000-01-01')`,
        [namNay],
      ),
    ).rejects.toThrow(/da xoa/);
    await db.query(`select set_config('qlld.dang_don','co',false)`);
    await expect(db.query(`update qlld.nhat_ky set truoc = null, sau = null`)).rejects.toThrow(
      /permission denied/,
    );
    expect(await don(db)).toMatchObject({ ho: 0, doi_tuong: 0 });
    expect(await db.query(`select 1 from qlld.ho where id = $1`, [h.ho])).toHaveLength(1);
    await db.query('reset role');
  });
});
