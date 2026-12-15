import { describe, expect, it } from 'vitest';
import { Hono } from 'hono';
import { taoApp, type PhuThuoc } from './app';
import { KhoDemBoNho } from './gioi-han';
import { anhXaClaim, type CauHinhOidc, type ThanhPhanOidc } from './oidc';
import { RANH_GIOI_THU } from './thu-nghiem';
import { canQuyenRoute, KhoPhienBoNho, xacThuc } from './phien';

const cfg: CauHinhOidc = {
  issuer: 'https://id.example.test',
  clientId: 'qlld',
  redirectUri: 'https://qlld.example.test/api/dang-nhap/callback',
  authorizeUrl: 'https://id.example.test/authorize',
  tokenUrl: 'https://id.example.test/token',
  jwksUrl: 'https://id.example.test/jwks',
};

let claim: Record<string, unknown> = {
  sub: 'u1',
  qlld_vai_tro: 'quan_ly',
  qlld_dia_ban: 'AG/NC',
};
const gia: ThanhPhanOidc = {
  async doiMa(_c, ma) {
    if (ma !== 'ma-tot') throw new Error('x');
    return 'id-token-gia';
  },
  async xacMinh() {
    return claim;
  },
  async xacMinhDangXuat() {
    throw new Error('khong_dung');
  },
};

function dung(over: Partial<PhuThuoc> = {}) {
  const pt: PhuThuoc = {
    oidc: cfg,
    thanhPhanOidc: gia,
    khoPhien: new KhoPhienBoNho(),
    khoDem: new KhoDemBoNho(),
    ranhGioi: RANH_GIOI_THU,
    ...over,
  };
  return { app: taoApp(pt), pt };
}

const cookieCuaToi = (res: Response, ten: string) =>
  res.headers
    .getSetCookie()
    .map((s) => s.split(';')[0]!)
    .find((s) => s.startsWith(ten + '='));

async function dangNhap(app: ReturnType<typeof taoApp>) {
  const r1 = await app.request('/api/dang-nhap');
  const url = new URL(r1.headers.get('location')!);
  const state = url.searchParams.get('state')!;
  const oidc = cookieCuaToi(r1, '__Host-qlld_oidc')!;
  const r2 = await app.request(`/api/dang-nhap/callback?code=ma-tot&state=${state}`, {
    headers: { cookie: oidc },
  });
  return { r1, r2, url, phien: cookieCuaToi(r2, '__Host-qlld_phien') };
}

describe('OIDC', () => {
  it('lỗi đăng nhập: trình duyệt nhận trang tiếng Việt có đường thử lại', async () => {
    const { app } = dung();
    const r = await app.request('/api/dang-nhap/callback?code=x&state=<script>', {
      headers: { accept: 'text/html,application/xhtml+xml' },
    });
    expect(r.status).toBe(401);
    expect(r.headers.get('content-type')).toContain('text/html');
    const trang = await r.text();
    expect(trang).toContain('href="/api/dang-nhap"');
    expect(trang).not.toContain('<script>');
  });
  it('bắt đầu: PKCE S256, state, nonce, cookie HttpOnly Secure', async () => {
    const { app } = dung();
    const r = await app.request('/api/dang-nhap');
    expect(r.status).toBe(302);
    const u = new URL(r.headers.get('location')!);
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('state')).toBeTruthy();
    expect(u.searchParams.get('nonce')).toBeTruthy();
    const sc = r.headers.getSetCookie().join('\n');
    expect(sc).toMatch(/HttpOnly/i);
    expect(sc).toMatch(/Secure/i);
  });

  it('đăng nhập đủ vòng: cấp cookie phiên + CSRF qua fragment', async () => {
    const { app } = dung();
    const { r2, phien } = await dangNhap(app);
    expect(r2.status).toBe(302);
    expect(r2.headers.get('location')).toMatch(/^\/#csrf=/);
    expect(phien).toBeTruthy();
    const sc = r2.headers.getSetCookie().find((s) => s.startsWith('__Host-qlld_phien'))!;
    expect(sc).toMatch(/HttpOnly/i);
    expect(sc).toMatch(/Secure/i);
    expect(sc).toMatch(/SameSite=Strict/i);
  });

  it('từ chối state sai, thiếu cookie, mã sai, claim sai', async () => {
    const { app } = dung();
    const r1 = await app.request('/api/dang-nhap');
    const oidc = cookieCuaToi(r1, '__Host-qlld_oidc')!;
    const sai = await app.request('/api/dang-nhap/callback?code=ma-tot&state=khac', {
      headers: { cookie: oidc },
    });
    expect(sai.status).toBe(401);
    const khongCookie = await app.request('/api/dang-nhap/callback?code=ma-tot&state=x');
    expect(khongCookie.status).toBe(401);
    const state = new URL(r1.headers.get('location')!).searchParams.get('state')!;
    const maSai = await app.request(`/api/dang-nhap/callback?code=xau&state=${state}`, {
      headers: { cookie: oidc },
    });
    expect(maSai.status).toBe(401);
    claim = { sub: 'u1', qlld_vai_tro: 'root', qlld_dia_ban: 'AG/NC' };
    const { r2 } = await dangNhap(app);
    expect(r2.status).toBe(401);
    claim = { sub: 'u1', qlld_vai_tro: 'quan_ly', qlld_dia_ban: 'AG/NC' };
  });

  it('anhXaClaim từ chối thiếu sub, vai trò lạ, địa bàn rác', () => {
    expect(anhXaClaim({ qlld_vai_tro: 'xem', qlld_dia_ban: 'A' })).toBeNull();
    expect(anhXaClaim({ sub: 'a', qlld_vai_tro: 'xem', qlld_dia_ban: '../x' })).toBeNull();
    expect(anhXaClaim({ sub: 'a', qlld_vai_tro: 'xem', qlld_dia_ban: 'A/B' })).toEqual({
      id: 'a',
      vaiTro: 'xem',
      diaBan: 'A/B',
    });
  });
});

describe('phiên + CSRF', () => {
  it('chưa đăng nhập: 401, kể cả route không tồn tại', async () => {
    const { app } = dung();
    expect((await app.request('/api/toi')).status).toBe(401);
    expect((await app.request('/api/khong-co')).status).toBe(401);
  });

  it('có phiên: đọc được; ghi thiếu/sai CSRF bị 403, đúng CSRF qua', async () => {
    const { app, pt } = dung();
    const { r2, phien } = await dangNhap(app);
    const csrf = decodeURIComponent(r2.headers.get('location')!.split('csrf=')[1]!);
    const toi = await app.request('/api/toi', { headers: { cookie: phien! } });
    expect(await toi.json()).toEqual({
      id: 'u1',
      vaiTro: 'quan_ly',
      diaBan: 'AG/NC',
      csrf, // lấy lại token sau khi tải lại trang
    });
    expect(toi.headers.get('cache-control')).toBe('no-store');
    const thieu = await app.request('/api/dang-xuat', {
      method: 'POST',
      headers: { cookie: phien! },
    });
    expect(thieu.status).toBe(403);
    const sai = await app.request('/api/dang-xuat', {
      method: 'POST',
      headers: { cookie: phien!, 'x-csrf-token': 'sai' },
    });
    expect(sai.status).toBe(403);
    const dung_ = await app.request('/api/dang-xuat', {
      method: 'POST',
      headers: { cookie: phien!, 'x-csrf-token': csrf },
    });
    expect(dung_.status).toBe(200);
    // Sau đăng xuất phiên không còn dùng được.
    expect((await app.request('/api/toi', { headers: { cookie: phien! } })).status).toBe(401);
    expect(pt.khoPhien).toBeDefined();
  });

  it('phiên hết hạn bị từ chối', async () => {
    let t = 1_000_000;
    const { app } = dung({ bay: () => t });
    const { phien } = await dangNhap(app);
    expect((await app.request('/api/toi', { headers: { cookie: phien! } })).status).toBe(200);
    t += 9 * 60 * 60 * 1000;
    expect((await app.request('/api/toi', { headers: { cookie: phien! } })).status).toBe(401);
  });

  it('kho chỉ lưu băm, không lưu mã phiên gốc', async () => {
    const kho = new KhoPhienBoNho();
    const { app } = dung({ khoPhien: kho });
    const { phien } = await dangNhap(app);
    const ma = phien!.split('=')[1]!;
    expect(await kho.lay(ma)).toBeNull();
  });
});

describe('giới hạn tần suất', () => {
  it('trả 429 khi vượt ngưỡng đăng nhập', async () => {
    const { app } = dung();
    let cuoi = 0;
    for (let i = 0; i < 25; i++) cuoi = (await app.request('/api/dang-nhap')).status;
    expect(cuoi).toBe(429);
  });
  it('sau đăng nhập đếm theo người dùng, không theo IP chung; xuất dữ liệu có hạn riêng', async () => {
    const { app } = dung();
    const ip = { 'cf-connecting-ip': '203.0.113.9' }; // cả xã chung một IP CGNAT
    claim = { ...claim, sub: 'u1' };
    const p1 = (await dangNhap(app)).phien!;
    claim = { ...claim, sub: 'u2' };
    const p2 = (await dangNhap(app)).phien!;
    claim = { ...claim, sub: 'u1' };
    const goi = async (phien: string, q = '') =>
      (await app.request(`/api/toi${q}`, { headers: { ...ip, cookie: phien } })).status;
    for (let i = 0; i < 20; i++) expect(await goi(p1, '?dinh_dang=xlsx')).toBe(200);
    expect(await goi(p1, '?dinh_dang=xlsx')).toBe(429);
    expect(await goi(p2, '?dinh_dang=xlsx')).toBe(200);
    // Yêu cầu thường của u1 vẫn qua cho tới ngưỡng 300/phút (21 lượt trên đã tính vào đó).
    for (let i = 21; i < 300; i++) expect(await goi(p1)).toBe(200);
    expect(await goi(p1)).toBe(429);
    expect(await goi(p2)).toBe(200);
  });
  it('khớp đúng đường dẫn đầy đủ của tuyến xuất và tuyến liệt kê', async () => {
    const { app } = dung();
    const p = (await dangNhap(app)).phien!;
    const goi = async (duong: string, method = 'GET') =>
      (await app.request(duong, { method, headers: { cookie: p } })).status;
    // Không có db nên tuyến trả 404, nhưng giới hạn chạy trước: lượt vượt ngưỡng phải là 429.
    for (let i = 0; i < 20; i++) expect(await goi('/api/bao-cao/so-thon')).not.toBe(429);
    expect(await goi('/api/bao-cao/so-thon')).toBe(429);
    for (let i = 0; i < 60; i++) expect(await goi('/api/bao-cao/danh-sach')).not.toBe(429);
    expect(await goi('/api/bao-cao/danh-sach')).toBe(429);
    expect(await goi('/api/kiem-tra')).toBe(429); // cùng nhóm liệt kê
    expect(await goi('/api/bao-cao/tong-hop')).not.toBe(429);
  });
});

describe('canQuyenRoute', () => {
  it('chặn ngoài địa bàn, cho phép trong địa bàn', async () => {
    const kho = new KhoPhienBoNho();
    const lon = dung({ khoPhien: kho });
    const { phien } = await dangNhap(lon.app);
    const test = new Hono();
    test.use('*', xacThuc(kho));
    test.get(
      '/dia-ban/:ma',
      canQuyenRoute('xem', (c) => (c.req.param('ma') ?? '').replaceAll('.', '/')),
      (c) => c.json({ ok: true }),
    );
    const h = { headers: { cookie: phien! } };
    expect((await test.request('/dia-ban/AG.NC.T1', h)).status).toBe(200);
    expect((await test.request('/dia-ban/AG.KH', h)).status).toBe(403);
    expect((await test.request('/dia-ban/AG', h)).status).toBe(403);
  });
});

describe('chưa cấu hình', () => {
  it('route /api/* trừ suc-khoe trả 503', async () => {
    const app = taoApp();
    expect((await app.request('/api/suc-khoe')).status).toBe(200);
    expect((await app.request('/api/toi')).status).toBe(503);
  });
});
