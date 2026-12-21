-- Ấp cũ, tổ cũ của từng hộ sau sáp nhập xã An Hảo + Tân Lập thành xã Núi Cấm (ADR-0008). Chạy lại được.
-- Địa bàn (dia_ban) vẫn là ấp mới: phân quyền, báo cáo chính thức, id.xanuicam.vn không đổi.

create table if not exists qlld.ap_cu (
  ma text primary key check (ma ~ '^[a-z0-9-]+$'),
  ten text not null,
  xa_cu text not null,
  -- Các ấp mới có thể về: một phần tử = gộp toàn bộ, nhiều phần tử = ấp bị tách (về ấp nào tuỳ tổ).
  ap_moi text[] not null check (cardinality(ap_moi) >= 1),
  ghi_chu text not null default '',
  thu_tu smallint not null default 0
);

-- Bảng tổ của ấp bị tách (chủ dự án cung cấp sau). Có dòng thì hộ của tổ đó về đúng ấp mới.
create table if not exists qlld.to_cu (
  ap_cu text not null references qlld.ap_cu(ma),
  so_to smallint not null check (so_to between 1 and 99),
  ap_moi text not null references qlld.dia_ban(duong_dan),
  primary key (ap_cu, so_to)
);

alter table qlld.ap_cu enable row level security;
alter table qlld.to_cu enable row level security;

alter table qlld.ho add column if not exists ap_cu text references qlld.ap_cu(ma);
alter table qlld.ho add column if not exists to_cu smallint check (to_cu between 1 and 99);
-- Số khẩu ghi trong sổ nguồn, để đối chiếu với số thành viên đã nhập.
alter table qlld.ho add column if not exists so_khau_so smallint check (so_khau_so between 0 and 99);
alter table qlld.ho alter column so_so drop not null;

-- Mã hộ gốc đánh số riêng trong từng ấp cũ: không trùng trong (ấp mới, ấp cũ, kỳ).
drop index if exists qlld.ho_ma_duy_nhat;
create unique index if not exists ho_ma_duy_nhat_ap_cu
  on qlld.ho (dia_ban, coalesce(ap_cu, ''), ky_nam, ma_ho) where da_xoa_luc is null;
create index if not exists ho_ap_cu_to on qlld.ho (ap_cu, to_cu) where da_xoa_luc is null;

-- Nhất quán ấp cũ - ấp mới: địa bàn phải là một ấp mới của ấp cũ; ấp bị tách được tạm ở cấp xã (chưa xác định).
-- Có bảng tổ thì tổ quyết định ấp mới.
create or replace function qlld.kiem_ap_cu() returns trigger language plpgsql as $$
declare
  ds text[];
  theo_to text;
begin
  if new.ap_cu is null then
    return new;
  end if;
  select ap_moi into ds from qlld.ap_cu where ma = new.ap_cu;
  if new.to_cu is not null then
    select ap_moi into theo_to from qlld.to_cu where ap_cu = new.ap_cu and so_to = new.to_cu;
  end if;
  if theo_to is not null then
    if new.dia_ban <> theo_to then
      raise exception 'ap_cu_khong_khop: to % cua ap cu % thuoc %', new.to_cu, new.ap_cu, theo_to
        using errcode = '23514';
    end if;
  elsif not (new.dia_ban = any(ds)
             or (cardinality(ds) > 1
                 and new.dia_ban = regexp_replace(ds[1], '/[^/]+$', ''))) then
    raise exception 'ap_cu_khong_khop: % khong thuoc ap moi cua ap cu %', new.dia_ban, new.ap_cu
      using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists ho_kiem_ap_cu on qlld.ho;
create trigger ho_kiem_ap_cu before insert or update of ap_cu, to_cu, dia_ban on qlld.ho
  for each row execute function qlld.kiem_ap_cu();

insert into qlld.ap_cu (ma, ten, xa_cu, ap_moi, ghi_chu, thu_tu) values
  ('an-hoa', 'Ấp An Hòa', 'An Hảo', array['an-giang/nui-cam/an-hoa'], 'Giữ nguyên', 1),
  ('an-thanh', 'Ấp An Thạnh', 'An Hảo', array['an-giang/nui-cam/an-thanh'], '', 2),
  ('ta-lot', 'Ấp Tà Lọt', 'An Hảo', array['an-giang/nui-cam/an-thanh'], 'Nhập toàn bộ vào ấp An Thạnh', 3),
  ('an-loi', 'Ấp An Lợi', 'An Hảo', array['an-giang/nui-cam/an-loi'], '', 4),
  ('an-dong', 'Ấp An Đông', 'An Hảo', array['an-giang/nui-cam/an-loi'], 'Nhập toàn bộ vào ấp An Lợi', 5),
  ('thien-tue', 'Ấp Thiên Tuế', 'An Hảo', array['an-giang/nui-cam/thien-tue'], '', 6),
  ('vo-dau', 'Ấp Vồ Đầu', 'An Hảo', array['an-giang/nui-cam/vo-dau'], '', 7),
  ('vo-ba', 'Ấp Vồ Bà', 'An Hảo', array['an-giang/nui-cam/vo-dau', 'an-giang/nui-cam/thien-tue'],
   'Tách: một phần vào ấp Vồ Đầu, một phần vào ấp Thiên Tuế', 8),
  ('rau-tan', 'Ấp Rau Tần', 'An Hảo', array['an-giang/nui-cam/vo-dau', 'an-giang/nui-cam/thien-tue'],
   'Nhập toàn bộ vào ấp Vồ Bà trước 01/7/2025, đi theo ấp Vồ Bà', 9),
  ('tan-thanh', 'Ấp Tân Thành', 'Tân Lập', array['an-giang/nui-cam/tan-thanh'], '', 10),
  ('tan-dinh', 'Ấp Tân Định', 'Tân Lập', array['an-giang/nui-cam/tan-dinh'], '', 11),
  ('tan-an', 'Ấp Tân An', 'Tân Lập', array['an-giang/nui-cam/tan-thanh', 'an-giang/nui-cam/tan-dinh'],
   'Tách: một phần vào ấp Tân Thành, một phần vào ấp Tân Định', 12)
on conflict (ma) do update set
  ten = excluded.ten, xa_cu = excluded.xa_cu, ap_moi = excluded.ap_moi,
  ghi_chu = excluded.ghi_chu, thu_tu = excluded.thu_tu;

-- Quyền tối thiểu cho Worker: chỉ đọc danh mục; tạo policy một lần.
grant select on qlld.ap_cu, qlld.to_cu to qlld_app;
do $$ begin
  create policy qlld_app_tat_ca on qlld.ap_cu for select to qlld_app using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy qlld_app_tat_ca on qlld.to_cu for select to qlld_app using (true);
exception when duplicate_object then null; end $$;
