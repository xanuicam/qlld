import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { Db } from '@qlld/db';
import type { NguoiDung } from '@qlld/shared';
import { tuyenBaoCao } from './bao-cao';
import { tuyenBienDong } from './bien-dong';
import { tuyenDiaBan, tuyenKy } from './dia-ban';
import { tuyenDoiTuong } from './doi-tuong';
import { tuyenKiemTra } from './kiem-tra';
import { tuyenThongKe } from './thong-ke';
import { tuyenHo } from './ho';
import { gioiHanTanSuat, type KhoDem } from './gioi-han';
import { batDauDangNhap, hoanTatDangNhap, type CauHinhOidc, type ThanhPhanOidc } from './oidc';
import { huyPhien, taoPhien, xacThuc, type KhoPhien } from './phien';

export interface PhuThuoc {
  oidc: CauHinhOidc;
  thanhPhanOidc: ThanhPhanOidc;
  khoPhien: KhoPhien;
  khoDem: KhoDem;
  db?: Db;
  bay?: () => number;
}

export function taoApp(pt?: PhuThuoc) {
  const app = new Hono();
  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    }),
  );
  app.get('/api/suc-khoe', (c) => c.json({ ok: true, dich_vu: 'qlld-api' }));

  if (!pt) {
    // Chưa cấu hình xác thực: mọi route còn lại từ chối, không lộ gì.
    app.all('/api/*', (c) => c.json({ loi: 'chua_cau_hinh' }, 503));
    return app;
  }

  const bay = pt.bay ?? Date.now;
  const gioiHanDangNhap = gioiHanTanSuat({
    kho: pt.khoDem,
    toiDa: 20,
    cuaSoMs: 60_000,
    tenNhom: 'dang-nhap',
    bay,
  });
  const gioiHanChung = gioiHanTanSuat({
    kho: pt.khoDem,
    toiDa: 600,
    cuaSoMs: 60_000,
    tenNhom: 'api',
    bay,
  });

  app.get('/api/dang-nhap', gioiHanDangNhap, (c) => batDauDangNhap(c, pt.oidc));
  app.get('/api/dang-nhap/callback', gioiHanDangNhap, async (c) => {
    const kq = await hoanTatDangNhap(c, pt.oidc, pt.thanhPhanOidc);
    if (!kq.ok) return c.json({ loi: 'dang_nhap_that_bai', ly_do: kq.lyDo }, 401);
    const csrf = await taoPhien(c, pt.khoPhien, kq.nguoi, bay);
    // Token CSRF giao cho client qua fragment, không qua query (không vào log máy chủ).
    return c.redirect(`/#csrf=${encodeURIComponent(csrf)}`, 302);
  });

  const bao = new Hono<{ Variables: { nguoi: NguoiDung } }>();
  bao.use('*', gioiHanChung, xacThuc(pt.khoPhien, bay));
  bao.get('/toi', (c) => c.json(c.get('nguoi')));
  bao.post('/dang-xuat', async (c) => {
    await huyPhien(c, pt.khoPhien);
    return c.json({ ok: true });
  });
  if (pt.db) {
    bao.route('/ho', tuyenHo(pt.db));
    bao.route('/dia-ban', tuyenDiaBan(pt.db));
    bao.route('/ky', tuyenKy(pt.db));
    bao.route('/doi-tuong', tuyenDoiTuong(pt.db));
    bao.route('/kiem-tra', tuyenKiemTra(pt.db));
    bao.route('/bien-dong', tuyenBienDong(pt.db));
    bao.route('/bao-cao', tuyenBaoCao(pt.db));
    bao.route('/thong-ke', tuyenThongKe(pt.db));
  }
  app.route('/api', bao);
  // Route chưa định nghĩa trong /api cũng phải đăng nhập mới biết là 404.
  app.all('/api/*', gioiHanChung, xacThuc(pt.khoPhien, bay), (c) =>
    c.json({ loi: 'khong_co' }, 404),
  );
  return app;
}

export const app = taoApp();
