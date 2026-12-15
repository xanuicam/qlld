import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import type { Db } from '@qlld/db';
import type { NguoiDung } from '@qlld/shared';
import { chongTrung } from './chong-trung';
import { taoDbTheoYeuCau } from './giao-dich-yeu-cau';
import { tuyenBaoCao } from './bao-cao';
import { tuyenBienDong } from './bien-dong';
import { tuyenDiaBan, tuyenKy } from './dia-ban';
import { tuyenDoiTuong } from './doi-tuong';
import { tuyenKiemTra } from './kiem-tra';
import { tuyenThongKe } from './thong-ke';
import { tuyenHo } from './ho';
import { gioiHanTanSuat, type KhoDem } from './gioi-han';
import {
  batDauDangNhap,
  hoanTatDangNhap,
  TokenDangXuatSai,
  type CauHinhOidc,
  type ThanhPhanOidc,
} from './oidc';
import { trangLoiDangNhap } from './trang-loi-dang-nhap';
import { kiemViTri, type RanhGioi } from './vi-tri';
import { huyPhien, taoPhien, xacThuc, type BanGhiPhien, type KhoPhien, type ThuHoi } from './phien';

export interface PhuThuoc {
  oidc: CauHinhOidc;
  thanhPhanOidc: ThanhPhanOidc;
  khoPhien: KhoPhien;
  khoDem: KhoDem;
  ranhGioi: RanhGioi;
  db?: Db;
  bay?: () => number;
}

// Yêu cầu lớn nhất hợp lệ là thao tác hàng loạt theo danh sách id, chỉ vài chục KB.
export const KICH_THUOC_TOI_DA = 256 * 1024;

export function taoApp(pt?: PhuThuoc) {
  const app = new Hono();
  // Chỉ ghi loại + mã lỗi: thông điệp và `detail` của Postgres có thể chứa giá trị cột (dữ liệu cá nhân).
  app.onError((e, c) => {
    if (e instanceof HTTPException) return e.getResponse(); // lỗi chủ ý (400, 413...) giữ nguyên mã
    console.error('loi_may_chu', e.name, (e as { code?: unknown }).code ?? '');
    return c.json({ loi: 'loi_may_chu' }, 500);
  });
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
  // Trước xác thực chỉ chặn dội yêu cầu (mỗi yêu cầu tra phiên trong CSDL); ngưỡng rộng vì cả xã có thể chung IP CGNAT.
  const gioiHanIp = gioiHanTanSuat({
    kho: pt.khoDem,
    toiDa: 3000,
    cuaSoMs: 60_000,
    tenNhom: 'api-ip',
    bay,
  });
  // Sau xác thực: hạn theo người dùng (không theo IP, ADR-0005).
  const nguoiId = (c: Context) => (c.get('nguoi') as NguoiDung).id;
  const gioiHanNguoi = gioiHanTanSuat({
    kho: pt.khoDem,
    toiDa: 300,
    cuaSoMs: 60_000,
    tenNhom: 'api-nguoi',
    bay,
    khoaTheo: nguoiId,
  });
  // Danh sách phân trang chứa dữ liệu cá nhân (tới 200 dòng/trang): hạn riêng để giảm tốc độ vét qua JSON
  // (60 trang/phút; giao diện dùng 35 dòng/trang nên người dùng thật không chạm tới).
  const gioiHanLietKe = gioiHanTanSuat({
    kho: pt.khoDem,
    toiDa: 60,
    cuaSoMs: 60_000,
    tenNhom: 'liet-ke',
    bay,
    khoaTheo: nguoiId,
    boQua: (c) =>
      c.req.method !== 'GET' ||
      !(c.req.path === '/api/bao-cao/danh-sach' || c.req.path === '/api/kiem-tra'),
  });
  // Xuất dữ liệu (Excel, sổ ấp) nặng và đưa dữ liệu cá nhân ra ngoài: hạn chặt hơn để chặn vét hàng loạt. Biểu tuỳ biến
  // nhận định dạng trong thân POST nên tính cả tuyến.
  const gioiHanXuat = gioiHanTanSuat({
    kho: pt.khoDem,
    toiDa: 20,
    cuaSoMs: 60_000,
    tenNhom: 'xuat',
    bay,
    khoaTheo: nguoiId,
    boQua: (c) =>
      !(
        c.req.query('dinh_dang') === 'xlsx' ||
        c.req.path === '/api/bao-cao/so-thon' ||
        c.req.path === '/api/bao-cao/tuy-bien'
      ),
  });

  app.get('/api/dang-nhap', gioiHanDangNhap, (c) => batDauDangNhap(c, pt.oidc));
  app.get('/api/dang-nhap/callback', gioiHanDangNhap, async (c) => {
    const kq = await hoanTatDangNhap(c, pt.oidc, pt.thanhPhanOidc);
    const tuChoi = (lyDo: Parameters<typeof trangLoiDangNhap>[0]) =>
      c.req.header('accept')?.includes('text/html')
        ? c.html(trangLoiDangNhap(lyDo), 401)
        : c.json({ loi: 'dang_nhap_that_bai', ly_do: lyDo }, 401);
    if (!kq.ok) return tuChoi(kq.lyDo);
    const csrf = await taoPhien(c, pt.khoPhien, kq.nguoi, kq.iat, bay);
    if (csrf === null) return tuChoi('token_loi'); // quyền vừa đổi trong lúc đăng nhập: đăng nhập lại để lấy quyền mới
    // Token CSRF giao cho client qua fragment, không qua query (không vào log máy chủ).
    return c.redirect(`/#csrf=${encodeURIComponent(csrf)}`, 302);
  });

  // OIDC Back-Channel Logout (ADR-0006): id. gọi máy-tới-máy khi đổi/thu hồi quyền. Không cookie, không CSRF, không kiểm vị
  // trí: chữ ký của id. trong logout_token là thứ xác thực duy nhất.
  const gioiHanKenhSau = gioiHanTanSuat({
    kho: pt.khoDem,
    toiDa: 120,
    cuaSoMs: 60_000,
    tenNhom: 'dang-xuat-kenh-sau',
    bay,
  });
  app.post(
    '/api/oidc/dang-xuat-kenh-sau',
    gioiHanKenhSau,
    bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ loi: 'yeu_cau_qua_lon' }, 413) }),
    async (c) => {
      c.header('cache-control', 'no-store');
      const sai = () => c.json({ error: 'invalid_request' }, 400);
      const loai = c.req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
      if (loai !== 'application/x-www-form-urlencoded') return sai();
      const token = new URLSearchParams(await c.req.text()).getAll('logout_token');
      if (token.length !== 1 || !token[0]) return sai();
      let t: ThuHoi;
      try {
        t = await pt.thanhPhanOidc.xacMinhDangXuat(pt.oidc, token[0]);
      } catch (e) {
        if (e instanceof TokenDangXuatSai) {
          console.warn('dang_xuat_kenh_sau token_sai', e.lyDo);
          return sai();
        }
        console.error(
          'dang_xuat_kenh_sau',
          (e as Error).name,
          (e as { code?: unknown }).code ?? '',
        );
        return c.json({ error: 'temporarily_unavailable' }, 503);
      }
      return (await pt.khoPhien.thuHoi(t)) ? c.body(null, 200) : sai();
    },
  );

  const bao = new Hono<{ Variables: { nguoi: NguoiDung; phien: BanGhiPhien } }>();
  bao.use('*', gioiHanIp, xacThuc(pt.khoPhien, bay), gioiHanNguoi, gioiHanXuat, gioiHanLietKe);
  bao.use(
    '*',
    bodyLimit({
      maxSize: KICH_THUOC_TOI_DA,
      onError: (c) => c.json({ loi: 'yeu_cau_qua_lon' }, 413),
    }),
  );
  // Phản hồi chứa dữ liệu cá nhân: không để lại trong cache đĩa của trình duyệt (tuyến tự đặt thì giữ).
  bao.use('*', async (c, next) => {
    await next();
    if (!c.res.headers.has('cache-control')) c.header('cache-control', 'no-store');
  });
  // Trả cả token CSRF của phiên: client mất token khi tải lại trang. An toàn vì là GET cùng nguồn gốc, cookie SameSite=Strict
  // và không có CORS nên trang khác không đọc được phản hồi; không cache.
  bao.get('/toi', (c) => {
    c.header('cache-control', 'no-store');
    return c.json({ ...c.get('nguoi'), csrf: c.get('phien').csrf });
  });
  bao.post('/dang-xuat', async (c) => {
    await huyPhien(c, pt.khoPhien);
    return c.json({ ok: true });
  });
  // Mọi tuyến đăng ký SAU dòng này đều phải ở trong ranh giới xã (ADR-0005). /toi và /dang-xuat ở trên được miễn: không có
  // dữ liệu hộ dân, và người đã rời xã vẫn phải đăng xuất được.
  bao.use('*', kiemViTri(pt.ranhGioi, bay));
  if (pt.db) {
    const ht = taoDbTheoYeuCau(pt.db);
    const db = ht.db;
    bao.use('*', chongTrung(ht));
    bao.route('/ho', tuyenHo(db));
    bao.route('/dia-ban', tuyenDiaBan(db));
    bao.route('/ky', tuyenKy(db));
    bao.route('/doi-tuong', tuyenDoiTuong(db));
    bao.route('/kiem-tra', tuyenKiemTra(db));
    bao.route('/bien-dong', tuyenBienDong(db));
    bao.route('/bao-cao', tuyenBaoCao(db));
    bao.route('/thong-ke', tuyenThongKe(db));
  }
  // Route chưa định nghĩa trong /api cũng phải đăng nhập mới biết là 404. Đặt trong `bao` để không xác thực lần hai:
  // lúc đó giao dịch chống trùng có thể đang giữ kết nối CSDL duy nhất và yêu cầu sẽ treo.
  bao.all('*', (c) => c.json({ loi: 'khong_co' }, 404));
  app.route('/api', bao);
  return app;
}

export const app = taoApp();
