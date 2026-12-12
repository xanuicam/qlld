// Hàng đợi ghi offline. Lõi thuần (không DOM) để test được; kho lưu và hàm gửi được tiêm vào.
//
// Quy tắc đồng bộ:
// - Mỗi thao tác mang Idempotency-Key riêng nên gửi lại sau mất mạng giữa chừng không ghi hai lần.
// - Gửi theo thứ tự thời gian; mất mạng/429/5xx thì DỪNG (giữ thứ tự, thử lại sau).
// - 409 xung_dot (bản ghi đã bị sửa từ máy khác sau khi mình lấy cơ sở): MÁY CHỦ THẮNG - thao tác chuyển sang
//   "xung đột" kèm bản máy chủ; người dùng chọn giữ bản máy chủ (bỏ thao tác) hoặc ghi đè (gửi lại với cơ sở mới).
// - Lỗi nghiệp vụ khác (400/403/404/409/422): đánh dấu "lỗi", không tự thử lại; người dùng xem lý do rồi bỏ.
// - 401: dừng, cần đăng nhập lại.

export type TrangThaiOp = 'cho' | 'xung_dot' | 'loi';

export interface Op {
  id: string; // cũng là Idempotency-Key
  luc: number;
  method: 'POST' | 'PUT' | 'DELETE';
  url: string;
  body?: unknown;
  coSo?: string; // phiên bản bản ghi mà người dùng đã thấy (x-co-so-sua-luc)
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
  xoaHet(): Promise<void>;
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
  async xoaHet() {
    this.m.clear();
  }
}

export interface PhanHoi {
  status: number;
  json: unknown;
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
  constructor(
    private readonly kho: KhoLuu,
    private readonly taoId: () => string,
    private readonly bay: () => number = Date.now,
  ) {}

  async xep(
    p: Pick<Op, 'method' | 'url' | 'body' | 'coSo' | 'nhan'> & { id?: string },
  ): Promise<Op> {
    const op: Op = {
      id: p.id ?? this.taoId(),
      luc: this.bay(),
      method: p.method,
      url: p.url,
      body: p.body,
      coSo: p.coSo,
      nhan: p.nhan,
      trangThai: 'cho',
      soLanThu: 0,
    };
    await this.kho.dat(op);
    return op;
  }

  danhSach(): Promise<Op[]> {
    return this.kho.tatCa();
  }

  async dongBo(gui: HamGui): Promise<KetQuaDongBo> {
    const kq: KetQuaDongBo = { daDongBo: 0, xungDot: 0, loi: 0, conCho: 0, dungVi: 'het' };
    const ds = (await this.kho.tatCa()).filter((o) => o.trangThai === 'cho');
    for (const op of ds) {
      let ph: PhanHoi;
      try {
        ph = await gui(op);
      } catch {
        await this.kho.dat({ ...op, soLanThu: op.soLanThu + 1 });
        kq.dungVi = 'mang';
        break;
      }
      if (ph.status >= 200 && ph.status < 300) {
        await this.kho.xoa(op.id);
        kq.daDongBo += 1;
        continue;
      }
      const ma = (ph.json as { loi?: string } | null)?.loi ?? `http_${ph.status}`;
      if (ph.status === 401) {
        kq.dungVi = 'dang_nhap';
        break;
      }
      if (ph.status === 429 || ph.status >= 500 || (ph.status === 409 && ma === 'dang_xu_ly')) {
        await this.kho.dat({ ...op, soLanThu: op.soLanThu + 1 });
        kq.dungVi = 'may_chu';
        break;
      }
      if (ph.status === 409 && ma === 'xung_dot') {
        const ban = (ph.json as { ban_hien_tai?: unknown }).ban_hien_tai;
        await this.kho.dat({
          ...op,
          trangThai: 'xung_dot',
          lyDo: ma,
          banMayChu: ban,
          soLanThu: op.soLanThu + 1,
        });
        kq.xungDot += 1;
        continue;
      }
      await this.kho.dat({ ...op, trangThai: 'loi', lyDo: ma, soLanThu: op.soLanThu + 1 });
      kq.loi += 1;
    }
    kq.conCho = (await this.kho.tatCa()).filter((o) => o.trangThai === 'cho').length;
    return kq;
  }

  /** Giải quyết xung đột: 'giu_may_chu' bỏ thao tác; 'ghi_de' gửi lại với cơ sở là bản máy chủ hiện tại (khoá mới). */
  async giaiQuyet(id: string, cach: 'giu_may_chu' | 'ghi_de'): Promise<void> {
    const op = (await this.kho.tatCa()).find((o) => o.id === id);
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
      soLanThu: 0,
    });
  }

  async bo(id: string): Promise<void> {
    await this.kho.xoa(id);
  }

  async xoaHet(): Promise<void> {
    await this.kho.xoaHet();
  }
}
