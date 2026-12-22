import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { canQuyen, type NguoiDung } from '@qlld/shared';
import { dangXuatMayChu, goiApiCoDuPhong, layNguoiHienTai, thongBaoLoi, xoaDuLieuMay } from './api';
import { DanhSachHo } from './ho/DanhSachHo';
import { FormHo } from './ho/FormHo';
import { BienDongHo } from './ho/BienDongHo';
import { DanhSachDoiTuong } from './doi-tuong/DanhSachDoiTuong';
import { KiemTra } from './kiem-tra/KiemTra';
import { hangDoi, xoaHangDoi } from './offline/dong-bo';
import { TrangThaiDongBo, useDongBo } from './offline/TrangThaiDongBo';
import { TrangChu } from './trang-chu/TrangChu';
import { BaoCao } from './bao-cao/BaoCao';
import { tenDiaBan, type MucDiaBan } from './ho/loc';
import { nhanNguoiDung } from './nhan-nguoi-dung';
import { cauNoiAndroid } from './giao-dien/android';
import { BieuTuong, type TenBieuTuong } from './giao-dien/BieuTuong';
import { useDienThoai } from './giao-dien/che-do';
import {
  cuonDaLuu,
  diToi,
  moMuc,
  quayLai,
  thayThe,
  useMan,
  type LoaiMan,
  type Man,
} from './giao-dien/dieu-huong';
import { HopThoai, xacNhan } from './giao-dien/hop-thoai';
import { ManThem } from './them/ManThem';
import { ManGioiThieu } from './them/ManGioiThieu';
import { HopThoaiCapNhat } from './giao-dien/HopThoaiCapNhat';

const TEN_MAN: Record<LoaiMan, string> = {
  'trang-chu': 'QL lao động',
  'danh-sach': 'Hộ gia đình',
  form: 'Hộ gia đình',
  'doi-tuong': 'Đối tượng',
  'bien-dong': 'Biến động hộ',
  'kiem-tra': 'Kiểm tra dữ liệu',
  'bao-cao': 'Báo cáo',
  them: 'Thêm',
  'dong-bo': 'Đồng bộ',
  'gioi-thieu': 'Giới thiệu',
};

// Thanh điều hướng dưới (điện thoại). `nhom`: các màn làm sáng mục này.
const MUC_DUOI: { loai: LoaiMan; ten: string; bieuTuong: TenBieuTuong; nhom: LoaiMan[] }[] = [
  { loai: 'trang-chu', ten: 'Trang chủ', bieuTuong: 'trang-chu', nhom: ['trang-chu'] },
  { loai: 'danh-sach', ten: 'Hộ', bieuTuong: 'ho', nhom: ['danh-sach', 'form'] },
  { loai: 'doi-tuong', ten: 'Đối tượng', bieuTuong: 'doi-tuong', nhom: ['doi-tuong'] },
  { loai: 'bao-cao', ten: 'Báo cáo', bieuTuong: 'bao-cao', nhom: ['bao-cao'] },
  {
    loai: 'them',
    ten: 'Thêm',
    bieuTuong: 'them',
    nhom: ['them', 'bien-dong', 'kiem-tra', 'dong-bo', 'gioi-thieu'],
  },
];
const LA_MUC_DUOI = new Set<LoaiMan>(MUC_DUOI.map((m) => m.loai));

// Thanh menu trên (máy tính).
const MUC_TREN: [LoaiMan, string][] = [
  ['trang-chu', 'Trang chủ'],
  ['danh-sach', 'Hộ gia đình'],
  ['doi-tuong', 'Đối tượng'],
  ['bien-dong', 'Biến động hộ'],
  ['kiem-tra', 'Kiểm tra dữ liệu lỗi'],
  ['bao-cao', 'Báo cáo'],
  ['them', 'Thêm'],
];

// Màn danh sách giữ lại khi rời đi (ẩn, không huỷ): quay lại vẫn còn bộ lọc, trang, vị trí cuộn; hiện lại thì tải lại
// ngầm. KHÔNG giữ Trang chủ (hỏi số liệu mỗi phút, gặp 401 thì chuyển trang đăng nhập: mất biểu mẫu đang nhập) và Báo
// cáo (bảng cũ có thể bị in nhầm): hai màn này dựng lại mỗi lần vào như trước.
const GIU: LoaiMan[] = ['danh-sach', 'doi-tuong', 'kiem-tra'];

export function App() {
  const [nguoi, setNguoi] = useState<NguoiDung | null>(null);
  const [loi, setLoi] = useState('');
  const man = useMan();
  const dt = useDienThoai();
  const [daMo, setDaMo] = useState<Set<LoaiMan>>(() => new Set([man.loai]));

  const [daDangXuat, setDaDangXuat] = useState(false);
  const [diaBan, setDiaBan] = useState<MucDiaBan[]>([]);
  const dongBo = useDongBo(nguoi !== null);
  // Hộ vừa tạo ở biểu mẫu đang mở: đổi đường dẫn sang mã hộ nhưng không dựng lại biểu mẫu.
  const hoVuaTao = useRef<string | null>(null);

  useEffect(() => {
    layNguoiHienTai()
      .then((r) => {
        hangDoi.datNguoi(r.nguoi.id); // trước khi bộ máy đồng bộ chạy
        setNguoi(r.nguoi);
      })
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

  // Nạp sẵn dữ liệu tham chiếu của biểu mẫu: mất mạng trước khi mở form lần đầu vẫn nhập được.
  useEffect(() => {
    if (!nguoi) return;
    goiApiCoDuPhong('/api/ky').catch(() => undefined);
    goiApiCoDuPhong<{ muc: MucDiaBan[] }>('/api/dia-ban')
      .then((d) => setDiaBan(d.muc))
      .catch(() => undefined);
  }, [nguoi]);

  useEffect(() => {
    setDaMo((c) => (c.has(man.loai) ? c : new Set(c).add(man.loai)));
  }, [man.loai]);

  // Về màn đã xem thì trả lại vị trí cuộn cũ; màn mới thì lên đầu.
  useLayoutEffect(() => {
    window.scrollTo(0, cuonDaLuu(man));
  }, [man]);

  async function dangXuat() {
    const con = (await hangDoi.danhSach()).length;
    if (
      con > 0 &&
      !(await xacNhan(
        `Còn ${con} thay đổi chưa đồng bộ; đăng xuất sẽ xoá chúng khỏi máy. Tiếp tục?`,
        { tieuDe: 'Đăng xuất', dongY: 'Đăng xuất', nguyHiem: true },
      ))
    )
      return;
    setLoi('');
    if (!(await dangXuatMayChu().catch(() => false))) {
      // Cookie phiên là HttpOnly: chỉ máy chủ huỷ được. Không giả vờ đã đăng xuất.
      setLoi('CHƯA đăng xuất được (cần có mạng). Đừng rời máy dùng chung, hãy thử lại.');
      return;
    }
    xoaDuLieuMay();
    cauNoiAndroid()?.xoaTepTai(); // vỏ Android: xoá tệp Excel đã tải về
    await xoaHangDoi(); // không để dữ liệu cá nhân chưa đồng bộ nằm lại trên máy dùng chung
    hangDoi.datNguoi(null);
    setNguoi(null);
    setDaDangXuat(true); // dừng ở đây, không về '/' vì sẽ tự đăng nhập lại qua phiên id.xanuicam.vn
  }

  // Chỉ để ẩn nút; máy chủ vẫn tự kiểm quyền ở mọi yêu cầu.
  const quanLy = nguoi !== null && canQuyen(nguoi, 'sap_nhap', nguoi.diaBan);
  const kiemTra = nguoi !== null && canQuyen(nguoi, 'kiem_tra', nguoi.diaBan);
  const duocXem = (l: LoaiMan) =>
    nguoi !== null && (l === 'bien-dong' ? quanLy : l === 'kiem-tra' ? kiemTra : true);

  if (daDangXuat) {
    return (
      <main>
        <h1>Đã đăng xuất</h1>
        <p>
          Trên máy dùng chung, hãy đăng xuất cả tài khoản tại{' '}
          <a href="https://id.xanuicam.vn/">id.xanuicam.vn</a>; nếu không, người sau có thể vào lại
          bằng tài khoản của bạn.
        </p>
        <p>
          <a href="/api/dang-nhap">Đăng nhập lại</a>
        </p>
      </main>
    );
  }

  function veMan(l: LoaiMan): ReactNode {
    if (!nguoi || !duocXem(l)) return null;
    switch (l) {
      case 'trang-chu':
        return (
          <TrangChu
            phamVi={tenDiaBan(diaBan, nguoi.diaBan)}
            vaoDanhSach={() => void moMuc({ loai: 'danh-sach' })}
          />
        );
      case 'danh-sach':
        return (
          <DanhSachHo
            diaBanGoc={nguoi.diaBan}
            quanLy={quanLy}
            duocThem={canQuyen(nguoi, 'them', nguoi.diaBan)}
            hien={man.loai === 'danh-sach'}
            moForm={(id) => diToi({ loai: 'form', id })}
          />
        );
      case 'doi-tuong':
        return (
          <DanhSachDoiTuong
            hien={man.loai === 'doi-tuong'}
            moHo={(id) => diToi({ loai: 'form', id })}
          />
        );
      case 'kiem-tra':
        return <KiemTra hien={man.loai === 'kiem-tra'} />;
      case 'bao-cao':
        return (
          <BaoCao
            duocXuat={canQuyen(nguoi, 'xuat', nguoi.diaBan)}
            xemBienDong={canQuyen(nguoi, 'xem_nhat_ky', nguoi.diaBan)}
          />
        );
      case 'bien-dong':
        return <BienDongHo />;
      case 'them':
        return (
          <ManThem
            nguoi={nguoi}
            diaBan={diaBan}
            quanLy={quanLy}
            kiemTra={kiemTra}
            soChoDongBo={dongBo.ds.length}
            dangXuat={() => void dangXuat()}
          />
        );
      case 'dong-bo':
        return (
          <section aria-labelledby="tieu-de-db" className="man-chu">
            <h2 id="tieu-de-db">Đồng bộ</h2>
            <p>
              Thay đổi nhập khi mất mạng được lưu tạm trên máy này và tự gửi lên máy chủ khi có mạng
              (thử lại mỗi 30 giây).
            </p>
            <TrangThaiDongBo
              ds={dongBo.ds}
              mang={dongBo.mang}
              dang={dongBo.dang}
              dongBo={dongBo.dongBo}
              lam={dongBo.lam}
              luonHien
            />
            {dongBo.mang && (
              <button type="button" disabled={dongBo.dang} onClick={() => void dongBo.dongBo()}>
                {dongBo.dang ? 'Đang đồng bộ…' : 'Kiểm tra lại'}
              </button>
            )}
          </section>
        );
      case 'gioi-thieu':
        return <ManGioiThieu />;
      default:
        return null;
    }
  }

  const laManCon = !LA_MUC_DUOI.has(man.loai);
  const soCho = dongBo.ds.length;
  const nhanDongBo = !dongBo.mang
    ? `Đồng bộ: mất mạng${soCho ? `, ${soCho} thay đổi chờ` : ''}`
    : soCho
      ? `Đồng bộ: ${soCho} thay đổi chờ`
      : 'Đồng bộ: đã gửi hết';

  return (
    <>
      <HopThoai />
      <HopThoaiCapNhat />
      <header className={dt ? 'thanh-tren gon' : 'thanh-tren'}>
        {dt ? (
          <>
            {laManCon ? (
              <button
                type="button"
                className="nut-bieu-tuong"
                aria-label="Quay lại"
                onClick={quayLai}
              >
                <BieuTuong ten="quay-lai" />
              </button>
            ) : (
              <img className="logo" src="/logo.png" alt="" width="36" height="36" />
            )}
            <h1>{TEN_MAN[man.loai]}</h1>
            {nguoi && (
              <div className="trang-thai-nhanh">
                <button
                  type="button"
                  className="nut-bieu-tuong"
                  aria-label={nhanDongBo}
                  onClick={() => diToi({ loai: 'dong-bo' })}
                >
                  <BieuTuong ten={dongBo.mang ? 'dong-bo' : 'mat-mang'} />
                  {soCho > 0 && <span className="huy-hieu">{soCho > 99 ? '99+' : soCho}</span>}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <h1>
              <img className="logo" src="/logo.png" alt="" width="32" height="32" />
              Hệ thống quản lý lao động xã Núi Cấm
            </h1>
            {nguoi && (
              <div className="nguoi-dung">
                <span>{nhanNguoiDung(nguoi, diaBan)}</span>
                <button type="button" onClick={() => void dangXuat()}>
                  Đăng xuất
                </button>
              </div>
            )}
          </>
        )}
      </header>
      {nguoi && !dt && (
        <nav className="menu" aria-label="Chức năng">
          {MUC_TREN.filter(([l]) => duocXem(l)).map(([l, ten]) => (
            <button
              key={l}
              type="button"
              aria-current={
                man.loai === l || (l === 'danh-sach' && man.loai === 'form') ? 'page' : undefined
              }
              onClick={() => void moMuc({ loai: l } as Man)}
            >
              {ten}
            </button>
          ))}
        </nav>
      )}
      {nguoi && man.loai !== 'dong-bo' && (
        <TrangThaiDongBo
          ds={dongBo.ds}
          mang={dongBo.mang}
          dang={dongBo.dang}
          dongBo={dongBo.dongBo}
          lam={dongBo.lam}
        />
      )}
      <main className={`man-${man.loai}`}>
        {loi && (
          <p role="alert" className="loi">
            {loi}
          </p>
        )}
        <>
          {GIU.filter((l) => daMo.has(l) || man.loai === l).map((l) => (
            <div key={l} hidden={man.loai !== l}>
              {veMan(l)}
            </div>
          ))}
          {!GIU.includes(man.loai) && man.loai !== 'form' && veMan(man.loai)}
        </>
        {nguoi && man.loai === 'form' && (
          <FormHo
            key={man.id && man.id === hoVuaTao.current ? 'moi' : (man.id ?? 'moi')}
            id={man.id}
            diaBanGoc={nguoi.diaBan}
            duocGhi={canQuyen(nguoi, 'sua', nguoi.diaBan)}
            duocXoa={canQuyen(nguoi, 'xoa', nguoi.diaBan)}
            quayLai={quayLai}
            moHoMoi={() => {
              hoVuaTao.current = null;
              thayThe({ loai: 'form', id: null });
            }}
            daTao={(id) => {
              hoVuaTao.current = id;
              thayThe({ loai: 'form', id });
            }}
          />
        )}
      </main>
      {nguoi && dt && (
        <nav className="thanh-duoi" aria-label="Chức năng">
          {MUC_DUOI.map((m) => (
            <button
              key={m.loai}
              type="button"
              aria-label={m.loai === 'them' ? 'Thêm chức năng' : undefined}
              aria-current={m.nhom.includes(man.loai) ? 'page' : undefined}
              onClick={() => void moMuc({ loai: m.loai } as Man)}
            >
              <BieuTuong ten={m.bieuTuong} />
              <span>{m.ten}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
