import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const CONG_CU = join(import.meta.dirname, 'quet-du-lieu-ca-nhan.mjs');
// Chạy trong hook git thì GIT_DIR trỏ về repo thật: phải bỏ để không ghi nhầm vào đó.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

let kho;
const git = (...a) => execFileSync('git', ['-C', kho, ...a], { env, stdio: 'pipe' });
const ghi = (ten, nd) => {
  writeFileSync(join(kho, ten), nd);
  git('add', '-A');
  git('commit', '-qm', 'thu');
};
const quet = () => spawnSync('node', [CONG_CU], { cwd: kho, env, encoding: 'utf8' });

describe('cổng quét dữ liệu cá nhân', () => {
  beforeEach(() => {
    kho = mkdtempSync(join(tmpdir(), 'qlld-quet-'));
    git('init', '-q');
    git('config', 'user.name', 'thu');
    git('config', 'user.email', 'thu@example.invalid');
    git('config', 'commit.gpgsign', 'false');
    git('config', 'core.hooksPath', '/dev/null');
  });
  afterEach(() => rmSync(kho, { recursive: true, force: true }));

  it('kho sạch thì qua, kể cả tên tệp có dấu', () => {
    ghi('ghi chú.txt', 'không có gì');
    expect(quet().status).toBe(0);
  });
  it('chặn số định danh khi symlink được thay bằng tệp thường', () => {
    symlinkSync('dich', join(kho, 'a.txt'));
    ghi('khac.txt', 'x');
    rmSync(join(kho, 'a.txt'));
    ghi('a.txt', '0' + '12345678901');
    expect(quet().status).toBe(1);
  });
  it('chặn tệp cấm có tên tiếng Việt', () => {
    ghi('danh sách hộ.xlsx', 'x');
    expect(quet().status).toBe(1);
  });
  it('chặn số định danh trong tệp tên tiếng Việt, không in giá trị', () => {
    const so = '0' + '12345678901';
    ghi('ghi chú.txt', `so ${so}`);
    const r = quet();
    expect(r.status).toBe(1);
    expect(r.stdout + r.stderr).not.toContain(so);
  });
});
