// Đoạn SQL dùng chung cho báo cáo và thống kê. $1 = phạm vi địa bàn, $2 = năm kỳ, $3/$4 = trần tháng tuổi nam/nữ.

export const TRONG_PHAM_VI = (cot: string, tham: string) =>
  `(${cot} = ${tham} or left(${cot}, length(${tham}) + 1) = ${tham} || '/')`;

// Tên hiển thị của địa bàn trong báo cáo: tên ấp; cấp tỉnh/xã đều là "Xã Núi Cấm" (hệ thống của UBND xã, không nhắc
// tên tỉnh; cùng quy tắc với tenDiaBan ở giao diện). Không bao giờ đưa đường dẫn thô ra báo cáo.
export const TEN_DIA_BAN = (cot: string) =>
  `coalesce((select case when x.cap in ('tinh', 'xa') then 'Xã Núi Cấm' else x.ten end
    from qlld.dia_ban x where x.duong_dan = ${cot}), ${cot})`;

// Số tháng tuổi tại 31/12 của kỳ ($2). PHẢI cùng công thức với tuoiThang() ở packages/shared.
export const TUOI_THANG = `(($2::int - extract(year from d.ngay_sinh)::int) * 12 + (12 - extract(month from d.ngay_sinh)::int))`;
// $3 = trần tháng của nam, $4 = trần tháng của nữ (từ nguồn duy nhất tuoiNghiHuuToiDaThang).
export const TRONG_TUOI_LD = `(d.ngay_sinh is not null and d.gioi_tinh is not null and ${TUOI_THANG} >= 180
  and ${TUOI_THANG} < case d.gioi_tinh when 'nam' then $3::int else $4::int end)`;

// Ấp cũ trước sáp nhập (ADR-0008): tên, và thứ tự hộ theo ấp cũ → tổ → số sổ → mã hộ (số thì so theo số).
export const TEN_AP_CU = (cot: string) =>
  `coalesce((select a.ten from qlld.ap_cu a where a.ma = ${cot}), '')`;
export const THU_TU_HO = (h: string) =>
  `(select a.thu_tu from qlld.ap_cu a where a.ma = ${h}.ap_cu) nulls last, ${h}.to_cu nulls last,
   ${h}.so_so nulls last, (case when ${h}.ma_ho ~ '^[0-9]{1,9}$' then ${h}.ma_ho::int end) nulls last, ${h}.ma_ho`;
