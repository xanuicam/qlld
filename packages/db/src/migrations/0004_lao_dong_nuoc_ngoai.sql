-- Lao động làm việc ở nước ngoài (khảo sát mẫu có báo cáo riêng; trường này là GIẢ ĐỊNH của kế hoạch, chờ chủ dự án xác nhận định nghĩa).
alter table qlld.doi_tuong
  add column lam_viec_nuoc_ngoai boolean not null default false,
  add column nuoc_lam_viec text check (nuoc_lam_viec is null or length(nuoc_lam_viec) <= 80);
create index doi_tuong_nuoc_ngoai on qlld.doi_tuong (ho_id) where lam_viec_nuoc_ngoai and da_xoa_luc is null;
