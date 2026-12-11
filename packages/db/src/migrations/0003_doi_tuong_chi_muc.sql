-- Chỉ mục phục vụ lọc đối tượng. Ràng buộc nghiệp vụ nằm ở app (không ở DB) để luật kiểm tra lỗi
-- còn ý nghĩa với dữ liệu nhập từ nguồn khác.
create index doi_tuong_ho_ten on qlld.doi_tuong (lower(ho_ten)) where da_xoa_luc is null;
