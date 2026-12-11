import { describe, expect, it } from 'vitest';
import { capCao } from './dia-ban';

describe('capCao', () => {
  it('tỉnh cao hơn xã, xã không cao hơn tỉnh', () => {
    expect(capCao('tinh', 'xa')).toBe(true);
    expect(capCao('xa', 'tinh')).toBe(false);
    expect(capCao('xa', 'xa')).toBe(false);
  });
});
