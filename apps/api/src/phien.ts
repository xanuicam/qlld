import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { canQuyen, type HanhDong, type NguoiDung, type VaiTro } from '@qlld/shared';
import { bamSha256, ngauNhien, soSanhAnToan } from './bao-mat';

export const TEN_COOKIE_PHIEN = '__Host-qlld_phien';
export const TIEU_DE_CSRF = 'x-csrf-token';
export const THOI_HAN_PHIEN_GIAY = 8 * 60 * 60;

export interface BanGhiPhien {
  maBam: string;
  nguoiDung: string;
  vaiTro: VaiTro;
  diaBan: string;
  csrf: string;
  hetHan: number; // epoch ms
}

/** Kho phiên. Production dùng bảng qlld.phien (lưu băm, không lưu mã gốc); test dùng bộ nhớ. */
export interface KhoPhien {
  luu(p: BanGhiPhien): Promise<void>;
  lay(maBam: string): Promise<BanGhiPhien | null>;
  xoa(maBam: string): Promise<void>;
}

export class KhoPhienBoNho implements KhoPhien {
  private readonly m = new Map<string, BanGhiPhien>();
  async luu(p: BanGhiPhien) {
    this.m.set(p.maBam, p);
  }
  async lay(maBam: string) {
    return this.m.get(maBam) ?? null;
  }
  async xoa(maBam: string) {
    this.m.delete(maBam);
  }
}

export interface MoiTruongPhien {
  Variables: { nguoi: NguoiDung; phien: BanGhiPhien };
  Bindings: { kho?: KhoPhien };
}

/** Tạo phiên mới, đặt cookie. Trả về token CSRF cho client giữ trong bộ nhớ. */
export async function taoPhien(
  c: Context,
  kho: KhoPhien,
  nguoi: NguoiDung,
  bay: () => number = Date.now,
): Promise<string> {
  const ma = ngauNhien(32);
  const csrf = ngauNhien(32);
  await kho.luu({
    maBam: await bamSha256(ma),
    nguoiDung: nguoi.id,
    vaiTro: nguoi.vaiTro,
    diaBan: nguoi.diaBan,
    csrf,
    hetHan: bay() + THOI_HAN_PHIEN_GIAY * 1000,
  });
  setCookie(c, TEN_COOKIE_PHIEN, ma, {
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    path: '/',
    maxAge: THOI_HAN_PHIEN_GIAY,
  });
  return csrf;
}

export async function huyPhien(c: Context, kho: KhoPhien): Promise<void> {
  const ma = getCookie(c, TEN_COOKIE_PHIEN);
  if (ma) await kho.xoa(await bamSha256(ma));
  deleteCookie(c, TEN_COOKIE_PHIEN, { path: '/', secure: true });
}

const PHUONG_THUC_AN_TOAN = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Bắt buộc đăng nhập; với phương thức ghi bắt buộc khớp token CSRF. */
export function xacThuc(kho: KhoPhien, bay: () => number = Date.now): MiddlewareHandler {
  return async (c, next) => {
    const ma = getCookie(c, TEN_COOKIE_PHIEN);
    if (!ma) return c.json({ loi: 'chua_dang_nhap' }, 401);
    const p = await kho.lay(await bamSha256(ma));
    if (!p || p.hetHan <= bay()) {
      if (p) await kho.xoa(p.maBam);
      return c.json({ loi: 'chua_dang_nhap' }, 401);
    }
    if (!PHUONG_THUC_AN_TOAN.has(c.req.method)) {
      const gui = c.req.header(TIEU_DE_CSRF) ?? '';
      if (!soSanhAnToan(gui, p.csrf)) return c.json({ loi: 'csrf_khong_hop_le' }, 403);
    }
    c.set('nguoi', { id: p.nguoiDung, vaiTro: p.vaiTro, diaBan: p.diaBan });
    c.set('phien', p);
    await next();
  };
}

/** Mọi route dữ liệu PHẢI qua đây: xác định địa bàn đích rồi gọi canQuyen, mặc định từ chối. */
export function canQuyenRoute(
  hanhDong: HanhDong,
  layDiaBan: (c: Context) => string | Promise<string>,
): MiddlewareHandler {
  return async (c, next) => {
    const nguoi = c.get('nguoi') as NguoiDung | undefined;
    const dich = await layDiaBan(c);
    if (!canQuyen(nguoi, hanhDong, dich)) return c.json({ loi: 'khong_du_quyen' }, 403);
    await next();
  };
}
