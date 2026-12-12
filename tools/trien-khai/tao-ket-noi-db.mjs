// Sinh mật khẩu cho vai trò `qlld_app` và chuỗi kết nối DATABASE_URL, KHÔNG in giá trị ra màn hình.
// Dùng: node tools/trien-khai/tao-ket-noi-db.mjs <project_ref> <may_pooler>
//   vd.  node tools/trien-khai/tao-ket-noi-db.mjs abcdefghijklmnop aws-0-ap-southeast-1.pooler.supabase.com
// Ghi hai tệp quyền 600:
//   ~/.config/tsumind/qlld-supabase.env         DATABASE_URL=... (pooler giao dịch, cổng 6543) - giữ lại
//   ~/.config/tsumind/qlld-dat-mat-khau.sql     câu ALTER ROLE để dán vào SQL Editor - XOÁ ngay sau khi chạy
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [ref, may] = process.argv.slice(2);
if (!/^[a-z0-9]{10,40}$/.test(ref ?? '') || !/^[a-z0-9.-]+\.supabase\.com$/.test(may ?? '')) {
  console.error(
    'Cách dùng: node tools/trien-khai/tao-ket-noi-db.mjs <project_ref> <may_pooler>.supabase.com',
  );
  process.exit(2);
}
const thuMuc = join(homedir(), '.config', 'tsumind');
const tepEnv = join(thuMuc, 'qlld-supabase.env');
const tepSql = join(thuMuc, 'qlld-dat-mat-khau.sql');
if (existsSync(tepEnv)) {
  console.error(`${tepEnv} đã có: không ghi đè. Muốn đổi mật khẩu thì xoá tệp đó trước.`);
  process.exit(1);
}
mkdirSync(thuMuc, { recursive: true, mode: 0o700 });
// Chỉ chữ và số: không cần mã hoá khi đặt vào URL hay vào chuỗi SQL.
const mk = randomBytes(32).toString('base64url').replace(/[-_]/g, '').slice(0, 40);
const url = `postgresql://qlld_app.${ref}:${mk}@${may}:6543/postgres`;
writeFileSync(tepEnv, `DATABASE_URL=${url}\n`, { mode: 0o600 });
writeFileSync(tepSql, `alter role qlld_app login password '${mk}';\n`, { mode: 0o600 });
console.log(`Đã ghi ${tepEnv} và ${tepSql} (quyền 600, không in giá trị).`);
console.log(
  'Mở tệp .sql bằng trình soạn thảo, chép vào Supabase › SQL Editor, chạy, rồi xoá tệp .sql.',
);
