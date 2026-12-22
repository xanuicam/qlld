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
      // giao_dien = tệp JS vào (+ tệp CSS) trong index.html: tên có băm nội dung, nên chỉ đổi khi giao diện thật sự đổi.
      // Cùng cách ghép với maTuScript() ở src/giao-dien/cap-nhat.ts.
      const html = readFileSync(join(outDir, 'index.html'), 'utf8');
      const js = /<script type="module"[^>]*\ssrc="(\/assets\/[\w.-]+\.js)"/.exec(html)?.[1];
      if (!js) throw new Error('không thấy tệp JS vào trong out/index.html');
      const css = Array.from(
        html.matchAll(/<link rel="stylesheet"[^>]*\shref="(\/assets\/[\w.-]+\.css)"/g),
        (m) => m[1],
      );
      const vao = [js, ...css].join(' ');
      writeFileSync(
        join(outDir, 'phien-ban.json'),
        JSON.stringify({ giao_dien: vao, android: banPhatHanhAndroid() }) + '\n',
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

// Phiên bản giao diện hiện ở màn Giới thiệu: số phiên bản gói (màn đó ghép thêm băm của tệp JS vào). Không nhúng mã commit:
// gói JS sẽ đổi băm sau mọi commit, mất cache `immutable` và bắt mọi người tải lại dù giao diện không đổi (ADR-0010).
const goi = JSON.parse(readFileSync(join(import.meta.dirname, 'package.json'), 'utf8')) as {
  version: string;
};
const PHIEN_BAN_GIAO_DIEN = goi.version;

// APK mới nhất ĐÃ có trên trang phát hành: tools/android/phat-hanh-apk.sh ghi tệp này sau khi tải APK lên (không đọc
// build.gradle: số phiên bản ở đó đổi trước khi APK có trên trang phát hành, người dùng sẽ bị bắt tải bản chưa có).
// Rào chắn: bản kê sai thì máy đã cài bản mới vẫn bị chặn mãi (mã quá lớn) hoặc nút tải trỏ tới 404 (tên sai) ⇒ dừng build.
function banPhatHanhAndroid(): { ma: number; ten: string } {
  const b = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', 'android', 'ban-phat-hanh.json'), 'utf8'),
  ) as { ma: unknown; ten: unknown };
  const m = typeof b.ten === 'string' ? /^(\d{2})\.(\d{1,2})\.(\d{4})$/.exec(b.ten) : null;
  if (!Number.isInteger(b.ma) || !m) {
    throw new Error(
      'apps/android/ban-phat-hanh.json sai định dạng (cần "ma": số, "ten": "YY.M.DDNN")',
    );
  }
  // versionCode = YY MM DDNN (26.12.1601 ⇒ 26121601), như tools/android/phat-hanh-apk.sh.
  const maTuTen = Number(m[1]) * 1_000_000 + Number(m[2]) * 10_000 + Number(m[3]);
  if (b.ma !== maTuTen)
    throw new Error(`ban-phat-hanh.json: mã ${String(b.ma)} không khớp tên ${b.ten}`);
  const gradle = readFileSync(
    join(import.meta.dirname, '..', 'android', 'android', 'app', 'build.gradle'),
    'utf8',
  );
  const maGradle = Number(/^\s*versionCode\s+(\d+)/m.exec(gradle)?.[1]);
  if (!(maGradle >= maTuTen)) {
    throw new Error(
      `ban-phat-hanh.json: mã ${maTuTen} lớn hơn versionCode ${maGradle} của build.gradle`,
    );
  }
  return { ma: maTuTen, ten: b.ten as string };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  define: {
    __PHIEN_BAN_GIAO_DIEN__: JSON.stringify(PHIEN_BAN_GIAO_DIEN),
  },
  build: { outDir: 'out', target: DICH_BUILD },
});
