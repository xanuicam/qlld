import { ghiViTri, TIEU_DE_VI_TRI, TIEU_DE_VI_TRI_HANG_DOI, type ViTri } from '@qlld/shared';

// Vị trí thiết bị cho ADR-0005. Chỉ giữ trong bộ nhớ của tab; ranh giới nằm ở máy chủ và chỉ máy chủ quyết định.

// Dùng lại một lần đo trong 1 phút: máy chủ nhận tối đa 2 phút, chừa phần còn lại cho mạng chậm.
export const VI_TRI_DUNG_LAI_MS = 60_000;
// Vừa đo hỏng thì không bắt mọi lời gọi kế tiếp chờ lại từ đầu.
const NGHI_SAU_HONG_MS = 15_000;

export type LyDoViTri =
  | 'tu_choi'
  | 'khong_ho_tro'
  | 'khong_do_duoc'
  | 'thieu'
  | 'sai_dinh_dang'
  | 'sai_thoi_diem'
  | 'sai_so_lon';

export interface TrangThaiViTri {
  ma: 'binh_thuong' | 'dang_do' | 'can_vi_tri' | 'ngoai_ranh_gioi';
  lyDo?: LyDoViTri;
}

let gan: ViTri | null = null;
let dangDo: Promise<ViTri | null> | null = null;
let hongLuc = 0;
let lyDoHong: LyDoViTri | undefined;

let trangThai: TrangThaiViTri = { ma: 'binh_thuong' };
const nguoiNghe = new Set<() => void>();
export const docTrangThaiViTri = (): TrangThaiViTri => trangThai;
export function theoDoiViTri(cb: () => void): () => void {
  nguoiNghe.add(cb);
  return () => nguoiNghe.delete(cb);
}
function datTrangThai(t: TrangThaiViTri): void {
  if (t.ma === trangThai.ma && t.lyDo === trangThai.lyDo) return;
  trangThai = t;
  for (const cb of nguoiNghe) cb();
}

const doMot = (geo: Geolocation, tuyChon: PositionOptions) =>
  new Promise<ViTri>((ok, loi) =>
    geo.getCurrentPosition(
      (p) =>
        ok({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          saiSo: p.coords.accuracy,
          luc: p.timestamp,
        }),
      loi,
      tuyChon,
    ),
  );

const PERMISSION_DENIED = 1;

async function doViTri(doMoi: boolean): Promise<ViTri | null> {
  const geo = navigator.geolocation as Geolocation | undefined;
  if (!geo) {
    lyDoHong = 'khong_ho_tro';
    return null;
  }
  try {
    // Người dùng vừa di chuyển rồi bấm "Thử lại": không nhận vị trí đệm của trình duyệt.
    const chung = { maximumAge: doMoi ? 0 : VI_TRI_DUNG_LAI_MS / 2 };
    try {
      return await doMot(geo, { ...chung, enableHighAccuracy: true, timeout: 10_000 });
    } catch (e) {
      if ((e as GeolocationPositionError).code === PERMISSION_DENIED) throw e;
      // Trong nhà thường không bắt được vệ tinh: định vị theo Wi-Fi/trạm phát vẫn đủ cho sai số máy chủ chấp nhận.
      return await doMot(geo, { ...chung, enableHighAccuracy: false, timeout: 5_000 });
    }
  } catch (e) {
    lyDoHong =
      (e as GeolocationPositionError).code === PERMISSION_DENIED ? 'tu_choi' : 'khong_do_duoc';
    return null;
  }
}

// Nhiều lời gọi cùng lúc dùng chung một lần đo. `epLai`: người dùng bấm "Thử lại".
export async function layViTri(epLai = false): Promise<ViTri | null> {
  const bay = Date.now();
  if (!epLai) {
    if (gan && Math.abs(bay - gan.luc) < VI_TRI_DUNG_LAI_MS) return gan;
    if (!dangDo && bay - hongLuc < NGHI_SAU_HONG_MS) return null;
  }
  dangDo ??= (async () => {
    // Chỉ báo "đang đo" ở lần đầu; đo lại định kỳ không được làm nháy màn hình.
    if (!gan && trangThai.ma === 'binh_thuong') datTrangThai({ ma: 'dang_do' });
    const v = await doViTri(epLai);
    if (trangThai.ma === 'dang_do') datTrangThai({ ma: 'binh_thuong' });
    hongLuc = v ? 0 : Date.now();
    if (v) lyDoHong = undefined;
    gan = v;
    return v;
  })().finally(() => {
    dangDo = null;
  });
  return dangDo;
}

export function dauTuViTri(v: ViTri, hangDoi = false): Record<string, string> {
  return {
    [TIEU_DE_VI_TRI]: ghiViTri(v),
    ...(hangDoi ? { [TIEU_DE_VI_TRI_HANG_DOI]: '1' } : {}),
  };
}

// Không đo được thì vẫn gửi, không kèm header: máy chủ trả lý do, còn khi mất mạng lỗi vẫn là lỗi mạng (nơi gọi dùng
// dữ liệu dự phòng). Đã biết mất mạng thì không chờ định vị.
export async function dauViTri(): Promise<Record<string, string>> {
  if (navigator.onLine === false) return {};
  const v = await layViTri();
  return v ? dauTuViTri(v) : {};
}

// Gọi với phản hồi của mọi tuyến có kiểm vị trí để thanh thông báo hiện/ẩn đúng.
export function baoKetQuaViTri(status: number, json: unknown): void {
  const j = json as { loi?: string; ly_do?: LyDoViTri } | null;
  if (j?.loi === 'ngoai_ranh_gioi') datTrangThai({ ma: 'ngoai_ranh_gioi' });
  else if (j?.loi === 'can_vi_tri') {
    // Máy chủ chỉ biết là thiếu; máy biết vì sao (bị từ chối quyền, không bắt được...).
    const lyDo = j.ly_do === 'thieu' ? (lyDoHong ?? 'thieu') : j.ly_do;
    datTrangThai({ ma: 'can_vi_tri', lyDo });
  } else if (status < 300 || status === 304) datTrangThai({ ma: 'binh_thuong' });
}
