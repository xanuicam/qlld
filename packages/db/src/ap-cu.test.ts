import { beforeAll, describe, expect, it } from 'vitest';
import type { Db } from './index';
import { taoDbThuNghiem } from './pglite';

// ADR-0008: ấp cũ, tổ cũ sau sáp nhập (migration 0009).
let db: Db;
const X = 'an-giang/nui-cam';

const them = (ma: string, diaBan: string, apCu: string | null, to: number | null = null) =>
  db.query(
    `insert into qlld.ho(ma_ho,dia_ban,so_so,loai_ho,ho_ten_chu_ho,ky_nam,ap_cu,to_cu)
     values ($1,$2,null,'HK','Hộ thử',2026,$3,$4) returning id`,
    [ma, diaBan, apCu, to],
  );

beforeAll(async () => {
  db = await taoDbThuNghiem();
  await db.query(
    `insert into qlld.dia_ban values ('an-giang','tinh','An Giang'),('${X}','xa','Núi Cấm')`,
  );
  for (const ap of [
    'an-hoa',
    'an-thanh',
    'an-loi',
    'thien-tue',
    'vo-dau',
    'tan-thanh',
    'tan-dinh',
  ]) {
    await db.query(`insert into qlld.dia_ban values ($1,'thon',$2)`, [`${X}/${ap}`, ap]);
  }
  await db.query(`insert into qlld.ky_nhap_lieu(nam) values (2026)`);
});

describe('danh mục ấp cũ', () => {
  it('đủ 12 ấp cũ, ấp gộp có một ấp mới, ấp bị tách có hai', async () => {
    const r = await db.query<{ ma: string; ap_moi: string[] }>('select ma, ap_moi from qlld.ap_cu');
    expect(r).toHaveLength(12);
    const m = new Map(r.map((x) => [x.ma, x.ap_moi]));
    expect(m.get('an-dong')).toEqual([`${X}/an-loi`]);
    expect(m.get('ta-lot')).toEqual([`${X}/an-thanh`]);
    expect(m.get('an-hoa')).toEqual([`${X}/an-hoa`]);
    expect(m.get('vo-ba')).toEqual([`${X}/vo-dau`, `${X}/thien-tue`]);
    expect(m.get('rau-tan')).toEqual(m.get('vo-ba'));
    expect(m.get('tan-an')).toEqual([`${X}/tan-thanh`, `${X}/tan-dinh`]);
  });
});

describe('nhất quán ấp cũ - ấp mới', () => {
  it('ấp gộp toàn bộ chỉ về đúng ấp mới, không tạm ở cấp xã', async () => {
    await expect(them('1', `${X}/an-loi`, 'an-dong')).resolves.toHaveLength(1);
    await expect(them('2', `${X}/an-hoa`, 'an-dong')).rejects.toThrow(/ap_cu_khong_khop/);
    await expect(them('3', X, 'an-dong')).rejects.toThrow(/ap_cu_khong_khop/);
  });
  it('ấp bị tách: về một trong hai ấp mới hoặc tạm ở cấp xã', async () => {
    await expect(them('10', `${X}/vo-dau`, 'vo-ba')).resolves.toHaveLength(1);
    await expect(them('11', `${X}/thien-tue`, 'vo-ba')).resolves.toHaveLength(1);
    await expect(them('12', X, 'vo-ba')).resolves.toHaveLength(1);
    await expect(them('13', `${X}/an-loi`, 'vo-ba')).rejects.toThrow(/ap_cu_khong_khop/);
  });
  it('có bảng tổ thì tổ quyết định ấp mới', async () => {
    await db.query(`insert into qlld.to_cu values ('tan-an', 2, '${X}/tan-dinh')`);
    await expect(them('20', `${X}/tan-thanh`, 'tan-an', 2)).rejects.toThrow(/ap_cu_khong_khop/);
    await expect(them('21', X, 'tan-an', 2)).rejects.toThrow(/ap_cu_khong_khop/);
    await expect(them('22', `${X}/tan-dinh`, 'tan-an', 2)).resolves.toHaveLength(1);
    // Tổ chưa có trong bảng: theo danh sách ấp mới như thường.
    await expect(them('23', `${X}/tan-thanh`, 'tan-an', 5)).resolves.toHaveLength(1);
  });
  it('sửa địa bàn cũng bị kiểm', async () => {
    const [h] = await them('30', `${X}/an-thanh`, 'ta-lot');
    await expect(
      db.query(`update qlld.ho set dia_ban = '${X}/an-hoa' where id = $1`, [
        (h as { id: string }).id,
      ]),
    ).rejects.toThrow(/ap_cu_khong_khop/);
  });
});

describe('mã hộ gốc theo ấp cũ', () => {
  it('cùng mã ở hai ấp cũ gộp vào một ấp mới không trùng; trong cùng ấp cũ thì trùng', async () => {
    await expect(them('500', `${X}/an-loi`, 'an-loi')).resolves.toHaveLength(1);
    await expect(them('500', `${X}/an-loi`, 'an-dong')).resolves.toHaveLength(1);
    await expect(them('500', `${X}/an-loi`, 'an-dong')).rejects.toThrow();
  });
  it('số sổ được để trống, tổ ngoài 1-99 bị từ chối', async () => {
    await expect(them('600', `${X}/an-hoa`, 'an-hoa', 100)).rejects.toThrow();
  });
});

describe('migration 0010: ràng buộc chặt hơn', () => {
  it('mã ấp cũ không có trong danh mục là lỗi nghiệp vụ, không phải lỗi khoá ngoại', async () => {
    await expect(them('700', `${X}/an-hoa`, 'khong-co')).rejects.toThrow(/ap_cu_khong_khop/);
  });
  it('hộ tạm ở cấp xã không được bỏ ấp cũ; hộ ở cấp ấp thì được', async () => {
    const [xa] = await them('710', X, 'vo-ba');
    await expect(
      db.query('update qlld.ho set ap_cu = null where id = $1', [(xa as { id: string }).id]),
    ).rejects.toThrow(/ap_cu_khong_khop/);
    const [ap] = await them('711', `${X}/an-hoa`, 'an-hoa');
    await expect(
      db.query('update qlld.ho set ap_cu = null where id = $1', [(ap as { id: string }).id]),
    ).resolves.toBeDefined();
  });
  it('mã gốc duy nhất trong một ấp cũ, dù ở cấp xã hay ấp mới', async () => {
    await expect(them('720', X, 'tan-an')).resolves.toHaveLength(1);
    await expect(them('720', `${X}/tan-thanh`, 'tan-an')).rejects.toThrow();
  });
});
