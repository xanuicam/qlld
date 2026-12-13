// IdP giả CHỈ để thử cục bộ (Phase 8): tự cấp mã + id_token ký ES256 cho một người dùng thử.
// Không dùng ở production, không chứa dữ liệu thật. Chạy: node tools/kiem-thu/idp-gia.mjs [cổng] [vai_tro] [dia_ban]
import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

const cong = Number(process.argv[2] ?? 8787 + 1);
const vaiTro = process.argv[3] ?? 'quan_ly';
const diaBan = process.argv[4] ?? 'AG/TB/NC';
// IDP_GOC: issuer khi IdP đứng sau TLS giả (thử vỏ Android, tools/kiem-thu/android/).
const goc = process.env.IDP_GOC ?? `http://127.0.0.1:${cong}`;
const { publicKey, privateKey } = await generateKeyPair('ES256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'dev', alg: 'ES256', use: 'sig' };
const dsMa = new Map();

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  if (u.pathname === '/authorize') {
    const ma = randomUUID();
    dsMa.set(ma, {
      nonce: u.searchParams.get('nonce'),
      thuThach: u.searchParams.get('code_challenge'),
      clientId: u.searchParams.get('client_id'),
    });
    const về = new URL(u.searchParams.get('redirect_uri'));
    về.searchParams.set('code', ma);
    về.searchParams.set('state', u.searchParams.get('state'));
    res.writeHead(302, { location: về.toString() }).end();
  } else if (u.pathname === '/token' && req.method === 'POST') {
    let tho = '';
    for await (const c of req) tho += c;
    const f = new URLSearchParams(tho);
    const m = dsMa.get(f.get('code'));
    dsMa.delete(f.get('code'));
    const thuThach = createHash('sha256')
      .update(f.get('code_verifier') ?? '')
      .digest('base64url');
    if (!m || m.thuThach !== thuThach) return res.writeHead(400).end('{"error":"invalid_grant"}');
    const idToken = await new SignJWT({
      nonce: m.nonce,
      qlld_vai_tro: vaiTro,
      qlld_dia_ban: diaBan,
    })
      .setProtectedHeader({ alg: 'ES256', kid: 'dev' })
      .setSubject('nguoi-dung-thu')
      .setIssuer(goc)
      .setAudience(m.clientId)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
    res
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ id_token: idToken }));
  } else if (u.pathname === '/.well-known/jwks.json') {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ keys: [jwk] }));
  } else res.writeHead(404).end();
}).listen(cong, '127.0.0.1', () => console.log(`IdP giả tại ${goc} (${vaiTro} @ ${diaBan})`));
