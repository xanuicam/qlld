import { useEffect, useState } from 'react';
import type { NguoiDung } from '@qlld/shared';
import { goiApi, thongBaoLoi } from './api';
import { DanhSachHo } from './ho/DanhSachHo';
import { FormHo } from './ho/FormHo';

type Man = { loai: 'danh-sach' } | { loai: 'form'; id: string | null };

export function App() {
  const [nguoi, setNguoi] = useState<NguoiDung | null>(null);
  const [loi, setLoi] = useState('');
  const [man, setMan] = useState<Man>({ loai: 'danh-sach' });

  useEffect(() => {
    goiApi<NguoiDung>('GET', '/api/toi')
      .then(setNguoi)
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

  async function dangXuat() {
    try {
      await goiApi('POST', '/api/dang-xuat');
    } finally {
      window.location.href = '/';
    }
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
      <main>
        {loi && (
          <p role="alert" className="loi">
            {loi}
          </p>
        )}
        {nguoi && man.loai === 'danh-sach' && (
          <DanhSachHo diaBanGoc={nguoi.diaBan} moForm={(id) => setMan({ loai: 'form', id })} />
        )}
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
