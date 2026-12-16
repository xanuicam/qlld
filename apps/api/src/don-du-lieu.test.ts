import { describe, expect, it, vi } from 'vitest';
import { taoDbThuNghiem } from '@qlld/db/src/pglite';
import { donDuLieu } from './don-du-lieu';

describe('dọn dữ liệu theo lịch', () => {
  it('gọi hàm dọn của CSDL, log chỉ có số lượng', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await donDuLieu(await taoDbThuNghiem());
    expect(log).toHaveBeenCalledWith(
      'don_du_lieu',
      '{"ho":0,"phien":0,"nhat_ky":0,"yeu_cau":0,"doi_tuong":0}',
    );
    log.mockRestore();
  });
});
