import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { Db } from '@qlld/db';
import {
  canQuyen,
  phanTichDiaBan,
  tuoiNghiHuuToiDaThang,
  type HanhDong,
  type NguoiDung,
} from '@qlld/shared';
import {
  TEN_AP_CU,
  TEN_DIA_BAN,
  THU_TU_HO,
  TRONG_PHAM_VI,
  TRONG_TUOI_LD,
  TUOI_THANG,
} from './bao-cao-sql';
import { ghiNhatKy } from './nhat-ky';
import { KIEU_XLSX, taoXlsx, type BangTinh, type O } from './xlsx';

type Env = { Variables: { nguoi: NguoiDung } };

const TOI_DA_DONG_XUAT = 50_000;

const kyAnh = z.coerce.number().int().min(2000).max(2100).optional();
const dinhDang = z.enum(['json', 'xlsx']).default('json');

const locChung = z.object({
  dia_ban: z.string().optional(),
  ky_nam: kyAnh,
  dinh_dang: dinhDang,
});

const LOAI_DANH_SACH = {
  co_viec_lam: { dk: 'd.co_viec_lam', ten: 'Danh sách lao động có việc làm' },
  that_nghiep: { dk: 'd.that_nghiep', ten: 'Danh sách lao động thất nghiệp' },
  khong_hdkt: { dk: 'd.khong_hdkt', ten: 'Danh sách người không hoạt động kinh tế' },
  nuoc_ngoai: { dk: 'd.lam_viec_nuoc_ngoai', ten: 'Danh sách lao động làm việc ở nước ngoài' },
} as const;
type LoaiDanhSach = keyof typeof LOAI_DANH_SACH;

// Chiều nhóm của biểu tuỳ biến: biểu thức SQL cố định (không nhận từ client).
const CHIEU: Record<string, { sql: string; nhan: string }> = {
  dia_ban: { sql: 'h.dia_ban', nhan: 'Địa bàn' }, // nhóm theo mã, đổi sang tên sau truy vấn
  so_so: { sql: "coalesce(lpad(h.so_so::text, 2, '0'), 'chưa có')", nhan: 'Số sổ' },
  ap_cu: {
    sql: "coalesce((select a.ten from qlld.ap_cu a where a.ma = h.ap_cu), 'Hộ lập sau sáp nhập')",
    nhan: 'Ấp cũ',
  },
  to_cu: { sql: "coalesce('Tổ ' || h.to_cu, 'Chưa có tổ')", nhan: 'Tổ (cũ)' },
  loai_ho: { sql: 'h.loai_ho', nhan: 'Loại hộ' },
  gioi_tinh: { sql: "coalesce(d.gioi_tinh, 'chưa rõ')", nhan: 'Giới tính' },
  hoc_van: { sql: "coalesce(d.hoc_van, 'chưa có')", nhan: 'Học vấn' },
  cmkt: { sql: "coalesce(d.cmkt, 'chưa có')", nhan: 'CMKT' },
  nganh: { sql: "coalesce(d.nganh, 'chưa có')", nhan: 'Ngành' },
  trang_thai: {
    sql: "case when d.co_viec_lam then 'có việc làm' when d.that_nghiep then 'thất nghiệp' when d.khong_hdkt then 'không HĐKT' else 'chưa rõ' end",
    nhan: 'Trạng thái',
  },
  nhom_tuoi: {
    sql: `case when d.ngay_sinh is null then 'chưa rõ'
      when ${TUOI_THANG} < 15*12 then 'dưới 15' when ${TUOI_THANG} < 25*12 then '15-24'
      when ${TUOI_THANG} < 35*12 then '25-34' when ${TUOI_THANG} < 45*12 then '35-44'
      when ${TUOI_THANG} < 55*12 then '45-54' else 'từ 55' end`,
    nhan: 'Nhóm tuổi',
  },
};

const tuyBienSchema = z.object({
  dia_ban: z.string().optional(),
  ky_nam: z.number().int().min(2000).max(2100).optional(),
  nhom_theo: z
    .array(z.string().refine((k) => Object.hasOwn(CHIEU, k), 'chiều không hợp lệ'))
    .min(1)
    .max(3),
  dinh_dang: dinhDang,
});

const ngay = z.iso.date(); // loại cả ngày không có thật (2026-02-31)

async function docJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

const MUI_GIO = 'Asia/Ho_Chi_Minh';

export function tuyenBaoCao(db: Db) {
  const r = new Hono<Env>();

  // Kỳ hiệu lực: tham số hoặc kỳ mới nhất; không có kỳ nào => null.
  async function kyHieuLuc(ky: number | undefined): Promise<number | null> {
    if (ky !== undefined) {
      const k = await db.query('select 1 from qlld.ky_nhap_lieu where nam = $1', [ky]);
      return k.length ? ky : null;
    }
    const k = await db.query<{ nam: number | null }>(
      'select max(nam)::int as nam from qlld.ky_nhap_lieu',
    );
    return k[0]?.nam ?? null;
  }

  // Kiểm quyền theo định dạng: JSON cần "xem", Excel cần "xuat". Trả null nếu không đủ quyền.
  const quyen = (c: Context<Env>, phamVi: string, dd: 'json' | 'xlsx', hd: HanhDong = 'xem') =>
    phanTichDiaBan(phamVi) !== null &&
    canQuyen(c.get('nguoi'), dd === 'xlsx' ? 'xuat' : hd, phamVi);

  // Xuất Excel luôn kèm nhật ký (dữ liệu cá nhân rời hệ thống).
  async function traXlsx(
    c: Context<Env>,
    ten: string,
    phamVi: string,
    bang: BangTinh[],
    tham: unknown,
  ) {
    const nguoi = c.get('nguoi');
    const tep = await taoXlsx(bang);
    await db.giaoDich((tx) =>
      ghiNhatKy(tx, nguoi, 'bao_cao', 'xuat_xlsx', ten, phamVi, null, {
        tham_so: tham,
        so_dong: bang.reduce((n, b) => n + b.hang.length, 0),
      }),
    );
    return new Response(tep, {
      headers: {
        'content-type': KIEU_XLSX,
        'content-disposition': `attachment; filename="${ten}.xlsx"`,
        'cache-control': 'no-store',
      },
    });
  }

  r.get('/danh-sach', async (c) => {
    const nguoi = c.get('nguoi');
    const p = locChung
      .extend({
        loai: z.enum(Object.keys(LOAI_DANH_SACH) as [LoaiDanhSach, ...LoaiDanhSach[]]),
        trang: z.coerce.number().int().min(1).max(100000).default(1),
        kich_thuoc: z.coerce.number().int().min(1).max(200).default(35),
      })
      .safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!quyen(c, phamVi, p.data.dinh_dang)) return c.json({ loi: 'khong_du_quyen' }, 403);
    const ky = await kyHieuLuc(p.data.ky_nam);
    if (ky === null) return c.json({ loi: 'khong_co_ky' }, 404);
    const loai = LOAI_DANH_SACH[p.data.loai];
    const tu = `from qlld.doi_tuong d join qlld.ho h on h.id = d.ho_id
      where d.da_xoa_luc is null and h.da_xoa_luc is null and h.ky_nam = $2
        and ${TRONG_PHAM_VI('h.dia_ban', '$1')} and ${loai.dk}`;
    const cot = `h.dia_ban, ${TEN_DIA_BAN('h.dia_ban')} as ten_dia_ban, ${TEN_AP_CU('h.ap_cu')} as ten_ap_cu, h.to_cu,
      h.so_so, h.ma_ho, h.ho_ten_chu_ho, d.ho_ten, d.gioi_tinh,
      to_char(d.ngay_sinh, 'YYYY-MM-DD') as ngay_sinh, d.hoc_van, d.cmkt, d.nganh, d.nhom_nghe,
      d.loai_that_nghiep, d.ly_do_khong_hdkt, d.nuoc_lam_viec`;
    const sapXep = `order by h.dia_ban, ${THU_TU_HO('h')}, d.ho_ten, d.id`;

    if (p.data.dinh_dang === 'xlsx') {
      const dong = await db.query<Record<string, O>>(
        `select ${cot} ${tu} ${sapXep} limit ${TOI_DA_DONG_XUAT + 1}`,
        [phamVi, ky],
      );
      if (dong.length > TOI_DA_DONG_XUAT) return c.json({ loi: 'qua_nhieu_dong' }, 422);
      return traXlsx(
        c,
        `danh-sach-${p.data.loai}-${ky}`,
        phamVi,
        [
          {
            ten: 'Danh sách',
            tieuDe: `${loai.ten} - kỳ ${ky}`,
            cot: [
              'STT',
              'Địa bàn',
              'Ấp cũ',
              'Tổ (cũ)',
              'Số sổ',
              'Mã hộ',
              'Chủ hộ',
              'Họ tên',
              'Giới tính',
              'Ngày sinh',
              'Học vấn',
              'CMKT',
              'Ngành',
              'Nhóm công việc',
            ],
            hang: dong.map((x, i) => [
              i + 1,
              x['ten_dia_ban'],
              x['ten_ap_cu'],
              x['to_cu'],
              x['so_so'],
              x['ma_ho'],
              x['ho_ten_chu_ho'],
              x['ho_ten'],
              x['gioi_tinh'],
              x['ngay_sinh'],
              x['hoc_van'],
              x['cmkt'],
              x['nganh'],
              x['nhom_nghe'],
            ]),
          },
        ],
        { loai: p.data.loai, ky },
      );
    }
    const tong =
      (await db.query<{ n: number }>(`select count(*)::int as n ${tu}`, [phamVi, ky]))[0]?.n ?? 0;
    const muc = await db.query(`select ${cot} ${tu} ${sapXep} limit $3 offset $4`, [
      phamVi,
      ky,
      p.data.kich_thuoc,
      (p.data.trang - 1) * p.data.kich_thuoc,
    ]);
    return c.json({
      tieu_de: loai.ten,
      ky_nam: ky,
      muc,
      tong,
      trang: p.data.trang,
      kich_thuoc: p.data.kich_thuoc,
    });
  });

  // Dòng tổng hợp theo thôn (dùng cho biểu có sẵn, xuất Excel và chỉ tiêu NTM).
  async function tongHopTheoThon(phamVi: string, ky: number) {
    return db.query<Record<string, number | string>>(
      `select h.dia_ban, ${TEN_DIA_BAN('h.dia_ban')} as ten_dia_ban,
        count(distinct h.id)::int as so_ho,
        count(d.id)::int as so_nguoi,
        count(d.id) filter (where d.gioi_tinh = 'nam')::int as nam,
        count(d.id) filter (where d.gioi_tinh = 'nu')::int as nu,
        count(d.id) filter (where ${TRONG_TUOI_LD})::int as trong_tuoi_ld,
        count(d.id) filter (where d.co_viec_lam)::int as co_viec_lam,
        count(d.id) filter (where d.co_viec_lam and ${TRONG_TUOI_LD})::int as co_viec_lam_trong_tuoi,
        count(d.id) filter (where d.that_nghiep)::int as that_nghiep,
        count(d.id) filter (where d.khong_hdkt)::int as khong_hdkt,
        count(d.id) filter (where d.co_viec_lam and d.nganh = 'NN')::int as nn,
        count(d.id) filter (where d.co_viec_lam and d.nganh = 'CNXD')::int as cnxd,
        count(d.id) filter (where d.co_viec_lam and d.nganh = 'TMDV')::int as tmdv,
        count(d.id) filter (where d.lam_viec_nuoc_ngoai)::int as nuoc_ngoai,
        count(d.id) filter (where d.co_viec_lam and d.cmkt is not null and d.cmkt <> '5101')::int as co_viec_lam_qua_dao_tao
       from qlld.ho h
       left join qlld.doi_tuong d on d.ho_id = h.id and d.da_xoa_luc is null
       where h.da_xoa_luc is null and h.ky_nam = $2 and ${TRONG_PHAM_VI('h.dia_ban', '$1')}
       group by h.dia_ban order by h.dia_ban`,
      [phamVi, ky, tuoiNghiHuuToiDaThang('nam', ky), tuoiNghiHuuToiDaThang('nu', ky)],
    );
  }

  const COT_TONG_HOP: [string, string][] = [
    ['so_ho', 'Số hộ'],
    ['so_nguoi', 'Số khẩu'],
    ['nam', 'Nam'],
    ['nu', 'Nữ'],
    ['trong_tuoi_ld', 'Trong độ tuổi lao động'],
    ['co_viec_lam', 'Có việc làm'],
    ['that_nghiep', 'Thất nghiệp'],
    ['khong_hdkt', 'Không HĐKT'],
    ['nn', 'Nông, lâm, thuỷ sản'],
    ['cnxd', 'Công nghiệp, xây dựng'],
    ['tmdv', 'Thương mại, dịch vụ'],
    ['nuoc_ngoai', 'Làm việc ở nước ngoài'],
    ['co_viec_lam_qua_dao_tao', 'Có việc làm đã qua đào tạo'],
  ];

  const cong = (dong: Record<string, number | string>[], k: string) =>
    dong.reduce((n, d) => n + Number(d[k] ?? 0), 0);

  r.get('/tong-hop', async (c) => {
    const nguoi = c.get('nguoi');
    const p = locChung.safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!quyen(c, phamVi, p.data.dinh_dang)) return c.json({ loi: 'khong_du_quyen' }, 403);
    const ky = await kyHieuLuc(p.data.ky_nam);
    if (ky === null) return c.json({ loi: 'khong_co_ky' }, 404);
    const dong = await tongHopTheoThon(phamVi, ky);
    const tong = Object.fromEntries(COT_TONG_HOP.map(([k]) => [k, cong(dong, k)]));
    if (p.data.dinh_dang === 'xlsx') {
      return traXlsx(
        c,
        `tong-hop-${ky}`,
        phamVi,
        [
          {
            ten: 'Tổng hợp',
            tieuDe: `Biểu tổng hợp cung lao động - kỳ ${ky}`,
            cot: ['Địa bàn', ...COT_TONG_HOP.map(([, t]) => t)],
            hang: [
              ...dong.map((d) => [
                d['ten_dia_ban'] as string,
                ...COT_TONG_HOP.map(([k]) => d[k] as number),
              ]),
              ['Tổng cộng', ...COT_TONG_HOP.map(([k]) => tong[k] as number)],
            ],
          },
        ],
        { ky },
      );
    }
    return c.json({
      ky_nam: ky,
      cot: COT_TONG_HOP.map(([k, t]) => ({ ma: k, ten: t })),
      muc: dong,
      tong,
    });
  });

  // Đối chiếu theo ấp cũ, tổ cũ (ADR-0008): số hộ, số khẩu theo sổ, số thành viên đã nhập; hộ chưa xác định ấp mới
  // (ấp cũ bị tách) đứng ở dòng ấp mới "Chưa xác định". Không có dữ liệu cá nhân, chỉ số đếm.
  r.get('/ho-theo-ap-cu', async (c) => {
    const nguoi = c.get('nguoi');
    const p = locChung.safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!quyen(c, phamVi, p.data.dinh_dang)) return c.json({ loi: 'khong_du_quyen' }, 403);
    const ky = await kyHieuLuc(p.data.ky_nam);
    if (ky === null) return c.json({ loi: 'khong_co_ky' }, 404);
    const muc = await db.query<Record<string, O>>(
      `select case when x.cap = 'thon' then x.ten else 'Chưa xác định' end as ap_moi,
              coalesce(a.ten, 'Hộ lập sau sáp nhập') as ap_cu, h.to_cu,
              count(*)::int as so_ho, coalesce(sum(h.so_khau_so), 0)::int as khau_theo_so,
              coalesce(sum((select count(*) from qlld.doi_tuong d where d.ho_id = h.id and d.da_xoa_luc is null)), 0)::int
                as thanh_vien
       from qlld.ho h
       left join qlld.dia_ban x on x.duong_dan = h.dia_ban
       left join qlld.ap_cu a on a.ma = h.ap_cu
       where h.da_xoa_luc is null and h.ky_nam = $2 and ${TRONG_PHAM_VI('h.dia_ban', '$1')}
       group by x.cap, x.ten, h.dia_ban, a.ten, a.thu_tu, h.to_cu
       order by (x.cap <> 'thon'), h.dia_ban, a.thu_tu nulls last, h.to_cu nulls last`,
      [phamVi, ky],
    );
    const tong = {
      so_ho: muc.reduce((n, d) => n + (d['so_ho'] as number), 0),
      khau_theo_so: muc.reduce((n, d) => n + (d['khau_theo_so'] as number), 0),
      thanh_vien: muc.reduce((n, d) => n + (d['thanh_vien'] as number), 0),
    };
    if (p.data.dinh_dang === 'xlsx') {
      return traXlsx(
        c,
        `ho-theo-ap-cu-${ky}`,
        phamVi,
        [
          {
            ten: 'Theo ấp cũ',
            tieuDe: `Tổng hợp hộ theo ấp cũ, tổ - kỳ ${ky}`,
            cot: ['Ấp mới', 'Ấp cũ', 'Tổ (cũ)', 'Số hộ', 'Số khẩu theo sổ', 'Thành viên đã nhập'],
            hang: [
              ...muc.map((d) => [
                d['ap_moi'],
                d['ap_cu'],
                d['to_cu'] ?? 'Chưa có',
                d['so_ho'],
                d['khau_theo_so'],
                d['thanh_vien'],
              ]),
              ['Tổng cộng', '', '', tong.so_ho, tong.khau_theo_so, tong.thanh_vien],
            ],
          },
        ],
        { ky },
      );
    }
    return c.json({ ky_nam: ky, muc, tong });
  });

  r.get('/chi-tieu-ntm', async (c) => {
    const nguoi = c.get('nguoi');
    const p = locChung.safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!quyen(c, phamVi, 'json')) return c.json({ loi: 'khong_du_quyen' }, 403);
    const ky = await kyHieuLuc(p.data.ky_nam);
    if (ky === null) return c.json({ loi: 'khong_co_ky' }, 404);
    const dong = await tongHopTheoThon(phamVi, ky);
    const tuoi = cong(dong, 'trong_tuoi_ld');
    const vl = cong(dong, 'co_viec_lam');
    const phanTram = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
    return c.json({
      ky_nam: ky,
      trong_tuoi_lao_dong: tuoi,
      ty_le_lao_dong_co_viec_lam: phanTram(cong(dong, 'co_viec_lam_trong_tuoi'), tuoi),
      ty_le_co_viec_lam_qua_dao_tao: phanTram(cong(dong, 'co_viec_lam_qua_dao_tao'), vl),
      ghi_chu:
        'Chỉ trả giá trị tính từ dữ liệu; ngưỡng đạt của bộ tiêu chí nông thôn mới hiện hành chưa được cấu hình trong hệ thống.',
    });
  });

  r.post('/tuy-bien', async (c) => {
    const nguoi = c.get('nguoi');
    const p = tuyBienSchema.safeParse(await docJson(c));
    if (!p.success) return c.json({ loi: 'du_lieu_sai', chi_tiet: z.flattenError(p.error) }, 400);
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!quyen(c, phamVi, p.data.dinh_dang)) return c.json({ loi: 'khong_du_quyen' }, 403);
    const ky = await kyHieuLuc(p.data.ky_nam);
    if (ky === null) return c.json({ loi: 'khong_co_ky' }, 404);
    const nhom = [...new Set(p.data.nhom_theo)];
    const bieuThuc = nhom.map((k, i) => `${CHIEU[k]!.sql} as c${i}`).join(', ');
    const theo = nhom.map((_, i) => `c${i}`).join(', ');
    const dong = await db.query<Record<string, string | number>>(
      `select ${bieuThuc}, count(d.id)::int as so_nguoi, count(distinct h.id) filter (where d.id is not null)::int as so_ho
       from qlld.ho h left join qlld.doi_tuong d on d.ho_id = h.id and d.da_xoa_luc is null
       where h.da_xoa_luc is null and h.ky_nam = $2 and ${TRONG_PHAM_VI('h.dia_ban', '$1')}
       group by ${theo} order by ${theo} limit 5001`,
      [phamVi, ky], // chỉ $1, $2: Postgres từ chối tham số không được dùng trong câu lệnh
    );
    if (dong.length > 5000) return c.json({ loi: 'qua_nhieu_nhom' }, 422);
    const cot = [...nhom.map((k) => CHIEU[k]!.nhan), 'Số người', 'Số hộ'];
    const ten = new Map(
      nhom.includes('dia_ban')
        ? (
            await db.query<{ ma: string; ten: string }>(
              `select g.duong_dan as ma, ${TEN_DIA_BAN('g.duong_dan')} as ten from qlld.dia_ban g`,
            )
          ).map((x) => [x.ma, x.ten])
        : [],
    );
    const hang = dong.map((d) => [
      ...nhom.map((k, i) => {
        const v = String(d[`c${i}`]);
        return k === 'dia_ban' ? (ten.get(v) ?? v) : v;
      }),
      d['so_nguoi'] as number,
      d['so_ho'] as number,
    ]);
    if (p.data.dinh_dang === 'xlsx') {
      return traXlsx(
        c,
        `tuy-bien-${ky}`,
        phamVi,
        [{ ten: 'Tuỳ biến', tieuDe: `Biểu tuỳ biến - kỳ ${ky}`, cot, hang }],
        {
          nhom,
          ky,
        },
      );
    }
    return c.json({ ky_nam: ky, cot, hang });
  });

  r.get('/bien-dong', async (c) => {
    const nguoi = c.get('nguoi');
    const p = z
      .object({ dia_ban: z.string().optional(), tu: ngay.optional(), den: ngay.optional() })
      .safeParse(c.req.query());
    if (!p.success) return c.json({ loi: 'tham_so_sai' }, 400);
    const phamVi = p.data.dia_ban ?? nguoi.diaBan;
    if (!quyen(c, phamVi, 'json', 'xem_nhat_ky')) return c.json({ loi: 'khong_du_quyen' }, 403);
    // Ngày, tháng theo giờ Việt Nam: theo UTC thì việc làm trước 7 giờ sáng rơi sang hôm trước, có khi tháng trước.
    const hnay = new Date().toLocaleDateString('en-CA', { timeZone: MUI_GIO });
    const tu = p.data.tu ?? `${hnay.slice(0, 4)}-01-01`;
    const den = p.data.den ?? hnay;
    if (tu > den) return c.json({ loi: 'tham_so_sai' }, 400);
    // Khoảng đóng [tu, den]: cận trên là đầu ngày kế tiếp.
    const muc = await db.query(
      `select to_char(luc at time zone '${MUI_GIO}', 'YYYY-MM') as thang, bang, hanh_dong, count(*)::int as so_luong
       from qlld.nhat_ky
       where dia_ban is not null and ${TRONG_PHAM_VI('dia_ban', '$1')}
         and luc >= ($2::date)::timestamp at time zone '${MUI_GIO}'
         and luc < ($3::date + 1)::timestamp at time zone '${MUI_GIO}'
       group by 1, 2, 3 order by 1, 2, 3`,
      [phamVi, tu, den],
    );
    const loaiBienDong = await db.query(
      `select coalesce(loai_bien_dong, 'khong') as loai, count(*)::int as so_ho
       from qlld.ho where da_xoa_luc is null and ${TRONG_PHAM_VI('dia_ban', '$1')}
         and ky_nam = (select max(nam) from qlld.ky_nhap_lieu)
       group by 1 order by 1`,
      [phamVi],
    );
    return c.json({ tu, den, muc, ho_theo_loai_bien_dong: loaiBienDong });
  });

  // Sổ cấp thôn: toàn bộ hộ và thành viên của một thôn trong một kỳ.
  r.get('/so-thon', async (c) => {
    const p = z
      .object({ dia_ban: z.string(), ky_nam: kyAnh, dinh_dang: dinhDang })
      .safeParse(c.req.query());
    if (!p.success || phanTichDiaBan(p.data.dia_ban)?.cap !== 'thon')
      return c.json({ loi: 'tham_so_sai' }, 400);
    // Cả sổ của một thôn trong một lần gọi: dạng JSON cũng cần quyền xuất như Excel.
    if (!quyen(c, p.data.dia_ban, p.data.dinh_dang, 'xuat'))
      return c.json({ loi: 'khong_du_quyen' }, 403);
    const ky = await kyHieuLuc(p.data.ky_nam);
    if (ky === null) return c.json({ loi: 'khong_co_ky' }, 404);
    const dong = await db.query<Record<string, O>>(
      `select ${TEN_AP_CU('h.ap_cu')} as ten_ap_cu, h.to_cu, h.so_so, h.ma_ho, h.ho_ten_chu_ho, h.dia_chi,
              h.loai_ho, d.ho_ten, d.gioi_tinh,
              to_char(d.ngay_sinh, 'YYYY-MM-DD') as ngay_sinh, d.hoc_van, d.cmkt, d.nganh,
              case when d.co_viec_lam then 'Có việc làm' when d.that_nghiep then 'Thất nghiệp'
                   when d.khong_hdkt then 'Không HĐKT' else '' end as trang_thai
       from qlld.ho h left join qlld.doi_tuong d on d.ho_id = h.id and d.da_xoa_luc is null
       where h.da_xoa_luc is null and h.ky_nam = $2 and h.dia_ban = $1
       order by ${THU_TU_HO('h')}, d.ho_ten, d.id limit ${TOI_DA_DONG_XUAT + 1}`,
      [p.data.dia_ban, ky],
    );
    if (dong.length > TOI_DA_DONG_XUAT) return c.json({ loi: 'qua_nhieu_dong' }, 422);
    const cot = [
      'Ấp cũ',
      'Tổ (cũ)',
      'Số sổ',
      'Mã hộ',
      'Chủ hộ',
      'Địa chỉ',
      'Loại hộ',
      'Họ tên',
      'Giới tính',
      'Ngày sinh',
      'Học vấn',
      'CMKT',
      'Ngành',
      'Trạng thái',
    ];
    const hang = dong.map((x) => [
      x['ten_ap_cu'],
      x['to_cu'],
      x['so_so'],
      x['ma_ho'],
      x['ho_ten_chu_ho'],
      x['dia_chi'],
      x['loai_ho'],
      x['ho_ten'],
      x['gioi_tinh'],
      x['ngay_sinh'],
      x['hoc_van'],
      x['cmkt'],
      x['nganh'],
      x['trang_thai'],
    ]);
    if (p.data.dinh_dang === 'xlsx') {
      return traXlsx(
        c,
        `so-thon-${ky}`,
        p.data.dia_ban,
        [{ ten: 'Sổ ấp', tieuDe: `Sổ cấp ấp - kỳ ${ky}`, cot, hang }],
        {
          ky,
        },
      );
    }
    // Cả sổ của một thôn rời hệ thống cũng như bản Excel: phải để lại dấu vết.
    await db.giaoDich((tx) =>
      ghiNhatKy(
        tx,
        c.get('nguoi'),
        'bao_cao',
        'xem_so_thon',
        `so-thon-${ky}`,
        p.data.dia_ban,
        null,
        {
          tham_so: { ky },
          so_dong: hang.length,
        },
      ),
    );
    return c.json({ ky_nam: ky, cot, hang });
  });

  return r;
}
