// Chuyển tệp "Quản lý Hộ gia đình" (xuất từ hệ thống cũ, mỗi tệp một ấp cũ) thành dòng hộ của qlld (ADR-0008).
// Hàm thuần, không đọc/ghi tệp hay CSDL; không in dữ liệu cá nhân (báo cáo chỉ có số đếm, số dòng, mã hộ).

// PHẢI khớp migration 0009 (test đối chiếu).
export const AP_CU = [
  { ma: 'an-hoa', ten: 'An Hòa', ap_moi: ['an-giang/nui-cam/an-hoa'] },
  { ma: 'an-thanh', ten: 'An Thạnh', ap_moi: ['an-giang/nui-cam/an-thanh'] },
  { ma: 'ta-lot', ten: 'Tà Lọt', ap_moi: ['an-giang/nui-cam/an-thanh'] },
  { ma: 'an-loi', ten: 'An Lợi', ap_moi: ['an-giang/nui-cam/an-loi'] },
  { ma: 'an-dong', ten: 'An Đông', ap_moi: ['an-giang/nui-cam/an-loi'] },
  { ma: 'thien-tue', ten: 'Thiên Tuế', ap_moi: ['an-giang/nui-cam/thien-tue'] },
  { ma: 'vo-dau', ten: 'Vồ Đầu', ap_moi: ['an-giang/nui-cam/vo-dau'] },
  { ma: 'vo-ba', ten: 'Vồ Bà', ap_moi: ['an-giang/nui-cam/vo-dau', 'an-giang/nui-cam/thien-tue'] },
  {
    ma: 'rau-tan',
    ten: 'Rau Tần',
    ap_moi: ['an-giang/nui-cam/vo-dau', 'an-giang/nui-cam/thien-tue'],
  },
  { ma: 'tan-thanh', ten: 'Tân Thành', ap_moi: ['an-giang/nui-cam/tan-thanh'] },
  { ma: 'tan-dinh', ten: 'Tân Định', ap_moi: ['an-giang/nui-cam/tan-dinh'] },
  {
    ma: 'tan-an',
    ten: 'Tân An',
    ap_moi: ['an-giang/nui-cam/tan-thanh', 'an-giang/nui-cam/tan-dinh'],
  },
];
export const XA = 'an-giang/nui-cam';

const chuan = (s) =>
  String(s ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ');
const thuong = (s) => chuan(s).toLocaleLowerCase('vi');

// "ấp An Hòa.xlsx" -> mục ấp cũ.
export function apCuTheoTenTep(tenTep) {
  const ten = thuong(tenTep.replace(/\.xlsx$/i, '').replace(/^ấp\s+/i, ''));
  return AP_CU.find((a) => thuong(a.ten) === ten) ?? null;
}

export const TIEU_DE = [
  'STT',
  'Số sổ',
  'Mã hộ',
  'Họ tên',
  'Địa chỉ',
  'Số khẩu',
  'Loại hộ',
  'Loại biến động',
];
const HANG_TIEU_DE = 5;

// Số tổ trong chữ của địa chỉ: "tổ 4", "TỔ 07", "tổ số 3". Không có thì null.
export function tachTo(diaChi) {
  const m = /(?:^|[^\p{L}])tổ\s*(?:số\s*)?0*(\d{1,2})(?!\d)/iu.exec(chuan(diaChi));
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 99 ? n : null;
}

// Loại biến động nguồn: chỉ "Biến động khác" là biến động hộ; "Cập nhật", "Thêm mới thành viên" là trạng thái sửa
// của hệ thống cũ nên bỏ.
const BIEN_DONG = { 'biến động khác': 'khac' };

const soNguyen = (v) => {
  const s = chuan(v);
  return /^\d{1,4}$/.test(s) ? Number(s) : null;
};

// hang: mảng hàng từ docSheetDau (đánh số từ 1). Trả { dong, loi, canh_bao } - loi/canh_bao chỉ có số hàng, mã hộ.
export function chuyenTep(hang, apCu) {
  const td = (hang[HANG_TIEU_DE] ?? []).slice(0, TIEU_DE.length).map(chuan);
  if (td.join('|') !== TIEU_DE.join('|')) {
    return { dong: [], loi: [{ hang: HANG_TIEU_DE, ly_do: 'tiêu đề cột khác mẫu' }], canh_bao: [] };
  }
  const dong = [];
  const loi = [];
  const canh_bao = [];
  const daCo = new Set();
  for (let i = HANG_TIEU_DE + 1; i < hang.length; i++) {
    const h = hang[i];
    if (!h || h.every((v) => chuan(v) === '')) continue;
    const maHo = chuan(h[2]);
    const ten = chuan(h[3]);
    const loaiHo = chuan(h[6]).toUpperCase();
    if (!maHo || maHo.length > 30) {
      loi.push({ hang: i, ly_do: 'thiếu hoặc sai mã hộ' });
      continue;
    }
    if (!ten) {
      loi.push({ hang: i, ma_ho: maHo, ly_do: 'thiếu họ tên chủ hộ' });
      continue;
    }
    if (loaiHo !== 'HK' && loaiHo !== 'KT3') {
      loi.push({ hang: i, ma_ho: maHo, ly_do: 'loại hộ không phải HK/KT3' });
      continue;
    }
    // Trùng mã trong cùng ấp cũ: vẫn nhập (không mất hộ), gắn hậu tố để cán bộ đối chiếu sổ rồi sửa.
    let ma = maHo;
    for (let k = 2; daCo.has(ma); k++) ma = `${maHo.slice(0, 29 - String(k).length)}-${k}`;
    if (ma !== maHo)
      canh_bao.push({
        hang: i,
        ma_ho: maHo,
        ly_do: `trùng mã hộ trong cùng ấp cũ, nhập với mã ${ma}`,
      });
    daCo.add(ma);
    let soSo = soNguyen(h[1]);
    if (soSo !== null && (soSo < 1 || soSo > 30)) {
      canh_bao.push({ hang: i, ma_ho: maHo, ly_do: `số sổ ${soSo} ngoài 1-30, để trống` });
      soSo = null;
    }
    let khau = soNguyen(h[5]);
    if (khau !== null && khau > 99) {
      canh_bao.push({ hang: i, ma_ho: maHo, ly_do: 'số khẩu quá 99, để trống' });
      khau = null;
    }
    const diaChi = chuan(h[4]).slice(0, 300);
    dong.push({
      ap_cu: apCu.ma,
      ma_ho: ma,
      so_so: soSo,
      ho_ten_chu_ho: ten.slice(0, 120),
      dia_chi: diaChi,
      so_khau_so: khau,
      loai_ho: loaiHo,
      loai_bien_dong: BIEN_DONG[thuong(h[7])] ?? null,
      to_cu: tachTo(diaChi),
    });
  }
  return { dong, loi, canh_bao };
}

// Ấp mới của một hộ: bảng tổ (nếu có) > ấp mới duy nhất của ấp cũ > tạm ở cấp xã (ấp cũ bị tách).
export function apMoiCuaDong(d, apMoi, bangTo) {
  const theoTo = d.to_cu === null ? undefined : bangTo.get(`${d.ap_cu}|${d.to_cu}`);
  if (theoTo) return theoTo;
  return apMoi.length === 1 ? apMoi[0] : XA;
}
