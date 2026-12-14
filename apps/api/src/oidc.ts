import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { phanTichDiaBan, VAI_TRO, type NguoiDung, type VaiTro } from '@qlld/shared';
import { ngauNhien, pkceThuThach, soSanhAnToan } from './bao-mat';

const COOKIE_OIDC = '__Host-qlld_oidc';

export interface CauHinhOidc {
  issuer: string; // https://id.xanuicam.vn
  clientId: string;
  redirectUri: string;
  authorizeUrl: string;
  tokenUrl: string;
  jwksUrl: string;
}

/** Hợp đồng claim với id.xanuicam.vn (phiếu XD): qlld_vai_tro ∈ VAI_TRO, qlld_dia_ban là đường dẫn địa bàn. */
export interface ThanhPhanOidc {
  /** Đổi mã lấy id_token (PKCE, client công khai hoặc bí mật qua secret của Worker). */
  doiMa(cfg: CauHinhOidc, ma: string, verifier: string): Promise<string>;
  /** Xác minh chữ ký + iss + aud + exp + nonce. */
  xacMinh(cfg: CauHinhOidc, idToken: string, nonce: string): Promise<JWTPayload>;
}

export async function batDauDangNhap(c: Context, cfg: CauHinhOidc): Promise<Response> {
  const state = ngauNhien(24);
  const nonce = ngauNhien(24);
  const verifier = ngauNhien(48);
  setCookie(c, COOKIE_OIDC, JSON.stringify({ state, nonce, verifier }), {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax', // cần Lax để cookie đi kèm lần chuyển hướng từ id.xanuicam.vn về
    path: '/',
    maxAge: 600,
  });
  const u = new URL(cfg.authorizeUrl);
  u.search = new URLSearchParams({
    response_type: 'code',
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    scope: 'openid profile qlld',
    state,
    nonce,
    code_challenge: await pkceThuThach(verifier),
    code_challenge_method: 'S256',
  }).toString();
  return c.redirect(u.toString(), 302);
}

export type KetQuaDangNhap =
  | { ok: true; nguoi: NguoiDung }
  | { ok: false; lyDo: 'thieu_cookie' | 'state_sai' | 'thieu_ma' | 'token_loi' | 'claim_sai' };

/** Xử lý callback. Mặc định từ chối: thiếu hoặc sai bất kỳ thành phần nào đều thất bại. */
export async function hoanTatDangNhap(
  c: Context,
  cfg: CauHinhOidc,
  tp: ThanhPhanOidc,
): Promise<KetQuaDangNhap> {
  const tho = getCookie(c, COOKIE_OIDC);
  deleteCookie(c, COOKIE_OIDC, { path: '/', secure: true });
  if (!tho) return { ok: false, lyDo: 'thieu_cookie' };
  let ck: { state: string; nonce: string; verifier: string };
  try {
    ck = JSON.parse(tho);
  } catch {
    return { ok: false, lyDo: 'thieu_cookie' };
  }
  if (!ck.state || !ck.nonce || !ck.verifier) return { ok: false, lyDo: 'thieu_cookie' };
  const state = c.req.query('state') ?? '';
  if (!soSanhAnToan(state, ck.state)) return { ok: false, lyDo: 'state_sai' };
  const ma = c.req.query('code');
  if (!ma) return { ok: false, lyDo: 'thieu_ma' };

  let payload: JWTPayload;
  try {
    payload = await tp.xacMinh(cfg, await tp.doiMa(cfg, ma, ck.verifier), ck.nonce);
  } catch {
    return { ok: false, lyDo: 'token_loi' };
  }
  const nguoi = anhXaClaim(payload);
  return nguoi ? { ok: true, nguoi } : { ok: false, lyDo: 'claim_sai' };
}

export function anhXaClaim(p: JWTPayload): NguoiDung | null {
  const vaiTro = p['qlld_vai_tro'];
  const diaBan = p['qlld_dia_ban'];
  if (typeof p.sub !== 'string' || !p.sub) return null;
  if (typeof vaiTro !== 'string' || !(VAI_TRO as readonly string[]).includes(vaiTro)) return null;
  if (typeof diaBan !== 'string' || !phanTichDiaBan(diaBan)) return null;
  return { id: p.sub, vaiTro: vaiTro as VaiTro, diaBan };
}

export const UA_UNG_DUNG = 'qlld-worker/1.0 (+https://qlld.xanuicam.vn)';

/** Thành phần chạy thật: fetch token endpoint + JWKS từ xa của id.xanuicam.vn. */
export const thanhPhanOidcThat: ThanhPhanOidc = {
  async doiMa(cfg, ma, verifier) {
    const r = await fetch(cfg.tokenUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        // fetch của Worker không tự gửi User-Agent, mà tường lửa của xanuicam.vn chặn UA rỗng. Lượt gọi cùng zone
        // còn giữ IP người dùng gốc nên miễn trừ theo ASN Cloudflare không khớp: phải tự khai danh.
        'user-agent': UA_UNG_DUNG,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: ma,
        redirect_uri: cfg.redirectUri,
        client_id: cfg.clientId,
        code_verifier: verifier,
      }),
    });
    if (!r.ok) {
      // Chỉ siêu dữ liệu và các trường mã lỗi (không mã đăng nhập, không token) để biết lớp nào từ chối.
      const than = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      const sach = (v: unknown) =>
        typeof v === 'string' && /^[\w./;= +-]{1,60}$/.test(v) ? v : '-';
      console.warn(
        `oidc_token ${r.status} ${sach(than?.['error'])} code=${sach(than?.['code'])} lyDo=${sach(than?.['lyDo'])}` +
          ` ct=${sach(r.headers.get('content-type'))} ray=${sach(r.headers.get('cf-ray'))}`,
      );
      throw new Error('doi_ma_that_bai');
    }
    const j = (await r.json()) as { id_token?: unknown };
    if (typeof j.id_token !== 'string') throw new Error('thieu_id_token');
    return j.id_token;
  },
  async xacMinh(cfg, idToken, nonce) {
    const { payload } = await jwtVerify(
      idToken,
      createRemoteJWKSet(new URL(cfg.jwksUrl), {
        // Cùng UA với lượt đổi mã: không khai thì jose gửi `jose/v<x>`, sổ thiết bị của id. coi là máy lạ (LO-0036 bên ubnd).
        headers: { 'user-agent': UA_UNG_DUNG },
      }),
      {
        issuer: cfg.issuer,
        audience: cfg.clientId,
        // Đúng thuật toán IdP công bố (id_token_signing_alg_values_supported = ES256); bắt buộc exp/iat có mặt.
        algorithms: ['ES256'],
        requiredClaims: ['exp', 'iat', 'sub'],
      },
    );
    if (typeof payload['nonce'] !== 'string' || !soSanhAnToan(payload['nonce'], nonce)) {
      throw new Error('nonce_sai');
    }
    return payload;
  },
};
