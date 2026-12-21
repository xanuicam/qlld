// Chuẩn hoá hộ đã có trên CSDL (Phase 12): địa chỉ thường trú dựng lại "Tổ N, ấp X, xã Y, tỉnh Z" (cùng câu SQL với API,
// apps/api/src/dia-chi.ts) và họ tên chủ hộ viết hoa chữ đầu (packages/shared/src/ho-ten.ts). Mặc định CHẠY THỬ: chỉ in số đếm,
// không in họ tên/địa chỉ. Chạy lại được: lượt sau không còn gì để đổi.
//
//   set -a; . ~/.config/tsumind/qlld-supabase.env; set +a
//   node tools/nhap-du-lieu/chuan-hoa-ho.mjs            # chạy thử
//   node tools/nhap-du-lieu/chuan-hoa-ho.mjs --ghi      # một giao dịch, mỗi hộ đổi một dòng nhật ký 'chuan_hoa'
//
// Ghi bằng vai trò qlld_app (DATABASE_URL), TLS kiểm chứng bằng CA gốc Supabase trong repo. Không đổi sua_luc (cột suy ra/
// định dạng, không phải sửa nội dung): thao tác đang chờ trên máy cán bộ không vì thế mà gặp xung đột.
import { readFileSync } from 'node:fs';
import { diaChiSql } from '../../apps/api/src/dia-chi.ts';
import { chuanHoaHoTen } from '../../packages/shared/src/ho-ten.ts';

const ghi = process.argv.includes('--ghi');
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Thiếu DATABASE_URL (nạp ~/.config/tsumind/qlld-supabase.env).');
  process.exit(2);
}
const { default: postgres } = await import('postgres');
const ca = readFileSync(
  new URL('../trien-khai/supabase-root-2021-ca.crt', import.meta.url),
  'utf8',
);
const sql = postgres(url, {
  ssl: { ca, rejectUnauthorized: true },
  max: 1,
  prepare: false,
  connect_timeout: 15,
});

const DIA_CHI = diaChiSql('h.dia_ban', 'h.ap_cu', 'h.to_cu');

class ChayThu extends Error {}

try {
  await sql.begin(async (tx) => {
    const ds = await tx`select id, ho_ten_chu_ho from qlld.ho`;
    const doiTen = ds.filter((h) => chuanHoaHoTen(h.ho_ten_chu_ho) !== h.ho_ten_chu_ho);
    const ids = doiTen.map((h) => h.id);
    const tenMoi = doiTen.map((h) => chuanHoaHoTen(h.ho_ten_chu_ho));
    const kq = await tx.unsafe(
      `with moi as (select * from unnest($1::uuid[], $2::text[]) as x(id, ten)),
            truoc as (select id, dia_ban, ho_ten_chu_ho, dia_chi from qlld.ho),
            sau as (
              update qlld.ho h set ho_ten_chu_ho = coalesce(m.ten, h.ho_ten_chu_ho), dia_chi = ${DIA_CHI}
              from truoc t left join moi m on m.id = t.id
              where h.id = t.id and (m.id is not null or h.dia_chi is distinct from ${DIA_CHI})
              returning h.id, h.dia_ban, h.ho_ten_chu_ho, h.dia_chi),
            nk as (
              insert into qlld.nhat_ky(nguoi_dung, hanh_dong, bang, ban_ghi, dia_ban, truoc, sau)
              select 'cong-cu-chuan-hoa', 'chuan_hoa', 'ho', s.id::text, s.dia_ban,
                     jsonb_build_object('ho_ten_chu_ho', t.ho_ten_chu_ho, 'dia_chi', t.dia_chi),
                     jsonb_build_object('ho_ten_chu_ho', s.ho_ten_chu_ho, 'dia_chi', s.dia_chi)
              from sau s join truoc t on t.id = s.id
              returning 1)
       select (select count(*)::int from sau) as so_ho,
              (select count(*)::int from sau s join truoc t on t.id = s.id
                where s.dia_chi is distinct from t.dia_chi) as so_dia_chi,
              (select count(*)::int from nk) as so_nhat_ky,
              (select count(*)::int from sau where dia_chi = '') as dia_chi_rong`,
      [ids, tenMoi],
    );
    const r = kq[0];
    console.log(
      `${ghi ? 'Đã chuẩn hoá' : 'CHẠY THỬ - sẽ chuẩn hoá'} ${r.so_ho}/${ds.length} hộ: họ tên ${doiTen.length}, ` +
        `địa chỉ ${r.so_dia_chi}; nhật ký ${r.so_nhat_ky} dòng; địa chỉ rỗng (thiếu danh mục) ${r.dia_chi_rong}.`,
    );
    if (r.dia_chi_rong > 0)
      throw new Error('có hộ không dựng được địa chỉ: kiểm danh mục địa bàn, ấp cũ');
    // Chạy thử: chạy đúng câu lệnh rồi hoàn tác, nên số đếm là số thật sẽ ghi.
    if (!ghi) throw new ChayThu();
  });
} catch (e) {
  if (!(e instanceof ChayThu)) {
    console.error(`LỖI, không ghi gì: ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
} finally {
  await sql.end();
}
