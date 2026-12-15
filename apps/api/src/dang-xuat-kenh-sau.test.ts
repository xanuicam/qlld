import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { taoApp } from './app';
import { bamSha256 } from './bao-mat';
import { KhoDemBoNho } from './gioi-han';
import { thanhPhanOidcThat, type CauHinhOidc } from './oidc';
import { KhoPhienBoNho } from './phien';
import { RANH_GIOI_THU } from './thu-nghiem';

const SU_KIEN = 'http://schemas.openid.net/event/backchannel-logout';
const cfg: CauHinhOidc = {
  issuer: 'https://id.example.test/api/oidc',
  clientId: 'qlld',
  redirectUri: 'https://qlld.example.test/api/dang-nhap/callback',
  authorizeUrl: 'https://id.example.test/authorize',
  tokenUrl: 'https://id.example.test/token',
  jwksUrl: 'https://id.example.test/jwks',
};
const giay = () => Math.floor(Date.now() / 1000);

let khoa: CryptoKeyPair;
let khoaLa: CryptoKeyPair;
let jwks: () => Response | Promise<Response>;
let idToken = '';
let lucDoiMa: () => Promise<void>;

beforeAll(async () => {
  khoa = await generateKeyPair('ES256');
  khoaLa = await generateKeyPair('ES256');
});
beforeEach(async () => {
  const jwk = { ...(await exportJWK(khoa.publicKey)), kid: 'k1', alg: 'ES256', use: 'sig' };
  jwks = () => Response.json({ keys: [jwk] });
  lucDoiMa = async () => {};
  vi.stubGlobal('fetch', async (u: string | URL) => {
    if (String(u) === cfg.jwksUrl) return jwks();
    if (String(u) === cfg.tokenUrl) {
      await lucDoiMa();
      return Response.json({ id_token: idToken });
    }
    throw new Error('khong_mong_doi');
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ky = (p: JWTPayload, typ?: string, k = khoa) =>
  new SignJWT(p)
    .setProtectedHeader({ alg: 'ES256', kid: 'k1', ...(typ ? { typ } : {}) })
    .sign(k.privateKey);

const than = (over: JWTPayload = {}): JWTPayload => ({
  iss: cfg.issuer,
  aud: cfg.clientId,
  sub: 'u1',
  iat: giay(),
  exp: giay() + 120,
  jti: crypto.randomUUID(),
  events: { [SU_KIEN]: {} },
  ...over,
});
const bo = (ten: string) => {
  const p = than();
  delete p[ten];
  return p;
};

async function dung() {
  const kho = new KhoPhienBoNho();
  const app = taoApp({
    oidc: cfg,
    thanhPhanOidc: thanhPhanOidcThat,
    khoPhien: kho,
    khoDem: new KhoDemBoNho(),
    ranhGioi: RANH_GIOI_THU,
  });
  for (const [ma, nguoiDung] of [
    ['may-1', 'u1'],
    ['may-2', 'u1'],
    ['khac', 'u2'],
  ] as const) {
    await kho.luu({
      maBam: await bamSha256(ma),
      nguoiDung,
      vaiTro: 'quan_ly',
      diaBan: 'AG/NC',
      csrf: 'c',
      hetHan: Date.now() + 3_600_000,
    });
  }
  const gui = (token: string, loai = 'application/x-www-form-urlencoded') =>
    app.request('/api/oidc/dang-xuat-kenh-sau', {
      method: 'POST',
      headers: { 'content-type': loai },
      body: new URLSearchParams({ logout_token: token }).toString(),
    });
  const toi = async (ma: string) =>
    (await app.request('/api/toi', { headers: { cookie: `__Host-qlld_phien=${ma}` } })).status;
  return { app, gui, toi };
}

describe('đăng xuất kênh sau (Back-Channel Logout)', () => {
  it('token đúng: huỷ mọi phiên của người đó, không động tới người khác', async () => {
    const { gui, toi } = await dung();
    expect(await toi('may-1')).toBe(200);
    const r = await gui(await ky(than(), 'logout+jwt'));
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.getSetCookie()).toEqual([]);
    expect(await toi('may-1')).toBe(401);
    expect(await toi('may-2')).toBe(401);
    expect(await toi('khac')).toBe(200);
  });

  it('người không có phiên nào: vẫn 200', async () => {
    const { gui } = await dung();
    expect((await gui(await ky(than({ sub: 'la' }), 'logout+jwt'))).status).toBe(200);
  });

  it('cùng jti gửi lần hai: 400', async () => {
    const { gui } = await dung();
    const t = await ky(than(), 'logout+jwt');
    expect((await gui(t)).status).toBe(200);
    expect((await gui(t)).status).toBe(400);
  });

  it.each<[string, () => Promise<string>]>([
    ['sai aud', () => ky(than({ aud: 'app-khac' }), 'logout+jwt')],
    ['sai iss', () => ky(than({ iss: 'https://la.example.test' }), 'logout+jwt')],
    ['hết hạn', () => ky(than({ iat: giay() - 100, exp: giay() - 30 }), 'logout+jwt')],
    ['iat quá cũ dù exp còn', () => ky(than({ iat: giay() - 200 }), 'logout+jwt')],
    ['iat ở tương lai', () => ky(than({ iat: giay() + 100 }), 'logout+jwt')],
    ['thiếu events', () => ky(bo('events'), 'logout+jwt')],
    ['events khác loại', () => ky(than({ events: { khac: {} } }), 'logout+jwt')],
    ['thiếu jti', () => ky(bo('jti'), 'logout+jwt')],
    ['thiếu sub', () => ky(bo('sub'), 'logout+jwt')],
    ['có nonce', () => ky(than({ nonce: 'n' }), 'logout+jwt')],
    ['thiếu typ logout+jwt', () => ky(than())],
    ['khoá ký lạ', () => ky(than(), 'logout+jwt', khoaLa)],
    ['không phải JWT', async () => 'rac'],
    ['rỗng', async () => ''],
  ])('%s: 400 và phiên còn nguyên', async (_ten, tao) => {
    const { gui, toi } = await dung();
    expect((await gui(await tao())).status).toBe(400);
    expect(await toi('may-1')).toBe(200);
  });

  it('sai content-type: 400; thân quá lớn: 413', async () => {
    const { gui } = await dung();
    expect((await gui(await ky(than(), 'logout+jwt'), 'application/json')).status).toBe(400);
    expect((await gui('x'.repeat(20_000))).status).toBe(413);
  });

  it('không tải được JWKS: 503 để bên gửi thử lại, log không có token', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { gui, toi } = await dung();
    const t = await ky(than(), 'logout+jwt');
    jwks = () => new Response('', { status: 502 });
    expect((await gui(t)).status).toBe(503);
    jwks = () => Promise.reject(new TypeError('mang'));
    expect((await gui(t)).status).toBe(503);
    expect(JSON.stringify(log.mock.calls)).not.toContain(t);
    expect(await toi('may-1')).toBe(200);
  });

  it('kid chưa có trong JWKS (id. vừa xoay khoá): 503 để bên gửi thử lại', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { gui } = await dung();
    const t = await new SignJWT(than())
      .setProtectedHeader({ alg: 'ES256', kid: 'k2', typ: 'logout+jwt' })
      .sign(khoa.privateKey);
    expect((await gui(t)).status).toBe(503);
  });

  it('token sai: log có lý do, không có token', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { gui } = await dung();
    const t = await ky(than({ aud: 'app-khac' }), 'logout+jwt');
    await gui(t);
    const ghi = JSON.stringify(log.mock.calls);
    expect(ghi).toContain('ERR_JWT_CLAIM_VALIDATION_FAILED aud');
    expect(ghi).not.toContain(t);
  });

  it('thu hồi xen giữa lượt đổi mã: id_token mang quyền cũ không mở được phiên; đăng nhập lại thì được', async () => {
    const { app, gui } = await dung();
    const dangNhap = async (iat: number) => {
      const r1 = await app.request('/api/dang-nhap');
      const q = new URL(r1.headers.get('location')!).searchParams;
      idToken = await ky({
        iss: cfg.issuer,
        aud: cfg.clientId,
        sub: 'u1',
        iat,
        exp: giay() + 300,
        nonce: q.get('nonce')!,
        qlld_vai_tro: 'quan_ly',
        qlld_dia_ban: 'AG/NC',
      });
      return app.request(`/api/dang-nhap/callback?code=ma&state=${q.get('state')}`, {
        headers: { cookie: r1.headers.getSetCookie()[0]!.split(';')[0]! },
      });
    };
    const luc = giay();
    lucDoiMa = async () => {
      expect((await gui(await ky(than({ iat: luc }), 'logout+jwt'))).status).toBe(200);
    };
    const cu = await dangNhap(luc);
    expect(cu.status).toBe(401);
    expect(cu.headers.getSetCookie().join()).not.toContain('__Host-qlld_phien');

    lucDoiMa = async () => {};
    // Quyền đọc trước lúc thu hồi nhưng ký sau: iat mới hơn dấu thu hồi một chút vẫn bị chặn.
    expect((await dangNhap(luc + 1)).status).toBe(401);
    expect((await dangNhap(luc + 6)).status).toBe(302);
  });
});
