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
      if (trongGiaoDich) return fn(boc(sql, true));
      return (await (sql as postgres.Sql).begin((tx) => fn(boc(tx, true)))) as T;
    },
  };
}

export interface KetNoiPostgres {
  db: Db;
  dong(): Promise<void>;
}

// `url` là chuỗi kết nối pooler (giao dịch, cổng 6543) nên tắt prepared statement.
export function taoDbPostgres(url: string): KetNoiPostgres {
  const sql = postgres(url, { max: 1, prepare: false, idle_timeout: 5, connect_timeout: 10 });
  return { db: boc(sql, false), dong: () => sql.end({ timeout: 2 }) };
}
