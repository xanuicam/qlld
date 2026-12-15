// Giới hạn vị trí (ADR-0005) trên Chromium thật với Worker + Postgres cục bộ và ranh giới BỊA. Cách dựng: docs/KIEM-THU.md.
import { createRequire } from 'node:module';

const { chromium } = createRequire(process.env.PLAYWRIGHT_TU ?? import.meta.url)('playwright');
const G = process.env.QLLD_GOC ?? 'http://localhost:8787';
if (!['localhost', '127.0.0.1'].includes(new URL(G).hostname))
  throw new Error('Kịch bản này tạo dữ liệu: chỉ chạy với máy chủ cục bộ.');
const TRONG = { latitude: 5.05, longitude: 100.05, accuracy: 20 };
const NGOAI = { latitude: 5.5, longitude: 100.5, accuracy: 20 };

const b = await chromium.launch({ headless: true });
let hong = 0;
async function buoc(ten, fn) {
  try {
    await fn();
    console.log('OK  ', ten);
  } catch (e) {
    hong++;
    console.log('HONG', ten, e.message.split('\n').slice(0, 3).join(' | '));
  }
}
async function mo(geolocation, permissions = ['geolocation']) {
  const ctx = await b.newContext({ locale: 'vi-VN', permissions, geolocation });
  const p = await ctx.newPage();
  p.setDefaultTimeout(20_000);
  p.on('dialog', (d) => d.accept());
  await p.goto(G + '/');
  await p.getByRole('button', { name: 'Đăng xuất' }).waitFor();
  return { ctx, p };
}
const thanh = (p) => p.locator('aside.vi-tri');
const menu = (p, t) => p.locator('nav.menu').getByRole('button', { name: t, exact: true }).click();

await buoc(
  'ngoài xã: báo đúng, không có dữ liệu; về trong xã bấm Thử lại thì dùng được',
  async () => {
    const { ctx, p } = await mo(NGOAI);
    await thanh(p).getByText('ngoài ranh giới xã').waitFor();
    const r = await p.evaluate(() => fetch('/api/ho').then((x) => x.status));
    if (r !== 428) throw new Error(`gọi thẳng không kèm vị trí: ${r}`);
    if (process.env.QLLD_ANH)
      await p.screenshot({ path: `${process.env.QLLD_ANH}/vi-tri-ngoai.png` });
    await ctx.setGeolocation(TRONG);
    await thanh(p).getByRole('button', { name: 'Thử lại' }).click();
    await thanh(p).waitFor({ state: 'detached' });
    await menu(p, 'Hộ gia đình');
    await p.locator('table').filter({ visible: true }).first().waitFor();
    await ctx.close();
  },
);

await buoc('từ chối quyền: hướng dẫn bật lại; vẫn đăng xuất được', async () => {
  const { ctx, p } = await mo(undefined, []);
  await thanh(p).getByText('chặn quyền vị trí').waitFor();
  if (process.env.QLLD_ANH) await p.screenshot({ path: `${process.env.QLLD_ANH}/vi-tri-chan.png` });
  await p.getByRole('button', { name: 'Đăng xuất' }).click();
  await p.getByRole('heading', { name: 'Đã đăng xuất' }).waitFor();
  await ctx.close();
});

await buoc('nhập ngoại tuyến trong xã, đồng bộ khi đã ra ngoài xã: vẫn được nhận', async () => {
  const { ctx, p } = await mo(TRONG);
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await menu(p, 'Hộ gia đình');
  await p.getByRole('button', { name: 'Thêm hộ', exact: true }).click();
  await p.getByText('Thêm hộ gia đình').filter({ visible: true }).first().waitFor();
  await p.waitForTimeout(800);
  await ctx.setOffline(true);
  await p
    .getByLabel(/Mã hộ/)
    .filter({ visible: true })
    .first()
    .fill('V' + Date.now().toString().slice(-6));
  await p
    .getByLabel(/chủ hộ/i)
    .filter({ visible: true })
    .first()
    .fill('Hộ thử vị trí');
  await p.getByRole('button', { name: /Lưu/ }).filter({ visible: true }).first().click();
  await p.getByText(/đã lưu tạm/).waitFor();
  await ctx.setGeolocation(NGOAI);
  const gui = p.waitForResponse(
    (r) => r.url().endsWith('/api/ho') && r.request().method() === 'POST',
  );
  await ctx.setOffline(false);
  const r = await gui;
  if (r.status() !== 201) throw new Error(`máy chủ trả ${r.status()}`);
  await ctx.close();
});

await b.close();
console.log(hong ? `${hong} bước hỏng` : 'Tất cả đạt');
process.exit(hong ? 1 : 0);
