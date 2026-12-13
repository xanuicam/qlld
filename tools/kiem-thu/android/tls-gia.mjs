// TLS giả CHỈ để thử vỏ Android trên máy ảo: nhận HTTPS cho qlld.xanuicam.vn và id.xanuicam.vn
// (máy ảo trỏ hai tên này về 127.0.0.1 + adb reverse tcp:443), chuyển tiếp HTTP tới wrangler dev và IdP giả.
// Chứng chỉ do may-ao.sh chung-chi sinh, CA chỉ cài tạm vào máy ảo. Chạy: node tls-gia.mjs <thư mục chứng chỉ> [cổng]
import { createServer } from 'node:https';
import { request } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const thuMuc = process.argv[2];
const cong = Number(process.argv[3] ?? 8443);
// THU_TRANG=1: phục vụ trang-thu.html thay cho "/" (WebView cũ không chạy được ứng dụng thật), và một tệp
// tải về ở id.xanuicam.vn để thử vỏ từ chối tải tệp từ máy chủ khác.
const THU_TRANG = process.env.THU_TRANG === '1';
const day = dirname(fileURLToPath(import.meta.url));
const TINH = {
  'qlld.xanuicam.vn /': ['trang-thu.html', 'text/html; charset=utf-8'],
  'qlld.xanuicam.vn /__thu-android.js': ['trang-thu.js', 'text/javascript; charset=utf-8'],
};
const dich = {
  'qlld.xanuicam.vn': 8787,
  'id.xanuicam.vn': 8788,
};

createServer(
  {
    key: readFileSync(join(thuMuc, 'may-chu.key')),
    cert: readFileSync(join(thuMuc, 'may-chu.crt')),
  },
  (req, res) => {
    const ten = (req.headers.host ?? '').split(':')[0];
    const congDich = dich[ten];
    if (!congDich) return res.writeHead(421).end();
    const duong = (req.url ?? '/').split(/[?#]/)[0];
    const tinh = THU_TRANG && TINH[`${ten} ${duong}`];
    if (tinh) {
      console.log(req.method, ten, req.url, '(trang thử)');
      return res
        .writeHead(200, { 'content-type': tinh[1], 'cache-control': 'no-store' })
        .end(readFileSync(join(day, tinh[0])));
    }
    if (THU_TRANG && ten === 'id.xanuicam.vn' && duong === '/__tep.xlsx') {
      console.log(req.method, ten, req.url, 'cookie:', req.headers.cookie ? 'CÓ' : 'không');
      return res
        .writeHead(200, {
          'content-type': 'application/octet-stream',
          'content-disposition': 'attachment; filename="ngoai.xlsx"',
        })
        .end('x');
    }
    const yc = request(
      // Giữ nguyên Host để Worker thấy đúng nguồn gốc https://qlld.xanuicam.vn.
      {
        host: '127.0.0.1',
        port: congDich,
        method: req.method,
        path: req.url,
        headers: req.headers,
      },
      (tl) => {
        res.writeHead(tl.statusCode ?? 502, tl.headers);
        tl.pipe(res);
      },
    );
    yc.on('error', () => res.headersSent || res.writeHead(502).end());
    req.pipe(yc);
    console.log(req.method, ten, req.url, req.headers.cookie ? '(có cookie)' : '');
  },
).listen(cong, '127.0.0.1', () => console.log(`TLS giả tại 127.0.0.1:${cong}`));
