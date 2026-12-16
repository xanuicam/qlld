-- Thời hạn lưu giữ dữ liệu cá nhân (docs/BVDLCN.md mục 4; chủ dự án uỷ quyền chốt 16/12/2026). Chạy lại được.
--   - bản ghi xoá mềm: xoá hẳn sau 90 ngày, kèm xoá giá trị trước/sau của chúng trong nhật ký;
--   - dữ liệu hộ và người lao động của kỳ đã qua 5 năm: xoá hẳn như trên;
--   - nhật ký quá 5 năm: bỏ giá trị trước/sau, giữ thời điểm, người làm, loại thao tác;
--   - phiên hết hạn quá 1 ngày, phản hồi chống gửi trùng quá 30 ngày: xoá.
-- Worker gọi hàm mỗi đêm (cron trong wrangler.toml). Hàm chạy bằng quyền chủ bảng (SECURITY DEFINER) nên qlld_app
-- không cần quyền DELETE trên ho/doi_tuong hay UPDATE trên nhat_ky; nó chỉ được gọi đúng hàm này.

-- Nhật ký vẫn bất biến với mọi người, trừ MỘT ngoại lệ: hàm dọn bỏ giá trị trước/sau, mọi cột khác giữ nguyên.
-- Cờ `qlld.dang_don` chỉ có tác dụng khi người chạy KHÔNG phải qlld_app (qlld_app tự đặt được cờ nhưng không có
-- quyền UPDATE nhat_ky; trong hàm SECURITY DEFINER thì current_user là chủ hàm).
create or replace function qlld.chan_sua_nhat_ky() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE'
     and current_setting('qlld.dang_don', true) = 'co'
     and current_user <> 'qlld_app'
     and new.truoc is null and new.sau is null
     and (new.id, new.luc, new.nguoi_dung, new.hanh_dong, new.bang, new.ban_ghi, new.dia_ban)
         is not distinct from (old.id, old.luc, old.nguoi_dung, old.hanh_dong, old.bang, old.ban_ghi, old.dia_ban)
  then
    return new;
  end if;
  raise exception 'qlld.nhat_ky la bat bien (chi INSERT)';
end $$;

-- Hàm dọn xoá hẳn theo da_xoa_luc và ky_nam, nên ứng dụng KHÔNG được tự chọn hai giá trị này (rà độc lập 16/12/2026):
-- lộ chuỗi kết nối qlld_app thì kẻ xấu đặt lùi ngày xoá rồi gọi hàm dọn là xoá hẳn được dữ liệu. Áp cho mọi vai trò
-- trừ chủ bảng; API chỉ đặt da_xoa_luc = now() (xoá mềm) hoặc null (khôi phục), không đổi ky_nam hay ho_id.
create or replace function qlld.khoa_cot_luu_giu() returns trigger language plpgsql as $$
begin
  if current_user <> 'qlld_app' then
    return new;
  end if;
  if new.da_xoa_luc is not null then
    if old.da_xoa_luc is null then
      new.da_xoa_luc := now();
    elsif new.da_xoa_luc is distinct from old.da_xoa_luc then
      raise exception 'da_xoa_luc chi dat bang now() hoac null';
    end if;
  end if;
  -- IF lồng nhau: plpgsql không bảo đảm đánh giá tắt, đọc new.ho_id trên bảng ho sẽ lỗi.
  if tg_table_name = 'ho' then
    if new.ky_nam is distinct from old.ky_nam then
      raise exception 'khong doi ky_nam cua ho';
    end if;
  elsif new.ho_id is distinct from old.ho_id then
    raise exception 'khong doi ho_id cua doi tuong';
  end if;
  return new;
end $$;
drop trigger if exists ho_khoa_cot_luu_giu on qlld.ho;
create trigger ho_khoa_cot_luu_giu before update on qlld.ho
  for each row execute function qlld.khoa_cot_luu_giu();
drop trigger if exists doi_tuong_khoa_cot_luu_giu on qlld.doi_tuong;
create trigger doi_tuong_khoa_cot_luu_giu before update on qlld.doi_tuong
  for each row execute function qlld.khoa_cot_luu_giu();
-- INSERT kèm da_xoa_luc lùi ngày cũng chặn.
create or replace function qlld.khoa_cot_luu_giu_them() returns trigger language plpgsql as $$
begin
  if current_user = 'qlld_app' and new.da_xoa_luc is not null then
    raise exception 'khong them ban ghi da xoa';
  end if;
  return new;
end $$;
drop trigger if exists ho_khoa_them on qlld.ho;
create trigger ho_khoa_them before insert on qlld.ho for each row execute function qlld.khoa_cot_luu_giu_them();
drop trigger if exists doi_tuong_khoa_them on qlld.doi_tuong;
create trigger doi_tuong_khoa_them before insert on qlld.doi_tuong
  for each row execute function qlld.khoa_cot_luu_giu_them();

create index if not exists nhat_ky_luc on qlld.nhat_ky (luc) where truoc is not null or sau is not null;

create or replace function qlld.don_du_lieu_het_han()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  han_xoa_mem constant interval := interval '90 days';
  so_nam_giu constant int := 5;
  nam_cu int := extract(year from now() at time zone 'Asia/Ho_Chi_Minh')::int - so_nam_giu;
  ho_xoa uuid[];
  dt_xoa uuid[];
  so_nhat_ky int;
  so_nhat_ky_2 int;
  so_phien int;
  so_yeu_cau int;
begin
  perform set_config('qlld.dang_don', 'co', true);

  -- Bản xoá mềm chỉ xoá hẳn khi nhật ký có đúng lượt xoá đó (cùng giao dịch nên cùng mốc now()): xoá mềm bằng SQL
  -- trực tiếp, không qua API, thì không có dòng này và dữ liệu được giữ lại để điều tra (rà soát độc lập 16/12/2026).
  select coalesce(array_agg(h.id), '{}') into ho_xoa from qlld.ho h
   where h.ky_nam < nam_cu
      or (h.da_xoa_luc < now() - han_xoa_mem
          and exists (select 1 from qlld.nhat_ky n
                       where n.bang = 'ho' and n.ban_ghi = h.id::text
                         and n.hanh_dong = 'xoa_mem' and n.luc = h.da_xoa_luc));
  select coalesce(array_agg(d.id), '{}') into dt_xoa from qlld.doi_tuong d
   where d.ho_id = any(ho_xoa)
      or (d.da_xoa_luc < now() - han_xoa_mem
          and exists (select 1 from qlld.nhat_ky n
                       where n.ban_ghi in (d.id::text, d.ho_id::text)
                         and n.hanh_dong = 'xoa_mem' and n.luc = d.da_xoa_luc));

  -- Xoá hẳn thì nhật ký của bản ghi đó cũng không còn giữ nội dung, kể cả khi chưa đủ 5 năm.
  update qlld.nhat_ky set truoc = null, sau = null
   where (truoc is not null or sau is not null) and luc < now() - make_interval(years => so_nam_giu);
  get diagnostics so_nhat_ky = row_count;
  update qlld.nhat_ky set truoc = null, sau = null
   where (truoc is not null or sau is not null) and bang in ('ho', 'doi_tuong')
     and ban_ghi = any(select x::text from unnest(ho_xoa || dt_xoa) x);
  get diagnostics so_nhat_ky_2 = row_count;
  so_nhat_ky := so_nhat_ky + so_nhat_ky_2;

  delete from qlld.doi_tuong where id = any(dt_xoa);
  delete from qlld.ho where id = any(ho_xoa);
  delete from qlld.phien where het_han < now() - interval '1 day';
  get diagnostics so_phien = row_count;
  delete from qlld.yeu_cau_da_xu_ly where tao_luc < now() - interval '30 days';
  get diagnostics so_yeu_cau = row_count;

  return jsonb_build_object(
    'ho', cardinality(ho_xoa), 'doi_tuong', cardinality(dt_xoa), 'nhat_ky', so_nhat_ky,
    'phien', so_phien, 'yeu_cau', so_yeu_cau);
end $$;

revoke all on function qlld.don_du_lieu_het_han() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'qlld_app') then
    grant execute on function qlld.don_du_lieu_het_han() to qlld_app;
  end if;
end $$;
