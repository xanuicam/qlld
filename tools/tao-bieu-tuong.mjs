// Sinh biểu tượng PNG tạm cho PWA/Android từ hình học của logo (không phụ thuộc thư viện ảnh).
// Dùng: node tools/tao-bieu-tuong.mjs  -> apps/web/public/icons/*.png
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const NEN = [0x0b, 0x5c, 0xab];
const TRANG = [0xff, 0xff, 0xff];
const VANG = [0xf5, 0xa6, 0x23];

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(tp, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(tp), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Hình trong hệ toạ độ 96x96 như logo.svg; anh = tỉ lệ thu nhỏ để chừa lề an toàn cho biểu tượng maskable.
function ve(kichThuoc, { bo = true, anh = 1, tron = false, trongSuot = false } = {}) {
  const px = Buffer.alloc(kichThuoc * kichThuoc * 4);
  const tl = 96 / kichThuoc;
  // Thuật toán tia: điểm (x, y) có nằm trong đa giác P không.
  const trongDaGiac = (x, y, P) => {
    let trong = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i];
      const [xj, yj] = P[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) trong = !trong;
    }
    return trong;
  };
  const NUI = [
    [10, 70],
    [36, 34],
    [50, 52],
    [62, 38],
    [86, 70],
  ];
  for (let py = 0; py < kichThuoc; py++) {
    for (let pxx = 0; pxx < kichThuoc; pxx++) {
      let x = (pxx + 0.5) * tl;
      let y = (py + 0.5) * tl;
      // bo góc 20/96 cho biểu tượng thường; maskable để tràn viền (HĐH tự cắt)
      let trongNen = true;
      if (tron) {
        trongNen = (x - 48) ** 2 + (y - 48) ** 2 <= 48 * 48;
      } else if (bo) {
        const r = 20;
        const cx = Math.min(Math.max(x, r), 96 - r);
        const cy = Math.min(Math.max(y, r), 96 - r);
        trongNen = (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
      }
      let mau = null;
      if (trongNen && !trongSuot) mau = NEN;
      // co hình quanh tâm theo `anh`
      x = 48 + (x - 48) / anh;
      y = 48 + (y - 48) / anh;
      if (trongNen && trongDaGiac(x, y, NUI)) mau = TRANG;
      if (trongNen && (x - 68) ** 2 + (y - 24) ** 2 <= 64) mau = VANG;
      const o = (py * kichThuoc + pxx) * 4;
      if (mau) px.set([...mau, 255], o);
    }
  }
  return png(kichThuoc, kichThuoc, px);
}

const dir = join(import.meta.dirname, '..', 'apps', 'web', 'public', 'icons');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'icon-192.png'), ve(192));
writeFileSync(join(dir, 'icon-512.png'), ve(512));
writeFileSync(join(dir, 'icon-maskable-512.png'), ve(512, { bo: false, anh: 0.7 }));
writeFileSync(join(dir, 'apple-touch-icon.png'), ve(180, { bo: false }));
// Biểu tượng Android (nếu đã có dự án native): thường, tròn và lớp nổi của icon adaptive
// (màu nền đặt ở values/ic_launcher_background.xml).
const res = join(
  import.meta.dirname,
  '..',
  'apps',
  'android',
  'android',
  'app',
  'src',
  'main',
  'res',
);
if (existsSync(res)) {
  const mat = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(mat)) {
    const thuMuc = join(res, `mipmap-${d}`);
    mkdirSync(thuMuc, { recursive: true });
    writeFileSync(join(thuMuc, 'ic_launcher.png'), ve(Math.round(48 * k)));
    writeFileSync(join(thuMuc, 'ic_launcher_round.png'), ve(Math.round(48 * k), { tron: true }));
    writeFileSync(
      join(thuMuc, 'ic_launcher_foreground.png'),
      ve(Math.round(108 * k), { bo: false, anh: 0.6, trongSuot: true }),
    );
  }
  console.log('Đã tạo biểu tượng Android trong', res);
}
console.log('Đã tạo biểu tượng trong', dir);
