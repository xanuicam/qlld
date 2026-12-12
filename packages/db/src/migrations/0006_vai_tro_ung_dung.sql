-- Vai trò tối thiểu quyền cho Worker. KHÔNG dùng chủ bảng/postgres trong DATABASE_URL: lộ chuỗi kết nối là mất cả CSDL
-- và tắt được trigger bất biến của nhật ký. Vai trò tạo ở dạng NOLOGIN; người quản trị bật đăng nhập + đặt mật khẩu riêng.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'qlld_app') then
    create role qlld_app nologin nosuperuser nocreatedb nocreaterole nobypassrls;
  end if;
exception
  -- Vai trò dùng chung cả cụm: hai CSDL chạy migration cùng lúc thì bên sau gặp vai trò vừa tạo.
  when duplicate_object or unique_violation then null;
end $$;

grant usage on schema qlld to qlld_app;
grant select on qlld.dia_ban, qlld.ky_nhap_lieu, qlld.danh_muc to qlld_app;
grant select, insert, update on qlld.ho, qlld.doi_tuong to qlld_app; -- chỉ xoá mềm
grant select, insert on qlld.nhat_ky to qlld_app; -- nhật ký bất biến
grant select, insert, delete on qlld.phien to qlld_app;
grant select, insert, update, delete on qlld.yeu_cau_da_xu_ly to qlld_app;

-- RLS đã bật ở mọi bảng; phạm vi địa bàn do API kiểm (canQuyen), policy chỉ mở cho đúng vai trò này.
create policy qlld_app_tat_ca on qlld.dia_ban for select to qlld_app using (true);
create policy qlld_app_tat_ca on qlld.ky_nhap_lieu for select to qlld_app using (true);
create policy qlld_app_tat_ca on qlld.danh_muc for select to qlld_app using (true);
create policy qlld_app_tat_ca on qlld.ho to qlld_app using (true) with check (true);
create policy qlld_app_tat_ca on qlld.doi_tuong to qlld_app using (true) with check (true);
create policy qlld_app_tat_ca on qlld.nhat_ky to qlld_app using (true) with check (true);
create policy qlld_app_tat_ca on qlld.phien to qlld_app using (true) with check (true);
create policy qlld_app_tat_ca on qlld.yeu_cau_da_xu_ly to qlld_app using (true) with check (true);
