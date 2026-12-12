// Đoạn SQL dùng chung cho báo cáo và thống kê. $1 = phạm vi địa bàn, $2 = năm kỳ, $3/$4 = trần tháng tuổi nam/nữ.

export const TRONG_PHAM_VI = (cot: string, tham: string) =>
  `(${cot} = ${tham} or left(${cot}, length(${tham}) + 1) = ${tham} || '/')`;

// Số tháng tuổi tại 31/12 của kỳ ($2). PHẢI cùng công thức với tuoiThang() ở packages/shared.
export const TUOI_THANG = `(($2::int - extract(year from d.ngay_sinh)::int) * 12 + (12 - extract(month from d.ngay_sinh)::int))`;
// $3 = trần tháng của nam, $4 = trần tháng của nữ (từ nguồn duy nhất tuoiNghiHuuToiDaThang).
export const TRONG_TUOI_LD = `(d.ngay_sinh is not null and d.gioi_tinh is not null and ${TUOI_THANG} >= 180
  and ${TUOI_THANG} < case d.gioi_tinh when 'nam' then $3::int else $4::int end)`;
