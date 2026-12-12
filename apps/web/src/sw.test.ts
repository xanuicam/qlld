import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Chạy template service worker trong môi trường giả lập để kiểm các quy tắc bảo mật/ngoại tuyến.
type Ev = {
  request: { method: string; url: string; mode?: string };
  respondWith: (p: unknown) => void;
};

function nap(danhSach: string[]) {
  const ma = readFileSync(join(import.meta.dirname, '..', 'sw', 'sw.template.js'), 'utf8')
    .replace('__PHIEN_BAN__', 'test')
    .replace('__DANH_SACH__', JSON.stringify(danhSach));
  const xuLy: Record<string, (e: unknown) => void> = {};
  const khoCache = new Map<string, Map<string, string>>();
  const self = {
    location: { origin: 'https://qlld.example.test' },
    addEventListener: (ten: string, fn: (e: unknown) => void) => (xuLy[ten] = fn),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
  };
  const caches = {
    open: async (ten: string) => {
      const m = khoCache.get(ten) ?? new Map<string, string>();
      khoCache.set(ten, m);
      return { addAll: async (ds: string[]) => ds.forEach((u) => m.set(u, 'noi-dung:' + u)) };
    },
    keys: async () => [...khoCache.keys()],
    delete: async (k: string) => khoCache.delete(k),
    match: async (r: string | { url: string }) => {
      const u = typeof r === 'string' ? r : new URL(r.url).pathname;
      for (const m of khoCache.values()) if (m.has(u)) return m.get(u);
      return undefined;
    },
  };
  const mang: { loi: boolean; goi: string[] } = { loi: false, goi: [] };
  const fetch = async (r: { url: string }) => {
    mang.goi.push(new URL(r.url).pathname);
    if (mang.loi) throw new TypeError('offline');
    return 'tu-mang:' + new URL(r.url).pathname;
  };
  new Function('self', 'caches', 'fetch', 'URL', ma)(self, caches, fetch, URL);
  const gui = async (url: string, method = 'GET', mode = 'cors') => {
    let da: Promise<unknown> | undefined;
    const e: Ev = {
      request: { method, url: 'https://qlld.example.test' + url, mode },
      respondWith: (p) => (da = p as Promise<unknown>),
    };
    xuLy['fetch']!(e);
    return da === undefined ? 'khong-chan' : await da;
  };
  return { xuLy, gui, mang, khoCache };
}

describe('service worker', () => {
  it('KHÔNG chặn/lưu /api/* và mọi yêu cầu không phải GET', async () => {
    const sw = nap(['/', '/index.html', '/assets/a.js']);
    expect(await sw.gui('/api/ho?x=1')).toBe('khong-chan');
    expect(await sw.gui('/api/toi')).toBe('khong-chan');
    expect(await sw.gui('/assets/a.js', 'POST')).toBe('khong-chan');
    expect(await sw.gui('/ngoai-danh-sach.png')).toBe('khong-chan');
  });

  it('cài đặt lưu vỏ ứng dụng, tệp tĩnh phục vụ từ cache', async () => {
    const sw = nap(['/', '/index.html', '/assets/a.js']);
    await new Promise<void>((ok) =>
      sw.xuLy['install']!({ waitUntil: (p: Promise<unknown>) => p.then(() => ok()) }),
    );
    expect(await sw.gui('/assets/a.js')).toBe('noi-dung:/assets/a.js');
    expect(sw.mang.goi).toEqual([]);
  });

  it('điều hướng: mạng trước; mất mạng thì trả vỏ SPA đã lưu', async () => {
    const sw = nap(['/', '/index.html']);
    await new Promise<void>((ok) =>
      sw.xuLy['install']!({ waitUntil: (p: Promise<unknown>) => p.then(() => ok()) }),
    );
    expect(await sw.gui('/danh-sach', 'GET', 'navigate')).toBe('tu-mang:/danh-sach');
    sw.mang.loi = true;
    expect(await sw.gui('/danh-sach', 'GET', 'navigate')).toBe('noi-dung:/index.html');
  });

  it('kích hoạt xoá cache của phiên bản cũ nhưng giữ cache lạ', async () => {
    const sw = nap(['/']);
    sw.khoCache.set('qlld-vo-cu', new Map());
    sw.khoCache.set('cache-khac', new Map());
    await new Promise<void>((ok) =>
      sw.xuLy['install']!({ waitUntil: (p: Promise<unknown>) => p.then(() => ok()) }),
    );
    await new Promise<void>((ok) =>
      sw.xuLy['activate']!({ waitUntil: (p: Promise<unknown>) => p.then(() => ok()) }),
    );
    expect([...sw.khoCache.keys()].sort()).toEqual(['cache-khac', 'qlld-vo-test']);
  });
});
