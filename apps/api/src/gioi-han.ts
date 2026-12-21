import type { Context, MiddlewareHandler } from 'hono';

export interface KhoDem {
  /** Tăng bộ đếm của khoá trong cửa sổ; trả số lần hiện tại. */
  tang(khoa: string, cuaSoMs: number, bay: number): Promise<number>;
}

/** Cửa sổ cố định trong bộ nhớ của một isolate. Đủ chặn dò mật khẩu/vét thô cơ bản;
 * Phase 6 nâng lên Durable Object nếu cần giới hạn toàn cục (xem THREAT_MODEL #5). */
export class KhoDemBoNho implements KhoDem {
  private readonly m = new Map<string, { dau: number; n: number }>();
  async tang(khoa: string, cuaSoMs: number, bay: number) {
    if (this.m.size > 10_000) {
      for (const [k, v] of this.m) if (bay - v.dau >= cuaSoMs) this.m.delete(k);
    }
    const hien = this.m.get(khoa);
    if (!hien || bay - hien.dau >= cuaSoMs) {
      this.m.set(khoa, { dau: bay, n: 1 });
      return 1;
    }
    hien.n += 1;
    return hien.n;
  }
}

export function gioiHanTanSuat(opts: {
  kho: KhoDem;
  toiDa: number;
  cuaSoMs: number;
  tenNhom: string;
  bay?: () => number;
  // Mặc định đếm theo IP. Sau xác thực nên đếm theo người dùng: cán bộ dùng mạng di động (CGNAT) khắp xã nên nhiều
  // người có thể chung một IP (CGNAT của mạng di động).
  khoaTheo?: (c: Context) => string;
  // true ⇒ yêu cầu không tính vào nhóm này.
  boQua?: (c: Context) => boolean;
}): MiddlewareHandler {
  const bay = opts.bay ?? Date.now;
  return async (c, next) => {
    if (opts.boQua?.(c)) return next();
    const theo = opts.khoaTheo
      ? opts.khoaTheo(c)
      : (c.req.header('cf-connecting-ip') ?? 'khong-ro');
    const khoa = `${opts.tenNhom}:${theo}`;
    const n = await opts.kho.tang(khoa, opts.cuaSoMs, bay());
    if (n > opts.toiDa) {
      c.header('retry-after', String(Math.ceil(opts.cuaSoMs / 1000)));
      return c.json({ loi: 'qua_nhieu_yeu_cau' }, 429);
    }
    await next();
  };
}
