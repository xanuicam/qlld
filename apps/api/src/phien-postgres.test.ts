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
      diaBan: 'AG/NC',
      csrf: 'c',
      hetHan: het,
    });
    const p = await kho.lay('h1');
    expect(p?.nguoiDung).toBe('u1');
    expect(Math.abs((p?.hetHan ?? 0) - het)).toBeLessThan(2);
    await kho.xoa('h1');
    expect(await kho.lay('h1')).toBeNull();
  });

  it('thu hồi: xoá mọi phiên của đúng người, dùng lại jti trả false nhưng vẫn xoá', async () => {
    const kho = new KhoPhienPostgres(await taoDbThuNghiem());
    const phien = (maBam: string, nguoiDung: string) => ({
      maBam,
      nguoiDung,
      vaiTro: 'nhap' as const,
      diaBan: 'AG/NC',
      csrf: 'c',
      hetHan: Date.now() + 60_000,
    });
    await kho.luu(phien('a1', 'a'));
    await kho.luu(phien('a2', 'a'));
    await kho.luu(phien('b1', 'b'));
    const t = { nguoiDung: 'a', jti: 'lan 1', iat: 1000 };
    expect(await kho.thuHoi(t)).toBe(true);
    expect(await kho.lay('a1')).toBeNull();
    expect(await kho.lay('a2')).toBeNull();
    expect(await kho.lay('b1')).not.toBeNull();

    await kho.luu(phien('a3', 'a')); // như thể lần trước đứt trước câu xoá
    expect(await kho.thuHoi(t)).toBe(false);
    expect(await kho.lay('a3')).toBeNull();

    expect(await kho.daThuHoiTu('a', 1000)).toBe(true);
    expect(await kho.daThuHoiTu('a', 1001)).toBe(false);
    expect(await kho.daThuHoiTu('b', 0)).toBe(false);
  });
});
