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
  '/phien-ban.json',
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
      // Bản kê bắt buộc cập nhật (ADR-0010): mã bản dựng của giao diện + APK mới nhất đã phát hành.
      writeFileSync(
        join(outDir, 'phien-ban.json'),
        JSON.stringify({ giao_dien: MA_BAN_DUNG, android: banPhatHanhAndroid() }) + '\n',
      );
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

// Mã bản dựng: commit trên CI; build cục bộ dùng dấu thời gian (mỗi lần build là một bản). Trang đang mở so mã của mình với
// /phien-ban.json để biết đã có bản mới.
const MA_BAN_DUNG = process.env.GITHUB_SHA?.slice(0, 12) ?? `cuc-bo-${Date.now().toString(36)}`;

// APK mới nhất ĐÃ có trên trang phát hành: tools/android/phat-hanh-apk.sh ghi tệp này sau khi tải APK lên (không đọc
// build.gradle: số phiên bản ở đó đổi trước khi APK có trên trang phát hành, người dùng sẽ bị bắt tải bản chưa có).
function banPhatHanhAndroid(): { ma: number; ten: string } {
  const b = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', 'android', 'ban-phat-hanh.json'), 'utf8'),
  ) as { ma: unknown; ten: unknown };
  if (!Number.isInteger(b.ma) || typeof b.ten !== 'string') {
    throw new Error('apps/android/ban-phat-hanh.json sai định dạng');
  }
  return { ma: b.ma as number, ten: b.ten };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  define: {
    __PHIEN_BAN_GIAO_DIEN__: JSON.stringify(PHIEN_BAN_GIAO_DIEN),
    __MA_BAN_DUNG__: JSON.stringify(MA_BAN_DUNG),
  },
  build: { outDir: 'out', target: DICH_BUILD },
});
