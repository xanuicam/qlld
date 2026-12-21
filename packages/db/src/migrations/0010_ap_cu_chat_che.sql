-- Siết ràng buộc ấp cũ (ADR-0008, rà độc lập PR #64). Chạy lại được; không đổi dữ liệu.
--   - mã ấp cũ không có trong danh mục: báo lỗi nghiệp vụ (trước đây rơi xuống lỗi khoá ngoại);
--   - hộ đang tạm ở cấp xã (ấp cũ bị tách) không được bỏ ấp cũ;
--   - mã hộ gốc là duy nhất trong một ấp cũ và kỳ, dù hộ đang ở cấp xã hay đã về ấp mới.

create or replace function qlld.kiem_ap_cu() returns trigger language plpgsql as $$
declare
  ds text[];
  theo_to text;
begin
  if new.ap_cu is null then
    if tg_op = 'UPDATE' and old.ap_cu is not null and new.dia_ban !~ '^[^/]+/[^/]+/[^/]+$' then
      raise exception 'ap_cu_khong_khop: ho tam o cap xa phai giu ap cu' using errcode = '23514';
    end if;
    return new;
  end if;
  select ap_moi into ds from qlld.ap_cu where ma = new.ap_cu;
  if ds is null then
    raise exception 'ap_cu_khong_khop: khong co ap cu %', new.ap_cu using errcode = '23514';
  end if;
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

create unique index if not exists ho_ma_goc_ap_cu
  on qlld.ho (ap_cu, ky_nam, ma_ho) where ap_cu is not null and da_xoa_luc is null;
