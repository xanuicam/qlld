// Hệ này đã dừng: dữ liệu chuyển sang `dancu` ngày 02/01/2027. Đặt biến CHUYEN_HUONG thì mọi lượt mở trang sang hệ mới, còn
// API trả 410 để thao tác ghi không bị chuyển tiếp âm thầm. Mở lại: docs/DA-DUNG.md.
// 302 chứ không 301: trình duyệt nhớ 301 vô thời hạn, lùi lại là không ai thấy.

// Service worker cũ giữ vỏ ứng dụng trên máy người dùng. Bản này xoá vỏ rồi tự gỡ; không đụng IndexedDB (thao tác ngoại tuyến).
export const SW_TU_GO = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ds) => Promise.all(ds.filter((k) => k.startsWith('qlld-vo-')).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister()),
  );
});
`;

const tra = (noiDung: string | null, status: number, them: Record<string, string>): Response =>
  new Response(noiDung, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
      ...them,
    },
  });

export function traLoiDaDung(req: Request, dich: string): Response {
  const { pathname } = new URL(req.url);
  const doc = req.method === 'GET' || req.method === 'HEAD';
  if (doc && pathname === '/sw.js') {
    return tra(SW_TU_GO, 200, { 'content-type': 'text/javascript; charset=utf-8' });
  }
  // Trang đang mở thấy mã bản dựng khác thì bắt tải lại (ADR-0010), lần tải đó sang hệ mới.
  if (doc && pathname === '/phien-ban.json') {
    return tra('{"giao_dien":"da-dung"}', 200, { 'content-type': 'application/json' });
  }
  if (doc && (!pathname.startsWith('/api/') || pathname.startsWith('/api/dang-nhap'))) {
    return tra(null, 302, { location: dich });
  }
  return tra('{"loi":"da_dung"}', 410, { 'content-type': 'application/json' });
}
