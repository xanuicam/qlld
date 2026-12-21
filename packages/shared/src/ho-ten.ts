// Họ tên chuẩn: NFC, bỏ khoảng trắng thừa, mỗi từ viết hoa chữ đầu ("NGUYỄN  VĂN a" ⇒ "Nguyễn Văn A"). Dữ liệu nhập từ hệ thống cũ
// viết hoa toàn bộ; cán bộ gõ tay thì tuỳ ý (Phase 12). Từ nối bằng gạch ngang viết hoa từng phần.
const hoaDau = (tu: string) =>
  tu
    .split('-')
    .map((p) => p.charAt(0).toLocaleUpperCase('vi') + p.slice(1).toLocaleLowerCase('vi'))
    .join('-');

export const chuanHoaHoTen = (s: string): string =>
  s.normalize('NFC').trim().split(/\s+/).filter(Boolean).map(hoaDau).join(' ');
