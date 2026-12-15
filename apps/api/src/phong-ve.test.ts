import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '@qlld/db';
import { KICH_THUOC_TOI_DA, taoApp } from './app';
import { bamSha256 } from './bao-mat';
import { KhoDemBoNho } from './gioi-han';
import type { CauHinhOidc, ThanhPhanOidc } from './oidc';
import { KhoPhienBoNho } from './phien';
import { RANH_GIOI_THU, viTriThu } from './thu-nghiem';

const CHI_TIET = 'Key (ho_ten)=(Người Bịa) already exists';

async function dung() {
  const nem = async () => {
    throw Object.assign(new Error(CHI_TIET), { code: '23505', detail: CHI_TIET });
  };
  const khoPhien = new KhoPhienBoNho();
  await khoPhien.luu({
    maBam: await bamSha256('ma'),
    nguoiDung: 'u',
    vaiTro: 'quan_ly',
    diaBan: 'AG/NC',
    csrf: 'csrf',
    hetHan: Date.now() + 60_000,
  });
  const app = taoApp({
    oidc: {} as CauHinhOidc,
    thanhPhanOidc: {} as ThanhPhanOidc,
    khoPhien,
    khoDem: new KhoDemBoNho(),
    ranhGioi: RANH_GIOI_THU,
    db: { query: nem, giaoDich: nem } as unknown as Db,
  });
  const dau = {
    ...viTriThu(),
    cookie: '__Host-qlld_phien=ma',
    'x-csrf-token': 'csrf',
    'content-type': 'application/json',
  };
  return { app, dau };
}

describe('phòng vệ chung của API', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lỗi CSDL: không lộ nội dung ở phản hồi lẫn log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app, dau } = await dung();
    const r = await app.request('/api/ho', { headers: dau });
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({ loi: 'loi_may_chu' });
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(JSON.stringify(log.mock.calls)).not.toContain('Người Bịa');
    expect(JSON.stringify(log.mock.calls)).toContain('23505');
  });

  it('thân yêu cầu quá lớn: 413 trước khi chạm CSDL', async () => {
    const { app, dau } = await dung();
    const body = JSON.stringify({ x: 'a'.repeat(KICH_THUOC_TOI_DA) });
    const r = await app.request('/api/ho', {
      method: 'POST',
      headers: { ...dau, 'content-length': String(body.length) },
      body,
    });
    expect(r.status).toBe(413);
    expect(await r.json()).toEqual({ loi: 'yeu_cau_qua_lon' });
  });
});
