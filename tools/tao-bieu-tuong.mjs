// Sinh biểu tượng web/PWA/Android từ logo UBND xã Núi Cấm (tools/nhan-dien/logo-ubnd-nui-cam-1024.png, chép nguyên
// từ repo ubnd, assets/brand/source/logo-master.png: ảnh gốc duy nhất của bộ nhận diện các trang của xã).
// Đổi logo: chép lại tệp đó rồi chạy lại. Cần sharp (không là phụ thuộc của repo):
//   SHARP_TU=<package.json của một dự án có sharp> node tools/tao-bieu-tuong.mjs
import { createRequire } from 'node:module';
const sharp = createRequire(process.env.SHARP_TU ?? import.meta.url)('sharp');
const Q = new URL('..', import.meta.url).pathname;
const GOC = `${Q}tools/nhan-dien/logo-ubnd-nui-cam-1024.png`;
const W = `${Q}apps/web/public`;
const R = `${Q}apps/android/android/app/src/main/res`;
const TRANG = { r: 255, g: 255, b: 255, alpha: 1 };
const TRONG = { r: 0, g: 0, b: 0, alpha: 0 };
// Logo chiếm `ti_le` cạnh khung `co`, căn giữa trên nền `nen`.
async function ve(co, ti_le, nen, ra) {
  const n = Math.round(co * ti_le);
  const logo = await sharp(GOC)
    .resize(n, n, { fit: 'contain', background: TRONG })
    .png()
    .toBuffer();
  await sharp({ create: { width: co, height: co, channels: 4, background: nen } })
    .composite([{ input: logo, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(ra);
}

await ve(512, 1, TRONG, `${W}/logo.png`);
await ve(32, 1, TRONG, `${W}/favicon-32.png`);
await ve(192, 0.86, TRANG, `${W}/icons/icon-192.png`);
await ve(512, 0.86, TRANG, `${W}/icons/icon-512.png`);
await ve(512, 0.62, TRANG, `${W}/icons/icon-maskable-512.png`); // vùng an toàn 80%
await ve(180, 0.86, TRANG, `${W}/icons/apple-touch-icon.png`);

// Android: mdpi 48 (legacy), 108 (adaptive foreground, logo trong vùng an toàn 66/108).
const MAT_DO = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [ten, k] of Object.entries(MAT_DO)) {
  await ve(Math.round(108 * k), 0.6, TRONG, `${R}/mipmap-${ten}/ic_launcher_foreground.png`);
  await ve(Math.round(48 * k), 0.84, TRANG, `${R}/mipmap-${ten}/ic_launcher.png`);
  const co = Math.round(48 * k);
  const tron = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${co}" height="${co}"><circle cx="${co / 2}" cy="${co / 2}" r="${co / 2}" fill="#fff"/></svg>`,
  );
  const logo = await sharp(GOC)
    .resize(Math.round(co * 0.68), Math.round(co * 0.68), { fit: 'contain', background: TRONG })
    .png()
    .toBuffer();
  await sharp(tron)
    .composite([{ input: logo, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(`${R}/mipmap-${ten}/ic_launcher_round.png`);
}
console.log('xong');
