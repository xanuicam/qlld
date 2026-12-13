import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

const doc = (duong: string) => readFileSync(new URL(duong, import.meta.url), 'utf8');
const migration = (den: string) =>
  readdirSync(new URL('./migrations/', import.meta.url))
    .filter((t) => /^\d{4}_.*\.sql$/.test(t) && t.slice(0, 4) <= den)
    .sort()
    .map((t) => doc(`./migrations/${t}`));

async function taoDb(den: string): Promise<PGlite> {
  const db = new PGlite();
  for (const sql of migration(den)) await db.exec(sql);
  return db;
}

describe('migration 0007: địa bàn tỉnh/xã/ấp', () => {
  it('nạp được địa bàn thật Núi Cấm, chạy lại không lỗi, và chạy lại được 0007', async () => {
    const db = await taoDb('0007');
    const napDiaBan = doc('./du-lieu/dia-ban-nui-cam.sql');
    await db.exec(napDiaBan);
    await db.exec(napDiaBan);
    await db.exec(doc('./migrations/0007_dia_ban_hai_cap.sql'));
    const r = await db.query<{ cap: string; n: number }>(
      'select cap, count(*)::int as n from qlld.dia_ban group by cap order by cap',
    );
    expect(r.rows).toEqual([
      { cap: 'thon', n: 7 },
      { cap: 'tinh', n: 1 },
      { cap: 'xa', n: 1 },
    ]);
    const ky = await db.query<{ nam: number }>('select nam from qlld.ky_nhap_lieu');
    expect(ky.rows).toEqual([{ nam: 2026 }]);
  });

  it('từ chối cấp huyện, mã 4 đoạn và cấp lệch với số đoạn', async () => {
    const db = await taoDb('0007');
    const them = (duong: string, cap: string) =>
      db.query('insert into qlld.dia_ban (duong_dan, cap, ten) values ($1, $2, $3)', [
        duong,
        cap,
        'x',
      ]);
    await expect(them('AG/TB', 'huyen')).rejects.toThrow();
    await expect(them('AG/TB/NC/T1', 'thon')).rejects.toThrow();
    await expect(them('AG/NC', 'thon')).rejects.toThrow();
    await expect(them('AG', 'xa')).rejects.toThrow();
    await expect(them('AG/NC/T1', 'thon')).resolves.toBeDefined();
  });

  it('dừng, không đổi gì, nếu còn địa bàn kiểu cũ có cấp huyện', async () => {
    const db = await taoDb('0006');
    await db.exec(`insert into qlld.dia_ban values ('AG/TB','huyen','Huyện cũ')`);
    await expect(db.exec(doc('./migrations/0007_dia_ban_hai_cap.sql'))).rejects.toThrow(
      /cap huyen/,
    );
  });
});
