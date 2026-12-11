// Logic lịch thuần (không phụ thuộc DOM) để test được. Tuần bắt đầu từ thứ Hai theo thói quen Việt Nam.

export const THU = [
  'Thứ hai',
  'Thứ ba',
  'Thứ tư',
  'Thứ năm',
  'Thứ sáu',
  'Thứ bảy',
  'Chủ nhật',
] as const;
export const THU_NGAN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export const laNamNhuan = (n: number) => (n % 4 === 0 && n % 100 !== 0) || n % 400 === 0;

export function soNgayTrongThang(nam: number, thang: number): number {
  // thang: 1-12
  if (thang === 2) return laNamNhuan(nam) ? 29 : 28;
  return [4, 6, 9, 11].includes(thang) ? 30 : 31;
}

// 0 = Thứ hai ... 6 = Chủ nhật (Date.getDay: 0 = Chủ nhật).
export const chiSoThu = (d: Date) => (d.getDay() + 6) % 7;

export interface Ngay {
  nam: number;
  thang: number;
  ngay: number;
}

// Lưới tháng: các hàng 7 ô, ô ngoài tháng là null; luôn đủ hàng cuối.
export function luoiThang(nam: number, thang: number): (number | null)[][] {
  const dau = chiSoThu(new Date(nam, thang - 1, 1));
  const so = soNgayTrongThang(nam, thang);
  const o: (number | null)[] = [
    ...Array<null>(dau).fill(null),
    ...Array.from({ length: so }, (_, i) => i + 1),
  ];
  while (o.length % 7 !== 0) o.push(null);
  const hang: (number | null)[][] = [];
  for (let i = 0; i < o.length; i += 7) hang.push(o.slice(i, i + 7));
  return hang;
}

export function chuyenThang(
  nam: number,
  thang: number,
  delta: number,
): { nam: number; thang: number } {
  const t = nam * 12 + (thang - 1) + delta;
  return { nam: Math.floor(t / 12), thang: (((t % 12) + 12) % 12) + 1 };
}

export const dinhDangNgay = (d: Date) =>
  `${THU[chiSoThu(d)]}, ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;

export const cungNgay = (a: Ngay, d: Date) =>
  a.nam === d.getFullYear() && a.thang === d.getMonth() + 1 && a.ngay === d.getDate();
