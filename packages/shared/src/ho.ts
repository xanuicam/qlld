import { z } from 'zod';
import { LOAI_BIEN_DONG } from './danh-muc';
import { chuanHoaHoTen } from './ho-ten';
import { phanTichDiaBan } from './quyen';

// Ấp mới; riêng hộ của ấp cũ bị tách mà chưa biết về ấp nào thì tạm ở cấp xã (ADR-0008, máy chủ kiểm tiếp).
const diaBanHo = z
  .string()
  .refine((s) => ['thon', 'xa'].includes(phanTichDiaBan(s)?.cap ?? ''), 'dia_ban phải là cấp ấp');

export const MA_AP_CU = /^[a-z0-9-]{1,40}$/;
const apCu = z.string().regex(MA_AP_CU).nullable();
const toCu = z.number().int().min(1).max(99).nullable();

// Schema gốc KHÔNG có giá trị mặc định: .partial() của zod vẫn áp default nên sửa một trường
// sẽ ghi đè trường khác. Mặc định chỉ thêm ở schema tạo.
const hoGoc = z.object({
  ma_ho: z.string().trim().min(1).max(30),
  dia_ban: diaBanHo,
  ap_cu: apCu,
  to_cu: toCu,
  so_khau_so: z.number().int().min(0).max(99).nullable(),
  so_so: z.number().int().min(1).max(30).nullable(),
  loai_ho: z.enum(['HK', 'KT3']),
  ho_ten_chu_ho: z.string().trim().min(1).max(120).transform(chuanHoaHoTen),
  dia_chi: z.string().trim().max(300),
  loai_bien_dong: z.enum(LOAI_BIEN_DONG).nullable(),
  ky_nam: z.number().int().min(2000).max(2100),
});

export const hoTaoSchema = hoGoc
  .extend({
    dia_chi: hoGoc.shape.dia_chi.default(''),
    loai_bien_dong: hoGoc.shape.loai_bien_dong.default(null),
    ap_cu: apCu.default(null),
    to_cu: toCu.default(null),
    so_khau_so: hoGoc.shape.so_khau_so.default(null),
    so_so: hoGoc.shape.so_so.default(null),
  })
  .refine(
    (o) => phanTichDiaBan(o.dia_ban)?.cap === 'thon' || o.ap_cu !== null,
    'chỉ hộ của ấp cũ bị tách mới được tạm ở cấp xã',
  );
export type HoTao = z.infer<typeof hoTaoSchema>;

// Sửa: không đổi địa bàn/kỳ (chuyển hộ là thao tác riêng ở Phase 4, có giao dịch + nhật ký).
export const hoSuaSchema = hoGoc
  .omit({ dia_ban: true, ky_nam: true })
  .partial()
  .refine((o) => Object.keys(o).length > 0, 'không có trường nào để sửa');
export type HoSua = z.infer<typeof hoSuaSchema>;

export const KICH_THUOC_TRANG_MAC_DINH = 35;
export const KICH_THUOC_TRANG_TOI_DA = 200;

export const hoLocSchema = z.object({
  dia_ban: z.string().optional(),
  ky_nam: z.coerce.number().int().min(2000).max(2100).optional(),
  so_so: z.coerce.number().int().min(1).max(30).optional(),
  loai_ho: z.enum(['HK', 'KT3']).optional(),
  ap_cu: z.string().regex(MA_AP_CU).optional(),
  to_cu: z.coerce.number().int().min(1).max(99).optional(),
  chua_co_to: z
    .enum(['0', '1'])
    .optional()
    .transform((v) => v === '1'),
  // Họ tên chủ hộ có chữ số/ký hiệu hoặc không có chữ cái (dữ liệu cũ nhập sai, vd. "-"): cần đối chiếu sổ.
  ten_can_xem: z
    .enum(['0', '1'])
    .optional()
    .transform((v) => v === '1'),
  // Hộ đang tạm ở cấp xã (ấp cũ bị tách, chưa xác định ấp mới).
  chua_xac_dinh: z
    .enum(['0', '1'])
    .optional()
    .transform((v) => v === '1'),
  q: z.string().trim().max(120).optional(),
  trung_ma: z
    .enum(['0', '1'])
    .optional()
    .transform((v) => v === '1'),
  da_xoa: z
    .enum(['0', '1'])
    .optional()
    .transform((v) => v === '1'),
  trang: z.coerce.number().int().min(1).max(100000).default(1),
  kich_thuoc: z.coerce
    .number()
    .int()
    .min(1)
    .max(KICH_THUOC_TRANG_TOI_DA)
    .default(KICH_THUOC_TRANG_MAC_DINH),
});
export type HoLoc = z.infer<typeof hoLocSchema>;

// Phím tắt trên form hộ theo hệ thống mẫu.
export const PHIM_TAT_FORM_HO = {
  F7: 'quay_lai',
  F8: 'luu',
  F9: 'them_thanh_vien',
  F10: 'them_ho_moi',
} as const;
export type HanhDongPhimTat = (typeof PHIM_TAT_FORM_HO)[keyof typeof PHIM_TAT_FORM_HO];

export const phimTatSangHanhDong = (phim: string): HanhDongPhimTat | null =>
  Object.hasOwn(PHIM_TAT_FORM_HO, phim)
    ? (PHIM_TAT_FORM_HO as Record<string, HanhDongPhimTat>)[phim]!
    : null;
