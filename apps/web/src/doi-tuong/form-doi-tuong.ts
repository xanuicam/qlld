import { loiRangBuoc, TRANG_THAI_LD, type DoiTuongDuLieu, type TrangThaiLd } from '@qlld/shared';

// Trạng thái biểu mẫu thành viên: mọi ô là chuỗi, '' = chưa nhập. Lõi thuần để test được.
export interface TruongDoiTuong {
  ho_ten: string;
  gioi_tinh: string;
  ngay_sinh: string;
  hoc_van: string;
  cmkt: string;
  trang_thai: TrangThaiLd | '';
  nganh: string;
  nhom_nghe: string;
  loai_that_nghiep: string;
  ly_do_khong_hdkt: string;
  lam_viec_nuoc_ngoai: boolean;
  nuoc_lam_viec: string;
}

export type DoiTuongGui = DoiTuongDuLieu & { ho_ten: string; ngay_sinh: string | null };

export type DoiTuongDoc = DoiTuongGui & { id: string; sua_luc: string };

export const doiTuongTrong = (): TruongDoiTuong => ({
  ho_ten: '',
  gioi_tinh: '',
  ngay_sinh: '',
  hoc_van: '',
  cmkt: '',
  trang_thai: '',
  nganh: '',
  nhom_nghe: '',
  loai_that_nghiep: '',
  ly_do_khong_hdkt: '',
  lam_viec_nuoc_ngoai: false,
  nuoc_lam_viec: '',
});

export function tuMayChu(d: DoiTuongDoc): TruongDoiTuong {
  return {
    ho_ten: d.ho_ten,
    gioi_tinh: d.gioi_tinh ?? '',
    ngay_sinh: d.ngay_sinh?.slice(0, 10) ?? '', // API trả dạng ISO đầy đủ, ô ngày chỉ nhận YYYY-MM-DD
    hoc_van: d.hoc_van ?? '',
    cmkt: d.cmkt ?? '',
    trang_thai: TRANG_THAI_LD.find((t) => d[t]) ?? '',
    nganh: d.nganh ?? '',
    nhom_nghe: d.nhom_nghe ?? '',
    loai_that_nghiep: d.loai_that_nghiep ?? '',
    ly_do_khong_hdkt: d.ly_do_khong_hdkt ?? '',
    lam_viec_nuoc_ngoai: d.lam_viec_nuoc_ngoai ?? false,
    nuoc_lam_viec: d.nuoc_lam_viec ?? '',
  };
}

// Chỉ gửi trường đúng với trạng thái đang chọn; ô đã ẩn không được âm thầm giữ giá trị cũ.
export function sangMayChu(f: TruongDoiTuong): DoiTuongGui {
  const coViec = f.trang_thai === 'co_viec_lam';
  const nuocNgoai = coViec && f.lam_viec_nuoc_ngoai;
  return {
    ho_ten: f.ho_ten.trim(),
    gioi_tinh: f.gioi_tinh === 'nam' || f.gioi_tinh === 'nu' ? f.gioi_tinh : null,
    ngay_sinh: f.ngay_sinh || null,
    hoc_van: f.hoc_van || null,
    cmkt: f.cmkt || null,
    co_viec_lam: coViec,
    that_nghiep: f.trang_thai === 'that_nghiep',
    khong_hdkt: f.trang_thai === 'khong_hdkt',
    nganh: (coViec && f.nganh) || null,
    nhom_nghe: (coViec && f.nhom_nghe) || null,
    loai_that_nghiep: (f.trang_thai === 'that_nghiep' && f.loai_that_nghiep) || null,
    ly_do_khong_hdkt: (f.trang_thai === 'khong_hdkt' && f.ly_do_khong_hdkt) || null,
    lam_viec_nuoc_ngoai: nuocNgoai,
    nuoc_lam_viec: (nuocNgoai && f.nuoc_lam_viec.trim()) || null,
  };
}

export const hopLeDeGui = (f: TruongDoiTuong): boolean =>
  f.ho_ten.trim() !== '' && loiRangBuoc(sangMayChu(f)) === null;
