import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Sinh out/sw.js từ sw/sw.template.js: danh sách tệp vỏ ứng dụng + phiên bản = băm nội dung (đổi bản => cache mới).
// /index.html: Cloudflare Assets chuyển hướng về '/', mà trình duyệt từ chối phản hồi đã chuyển hướng cho điều hướng.
const KHONG_LUU = new Set([
  '/sw.js',
  '/index.html',
  '/_headers',
  '/gioi-thieu.json',
  '/webview-cu.html',
  '/mat-mang.html',
  '/tai-ung-dung.html',
]);

function duyet(thuMuc: string): string[] {
  return readdirSync(thuMuc).flatMap((t) => {
    const d = join(thuMuc, t);
    return statSync(d).isDirectory() ? duyet(d) : [d];
  });
}

function serviceWorker(): Plugin {
  let outDir = 'out';
  return {
    name: 'qlld-service-worker',
    apply: 'build',
    configResolved(c) {
      outDir = join(c.root, c.build.outDir);
    },
    closeBundle() {
      const tep = duyet(outDir)
        .map((d) => '/' + relative(outDir, d).split(sep).join('/'))
        .filter((u) => !KHONG_LUU.has(u) && !u.endsWith('.map'));
      const bam = createHash('sha256');
      for (const u of tep.slice().sort()) bam.update(u).update(readFileSync(join(outDir, u)));
      const mau = readFileSync(join(import.meta.dirname, 'sw', 'sw.template.js'), 'utf8');
      writeFileSync(
        join(outDir, 'sw.js'),
        mau
          .replace('__PHIEN_BAN__', bam.digest('hex').slice(0, 12))
          .replace('__DANH_SACH__', JSON.stringify(['/'].concat(tep))),
      );
    },
  };
}

// Ghi rõ đích build (= mặc định 'baseline-widely-available' của Vite 8): vỏ Android chặn WebView thấp hơn
// bằng android.minWebViewVersion trong apps/android/capacitor.config.json. Đổi đích thì đổi cả hai.
const DICH_BUILD = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];

// Phiên bản giao diện hiện ở màn Giới thiệu: số phiên bản gói + mã commit khi build trên CI.
const goi = JSON.parse(readFileSync(join(import.meta.dirname, 'package.json'), 'utf8')) as {
  version: string;
};
const PHIEN_BAN_GIAO_DIEN = [goi.version, process.env.GITHUB_SHA?.slice(0, 7)]
  .filter(Boolean)
  .join(' · ');

export default defineConfig({
  plugins: [react(), serviceWorker()],
  define: { __PHIEN_BAN_GIAO_DIEN__: JSON.stringify(PHIEN_BAN_GIAO_DIEN) },
  build: { outDir: 'out', target: DICH_BUILD },
});
