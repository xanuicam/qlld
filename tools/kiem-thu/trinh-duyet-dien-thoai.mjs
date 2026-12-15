// Nghiệm thu Phase 8b: giao diện điện thoại trên Chromium thật (cỡ 360x800 và 412x915), Worker + Postgres cục bộ.
// Mọi màn: không tràn ngang, vùng bấm >= 44px, axe WCAG 2.x AA không vi phạm. Thêm: Quay lại theo lịch sử,
// giữ bộ lọc + vị trí cuộn, hộp xác nhận tiếng Việt, thẻ danh sách, nút nổi, menu Xuất của báo cáo.
// Biến: PLAYWRIGHT_TU (như trinh-duyet.mjs); QLLD_AXE = đường dẫn axe.min.js (mặc định: gói axe-core cạnh playwright).
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const req = createRequire(process.env.PLAYWRIGHT_TU ?? import.meta.url);
const { chromium } = req('playwright');
const AXE = readFileSync(process.env.QLLD_AXE ?? req.resolve('axe-core/axe.min.js'), 'utf8');
const S = process.env.QLLD_ANH ?? join(tmpdir(), 'qlld-kiem-thu');
const G = process.env.QLLD_GOC ?? 'http://localhost:8787';
if (!['localhost', '127.0.0.1'].includes(new URL(G).hostname))
  throw new Error('Kịch bản này TẠO dữ liệu: chỉ chạy với máy chủ cục bộ.');
mkdirSync(S, { recursive: true });

const b = await chromium.launch({ headless: true });
let hong = 0;
const loi = [];

async function mo(w, h) {
  const ctx = await b.newContext({
    locale: 'vi-VN',
    permissions: ['geolocation'],
    geolocation: { latitude: 5.05, longitude: 100.05, accuracy: 20 },
    viewport: { width: w, height: h },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    bypassCSP: true, // để chèn axe; trang vẫn chạy CSP thật ở mọi kịch bản khác
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on('console', (m) => m.type() === 'error' && loi.push(`${w}: ${m.text().slice(0, 160)}`));
  p.on('pageerror', (e) => loi.push(`${w}: PAGEERROR ${e.message}`));
  p.on('dialog', (d) => {
    loi.push(`${w}: HỘP THOẠI GỐC ${d.message().slice(0, 80)}`);
    void d.dismiss();
  });
  return { ctx, p };
}

const buoc = async (p, ten, fn) => {
  try {
    const r = await fn();
    console.log('OK  ', ten, r ?? '');
  } catch (e) {
    hong++;
    console.log('HONG', ten, e.message.split('\n').slice(0, 4).join(' | '));
    await p.screenshot({ path: `${S}/dt-hong-${hong}.png` }).catch(() => undefined);
  }
};

// Đo một màn: tràn ngang, vùng bấm nhỏ, vi phạm axe.
async function doMan(p, ten) {
  await p.waitForTimeout(500);
  const tran = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const nho = await p.evaluate(() => {
    const ds = document.querySelectorAll(
      'button, a[href], select, summary, input:not([type=checkbox]):not([type=radio]):not([type=hidden]), label.o-chon, label.hop-kiem',
    );
    const r = [];
    for (const e of ds) {
      if (e.closest('[hidden], dialog:not([open]), .luoi-lich, .luoi-nam, td')) continue;
      const k = e.getBoundingClientRect();
      if (k.width === 0 && k.height === 0) continue; // không hiển thị
      if (k.height < 43.5 || (k.width < 43.5 && e.tagName !== 'LABEL'))
        r.push(
          `${e.tagName.toLowerCase()}"${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(k.width)}x${Math.round(k.height)}`,
        );
    }
    return r;
  });
  if (!(await p.evaluate(() => 'axe' in window))) await p.addScriptTag({ content: AXE });
  const vp = await p.evaluate(async () => {
    const kq = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return kq.violations.map(
      (v) =>
        `${v.id}(${v.nodes.length}): ${v.nodes[0]?.target.join(' ')} ${v.nodes[0]?.failureSummary?.split('\n')[1]?.trim() ?? ''}`,
    );
  });
  await p.screenshot({ path: `${S}/dt-${ten}.png` });
  const loiMan = [];
  if (tran > 1) loiMan.push(`tràn ngang ${tran}px`);
  if (nho.length) loiMan.push(`vùng bấm nhỏ: ${nho.join('; ')}`);
  if (vp.length) loiMan.push(`axe: ${vp.join(' || ')}`);
  if (loiMan.length) throw new Error(loiMan.join(' ## '));
}

const duoi = (p, t) =>
  p.locator('nav.thanh-duoi').getByRole('button', { name: t, exact: true }).click();
const tieuDe = (p) => p.locator('header.thanh-tren h1').textContent();
const choTieuDe = async (p, t) => {
  await p.locator('header.thanh-tren h1', { hasText: t }).waitFor();
};
const quayLaiAndroid = (p) => p.evaluate(() => window.qlldQuayLai());
const hopThoai = (p) => p.locator('dialog.hop-thoai[open]');

const ma = 'DT' + Date.now().toString().slice(-6);

for (const [w, h, taoDuLieu] of [
  [360, 800, true],
  [412, 915, false],
]) {
  const { ctx, p } = await mo(w, h);
  const B = (ten, fn) => buoc(p, `[${w}] ${ten}`, fn);

  await B('đăng nhập, có thanh điều hướng dưới 5 mục', async () => {
    await p.goto(G + '/');
    await p.locator('nav.thanh-duoi').waitFor({ timeout: 15000 });
    const n = await p.locator('nav.thanh-duoi button').count();
    if (n !== 5) throw new Error('số mục ' + n);
    if (await p.locator('nav.menu').count()) throw new Error('còn menu máy tính');
  });

  if (taoDuLieu)
    await B('thêm 8 hộ bằng nút nổi + thanh Lưu', async () => {
      await duoi(p, 'Hộ');
      for (let i = 1; i <= 8; i++) {
        await p.getByRole('button', { name: 'Thêm hộ', exact: true }).click();
        await choTieuDe(p, 'Hộ gia đình');
        // Chờ danh sách ấp nạp xong (ô Ấp bắt buộc).
        await p.waitForFunction(() => document.querySelector('form.form-ho select')?.value);
        await p.getByLabel(/Mã hộ/).fill(`${ma}-${i}`);
        await p.getByLabel('Họ tên chủ hộ').fill(`Chủ hộ điện thoại ${i}`);
        await p.waitForTimeout(300);
        await p.getByRole('button', { name: 'Lưu hộ' }).click();
        await p.getByText('Đã lưu.').waitFor();
        if (i === 1) {
          // Nhìn thấy thật, không chỉ có trong DOM: từng bị thanh Lưu dính đáy che (thấy trên M32).
          const thay = await p.getByText('Đã lưu.').evaluate((e) => {
            const k = e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(k.left + 5, k.top + k.height / 2));
          });
          if (!thay) throw new Error('"Đã lưu." bị che');
        }
        if (!/#\/ho\/[0-9a-f-]{36}$/.test(p.url())) throw new Error('đường dẫn ' + p.url());
        if (i === 1) {
          await p.getByRole('button', { name: 'Thêm thành viên', exact: true }).click();
          await p.getByLabel('Họ và tên').fill('Thành viên điện thoại');
          await p.getByRole('button', { name: 'Lưu thành viên' }).click();
          await p.locator('.ds-the').getByText('Thành viên điện thoại').waitFor();
          await doMan(p, `${w}-form-ho`);
        }
        await p.goBack();
        await choTieuDe(p, 'Hộ gia đình');
      }
    });

  for (const [muc, ten] of [
    ['Trang chủ', 'QL lao động'],
    ['Hộ', 'Hộ gia đình'],
    ['Đối tượng', 'Đối tượng'],
    ['Báo cáo', 'Báo cáo'],
    ['Thêm', 'Thêm'],
  ])
    await B(`màn ${ten}`, async () => {
      await duoi(p, muc === 'Thêm' ? 'Thêm chức năng' : muc);
      await choTieuDe(p, ten);
      await doMan(p, `${w}-${muc}`);
    });

  for (const ten of [
    'Biến động hộ',
    'Kiểm tra dữ liệu lỗi',
    'Đồng bộ',
    'Vị trí và quyền',
    'Giới thiệu',
  ])
    await B(`Thêm › ${ten}, Quay lại về Thêm`, async () => {
      await duoi(p, 'Thêm chức năng');
      await p.locator('button.dong-muc', { hasText: ten }).click();
      await p.getByRole('button', { name: 'Quay lại' }).waitFor();
      await doMan(p, `${w}-${ten.replace(/\s/g, '_')}`);
      await p.goBack();
      await choTieuDe(p, 'Thêm');
    });

  await B('Quay lại: từ Hộ về Trang chủ; ở Trang chủ hỏi trước khi thoát', async () => {
    await duoi(p, 'Trang chủ');
    await duoi(p, 'Hộ');
    await choTieuDe(p, 'Hộ gia đình');
    await duoi(p, 'Đối tượng'); // đổi mục chính: thay thế, không chồng lịch sử
    await choTieuDe(p, 'Đối tượng');
    if (!(await quayLaiAndroid(p))) throw new Error('qlldQuayLai trả false');
    await choTieuDe(p, 'QL lao động');
    await quayLaiAndroid(p);
    await hopThoai(p).getByText('Thoát ứng dụng').waitFor();
    const nut = await hopThoai(p).getByRole('button').allTextContents();
    if (nut.join() !== 'Ở lại,Thoát') throw new Error('nút ' + nut.join());
    await quayLaiAndroid(p); // Quay lại lần nữa đóng hộp thoại
    await hopThoai(p)
      .waitFor({ state: 'detached' })
      .catch(async () => {
        if (await hopThoai(p).count()) throw new Error('hộp thoại chưa đóng');
      });
    if ((await tieuDe(p)) !== 'QL lao động') throw new Error('đã rời Trang chủ');
  });

  await B('danh sách hộ dạng thẻ; giữ từ khoá + vị trí cuộn khi quay lại', async () => {
    await duoi(p, 'Hộ');
    await p.locator('.ds-the .the-dong').first().waitFor();
    if (await p.locator('section[aria-labelledby=tieu-de-ho] table').count())
      throw new Error('còn bảng');
    await p.getByLabel('Tìm (mã hộ, tên chủ hộ)').fill(ma);
    await p.locator('.ds-the .the-dong').nth(7).waitFor();
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const mo8 = p.getByRole('button', { name: `Mở hộ ${ma}-8` });
    await mo8.scrollIntoViewIfNeeded(); // để lúc bấm Playwright không tự cuộn thêm
    await p.waitForTimeout(300);
    const y = await p.evaluate(() => window.scrollY);
    if (y < 50) throw new Error('trang không cuộn được: ' + y);
    await mo8.click();
    await p.getByLabel(/Mã hộ/).waitFor();
    await p.goBack();
    await choTieuDe(p, 'Hộ gia đình');
    await p.waitForTimeout(400);
    const q = await p.getByLabel('Tìm (mã hộ, tên chủ hộ)').inputValue();
    const y2 = await p.evaluate(() => window.scrollY);
    if (q !== ma) throw new Error('mất từ khoá: ' + q);
    if (Math.abs(y2 - y) > 5) throw new Error(`vị trí cuộn ${y} -> ${y2}`);
  });

  await B('chạm thân thẻ hộ mở hộ; chạm ô chọn chỉ chọn', async () => {
    await p.evaluate(() => window.scrollTo(0, 0));
    const the = p.locator('.ds-the .the-dong').first();
    const ten = (await the.locator('.noi-dung strong').textContent()) ?? '';
    // Chạm vào toạ độ như người dùng thật (không qua kiểm tra phần tử đích của Playwright).
    const o = await the.locator('.noi-dung').boundingBox();
    await p.touchscreen.tap(o.x + o.width / 2, o.y + o.height / 2);
    await p.getByLabel(/Mã hộ/).waitFor();
    // Biểu mẫu hiện trước, dữ liệu hộ nạp sau: chờ ô tên có giá trị rồi mới so.
    const o2 = p.getByLabel(/Họ tên chủ hộ/);
    for (let i = 0; i < 40 && !(await o2.inputValue()); i++) await p.waitForTimeout(200);
    const da = await o2.inputValue();
    if (da !== ten) throw new Error(`mở nhầm hộ: ${da} thay vì ${ten}`);
    await p.goBack();
    await choTieuDe(p, 'Hộ gia đình');
    const hop = the.locator('.o-chon input');
    const c = await the.locator('.o-chon').boundingBox();
    await p.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
    if (!(await hop.isChecked())) throw new Error('chạm ô chọn không chọn được');
    if (await p.getByLabel(/Mã hộ/).count()) throw new Error('chạm ô chọn lại mở hộ');
    await hop.uncheck();
  });

  await B('hộp xác nhận tiếng Việt khi xoá; Huỷ không xoá', async () => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.getByLabel(`Chọn hộ ${ma}-1`, { exact: true }).check();
    await p.getByRole('button', { name: /Xoá hộ đã chọn/ }).click();
    const nut = await hopThoai(p).getByRole('button').allTextContents();
    if (nut.join() !== 'Huỷ,Xoá') throw new Error('nút ' + nut.join());
    const tieuDiem = await p.evaluate(() => document.activeElement?.textContent);
    if (tieuDiem !== 'Huỷ') throw new Error('thao tác xoá phải mặc định ở Huỷ, đang ở ' + tieuDiem);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    if (await hopThoai(p).count()) throw new Error('Esc không đóng hộp thoại');
    await p.getByRole('button', { name: `Mở hộ ${ma}-1` }).waitFor();
    await p.getByLabel(`Chọn hộ ${ma}-1`, { exact: true }).uncheck();
  });

  await B('kéo xuống để tải lại', async () => {
    await p.evaluate(() => window.scrollTo(0, 0));
    let goiLai = 0;
    const dem = (r) => r.url().includes('/api/ho?') && goiLai++;
    p.on('request', dem);
    const cdp = await ctx.newCDPSession(p);
    const cham = (type, y) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: w / 2, y }],
      });
    await cham('touchStart', 200);
    for (let y = 220; y <= 420; y += 20) await cham('touchMove', y);
    await p.locator('.keo-tai', { hasText: 'Thả tay để tải lại' }).waitFor();
    await cham('touchEnd', 420);
    await p.waitForTimeout(800);
    p.off('request', dem);
    if (!goiLai) throw new Error('không tải lại');
  });

  await B('báo cáo: chọn biểu bằng danh sách, cột đầu cố định, Xuất Excel trong menu', async () => {
    await duoi(p, 'Báo cáo');
    await p.getByLabel('Chọn biểu').selectOption('co_viec_lam');
    await p.getByLabel('Chọn biểu').selectOption('tong-hop');
    await p.locator('.bang-cuon table').waitFor();
    const vt = await p.evaluate(
      () =>
        getComputedStyle(
          document.querySelector('.bang-cuon td:first-child, .bang-cuon th:first-child'),
        ).position,
    );
    if (vt !== 'sticky') throw new Error('cột đầu ' + vt);
    await p.locator('.menu-xuat summary').click();
    const [t] = await Promise.all([
      p.waitForEvent('download', { timeout: 10000 }),
      p.getByRole('button', { name: 'Xuất Excel' }).click(),
    ]);
    return t.suggestedFilename();
  });

  await B('mở thẳng đường dẫn màn con rồi Quay lại có chỗ về', async () => {
    await p.goto(G + '/#/them/gioi-thieu');
    await p.reload(); // nạp lại cả trang như mở từ liên kết
    await choTieuDe(p, 'Giới thiệu');
    await p.getByText('Ủy ban nhân dân xã Núi Cấm').waitFor();
    await p.getByRole('button', { name: 'Quay lại' }).click();
    await choTieuDe(p, 'QL lao động');
  });

  await ctx.close();
}

console.log('Lỗi console:', [...new Set(loi)]);
console.log('HỎNG:', hong);
await b.close();
// 401 lúc mở trang là bước tự chuyển sang đăng nhập (đúng thiết kế); hộp thoại gốc và lỗi JS thì là hỏng.
const loiNang = loi.filter((x) => /HỘP THOẠI GỐC|PAGEERROR/.test(x));
process.exitCode = hong || loiNang.length ? 1 : 0;
