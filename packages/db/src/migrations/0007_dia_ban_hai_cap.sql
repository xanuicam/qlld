-- Bỏ cấp huyện: chính quyền địa phương hai cấp (tỉnh, xã) từ 01/7/2025. Mã địa bàn còn 1-3 đoạn:
-- tỉnh / xã / ấp (khớp CAP_DIA_BAN ở packages/shared/src/dia-ban.ts).
-- Chạy lại được: bỏ ràng buộc cũ (nếu có) rồi thêm lại. Dừng nếu còn địa bàn cấp huyện hoặc mã 4 đoạn.
do $$ begin
  if exists (select 1 from qlld.dia_ban where cap = 'huyen' or duong_dan ~ '^([^/]+/){3}') then
    raise exception 'Con dia ban cap huyen hoac ma 4 doan: chuyen ve dang tinh/xa/ap truoc';
  end if;
end $$;

alter table qlld.dia_ban drop constraint if exists dia_ban_duong_dan_check;
alter table qlld.dia_ban drop constraint if exists dia_ban_cap_check;
alter table qlld.dia_ban add constraint dia_ban_duong_dan_check
  check (duong_dan ~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+){0,2}$');
-- Cấp phải khớp số đoạn của mã, như phanTichDiaBan ở ứng dụng.
alter table qlld.dia_ban add constraint dia_ban_cap_check check (
  cap = (array['tinh','xa','thon'])[array_length(string_to_array(duong_dan, '/'), 1)]
);
