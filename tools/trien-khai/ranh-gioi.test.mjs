import { describe, expect, it } from 'vitest';
import { gonRanhGioi, TOI_DA_BYTE } from './ranh-gioi.mjs';

// Vòng tròn bịa bán kính ~5 km, nhiều điểm hơn mức một secret chứa được.
const vong = Array.from({ length: 2001 }, (_, i) => {
  const g = ((i % 2000) / 2000) * 2 * Math.PI;
  return [100 + 0.045 * Math.cos(g), 5 + 0.045 * Math.sin(g)];
});

describe('gonRanhGioi', () => {
  it('rút xuống dưới 5 KB, giữ vòng kín, sai lệch nhỏ', () => {
    const kq = gonRanhGioi({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [vong] } });
    expect(kq.json.length).toBeLessThanOrEqual(TOI_DA_BYTE);
    expect(kq.dungSai).toBeLessThanOrEqual(50);
    const v = JSON.parse(kq.json).coordinates[0][0];
    expect(v[0]).toEqual(v.at(-1));
    expect(v.length).toBeGreaterThan(20);
  });
  it('kiểu không hỗ trợ thì ném lỗi', () => {
    expect(() => gonRanhGioi({ type: 'Point', coordinates: [1, 2] })).toThrow();
  });
});
