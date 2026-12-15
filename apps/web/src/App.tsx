import { Fragment, useEffect, useState } from 'react';
import { canQuyen, type NguoiDung } from '@qlld/shared';
import { dangXuatMayChu, goiApiCoDuPhong, layNguoiHienTai, thongBaoLoi, xoaDuLieuMay } from './api';
import { DanhSachHo } from './ho/DanhSachHo';
import { FormHo } from './ho/FormHo';
import { BienDongHo } from './ho/BienDongHo';
import { DanhSachDoiTuong } from './doi-tuong/DanhSachDoiTuong';
import { KiemTra } from './kiem-tra/KiemTra';
import { dongBoNgay, hangDoi, xoaHangDoi } from './offline/dong-bo';
import { TrangThaiDongBo } from './offline/TrangThaiDongBo';
import { TrangChu } from './trang-chu/TrangChu';
import { BaoCao } from './bao-cao/BaoCao';
import type { MucDiaBan } from './ho/loc';
import { nhanNguoiDung } from './nhan-nguoi-dung';
import { ThongBaoViTri } from './ThongBaoViTri';

type Man =
  | { loai: 'trang-chu' }
  | { loai: 'danh-sach' }
  | { loai: 'form'; id: string | null }
  | { loai: 'doi-tuong' }
  | { loai: 'bien-dong' }
  | { loai: 'kiem-tra' }
  | { loai: 'bao-cao' };

export function App() {
  const [nguoi, setNguoi] = useState<NguoiDung | null>(null);
  const [loi, setLoi] = useState('');
  const [man, setMan] = useState<Man>({ loai: 'trang-chu' });
  const [daDangXuat, setDaDangXuat] = useState(false);
  const [diaBan, setDiaBan] = useState<MucDiaBan[]>([]);
  const [lanThu, setLanThu] = useState(0); // tăng khi người dùng đo lại vị trí

  useEffect(() => {
    layNguoiHienTai()
      .then((r) => {
        hangDoi.datNguoi(r.nguoi.id); // trước khi TrangThaiDongBo chạy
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
  }, [nguoi, lanThu]);

  async function dangXuat() {
    const con = (await hangDoi.danhSach()).length;
    if (
      con > 0 &&
      !window.confirm(
        `Còn ${con} thay đổi chưa đồng bộ; đăng xuất sẽ xoá chúng khỏi máy. Tiếp tục?`,
      )
    )
      return;
    setLoi('');
    if (!(await dangXuatMayChu().catch(() => false))) {
      // Cookie phiên là HttpOnly: chỉ máy chủ huỷ được. Không giả vờ đã đăng xuất.
      setLoi('CHƯA đăng xuất được (cần có mạng). Đừng rời máy dùng chung, hãy thử lại.');
      return;
    }
    xoaDuLieuMay();
    // Vỏ Android: xoá tệp Excel đã tải về.
    (window as { QlldAndroid?: { xoaTepTai(): void } }).QlldAndroid?.xoaTepTai();
    await xoaHangDoi(); // không để dữ liệu cá nhân chưa đồng bộ nằm lại trên máy dùng chung
    hangDoi.datNguoi(null);
    setNguoi(null);
    setDaDangXuat(true); // dừng ở đây, không về '/' vì sẽ tự đăng nhập lại qua phiên id.xanuicam.vn
  }

  // Chỉ để ẩn nút; máy chủ vẫn tự kiểm quyền ở mọi yêu cầu.
  const quanLy = nguoi !== null && canQuyen(nguoi, 'sap_nhap', nguoi.diaBan);
  const kiemTra = nguoi !== null && canQuyen(nguoi, 'kiem_tra', nguoi.diaBan);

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

  return (
    <>
      <header className="thanh-tren">
        <h1>Hệ thống quản lý lao động xã Núi Cấm</h1>
        {nguoi && (
          <div className="nguoi-dung">
            <span>{nhanNguoiDung(nguoi, diaBan)}</span>
            <button type="button" onClick={() => void dangXuat()}>
              Đăng xuất
            </button>
          </div>
        )}
      </header>
      {nguoi && (
        <nav className="menu" aria-label="Chức năng">
          <button
            type="button"
            aria-current={man.loai === 'trang-chu' ? 'page' : undefined}
            onClick={() => setMan({ loai: 'trang-chu' })}
          >
            Trang chủ
          </button>
          <button
            type="button"
            aria-current={man.loai === 'danh-sach' || man.loai === 'form' ? 'page' : undefined}
            onClick={() => setMan({ loai: 'danh-sach' })}
          >
            Hộ gia đình
          </button>
          <button
            type="button"
            aria-current={man.loai === 'doi-tuong' ? 'page' : undefined}
            onClick={() => setMan({ loai: 'doi-tuong' })}
          >
            Đối tượng
          </button>
          {quanLy && (
            <button
              type="button"
              aria-current={man.loai === 'bien-dong' ? 'page' : undefined}
              onClick={() => setMan({ loai: 'bien-dong' })}
            >
              Biến động hộ
            </button>
          )}
          {kiemTra && (
            <button
              type="button"
              aria-current={man.loai === 'kiem-tra' ? 'page' : undefined}
              onClick={() => setMan({ loai: 'kiem-tra' })}
            >
              Kiểm tra dữ liệu lỗi
            </button>
          )}
          <button
            type="button"
            aria-current={man.loai === 'bao-cao' ? 'page' : undefined}
            onClick={() => setMan({ loai: 'bao-cao' })}
          >
            Báo cáo
          </button>
        </nav>
      )}
      {nguoi && (
        <ThongBaoViTri
          thuLai={() => {
            setLanThu((n) => n + 1);
            void dongBoNgay();
          }}
        />
      )}
      {nguoi && <TrangThaiDongBo />}
      <main>
        {loi && (
          <p role="alert" className="loi">
            {loi}
          </p>
        )}
        {/* Đo lại vị trí thì dựng lại màn hình để tải dữ liệu; riêng biểu mẫu thì không, kẻo mất nội dung đang nhập. */}
        <Fragment key={lanThu}>
          {nguoi && man.loai === 'trang-chu' && (
            <TrangChu diaBan={nguoi.diaBan} vaoDanhSach={() => setMan({ loai: 'danh-sach' })} />
          )}
          {nguoi && man.loai === 'danh-sach' && (
            <DanhSachHo
              diaBanGoc={nguoi.diaBan}
              quanLy={quanLy}
              duocThem={canQuyen(nguoi, 'them', nguoi.diaBan)}
              moForm={(id) => setMan({ loai: 'form', id })}
            />
          )}
          {nguoi && man.loai === 'doi-tuong' && (
            <DanhSachDoiTuong moHo={(id) => setMan({ loai: 'form', id })} />
          )}
          {quanLy && man.loai === 'bien-dong' && <BienDongHo />}
          {kiemTra && man.loai === 'kiem-tra' && <KiemTra />}
          {nguoi && man.loai === 'bao-cao' && (
            <BaoCao
              duocXuat={canQuyen(nguoi, 'xuat', nguoi.diaBan)}
              xemBienDong={canQuyen(nguoi, 'xem_nhat_ky', nguoi.diaBan)}
            />
          )}
        </Fragment>
        {nguoi && man.loai === 'form' && (
          <FormHo
            key={man.id ?? 'moi'}
            id={man.id}
            lanThu={lanThu}
            diaBanGoc={nguoi.diaBan}
            duocGhi={canQuyen(nguoi, 'sua', nguoi.diaBan)}
            duocXoa={canQuyen(nguoi, 'xoa', nguoi.diaBan)}
            quayLai={() => setMan({ loai: 'danh-sach' })}
          />
        )}
      </main>
    </>
  );
}
