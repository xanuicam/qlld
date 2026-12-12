import { AsyncLocalStorage } from 'node:async_hooks';
import type { Db } from '@qlld/db';

export interface DbTheoYeuCau {
  // Đưa cho các tuyến: tự dùng giao dịch bao quanh yêu cầu nếu đang có.
  db: Db;
  // Chạy cả yêu cầu trong một giao dịch; giaoDich() bên trong thành savepoint.
  trongGiaoDich<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

export function taoDbTheoYeuCau(goc: Db): DbTheoYeuCau {
  const hienTai = new AsyncLocalStorage<Db>();
  const chay = <T>(nen: Db, fn: (tx: Db) => Promise<T>) =>
    nen.giaoDich((tx) => hienTai.run(tx, () => fn(tx)));
  return {
    db: {
      query: (sql, thamSo) => (hienTai.getStore() ?? goc).query(sql, thamSo),
      giaoDich: (fn) => chay(hienTai.getStore() ?? goc, fn),
    },
    trongGiaoDich: (fn) => chay(goc, fn),
  };
}
