import type { Db } from '@qlld/db';
import type { NguoiDung } from '@qlld/shared';

// Ghi nhật ký bất biến; PHẢI gọi trong cùng giao dịch với thay đổi dữ liệu.
export async function ghiNhatKy(
  tx: Db,
  nguoi: NguoiDung,
  bang: 'ho' | 'doi_tuong' | 'bao_cao',
  hanhDong: string,
  banGhi: string,
  diaBan: string,
  truoc: unknown,
  sau: unknown,
) {
  await tx.query(
    `insert into qlld.nhat_ky(nguoi_dung,hanh_dong,bang,ban_ghi,dia_ban,truoc,sau)
     values ($1,$2,$3,$4,$5,$6::text::jsonb,$7::text::jsonb)`,
    [
      nguoi.id,
      hanhDong,
      bang,
      banGhi,
      diaBan,
      truoc === null ? null : JSON.stringify(truoc),
      sau === null ? null : JSON.stringify(sau),
    ],
  );
}
