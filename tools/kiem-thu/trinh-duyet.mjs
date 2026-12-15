// Kiểm thử giao diện trên Chromium thật với Worker + Postgres cục bộ. Cách dựng: docs/KIEM-THU.md.
// Biến: PLAYWRIGHT_TU = tệp .js/.mjs của một gói có phụ thuộc `playwright`; QLLD_GOC = URL; QLLD_ANH = nơi lưu ảnh chụp.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(process.env.PLAYWRIGHT_TU ?? import.meta.url)('playwright');
const S = process.env.QLLD_ANH ?? join(tmpdir(), 'qlld-kiem-thu');
const G = process.env.QLLD_GOC ?? 'http://localhost:8787';
if (!['localhost', '127.0.0.1'].includes(new URL(G).hostname))
  throw new Error('Kịch bản này TẠO, XOÁ và SÁP NHẬP dữ liệu: chỉ chạy với máy chủ cục bộ.');
mkdirSync(S, { recursive: true });
const b = await chromium.launch({ headless: true });
const ctx = await b.newContext({
  locale: 'vi-VN',
  permissions: ['geolocation'],
  geolocation: { latitude: 5.05, longitude: 100.05, accuracy: 20 },
  viewport: { width: 1280, height: 900 },
});
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
const loi = [];
p.on('console', (m) => m.type() === 'error' && loi.push(m.text().slice(0, 200)));
p.on('pageerror', (e) => loi.push('PAGEERROR ' + e.message));
p.on('dialog', (d) => d.accept());
let hong = 0;
const buoc = async (ten, fn) => {
  try {
    const r = await fn();
    console.log('OK  ', ten, r ?? '');
  } catch (e) {
    hong++;
    await ctx.setOffline(false);
    console.log('HONG', ten, e.message.split('\n').slice(0, 3).join(' | '));
    await p.screenshot({ path: `${S}/hong-${hong}.png` });
  }
};
const menu = (t) => p.locator('nav.menu').getByRole('button', { name: t, exact: true }).click();
const co = (t) => p.getByText(t).first().waitFor({ timeout: 8000 });
const ma = 'E' + Date.now().toString().slice(-6);

await buoc('đăng nhập OIDC', async () => {
  await p.goto(G + '/');
  await p.getByRole('button', { name: 'Đăng xuất' }).waitFor({ timeout: 15000 });
  return p.url();
});
await buoc('đồng hồ nằm trong thẻ ở mọi cỡ', async () => {
  const t = [];
  for (const w of [360, 768, 1024, 1280, 1920, 2560]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(150);
    const d = await p.evaluate(() => {
      const g = document.querySelector('.gio');
      const r = document.createRange();
      r.selectNodeContents(g);
      return r.getBoundingClientRect().right - g.parentElement.getBoundingClientRect().right;
    });
    if (d > 0) t.push(w + ':' + d);
  }
  await p.setViewportSize({ width: 1280, height: 900 });
  if (t.length) throw new Error(t.join());
});
await p.screenshot({ path: `${S}/trang-chu.png`, fullPage: true });
for (const m of ['Hộ gia đình', 'Đối tượng', 'Kiểm tra dữ liệu lỗi', 'Báo cáo'])
  await buoc('mở ' + m, async () => {
    await menu(m);
    await p.waitForTimeout(700);
    const a = await p.getByRole('alert').allTextContents();
    if (a.some((x) => x.trim())) throw new Error(a.join());
    await p.screenshot({ path: `${S}/man-${m.replace(/\s/g, '_')}.png` });
  });
await buoc('service worker sẵn sàng', () =>
  p.evaluate(() => navigator.serviceWorker.ready.then(() => 'ready')),
);
await buoc('mở form thêm hộ', async () => {
  await menu('Hộ gia đình');
  await p.getByRole('button', { name: /Thêm/ }).first().click();
  await co('Thêm hộ gia đình');
  await p.waitForTimeout(600);
});
const dien = async (nhan, v) => p.getByLabel(nhan).first().fill(v);
const luu = () => p.getByRole('button', { name: /Lưu/ }).first().click();
await buoc('tạo hộ khi NGOẠI TUYẾN', async () => {
  await ctx.setOffline(true);
  await dien(/Mã hộ/, ma);
  await dien(/chủ hộ/i, 'Hộ thử ngoại tuyến');
  await luu();
  await co(/đã lưu tạm/);
});
await buoc('sửa tiếp hộ đang chờ: vẫn 1 thao tác', async () => {
  await dien(/chủ hộ/i, 'Hộ thử lần hai');
  await luu();
  await co(/1 thay đổi đang chờ/);
});
await buoc('tải lại trang khi ngoại tuyến', async () => {
  await p.reload();
  await co(/1 thay đổi đang chờ/);
});
await buoc('có mạng: tự đồng bộ', async () => {
  await ctx.setOffline(false);
  await p.getByText(/đang chờ đồng bộ/).waitFor({ state: 'detached', timeout: 15000 });
  await menu('Hộ gia đình');
  await co(ma);
  await co('Hộ thử lần hai');
});
const dong = (t) => p.getByRole('row').filter({ hasText: t }).first();
const chonO = (nhan, v) =>
  p
    .locator('label')
    .filter({ hasText: new RegExp('^' + nhan) })
    .locator('select')
    .last()
    .selectOption(v);
const tv = () => p.getByRole('form', { name: 'Thông tin thành viên' });
await buoc('thêm thành viên bằng F9', async () => {
  await dong(ma).getByRole('button', { name: 'Sửa' }).click();
  await co('Hộ chưa có thành viên nào');
  await p.keyboard.press('F9');
  await p.getByLabel('Họ và tên').fill('Người Thử Một');
  await chonO('Giới tính', 'nu');
  await p.getByLabel('Ngày sinh').fill('1990-05-01');
  await chonO('Trình độ học vấn', '418');
  await chonO('Chuyên môn kỹ thuật', '5101');
  await chonO('Trạng thái lao động', 'co_viec_lam');
  await chonO('Ngành', 'NN');
  await p.screenshot({ path: `${S}/thanh-vien.png`, fullPage: true });
  await tv().getByRole('button', { name: 'Lưu thành viên' }).click();
  await co(/Đã lưu thành viên/);
  await co('01/05/1990');
});
await buoc('sửa thành viên, ngày sinh giữ nguyên', async () => {
  await p.getByRole('button', { name: 'Sửa thành viên Người Thử Một' }).click();
  const n = await p.getByLabel('Ngày sinh').inputValue();
  if (n !== '1990-05-01') throw new Error('ngày ' + n);
  await chonO('Trạng thái lao động', 'that_nghiep');
  await chonO('Loại thất nghiệp', '01');
  await tv().getByRole('button', { name: 'Lưu thành viên' }).click();
  await dong('Người Thử Một').getByText('Thất nghiệp').waitFor({ timeout: 8000 });
});
await buoc('thêm thành viên khi ngoại tuyến rồi tự đồng bộ', async () => {
  await ctx.setOffline(true);
  await p.getByRole('button', { name: 'Thêm thành viên', exact: true }).click();
  await p.getByLabel('Họ và tên').fill('Người Thử Hai');
  await tv().getByRole('button', { name: 'Lưu thành viên' }).click();
  await co(/đã lưu tạm, sẽ tự đồng bộ/);
  await ctx.setOffline(false);
  await dong('Người Thử Hai').waitFor({ timeout: 15000 });
});
await buoc('sửa hai lần khi ngoại tuyến: lần sau giữ lần trước', async () => {
  await ctx.setOffline(true);
  const sua = p.getByRole('button', { name: 'Sửa thành viên Người Thử Hai' });
  await sua.click();
  await p.getByLabel('Ngày sinh').fill('1985-02-03');
  await tv().getByRole('button', { name: 'Lưu thành viên' }).click();
  await co(/đã lưu tạm, sẽ tự đồng bộ/);
  await sua.click();
  await chonO('Trình độ học vấn', '417');
  await tv().getByRole('button', { name: 'Lưu thành viên' }).click();
  await co(/đã lưu tạm, sẽ tự đồng bộ/);
  await ctx.setOffline(false);
  await dong('Người Thử Hai').getByText('03/02/1985').waitFor({ timeout: 15000 });
});
await buoc('mở ứng dụng lúc mất mạng rồi có mạng: thao tác quản lý vẫn chạy', async () => {
  await ctx.setOffline(true);
  await p.reload();
  await p.getByRole('button', { name: 'Đăng xuất' }).waitFor();
  await ctx.setOffline(false);
  await menu('Hộ gia đình');
  await p.getByLabel(`Chọn hộ ${ma}`).check();
  await p.getByLabel('Số sổ mới').fill('5');
  await p.getByRole('button', { name: 'Cập nhật số sổ' }).click();
  await co('Đã cập nhật 1 hộ');
});
await buoc('danh sách đối tượng mở được hộ', async () => {
  await menu('Đối tượng');
  await p.getByRole('button', { name: 'Mở hộ của Người Thử Một' }).first().click();
  await co('Sửa hộ gia đình');
  await dong('Người Thử Hai').waitFor();
});
await buoc('xoá hộ rồi khôi phục: thành viên còn đủ', async () => {
  await menu('Hộ gia đình');
  await p.getByLabel(`Chọn hộ ${ma}`).check();
  await p.getByRole('button', { name: /Xoá hộ đã chọn/ }).click();
  await dong(ma).waitFor({ state: 'detached', timeout: 8000 });
  await p.getByLabel('Hộ đã xoá').check();
  await dong(ma).getByRole('button', { name: 'Khôi phục' }).click();
  await dong(ma).waitFor({ state: 'detached', timeout: 8000 });
  await p.getByLabel('Hộ đã xoá').uncheck();
  await dong(ma).getByRole('button', { name: 'Sửa' }).click();
  await co('- 2 người');
});
await buoc('chuyển hộ sang thôn khác + đổi số sổ', async () => {
  await menu('Hộ gia đình');
  await p.getByLabel(`Chọn hộ ${ma}`).check();
  await chonO('Chuyển sang ấp', 'AG/NC/T2');
  await p.getByRole('button', { name: 'Chuyển hộ' }).click();
  await co('Đã cập nhật 1 hộ');
  await p.getByLabel(`Chọn hộ ${ma}`).check();
  await p.getByLabel('Số sổ mới').fill('9');
  await p.getByRole('button', { name: 'Cập nhật số sổ' }).click();
  await dong(ma).getByText('09').waitFor({ timeout: 8000 });
});
await buoc('đánh lại mã rồi sáp nhập thôn', async () => {
  await menu('Biến động hộ');
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${S}/bien-dong.png` });
  await chonO('Ấp cần đánh lại', 'AG/NC/T2');
  await p.getByLabel('Tiền tố mã').fill(ma.slice(-4));
  await p.getByRole('button', { name: 'Đánh lại mã' }).click();
  await co(/Đã đánh lại \d+\/\d+/);
  await chonO('Ấp nguồn', 'AG/NC/T2');
  await chonO('Ấp nhận', 'AG/NC/T1');
  await p.getByRole('button', { name: 'Sáp nhập', exact: true }).click();
  await co(/Đã chuyển [1-9]\d* hộ/);
});
await buoc('xuất Excel tải được tệp', async () => {
  await menu('Báo cáo');
  const [t] = await Promise.all([
    p.waitForEvent('download', { timeout: 10000 }),
    p.getByText('Xuất Excel').click(),
  ]);
  await t.saveAs(`${S}/xuat.xlsx`);
  return t.suggestedFilename();
});
await buoc('đăng xuất khi mất mạng phải báo lỗi', async () => {
  await ctx.setOffline(true);
  await p.getByRole('button', { name: 'Đăng xuất' }).click();
  await co(/CHƯA đăng xuất được/);
  await ctx.setOffline(false);
});
await buoc('đăng xuất thật, phiên hết', async () => {
  await p.getByRole('button', { name: 'Đăng xuất' }).click();
  await co('Đã đăng xuất');
  const s = await p.evaluate(() => fetch('/api/toi').then((r) => r.status));
  if (s !== 401) throw new Error('toi=' + s);
});
await buoc('điện thoại 360px không tràn ngang', async () => {
  await p.setViewportSize({ width: 360, height: 740 });
  await p.goto(G + '/api/dang-nhap');
  await p.getByRole('button', { name: 'Đăng xuất' }).waitFor();
  const tran = [];
  for (const m of [
    'Trang chủ',
    'Hộ gia đình',
    'Đối tượng',
    'Biến động hộ',
    'Kiểm tra dữ liệu lỗi',
    'Báo cáo',
  ]) {
    await menu(m);
    await p.waitForTimeout(500);
    const d = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (d > 1) tran.push(`${m}:${d}px`);
  }
  await p.screenshot({ path: `${S}/dien-thoai.png`, fullPage: true });
  if (tran.length) throw new Error(tran.join());
});
console.log('Lỗi console:', [...new Set(loi)]);
console.log('HỎNG:', hong);
await b.close();
process.exitCode = hong ? 1 : 0;
