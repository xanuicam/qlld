import { z } from 'zod';
import { LOAI_BIEN_DONG } from './danh-muc';
import { phanTichDiaBan } from './quyen';

const diaBanThon = z
  .string()
  .refine((s) => phanTichDiaBan(s)?.cap === 'thon', 'dia_ban phải là cấp thôn (T/H/X/TH)');

// Schema gốc KHÔNG có giá trị mặc định: .partial() của zod vẫn áp default nên sửa một trường
// sẽ ghi đè trường khác. Mặc định chỉ thêm ở schema tạo.
const hoGoc = z.object({
  ma_ho: z.string().trim().min(1).max(30),
  dia_ban: diaBanThon,
  so_so: z.number().int().min(1).max(30),
  loai_ho: z.enum(['HK', 'KT3']),
  ho_ten_chu_ho: z.string().trim().min(1).max(120),
  dia_chi: z.string().trim().max(300),
  loai_bien_dong: z.enum(LOAI_BIEN_DONG).nullable(),
  ky_nam: z.number().int().min(2000).max(2100),
});

export const hoTaoSchema = hoGoc.extend({
  dia_chi: hoGoc.shape.dia_chi.default(''),
  loai_bien_dong: hoGoc.shape.loai_bien_dong.default(null),
});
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
