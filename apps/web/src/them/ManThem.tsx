import type { NguoiDung } from '@qlld/shared';
import { BieuTuong, type TenBieuTuong } from '../giao-dien/BieuTuong';
import { diToi, type Man } from '../giao-dien/dieu-huong';
import type { MucDiaBan } from '../ho/loc';
import { nhanNguoiDung } from '../nhan-nguoi-dung';

interface Muc {
  man: Man;
  ten: string;
  mo: string;
  bieuTuong: TenBieuTuong;
}

function DongMuc({ m, them }: { m: Muc; them?: string }) {
  return (
    <li>
      <button type="button" className="dong-muc" onClick={() => diToi(m.man)}>
        <BieuTuong ten={m.bieuTuong} />
        <span className="chu">
          <span>{m.ten}</span>
          <small>{them ?? m.mo}</small>
        </span>
        <BieuTuong ten="tiep" />
      </button>
    </li>
  );
}

// Màn "Thêm" của thanh điều hướng dưới: tài khoản, chức năng quản lý, đồng bộ, vị trí, giới thiệu, đăng xuất.
export function ManThem(props: {
  nguoi: NguoiDung;
  diaBan: readonly MucDiaBan[];
  quanLy: boolean;
  kiemTra: boolean;
  soChoDongBo: number;
  dangXuat: () => void;
}) {
  const quanTri: Muc[] = [
    ...(props.quanLy
      ? [
          {
            man: { loai: 'bien-dong' } as Man,
            ten: 'Biến động hộ',
            mo: 'Đánh lại mã, sáp nhập ấp',
            bieuTuong: 'bien-dong' as const,
          },
        ]
      : []),
    ...(props.kiemTra
      ? [
          {
            man: { loai: 'kiem-tra' } as Man,
            ten: 'Kiểm tra dữ liệu lỗi',
            mo: 'Tìm và sửa hàng loạt',
            bieuTuong: 'kiem-tra' as const,
          },
        ]
      : []),
  ];
  const ungDung: Muc[] = [
    {
      man: { loai: 'dong-bo' },
      ten: 'Đồng bộ',
      mo: 'Thay đổi chờ gửi, xung đột',
      bieuTuong: 'dong-bo',
    },
    {
      man: { loai: 'vi-tri' },
      ten: 'Vị trí và quyền',
      mo: 'Kiểm tra vị trí trong xã',
      bieuTuong: 'vi-tri',
    },
    {
      man: { loai: 'gioi-thieu' },
      ten: 'Giới thiệu',
      mo: 'Phiên bản, đơn vị vận hành, dữ liệu',
      bieuTuong: 'gioi-thieu',
    },
  ];
  return (
    <section aria-labelledby="tieu-de-them" className="man-them">
      <h2 id="tieu-de-them">Thêm</h2>
      <div className="the tai-khoan">
        <BieuTuong ten="tai-khoan" />
        <div>
          <strong>Tài khoản đang dùng</strong>
          <p>{nhanNguoiDung(props.nguoi, props.diaBan)}</p>
        </div>
      </div>
      {quanTri.length > 0 && (
        <>
          <h3>Quản lý dữ liệu</h3>
          <ul className="ds-muc">
            {quanTri.map((m) => (
              <DongMuc key={m.ten} m={m} />
            ))}
          </ul>
        </>
      )}
      <h3>Ứng dụng</h3>
      <ul className="ds-muc">
        {ungDung.map((m) => (
          <DongMuc
            key={m.ten}
            m={m}
            them={
              m.man.loai === 'dong-bo' && props.soChoDongBo > 0
                ? `${props.soChoDongBo} thay đổi chưa đồng bộ`
                : undefined
            }
          />
        ))}
      </ul>
      <button type="button" className="nut-dang-xuat" onClick={props.dangXuat}>
        <BieuTuong ten="dang-xuat" />
        Đăng xuất
      </button>
    </section>
  );
}
