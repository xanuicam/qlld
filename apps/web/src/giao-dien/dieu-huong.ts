import { useSyncExternalStore } from 'react';

// Điều hướng theo lịch sử trình duyệt (hash), để nút Quay lại của Android/trình duyệt lùi đúng màn.
// Ngăn xếp: Trang chủ (sâu 0) › một mục chính (sâu 1, đổi mục chính thì thay thế) › màn con (sâu 2+).
export type Man =
  | { loai: 'trang-chu' }
  | { loai: 'danh-sach' }
  | { loai: 'form'; id: string | null }
  | { loai: 'doi-tuong' }
  | { loai: 'bien-dong' }
  | { loai: 'kiem-tra' }
  | { loai: 'bao-cao' }
  | { loai: 'them' }
  | { loai: 'dong-bo' }
  | { loai: 'vi-tri' }
  | { loai: 'gioi-thieu' };

export type LoaiMan = Man['loai'];

const DUONG: Record<Exclude<LoaiMan, 'form'>, string> = {
  'trang-chu': '',
  'danh-sach': 'ho',
  'doi-tuong': 'doi-tuong',
  'bien-dong': 'bien-dong',
  'kiem-tra': 'kiem-tra',
  'bao-cao': 'bao-cao',
  them: 'them',
  'dong-bo': 'them/dong-bo',
  'vi-tri': 'them/vi-tri',
  'gioi-thieu': 'them/gioi-thieu',
};

// Mục chính: đổi giữa chúng thì thay thế mục lịch sử, không chồng thêm.
export const MUC_CHINH: readonly LoaiMan[] = [
  'trang-chu',
  'danh-sach',
  'doi-tuong',
  'bien-dong',
  'kiem-tra',
  'bao-cao',
  'them',
];

const MA_HO = /^[0-9a-f-]{36}$/;

export function sangDuong(m: Man): string {
  if (m.loai === 'form') return `#/ho/${m.id ?? 'moi'}`;
  return `#/${DUONG[m.loai]}`;
}

export function tuDuong(hash: string): Man {
  const d = hash.replace(/^#\/?/, '').replace(/\/$/, '');
  const ho = /^ho\/(.+)$/.exec(d);
  if (ho?.[1] === 'moi') return { loai: 'form', id: null };
  if (ho?.[1] && MA_HO.test(ho[1])) return { loai: 'form', id: ho[1] };
  const loai = (Object.keys(DUONG) as (keyof typeof DUONG)[]).find((k) => DUONG[k] === d);
  return { loai: loai ?? 'trang-chu' } as Man;
}

export const khoaMan = (m: Man): string => sangDuong(m);

interface MucLichSu {
  qlld: 1;
  man: Man;
  sau: number;
}

const laMuc = (s: unknown): s is MucLichSu =>
  typeof s === 'object' && s !== null && (s as { qlld?: unknown }).qlld === 1;

let hienTai: MucLichSu = { qlld: 1, man: { loai: 'trang-chu' }, sau: 0 };
const nguoiNghe = new Set<() => void>();
const phat = () => nguoiNghe.forEach((cb) => cb());
// Vị trí cuộn theo màn, để quay lại danh sách đúng chỗ đang xem.
const viTriCuon = new Map<string, number>();
// Đang lùi nhiều bước bằng history.go(): popstate kế tiếp là của mình, không vẽ màn trung gian.
let choLui: (() => void) | null = null;

function ghiCuon(): void {
  viTriCuon.set(khoaMan(hienTai.man), window.scrollY);
}

export const cuonDaLuu = (m: Man): number => viTriCuon.get(khoaMan(m)) ?? 0;

function dat(m: MucLichSu, cach: 'push' | 'replace'): void {
  if (cach === 'push') history.pushState(m, '', sangDuong(m.man));
  else history.replaceState(m, '', sangDuong(m.man));
  hienTai = m;
  phat();
}

function lui(buoc: number): Promise<void> {
  if (buoc <= 0) return Promise.resolve();
  return new Promise((xong) => {
    choLui = xong;
    history.go(-buoc);
  });
}

export function khoiTaoDieuHuong(): void {
  history.scrollRestoration = 'manual';
  const dau = tuDuong(location.hash);
  history.replaceState(
    { qlld: 1, man: { loai: 'trang-chu' }, sau: 0 },
    '',
    sangDuong({ loai: 'trang-chu' }),
  );
  hienTai = { qlld: 1, man: { loai: 'trang-chu' }, sau: 0 };
  // Mở thẳng một màn (tải lại trang, liên kết): đặt Trang chủ bên dưới để Quay lại có chỗ về.
  if (dau.loai !== 'trang-chu') {
    const sau = MUC_CHINH.includes(dau.loai) ? 1 : 2;
    history.pushState({ qlld: 1, man: dau, sau }, '', sangDuong(dau));
    hienTai = { qlld: 1, man: dau, sau };
  }
  window.addEventListener('popstate', (e) => {
    if (choLui) {
      const xong = choLui;
      choLui = null;
      if (laMuc(e.state)) hienTai = e.state;
      xong();
      return;
    }
    ghiCuon();
    // Người dùng tự sửa hash: coi như màn con của màn đang xem.
    hienTai = laMuc(e.state)
      ? e.state
      : { qlld: 1, man: tuDuong(location.hash), sau: hienTai.sau + 1 };
    if (!laMuc(e.state)) history.replaceState(hienTai, '', sangDuong(hienTai.man));
    phat();
  });
}

// Mở một mục chính (thanh điều hướng): về Trang chủ rồi đi thẳng tới mục đó.
export async function moMuc(man: Man): Promise<void> {
  ghiCuon();
  if (man.loai === 'trang-chu') {
    await lui(hienTai.sau);
    phat();
    return;
  }
  if (hienTai.sau > 1) await lui(hienTai.sau - 1);
  dat({ qlld: 1, man, sau: 1 }, hienTai.sau === 0 ? 'push' : 'replace');
}

// Mở màn con (biểu mẫu, màn trong mục Thêm): chồng lên màn đang xem, Quay lại về đúng chỗ cũ.
export function diToi(man: Man): void {
  ghiCuon();
  dat({ qlld: 1, man, sau: hienTai.sau + 1 }, 'push');
}

// Đổi màn đang xem mà không thêm lịch sử (vd. hộ vừa tạo có mã).
export function thayThe(man: Man): void {
  dat({ ...hienTai, man }, 'replace');
}

export function quayLai(): void {
  if (hienTai.sau > 0) history.back();
  else void moMuc({ loai: 'trang-chu' });
}

export const sauHienTai = (): number => hienTai.sau;

function theoDoi(cb: () => void): () => void {
  nguoiNghe.add(cb);
  return () => nguoiNghe.delete(cb);
}
const docMan = (): Man => hienTai.man;

export function useMan(): Man {
  return useSyncExternalStore(theoDoi, docMan);
}
