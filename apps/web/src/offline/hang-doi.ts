// Hàng đợi ghi offline. Lõi thuần (không DOM) để test được; kho lưu và hàm gửi được tiêm vào.
//
// Quy tắc đồng bộ:
// - Mỗi thao tác mang Idempotency-Key riêng nên gửi lại sau mất mạng giữa chừng không ghi hai lần.
// - Gửi theo thứ tự thời gian; mất mạng/429/5xx thì DỪNG (giữ thứ tự, thử lại sau).
// - 409 xung_dot (bản ghi đã bị sửa từ máy khác sau khi mình lấy cơ sở): MÁY CHỦ THẮNG - thao tác chuyển sang
//   "xung đột" kèm bản máy chủ; người dùng chọn giữ bản máy chủ (bỏ thao tác) hoặc ghi đè (gửi lại với cơ sở mới).
// - Lỗi nghiệp vụ khác (400/403/404/409/422): đánh dấu "lỗi", không tự thử lại; người dùng xem lý do rồi bỏ.
// - 401, hoặc phiên thuộc người khác: dừng, cần đăng nhập lại. Token CSRF cũ không phải lỗi nghiệp vụ: giữ để thử lại.
// - Mỗi thao tác mang vị trí lúc tạo. Tạo ở ngoài xã là lỗi (403 ngoai_ranh_gioi); chỉ thiếu vị trí thì dừng, giữ lại.
// - Thao tác thuộc về người đã tạo: người khác đăng nhập cùng máy không thấy và không gửi hộ.

import type { ViTri } from '@qlld/shared';

export type TrangThaiOp = 'cho' | 'xung_dot' | 'loi';

export interface Op {
  id: string; // cũng là Idempotency-Key
  nguoiId: string;
  luc: number;
  method: 'POST' | 'PUT' | 'DELETE';
  url: string;
  body?: unknown;
  coSo?: string; // phiên bản bản ghi mà người dùng đã thấy (x-co-so-sua-luc)
  viTri?: ViTri; // nơi và lúc tạo thao tác (ADR-0005); thiếu hoặc quá hạn thì gửi kèm vị trí hiện tại
  nhan: string; // mô tả hiển thị cho người dùng
  trangThai: TrangThaiOp;
  lyDo?: string;
  banMayChu?: unknown;
  soLanThu: number;
}

export interface KhoLuu {
  tatCa(): Promise<Op[]>;
  dat(op: Op): Promise<void>;
  xoa(id: string): Promise<void>;
}

export class KhoBoNho implements KhoLuu {
  private readonly m = new Map<string, Op>();
  async tatCa() {
    return [...this.m.values()].map((o) => ({ ...o })).sort((a, b) => a.luc - b.luc);
  }
  async dat(op: Op) {
    this.m.set(op.id, { ...op });
  }
  async xoa(id: string) {
    this.m.delete(id);
  }
}

export interface PhanHoi {
  status: number;
  json: unknown;
  // Từ chối chỉ do vị trí HIỆN TẠI (chưa đo được, đang ở ngoài xã): giữ thao tác, về lại trong xã thì gửi tiếp.
  tamDung?: boolean;
}
export type HamGui = (op: Op) => Promise<PhanHoi>; // ném lỗi khi mất mạng

export interface KetQuaDongBo {
  daDongBo: number;
  xungDot: number;
  loi: number;
  conCho: number;
  dungVi: 'het' | 'mang' | 'dang_nhap' | 'may_chu';
}

export class HangDoi {
  private nguoiId: string | null = null;

  constructor(
    private readonly kho: KhoLuu,
    private readonly taoId: () => string,
    private readonly bay: () => number = Date.now,
  ) {}

  datNguoi(id: string | null): void {
    this.nguoiId = id;
  }

  // Bản giao diện trước ADR-0005 không gửi vị trí và ghi 428 can_vi_tri thành "lỗi": đó vẫn là thao tác đang chờ.
  private async cuaToi(): Promise<Op[]> {
    return (await this.kho.tatCa())
      .filter((o) => o.nguoiId === this.nguoiId)
      .map((o) =>
        o.trangThai === 'loi' && o.lyDo === 'can_vi_tri'
          ? { ...o, trangThai: 'cho', lyDo: undefined }
          : o,
      );
  }

  // Người dùng có thể bỏ/thay thao tác trong lúc đang gửi: chỉ cập nhật khi thao tác còn đó, không làm nó sống lại.
  private async capNhat(op: Op): Promise<void> {
    if ((await this.kho.tatCa()).some((o) => o.id === op.id)) await this.kho.dat(op);
  }

  // Sửa tiếp bản ghi đang chờ gửi thì THAY thao tác cũ (cùng PUT một bản ghi, hoặc `thayThe` chỉ rõ) thay vì xếp hai
  // thao tác tự xung đột nhau. Khoá mới: nếu bản cũ thật ra đã tới máy chủ, máy chủ báo xung đột/trùng chứ không nuốt bản sửa.
  async xep(
    p: Pick<Op, 'method' | 'url' | 'body' | 'coSo' | 'nhan'> & { id?: string; thayThe?: string },
  ): Promise<Op> {
    if (this.nguoiId === null) throw new Error('chua_co_nguoi_dung');
    const cu = (await this.cuaToi()).find(
      (o) =>
        o.trangThai === 'cho' &&
        o.method === p.method &&
        o.url === p.url &&
        (p.method === 'PUT' || o.id === p.thayThe),
    );
    const op: Op = {
      id: p.id ?? this.taoId(),
      nguoiId: this.nguoiId,
      luc: cu?.luc ?? this.bay(),
      method: p.method,
      url: p.url,
      body: p.body,
      coSo: cu ? cu.coSo : p.coSo,
      nhan: p.nhan,
      trangThai: 'cho',
      soLanThu: 0,
    };
    await this.kho.dat(op);
    if (cu) await this.kho.xoa(cu.id);
    return op;
  }

  async ganViTri(id: string, viTri: ViTri): Promise<void> {
    const op = (await this.cuaToi()).find((o) => o.id === id);
    if (op) await this.kho.dat({ ...op, viTri });
  }

  // Bản ghi như người dùng thấy sau các thao tác PUT còn chờ. Mở lại biểu mẫu phải nạp bản này: lần lưu sau THAY thao tác
  // đang chờ, nạp bản cũ từ máy chủ thì phần vừa sửa khi ngoại tuyến mất.
  async phuThaoTacCho<T extends object>(url: string, ban: T): Promise<T> {
    const op = (await this.cuaToi()).find(
      (o) => o.trangThai === 'cho' && o.method === 'PUT' && o.url === url,
    );
    return op ? { ...ban, ...(op.body as Partial<T>) } : ban;
  }

  danhSach(): Promise<Op[]> {
    return this.cuaToi();
  }

  async dongBo(gui: HamGui): Promise<KetQuaDongBo> {
    const kq: KetQuaDongBo = { daDongBo: 0, xungDot: 0, loi: 0, conCho: 0, dungVi: 'het' };
    const ds = (await this.cuaToi()).filter((o) => o.trangThai === 'cho');
    for (const op of ds) {
      let ph: PhanHoi;
      try {
        ph = await gui(op);
      } catch {
        await this.capNhat({ ...op, soLanThu: op.soLanThu + 1 });
        kq.dungVi = 'mang';
        break;
      }
      if (ph.status >= 200 && ph.status < 300) {
        await this.kho.xoa(op.id);
        kq.daDongBo += 1;
        continue;
      }
      const ma = (ph.json as { loi?: string } | null)?.loi ?? `http_${ph.status}`;
      if (ph.status === 401 || ma === 'khac_nguoi_dung') {
        kq.dungVi = 'dang_nhap';
        break;
      }
      if (
        ph.tamDung ||
        ph.status === 429 ||
        ph.status >= 500 ||
        ma === 'dang_xu_ly' ||
        ma === 'csrf_khong_hop_le'
      ) {
        // 429 chỉ là bị hãm tốc độ (gửi dồn sau thời gian ngoại tuyến): không tính là lần thử hỏng, tránh báo "Chưa gửi được".
        if (ph.status !== 429) await this.capNhat({ ...op, soLanThu: op.soLanThu + 1 });
        kq.dungVi = 'may_chu';
        break;
      }
      if (ph.status === 409 && ma === 'xung_dot') {
        const ban = (ph.json as { ban_hien_tai?: unknown }).ban_hien_tai;
        await this.capNhat({
          ...op,
          trangThai: 'xung_dot',
          lyDo: ma,
          banMayChu: ban,
          soLanThu: op.soLanThu + 1,
        });
        kq.xungDot += 1;
        continue;
      }
      await this.capNhat({ ...op, trangThai: 'loi', lyDo: ma, soLanThu: op.soLanThu + 1 });
      kq.loi += 1;
    }
    kq.conCho = (await this.cuaToi()).filter((o) => o.trangThai === 'cho').length;
    return kq;
  }

  /** Giải quyết xung đột: 'giu_may_chu' bỏ thao tác; 'ghi_de' gửi lại với cơ sở là bản máy chủ hiện tại (khoá mới). */
  async giaiQuyet(id: string, cach: 'giu_may_chu' | 'ghi_de'): Promise<void> {
    const op = (await this.cuaToi()).find((o) => o.id === id);
    if (!op) return;
    if (cach === 'giu_may_chu') {
      await this.kho.xoa(id);
      return;
    }
    const suaLuc = (op.banMayChu as { sua_luc?: string } | undefined)?.sua_luc;
    await this.kho.xoa(id);
    await this.kho.dat({
      ...op,
      id: this.taoId(), // khoá cũ đã lưu kết quả 409 ở máy chủ; thao tác mới cần khoá mới
      luc: this.bay(),
      coSo: suaLuc,
      trangThai: 'cho',
      lyDo: undefined,
      banMayChu: undefined,
      viTri: undefined, // quyết định mới, theo vị trí lúc gửi
      soLanThu: 0,
    });
  }

  async bo(id: string): Promise<void> {
    await this.kho.xoa(id);
  }

  // Chỉ xoá thao tác của người đang dùng; phần chờ gửi của người khác trên máy chung vẫn nguyên.
  async xoaHet(): Promise<void> {
    for (const o of await this.cuaToi()) await this.kho.xoa(o.id);
  }
}
