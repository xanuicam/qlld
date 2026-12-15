import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIEU_DE_VI_TRI, TIEU_DE_VI_TRI_HANG_DOI, type ViTri } from '@qlld/shared';
import type { Op } from './offline/hang-doi';

type Geo = (
  ok: (p: unknown) => void,
  loi: (e: { code: number }) => void,
  t: PositionOptions,
) => void;

const GIO = 60 * 60_000;
const viTri = (tuoi = 0, saiSo = 15): ViTri => ({
  lat: 5.05,
  lng: 100.05,
  saiSo,
  luc: Date.now() - tuoi,
});
const geoOk: Geo = (ok) =>
  ok({ coords: { latitude: 5.01, longitude: 100.01, accuracy: 9 }, timestamp: Date.now() });

// Trạng thái vị trí nằm ở mức module: nạp lại cho từng test.
async function nap(geo: Geo | undefined, onLine = true) {
  vi.resetModules();
  vi.stubGlobal('navigator', {
    onLine,
    ...(geo ? { geolocation: { getCurrentPosition: geo } } : {}),
  });
  return { vt: await import('./vi-tri'), db: await import('./offline/dong-bo') };
}
beforeEach(() => vi.stubGlobal('indexedDB', {}));
afterEach(() => vi.unstubAllGlobals());

describe('layViTri', () => {
  it('nhiều lời gọi dùng chung một lần đo, dùng lại trong 1 phút', async () => {
    const geo = vi.fn(geoOk);
    const { vt } = await nap(geo);
    const [a, b] = await Promise.all([vt.layViTri(), vt.layViTri()]);
    expect(a).toEqual(b);
    await vt.layViTri();
    expect(geo).toHaveBeenCalledTimes(1);
    await vt.layViTri(true);
    expect(geo).toHaveBeenCalledTimes(2);
    expect(geo.mock.calls[1]![2].maximumAge).toBe(0); // "Thử lại" phải đo mới
  });

  it('GPS quá lâu thì thử định vị thường; bị từ chối thì không thử nữa và nêu đúng lý do', async () => {
    const cham = vi.fn<Geo>((ok, loi, t) =>
      t.enableHighAccuracy ? loi({ code: 3 }) : geoOk(ok, loi, t),
    );
    expect(await (await nap(cham)).vt.layViTri()).toMatchObject({ saiSo: 9 });
    expect(cham).toHaveBeenCalledTimes(2);

    const chan = vi.fn<Geo>((_ok, loi) => loi({ code: 1 }));
    const { vt } = await nap(chan);
    expect(await vt.dauViTri()).toEqual({});
    expect(chan).toHaveBeenCalledTimes(1);
    vt.baoKetQuaViTri(428, { loi: 'can_vi_tri', ly_do: 'thieu' });
    expect(vt.docTrangThaiViTri()).toEqual({ ma: 'can_vi_tri', lyDo: 'tu_choi' });
    vt.baoKetQuaViTri(200, {});
    expect(vt.docTrangThaiViTri().ma).toBe('binh_thuong');
  });

  it('mất mạng thì không chờ định vị', async () => {
    const geo = vi.fn(geoOk);
    const { vt } = await nap(geo, false);
    expect(await vt.dauViTri()).toEqual({});
    expect(geo).not.toHaveBeenCalled();
  });
});

describe('guiOp gắn vị trí', () => {
  const op = (v?: ViTri): Op => ({
    id: 'op-00000001',
    nguoiId: 'a',
    luc: 1,
    method: 'POST',
    url: '/api/ho',
    nhan: 'x',
    trangThai: 'cho',
    soLanThu: 0,
    viTri: v,
  });
  async function gui(o: Op, loi?: string, geo: Geo = geoOk) {
    const { db } = await nap(geo);
    let dau: Record<string, string> = {};
    vi.stubGlobal('fetch', async (url: string, i: RequestInit) => {
      if (url === '/api/toi') return new Response('{"csrf":"t"}');
      dau = i.headers as Record<string, string>;
      return new Response(JSON.stringify({ loi }), { status: loi ? 403 : 201 });
    });
    return { kq: await db.guiOp(o), dau };
  }

  it('mới tạo: vị trí lúc tạo, không đánh dấu; để lâu: đánh dấu hàng đợi', async () => {
    const moi = await gui(op(viTri()));
    expect(moi.dau[TIEU_DE_VI_TRI]).toContain('5.0500,100.0500');
    expect(moi.dau[TIEU_DE_VI_TRI_HANG_DOI]).toBeUndefined();
    const cu = await gui(op(viTri(5 * GIO)));
    expect(cu.dau[TIEU_DE_VI_TRI]).toContain('5.0500,100.0500');
    expect(cu.dau[TIEU_DE_VI_TRI_HANG_DOI]).toBe('1');
  });

  it('không có vị trí lúc tạo, quá 24 giờ, ở tương lai hoặc quá kém chính xác: dùng vị trí hiện tại', async () => {
    for (const v of [undefined, viTri(24 * GIO), viTri(-24 * GIO), viTri(GIO, 5000)]) {
      const { dau } = await gui(op(v));
      expect(dau[TIEU_DE_VI_TRI]).toContain('5.0100,100.0100');
      expect(dau[TIEU_DE_VI_TRI_HANG_DOI]).toBeUndefined();
    }
  });

  it('tạo ngoài xã là lỗi; đang ở ngoài xã lúc gửi thì chỉ tạm dừng', async () => {
    expect((await gui(op(viTri(GIO)), 'ngoai_ranh_gioi')).kq.tamDung).toBe(false);
    expect((await gui(op(), 'ngoai_ranh_gioi')).kq.tamDung).toBe(true);
    expect((await gui(op(viTri()), 'can_vi_tri')).kq.tamDung).toBe(true);
  });
});
