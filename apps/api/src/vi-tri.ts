import type { MiddlewareHandler } from 'hono';
import {
  docViTri,
  TIEU_DE_VI_TRI,
  TIEU_DE_VI_TRI_HANG_DOI,
  VI_TRI_HANG_DOI_TOI_DA_MS,
  VI_TRI_SAI_SO_TOI_DA_M,
  VI_TRI_TUOI_TOI_DA_MS,
} from '@qlld/shared';
import { TIEU_DE_KHOA } from './chong-trung';

type Diem = readonly [lng: number, lat: number];
type Vong = readonly Diem[];
// Danh sách đa giác; mỗi đa giác là [vòng ngoài, ...các lỗ].
export type RanhGioi = readonly (readonly Vong[])[];

// Vùng đệm 5 km quanh ranh xã (chủ dự án chốt 15/12/2026, ADR-0005 sửa đổi 1): cán bộ ở ấp giáp ranh, đi thu thập ở hộ
// sát xã lân cận hoặc họp ở xã bên vẫn thao tác được. Lớn hơn sai số tối đa chấp nhận (1.000 m) nên không cộng thêm sai số.
export const DEM_RANH_GIOI_M = 5_000;
// Đồng hồ điện thoại có thể chạy nhanh hơn máy chủ một chút.
const LECH_TUONG_LAI_MS = 2 * 60_000;
const MET_MOI_DO = 111_320;

// Đọc GeoJSON (FeatureCollection, Feature, Polygon, MultiPolygon). Sai định dạng trả null: nơi gọi phải từ chối phục vụ.
export function docRanhGioi(json: string | undefined): RanhGioi | null {
  try {
    const kq = layDaGiac(JSON.parse(json ?? ''));
    return kq.length > 0 && kq.every(daGiacHopLe) ? kq : null;
  } catch {
    return null;
  }
}

function layDaGiac(g: unknown): RanhGioi {
  const o = g as { type?: string; features?: unknown[]; geometry?: unknown; coordinates?: unknown };
  switch (o.type) {
    case 'FeatureCollection':
      return (o.features ?? []).flatMap((f) => layDaGiac(f));
    case 'Feature':
      return layDaGiac(o.geometry);
    case 'Polygon':
      return [o.coordinates as Vong[]];
    case 'MultiPolygon':
      return o.coordinates as Vong[][];
    default:
      throw new Error('geojson_khong_ho_tro');
  }
}

const daGiacHopLe = (d: readonly Vong[]) =>
  d.length > 0 &&
  d.every(
    (v) =>
      v.length >= 4 &&
      v.every(
        ([x, y]) =>
          Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 180 && Math.abs(y) <= 90,
      ),
  );

// Đếm số lần tia ngang cắt cạnh; tính cả lỗ nên điểm trong lỗ là ngoài.
function namTrong(p: Diem, daGiac: readonly Vong[]): boolean {
  let trong = false;
  for (const v of daGiac) {
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
      const [xi, yi] = v[i]!;
      const [xj, yj] = v[j]!;
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi)
        trong = !trong;
    }
  }
  return trong;
}

// Khoảng cách (m) tới cạnh gần nhất, trên mặt phẳng cục bộ quanh điểm: sai lệch không đáng kể ở cỡ một xã.
function cachCanh(p: Diem, daGiac: readonly Vong[]): number {
  const kx = MET_MOI_DO * Math.cos((p[1] * Math.PI) / 180);
  let nho = Infinity;
  for (const v of daGiac) {
    for (let i = 1; i < v.length; i++) {
      const ax = (v[i - 1]![0] - p[0]) * kx;
      const ay = (v[i - 1]![1] - p[1]) * MET_MOI_DO;
      const dx = (v[i]![0] - p[0]) * kx - ax;
      const dy = (v[i]![1] - p[1]) * MET_MOI_DO - ay;
      const dai2 = dx * dx + dy * dy;
      const t = dai2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / dai2));
      nho = Math.min(nho, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return nho;
}

export function trongRanhGioi(rg: RanhGioi, lat: number, lng: number, demM: number): boolean {
  const p: Diem = [lng, lat];
  return rg.some((d) => namTrong(p, d) || cachCanh(p, d) <= demM);
}

// Chỉ cho yêu cầu từ trong ranh giới xã (ADR-0005). Toạ độ dùng để kiểm rồi bỏ: KHÔNG ghi log, CSDL hay phản hồi.
export function kiemViTri(rg: RanhGioi, bay: () => number = Date.now): MiddlewareHandler {
  return async (c, next) => {
    const tuChoi = (lyDo: string) => c.json({ loi: 'can_vi_tri', ly_do: lyDo }, 428);
    const chuoi = c.req.header(TIEU_DE_VI_TRI);
    if (!chuoi) return tuChoi('thieu');
    const v = docViTri(chuoi);
    if (!v) return tuChoi('sai_dinh_dang');
    // Hạn dài chỉ cho thao tác ghi có khoá chống trùng (hàng đợi ngoại tuyến), không bao giờ cho việc đọc dữ liệu
    // (báo cáo tuỳ biến là POST nhưng chỉ đọc).
    const hangDoi =
      c.req.header(TIEU_DE_VI_TRI_HANG_DOI) === '1' &&
      c.req.method !== 'GET' &&
      c.req.method !== 'HEAD' &&
      !c.req.path.startsWith('/api/bao-cao/') &&
      c.req.header(TIEU_DE_KHOA) !== undefined;
    const tuoi = bay() - v.luc;
    if (
      tuoi > (hangDoi ? VI_TRI_HANG_DOI_TOI_DA_MS : VI_TRI_TUOI_TOI_DA_MS) ||
      tuoi < -LECH_TUONG_LAI_MS
    )
      return tuChoi('sai_thoi_diem');
    if (v.saiSo > VI_TRI_SAI_SO_TOI_DA_M) return tuChoi('sai_so_lon');
    if (!trongRanhGioi(rg, v.lat, v.lng, Math.max(v.saiSo, DEM_RANH_GIOI_M)))
      return c.json({ loi: 'ngoai_ranh_gioi' }, 403);
    await next();
  };
}
