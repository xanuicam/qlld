import { describe, expect, it } from 'vitest';
import { app } from './app';

describe('GET /api/suc-khoe', () => {
  it('trả ok và gắn header bảo mật', async () => {
    const res = await app.request('/api/suc-khoe');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, dich_vu: 'qlld-api' });
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });
});
