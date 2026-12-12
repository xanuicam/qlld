import { describe, expect, it } from 'vitest';
import { taoDbThuNghiem } from '@qlld/db/src/pglite';
import { KhoPhienPostgres } from './phien-postgres';

describe('KhoPhienPostgres', () => {
  it('lưu, lấy, xoá phiên với hạn tính bằng ms', async () => {
    const kho = new KhoPhienPostgres(await taoDbThuNghiem());
    const het = Date.now() + 60_000;
    await kho.luu({
      maBam: 'h1',
      nguoiDung: 'u1',
      vaiTro: 'nhap',
      diaBan: 'AG/TB/NC',
      csrf: 'c',
      hetHan: het,
    });
    const p = await kho.lay('h1');
    expect(p?.nguoiDung).toBe('u1');
    expect(Math.abs((p?.hetHan ?? 0) - het)).toBeLessThan(2);
    await kho.xoa('h1');
    expect(await kho.lay('h1')).toBeNull();
  });
});
