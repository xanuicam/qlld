import { describe, expect, it } from 'vitest';
import { tuyChonTls } from '@qlld/db/src/postgres';
import { taoApp } from './app';
import { bamSha256 } from './bao-mat';
import { KhoDemBoNho } from './gioi-han';
import type { CauHinhOidc, ThanhPhanOidc } from './oidc';
import { KhoPhienPostgres } from './phien-postgres';
import { dungMoiTruong, hoMau, RANH_GIOI_THU, viTriThu } from './thu-nghiem';

const json = async <T>(r: Response) => (await r.json()) as T;

describe('TLS tới Postgres', () => {
  it('bắt buộc với mọi máy chủ ngoài máy này, kể cả khi URL xin tắt', () => {
    expect(tuyChonTls('postgres://u@db.vi-du.test:6543/x')).toBe('require');
    expect(tuyChonTls('postgres://u@db.vi-du.test/x?sslmode=disable')).toBe('require');
    expect(tuyChonTls('postgres://u@localhost.vi-du.test/x')).toBe('require');
    expect(tuyChonTls('postgres://u@127.0.0.1:55432/x')).toBe(false);
    expect(() => tuyChonTls('postgres://u@localhost/x?host=db.vi-du.test')).toThrow(/host/);
    // Chỉ binding Hyperdrive mới tắt TLS ở chặng Worker → Hyperdrive; mặc định vẫn bắt buộc.
    expect(tuyChonTls('postgres://u@abc.hyperdrive.local:5432/x', true)).toBe(false);
    expect(tuyChonTls('postgres://u@abc.hyperdrive.local:5432/x')).toBe('require');
    expect(() => tuyChonTls('postgres://u@h/x?host=db.vi-du.test', true)).toThrow(/host/);
  });
});

describe('vai trò qlld_app (tối thiểu quyền)', () => {
  it('đủ quyền cho luồng nghiệp vụ, không sửa/xoá được nhật ký, không xoá cứng hộ', async () => {
    const { db, dangNhapGia, goi } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    await db.query('set role qlld_app');
    const khoa = { ...h, 'idempotency-key': 'vai-tro-0001' };
    const tao = await goi(khoa, 'POST', '/api/ho', hoMau({ ma_ho: 'VT1' }));
    expect(tao.status).toBe(201);
    const { id } = await json<{ id: string }>(tao);
    const dt = await goi(h, 'POST', '/api/doi-tuong', { ho_id: id, ho_ten: 'Người thử' });
    expect(dt.status).toBe(201);
    const dtId = (await json<{ id: string }>(dt)).id;
    expect((await goi(h, 'DELETE', `/api/ho/${id}`)).status).toBe(200);
    expect((await goi(h, 'POST', `/api/ho/${id}/khoi-phuc`)).status).toBe(200);
    expect((await goi(h, 'GET', '/api/thong-ke/trang-chu')).status).toBe(200);
    // Nhật ký của hộ nêu rõ thành viên nào bị xoá/khôi phục theo.
    const nk = await db.query<{ hanh_dong: string; sau: { thanh_vien?: string[] } }>(
      `select hanh_dong, sau from qlld.nhat_ky where ban_ghi=$1 and hanh_dong <> 'them' order by id`,
      [id],
    );
    expect(nk.map((x) => [x.hanh_dong, x.sau.thanh_vien])).toEqual([
      ['xoa_mem', [dtId]],
      ['khoi_phuc', [dtId]],
    ]);
    await expect(db.query('delete from qlld.nhat_ky')).rejects.toThrow(/permission denied/);
    await expect(db.query("update qlld.nhat_ky set hanh_dong='x'")).rejects.toThrow(
      /permission denied/,
    );
    await expect(db.query('delete from qlld.ho')).rejects.toThrow(/permission denied/);
  });
});

describe('khoá chống trùng cùng giao dịch với ghi nghiệp vụ', () => {
  it('lỗi 5xx giữa chừng: hoàn tác cả khoá, gửi lại cùng khoá thì ghi được', async () => {
    const { db, dangNhapGia, goi } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    const khoa = { ...h, 'idempotency-key': 'dut-giua-0001' };
    // Hộ đã INSERT xong, ghi nhật ký mới hỏng: không được để lại hộ hay khoá.
    await db.query('alter table qlld.nhat_ky rename to nhat_ky_hong');
    expect((await goi(khoa, 'POST', '/api/ho', hoMau({ ma_ho: 'DG1' }))).status).toBe(500);
    await db.query('alter table qlld.nhat_ky_hong rename to nhat_ky');
    const dem = await db.query<{ ho: number; khoa: number }>(
      `select (select count(*)::int from qlld.ho) as ho,
              (select count(*)::int from qlld.yeu_cau_da_xu_ly) as khoa`,
    );
    expect(dem[0]).toEqual({ ho: 0, khoa: 0 });
    expect((await goi(khoa, 'POST', '/api/ho', hoMau({ ma_ho: 'DG1' }))).status).toBe(201);
  });

  it('hai yêu cầu song song cùng khoá: chỉ ghi một lần, cả hai nhận cùng kết quả', async () => {
    const { dangNhapGia, goi, db } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    const khoa = { ...h, 'idempotency-key': 'song-song-0001' };
    const gui = () => goi(khoa, 'POST', '/api/ho', hoMau({ ma_ho: 'SS1' }));
    const [a, b] = await Promise.all([gui(), gui()]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect((await json<{ id: string }>(a)).id).toBe((await json<{ id: string }>(b)).id);
    expect(await db.query('select 1 from qlld.ho')).toHaveLength(1);
  });

  it('khoá gửi tới tuyến không tồn tại: 404, không treo vì chờ kết nối duy nhất', async () => {
    const { dangNhapGia, db } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    // Kho phiên dùng chung CSDL như production (môi trường thử mặc định dùng bộ nhớ nên không lộ).
    const khoPhien = new KhoPhienPostgres(db);
    const app = taoApp({
      oidc: {} as CauHinhOidc,
      thanhPhanOidc: {} as ThanhPhanOidc,
      khoPhien,
      khoDem: new KhoDemBoNho(),
      ranhGioi: RANH_GIOI_THU,
      db,
    });
    await khoPhien.luu({
      maBam: await bamSha256('ma-ql'),
      nguoiDung: 'ql',
      vaiTro: 'quan_ly',
      diaBan: 'AG/NC',
      csrf: 'csrf-ql',
      hetHan: Date.now() + 60_000,
    });
    const r = await app.request('/api/khong-co', {
      method: 'POST',
      headers: { ...viTriThu(), ...h, 'idempotency-key': 'tuyen-la-0001' },
    });
    expect(r.status).toBe(404);
    expect((await app.request('/api/khong-co')).status).toBe(401);
  });

  it('thao tác do người khác tạo bị từ chối, không ghi gì', async () => {
    const { dangNhapGia, goi, db } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'nguoi-b', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    const r = await goi(
      { ...h, 'idempotency-key': 'khac-nguoi-0001', 'x-nguoi-tao': 'nguoi-a' },
      'POST',
      '/api/ho',
      hoMau(),
    );
    expect(r.status).toBe(409);
    expect((await json<{ loi: string }>(r)).loi).toBe('khac_nguoi_dung');
    expect(await db.query('select 1 from qlld.ho')).toHaveLength(0);
  });
});

describe('dữ liệu cá nhân trong phản hồi', () => {
  it('GET có no-store; ngày không tồn tại trả 400 chứ không 500; vai trò xem không lấy được sổ thôn', async () => {
    const { dangNhapGia, goi } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    const hXem = await dangNhapGia({ id: 'xem', vaiTro: 'xem', diaBan: 'AG/NC' });
    const ho = await json<{ id: string }>(await goi(h, 'POST', '/api/ho', hoMau()));
    const ds = await goi(h, 'GET', '/api/ho');
    expect(ds.headers.get('cache-control')).toContain('no-store');
    const sai = await goi(h, 'POST', '/api/doi-tuong', {
      ho_id: ho.id,
      ho_ten: 'Người thử',
      ngay_sinh: '1990-02-31',
    });
    expect(sai.status).toBe(400);
    const url = '/api/bao-cao/so-thon?dia_ban=AG/NC/T1&ky_nam=2026';
    expect((await goi(hXem, 'GET', url)).status).toBe(403);
    expect((await goi(h, 'GET', url)).status).toBe(200);
  });
});

describe('bản ghi đã xoá, xoá theo phiên bản, múi giờ báo cáo', () => {
  it('xoá với phiên bản cũ bị từ chối; bản đã xoá chỉ người khôi phục được mới xem', async () => {
    const { dangNhapGia, goi } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    const hXem = await dangNhapGia({ id: 'xem', vaiTro: 'xem', diaBan: 'AG/NC' });
    type Ban = { id: string; sua_luc: string };
    const ho = await json<Ban>(await goi(h, 'POST', '/api/ho', hoMau()));
    const tv = await json<Ban>(
      await goi(h, 'POST', '/api/doi-tuong', { ho_id: ho.id, ho_ten: 'Người thử' }),
    );
    for (const [url, ban] of [
      [`/api/doi-tuong/${tv.id}`, tv],
      [`/api/ho/${ho.id}`, ho],
    ] as const) {
      const cu = new Date(Date.parse(ban.sua_luc) - 1000).toISOString();
      expect((await goi({ ...h, 'x-co-so-sua-luc': cu }, 'DELETE', url)).status).toBe(409);
      expect((await goi(hXem, 'GET', url)).status).toBe(200);
      const dung = { ...h, 'x-co-so-sua-luc': ban.sua_luc };
      expect((await goi(dung, 'DELETE', url)).status).toBe(200);
      expect((await goi(hXem, 'GET', url)).status).toBe(404);
      expect((await goi(h, 'GET', url)).status).toBe(200);
    }
  });

  it('biến động tính ngày, tháng theo giờ Việt Nam', async () => {
    const { db, dangNhapGia, goi } = await dungMoiTruong();
    const h = await dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
    // 1 giờ 30 sáng 01/04 ở Việt Nam = 18 giờ 30 ngày 31/03 UTC.
    await db.query(
      `insert into qlld.nhat_ky(luc, nguoi_dung, hanh_dong, bang, ban_ghi, dia_ban)
       values ('2026-03-31T18:30:00Z', 'ql', 'sua', 'ho', 'x', 'AG/NC/T1')`,
    );
    const lay = async (tu: string, den: string) =>
      (
        await json<{ muc: { thang: string }[] }>(
          await goi(h, 'GET', `/api/bao-cao/bien-dong?tu=${tu}&den=${den}`),
        )
      ).muc.map((m) => m.thang);
    expect(await lay('2026-04-01', '2026-04-01')).toEqual(['2026-04']);
    expect(await lay('2026-03-01', '2026-03-31')).toEqual([]);
  });
});
