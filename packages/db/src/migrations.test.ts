import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const sql = readFileSync(new URL('./migrations/0001_khoi_tao.sql', import.meta.url), 'utf8');
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(sql);
  await db.exec(`
    insert into qlld.dia_ban values ('AG/TB/NC','xa','Núi Cấm');
    insert into qlld.ky_nhap_lieu(nam) values (2026);
  `);
});

const themHo = (ma: string) =>
  db.query(
    `insert into qlld.ho(ma_ho,dia_ban,so_so,loai_ho,ho_ten_chu_ho,ky_nam)
     values ($1,'AG/TB/NC',1,'HK','Hộ thử',2026)`,
    [ma],
  );

describe('migration 0001', () => {
  it('nhật ký chỉ INSERT: UPDATE, DELETE, TRUNCATE đều bị chặn', async () => {
    await db.exec(
      `insert into qlld.nhat_ky(nguoi_dung,hanh_dong,bang,ban_ghi) values ('u','them','ho','1')`,
    );
    await expect(db.exec(`update qlld.nhat_ky set hanh_dong='x'`)).rejects.toThrow(/bat bien/);
    await expect(db.exec(`delete from qlld.nhat_ky`)).rejects.toThrow(/bat bien/);
    await expect(db.exec(`truncate qlld.nhat_ky`)).rejects.toThrow(/bat bien/);
  });

  it('chặn trùng mã hộ trong cùng địa bàn + kỳ, cho dùng lại sau khi xoá mềm', async () => {
    await themHo('H1');
    await expect(themHo('H1')).rejects.toThrow();
    await db.exec(`update qlld.ho set da_xoa_luc = now() where ma_ho = 'H1'`);
    await expect(themHo('H1')).resolves.toBeDefined();
  });

  it('ràng buộc: loại hộ, số sổ, địa bàn sai định dạng', async () => {
    await expect(
      db.exec(
        `insert into qlld.ho(ma_ho,dia_ban,so_so,loai_ho,ho_ten_chu_ho,ky_nam) values ('X','AG/TB/NC',31,'HK','a',2026)`,
      ),
    ).rejects.toThrow();
    await expect(
      db.exec(
        `insert into qlld.ho(ma_ho,dia_ban,so_so,loai_ho,ho_ten_chu_ho,ky_nam) values ('X','AG/TB/NC',1,'ZZ','a',2026)`,
      ),
    ).rejects.toThrow();
    await expect(db.exec(`insert into qlld.dia_ban values ('a/../b','xa','x')`)).rejects.toThrow();
  });

  it('RLS bật trên mọi bảng', async () => {
    const r = await db.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
       where n.nspname='qlld' and c.relkind='r' and not c.relrowsecurity`,
    );
    expect(r.rows).toEqual([]);
  });
});
