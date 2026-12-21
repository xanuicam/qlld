import { ghiViTri, type NguoiDung } from '@qlld/shared';
import { baoKetQuaViTri, dauViTri, layViTri } from './vi-tri';

// Client API. Token CSRF được API giao qua fragment (#csrf=...) sau đăng nhập; chỉ giữ trong bộ nhớ,
// không lưu localStorage/sessionStorage (giảm bề mặt bị XSS đánh cắp).
let csrf = '';
// Người đang hiển thị ở tab này. Gửi kèm mọi yêu cầu ghi: nếu tab khác đã đăng nhập người khác thì máy chủ từ chối
// thay vì ghi dưới tên người đó.
let nguoiTab: string | null = null;

export function docCsrfTuFragment(hash: string): string {
  const m = /(?:^#|&)csrf=([^&]+)/.exec(hash);
  if (!m?.[1]) return '';
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return '';
  }
}

export const layCsrf = (): string => csrf;

// Lấy lại token CSRF của phiên hiện tại (tải lại trang làm mất token trong bộ nhớ).
// Trả mã HTTP để nơi gọi phân biệt hết phiên (401) với máy chủ bận.
export async function lamMoiCsrf(): Promise<number> {
  const res = await fetch('/api/toi', { credentials: 'same-origin' });
  if (!res.ok) return res.status;
  const j = (await res.json().catch(() => null)) as { csrf?: unknown } | null;
  if (typeof j?.csrf !== 'string') return 502;
  csrf = j.csrf;
  return 200;
}

// true khi máy chủ xác nhận phiên đã kết thúc. false/ném lỗi: cookie phiên CÒN HIỆU LỰC, không được báo là đã đăng xuất.
export async function dangXuatMayChu(): Promise<boolean> {
  const st = await lamMoiCsrf(); // luôn lấy token mới: token trong bộ nhớ có thể đã cũ
  if (st === 401) return true;
  if (st !== 200) return false;
  const res = await fetch('/api/dang-xuat', {
    method: 'POST',
    headers: { 'x-csrf-token': csrf },
    credentials: 'same-origin',
  });
  if (res.ok) csrf = '';
  return res.ok || res.status === 401;
}

// Thông tin người dùng lưu máy để mở lại ứng dụng khi ngoại tuyến (không chứa token/khoá; xoá khi đăng xuất).
const KHOA_NGUOI = 'qlld-nguoi';
const TIEN_TO_THAM_CHIEU = 'qlld-tham-chieu:';

function docNguoiDaLuu(): NguoiDung | null {
  try {
    const t = JSON.parse(localStorage.getItem(KHOA_NGUOI) ?? 'null') as Record<
      string,
      unknown
    > | null;
    if (
      t &&
      typeof t['id'] === 'string' &&
      typeof t['diaBan'] === 'string' &&
      typeof t['vaiTro'] === 'string'
    ) {
      return { id: t['id'], diaBan: t['diaBan'], vaiTro: t['vaiTro'] as NguoiDung['vaiTro'] };
    }
  } catch {
    /* dữ liệu hỏng: coi như không có */
  }
  return null;
}

export async function layNguoiHienTai(): Promise<{ nguoi: NguoiDung; ngoaiTuyen: boolean }> {
  try {
    const t = await goiApi<NguoiDung & { csrf?: string }>('GET', '/api/toi');
    if (typeof t.csrf === 'string') csrf = t.csrf;
    const nguoi: NguoiDung = { id: t.id, vaiTro: t.vaiTro, diaBan: t.diaBan };
    nguoiTab = nguoi.id;
    localStorage.setItem(KHOA_NGUOI, JSON.stringify(nguoi));
    return { nguoi, ngoaiTuyen: false };
  } catch (e) {
    if (e instanceof LoiApi) throw e; // máy chủ trả lời (vd. 401) thì không dùng bản lưu
    const da = docNguoiDaLuu();
    if (da) {
      nguoiTab = da.id;
      return { nguoi: da, ngoaiTuyen: true };
    }
    throw e;
  }
}

// Dữ liệu tham chiếu không nhạy cảm (địa bàn, kỳ) lưu lại để biểu mẫu dùng được khi ngoại tuyến.
export async function goiApiCoDuPhong<T>(duongDan: string): Promise<T> {
  try {
    const r = await goiApi<T>('GET', duongDan);
    localStorage.setItem(TIEN_TO_THAM_CHIEU + duongDan, JSON.stringify(r));
    return r;
  } catch (e) {
    if (e instanceof LoiApi) throw e;
    const da = localStorage.getItem(TIEN_TO_THAM_CHIEU + duongDan);
    if (da) return JSON.parse(da) as T;
    throw e;
  }
}

export function xoaDuLieuMay(): void {
  localStorage.removeItem(KHOA_NGUOI);
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith(TIEN_TO_THAM_CHIEU)) localStorage.removeItem(k);
  }
}

export function khoiTaoCsrf(): void {
  const t = docCsrfTuFragment(window.location.hash);
  if (t) {
    csrf = t;
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}

export class LoiApi extends Error {
  constructor(
    readonly trangThai: number,
    readonly ma: string,
  ) {
    super(`${trangThai} ${ma}`);
  }
}

export async function goiApi<T>(
  method: string,
  duongDan: string,
  body?: unknown,
  tuyChon: {
    // Tải nền đặt true: hết phiên thì chỉ báo, không chuyển trang làm mất nội dung đang nhập.
    nen?: boolean;
    // Phiên bản bản ghi người dùng đang thấy: đã bị người khác sửa thì máy chủ trả xung_dot thay vì làm.
    coSo?: string;
  } = {},
): Promise<T> {
  const gui = async () => {
    const headers: Record<string, string> = duongDan === '/api/toi' ? {} : await dauViTri();
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (method !== 'GET') {
      if (tuyChon.coSo) headers['x-co-so-sua-luc'] = tuyChon.coSo;
      headers['x-csrf-token'] = csrf;
      if (nguoiTab !== null) headers['x-nguoi-tao'] = encodeURIComponent(nguoiTab);
    }
    return fetch(duongDan, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };
  let res = await gui();
  // Token chưa có (ứng dụng mở lúc ngoại tuyến) hoặc đã cũ: máy chủ từ chối trước khi xử lý nên gửi lại một lần là an toàn.
  if (res.status === 403 && method !== 'GET') {
    const tuChoi = (await res
      .clone()
      .json()
      .catch(() => ({}))) as { loi?: string };
    if (tuChoi.loi === 'csrf_khong_hop_le' && (await lamMoiCsrf()) === 200) res = await gui();
  }
  if (res.status === 401) {
    if (!tuyChon.nen) window.location.href = '/api/dang-nhap';
    throw new LoiApi(401, 'chua_dang_nhap');
  }
  const j = (await res.json().catch(() => ({}))) as { loi?: string };
  if (duongDan !== '/api/toi') baoKetQuaViTri(res.status, j);
  if (!res.ok) throw new LoiApi(res.status, j.loi ?? 'loi_khong_ro');
  return j as T;
}

// Cầu nối tải tệp của vỏ Android (MainActivity), chỉ mở cho nguồn gốc qlld.xanuicam.vn.
interface CauNoiTaiTep {
  postMessage(noiDung: string): void;
}

// Tải tệp Excel. Không dùng liên kết thường: trình duyệt không gắn được header vị trí vào điều hướng.
export async function taiExcel(duongDan: string, ten: string): Promise<void> {
  const cauNoi = (window as { QlldTaiTep?: CauNoiTaiTep }).QlldTaiTep;
  if (cauNoi) {
    const v = await layViTri();
    if (!v) {
      baoKetQuaViTri(428, { loi: 'can_vi_tri', ly_do: 'thieu' });
      throw new LoiApi(428, 'can_vi_tri');
    }
    cauNoi.postMessage(
      JSON.stringify({
        url: new URL(duongDan, window.location.origin).href,
        ten,
        vi_tri: ghiViTri(v),
      }),
    );
    return;
  }
  const res = await fetch(duongDan, { credentials: 'same-origin', headers: await dauViTri() });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { loi?: string };
    baoKetQuaViTri(res.status, j);
    throw new LoiApi(res.status, j.loi ?? 'loi_khong_ro');
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = ten;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const THONG_BAO: Record<string, string> = {
  trung_ma_ho: 'Mã hộ đã tồn tại trong địa bàn và kỳ này.',
  ap_cu_khong_khop: 'Ấp cũ, tổ cũ không khớp với ấp mới của hộ (xem bảng ấp cũ - ấp mới).',
  ky_khong_mo: 'Kỳ nhập liệu đã khoá, không thể thay đổi.',
  khong_du_quyen: 'Bạn không có quyền thực hiện thao tác này.',
  du_lieu_sai: 'Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.',
  dia_ban_khong_ton_tai: 'Địa bàn không tồn tại.',
  ho_da_xoa: 'Hộ đã bị xoá.',
  da_xoa: 'Bản ghi đã bị xoá.',
  khac_nguoi_dung:
    'Trình duyệt này đã đăng nhập tài khoản khác ở tab khác. Hãy tải lại trang trước khi thao tác.',
  chua_dang_nhap: 'Phiên đăng nhập đã hết. Lưu nội dung đang nhập rồi đăng nhập lại.',
  rang_buoc_lao_dong: 'Thông tin lao động mâu thuẫn nhau, vui lòng kiểm tra lại.',
  yeu_cau_qua_lon: 'Chọn quá nhiều dòng trong một lần, hãy chia nhỏ thao tác.',
  loi_may_chu: 'Máy chủ gặp lỗi, vui lòng thử lại sau.',
  can_vi_tri: 'Chưa xác định được vị trí của máy. Xem hướng dẫn ở đầu trang.',
  ngoai_ranh_gioi:
    'Chỉ dùng được hệ thống khi ở trong xã Núi Cấm hoặc cách ranh xã không quá 5 km.',
  khong_co: 'Không tìm thấy dữ liệu.',
  xung_dot: 'Bản ghi đã được người khác sửa, hãy tải lại rồi sửa tiếp.',
  qua_nhieu_yeu_cau: 'Thao tác quá nhanh, vui lòng thử lại sau ít giây.',
};

export function thongBaoLoi(e: unknown): string {
  if (e instanceof LoiApi) return THONG_BAO[e.ma] ?? `Có lỗi xảy ra (${e.ma}).`;
  return 'Không kết nối được máy chủ, vui lòng kiểm tra mạng.';
}
