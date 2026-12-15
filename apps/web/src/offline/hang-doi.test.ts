import { describe, expect, it } from 'vitest';
import { HangDoi, KhoBoNho, type HamGui, type PhanHoi } from './hang-doi';

let dem = 0;
const tao = (kho = new KhoBoNho(), nguoi = 'A') => {
  let t = 0;
  const h = new HangDoi(
    kho,
    () => `id-${++dem}`,
    () => ++t,
  );
  h.datNguoi(nguoi);
  return h;
};
const xepHo = (h: HangDoi, nhan: string, url = '/api/ho') =>
  h.xep({ method: 'POST', url, body: { x: nhan }, nhan });
const ph = (status: number, json: unknown = {}): PhanHoi => ({ status, json });

describe('HangDoi.dongBo', () => {
  it('gửi theo thứ tự, xoá thao tác thành công, kèm khoá chống trùng', async () => {
    const h = tao();
    const a = await xepHo(h, 'A');
    const b = await xepHo(h, 'B');
    const da: string[] = [];
    const gui: HamGui = async (op) => (da.push(op.id), ph(201));
    const kq = await h.dongBo(gui);
    expect(da).toEqual([a.id, b.id]);
    expect(kq).toMatchObject({ daDongBo: 2, conCho: 0, dungVi: 'het' });
    expect(await h.danhSach()).toEqual([]);
  });

  it('mất mạng: dừng giữ thứ tự, thao tác sau không bị gửi, đếm số lần thử', async () => {
    const h = tao();
    await xepHo(h, 'A');
    await xepHo(h, 'B');
    let goi = 0;
    const kq = await h.dongBo(async () => {
      goi += 1;
      throw new TypeError('Failed to fetch');
    });
    expect(goi).toBe(1);
    expect(kq).toMatchObject({ daDongBo: 0, conCho: 2, dungVi: 'mang' });
    expect((await h.danhSach())[0]?.soLanThu).toBe(1);
  });

  it('5xx/429/đang xử lý: dừng để thử lại; 401: cần đăng nhập', async () => {
    for (const [status, json, vi] of [
      [503, {}, 'may_chu'],
      [429, {}, 'may_chu'],
      [409, { loi: 'dang_xu_ly' }, 'may_chu'],
      [401, {}, 'dang_nhap'],
    ] as const) {
      const h = tao();
      await xepHo(h, 'A');
      const kq = await h.dongBo(async () => ph(status, json));
      expect(kq.dungVi).toBe(vi);
      expect(kq.conCho).toBe(1);
      // Bị hãm tốc độ (429) không tính là lần thử hỏng: không hiện "Chưa gửi được" sau vài lượt.
      if (status === 429) expect((await h.danhSach())[0]?.soLanThu).toBe(0);
      if (status === 503) expect((await h.danhSach())[0]?.soLanThu).toBe(1);
    }
  });

  it('lỗi nghiệp vụ: đánh dấu lỗi, không thử lại, thao tác khác vẫn chạy', async () => {
    const h = tao();
    const a = await xepHo(h, 'A');
    await xepHo(h, 'B');
    const kq = await h.dongBo(async (op) =>
      op.id === a.id ? ph(409, { loi: 'trung_ma_ho' }) : ph(201),
    );
    expect(kq).toMatchObject({ daDongBo: 1, loi: 1, conCho: 0, dungVi: 'het' });
    const con = await h.danhSach();
    expect(con).toHaveLength(1);
    expect(con[0]).toMatchObject({ trangThai: 'loi', lyDo: 'trung_ma_ho' });
    // đồng bộ lại không gửi thao tác lỗi nữa
    let goi = 0;
    await h.dongBo(async () => (goi++, ph(201)));
    expect(goi).toBe(0);
  });
});

describe('xung đột', () => {
  async function tinhHuongXungDot() {
    const h = tao();
    const op = await h.xep({
      method: 'PUT',
      url: '/api/ho/1',
      body: { dia_chi: 'mới' },
      coSo: 'v1',
      nhan: 'Sửa hộ',
    });
    await h.dongBo(async () =>
      ph(409, { loi: 'xung_dot', ban_hien_tai: { sua_luc: 'v2', dia_chi: 'của người khác' } }),
    );
    return { h, op };
  }

  it('máy chủ thắng: thao tác chuyển sang xung_dot kèm bản máy chủ', async () => {
    const { h, op } = await tinhHuongXungDot();
    const [x] = await h.danhSach();
    expect(x).toMatchObject({ id: op.id, trangThai: 'xung_dot' });
    expect((x?.banMayChu as { dia_chi: string }).dia_chi).toBe('của người khác');
  });

  it('giữ bản máy chủ: bỏ thao tác', async () => {
    const { h, op } = await tinhHuongXungDot();
    await h.giaiQuyet(op.id, 'giu_may_chu');
    expect(await h.danhSach()).toEqual([]);
  });

  it('ghi đè: gửi lại với cơ sở mới và khoá mới', async () => {
    const { h, op } = await tinhHuongXungDot();
    await h.giaiQuyet(op.id, 'ghi_de');
    const [moi] = await h.danhSach();
    expect(moi).toMatchObject({ trangThai: 'cho', coSo: 'v2', soLanThu: 0 });
    expect(moi?.id).not.toBe(op.id);
    const thay: string[] = [];
    await h.dongBo(async (o) => (thay.push(`${o.coSo}|${o.id}`), ph(200)));
    expect(thay).toEqual([`v2|${moi?.id}`]);
    expect(await h.danhSach()).toEqual([]);
  });
});

describe('máy dùng chung và token cũ', () => {
  it('người B không thấy, không gửi, không xoá thao tác của người A', async () => {
    const kho = new KhoBoNho();
    const a = tao(kho, 'A');
    await xepHo(a, 'của A');
    const b = tao(kho, 'B');
    let goi = 0;
    await b.dongBo(async () => (goi++, ph(201)));
    expect(goi).toBe(0);
    expect(await b.danhSach()).toEqual([]);
    await b.xoaHet();
    expect(await a.danhSach()).toHaveLength(1);
  });

  it('phiên đã là của người khác: dừng, giữ thao tác; token CSRF cũ: giữ để thử lại', async () => {
    for (const [status, loi, vi] of [
      [409, 'khac_nguoi_dung', 'dang_nhap'],
      [403, 'csrf_khong_hop_le', 'may_chu'],
    ] as const) {
      const h = tao();
      await xepHo(h, 'A');
      const kq = await h.dongBo(async () => ph(status, { loi }));
      expect(kq).toMatchObject({ dungVi: vi, conCho: 1, loi: 0 });
    }
  });
});

describe('vị trí', () => {
  it('chỉ thiếu vị trí hiện tại: dừng, giữ thao tác; ngoài xã lúc tạo: lỗi', async () => {
    const h = tao();
    const a = await xepHo(h, 'A');
    await h.ganViTri(a.id, { lat: 5, lng: 100, saiSo: 10, luc: 1 });
    expect((await h.danhSach())[0]?.viTri?.lat).toBe(5);
    const dung = await h.dongBo(async () => ({
      ...ph(403, { loi: 'ngoai_ranh_gioi' }),
      tamDung: true,
    }));
    expect(dung).toMatchObject({ conCho: 1, loi: 0, dungVi: 'may_chu' });
    expect(await h.dongBo(async () => ph(403, { loi: 'ngoai_ranh_gioi' }))).toMatchObject({
      conCho: 0,
      loi: 1,
    });
  });
});

it('thao tác bị bản giao diện cũ ghi lỗi can_vi_tri: vẫn là đang chờ và được gửi lại', async () => {
  const kho = new KhoBoNho();
  const h = tao(kho);
  const a = await xepHo(h, 'A');
  await kho.dat({ ...a, trangThai: 'loi', lyDo: 'can_vi_tri' });
  expect((await h.danhSach())[0]?.trangThai).toBe('cho');
  expect(await h.dongBo(async () => ph(201))).toMatchObject({ daDongBo: 1, conCho: 0 });
});

describe('sửa tiếp thao tác đang chờ', () => {
  it('PUT cùng bản ghi: giữ một thao tác, nội dung mới, cơ sở cũ, khoá mới', async () => {
    const h = tao();
    const put = (x: string, coSo: string) =>
      h.xep({ method: 'PUT', url: '/api/ho/1', body: { x }, coSo, nhan: 'Sửa' });
    const cu = await put('lần 1', 'v1');
    await put('lần 2', 'v1');
    const ds = await h.danhSach();
    expect(ds).toHaveLength(1);
    expect(ds[0]).toMatchObject({ body: { x: 'lần 2' }, coSo: 'v1' });
    expect(ds[0]?.id).not.toBe(cu.id);
  });

  it('POST chỉ thay khi chỉ rõ thao tác cũ; hai hộ mới khác nhau vẫn là hai thao tác', async () => {
    const h = tao();
    const a = await xepHo(h, 'hộ 1');
    await xepHo(h, 'hộ 2');
    expect(await h.danhSach()).toHaveLength(2);
    await h.xep({ method: 'POST', url: '/api/ho', body: {}, nhan: 'hộ 1 sửa', thayThe: a.id });
    expect((await h.danhSach()).map((o) => o.nhan)).toEqual(['hộ 1 sửa', 'hộ 2']);
  });

  it('mở lại biểu mẫu thấy bản đang chờ, nên lần sửa sau không làm mất lần sửa trước', async () => {
    const h = tao();
    const url = '/api/doi-tuong/1';
    const goc = { id: '1', ngay_sinh: null as string | null, hoc_van: null as string | null };
    await h.xep({ method: 'PUT', url, body: { ngay_sinh: '1990-05-01' }, nhan: 'Sửa' });
    expect(await h.phuThaoTacCho(url, goc)).toEqual({ ...goc, ngay_sinh: '1990-05-01' });
    expect(await h.phuThaoTacCho('/api/doi-tuong/2', goc)).toEqual(goc);
  });

  it('bỏ thao tác trong lúc đang gửi: gửi hỏng không làm nó sống lại', async () => {
    const h = tao();
    const a = await xepHo(h, 'A');
    await h.dongBo(async () => {
      await h.bo(a.id);
      throw new TypeError('mất mạng');
    });
    expect(await h.danhSach()).toEqual([]);
  });
});
