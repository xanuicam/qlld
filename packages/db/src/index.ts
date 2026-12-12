// Giao diện truy cập CSDL tối thiểu. Production: adapter Postgres (Supabase); test: PGlite.
// Mọi truy vấn PHẢI tham số hoá ($1, $2...), không ghép chuỗi giá trị vào SQL.
export interface Db {
  query<T = Record<string, unknown>>(sql: string, tham_so?: readonly unknown[]): Promise<T[]>;
  /** Chạy trong một giao dịch; ném lỗi thì hoàn tác. */
  giaoDich<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}
