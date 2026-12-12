// Adapter Postgres (Supabase) cho Cloudflare Workers. Mỗi yêu cầu một kết nối, đóng khi xong.
import postgres from 'postgres';
import type { Db } from './index';

type Sql = postgres.Sql | postgres.TransactionSql;

function boc(sql: Sql, trongGiaoDich: boolean): Db {
  return {
    async query<T>(cau: string, thamSo: readonly unknown[] = []) {
      const kq = await sql.unsafe(cau, thamSo as postgres.ParameterOrJSON<never>[]);
      return kq as unknown as T[];
    },
    async giaoDich<T>(fn: (tx: Db) => Promise<T>) {
      // Lồng nhau = savepoint: lỗi bên trong (vd. trùng khoá) hoàn tác phần đó, giao dịch ngoài vẫn dùng được.
      if (trongGiaoDich) {
        return (await (sql as postgres.TransactionSql).savepoint((tx) => fn(boc(tx, true)))) as T;
      }
      return (await (sql as postgres.Sql).begin((tx) => fn(boc(tx, true)))) as T;
    },
  };
}

export interface KetNoiPostgres {
  db: Db;
  dong(): Promise<void>;
}

// Luôn mã hoá tới máy chủ ngoài, bất kể URL ghi gì (postgres.js mặc định KHÔNG mã hoá). Chỉ miễn cho Postgres thử trên máy này.
export function tuyChonTls(url: string): 'require' | false {
  const u = new URL(url);
  // postgres.js cho tham số `host` đè tên máy: kiểm một nơi mà nối nơi khác thì từ chối hẳn.
  if (u.searchParams.has('host')) throw new Error('DATABASE_URL không được có tham số host');
  const may = u.hostname;
  return may === '127.0.0.1' || may === 'localhost' ? false : 'require';
}

// `url` là chuỗi kết nối pooler (giao dịch, cổng 6543) nên tắt prepared statement.
export function taoDbPostgres(url: string): KetNoiPostgres {
  const sql = postgres(url, {
    ssl: tuyChonTls(url),
    max: 1,
    prepare: false,
    idle_timeout: 5,
    connect_timeout: 10,
  });
  return { db: boc(sql, false), dong: () => sql.end({ timeout: 2 }) };
}
