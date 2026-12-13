-- Địa bàn thật: xã Núi Cấm, tỉnh An Giang (không còn cấp huyện) và 7 ấp; kỳ nhập liệu 2026.
-- Mã ấp trùng mã `ubnd` đang dùng (backend/src/modules/bauCuTruongAp/quyTac.ts, MA_AP) để claim
-- qlld_dia_ban do id.xanuicam.vn cấp khớp: an-giang | an-giang/nui-cam | an-giang/nui-cam/<ma-ap>.
-- Chạy lại được (on conflict do nothing). Chạy SAU migration 0007, bằng vai trò quản trị.
insert into qlld.dia_ban (duong_dan, cap, ten) values
  ('an-giang', 'tinh', 'Tỉnh An Giang'),
  ('an-giang/nui-cam', 'xa', 'Xã Núi Cấm'),
  ('an-giang/nui-cam/an-hoa', 'thon', 'Ấp An Hòa'),
  ('an-giang/nui-cam/an-thanh', 'thon', 'Ấp An Thạnh'),
  ('an-giang/nui-cam/an-loi', 'thon', 'Ấp An Lợi'),
  ('an-giang/nui-cam/thien-tue', 'thon', 'Ấp Thiên Tuế'),
  ('an-giang/nui-cam/vo-dau', 'thon', 'Ấp Vồ Đầu'),
  ('an-giang/nui-cam/tan-thanh', 'thon', 'Ấp Tân Thành'),
  ('an-giang/nui-cam/tan-dinh', 'thon', 'Ấp Tân Định')
on conflict (duong_dan) do nothing;

insert into qlld.ky_nhap_lieu (nam) values (2026) on conflict (nam) do nothing;
