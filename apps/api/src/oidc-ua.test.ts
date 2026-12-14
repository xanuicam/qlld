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

  it('tải JWKS cũng tự khai User-Agent của ứng dụng', async () => {
    const gia = vi.fn(async (_u: unknown, _o?: RequestInit) => Response.json({ keys: [] }));
    vi.stubGlobal('fetch', gia);
    const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
    const idToken = `${b64({ alg: 'ES256', kid: 'k1' })}.${b64({ sub: 'u' })}.c2ln`;
    const cfg = {
      issuer: 'https://id.example',
      clientId: 'qlld',
      jwksUrl: 'https://id.example/jwks',
    } as CauHinhOidc;
    await expect(thanhPhanOidcThat.xacMinh(cfg, idToken, 'n')).rejects.toThrow();
    expect(gia).toHaveBeenCalled();
    const headers = new Headers(gia.mock.calls[0]?.[1]?.headers);
    expect(headers.get('user-agent')).toBe(UA_UNG_DUNG);
  });
});
