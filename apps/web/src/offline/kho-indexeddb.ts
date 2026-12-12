import type { KhoLuu, Op } from './hang-doi';

// Kho IndexedDB cho hàng đợi. Chỉ chứa các thay đổi CHƯA đồng bộ (nhỏ); xoá khi đồng bộ xong và khi đăng xuất.
const TEN_DB = 'qlld-offline';
const TEN_KHO = 'hang-doi';

function mo(): Promise<IDBDatabase> {
  return new Promise((ok, loi) => {
    const rq = indexedDB.open(TEN_DB, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(TEN_KHO, { keyPath: 'id' });
    rq.onsuccess = () => ok(rq.result);
    rq.onerror = () => loi(rq.error ?? new Error('indexeddb'));
  });
}

async function chay<T>(
  che: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await mo();
  try {
    return await new Promise<T>((ok, loi) => {
      const tx = db.transaction(TEN_KHO, che);
      const rq = fn(tx.objectStore(TEN_KHO));
      tx.oncomplete = () => ok(rq.result);
      tx.onerror = () => loi(tx.error ?? new Error('indexeddb'));
      tx.onabort = () => loi(tx.error ?? new Error('indexeddb'));
    });
  } finally {
    db.close();
  }
}

export class KhoIndexedDb implements KhoLuu {
  async tatCa(): Promise<Op[]> {
    const ds = await chay<Op[]>('readonly', (s) => s.getAll());
    return ds.sort((a, b) => a.luc - b.luc);
  }
  async dat(op: Op): Promise<void> {
    await chay('readwrite', (s) => s.put(op));
  }
  async xoa(id: string): Promise<void> {
    await chay('readwrite', (s) => s.delete(id));
  }
  async xoaHet(): Promise<void> {
    await chay('readwrite', (s) => s.clear());
  }
}
