import { useEffect, useState } from 'react';
import type { NguoiDung } from '@qlld/shared';
import { dangXuatMayChu, layNguoiHienTai, thongBaoLoi, xoaDuLieuMay } from './api';
import { DanhSachHo } from './ho/DanhSachHo';
import { FormHo } from './ho/FormHo';
import { DanhSachDoiTuong } from './doi-tuong/DanhSachDoiTuong';
import { KiemTra } from './kiem-tra/KiemTra';
import { hangDoi, xoaHangDoi } from './offline/dong-bo';
import { TrangThaiDongBo } from './offline/TrangThaiDongBo';
import { TrangChu } from './trang-chu/TrangChu';
import { BaoCao } from './bao-cao/BaoCao';

type Man =
  | { loai: 'trang-chu' }
  | { loai: 'danh-sach' }
  | { loai: 'form'; id: string | null }
  | { loai: 'doi-tuong' }
  | { loai: 'kiem-tra' }
  | { loai: 'bao-cao' };

export function App() {
  const [nguoi, setNguoi] = useState<NguoiDung | null>(null);
  const [loi, setLoi] = useState('');
  const [man, setMan] = useState<Man>({ loai: 'trang-chu' });
  const [daDangXuat, setDaDangXuat] = useState(false);

  useEffect(() => {
    layNguoiHienTai()
      .then((r) => {
        hangDoi.datNguoi(r.nguoi.id); // trước khi TrangThaiDongBo chạy
        setNguoi(r.nguoi);
      })
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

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
    await xoaHangDoi(); // không để dữ liệu cá nhân chưa đồng bộ nằm lại trên máy dùng chung
    hangDoi.datNguoi(null);
    setNguoi(null);
    setDaDangXuat(true); // dừng ở đây, không về '/' vì sẽ tự đăng nhập lại qua phiên id.xanuicam.vn
  }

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
            <span>
              {nguoi.id} · {nguoi.diaBan}
            </span>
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
          <button
            type="button"
            aria-current={man.loai === 'kiem-tra' ? 'page' : undefined}
            onClick={() => setMan({ loai: 'kiem-tra' })}
          >
            Kiểm tra dữ liệu lỗi
          </button>
          <button
            type="button"
            aria-current={man.loai === 'bao-cao' ? 'page' : undefined}
            onClick={() => setMan({ loai: 'bao-cao' })}
          >
            Báo cáo
          </button>
        </nav>
      )}
      {nguoi && <TrangThaiDongBo />}
      <main>
        {loi && (
          <p role="alert" className="loi">
            {loi}
          </p>
        )}
        {nguoi && man.loai === 'trang-chu' && (
          <TrangChu diaBan={nguoi.diaBan} vaoDanhSach={() => setMan({ loai: 'danh-sach' })} />
        )}
        {nguoi && man.loai === 'danh-sach' && (
          <DanhSachHo diaBanGoc={nguoi.diaBan} moForm={(id) => setMan({ loai: 'form', id })} />
        )}
        {nguoi && man.loai === 'doi-tuong' && <DanhSachDoiTuong />}
        {nguoi && man.loai === 'kiem-tra' && <KiemTra />}
        {nguoi && man.loai === 'bao-cao' && <BaoCao />}
        {nguoi && man.loai === 'form' && (
          <FormHo
            key={man.id ?? 'moi'}
            id={man.id}
            diaBanGoc={nguoi.diaBan}
            quayLai={() => setMan({ loai: 'danh-sach' })}
          />
        )}
      </main>
    </>
  );
}
