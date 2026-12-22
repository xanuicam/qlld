import { z } from 'zod';
import { hopLe, MA_NHOM_NGHE, type LoaiDanhMuc } from './danh-muc';
import { chuanHoaHoTen } from './ho-ten';

export const TRANG_THAI_LD = ['co_viec_lam', 'that_nghiep', 'khong_hdkt'] as const;
export type TrangThaiLd = (typeof TRANG_THAI_LD)[number];

// Dữ liệu một đối tượng (nhân khẩu) như lưu ở CSDL; null = chưa nhập.
export interface DoiTuongDuLieu {
  gioi_tinh: 'nam' | 'nu' | null;
  hoc_van: string | null;
  cmkt: string | null;
  nganh: string | null;
  nhom_nghe: string | null;
  co_viec_lam: boolean;
  that_nghiep: boolean;
  khong_hdkt: boolean;
  loai_that_nghiep: string | null;
  ly_do_khong_hdkt: string | null;
  // Trường mở rộng (migration 0004); tuỳ chọn để dữ liệu cũ vẫn hợp lệ.
  lam_viec_nuoc_ngoai?: boolean;
  nuoc_lam_viec?: string | null;
}

// ---- 9 luật kiểm tra dữ liệu lỗi (khảo sát mẫu, mục "Kiểm tra dữ liệu lỗi") ----
export const LUAT_LOI = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export type LuatLoi = (typeof LUAT_LOI)[number];

export const TEN_LUAT: Record<LuatLoi, string> = {
  1: 'Thiếu trình độ học vấn',
  2: 'Thiếu chuyên môn kỹ thuật',
  3: 'Có việc làm nhưng thiếu ngành nghề',
  4: 'Vừa có việc làm vừa thất nghiệp',
  5: 'Vừa có việc làm vừa không hoạt động kinh tế',
  6: 'Vừa thất nghiệp vừa không hoạt động kinh tế',
  7: 'Không việc làm, không thất nghiệp, không hoạt động kinh tế',
  8: 'Chưa tốt nghiệp THPT nhưng có trình độ từ trung cấp',
  9: 'Chưa có giới tính',
};

// Trình độ CMKT từ trung cấp trở lên (mã danh mục).
export const CMKT_TU_TRUNG_CAP: readonly string[] = [
  '5106',
  '5107',
  '5108',
  '5109',
  '5110',
  '5111',
];
export const HOC_VAN_THPT = '418';

const CHECK: Record<LuatLoi, (d: DoiTuongDuLieu) => boolean> = {
  1: (d) => d.hoc_van === null,
  2: (d) => d.cmkt === null,
  3: (d) => d.co_viec_lam && d.nganh === null,
  4: (d) => d.co_viec_lam && d.that_nghiep,
  5: (d) => d.co_viec_lam && d.khong_hdkt,
  6: (d) => d.that_nghiep && d.khong_hdkt,
  7: (d) => !d.co_viec_lam && !d.that_nghiep && !d.khong_hdkt,
  8: (d) =>
    d.hoc_van !== null &&
    d.hoc_van !== HOC_VAN_THPT &&
    d.cmkt !== null &&
    CMKT_TU_TRUNG_CAP.includes(d.cmkt),
  9: (d) => d.gioi_tinh === null,
};

/** Các luật mà đối tượng vi phạm. SQL ở apps/api/src/kiem-tra.ts PHẢI khớp (có test đối chiếu). */
export function kiemTraLoi(d: DoiTuongDuLieu): LuatLoi[] {
  return LUAT_LOI.filter((l) => CHECK[l](d));
}

/** Ràng buộc khi GHI: trạng thái lao động loại trừ nhau, trường phụ thuộc đúng trạng thái. Luật 1,2,3,7,8,9 cho phép nhập dở, chỉ bị đánh dấu khi kiểm tra. */
export function loiRangBuoc(d: DoiTuongDuLieu): string | null {
  const dem = [d.co_viec_lam, d.that_nghiep, d.khong_hdkt].filter(Boolean).length;
  if (dem > 1) return 'trang_thai_lao_dong_xung_dot';
  if (!d.that_nghiep && d.loai_that_nghiep !== null) return 'loai_that_nghiep_chi_khi_that_nghiep';
  if (!d.khong_hdkt && d.ly_do_khong_hdkt !== null) return 'ly_do_chi_khi_khong_hdkt';
  if (d.lam_viec_nuoc_ngoai && !d.co_viec_lam) return 'nuoc_ngoai_can_co_viec_lam';
  if (!d.lam_viec_nuoc_ngoai && d.nuoc_lam_viec) return 'nuoc_lam_viec_chi_khi_nuoc_ngoai';
  return null;
}

const danhMuc = (loai: LoaiDanhMuc) =>
  z.string().refine((m) => hopLe(loai, m), `mã ${loai} không có trong danh mục`);
const nhomNghe = z
  .string()
  .refine((m) => (MA_NHOM_NGHE as readonly string[]).includes(m), 'mã nhóm nghề lạ');

// Date.parse nhận cả 1990-02-31 (tự dồn sang tháng sau); đối chiếu ngược để loại.
function laNgayCoThat(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const doiTuongGoc = z.object({
  ho_ten: z.string().trim().min(1).max(120).transform(chuanHoaHoTen),
  gioi_tinh: z.enum(['nam', 'nu']).nullable(),
  ngay_sinh: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(
      (s) => laNgayCoThat(s) && s >= '1900-01-01' && s <= '2100-01-01',
      'ngày sinh không hợp lệ',
    )
    .nullable(),
  hoc_van: danhMuc('hoc_van').nullable(),
  cmkt: danhMuc('cmkt').nullable(),
  nganh: danhMuc('nganh').nullable(),
  nhom_nghe: nhomNghe.nullable(),
  co_viec_lam: z.boolean(),
  that_nghiep: z.boolean(),
  khong_hdkt: z.boolean(),
  loai_that_nghiep: danhMuc('loai_that_nghiep').nullable(),
  ly_do_khong_hdkt: danhMuc('ly_do_khong_hdkt').nullable(),
  lam_viec_nuoc_ngoai: z.boolean(),
  nuoc_lam_viec: z.string().trim().min(1).max(80).nullable(),
});

// Mặc định chỉ ở schema tạo (xem bài học: .partial() của zod áp default).
export const doiTuongTaoSchema = doiTuongGoc
  .extend({
    ho_id: z.uuid(),
    gioi_tinh: doiTuongGoc.shape.gioi_tinh.default(null),
    ngay_sinh: doiTuongGoc.shape.ngay_sinh.default(null),
    hoc_van: doiTuongGoc.shape.hoc_van.default(null),
    cmkt: doiTuongGoc.shape.cmkt.default(null),
    nganh: doiTuongGoc.shape.nganh.default(null),
    nhom_nghe: doiTuongGoc.shape.nhom_nghe.default(null),
    co_viec_lam: z.boolean().default(false),
    that_nghiep: z.boolean().default(false),
    khong_hdkt: z.boolean().default(false),
    loai_that_nghiep: doiTuongGoc.shape.loai_that_nghiep.default(null),
    ly_do_khong_hdkt: doiTuongGoc.shape.ly_do_khong_hdkt.default(null),
    lam_viec_nuoc_ngoai: z.boolean().default(false),
    nuoc_lam_viec: doiTuongGoc.shape.nuoc_lam_viec.default(null),
  })
  .refine((d) => loiRangBuoc(d) === null, { message: 'rang_buoc_lao_dong' });
export type DoiTuongTao = z.infer<typeof doiTuongTaoSchema>;

export const doiTuongSuaSchema = doiTuongGoc
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'không có trường nào để sửa');
export type DoiTuongSua = z.infer<typeof doiTuongSuaSchema>;

export const doiTuongLocSchema = z.object({
  dia_ban: z.string().optional(),
  ky_nam: z.coerce.number().int().min(2000).max(2100).optional(),
  ho_id: z.uuid().optional(),
  so_so: z.coerce.number().int().min(1).max(30).optional(),
  loai_ho: z.enum(['HK', 'KT3']).optional(),
  q: z.string().trim().max(120).optional(),
  trang: z.coerce.number().int().min(1).max(100000).default(1),
  kich_thuoc: z.coerce.number().int().min(1).max(200).default(35),
});

// ---- Sửa hàng loạt theo luật ----
export const TRUONG_SUA_THEO_LUAT: Record<
  LuatLoi,
  readonly (keyof DoiTuongDuLieu | 'trang_thai')[]
> = {
  1: ['hoc_van'],
  2: ['cmkt'],
  3: ['nganh', 'nhom_nghe'],
  4: ['trang_thai', 'loai_that_nghiep', 'ly_do_khong_hdkt'],
  5: ['trang_thai', 'loai_that_nghiep', 'ly_do_khong_hdkt'],
  6: ['trang_thai', 'loai_that_nghiep', 'ly_do_khong_hdkt'],
  7: ['trang_thai', 'loai_that_nghiep', 'ly_do_khong_hdkt'],
  8: ['hoc_van', 'cmkt'],
  9: ['gioi_tinh'],
};

export const suaHangLoatSchema = z.object({
  luat: z.union(
    LUAT_LOI.map((l) => z.literal(l)) as unknown as [
      z.ZodLiteral<number>,
      ...z.ZodLiteral<number>[],
    ],
  ),
  ids: z.array(z.uuid()).min(1).max(200),
  xac_nhan: z.literal(true),
  gia_tri: z.object({
    hoc_van: danhMuc('hoc_van').optional(),
    cmkt: danhMuc('cmkt').optional(),
    nganh: danhMuc('nganh').optional(),
    nhom_nghe: nhomNghe.optional(),
    gioi_tinh: z.enum(['nam', 'nu']).optional(),
    trang_thai: z.enum(TRANG_THAI_LD).optional(),
    loai_that_nghiep: danhMuc('loai_that_nghiep').optional(),
    ly_do_khong_hdkt: danhMuc('ly_do_khong_hdkt').optional(),
  }),
});
export type SuaHangLoat = z.infer<typeof suaHangLoatSchema>;

export type KetQuaApDung =
  | { ok: true; moi: DoiTuongDuLieu }
  | { ok: false; ly_do: 'truong_khong_cho_phep' | 'rang_buoc' | 'van_con_loi' | 'khong_con_loi' };

/** Áp bản vá lên đối tượng đang vi phạm `luat`; chỉ nhận khi kết quả hợp lệ và hết đúng luật đó. Dùng chung cho API và xem trước. */
export function apDungSuaTheoLuat(
  d: DoiTuongDuLieu,
  luat: LuatLoi,
  gia_tri: SuaHangLoat['gia_tri'],
): KetQuaApDung {
  if (!kiemTraLoi(d).includes(luat)) return { ok: false, ly_do: 'khong_con_loi' };
  const cho = TRUONG_SUA_THEO_LUAT[luat] as readonly string[];
  const co = Object.entries(gia_tri).filter(([, v]) => v !== undefined);
  if (co.some(([k]) => !cho.includes(k))) return { ok: false, ly_do: 'truong_khong_cho_phep' };
  const moi: DoiTuongDuLieu = { ...d };
  for (const [k, v] of co) {
    if (k === 'trang_thai') {
      moi.co_viec_lam = v === 'co_viec_lam';
      moi.that_nghiep = v === 'that_nghiep';
      moi.khong_hdkt = v === 'khong_hdkt';
      // Trường phụ thuộc không còn đúng trạng thái thì xoá.
      if (!moi.that_nghiep) moi.loai_that_nghiep = null;
      if (!moi.khong_hdkt) moi.ly_do_khong_hdkt = null;
      if (!moi.co_viec_lam) {
        moi.lam_viec_nuoc_ngoai = false;
        moi.nuoc_lam_viec = null;
      }
    } else {
      (moi as unknown as Record<string, unknown>)[k] = v;
    }
  }
  if (loiRangBuoc(moi) !== null) return { ok: false, ly_do: 'rang_buoc' };
  if (kiemTraLoi(moi).includes(luat)) return { ok: false, ly_do: 'van_con_loi' };
  return { ok: true, moi };
}
