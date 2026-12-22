// Địa chỉ thường trú của hộ (Phase 12): "Tổ N, ấp X, xã Y, tỉnh Z", do máy chủ dựng từ cột tổ cũ, ấp cũ, địa bàn - không
// nhận chuỗi tự do (dữ liệu nhập từ hệ thống cũ lẫn tên xã/huyện trước sáp nhập, lỗi chính tả, viết hoa tuỳ ý).
// Ấp: ấp cũ nếu có (số tổ là tổ của ấp cũ), không thì ấp mới của địa bàn. Tên trong danh mục có thể kèm hoặc không kèm chữ
// "Ấp/Xã/Tỉnh": bỏ rồi gắn lại tiền tố viết thường theo cấp.
// Tệp này không import gì: công cụ Node (tools/nhap-du-lieu) import thẳng tệp .ts này để dùng chung đúng một câu SQL.

const boTienTo = (cot: string) =>
  `regexp_replace(${cot}, '^\\s*(Ấp|ấp|ẤP|Xã|xã|XÃ|Tỉnh|tỉnh|TỈNH)\\s+', '')`;

// Biểu thức SQL trả địa chỉ ('' nếu thiếu danh mục). Tham số là biểu thức SQL (tên cột hoặc $n có ép kiểu).
export function diaChiSql(diaBan: string, apCu: string, toCu: string): string {
  return `coalesce((
    select concat_ws(', ',
      case when ${toCu} is not null then 'Tổ ' || ${toCu} end,
      'ấp ' || ${boTienTo(`coalesce(
        (select ac.ten from qlld.ap_cu ac where ac.ma = ${apCu}),
        (select dbt_thon.ten from qlld.dia_ban dbt_thon
          where dbt_thon.duong_dan = ${diaBan} and dbt_thon.cap = 'thon'))`)},
      'xã ' || ${boTienTo('xa.ten')},
      'tỉnh ' || ${boTienTo('tinh.ten')})
    from qlld.dia_ban xa
    left join qlld.dia_ban tinh on tinh.duong_dan = split_part(xa.duong_dan, '/', 1) and tinh.cap = 'tinh'
    where xa.cap = 'xa'
      and xa.duong_dan = split_part(${diaBan}, '/', 1) || '/' || split_part(${diaBan}, '/', 2)
  ), '')`;
}

// Đổi tên địa bàn/ấp cũ trong danh mục KHÔNG tự dựng lại ho.dia_chi: chạy lại tools/nhap-du-lieu/chuan-hoa-ho.mjs --ghi.
// Dựng lại địa chỉ của những hộ thoả điều kiện `dieuKien` (dùng bí danh h), chỉ ghi dòng thật sự đổi. Không đổi sua_luc:
// địa chỉ là cột suy ra, thao tác đang chờ trên máy khác không nên vì nó mà gặp xung đột.
export function capNhatDiaChiSql(dieuKien: string): string {
  return `update qlld.ho h set dia_chi = ${diaChiSql('h.dia_ban', 'h.ap_cu', 'h.to_cu')}
    where (${dieuKien}) and h.dia_chi is distinct from ${diaChiSql('h.dia_ban', 'h.ap_cu', 'h.to_cu')}`;
}
