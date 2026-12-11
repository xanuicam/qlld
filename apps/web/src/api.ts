// Client API. Token CSRF được API giao qua fragment (#csrf=...) sau đăng nhập; chỉ giữ trong bộ nhớ,
// không lưu localStorage/sessionStorage (giảm bề mặt bị XSS đánh cắp).
let csrf = '';

export function docCsrfTuFragment(hash: string): string {
  const m = /(?:^#|&)csrf=([^&]+)/.exec(hash);
  if (!m?.[1]) return '';
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return '';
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

export async function goiApi<T>(method: string, duongDan: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (method !== 'GET') headers['x-csrf-token'] = csrf;
  const res = await fetch(duongDan, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401) {
    window.location.href = '/api/dang-nhap';
    throw new LoiApi(401, 'chua_dang_nhap');
  }
  const j = (await res.json().catch(() => ({}))) as { loi?: string };
  if (!res.ok) throw new LoiApi(res.status, j.loi ?? 'loi_khong_ro');
  return j as T;
}

const THONG_BAO: Record<string, string> = {
  trung_ma_ho: 'Mã hộ đã tồn tại trong địa bàn và kỳ này.',
  ky_khong_mo: 'Kỳ nhập liệu đã khoá, không thể thay đổi.',
  khong_du_quyen: 'Bạn không có quyền thực hiện thao tác này.',
  du_lieu_sai: 'Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.',
  dia_ban_khong_ton_tai: 'Địa bàn không tồn tại.',
  ho_da_xoa: 'Hộ đã bị xoá.',
  khong_co: 'Không tìm thấy dữ liệu.',
  qua_nhieu_yeu_cau: 'Thao tác quá nhanh, vui lòng thử lại sau ít giây.',
};

export function thongBaoLoi(e: unknown): string {
  if (e instanceof LoiApi) return THONG_BAO[e.ma] ?? `Có lỗi xảy ra (${e.ma}).`;
  return 'Không kết nối được máy chủ, vui lòng kiểm tra mạng.';
}
