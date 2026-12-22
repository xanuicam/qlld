import { beforeAll, describe, expect, it } from 'vitest';
import { taoDbThuNghiem } from '@qlld/db/src/pglite';
import type { Db } from '@qlld/db';
import { DANH_MUC, MA_NHOM_NGHE, type NguoiDung } from '@qlld/shared';
import { taoApp } from './app';
import { bamSha256 } from './bao-mat';
import { KhoDemBoNho } from './gioi-han';
import type { CauHinhOidc, ThanhPhanOidc } from './oidc';
import { KhoPhienBoNho } from './phien';

const cfg = {} as CauHinhOidc;
const tp = {} as ThanhPhanOidc;

let db: Db;
let app: ReturnType<typeof taoApp>;
const kho = new KhoPhienBoNho();

async function dangNhapGia(nguoi: NguoiDung) {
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

const QL = { id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' } as const;
const NHAP_T1 = { id: 'nhap-t1', vaiTro: 'nhap', diaBan: 'AG/NC/T1' } as const;
const XEM_T1 = { id: 'xem-t1', vaiTro: 'xem', diaBan: 'AG/NC/T1' } as const;
const QL_KHAC = { id: 'ql-khac', vaiTro: 'quan_ly', diaBan: 'AG/KH' } as const;

let hQL: Record<string, string>;
let hNhap: Record<string, string>;
let hXem: Record<string, string>;
let hKhac: Record<string, string>;

const hoMau = (over: Record<string, unknown> = {}) => ({
  ma_ho: 'H001',
  dia_ban: 'AG/NC/T1',
  so_so: 1,
  loai_ho: 'HK',
  ho_ten_chu_ho: 'Hộ thử nghiệm',
  ky_nam: 2026,
  ...over,
});
const goi = (h: Record<string, string>, method: string, url: string, body?: unknown) =>
  app.request(url, {
    method,
    headers: h,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

beforeAll(async () => {
  db = await taoDbThuNghiem();
  await db.query(`insert into qlld.dia_ban values ('AG','tinh','Tỉnh An Giang'),
    ('AG/NC','xa','Núi Cấm'),('AG/NC/T1','thon','Thôn 1'),('AG/NC/T2','thon','Thôn 2'),
    ('AG/KH','xa','Xã khác'),('AG/KH/T1','thon','Thôn khác')`);
  await db.query(`insert into qlld.ky_nhap_lieu(nam,trang_thai) values (2026,'mo'),(2025,'khoa')`);
  app = taoApp({
    oidc: cfg,
    thanhPhanOidc: tp,
    khoPhien: kho,
    khoDem: new KhoDemBoNho(),
    db,
  });
  [hQL, hNhap, hXem, hKhac] = await Promise.all([
    dangNhapGia(QL),
    dangNhapGia(NHAP_T1),
    dangNhapGia(XEM_T1),
    dangNhapGia(QL_KHAC),
  ]);
});

describe('danh mục', () => {
  it('migration nạp đúng danh mục trong packages/shared', async () => {
    for (const [loai, muc] of Object.entries(DANH_MUC)) {
      const r = await db.query<{ ma: string; ten: string }>(
        'select ma, ten from qlld.danh_muc where loai = $1 order by ma',
        [loai],
      );
      expect(r.map((x) => x.ma).sort()).toEqual(muc.map((m) => m.ma).sort());
      for (const m of muc) expect(r.find((x) => x.ma === m.ma)?.ten).toBe(m.ten);
    }
    const nghe = await db.query<{ ma: string }>(
      "select ma from qlld.danh_muc where loai='nhom_nghe'",
    );
    expect(nghe.map((x) => x.ma).sort()).toEqual([...MA_NHOM_NGHE].sort());
  });
});

describe('không kiểm vị trí (ADR-0009)', () => {
  it('xem và ghi không cần header vị trí; header cũ của giao diện/APK trước đây bị bỏ qua', async () => {
    expect((await goi(hXem, 'GET', '/api/ho')).status).toBe(200);
    const cu = { ...hNhap, 'x-vi-tri-token': '0' };
    const r = await goi(cu, 'POST', '/api/ho', hoMau({ ma_ho: 'VT01' }));
    expect(r.status).toBe(201);
    const id = ((await r.json()) as { id: string }).id;
    expect((await goi(hQL, 'DELETE', `/api/ho/${id}`)).status).toBe(200);
  });
});

describe('CRUD hộ', () => {
  let id = '';

  it('tạo hộ trong phạm vi, ghi nhật ký cùng giao dịch', async () => {
    const r = await goi(hNhap, 'POST', '/api/ho', hoMau());
    expect(r.status).toBe(201);
    id = ((await r.json()) as { id: string }).id;
    const nk = await db.query<{ hanh_dong: string; nguoi_dung: string }>(
      "select hanh_dong, nguoi_dung from qlld.nhat_ky where bang='ho' and ban_ghi=$1",
      [id],
    );
    expect(nk).toEqual([{ hanh_dong: 'them', nguoi_dung: 'nhap-t1' }]);
  });

  it('chặn trùng mã hộ (409), dữ liệu sai (400), địa bàn không có (422), kỳ khoá (409)', async () => {
    expect((await goi(hNhap, 'POST', '/api/ho', hoMau())).status).toBe(409);
    expect((await goi(hNhap, 'POST', '/api/ho', hoMau({ so_so: 31, ma_ho: 'X' }))).status).toBe(
      400,
    );
    expect((await goi(hNhap, 'POST', '/api/ho', hoMau({ dia_ban: 'AG/NC' }))).status).toBe(400);
    expect(
      (await goi(hQL, 'POST', '/api/ho', hoMau({ dia_ban: 'AG/NC/T9', ma_ho: 'Y' }))).status,
    ).toBe(422);
    expect((await goi(hQL, 'POST', '/api/ho', hoMau({ ky_nam: 2025, ma_ho: 'Z' }))).status).toBe(
      409,
    );
  });

  it('phân quyền theo địa bàn và vai trò', async () => {
    expect(
      (await goi(hNhap, 'POST', '/api/ho', hoMau({ dia_ban: 'AG/NC/T2', ma_ho: 'A' }))).status,
    ).toBe(403);
    expect((await goi(hXem, 'POST', '/api/ho', hoMau({ ma_ho: 'B' }))).status).toBe(403);
    expect((await goi(hXem, 'GET', `/api/ho/${id}`)).status).toBe(200);
    // Ngoài địa bàn: 404, không lộ tồn tại; xoá/sửa cũng vậy.
    expect((await goi(hKhac, 'GET', `/api/ho/${id}`)).status).toBe(404);
    expect((await goi(hKhac, 'PUT', `/api/ho/${id}`, { dia_chi: 'x' })).status).toBe(404);
    expect((await goi(hKhac, 'DELETE', `/api/ho/${id}`)).status).toBe(404);
    // Vai trò nhập không xoá được.
    expect((await goi(hNhap, 'DELETE', `/api/ho/${id}`)).status).toBe(404);
    expect((await goi(hKhac, 'GET', '/api/ho?dia_ban=AG/NC')).status).toBe(403);
  });

  it('sửa ghi nhật ký trước/sau; không cho trường lạ; thiếu CSRF bị chặn', async () => {
    const r = await goi(hNhap, 'PUT', `/api/ho/${id}`, {
      ho_ten_chu_ho: 'TÊN MỚI',
      dia_ban: 'AG/KH/T1',
    });
    expect(r.status).toBe(200);
    const sau = (await r.json()) as { ho_ten_chu_ho: string; dia_ban: string };
    expect(sau.ho_ten_chu_ho).toBe('Tên Mới');
    expect(sau.dia_ban).toBe('AG/NC/T1'); // dia_ban bị bỏ qua, không đổi được qua PUT
    const nk = await db.query<{ truoc: { ho_ten_chu_ho: string }; sau: { ho_ten_chu_ho: string } }>(
      "select truoc, sau from qlld.nhat_ky where ban_ghi=$1 and hanh_dong='sua'",
      [id],
    );
    expect(nk[0]?.truoc.ho_ten_chu_ho).toBe('Hộ Thử Nghiệm');
    expect(nk[0]?.sau.ho_ten_chu_ho).toBe('Tên Mới');
    const khongCsrf = { cookie: hNhap['cookie']!, 'content-type': 'application/json' };
    expect((await goi(khongCsrf, 'PUT', `/api/ho/${id}`, { dia_chi: 'x' })).status).toBe(403);
    expect((await goi(hNhap, 'PUT', `/api/ho/${id}`, {})).status).toBe(400);
  });

  it('xoá mềm kèm thành viên, khôi phục đúng nhóm, mã dùng lại bị chặn khi khôi phục trùng', async () => {
    await db.query(
      `insert into qlld.doi_tuong(ho_id,ho_ten) values ($1,'Thành viên 1'),($1,'Thành viên 2')`,
      [id],
    );
    const bien = (
      await db.query<{ n: number }>(
        'select count(*)::int as n from qlld.doi_tuong where ho_id=$1 and da_xoa_luc is null',
        [id],
      )
    )[0]!.n;
    expect(bien).toBe(2);
    expect((await goi(hQL, 'DELETE', `/api/ho/${id}`)).status).toBe(200);
    expect((await goi(hQL, 'GET', '/api/ho?dia_ban=AG/NC/T1')).status).toBe(200);
    const conLai = (
      await db.query<{ n: number }>(
        'select count(*)::int as n from qlld.doi_tuong where ho_id=$1 and da_xoa_luc is null',
        [id],
      )
    )[0]!.n;
    expect(conLai).toBe(0);
    // Dùng lại mã H001 cho hộ mới, rồi khôi phục hộ cũ => trùng
    expect((await goi(hQL, 'POST', '/api/ho', hoMau({ ho_ten_chu_ho: 'Hộ mới' }))).status).toBe(
      201,
    );
    expect((await goi(hQL, 'POST', `/api/ho/${id}/khoi-phuc`)).status).toBe(409);
    // Vai trò nhập không khôi phục được
    expect((await goi(hNhap, 'POST', `/api/ho/${id}/khoi-phuc`)).status).toBe(404);
  });

  it('khôi phục thành công khi không trùng; thành viên quay lại', async () => {
    const r = await goi(hQL, 'POST', '/api/ho', hoMau({ ma_ho: 'K1', so_so: 2 }));
    const k = ((await r.json()) as { id: string }).id;
    await db.query("insert into qlld.doi_tuong(ho_id,ho_ten) values ($1,'tv')", [k]);
    await goi(hQL, 'DELETE', `/api/ho/${k}`);
    expect((await goi(hQL, 'POST', `/api/ho/${k}/khoi-phuc`)).status).toBe(200);
    const n = (
      await db.query<{ n: number }>(
        'select count(*)::int as n from qlld.doi_tuong where ho_id=$1 and da_xoa_luc is null',
        [k],
      )
    )[0]!.n;
    expect(n).toBe(1);
    const acts = await db.query<{ hanh_dong: string }>(
      'select hanh_dong from qlld.nhat_ky where ban_ghi=$1 order by id',
      [k],
    );
    expect(acts.map((a) => a.hanh_dong)).toEqual(['them', 'xoa_mem', 'khoi_phuc']);
  });
});

describe('danh sách hộ: lọc, tìm kiếm, phân trang, trùng mã', () => {
  beforeAll(async () => {
    for (let i = 1; i <= 40; i++) {
      await goi(
        hQL,
        'POST',
        '/api/ho',
        hoMau({
          ma_ho: `L${String(i).padStart(3, '0')}`,
          dia_ban: i % 2 ? 'AG/NC/T1' : 'AG/NC/T2',
          so_so: (i % 5) + 1,
          loai_ho: i % 3 === 0 ? 'KT3' : 'HK',
          ho_ten_chu_ho: i === 7 ? '100%_đặc biệt' : `Chủ hộ ${i}`,
        }),
      );
    }
  });
  const lay = async (h: Record<string, string>, qs: string) => {
    const r = await goi(h, 'GET', `/api/ho${qs}`);
    return {
      status: r.status,
      body: (await r.json()) as { muc: { ma_ho: string }[]; tong_ho: number; tong_khau: number },
    };
  };

  it('mặc định 35 dòng/trang, tổng đúng, phạm vi theo người dùng', async () => {
    const a = await lay(hQL, '');
    expect(a.body.muc.length).toBe(35);
    expect(a.body.tong_ho).toBeGreaterThanOrEqual(40);
    const t1 = await lay(hNhap, '');
    expect(t1.body.muc.every((m) => (m as { dia_ban?: string }).dia_ban === 'AG/NC/T1')).toBe(true);
    const p2 = await lay(hQL, '?trang=2');
    expect(p2.body.muc.length).toBe(a.body.tong_ho - 35);
  });
  it('lọc số sổ, loại hộ, địa bàn; từ chối tham số sai', async () => {
    const r = await lay(hQL, '?so_so=1&loai_ho=KT3&dia_ban=AG/NC/T2');
    expect(r.body.muc.every((m) => (m as { loai_ho?: string }).loai_ho === 'KT3')).toBe(true);
    expect((await lay(hQL, '?kich_thuoc=9999')).status).toBe(400);
    expect((await lay(hQL, '?loai_ho=ZZ')).status).toBe(400);
  });
  it('tìm kiếm coi % và _ là ký tự thường (không phải ký tự đại diện)', async () => {
    expect(
      (await lay(hQL, '?q=' + encodeURIComponent('100%_'))).body.muc.map((m) => m.ma_ho),
    ).toEqual(['L007']);
    expect((await lay(hQL, '?q=%25')).body.tong_ho).toBe(1);
    expect((await lay(hQL, '?q=L003')).body.tong_ho).toBe(1);
  });
  it('lọc mã hộ trùng giữa các thôn trong phạm vi', async () => {
    await goi(hQL, 'POST', '/api/ho', hoMau({ ma_ho: 'L001', dia_ban: 'AG/NC/T2', so_so: 3 }));
    const r = await lay(hQL, '?trung_ma=1');
    expect(r.body.muc.map((m) => m.ma_ho)).toEqual(['L001', 'L001']);
  });
  it('xem hộ đã xoá cần quyền khôi phục', async () => {
    expect((await lay(hNhap, '?da_xoa=1')).status).toBe(403);
    expect((await lay(hQL, '?da_xoa=1')).status).toBe(200);
  });
});

describe('sửa một phần không ghi đè trường khác', () => {
  it('PUT chỉ tên giữ nguyên địa chỉ và loại biến động', async () => {
    const r = await goi(
      hQL,
      'POST',
      '/api/ho',
      hoMau({ ma_ho: 'P1', so_so: 9, dia_chi: 'Ấp Vổ Bá-Xã An Hảo', loai_bien_dong: 'tach_ho' }),
    );
    const tao = (await r.json()) as { id: string; dia_chi: string };
    // Máy chủ bỏ chuỗi tự do, tự dựng địa chỉ chuẩn từ địa bàn (Phase 12).
    expect(tao.dia_chi).toBe('ấp Thôn 1, xã Núi Cấm, tỉnh An Giang');
    const s = await goi(hQL, 'PUT', `/api/ho/${tao.id}`, { ho_ten_chu_ho: 'Chỉ đổi tên' });
    const sau = (await s.json()) as { dia_chi: string; loai_bien_dong: string };
    expect(sau.dia_chi).toBe('ấp Thôn 1, xã Núi Cấm, tỉnh An Giang');
    expect(sau.loai_bien_dong).toBe('tach_ho');
    const chiDiaChi = await goi(hQL, 'PUT', `/api/ho/${tao.id}`, { dia_chi: 'chuỗi tự do' });
    expect(((await chiDiaChi.json()) as { dia_chi: string }).dia_chi).toBe(
      'ấp Thôn 1, xã Núi Cấm, tỉnh An Giang',
    );
  });
});

describe('danh sách địa bàn trong phạm vi', () => {
  it('chỉ trả địa bàn thuộc phạm vi người dùng', async () => {
    const r = await goi(hNhap, 'GET', '/api/dia-ban');
    const j = (await r.json()) as { muc: { duong_dan: string }[] };
    expect(j.muc.map((m) => m.duong_dan)).toEqual(['AG/NC/T1']);
    const ql = (await (await goi(hQL, 'GET', '/api/dia-ban')).json()) as {
      muc: { duong_dan: string }[];
    };
    expect(ql.muc.map((m) => m.duong_dan)).toEqual(['AG/NC', 'AG/NC/T1', 'AG/NC/T2']);
  });
});

describe('kỳ nhập liệu', () => {
  it('trả danh sách kỳ giảm dần theo năm', async () => {
    const j = (await (await goi(hXem, 'GET', '/api/ky')).json()) as { muc: { nam: number }[] };
    expect(j.muc.map((k) => k.nam)).toEqual([2026, 2025]);
  });
});

describe('ấp cũ, tổ cũ sau sáp nhập (ADR-0008)', () => {
  beforeAll(async () => {
    await db.query(`insert into qlld.ap_cu(ma,ten,xa_cu,ap_moi,thu_tu) values
      ('thu-gop','Ấp gộp','Xã cũ',array['AG/NC/T1'],1),
      ('thu-tach','Ấp tách','Xã cũ',array['AG/NC/T1','AG/NC/T2'],2)`);
  });
  type HoTraVe = {
    id: string;
    ap_cu: string | null;
    to_cu: number | null;
    so_khau_so: number | null;
    dia_ban: string;
  };
  const lay = async (h: Record<string, string>, qs: string) => {
    const r = await goi(h, 'GET', `/api/ho${qs}`);
    return { status: r.status, body: (await r.json()) as { muc: (HoTraVe & { ma_ho: string })[] } };
  };
  const tao = async (over: Record<string, unknown>) => {
    const r = await goi(hQL, 'POST', '/api/ho', hoMau(over));
    return { status: r.status, body: (await r.json()) as HoTraVe & { loi?: string } };
  };

  it('tạo hộ kèm ấp cũ, tổ, số khẩu theo sổ; số sổ được để trống', async () => {
    const r = await tao({ ma_ho: 'AC1', ap_cu: 'thu-gop', to_cu: 3, so_khau_so: 4, so_so: null });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      ap_cu: 'thu-gop',
      to_cu: 3,
      so_khau_so: 4,
      dia_ban: 'AG/NC/T1',
    });
  });
  it('ấp cũ không khớp ấp mới thì 422', async () => {
    const r = await tao({ ma_ho: 'AC2', ap_cu: 'thu-gop', dia_ban: 'AG/NC/T2' });
    expect(r.status).toBe(422);
    expect(r.body.loi).toBe('ap_cu_khong_khop');
  });
  it('cấp xã chỉ cho hộ của ấp cũ bị tách', async () => {
    expect((await tao({ ma_ho: 'AC3', dia_ban: 'AG/NC' })).status).toBe(400);
    expect((await tao({ ma_ho: 'AC3', dia_ban: 'AG/NC', ap_cu: 'thu-gop' })).status).toBe(422);
    expect((await tao({ ma_ho: 'AC3', dia_ban: 'AG/NC', ap_cu: 'thu-tach' })).status).toBe(201);
  });
  it('lọc chưa xác định ấp mới, theo ấp cũ, chưa có tổ; cán bộ ấp không thấy hộ cấp xã', async () => {
    const cxd = await lay(hQL, '?chua_xac_dinh=1');
    expect(cxd.body.muc.map((m) => m.ma_ho)).toEqual(['AC3']);
    expect((await lay(hNhap, '?chua_xac_dinh=1')).body.muc).toEqual([]);
    expect((await lay(hQL, '?ap_cu=thu-gop')).body.muc.map((m) => m.ma_ho)).toEqual(['AC1']);
    expect((await lay(hQL, '?ap_cu=thu-gop&to_cu=3')).body.muc).toHaveLength(1);
    expect((await lay(hQL, '?chua_co_to=1')).body.muc.map((m) => m.ma_ho)).toEqual(['AC3']);
  });
  it('danh mục ấp cũ', async () => {
    const r = await goi(hNhap, 'GET', '/api/dia-ban/ap-cu');
    const b = (await r.json()) as { muc: { ma: string }[]; to: unknown[] };
    expect(b.muc.map((m) => m.ma)).toEqual(expect.arrayContaining(['thu-gop', 'thu-tach']));
    expect(Array.isArray(b.to)).toBe(true);
  });
  it('chuyển hộ: về ấp mới của ấp cũ thì giữ ấp cũ, dời đi nơi khác thì bỏ', async () => {
    const tach = (await lay(hQL, '?chua_xac_dinh=1')).body.muc[0]!;
    const gop = (await lay(hQL, '?ap_cu=thu-gop')).body.muc[0]!;
    const r1 = await goi(hQL, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [tach.id],
      dia_ban_dich: 'AG/NC/T2',
    });
    expect(r1.status).toBe(200);
    const r2 = await goi(hQL, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [gop.id],
      dia_ban_dich: 'AG/NC/T2',
    });
    expect(r2.status).toBe(200);
    const sau = (await lay(hQL, '?q=AC')).body.muc;
    const theo = new Map(sau.map((h) => [h.id, h]));
    expect(theo.get(tach.id)).toMatchObject({ dia_ban: 'AG/NC/T2', ap_cu: 'thu-tach' });
    expect(theo.get(gop.id)).toMatchObject({ dia_ban: 'AG/NC/T2', ap_cu: null, to_cu: null });
  });
});

describe('sửa hộ có ấp cũ (rà độc lập PR #64)', () => {
  it('ấp cũ không có trong danh mục: 422; hộ tạm cấp xã không bỏ được ấp cũ; gửi lại y nguyên không lỗi', async () => {
    const tao = await goi(hQL, 'POST', '/api/ho', hoMau({ ma_ho: 'SX1', ap_cu: 'khong-co' }));
    expect(tao.status).toBe(422);
    const r = await goi(
      hQL,
      'POST',
      '/api/ho',
      hoMau({ ma_ho: 'SX2', dia_ban: 'AG/NC', ap_cu: 'thu-tach' }),
    );
    expect(r.status).toBe(201);
    const h = (await r.json()) as { id: string; ap_cu: string; to_cu: null };
    const bo = await goi(hQL, 'PUT', `/api/ho/${h.id}`, { ap_cu: null });
    expect(bo.status).toBe(422);
    const giu = await goi(hQL, 'PUT', `/api/ho/${h.id}`, { ap_cu: 'thu-tach', to_cu: null });
    expect(giu.status).toBe(200);
  });
});

describe('lọc họ tên cần xem lại', () => {
  it('bắt tên có chữ số/ký hiệu hoặc không có chữ cái, bỏ qua tên tiếng Việt bình thường', async () => {
    for (const [ma, ten] of [
      ['TX1', '-'],
      ['TX2', 'Nguyễn Văn 5'],
      ['TX3', 'Đặng Thị Ánh'],
    ])
      expect(
        (await goi(hQL, 'POST', '/api/ho', hoMau({ ma_ho: ma, ho_ten_chu_ho: ten }))).status,
      ).toBe(201);
    const r = await goi(hQL, 'GET', '/api/ho?dia_ban=AG/NC/T1&ten_can_xem=1&q=TX');
    const ma = ((await r.json()) as { muc: { ma_ho: string }[] }).muc.map((m) => m.ma_ho).sort();
    expect(ma).toEqual(['TX1', 'TX2']);
  });
});

describe('chuyển hộ dựng lại địa chỉ', () => {
  it('hộ không có ấp cũ chuyển sang ấp khác: địa chỉ theo ấp mới', async () => {
    const tao = (await (
      await goi(hQL, 'POST', '/api/ho', hoMau({ ma_ho: 'CH1', dia_ban: 'AG/NC/T1' }))
    ).json()) as { id: string };
    const r = await goi(hQL, 'POST', '/api/bien-dong/chuyen-ho', {
      ho_ids: [tao.id],
      dia_ban_dich: 'AG/NC/T2',
    });
    expect(r.status).toBe(200);
    const sau = (await (await goi(hQL, 'GET', `/api/ho/${tao.id}`)).json()) as { dia_chi: string };
    expect(sau.dia_chi).toBe('ấp Thôn 2, xã Núi Cấm, tỉnh An Giang');
  });
});
