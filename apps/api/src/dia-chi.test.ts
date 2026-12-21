import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { taoDbThuNghiem } from '@qlld/db/src/pglite';
import type { Db } from '@qlld/db';
import { capNhatDiaChiSql, diaChiSql } from './dia-chi';

let db: Db;

beforeAll(async () => {
  db = await taoDbThuNghiem();
  // Danh mục địa bàn thật (tên kèm chữ "Tỉnh/Xã/Ấp") + danh mục ấp cũ của migration 0009.
  const tep = readFileSync(
    join(import.meta.dirname, '../../../packages/db/src/du-lieu/dia-ban-nui-cam.sql'),
    'utf8',
  );
  for (const cau of tep.replace(/^--.*$/gm, '').split(';')) if (cau.trim()) await db.query(cau);
});

const dung = async (diaBan: string, apCu: string | null, toCu: number | null) =>
  (
    await db.query<{ d: string }>(
      `select ${diaChiSql('$1::text', '$2::text', '$3::smallint')} as d`,
      [diaBan, apCu, toCu],
    )
  )[0]!.d;

describe('địa chỉ thường trú chuẩn', () => {
  it('tổ + ấp cũ + xã + tỉnh', async () => {
    expect(await dung('an-giang/nui-cam', 'vo-ba', 1)).toBe(
      'Tổ 1, ấp Vồ Bà, xã Núi Cấm, tỉnh An Giang',
    );
  });

  it('không tổ, không ấp cũ: ấp mới của địa bàn', async () => {
    expect(await dung('an-giang/nui-cam/an-hoa', null, null)).toBe(
      'ấp An Hòa, xã Núi Cấm, tỉnh An Giang',
    );
  });

  it('ấp cũ đã nhập vào ấp khác vẫn giữ tên ấp cũ (số tổ là tổ của ấp cũ)', async () => {
    expect(await dung('an-giang/nui-cam/an-thanh', 'ta-lot', 3)).toBe(
      'Tổ 3, ấp Tà Lọt, xã Núi Cấm, tỉnh An Giang',
    );
  });

  it('địa bàn lạ trả chuỗi rỗng, không lỗi', async () => {
    expect(await dung('khong/co', null, null)).toBe('');
  });

  it('cập nhật hàng loạt chỉ ghi dòng sai, không đổi sua_luc', async () => {
    await db.query(
      `insert into qlld.ho(ma_ho,dia_ban,ap_cu,to_cu,loai_ho,ho_ten_chu_ho,dia_chi,ky_nam,sua_luc) values
       ('A1','an-giang/nui-cam','vo-ba',1,'HK','A','Tổ 1, ấp Vồ Bá, ấp Vồ Bà, An Hảo, Tịnh Biên, An Giang',2026,'2026-01-01T00:00:00Z'),
       ('A2','an-giang/nui-cam/an-hoa',null,null,'HK','B','ấp An Hòa, xã Núi Cấm, tỉnh An Giang',2026,'2026-01-01T00:00:00Z')`,
    );
    const doi = await db.query(`${capNhatDiaChiSql('true')} returning h.ma_ho`);
    expect(doi.map((r) => (r as { ma_ho: string }).ma_ho)).toEqual(['A1']);
    const ds = await db.query<{ dia_chi: string; sua_luc: Date }>(
      'select dia_chi, sua_luc from qlld.ho order by ma_ho',
    );
    expect(ds[0]!.dia_chi).toBe('Tổ 1, ấp Vồ Bà, xã Núi Cấm, tỉnh An Giang');
    expect(new Date(ds[0]!.sua_luc).toISOString()).toBe(
      new Date('2026-01-01T00:00:00Z').toISOString(),
    );
  });
});
