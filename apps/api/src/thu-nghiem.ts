// Tiện ích dùng chung cho test API (không vào bản build Worker vì không được import từ index).
import { taoDbThuNghiem } from '@qlld/db/src/pglite';
import type { Db } from '@qlld/db';
import { ghiViTri, TIEU_DE_VI_TRI, type NguoiDung } from '@qlld/shared';
import { taoApp } from './app';
import { bamSha256 } from './bao-mat';
import { KhoDemBoNho } from './gioi-han';
import type { CauHinhOidc, ThanhPhanOidc } from './oidc';
import { KhoPhienBoNho } from './phien';
import type { RanhGioi } from './vi-tri';

export type Tieude = Record<string, string>;

// Ranh giới BỊA (ô vuông ngoài biển), không phải ranh giới thật của xã.
export const RANH_GIOI_THU: RanhGioi = [
  [
    [
      [100, 5],
      [100.1, 5],
      [100.1, 5.1],
      [100, 5.1],
      [100, 5],
    ],
  ],
];
export const viTriThu = (): Tieude => ({
  [TIEU_DE_VI_TRI]: ghiViTri({ lat: 5.05, lng: 100.05, saiSo: 20, luc: Date.now() }),
});

export async function dungMoiTruong() {
  const db: Db = await taoDbThuNghiem();
  await db.query(`insert into qlld.dia_ban values
    ('AG/NC','xa','Núi Cấm'),('AG/NC/T1','thon','Thôn 1'),('AG/NC/T2','thon','Thôn 2'),
    ('AG/KH','xa','Xã khác'),('AG/KH/T1','thon','Thôn khác')`);
  await db.query(`insert into qlld.ky_nhap_lieu(nam,trang_thai) values (2026,'mo'),(2025,'khoa')`);
  const kho = new KhoPhienBoNho();
  const app = taoApp({
    oidc: {} as CauHinhOidc,
    thanhPhanOidc: {} as ThanhPhanOidc,
    khoPhien: kho,
    khoDem: new KhoDemBoNho(),
    ranhGioi: RANH_GIOI_THU,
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
      headers: { ...viTriThu(), ...h },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  return { db, app, dangNhapGia, goi };
}

export const hoMau = (over: Record<string, unknown> = {}) => ({
  ma_ho: 'H001',
  dia_ban: 'AG/NC/T1',
  so_so: 1,
  loai_ho: 'HK',
  ho_ten_chu_ho: 'Hộ thử nghiệm',
  ky_nam: 2026,
  ...over,
});
