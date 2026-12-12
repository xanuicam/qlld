-- Khoá chống gửi trùng (Idempotency-Key) cho hàng đợi ghi offline: gửi lại cùng khoá trả đúng kết quả đã lưu, không ghi hai lần.
create table qlld.yeu_cau_da_xu_ly (
  khoa text not null check (length(khoa) between 8 and 80 and khoa ~ '^[A-Za-z0-9_-]+$'),
  nguoi_dung text not null,
  phuong_thuc text not null,
  duong_dan text not null,
  trang_thai_http int,
  ket_qua jsonb,
  tao_luc timestamptz not null default now(),
  primary key (nguoi_dung, khoa)
);
create index yeu_cau_da_xu_ly_tao_luc on qlld.yeu_cau_da_xu_ly (tao_luc);
alter table qlld.yeu_cau_da_xu_ly enable row level security;
