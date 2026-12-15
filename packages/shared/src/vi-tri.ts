// Vị trí thiết bị gửi kèm mọi yêu cầu dữ liệu (ADR-0005). Một header duy nhất: "vĩ độ,kinh độ,sai số (m),thời điểm đo (epoch ms)".
// Tên PHẢI chứa "token": Cloudflare che giá trị header có tên như vậy trong log/tail, nên toạ độ không lọt vào log.
export const TIEU_DE_VI_TRI = 'x-vi-tri-token';
// Đánh dấu thao tác của hàng đợi ngoại tuyến: vị trí đo lúc TẠO thao tác, được phép cũ hơn.
export const TIEU_DE_VI_TRI_HANG_DOI = 'x-vi-tri-hang-doi';

export const VI_TRI_TUOI_TOI_DA_MS = 2 * 60_000;
export const VI_TRI_HANG_DOI_TOI_DA_MS = 24 * 60 * 60_000;
export const VI_TRI_SAI_SO_TOI_DA_M = 1000;

export interface ViTri {
  lat: number;
  lng: number;
  saiSo: number; // mét
  luc: number; // epoch ms
}

// 4 chữ số thập phân (~11 m): đủ để kiểm với vùng đệm 5 km quanh ranh xã, không gửi chính xác hơn mức cần.
export function ghiViTri(v: ViTri): string {
  return `${v.lat.toFixed(4)},${v.lng.toFixed(4)},${Math.ceil(v.saiSo)},${Math.round(v.luc)}`;
}

const MAU = /^(-?\d{1,2}(?:\.\d{1,8})?),(-?\d{1,3}(?:\.\d{1,8})?),(\d{1,8}),(\d{1,15})$/;

export function docViTri(chuoi: string): ViTri | null {
  const m = MAU.exec(chuoi);
  if (!m) return null;
  const v = { lat: Number(m[1]), lng: Number(m[2]), saiSo: Number(m[3]), luc: Number(m[4]) };
  return Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180 ? v : null;
}
