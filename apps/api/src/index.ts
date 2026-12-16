import { taoDbPostgres } from '@qlld/db/src/postgres';
import { app as appChuaCauHinh, taoApp } from './app';
import { KhoDemBoNho } from './gioi-han';
import { thanhPhanOidcThat } from './oidc';
import { KhoPhienPostgres } from './phien-postgres';
import { donDuLieu } from './don-du-lieu';
import { docRanhGioi, type RanhGioi } from './vi-tri';

// Secret + biến của Worker. Thiếu giá trị bắt buộc ⇒ /api/* trả 503 (không lộ gì).
interface Env {
  // Binding Hyperdrive tới Supabase (ADR-0004). Worker không nối thẳng được pooler: chứng chỉ do CA riêng của Supabase ký,
  // mà bắt tay TLS trong Worker chỉ tin CA công khai (TLS_HANDSHAKE_FAILED, 14/12/2026).
  HYPERDRIVE?: Hyperdrive;
  DATABASE_URL?: string; // secret: chuỗi kết nối pooler Supabase (chỉ dùng khi chưa có HYPERDRIVE)
  RANH_GIOI?: string; // secret: GeoJSON ranh giới xã (ADR-0005), nạp bằng tools/trien-khai/nap-secret.sh ranh-gioi
  OIDC_CLIENT_ID?: string;
  OIDC_ISSUER?: string; // mặc định https://id.xanuicam.vn/api/oidc
  OIDC_AUTHORIZE_URL?: string;
  OIDC_TOKEN_URL?: string;
  OIDC_JWKS_URL?: string;
  OIDC_REDIRECT_URI?: string; // mặc định https://qlld.xanuicam.vn/api/dang-nhap/callback
}

// Bộ đếm tần suất sống theo isolate; Durable Object chỉ khi cần giới hạn toàn cục (THREAT_MODEL #5).
const khoDem = new KhoDemBoNho();

// Biến môi trường không đổi trong đời một isolate: chỉ phân tích GeoJSON một lần.
let ranhGioi: RanhGioi | null = null;

export default {
  async scheduled(_su: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const urlHyperdrive = env.HYPERDRIVE?.connectionString || undefined;
    const urlDb = urlHyperdrive ?? env.DATABASE_URL;
    if (!urlDb) {
      console.error('don_du_lieu_loi', 'thieu_cau_hinh');
      return;
    }
    const kn = taoDbPostgres(urlDb, { quaHyperdrive: urlHyperdrive !== undefined });
    try {
      await donDuLieu(kn.db);
    } catch (e) {
      // Thiếu migration 0008 hoặc CSDL lỗi: chỉ loại + mã lỗi, lần chạy đêm sau thử lại.
      console.error('don_du_lieu_loi', (e as Error).name, (e as { code?: unknown }).code ?? '');
      throw e;
    } finally {
      ctx.waitUntil(kn.dong());
    }
  },

  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Cờ miễn TLS và chuỗi kết nối lấy từ CÙNG một nguồn: không bao giờ tắt TLS cho DATABASE_URL tự nhập.
    const urlHyperdrive = env.HYPERDRIVE?.connectionString || undefined;
    const urlDb = urlHyperdrive ?? env.DATABASE_URL;
    ranhGioi ??= docRanhGioi(env.RANH_GIOI);
    if (!urlDb || !env.OIDC_CLIENT_ID || !ranhGioi) return appChuaCauHinh.fetch(req);
    const issuer = env.OIDC_ISSUER ?? 'https://id.xanuicam.vn/api/oidc';
    const kn = taoDbPostgres(urlDb, { quaHyperdrive: urlHyperdrive !== undefined });
    const app = taoApp({
      oidc: {
        issuer,
        clientId: env.OIDC_CLIENT_ID,
        redirectUri: env.OIDC_REDIRECT_URI ?? 'https://qlld.xanuicam.vn/api/dang-nhap/callback',
        authorizeUrl: env.OIDC_AUTHORIZE_URL ?? 'https://id.xanuicam.vn/authorize',
        tokenUrl: env.OIDC_TOKEN_URL ?? `${issuer}/token`,
        jwksUrl: env.OIDC_JWKS_URL ?? `${issuer}/jwks`,
      },
      thanhPhanOidc: thanhPhanOidcThat,
      khoPhien: new KhoPhienPostgres(kn.db),
      khoDem,
      ranhGioi,
      db: kn.db,
    });
    try {
      return await app.fetch(req);
    } finally {
      ctx.waitUntil(kn.dong());
    }
  },
};
