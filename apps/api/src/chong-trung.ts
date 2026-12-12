import type { MiddlewareHandler } from 'hono';
import type { NguoiDung } from '@qlld/shared';
import type { DbTheoYeuCau } from './giao-dich-yeu-cau';

export const TIEU_DE_KHOA = 'idempotency-key';
// Người đã tạo thao tác (encodeURIComponent). Khác người của phiên ⇒ từ chối, không ghi dưới danh nghĩa người khác.
export const TIEU_DE_NGUOI_TAO = 'x-nguoi-tao';
const KHOA_HOP_LE = /^[A-Za-z0-9_-]{8,80}$/;
const SO_NGAY_GIU = 30;

// Ném ra để hoàn tác giao dịch khi yêu cầu lỗi 5xx; phản hồi lỗi đã nằm sẵn ở c.res.
class HoanTac extends Error {}

// Với yêu cầu ghi có Idempotency-Key: gửi lại cùng khoá (cùng người dùng) trả đúng phản hồi đã lưu thay vì ghi lần hai.
// Chiếm khoá, ghi nghiệp vụ và lưu kết quả nằm trong MỘT giao dịch: đứt giữa chừng thì hoàn tác tất cả, khoá không kẹt.
// Hai yêu cầu song song cùng khoá: INSERT thứ hai chờ giao dịch đầu kết thúc rồi nhận kết quả đã lưu.
export function chongTrung(ht: DbTheoYeuCau): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
    const nguoi = c.get('nguoi') as NguoiDung;
    const nguoiTao = c.req.header(TIEU_DE_NGUOI_TAO);
    if (nguoiTao !== undefined && nguoiTao !== encodeURIComponent(nguoi.id)) {
      return c.json({ loi: 'khac_nguoi_dung' }, 409);
    }
    const khoa = c.req.header(TIEU_DE_KHOA);
    if (khoa === undefined) return next();
    if (!KHOA_HOP_LE.test(khoa)) return c.json({ loi: 'khoa_khong_hop_le' }, 400);
    const duongDan = new URL(c.req.url).pathname;

    try {
      return await ht.trongGiaoDich(async (tx) => {
        const chiem = await tx.query(
          `insert into qlld.yeu_cau_da_xu_ly(khoa, nguoi_dung, phuong_thuc, duong_dan)
           values ($1,$2,$3,$4) on conflict do nothing returning khoa`,
          [khoa, nguoi.id, c.req.method, duongDan],
        );
        if (chiem.length === 0) {
          const cu = (
            await tx.query<{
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

        // Hono tự bắt lỗi của tuyến và đặt c.error + phản hồi 500, next() không ném.
        await next();
        if (c.error || c.res.status >= 500) throw new HoanTac();

        const van = await c.res.clone().text();
        const luuDuoc =
          van.length < 65_536 && (c.res.headers.get('content-type') ?? '').includes('json');
        await tx.query(
          'update qlld.yeu_cau_da_xu_ly set trang_thai_http=$3, ket_qua=$4::text::jsonb where khoa=$1 and nguoi_dung=$2',
          [khoa, nguoi.id, c.res.status, luuDuoc ? van : '{}'],
        );
        // Kết quả lưu có dữ liệu cá nhân: không giữ quá hạn. Dọn thỉnh thoảng (có chỉ mục tao_luc).
        if (Math.random() < 0.02) {
          await tx.query(
            `delete from qlld.yeu_cau_da_xu_ly where tao_luc < now() - make_interval(days => $1::int)`,
            [SO_NGAY_GIU],
          );
        }
        return undefined;
      });
    } catch (e) {
      if (e instanceof HoanTac) return undefined;
      throw e;
    }
  };
}
