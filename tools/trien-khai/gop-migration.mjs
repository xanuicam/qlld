// Gộp mọi migration thành MỘT khối SQL để dán vào Supabase › SQL Editor (chạy bằng vai trò quản trị của Supabase).
// Không chứa bí mật. Dùng: node tools/trien-khai/gop-migration.mjs > /tmp/qlld-migration.sql
// Chỉ chạy một lần trên CSDL chưa có schema `qlld`: khối dừng ngay nếu schema đã tồn tại.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const thuMuc = join(import.meta.dirname, '..', '..', 'packages', 'db', 'src', 'migrations');
const tep = readdirSync(thuMuc)
  .filter((t) => /^\d{4}_.*\.sql$/.test(t))
  .sort();

let sql = `-- qlld: ${tep.length} migration (${tep.join(', ')})\nbegin;\n`;
sql += `do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'qlld') then
    raise exception 'Schema qlld da ton tai: khong chay lai migration tu dau';
  end if;
end $$;\n`;
for (const t of tep) sql += `\n-- ===== ${t} =====\n${readFileSync(join(thuMuc, t), 'utf8')}\n`;
sql += '\ncommit;\n';
process.stdout.write(sql);
