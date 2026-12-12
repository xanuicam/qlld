// Adapter PGlite cho test và phát triển cục bộ (KHÔNG dùng ở production).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Db } from './index';

type Truy = { query: PGlite['query'] };

function boc(p: Truy, goc: PGlite | null): Db {
  return {
    async query<T>(sql: string, tham_so: readonly unknown[] = []) {
      const r = await p.query<T>(sql, [...tham_so]);
      return r.rows;
    },
    async giaoDich<T>(fn: (tx: Db) => Promise<T>) {
      if (!goc) return fn(boc(p, null)); // đã trong giao dịch: dùng lại
      return goc.transaction(async (tx) => fn(boc(tx as unknown as Truy, null)));
    },
  };
}

export async function taoDbThuNghiem(): Promise<Db> {
  const pg = new PGlite();
  const dir = join(import.meta.dirname, 'migrations');
  for (const tep of readdirSync(dir)
    .filter((t) => t.endsWith('.sql'))
    .sort()) {
    await pg.exec(readFileSync(join(dir, tep), 'utf8'));
  }
  return boc(pg, pg);
}
