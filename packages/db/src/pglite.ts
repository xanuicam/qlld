// Adapter PGlite cho test và phát triển cục bộ (KHÔNG dùng ở production).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import type { Db } from './index';
import { taoDbPostgres } from './postgres';

type Truy = { query: PGlite['query'] };

let soSavepoint = 0;

function boc(p: Truy, goc: PGlite | null): Db {
  return {
    async query<T>(sql: string, tham_so: readonly unknown[] = []) {
      const r = await p.query<T>(sql, [...tham_so]);
      return r.rows;
    },
    async giaoDich<T>(fn: (tx: Db) => Promise<T>) {
      if (!goc) {
        // Đã trong giao dịch: savepoint, cùng hành vi với adapter Postgres.
        const ten = `sp_${++soSavepoint}`;
        await p.query(`savepoint ${ten}`);
        try {
          const kq = await fn(boc(p, null));
          await p.query(`release savepoint ${ten}`);
          return kq;
        } catch (e) {
          await p.query(`rollback to savepoint ${ten}`);
          throw e;
        }
      }
      return goc.transaction(async (tx) => fn(boc(tx as unknown as Truy, null)));
    },
  };
}

function docMigration(): string[] {
  const dir = join(import.meta.dirname, 'migrations');
  return readdirSync(dir)
    .filter((t) => t.endsWith('.sql'))
    .sort()
    .map((t) => readFileSync(join(dir, t), 'utf8'));
}

// Đặt QLLD_TEST_PG (máy chủ Postgres TẠM, có quyền tạo CSDL) để chạy test qua đúng adapter production.
// Mỗi lần gọi tạo một CSDL mới tên ngẫu nhiên, không đụng CSDL có sẵn.
async function taoDbPostgresThuNghiem(urlGoc: string): Promise<Db> {
  const ten = `qlld_test_${crypto.randomUUID().replaceAll('-', '')}`;
  const quanTri = taoDbPostgres(urlGoc);
  await quanTri.db.query(`create database ${ten}`);
  await quanTri.dong();
  const url = new URL(urlGoc);
  url.pathname = `/${ten}`;
  const { db } = taoDbPostgres(url.toString());
  for (const sql of docMigration()) await db.query(sql);
  return db;
}

export async function taoDbThuNghiem(): Promise<Db> {
  const urlThat = process.env['QLLD_TEST_PG'];
  if (urlThat) return taoDbPostgresThuNghiem(urlThat);
  const pg = new PGlite();
  for (const sql of docMigration()) await pg.exec(sql);
  return boc(pg, pg);
}
