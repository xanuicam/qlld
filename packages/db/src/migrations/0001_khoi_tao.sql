-- Schema qlld: dữ liệu lao động xã Núi Cấm. Truy cập CHỈ qua API (Worker); bật RLS, không policy cho anon/authenticated.
create schema if not exists qlld;

create table qlld.dia_ban (
  duong_dan text primary key check (duong_dan ~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+){0,3}$'),
  cap text not null check (cap in ('tinh','huyen','xa','thon')),
  ten text not null,
  tao_luc timestamptz not null default now()
);

create table qlld.ky_nhap_lieu (
  nam int primary key check (nam between 2000 and 2100),
  trang_thai text not null default 'mo' check (trang_thai in ('mo','khoa')),
  tao_luc timestamptz not null default now()
);

create table qlld.danh_muc (
  loai text not null check (loai in ('hoc_van','cmkt','nhom_nghe','nganh','loai_that_nghiep','ly_do_khong_hdkt','loai_ho')),
  ma text not null,
  ten text not null,
  primary key (loai, ma)
);

create table qlld.ho (
  id uuid primary key default gen_random_uuid(),
  ma_ho text not null,
  dia_ban text not null references qlld.dia_ban(duong_dan),
  so_so smallint not null check (so_so between 1 and 30),
  loai_ho text not null check (loai_ho in ('HK','KT3')),
  ho_ten_chu_ho text not null,
  dia_chi text not null default '',
  loai_bien_dong text,
  ky_nam int not null references qlld.ky_nhap_lieu(nam),
  da_xoa_luc timestamptz,
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now()
);
-- Trùng mã hộ chỉ chặn trong cùng địa bàn + kỳ, trên hộ còn hiệu lực; phát hiện trùng khác dùng luật kiểm tra (Phase 4).
create unique index ho_ma_duy_nhat on qlld.ho (dia_ban, ky_nam, ma_ho) where da_xoa_luc is null;
create index ho_dia_ban on qlld.ho (dia_ban, ky_nam) where da_xoa_luc is null;

create table qlld.doi_tuong (
  id uuid primary key default gen_random_uuid(),
  ho_id uuid not null references qlld.ho(id),
  ho_ten text not null,
  gioi_tinh text check (gioi_tinh in ('nam','nu')),
  ngay_sinh date,
  hoc_van text,
  cmkt text,
  nganh text,
  nhom_nghe text,
  co_viec_lam boolean not null default false,
  that_nghiep boolean not null default false,
  khong_hdkt boolean not null default false,
  loai_that_nghiep text,
  ly_do_khong_hdkt text,
  da_xoa_luc timestamptz,
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now()
);
create index doi_tuong_ho on qlld.doi_tuong (ho_id) where da_xoa_luc is null;

-- Nhật ký bất biến: chỉ INSERT. Trigger chặn UPDATE/DELETE/TRUNCATE kể cả với chủ bảng.
create table qlld.nhat_ky (
  id bigint generated always as identity primary key,
  luc timestamptz not null default now(),
  nguoi_dung text not null,
  hanh_dong text not null,
  bang text not null,
  ban_ghi text not null,
  dia_ban text,
  truoc jsonb,
  sau jsonb
);
create index nhat_ky_ban_ghi on qlld.nhat_ky (bang, ban_ghi);

create function qlld.chan_sua_nhat_ky() returns trigger language plpgsql as $$
begin
  raise exception 'qlld.nhat_ky la bat bien (chi INSERT)';
end $$;

create trigger nhat_ky_bat_bien
  before update or delete on qlld.nhat_ky
  for each row execute function qlld.chan_sua_nhat_ky();
create trigger nhat_ky_chan_cat
  before truncate on qlld.nhat_ky
  for each statement execute function qlld.chan_sua_nhat_ky();

-- Phiên đăng nhập phía máy chủ: lưu băm của mã phiên, không lưu mã gốc.
create table qlld.phien (
  ma_bam text primary key,
  nguoi_dung text not null,
  vai_tro text not null check (vai_tro in ('xem','nhap','quan_ly')),
  dia_ban text not null,
  csrf text not null,
  tao_luc timestamptz not null default now(),
  het_han timestamptz not null
);
create index phien_het_han on qlld.phien (het_han);

alter table qlld.dia_ban enable row level security;
alter table qlld.ky_nhap_lieu enable row level security;
alter table qlld.danh_muc enable row level security;
alter table qlld.ho enable row level security;
alter table qlld.doi_tuong enable row level security;
alter table qlld.nhat_ky enable row level security;
alter table qlld.phien enable row level security;
