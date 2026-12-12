import { afterEach, describe, expect, it, vi } from 'vitest';
import { goiApi, layNguoiHienTai } from './api';

afterEach(() => vi.unstubAllGlobals());

const tra = (status: number, json: unknown) => new Response(JSON.stringify(json), { status });

describe('goiApi khi phiên của trình duyệt đã đổi', () => {
  it('lấy token mới và gửi lại một lần, nhưng vẫn khai đúng người của tab này', async () => {
    let phien = { id: 'nguoi-a', vaiTro: 'quan_ly', diaBan: 'AG/TB/NC', csrf: 'token-a' };
    const ghi: Record<string, string>[] = [];
    vi.stubGlobal('localStorage', { setItem: () => undefined });
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      if (url === '/api/toi') return tra(200, phien);
      const h = o.headers as Record<string, string>;
      ghi.push(h);
      if (h['x-csrf-token'] !== phien.csrf) return tra(403, { loi: 'csrf_khong_hop_le' });
      return h['x-nguoi-tao'] === phien.id ? tra(200, {}) : tra(409, { loi: 'khac_nguoi_dung' });
    });
    await layNguoiHienTai();
    // Cùng người đăng nhập lại ở tab khác: token đổi, thao tác vẫn chạy.
    phien = { ...phien, csrf: 'token-a2' };
    await goiApi('DELETE', '/api/ho/1');
    expect(ghi).toHaveLength(2);
    // Người B đăng nhập ở tab khác: gửi lại với token của B nhưng khai là A nên bị từ chối.
    phien = { ...phien, id: 'nguoi-b', csrf: 'token-b' };
    await expect(goiApi('DELETE', '/api/ho/1')).rejects.toMatchObject({ ma: 'khac_nguoi_dung' });
    expect(ghi).toHaveLength(4);
    expect(ghi.every((h) => h['x-nguoi-tao'] === 'nguoi-a')).toBe(true);
  });
});
