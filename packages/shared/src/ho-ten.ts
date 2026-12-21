// Họ tên chuẩn: NFC, bỏ khoảng trắng thừa, mỗi từ viết hoa chữ đầu ("NGUYỄN  VĂN a" ⇒ "Nguyễn Văn A"). Dữ liệu nhập từ hệ thống cũ
// viết hoa toàn bộ; cán bộ gõ tay thì tuỳ ý (Phase 12). Từ nối bằng gạch ngang viết hoa từng phần.
// Viết hoa sau đầu từ, gạch ngang, dấu nháy ("H'LINH" ⇒ "H'Linh").
const hoaDau = (tu: string) =>
  tu
    .toLocaleLowerCase('vi')
    .replace(
      /(^|[-'’])(\p{L})/gu,
      (_, truoc: string, chu: string) => truoc + chu.toLocaleUpperCase('vi'),
    );

export const chuanHoaHoTen = (s: string): string =>
  s.normalize('NFC').trim().split(/\s+/).filter(Boolean).map(hoaDau).join(' ');
