// Dọn dữ liệu quá thời hạn lưu giữ (migration 0008, docs/BVDLCN.md mục 4). Chỉ ghi số lượng, không ghi nội dung.
export async function donDuLieu(db: { query<T>(sql: string): Promise<T[]> }): Promise<void> {
  const [d] = await db.query<{ kq: unknown }>('select qlld.don_du_lieu_het_han() as kq');
  console.log('don_du_lieu', JSON.stringify(d?.kq ?? null));
}
