// Chặn dữ liệu cá nhân/khoá lọt vào Git (Luật BVDLCN 91/2025/QH15, NĐ 13/2023).
// Quét TOÀN BỘ lịch sử: tên tệp bị cấm + mẫu nội dung giống số định danh/khoá riêng.
// Chỉ in đường dẫn + commit, KHÔNG in nội dung khớp (Zero Secret Exposure).
import { execFileSync } from 'node:child_process';

const git = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

const TEN_CAM =
  /\.(xlsx|xls|csv|dump|bak|jks|keystore|pem|key|p12|pfx)$|\.sql\.gz$|(^|\/)\.env(\.|$)|(^|\/)(data|du-lieu-that)\//i;
const TEN_CHO_PHEP = /(^|\/)\.env\.example$/;
// Số định danh cá nhân 12 chữ số đứng riêng; khoá riêng PEM.
const NOI_DUNG_CAM = [
  /(^|[^0-9])0[0-9]{2}[0-9]{9}([^0-9]|$)/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];
// Tệp tự mô tả mẫu cấm thì bỏ qua.
const BO_QUA = /^(tools\/bao-mat\/|docs\/|\.github\/)/;
const NHI_PHAN = /\.(png|jpe?g|webp|ico|woff2?|lock)$|package-lock\.json$/;

// Luôn dùng -z: thiếu nó git bọc tên có dấu trong ngoặc kép và mã hoá, nên mẫu tên cấm không khớp.
const tachTen = (s) => s.split('\0').filter(Boolean);

const loi = new Set();
const commits = git(['rev-list', '--all']).split('\n').filter(Boolean);
for (const c of commits) {
  const ngan = c.slice(0, 8);
  for (const f of tachTen(git(['ls-tree', '-r', '-z', '--name-only', c]))) {
    if (TEN_CAM.test(f) && !TEN_CHO_PHEP.test(f)) loi.add(`tên tệp cấm: ${f} @ ${ngan}`);
  }
  // -m và T (đổi symlink thành tệp): xét cả nội dung chỉ xuất hiện trong commit gộp.
  const doi = tachTen(
    git([
      'diff-tree',
      '-m',
      '-z',
      '--root',
      '-r',
      '--no-commit-id',
      '--name-only',
      '--diff-filter=AMT',
      c,
    ]),
  );
  for (const f of doi) {
    if (BO_QUA.test(f) || NHI_PHAN.test(f)) continue;
    let nd;
    try {
      nd = git(['show', `${c}:${f}`]);
    } catch {
      loi.add(`không đọc được để quét: ${f} @ ${ngan}`); // không quét được thì không được coi là sạch
      continue;
    }
    if (NOI_DUNG_CAM.some((re) => re.test(nd)))
      loi.add(`nội dung nghi dữ liệu cá nhân/khoá: ${f} @ ${ngan}`);
  }
}
if (loi.size > 0) {
  console.error(`::error::Phát hiện ${loi.size} mục (không in nội dung):`);
  for (const l of loi) console.error(' - ' + l);
  process.exit(1);
}
console.log(`Sạch: ${commits.length} commit, không có tệp/nội dung cấm.`);
