// Độ tuổi lao động theo Bộ luật Lao động 2019 (Điều 169): từ đủ 15 tuổi; tuổi nghỉ hưu bình thường tăng dần:
// nam 60 tuổi 3 tháng năm 2021, mỗi năm +3 tháng đến 62 tuổi (2028);
// nữ 55 tuổi 4 tháng năm 2021, mỗi năm +4 tháng đến 60 tuổi (2035).
// Tính theo THÁNG để so sánh chính xác; mốc tuổi tính tại 31/12 của năm kỳ nhập liệu.

export const TUOI_TOI_THIEU_THANG = 15 * 12;

export function tuoiNghiHuuToiDaThang(gioiTinh: 'nam' | 'nu', nam: number): number {
  const soNamKeTu2021 = Math.max(0, nam - 2020); // 2021 => 1
  if (gioiTinh === 'nam') return Math.min(62 * 12, 60 * 12 + 3 * soNamKeTu2021);
  return Math.min(60 * 12, 55 * 12 + 4 * soNamKeTu2021);
}

// Số tháng tròn tại 31/12/<nam>: (nam - năm sinh) * 12 + (12 - tháng sinh). Đúng với mọi ngày sinh vì
// 31/12 không bao giờ đứng trước ngày sinh trong cùng tháng. SQL dùng đúng công thức này (apps/api/src/bao-cao.ts).
export function tuoiThang(ngaySinh: string, nam: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ngaySinh);
  if (!m) return null;
  const [, y, mo, d] = m.map(Number) as [number, number, number, number];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return (nam - y) * 12 + (12 - mo);
}

export function trongTuoiLaoDong(
  gioiTinh: 'nam' | 'nu' | null,
  ngaySinh: string | null,
  nam: number,
): boolean {
  if (!gioiTinh || !ngaySinh) return false;
  const t = tuoiThang(ngaySinh, nam);
  if (t === null) return false;
  return t >= TUOI_TOI_THIEU_THANG && t < tuoiNghiHuuToiDaThang(gioiTinh, nam);
}
