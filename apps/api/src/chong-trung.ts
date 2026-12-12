import type { MiddlewareHandler } from 'hono';
import type { Db } from '@qlld/db';
import type { NguoiDung } from '@qlld/shared';

export const TIEU_DE_KHOA = 'idempotency-key';
const KHOA_HOP_LE = /^[A-Za-z0-9_-]{8,80}$/;

// Với yêu cầu ghi có Idempotency-Key: gửi lại cùng khoá (cùng người dùng) trả đúng phản hồi đã lưu thay vì ghi lần hai.
// Chiếm khoá trước bằng INSERT ... ON CONFLICT DO NOTHING: hai yêu cầu song song cùng khoá chỉ một cái chạy, cái kia nhận 409.
// Chỉ lưu phản hồi JSON < 64 KiB; lỗi 5xx thì nhả khoá để client gửi lại được.
export function chongTrung(db: Db): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
    const khoa = c.req.header(TIEU_DE_KHOA);
    if (khoa === undefined) return next();
    if (!KHOA_HOP_LE.test(khoa)) return c.json({ loi: 'khoa_khong_hop_le' }, 400);
    const nguoi = c.get('nguoi') as NguoiDung;
    const duongDan = new URL(c.req.url).pathname;

    const chiem = await db.query(
      `insert into qlld.yeu_cau_da_xu_ly(khoa, nguoi_dung, phuong_thuc, duong_dan)
       values ($1,$2,$3,$4) on conflict do nothing returning khoa`,
      [khoa, nguoi.id, c.req.method, duongDan],
    );
    if (chiem.length === 0) {
      const cu = (
        await db.query<{
          phuong_thuc: string;
          duong_dan: string;
          trang_thai_http: number | null;
          ket_qua: unknown;
        }>(
          'select phuong_thuc, duong_dan, trang_thai_http, ket_qua from qlld.yeu_cau_da_xu_ly where khoa=$1 and nguoi_dung=$2',
          [khoa, nguoi.id],
        )
      )[0];
      if (!cu) return c.json({ loi: 'dang_xu_ly' }, 409);
      // Cùng khoá nhưng yêu cầu khác nhau là lỗi của client, không trả kết quả của yêu cầu khác.
      if (cu.phuong_thuc !== c.req.method || cu.duong_dan !== duongDan) {
        return c.json({ loi: 'khoa_dung_cho_yeu_cau_khac' }, 422);
      }
      if (cu.trang_thai_http === null) return c.json({ loi: 'dang_xu_ly' }, 409);
      c.header('idempotent-replayed', 'true');
      return c.json(cu.ket_qua ?? {}, cu.trang_thai_http as 200);
    }

    try {
      await next();
    } catch (e) {
      await db.query('delete from qlld.yeu_cau_da_xu_ly where khoa=$1 and nguoi_dung=$2', [
        khoa,
        nguoi.id,
      ]);
      throw e;
    }
    const res = c.res;
    if (res.status >= 500) {
      await db.query('delete from qlld.yeu_cau_da_xu_ly where khoa=$1 and nguoi_dung=$2', [
        khoa,
        nguoi.id,
      ]);
      return;
    }
    const van = await res.clone().text();
    const luuDuoc = van.length < 65_536 && (res.headers.get('content-type') ?? '').includes('json');
    await db.query(
      'update qlld.yeu_cau_da_xu_ly set trang_thai_http=$3, ket_qua=$4::text::jsonb where khoa=$1 and nguoi_dung=$2',
      [khoa, nguoi.id, res.status, luuDuoc ? van : '{}'],
    );
  };
}
