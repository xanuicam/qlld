-- Nạp danh mục mã (khớp packages/shared/src/danh-muc.ts; test đối chiếu hai nơi).
insert into qlld.danh_muc (loai, ma, ten) values
  ('hoc_van','415','Chưa xong Tiểu học'),
  ('hoc_van','416','Tiểu học'),
  ('hoc_van','417','Trung học cơ sở'),
  ('hoc_van','418','Trung học phổ thông'),
  ('cmkt','5101','Chưa qua đào tạo'),
  ('cmkt','5102','CNKT không bằng'),
  ('cmkt','5103','Chứng chỉ dưới 3 tháng'),
  ('cmkt','5104','Sơ cấp'),
  ('cmkt','5106','Trung cấp nghề'),
  ('cmkt','5107','Trung cấp'),
  ('cmkt','5108','Cao đẳng nghề'),
  ('cmkt','5109','Cao đẳng'),
  ('cmkt','5110','Đại học'),
  ('cmkt','5111','Trên đại học'),
  ('nganh','NN','Nông, lâm, thuỷ sản'),
  ('nganh','CNXD','Công nghiệp, xây dựng'),
  ('nganh','TMDV','Thương mại, dịch vụ'),
  ('loai_that_nghiep','01','Đã từng làm việc'),
  ('loai_that_nghiep','02','Chưa từng làm việc'),
  ('ly_do_khong_hdkt','1201','Nội trợ'),
  ('ly_do_khong_hdkt','1202','Đi học'),
  ('ly_do_khong_hdkt','1203','Khuyết tật'),
  ('ly_do_khong_hdkt','112','Nghỉ hưu'),
  ('ly_do_khong_hdkt','1204','Khác'),
  ('loai_ho','HK','Hộ khẩu'),
  ('loai_ho','KT3','Tạm trú KT3');

-- Nhóm công việc: có mã từ khảo sát, CHƯA có tên chính thức (tên tạm = "Mã <ma>"; cập nhật khi có danh mục).
insert into qlld.danh_muc (loai, ma, ten)
select 'nhom_nghe', m, 'Mã ' || m
from unnest(array['6100','611','612','613','614','615','616','617','618','619',
                  '621','622','623','624','631','632','633','634','641','642','651','652','661','671']) as m;

alter table qlld.ho
  add constraint ho_loai_bien_dong_hop_le
  check (loai_bien_dong is null or loai_bien_dong in ('chuyen_di','chuyen_den','tach_ho','nhap_ho','qua_doi','khac'));
