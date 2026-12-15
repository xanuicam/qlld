// Biểu tượng nét 24x24, vẽ riêng cho ứng dụng; luôn đi kèm chữ hoặc aria-label ở nút chứa nó.
const NET: Record<string, string> = {
  'trang-chu': 'M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10',
  ho: 'M3 20h18M5 20V9l7-5 7 5v11M9 20v-5h6v5',
  'doi-tuong': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  'bao-cao': 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8',
  them: 'M4 6h16M4 12h16M4 18h16',
  'quay-lai': 'M15 5l-7 7 7 7',
  tiep: 'M9 5l7 7-7 7',
  'them-moi': 'M12 5v14M5 12h14',
  'dong-bo': 'M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3M18 3v4h-4M6 21v-4h4',
  'mat-mang':
    'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.5M19 13a10 10 0 0 0-3.3-2.2M2 8.8a15 15 0 0 1 4.3-2.6M22 8.8A15 15 0 0 0 10.5 5.1M12 20h.01',
  'vi-tri':
    'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  'vi-tri-loi': 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 6v4.5M12 13.5h.01',
  'kiem-tra': 'M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11',
  'bien-dong': 'M4 8h13l-3-3M20 16H7l3 3',
  'tai-khoan': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  'gioi-thieu': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',
  'dang-xuat': 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  xuat: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  loc: 'M4 5h16l-6 8v6l-4 1v-7z',
};

export type TenBieuTuong = keyof typeof NET;

export function BieuTuong({ ten }: { ten: TenBieuTuong }) {
  return (
    <svg
      className="bieu-tuong"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={NET[ten]} />
    </svg>
  );
}
