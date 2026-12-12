// Service worker của qlld. Bản thật được sinh lúc build (danh sách tệp + phiên bản) bởi plugin trong vite.config.ts.
// Nguyên tắc: CHỈ lưu vỏ ứng dụng tĩnh. TUYỆT ĐỐI không chặn hay lưu /api/* (dữ liệu cá nhân, phiên, CSRF).
const PHIEN_BAN = '__PHIEN_BAN__';
const KHO = 'qlld-vo-' + PHIEN_BAN;
const VO_UNG_DUNG = __DANH_SACH__;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(KHO)
      .then((c) => c.addAll(VO_UNG_DUNG))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ds) =>
        Promise.all(
          ds.filter((k) => k.startsWith('qlld-vo-') && k !== KHO).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (u.pathname.startsWith('/api/')) return; // luôn đi thẳng mạng, không lưu
  if (r.mode === 'navigate') {
    // Mạng trước để luôn lấy bản mới; mất mạng thì dùng vỏ đã lưu (SPA).
    e.respondWith(fetch(r).catch(() => caches.match('/index.html')));
    return;
  }
  if (VO_UNG_DUNG.includes(u.pathname)) {
    e.respondWith(caches.match(r).then((c) => c || fetch(r)));
  }
});
