import { describe, expect, it } from 'vitest';
import worker from './index';

const DICH = 'https://dancu.xanuicam.vn/';
const goi = (duong: string, method = 'GET', env: object = { CHUYEN_HUONG: DICH }) =>
  worker.fetch(
    new Request(`https://qlld.xanuicam.vn${duong}`, { method }),
    { ASSETS: { fetch: async () => new Response('trang cũ') }, ...env } as never,
    { waitUntil: () => undefined } as never,
  );

describe('hệ đã dừng', () => {
  it.each(['/', '/ho/1?x=2', '/tai-ung-dung', '/api/dang-nhap', '/api/dang-nhap/callback?code=x'])(
    'mở %s thì sang hệ mới, không mang theo tham số, không để trình duyệt nhớ',
    async (d) => {
      const r = await goi(d);
      expect([r.status, r.headers.get('location')]).toEqual([302, DICH]);
      expect(r.headers.get('cache-control')).toBe('no-store');
    },
  );
  it.each([
    ['POST', '/api/ho'],
    ['GET', '/api/ho'],
    ['POST', '/api/oidc/dang-xuat-kenh-sau'],
    ['POST', '/'],
  ])('%s %s nhận 410, không bị chuyển tiếp', async (m, d) => {
    expect((await goi(d, m)).status).toBe(410);
  });
  it('service worker cũ được thay bằng bản tự gỡ, không đụng dữ liệu ngoại tuyến', async () => {
    const r = await goi('/sw.js');
    const ma = await r.text();
    expect([r.status, r.headers.get('content-type')]).toEqual([
      200,
      'text/javascript; charset=utf-8',
    ]);
    expect(ma).toContain('registration.unregister()');
    expect(ma).not.toMatch(/indexedDB/i);
  });
  it('trang đang mở bị bắt tải lại', async () => {
    expect(await (await goi('/phien-ban.json')).json()).toEqual({ giao_dien: 'da-dung' });
  });
  it('bỏ biến thì hệ cũ phục vụ lại', async () => {
    const r = await goi('/', 'GET', {});
    expect([r.status, await r.text()]).toEqual([200, 'trang cũ']);
    expect((await goi('/api/suc-khoe', 'GET', {})).status).toBe(200);
  });
});
