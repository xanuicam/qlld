// Gộp mọi migration thành MỘT khối SQL để dán vào Supabase › SQL Editor (chạy bằng vai trò quản trị của Supabase).
// Không chứa bí mật. Dùng: node tools/trien-khai/gop-migration.mjs [--tu NNNN] > ~/qlld-migration.sql
// Không có --tu: chỉ chạy một lần trên CSDL chưa có schema `qlld` (khối dừng ngay nếu schema đã tồn tại).
// Có --tu: chỉ các migration mới, trên CSDL đã có schema `qlld`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const thuMuc = join(import.meta.dirname, '..', '..', 'packages', 'db', 'src', 'migrations');
// `--tu NNNN`: chỉ gộp migration từ số NNNN trở đi, cho CSDL đã có schema `qlld` (migration đó phải chạy lại được).
const viTri = process.argv.indexOf('--tu');
const tu = viTri > 0 ? process.argv[viTri + 1] : null;
if (tu !== null && !/^\d{4}$/.test(tu ?? '')) {
  console.error('Cách dùng: node tools/trien-khai/gop-migration.mjs [--tu NNNN]');
  process.exit(2);
}
const tep = readdirSync(thuMuc)
  .filter((t) => /^\d{4}_.*\.sql$/.test(t) && (tu === null || t.slice(0, 4) >= tu))
  .sort();
if (tep.length === 0) {
  console.error(`Không có migration nào từ ${tu}.`);
  process.exit(1);
}

let sql = `-- qlld: ${tep.length} migration (${tep.join(', ')})\nbegin;\n`;
sql +=
  tu === null
    ? `do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'qlld') then
    raise exception 'Schema qlld da ton tai: khong chay lai migration tu dau';
  end if;
end $$;\n`
    : `do $$ begin
  if not exists (select 1 from pg_namespace where nspname = 'qlld') then
    raise exception 'Chua co schema qlld: chay khoi day du (khong --tu) truoc';
  end if;
end $$;\n`;
for (const t of tep) sql += `\n-- ===== ${t} =====\n${readFileSync(join(thuMuc, t), 'utf8')}\n`;
sql += '\ncommit;\n';
process.stdout.write(sql);
