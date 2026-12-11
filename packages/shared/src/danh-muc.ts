// Danh mục mã giữ nguyên theo hệ thống mẫu để tương thích báo cáo (docs/DAC-TA/KHAO-SAT-MAU.md).
export type LoaiDanhMuc =
  'hoc_van' | 'cmkt' | 'nganh' | 'loai_that_nghiep' | 'ly_do_khong_hdkt' | 'loai_ho';

export interface MucDanhMuc {
  ma: string;
  ten: string;
}

export const DANH_MUC: Record<LoaiDanhMuc, readonly MucDanhMuc[]> = {
  hoc_van: [
    { ma: '415', ten: 'Chưa xong Tiểu học' },
    { ma: '416', ten: 'Tiểu học' },
    { ma: '417', ten: 'Trung học cơ sở' },
    { ma: '418', ten: 'Trung học phổ thông' },
  ],
  cmkt: [
    { ma: '5101', ten: 'Chưa qua đào tạo' },
    { ma: '5102', ten: 'CNKT không bằng' },
    { ma: '5103', ten: 'Chứng chỉ dưới 3 tháng' },
    { ma: '5104', ten: 'Sơ cấp' },
    { ma: '5106', ten: 'Trung cấp nghề' },
    { ma: '5107', ten: 'Trung cấp' },
    { ma: '5108', ten: 'Cao đẳng nghề' },
    { ma: '5109', ten: 'Cao đẳng' },
    { ma: '5110', ten: 'Đại học' },
    { ma: '5111', ten: 'Trên đại học' },
  ],
  nganh: [
    { ma: 'NN', ten: 'Nông, lâm, thuỷ sản' },
    { ma: 'CNXD', ten: 'Công nghiệp, xây dựng' },
    { ma: 'TMDV', ten: 'Thương mại, dịch vụ' },
  ],
  loai_that_nghiep: [
    { ma: '01', ten: 'Đã từng làm việc' },
    { ma: '02', ten: 'Chưa từng làm việc' },
  ],
  ly_do_khong_hdkt: [
    { ma: '1201', ten: 'Nội trợ' },
    { ma: '1202', ten: 'Đi học' },
    { ma: '1203', ten: 'Khuyết tật' },
    { ma: '112', ten: 'Nghỉ hưu' },
    { ma: '1204', ten: 'Khác' },
  ],
  loai_ho: [
    { ma: 'HK', ten: 'Hộ khẩu' },
    { ma: 'KT3', ten: 'Tạm trú KT3' },
  ],
};

// Mã nhóm công việc lấy từ khảo sát mẫu; TÊN chính thức chưa có (chờ chủ dự án cung cấp danh mục, xem STATE).
export const MA_NHOM_NGHE = [
  '6100',
  ...['611', '612', '613', '614', '615', '616', '617', '618', '619'],
  ...['621', '622', '623', '624'],
  ...['631', '632', '633', '634'],
  ...['641', '642'],
  ...['651', '652'],
  '661',
  '671',
] as const;

// Loại biến động của hộ (tập khởi đầu; mở rộng bằng migration khi có danh mục chính thức).
export const LOAI_BIEN_DONG = [
  'chuyen_di',
  'chuyen_den',
  'tach_ho',
  'nhap_ho',
  'qua_doi',
  'khac',
] as const;
export type LoaiBienDong = (typeof LOAI_BIEN_DONG)[number];

export const hopLe = (loai: LoaiDanhMuc, ma: string): boolean =>
  DANH_MUC[loai].some((m) => m.ma === ma);
