import { VI_TRI_HANG_DOI_TOI_DA_MS, VI_TRI_SAI_SO_TOI_DA_M, type ViTri } from '@qlld/shared';
import { layCsrf, lamMoiCsrf } from '../api';
import { baoKetQuaViTri, dauTuViTri, dauViTri, layViTri, VI_TRI_DUNG_LAI_MS } from '../vi-tri';
import { HangDoi, type KetQuaDongBo, type Op, type PhanHoi } from './hang-doi';
import { KhoIndexedDb } from './kho-indexeddb';

export const hangDoi = new HangDoi(new KhoIndexedDb(), () => crypto.randomUUID());

const suKien = new EventTarget();
const baoDoi = () => suKien.dispatchEvent(new Event('doi'));
export function theoDoiHangDoi(cb: () => void): () => void {
  suKien.addEventListener('doi', cb);
  return () => suKien.removeEventListener('doi', cb);
}

// Vị trí lúc tạo còn dùng được cho thao tác chờ lâu (chừa 10 phút so với hạn của máy chủ). Vị trí ở tương lai là do
// lúc tạo đồng hồ máy chạy nhanh: máy chủ luôn từ chối, gửi lại mãi sẽ kẹt cả hàng đợi.
const conHan = (v: ViTri | undefined, bay: number): v is ViTri =>
  v !== undefined &&
  v.saiSo <= VI_TRI_SAI_SO_TOI_DA_M &&
  v.luc <= bay + 60_000 &&
  bay - v.luc < VI_TRI_HANG_DOI_TOI_DA_MS - 10 * 60_000;

// Gửi một thao tác; ném lỗi khi mất mạng (fetch ném TypeError), trả PhanHoi cho mọi mã HTTP.
export async function guiOp(op: Op): Promise<PhanHoi> {
  const theoLucTao = conHan(op.viTri, Date.now()) ? op.viTri : undefined;
  const chamGui = theoLucTao !== undefined && Date.now() - theoLucTao.luc > VI_TRI_DUNG_LAI_MS;
  const gui = async (): Promise<PhanHoi> => {
    const headers: Record<string, string> = {
      ...(theoLucTao ? dauTuViTri(theoLucTao, chamGui) : await dauViTri()),
      'idempotency-key': op.id,
      'x-csrf-token': layCsrf(),
      'x-nguoi-tao': encodeURIComponent(op.nguoiId), // máy chủ từ chối nếu phiên đã là của người khác
    };
    if (op.body !== undefined) headers['content-type'] = 'application/json';
    if (op.coSo) headers['x-co-so-sua-luc'] = op.coSo;
    const res = await fetch(op.url, {
      method: op.method,
      headers,
      credentials: 'same-origin',
      body: op.body === undefined ? undefined : JSON.stringify(op.body),
    });
    const json: unknown = await res.json().catch(() => ({}));
    if (!chamGui) baoKetQuaViTri(res.status, json);
    const ma = (json as { loi?: string } | null)?.loi;
    const tamDung = ma === 'can_vi_tri' || (ma === 'ngoai_ranh_gioi' && !theoLucTao);
    return { status: res.status, json, tamDung };
  };
  // Mở lại ứng dụng/tải lại trang: chưa có token thì lấy trước; không lấy được thì không gửi (giữ thao tác chờ).
  if (!layCsrf()) {
    const st = await lamMoiCsrf();
    if (st !== 200) return { status: st, json: {} };
  }
  const kq = await gui();
  // Tab khác đăng nhập lại làm token cũ hết hiệu lực: lấy token mới rồi gửi lại đúng một lần.
  if (kq.status === 403 && (kq.json as { loi?: string }).loi === 'csrf_khong_hop_le') {
    const st = await lamMoiCsrf();
    return st === 200 ? gui() : { status: st, json: {} };
  }
  return kq;
}

export interface KetQuaGhi {
  // da_ghi: máy chủ nhận; da_xep: chưa có mạng/máy chủ bận, đã lưu trên máy chờ đồng bộ;
  // xung_dot: giữ trong hàng đợi chờ người dùng chọn; loi: máy chủ từ chối, đã bỏ khỏi hàng đợi.
  trangThai: 'da_ghi' | 'da_xep' | 'xung_dot' | 'loi' | 'can_dang_nhap';
  phanHoi?: PhanHoi;
  opId?: string; // thao tác còn chờ, để lần lưu sau thay thế nó
}

// Vì sao thao tác mới chỉ lưu trên máy, để báo cho người dùng.
export function lyDoChuaGui(kq: KetQuaGhi): string {
  return kq.phanHoi?.tamDung ? 'Chưa xác định được vị trí trong xã' : 'Chưa có mạng';
}

// Số thao tác đang ghi dở ở ghiCoXepHang. Đồng bộ nền nhường: nếu nó gửi hộ trong lúc chờ đo vị trí thì biểu mẫu không
// nhận được id bản ghi mới và lần lưu sau tạo trùng.
let dangGhi = 0;

// Ghi bền vào hàng đợi TRƯỚC khi gửi (không mất dữ liệu nếu tab đóng giữa chừng), rồi thử gửi ngay.
export async function ghiCoXepHang(
  p: Pick<Op, 'method' | 'url' | 'body' | 'coSo' | 'nhan'> & { thayThe?: string },
): Promise<KetQuaGhi> {
  dangGhi += 1;
  try {
    return await ghiVaGui(p);
  } finally {
    dangGhi -= 1;
  }
}

async function ghiVaGui(p: Parameters<typeof ghiCoXepHang>[0]): Promise<KetQuaGhi> {
  const op = await hangDoi.xep(p);
  baoDoi();
  const viTri = await layViTri();
  if (viTri) await hangDoi.ganViTri(op.id, viTri);
  let phanHoi: PhanHoi | undefined;
  const kq = await hangDoi.dongBo(async (o) => {
    const r = await guiOp(o);
    if (o.id === op.id) phanHoi = r;
    return r;
  });
  baoDoi();
  const con = (await hangDoi.danhSach()).find((o) => o.id === op.id);
  if (!con) return { trangThai: 'da_ghi', phanHoi };
  if (con.trangThai === 'xung_dot') return { trangThai: 'xung_dot', phanHoi };
  if (con.trangThai === 'loi') {
    await hangDoi.bo(op.id); // lỗi nghiệp vụ hiển thị tại chỗ, không để tồn trong hàng đợi
    baoDoi();
    return { trangThai: 'loi', phanHoi };
  }
  return {
    trangThai: kq.dungVi === 'dang_nhap' ? 'can_dang_nhap' : 'da_xep',
    phanHoi,
    opId: op.id,
  };
}

export async function dongBoNgay(): Promise<KetQuaDongBo> {
  if (dangGhi > 0) return { daDongBo: 0, xungDot: 0, loi: 0, conCho: 0, dungVi: 'het' };
  const kq = await hangDoi.dongBo(guiOp);
  // Chạy định kỳ: chỉ báo khi hàng đợi thật sự đổi, tránh mọi màn hình tải lại mỗi 30 giây.
  if (kq.daDongBo + kq.xungDot + kq.loi > 0) baoDoi();
  return kq;
}

export async function xoaHangDoi(): Promise<void> {
  await hangDoi.xoaHet();
  baoDoi();
}
