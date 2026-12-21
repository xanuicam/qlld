import { useEffect, useState } from 'react';
import { goiApiCoDuPhong } from '../api';

// Ấp cũ, tổ cũ trước sáp nhập 01/7/2025 (ADR-0008). Địa bàn của hộ vẫn là ấp mới.
export interface ApCu {
  ma: string;
  ten: string;
  xa_cu: string;
  ap_moi: string[];
  ghi_chu: string;
}
export interface ToCu {
  ap_cu: string;
  so_to: number;
  ap_moi: string;
}
export interface DanhMucApCu {
  muc: ApCu[];
  to: ToCu[];
}

const RONG: DanhMucApCu = { muc: [], to: [] };
let dangTai: Promise<DanhMucApCu> | null = null;

// Danh mục ấp cũ, nạp một lần cho cả phiên (có bản dự phòng khi mất mạng).
export function useApCu(): DanhMucApCu {
  const [dm, setDm] = useState<DanhMucApCu>(RONG);
  useEffect(() => {
    dangTai ??= goiApiCoDuPhong<DanhMucApCu>('/api/dia-ban/ap-cu').catch(() => {
      dangTai = null; // thử lại ở lần mở sau
      return RONG;
    });
    let boQua = false;
    void dangTai.then((d) => {
      if (!boQua) setDm(d);
    });
    return () => {
      boQua = true;
    };
  }, []);
  return dm;
}

export const timApCu = (dm: DanhMucApCu, ma: string | null | undefined) =>
  ma ? dm.muc.find((a) => a.ma === ma) : undefined;

// Ấp mới mà hộ của (ấp cũ, tổ) được thuộc về: bảng tổ quyết định nếu có, không thì danh sách của ấp cũ.
export function apMoiCoThe(dm: DanhMucApCu, ma: string, to: number | null): string[] {
  const theoTo = to === null ? undefined : dm.to.find((t) => t.ap_cu === ma && t.so_to === to);
  if (theoTo) return [theoTo.ap_moi];
  return timApCu(dm, ma)?.ap_moi ?? [];
}

// Ấp cũ bị tách (hai ấp mới trở lên) và tổ chưa có trong bảng: được tạm ở cấp xã.
export const duocTamCapXa = (dm: DanhMucApCu, ma: string, to: number | null) =>
  apMoiCoThe(dm, ma, to).length > 1;

export const boChuAp = (ten: string) => ten.replace(/^Ấp\s+/, '');

// "An Đông, tổ 3" | "An Đông, chưa có tổ" | "" (hộ lập sau sáp nhập).
export function nhanApCu(dm: DanhMucApCu, ma: string | null, to: number | null): string {
  if (!ma) return '';
  const ten = boChuAp(timApCu(dm, ma)?.ten ?? ma);
  return `${ten}, ${to === null ? 'chưa có tổ' : `tổ ${to}`}`;
}

// Nhóm theo xã cũ cho ô chọn, giữ thứ tự danh mục.
export function nhomTheoXaCu(dm: DanhMucApCu): [string, ApCu[]][] {
  const m = new Map<string, ApCu[]>();
  for (const a of dm.muc) m.set(a.xa_cu, [...(m.get(a.xa_cu) ?? []), a]);
  return [...m.entries()];
}
