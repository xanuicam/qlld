// Tiện ích dùng chung cho test API (không vào bản build Worker vì không được import từ index).
import { taoDbThuNghiem } from '@qlld/db/src/pglite';
import type { Db } from '@qlld/db';
import type { NguoiDung } from '@qlld/shared';
import { taoApp } from './app';
import { bamSha256 } from './bao-mat';
import { KhoDemBoNho } from './gioi-han';
import type { CauHinhOidc, ThanhPhanOidc } from './oidc';
import { KhoPhienBoNho } from './phien';

export type Tieude = Record<string, string>;

export async function dungMoiTruong() {
  const db: Db = await taoDbThuNghiem();
  await db.query(`insert into qlld.dia_ban values
    ('AG/TB/NC','xa','Núi Cấm'),('AG/TB/NC/T1','thon','Thôn 1'),('AG/TB/NC/T2','thon','Thôn 2'),
    ('AG/TB/KH','xa','Xã khác'),('AG/TB/KH/T1','thon','Thôn khác')`);
  await db.query(`insert into qlld.ky_nhap_lieu(nam,trang_thai) values (2026,'mo'),(2025,'khoa')`);
  const kho = new KhoPhienBoNho();
  const app = taoApp({
    oidc: {} as CauHinhOidc,
    thanhPhanOidc: {} as ThanhPhanOidc,
    khoPhien: kho,
    khoDem: new KhoDemBoNho(),
    db,
  });

  async function dangNhapGia(nguoi: NguoiDung): Promise<Tieude> {
    const ma = `ma-${nguoi.id}`;
    const csrf = `csrf-${nguoi.id}`;
    await kho.luu({
      maBam: await bamSha256(ma),
      nguoiDung: nguoi.id,
      vaiTro: nguoi.vaiTro,
      diaBan: nguoi.diaBan,
      csrf,
      hetHan: Date.now() + 3_600_000,
    });
    return {
      cookie: `__Host-qlld_phien=${ma}`,
      'x-csrf-token': csrf,
      'content-type': 'application/json',
    };
  }

  const goi = (h: Tieude, method: string, url: string, body?: unknown) =>
    app.request(url, {
      method,
      headers: h,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  return { db, app, dangNhapGia, goi };
}

export const hoMau = (over: Record<string, unknown> = {}) => ({
  ma_ho: 'H001',
  dia_ban: 'AG/TB/NC/T1',
  so_so: 1,
  loai_ho: 'HK',
  ho_ten_chu_ho: 'Hộ thử nghiệm',
  ky_nam: 2026,
  ...over,
});
