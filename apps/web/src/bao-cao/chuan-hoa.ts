// Chuẩn hoá phản hồi các API báo cáo về một dạng bảng chung để hiển thị và in.
export interface BangBaoCao {
  tieuDe: string;
  cot: string[];
  hang: (string | number | null)[][];
  // Có khi bảng chỉ chứa một phần dữ liệu; phải hiện cả khi in.
  canhBao?: string;
}

type Dong = Record<string, unknown>;
const chuoi = (v: unknown): string | number | null =>
  v === null || v === undefined ? null : typeof v === 'number' ? v : String(v);

export function tongHopSangBang(r: {
  ky_nam: number;
  cot: { ma: string; ten: string }[];
  muc: Dong[];
  tong: Dong;
}): BangBaoCao {
  return {
    tieuDe: `Biểu tổng hợp cung lao động - kỳ ${r.ky_nam}`,
    cot: ['Địa bàn', ...r.cot.map((c) => c.ten)],
    hang: [
      ...r.muc.map((m) => [
        chuoi(m['ten_dia_ban'] ?? m['dia_ban']),
        ...r.cot.map((c) => chuoi(m[c.ma])),
      ]),
      ['Tổng cộng', ...r.cot.map((c) => chuoi(r.tong[c.ma]))],
    ],
  };
}

export function danhSachSangBang(r: {
  tieu_de: string;
  ky_nam: number;
  muc: Dong[];
  tong: number;
}): BangBaoCao {
  return {
    ...(r.tong > r.muc.length && {
      canhBao: `Chỉ hiện ${r.muc.length}/${r.tong} người đầu tiên, chưa phải danh sách đầy đủ.`,
    }),
    tieuDe: `${r.tieu_de} - kỳ ${r.ky_nam}`,
    cot: [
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
    ],
    hang: r.muc.map((m) =>
      [
        'ten_dia_ban',
        'ten_ap_cu',
        'to_cu',
        'so_so',
        'ma_ho',
        'ho_ten_chu_ho',
        'ho_ten',
        'gioi_tinh',
        'ngay_sinh',
        'hoc_van',
        'cmkt',
        'nganh',
      ].map((k) => chuoi(m[k])),
    ),
  };
}

export function tuyBienSangBang(r: {
  ky_nam: number;
  cot: string[];
  hang: (string | number)[][];
}): BangBaoCao {
  return { tieuDe: `Biểu tuỳ biến - kỳ ${r.ky_nam}`, cot: r.cot, hang: r.hang };
}

export function bienDongSangBang(r: {
  tu: string;
  den: string;
  muc: { thang: string; bang: string; hanh_dong: string; so_luong: number }[];
}): BangBaoCao {
  return {
    tieuDe: `Tổng hợp biến động từ ${r.tu} đến ${r.den}`,
    cot: ['Tháng', 'Đối tượng', 'Hành động', 'Số lượng'],
    hang: r.muc.map((m) => [m.thang, m.bang, m.hanh_dong, m.so_luong]),
  };
}

export function chiTieuSangBang(r: {
  ky_nam: number;
  trong_tuoi_lao_dong: number;
  ty_le_lao_dong_co_viec_lam: number | null;
  ty_le_co_viec_lam_qua_dao_tao: number | null;
  ghi_chu: string;
}): BangBaoCao {
  const pt = (v: number | null) => (v === null ? 'chưa đủ dữ liệu' : `${v}%`);
  return {
    tieuDe: `Chỉ tiêu nông thôn mới (lao động) - kỳ ${r.ky_nam}`,
    cot: ['Chỉ tiêu', 'Giá trị'],
    hang: [
      ['Số người trong độ tuổi lao động', r.trong_tuoi_lao_dong],
      ['Tỷ lệ lao động trong độ tuổi có việc làm', pt(r.ty_le_lao_dong_co_viec_lam)],
      ['Tỷ lệ lao động có việc làm đã qua đào tạo', pt(r.ty_le_co_viec_lam_qua_dao_tao)],
      ['Ghi chú', r.ghi_chu],
    ],
  };
}

// Tổng hợp hộ theo ấp cũ, tổ cũ (ADR-0008) để cán bộ đối chiếu với sổ trước sáp nhập.
export function apCuSangBang(r: {
  ky_nam: number;
  muc: Dong[];
  tong: { so_ho: number; khau_theo_so: number; thanh_vien: number };
}): BangBaoCao {
  return {
    tieuDe: `Tổng hợp hộ theo ấp cũ, tổ - kỳ ${r.ky_nam}`,
    cot: ['Ấp mới', 'Ấp cũ', 'Tổ (cũ)', 'Số hộ', 'Số khẩu theo sổ', 'Thành viên đã nhập'],
    hang: [
      ...r.muc.map((m) => [
        chuoi(m['ap_moi']),
        chuoi(m['ap_cu']),
        m['to_cu'] === null || m['to_cu'] === undefined ? 'Chưa có' : chuoi(m['to_cu']),
        chuoi(m['so_ho']),
        chuoi(m['khau_theo_so']),
        chuoi(m['thanh_vien']),
      ]),
      ['Tổng cộng', '', '', r.tong.so_ho, r.tong.khau_theo_so, r.tong.thanh_vien],
    ],
  };
}
