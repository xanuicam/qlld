import { beforeAll, describe, expect, it, vi } from 'vitest';
import { docViTri, ghiViTri, TIEU_DE_VI_TRI, TIEU_DE_VI_TRI_HANG_DOI } from '@qlld/shared';
import worker from './index';
import { dungMoiTruong, hoMau, RANH_GIOI_THU, type Tieude } from './thu-nghiem';
import { docRanhGioi, trongRanhGioi } from './vi-tri';

const PHUT = 60_000;
const GIO = 60 * PHUT;
// Ô thử: kinh độ 100-100,1; vĩ độ 5-5,1. 0,001 độ vĩ ~ 111 m.
const o = (p: { lat?: number; lng?: number; saiSo?: number; tuoi?: number } = {}): Tieude => ({
  [TIEU_DE_VI_TRI]: ghiViTri({
    lat: p.lat ?? 5.05,
    lng: p.lng ?? 100.05,
    saiSo: p.saiSo ?? 20,
    luc: Date.now() - (p.tuoi ?? 0),
  }),
});

describe('docRanhGioi', () => {
  const vong = RANH_GIOI_THU[0]![0]!;
  it('đọc Polygon, MultiPolygon, Feature, FeatureCollection', () => {
    const g = { type: 'Polygon', coordinates: [vong] };
    for (const j of [
      g,
      { type: 'MultiPolygon', coordinates: [[vong]] },
      { type: 'Feature', geometry: g },
      { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: g }] },
    ])
      expect(docRanhGioi(JSON.stringify(j))).toEqual(RANH_GIOI_THU);
  });
  it('thiếu hoặc hỏng thì null (nơi gọi từ chối phục vụ), không thành "đâu cũng được"', () => {
    for (const j of [
      undefined,
      '',
      'x',
      '{}',
      '{"type":"FeatureCollection","features":[]}',
      '{"type":"Polygon","coordinates":[]}',
      '{"type":"Polygon","coordinates":[[[1,2],[3,4]]]}',
      '{"type":"Polygon","coordinates":[[["a",2],[3,4],[5,6],[1,2]]]}',
    ])
      expect(docRanhGioi(j)).toBeNull();
  });
});

describe('trongRanhGioi', () => {
  it('trong, ngoài, sát ranh trong vùng đệm, trong lỗ', () => {
    expect(trongRanhGioi(RANH_GIOI_THU, 5.05, 100.05, 0)).toBe(true);
    expect(trongRanhGioi(RANH_GIOI_THU, 5.2, 100.05, 200)).toBe(false);
    expect(trongRanhGioi(RANH_GIOI_THU, 4.999, 100.05, 200)).toBe(true); // ~111 m ngoài ranh
    expect(trongRanhGioi(RANH_GIOI_THU, 4.997, 100.05, 200)).toBe(false); // ~334 m
    expect(trongRanhGioi(RANH_GIOI_THU, 4.997, 100.05, 400)).toBe(true);
    const lo = [
      [100.04, 5.04],
      [100.06, 5.04],
      [100.06, 5.06],
      [100.04, 5.06],
      [100.04, 5.04],
    ] as const;
    expect(trongRanhGioi([[RANH_GIOI_THU[0]![0]!, lo]], 5.05, 100.05, 200)).toBe(false);
  });
});

describe('header vị trí', () => {
  it('ghi rồi đọc lại; từ chối chuỗi lạ', () => {
    const v = { lat: 10.12345, lng: 104.98765, saiSo: 12.2, luc: 1_700_000_000_000 };
    expect(ghiViTri(v)).toBe('10.1235,104.9877,13,1700000000000');
    expect(docViTri(ghiViTri(v))).toMatchObject({ saiSo: 13, luc: v.luc });
    for (const s of ['', '1,2,3', '91,0,1,1', '0,181,1,1', 'NaN,1,1,1', '1,1,-5,1', '1,1,1e3,1'])
      expect(docViTri(s)).toBeNull();
  });
});

describe('API đòi vị trí trong xã', () => {
  let mt: Awaited<ReturnType<typeof dungMoiTruong>>;
  let h: Tieude;
  beforeAll(async () => {
    mt = await dungMoiTruong();
    h = await mt.dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
  });
  const doc = async (them: Tieude) => {
    const r = await mt.app.request('/api/ho', { headers: { ...h, ...them } });
    return { status: r.status, than: (await r.json()) as { loi?: string; ly_do?: string } };
  };

  it('đúng chỗ, đúng lúc thì qua; sai thì 428/403 kèm lý do', async () => {
    expect((await doc(o())).status).toBe(200);
    expect((await doc(o({ lat: 4.999 }))).status).toBe(200);
    // Vùng đệm 5 km quanh ranh (ADR-0005 sửa đổi 1): ~2,8 km ngoài ranh vẫn qua, ~6,7 km thì chặn.
    expect((await doc(o({ lat: 4.975 }))).status).toBe(200);
    expect(await doc(o({ lat: 4.94 }))).toEqual({ status: 403, than: { loi: 'ngoai_ranh_gioi' } });
    expect(await doc({})).toEqual({ status: 428, than: { loi: 'can_vi_tri', ly_do: 'thieu' } });
    expect((await doc({ [TIEU_DE_VI_TRI]: 'x' })).than.ly_do).toBe('sai_dinh_dang');
    expect((await doc(o({ tuoi: 3 * PHUT }))).than.ly_do).toBe('sai_thoi_diem');
    expect((await doc(o({ tuoi: -5 * PHUT }))).than.ly_do).toBe('sai_thoi_diem');
    expect((await doc(o({ saiSo: 1001 }))).than.ly_do).toBe('sai_so_lon');
    expect(await doc(o({ lat: 6 }))).toEqual({ status: 403, than: { loi: 'ngoai_ranh_gioi' } });
  });

  it('mọi nhóm tuyến dữ liệu và tuyến lạ đều bị chặn khi thiếu vị trí', async () => {
    for (const u of [
      'ho',
      'dia-ban',
      'ky',
      'doi-tuong',
      'kiem-tra/tong-hop',
      'bien-dong',
      'bao-cao/tong-hop?dinh_dang=xlsx',
      'thong-ke/trang-chu',
      'khong-co',
    ])
      expect((await mt.app.request(`/api/${u}`, { headers: h })).status, u).toBe(428);
  });

  it('chưa đăng nhập vẫn là 401; /toi và đăng xuất không đòi vị trí', async () => {
    expect((await mt.app.request('/api/ho', { headers: o() })).status).toBe(401);
    expect((await mt.app.request('/api/toi', { headers: h })).status).toBe(200);
    const r = await mt.dangNhapGia({ id: 'ra', vaiTro: 'xem', diaBan: 'AG/NC' });
    expect((await mt.app.request('/api/dang-xuat', { method: 'POST', headers: r })).status).toBe(
      200,
    );
  });

  it('hàng đợi: vị trí cũ tới 24 giờ chỉ cho thao tác ghi có khoá chống trùng, vẫn phải trong xã', async () => {
    const danhDau = { [TIEU_DE_VI_TRI_HANG_DOI]: '1' };
    const ghi = async (ma: string, them: Tieude) =>
      (
        await mt.app.request('/api/ho', {
          method: 'POST',
          headers: { ...h, ...them },
          body: JSON.stringify(hoMau({ ma_ho: ma })),
        })
      ).status;
    const khoa = (k: string) => ({ 'idempotency-key': `vi-tri-${k}` });
    const cu = o({ tuoi: 20 * GIO });
    expect(await ghi('VT1', { ...cu, ...danhDau, ...khoa('0001') })).toBe(201);
    expect(await ghi('VT2', { ...cu, ...khoa('0002') })).toBe(428);
    expect(await ghi('VT2', { ...cu, ...danhDau })).toBe(428);
    expect(await ghi('VT2', { ...o({ tuoi: 25 * GIO }), ...danhDau, ...khoa('0003') })).toBe(428);
    expect(await ghi('VT2', { ...o({ tuoi: GIO, lat: 6 }), ...danhDau, ...khoa('0004') })).toBe(
      403,
    );
    expect((await doc({ ...cu, ...danhDau, ...khoa('0005') })).status).toBe(428);
    const baoCao = await mt.app.request('/api/bao-cao/tuy-bien', {
      method: 'POST',
      headers: { ...h, ...cu, ...danhDau, ...khoa('0006') },
      body: '{}',
    });
    expect(baoCao.status).toBe(428); // POST nhưng chỉ đọc
  });

  it('không để lại toạ độ trong CSDL, phản hồi hay log', async () => {
    const log = ['log', 'error', 'warn'].map((k) =>
      vi.spyOn(console, k as 'log').mockImplementation(() => {}),
    );
    const r = await mt.app.request('/api/ho', {
      method: 'POST',
      headers: { ...h, ...o({ lat: 5.0612, lng: 100.0734 }), 'idempotency-key': 'vi-tri-0009' },
      body: JSON.stringify(hoMau({ ma_ho: 'VT9' })),
    });
    expect(r.status).toBe(201);
    const bang = await mt.db.query(
      `select to_jsonb(n)::text as x from qlld.nhat_ky n
       union all select to_jsonb(y)::text from qlld.yeu_cau_da_xu_ly y`,
    );
    const tatCa =
      JSON.stringify(bang) + (await r.text()) + JSON.stringify(log.map((l) => l.mock.calls));
    for (const l of log) l.mockRestore();
    expect(bang.length).toBeGreaterThan(0);
    expect(tatCa).not.toContain('5.0612');
    expect(tatCa).not.toContain('100.0734');
  });
});

it('Worker thiếu RANH_GIOI: 503, không phục vụ khi chưa có ranh giới', async () => {
  const env = { DATABASE_URL: 'postgres://u@127.0.0.1:1/x', OIDC_CLIENT_ID: 'qlld' };
  const r = await worker.fetch(new Request('https://x/api/ho'), env, {} as ExecutionContext);
  expect(r.status).toBe(503);
  expect(await r.json()).toEqual({ loi: 'chua_cau_hinh' });
});
