import { describe, expect, it } from 'vitest';
import { HangDoi, KhoBoNho, type HamGui, type PhanHoi } from './hang-doi';

let dem = 0;
const tao = () =>
  new HangDoi(
    new KhoBoNho(),
    () => `id-${++dem}`,
    (() => {
      let t = 0;
      return () => ++t;
    })(),
  );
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
