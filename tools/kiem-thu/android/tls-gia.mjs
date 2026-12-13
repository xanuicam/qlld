// TLS giả CHỈ để thử vỏ Android trên máy ảo: nhận HTTPS cho qlld.xanuicam.vn và id.xanuicam.vn
// (máy ảo trỏ hai tên này về 127.0.0.1 + adb reverse tcp:443), chuyển tiếp HTTP tới wrangler dev và IdP giả.
// Chứng chỉ do chuan-bi.sh sinh, CA chỉ cài tạm vào máy ảo. Chạy: node tls-gia.mjs <thư mục chứng chỉ> [cổng]
import { createServer } from 'node:https';
import { request } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const thuMuc = process.argv[2];
const cong = Number(process.argv[3] ?? 8443);
const dich = {
  'qlld.xanuicam.vn': 8787,
  'id.xanuicam.vn': 8788,
};

createServer(
  { key: readFileSync(join(thuMuc, 'may-chu.key')), cert: readFileSync(join(thuMuc, 'may-chu.crt')) },
  (req, res) => {
    const ten = (req.headers.host ?? '').split(':')[0];
    const congDich = dich[ten];
    if (!congDich) return res.writeHead(421).end();
    const yc = request(
      // Giữ nguyên Host để Worker thấy đúng nguồn gốc https://qlld.xanuicam.vn.
      { host: '127.0.0.1', port: congDich, method: req.method, path: req.url, headers: req.headers },
      (tl) => {
        res.writeHead(tl.statusCode ?? 502, tl.headers);
        tl.pipe(res);
      },
    );
    yc.on('error', () => res.headersSent || res.writeHead(502).end());
    req.pipe(yc);
    console.log(req.method, ten, req.url);
  },
).listen(cong, '127.0.0.1', () => console.log(`TLS giả tại 127.0.0.1:${cong}`));
