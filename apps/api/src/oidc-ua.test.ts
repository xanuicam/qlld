import { afterEach, describe, expect, it, vi } from 'vitest';
import { thanhPhanOidcThat, UA_UNG_DUNG, type CauHinhOidc } from './oidc';

afterEach(() => vi.unstubAllGlobals());

describe('đổi mã lấy id_token', () => {
  it('tự khai User-Agent: tường lửa của xanuicam.vn chặn UA rỗng', async () => {
    const gia = vi.fn(async (_u: string, _o: RequestInit) => Response.json({ id_token: 'x.y.z' }));
    vi.stubGlobal('fetch', gia);
    const cfg = {
      clientId: 'qlld',
      tokenUrl: 'https://id.example/token',
      redirectUri: 'https://app.example/cb',
    } as CauHinhOidc;
    await thanhPhanOidcThat.doiMa(cfg, 'ma', 'verifier');
    const headers = new Headers(gia.mock.calls[0]?.[1].headers);
    expect(headers.get('user-agent')).toBe(UA_UNG_DUNG);
  });
});
