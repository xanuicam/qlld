// Thử màn hình khi máy chủ trả lời CHẬM hoặc lỗi (API giả lập trong trình duyệt, không cần CSDL).
// Chỉ cần nơi phục vụ giao diện tĩnh: QLLD_GOC (mặc định http://localhost:8787). Xem docs/KIEM-THU.md.
import { createRequire } from 'node:module';

const { chromium } = createRequire(process.env.PLAYWRIGHT_TU ?? import.meta.url)('playwright');
const G = process.env.QLLD_GOC ?? 'http://localhost:8787';
if (!['localhost', '127.0.0.1'].includes(new URL(G).hostname))
  throw new Error('Chỉ chạy với máy chủ cục bộ.');

const b = await chromium.launch({ headless: true });
let hong = 0;
const cho = (ms) => new Promise((r) => setTimeout(r, ms));

// Mở ứng dụng với vai trò cho trước; `api` nhận URL và trả { tre, ma, than, dau } hoặc undefined.
async function mo(vaiTro, api) {
  const ctx = await b.newContext({
    serviceWorkers: 'block',
    locale: 'vi-VN',
    permissions: ['geolocation'],
    geolocation: { latitude: 5.05, longitude: 100.05, accuracy: 20 },
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  p.on('dialog', (d) => d.accept());
  await p.route('**/api/**', async (r) => {
    const u = new URL(r.request().url());
    const kq =
      u.pathname === '/api/toi'
        ? { than: { id: 'thu', vaiTro, diaBan: 'AG/NC', csrf: 'x' } }
        : (api(u, r.request()) ?? { than: { muc: [], tong: 0, luat: [] } });
    if (kq.tre) await cho(kq.tre);
    await r
      .fulfill({
        status: kq.ma ?? 200,
        headers: { 'content-type': 'application/json', ...kq.dau },
        body: kq.ma === 304 ? '' : JSON.stringify(kq.than ?? {}),
      })
      .catch(() => {});
  });
  await p.goto(G + '/');
  await p.getByRole('button', { name: 'Đăng xuất' }).waitFor();
  return { p, dong: () => ctx.close() };
}
const menu = (p, t) => p.locator('nav.menu').getByRole('button', { name: t, exact: true });
async function buoc(ten, fn) {
  try {
    await fn();
    console.log('OK  ', ten);
  } catch (e) {
    hong++;
    console.log('HONG', ten, e.message.split('\n').slice(0, 2).join(' | '));
  }
}
const dung = (dk, loi) => {
  if (!dk) throw new Error(loi);
};
const nguoi = (id, ho_ten) => ({
  id,
  ho_id: id,
  ho_ten,
  ma_ho: 'H1',
  so_so: 1,
  ho_ten_chu_ho: 'C',
});

await buoc('báo cáo: kết quả chậm của mục trước không đè mục sau', async () => {
  const { p, dong } = await mo('quan_ly', (u) => {
    if (u.pathname.endsWith('/tong-hop') && u.pathname.includes('bao-cao'))
      return { tre: 1200, than: { ky_nam: 2026, cot: [], muc: [], tong: {} } };
    if (u.pathname.endsWith('/danh-sach'))
      return { than: { tieu_de: 'DS thử', ky_nam: 2026, muc: [nguoi('1', 'An')], tong: 250 } };
  });
  await menu(p, 'Báo cáo').click();
  await p.getByRole('tab', { name: 'DS thất nghiệp' }).click();
  await p.getByRole('heading', { name: 'DS thử - kỳ 2026' }).waitFor();
  await p.getByText('Chỉ hiện 1/250 người đầu tiên').waitFor();
  await cho(1500);
  dung((await p.locator('.tieu-de-in').innerText()).includes('DS thử'), 'bị đè');
  await dong();
});

await buoc('kiểm tra lỗi: đổi luật thì bỏ dòng đã chọn ngay', async () => {
  const luat = [1, 2].map((l) => ({ luat: l, ten: '', so_luong: 1 }));
  const { p, dong } = await mo('quan_ly', (u) => {
    if (u.pathname.endsWith('/kiem-tra/tong-hop')) return { than: { tong_doi_tuong: 2, luat } };
    if (u.pathname.endsWith('/kiem-tra')) {
      const l = u.searchParams.get('luat');
      return { tre: l === '2' ? 1200 : 0, than: { muc: [nguoi(l, 'Người ' + l)], tong: 1 } };
    }
  });
  await menu(p, 'Kiểm tra dữ liệu lỗi').click();
  await p.getByLabel('Chọn Người 1').check();
  await p.getByRole('tab', { name: /^2\./ }).click();
  await p.getByRole('button', { name: 'Sửa 0 dòng đã chọn' }).waitFor({ timeout: 600 });
  dung((await p.getByText('Người 1').count()) === 0, 'còn dòng của luật cũ');
  await p.getByText('Người 2').waitFor();
  await dong();
});

await buoc('kiểm tra lỗi: sửa hết trang cuối thì lùi về trang còn dữ liệu', async () => {
  let daSua = false;
  const { p, dong } = await mo('quan_ly', (u) => {
    if (u.pathname.endsWith('/sua-hang-loat')) {
      daSua = true;
      return { than: { da_sua: 1, bo_qua: [{ id: 'x', ly_do: 'ky_khong_mo' }] } };
    }
    if (u.pathname.endsWith('/kiem-tra/tong-hop'))
      return { than: { tong_doi_tuong: 36, luat: [{ luat: 1, ten: '', so_luong: 36 }] } };
    if (u.pathname.endsWith('/kiem-tra')) {
      const t = u.searchParams.get('trang');
      const het = daSua && t === '2';
      return { than: { muc: het ? [] : [nguoi(t, 'Trang ' + t)], tong: daSua ? 35 : 36 } };
    }
  });
  await menu(p, 'Kiểm tra dữ liệu lỗi').click();
  await p.getByRole('button', { name: 'Sau', exact: true }).click();
  await p.getByLabel('Chọn Trang 2').check();
  await p.getByLabel('Trình độ học vấn').selectOption({ index: 1 });
  await p.getByRole('button', { name: 'Sửa 1 dòng đã chọn' }).click();
  await p
    .locator('dialog.hop-thoai[open]')
    .getByRole('button', { name: 'Sửa', exact: true })
    .click();
  await p.getByText('Đã sửa 1; bỏ qua 1 (kỳ đã khoá).').waitFor();
  await p.getByLabel('Chọn Trang 1').waitFor();
  await dong();
});

await buoc('đối tượng: kết quả tìm trước về muộn không đè lần tìm sau', async () => {
  const { p, dong } = await mo('xem', (u) => {
    if (u.pathname !== '/api/doi-tuong') return undefined;
    const q = u.searchParams.get('q') ?? 'đầu';
    return { tre: q === 'cham' ? 1200 : 0, than: { muc: [nguoi(q, 'KQ ' + q)], tong: 1 } };
  });
  await menu(p, 'Đối tượng').click();
  const o = p.getByRole('searchbox');
  const tim = p.getByRole('button', { name: 'Tìm kiếm' });
  await o.fill('cham');
  await tim.click();
  await o.fill('nhanh');
  await tim.click();
  await p.getByText('KQ nhanh', { exact: true }).waitFor();
  await cho(1500);
  dung((await p.getByText('KQ cham', { exact: true }).count()) === 0, 'bị đè');
  await dong();
});

await buoc(
  'trang chủ: lỗi tạm thời tự hết khi máy chủ trả 304; chưa có số liệu thì không vẽ',
  async () => {
    let lan = 0;
    const { p, dong } = await mo('xem', (u) => {
      if (!u.pathname.endsWith('/trang-chu')) return undefined;
      lan++;
      if (lan === 1) return { tre: 500, dau: { etag: '"a"' }, than: { ky_nam: 2026, so_ho: 7 } };
      return lan === 2 ? { ma: 500 } : { ma: 304 };
    });
    dung((await p.locator('.bieu-do').count()) === 0, 'vẽ biểu đồ khi chưa có số liệu');
    await p.locator('.bieu-do').first().waitFor();
    const hien = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await hien();
    await p.getByRole('alert').waitFor();
    await hien();
    await p.getByRole('alert').waitFor({ state: 'detached' });
    await dong();
  },
);

await buoc('vai trò xem: không thấy chức năng mình không có quyền', async () => {
  const { p, dong } = await mo('xem', () => undefined);
  dung((await menu(p, 'Kiểm tra dữ liệu lỗi').count()) === 0, 'thấy Kiểm tra dữ liệu lỗi');
  await menu(p, 'Báo cáo').click();
  await p.getByRole('tab', { name: 'Biểu tổng hợp' }).waitFor();
  dung((await p.getByRole('tab', { name: 'Tổng hợp biến động' }).count()) === 0, 'thấy biến động');
  dung((await p.getByText('Xuất Excel').count()) === 0, 'thấy Xuất Excel');
  await dong();
});

await buoc('vai trò xem: mở hộ chỉ để đọc, phím tắt không ghi gì', async () => {
  const ghi = [];
  const ho = {
    id: 'h1',
    ma_ho: 'H1',
    dia_ban: 'AG/NC/T1',
    so_so: 1,
    loai_ho: 'HK',
    ky_nam: 2026,
  };
  const { p, dong } = await mo('xem', (u, r) => {
    if (r.method() !== 'GET') ghi.push(u.pathname);
    if (u.pathname === '/api/ho/h1') return { than: { ...ho, ho_ten_chu_ho: 'C', dia_chi: '' } };
    if (u.pathname === '/api/doi-tuong') return { than: { muc: [nguoi('h1', 'An')], tong: 1 } };
    if (u.pathname === '/api/dia-ban')
      return { than: { muc: [{ duong_dan: 'AG/NC/T1', cap: 'thon', ten: 'T1' }] } };
  });
  await menu(p, 'Đối tượng').click();
  await p.getByRole('button', { name: 'Mở hộ của An' }).click();
  await p.getByRole('heading', { name: 'Xem hộ gia đình' }).waitFor();
  await p.getByText('- 1 người').filter({ visible: true }).waitFor();
  dung(await p.getByLabel('Mã hộ', { exact: true }).isDisabled(), 'ô nhập chưa khoá');
  for (const t of [/^Lưu/, /^Thêm/, /^Sửa thành viên/, /^Xoá thành viên/])
    dung((await p.locator('main').getByRole('button', { name: t }).count()) === 0, 'còn nút ' + t);
  await p.keyboard.press('F8');
  await p.keyboard.press('F9');
  await p.keyboard.press('F10');
  await cho(300);
  dung(ghi.length === 0, 'đã gửi ' + ghi.join());
  await p.getByRole('heading', { name: 'Xem hộ gia đình' }).waitFor();
  await dong();
});

console.log('HỎNG:', hong);
await b.close();
process.exitCode = hong ? 1 : 0;
