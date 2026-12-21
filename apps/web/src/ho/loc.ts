import { KICH_THUOC_TRANG_MAC_DINH } from '@qlld/shared';

export interface BoLocHo {
  dia_ban: string;
  so_so: string;
  loai_ho: string;
  ap_cu: string;
  to_cu: string;
  chua_co_to: boolean;
  ten_can_xem: boolean;
  chua_xac_dinh: boolean;
  q: string;
  trung_ma: boolean;
  da_xoa: boolean;
  trang: number;
  kich_thuoc: number;
}

export const LOC_MAC_DINH: BoLocHo = {
  dia_ban: '',
  so_so: '',
  loai_ho: '',
  ap_cu: '',
  to_cu: '',
  chua_co_to: false,
  ten_can_xem: false,
  chua_xac_dinh: false,
  q: '',
  trung_ma: false,
  da_xoa: false,
  trang: 1,
  kich_thuoc: KICH_THUOC_TRANG_MAC_DINH,
};

/** Chuỗi truy vấn cho GET /api/ho; bỏ trường rỗng để API dùng mặc định. */
export function taoTruyVan(loc: BoLocHo): string {
  const p = new URLSearchParams();
  if (loc.dia_ban) p.set('dia_ban', loc.dia_ban);
  if (loc.so_so) p.set('so_so', loc.so_so);
  if (loc.loai_ho) p.set('loai_ho', loc.loai_ho);
  if (loc.ap_cu) p.set('ap_cu', loc.ap_cu);
  if (loc.ap_cu && loc.to_cu) p.set('to_cu', loc.to_cu);
  if (loc.chua_co_to) p.set('chua_co_to', '1');
  if (loc.ten_can_xem) p.set('ten_can_xem', '1');
  if (loc.chua_xac_dinh) p.set('chua_xac_dinh', '1');
  if (loc.q.trim()) p.set('q', loc.q.trim());
  if (loc.trung_ma) p.set('trung_ma', '1');
  if (loc.da_xoa) p.set('da_xoa', '1');
  p.set('trang', String(loc.trang));
  p.set('kich_thuoc', String(loc.kich_thuoc));
  return p.toString();
}

export const tongSoTrang = (tong: number, kichThuoc: number): number =>
  Math.max(1, Math.ceil(tong / Math.max(1, kichThuoc)));

export interface MucDiaBan {
  duong_dan: string;
  cap: string;
  ten: string;
}

// Hệ thống do UBND xã Núi Cấm vận hành: phạm vi cấp tỉnh (chỉ là gốc đường dẫn trong claim của id.xanuicam.vn) và
// cấp xã đều hiện là xã, không nhắc tên tỉnh. Chưa nạp được danh mục thì cũng không hiện mã thô.
export const TEN_XA = 'Xã Núi Cấm';
export function tenDiaBan(tatCa: readonly MucDiaBan[], duongDan: string): string {
  if (duongDan.split('/').length <= 2) return TEN_XA;
  return tatCa.find((d) => d.duong_dan === duongDan)?.ten ?? 'Ấp ' + duongDan.split('/').pop();
}

/** Địa bàn con trực tiếp của một địa bàn cha (cho bộ lọc nối tầng). */
export function diaBanCon(tatCa: readonly MucDiaBan[], cha: string): MucDiaBan[] {
  const sau = cha.split('/').length + 1;
  return tatCa.filter(
    (d) => d.duong_dan.startsWith(cha + '/') && d.duong_dan.split('/').length === sau,
  );
}
