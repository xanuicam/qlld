import { beforeAll, describe, expect, it } from 'vitest';
import type { Db } from '@qlld/db';
import { dungMoiTruong, hoMau, type Tieude } from './thu-nghiem';

let db: Db;
let goi: Awaited<ReturnType<typeof dungMoiTruong>>['goi'];
let hNhap: Tieude, hQL: Tieude;
const json = async <T>(r: Response) => (await r.json()) as T;
const voiKhoa = (h: Tieude, khoa: string, them: Tieude = {}): Tieude => ({
  ...h,
  'idempotency-key': khoa,
  ...them,
});

beforeAll(async () => {
  const mt = await dungMoiTruong();
  db = mt.db;
  goi = mt.goi;
  hNhap = await mt.dangNhapGia({ id: 'nhap', vaiTro: 'nhap', diaBan: 'AG/NC/T1' });
  hQL = await mt.dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
});

describe('Idempotency-Key (hàng đợi offline gửi lại)', () => {
  it('gửi lại cùng khoá trả đúng kết quả cũ, chỉ ghi một lần', async () => {
    const khoa = 'op-0001-abcdefgh';
    const r1 = await goi(voiKhoa(hNhap, khoa), 'POST', '/api/ho', hoMau({ ma_ho: 'OFF1' }));
    expect(r1.status).toBe(201);
    const id1 = (await json<{ id: string }>(r1)).id;
    const r2 = await goi(voiKhoa(hNhap, khoa), 'POST', '/api/ho', hoMau({ ma_ho: 'OFF1' }));
    expect(r2.status).toBe(201);
    expect(r2.headers.get('idempotent-replayed')).toBe('true');
    expect((await json<{ id: string }>(r2)).id).toBe(id1);
    const n = await db.query<{ n: number }>(
      "select count(*)::int as n from qlld.ho where ma_ho='OFF1'",
    );
    expect(n[0]?.n).toBe(1);
    const nk = await db.query<{ n: number }>(
      'select count(*)::int as n from qlld.nhat_ky where ban_ghi=$1',
      [id1],
    );
    expect(nk[0]?.n).toBe(1);
  });

  it('lỗi nghiệp vụ (4xx) cũng được lưu để gửi lại không đổi kết quả', async () => {
    const khoa = 'op-0002-abcdefgh';
    const r1 = await goi(voiKhoa(hNhap, khoa), 'POST', '/api/ho', hoMau({ ma_ho: 'OFF1' }));
    expect(r1.status).toBe(409); // trùng mã hộ
    const r2 = await goi(voiKhoa(hNhap, khoa), 'POST', '/api/ho', hoMau({ ma_ho: 'OFF1' }));
    expect(r2.status).toBe(409);
    expect(r2.headers.get('idempotent-replayed')).toBe('true');
  });

  it('khoá sai định dạng 400; dùng lại cho yêu cầu khác 422; khoá theo người dùng', async () => {
    expect(
      (await goi(voiKhoa(hNhap, 'ngan'), 'POST', '/api/ho', hoMau({ ma_ho: 'X' }))).status,
    ).toBe(400);
    const khoa = 'op-0003-abcdefgh';
    await goi(voiKhoa(hNhap, khoa), 'POST', '/api/ho', hoMau({ ma_ho: 'OFF3' }));
    const khac = await goi(voiKhoa(hNhap, khoa), 'POST', '/api/doi-tuong', {
      ho_id: 'x',
      ho_ten: 'a',
    });
    expect(khac.status).toBe(422);
    // Người dùng khác cùng khoá là yêu cầu độc lập
    const r = await goi(voiKhoa(hQL, khoa), 'POST', '/api/ho', hoMau({ ma_ho: 'OFF3B' }));
    expect(r.status).toBe(201);
  });

  it('không có khoá thì hành vi cũ (không lưu khoá)', async () => {
    const dem = async () =>
      (await db.query<{ n: number }>('select count(*)::int as n from qlld.yeu_cau_da_xu_ly'))[0]!.n;
    const truoc = await dem();
    await goi(hNhap, 'POST', '/api/ho', hoMau({ ma_ho: 'OFF4' }));
    expect(await dem()).toBe(truoc);
  });
});

describe('phát hiện xung đột phiên bản', () => {
  it('PUT với cơ sở đúng qua; cơ sở cũ trả 409 kèm bản hiện tại; sai định dạng 400', async () => {
    const tao = await json<{ id: string; sua_luc: string }>(
      await goi(hNhap, 'POST', '/api/ho', hoMau({ ma_ho: 'XD1' })),
    );
    const v1 = tao.sua_luc;
    const ok = await goi({ ...hNhap, 'x-co-so-sua-luc': v1 }, 'PUT', `/api/ho/${tao.id}`, {
      ho_ten_chu_ho: 'Bản A',
    });
    expect(ok.status).toBe(200);
    const stale = await goi({ ...hNhap, 'x-co-so-sua-luc': v1 }, 'PUT', `/api/ho/${tao.id}`, {
      ho_ten_chu_ho: 'Bản B',
    });
    expect(stale.status).toBe(409);
    const body = await json<{ loi: string; ban_hien_tai: { ho_ten_chu_ho: string } }>(stale);
    expect(body.loi).toBe('xung_dot');
    expect(body.ban_hien_tai.ho_ten_chu_ho).toBe('Bản A');
    expect(
      (
        await goi({ ...hNhap, 'x-co-so-sua-luc': 'khong-phai-ngay' }, 'PUT', `/api/ho/${tao.id}`, {
          ho_ten_chu_ho: 'x',
        })
      ).status,
    ).toBe(400);
    const dung = await goi(hNhap, 'PUT', `/api/ho/${tao.id}`, {
      ho_ten_chu_ho: 'Ghi đè không cơ sở',
    });
    expect(dung.status).toBe(200);
  });

  it('đối tượng cũng kiểm phiên bản', async () => {
    const ho = await json<{ id: string }>(
      await goi(hNhap, 'POST', '/api/ho', hoMau({ ma_ho: 'XD2' })),
    );
    const dt = await json<{ id: string; sua_luc: string }>(
      await goi(hNhap, 'POST', '/api/doi-tuong', { ho_id: ho.id, ho_ten: 'Gốc' }),
    );
    await goi(hNhap, 'PUT', `/api/doi-tuong/${dt.id}`, { ho_ten: 'Đã đổi' });
    const stale = await goi(
      { ...hNhap, 'x-co-so-sua-luc': dt.sua_luc },
      'PUT',
      `/api/doi-tuong/${dt.id}`,
      {
        ho_ten: 'Cũ',
      },
    );
    expect(stale.status).toBe(409);
  });
});
