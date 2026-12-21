import { useEffect, useRef, useState } from 'react';
import { DANH_MUC, type LoaiDanhMuc } from '@qlld/shared';
import { goiApi, thongBaoLoi } from '../api';
import { tongSoTrang } from '../ho/loc';
import { BieuTuong } from '../giao-dien/BieuTuong';
import { useDienThoai } from '../giao-dien/che-do';
import { useKeoTaiLai } from '../giao-dien/keo-tai-lai';

interface Dong {
  id: string;
  ho_id: string;
  ho_ten: string;
  gioi_tinh: string | null;
  ma_ho: string;
  ho_ten_chu_ho: string;
  so_so: number | null;
  hoc_van: string | null;
  cmkt: string | null;
  co_viec_lam: boolean;
  that_nghiep: boolean;
  khong_hdkt: boolean;
}

const ten = (loai: LoaiDanhMuc, ma: string | null) =>
  DANH_MUC[loai].find((m) => m.ma === ma)?.ten ?? ma ?? '';

const trangThai = (d: Dong) =>
  d.co_viec_lam ? 'Có việc làm' : d.that_nghiep ? 'Thất nghiệp' : d.khong_hdkt ? 'Không HĐKT' : '-';

export function DanhSachDoiTuong(props: { hien: boolean; moHo: (id: string) => void }) {
  const dt = useDienThoai();
  const [lan, setLan] = useState(0); // tăng để tải lại
  const choTai = useRef<(() => void) | null>(null);
  const [q, setQ] = useState('');
  const [dung, setDung] = useState('');
  const [trang, setTrang] = useState(1);
  const [kq, setKq] = useState<{ muc: Dong[]; tong: number } | null>(null);
  const [loi, setLoi] = useState('');

  useEffect(() => {
    let cu = false; // câu trả lời của lần tìm trước về muộn thì bỏ
    const p = new URLSearchParams({ trang: String(trang), kich_thuoc: '35' });
    if (dung) p.set('q', dung);
    goiApi<{ muc: Dong[]; tong: number }>('GET', `/api/doi-tuong?${p.toString()}`)
      .then((r) => {
        if (cu) return;
        setKq(r);
        setLoi('');
      })
      .catch((e) => {
        if (!cu) setLoi(thongBaoLoi(e));
      })
      .finally(() => {
        choTai.current?.();
        choTai.current = null;
      });
    return () => {
      cu = true;
    };
  }, [dung, trang, lan]);

  // Quay lại danh sách: tải lại ngầm, giữ từ khoá và trang đang xem.
  const daHien = useRef(props.hien);
  useEffect(() => {
    if (props.hien && !daHien.current) setLan((n) => n + 1);
    daHien.current = props.hien;
  }, [props.hien]);
  const keo = useKeoTaiLai(
    dt && props.hien,
    () =>
      new Promise<void>((xong) => {
        choTai.current = xong;
        setLan((n) => n + 1);
      }),
  );

  const tongTrang = tongSoTrang(kq?.tong ?? 0, 35);
  return (
    <section aria-labelledby="tieu-de-dt">
      <h2 id="tieu-de-dt">
        Quản lý đối tượng <small>- {kq?.tong ?? 0} người</small>
      </h2>
      {keo}
      <form
        className="bo-loc"
        onSubmit={(e) => {
          e.preventDefault();
          setTrang(1);
          setDung(q.trim());
        }}
      >
        <label className="rong">
          Tìm (họ tên đối tượng, mã hộ)
          <input
            type="search"
            enterKeyHint="search"
            value={q}
            maxLength={120}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {!dt && <button type="submit">Tìm kiếm</button>}
      </form>
      {loi && (
        <p role="alert" className="loi">
          {loi}
        </p>
      )}
      {dt ? (
        <ul className="ds-the" aria-label="Danh sách đối tượng">
          {kq?.muc.length === 0 && <li className="trong">Không có đối tượng nào phù hợp.</li>}
          {kq?.muc.map((d) => (
            <li key={d.id} className="the-dong">
              <div className="noi-dung">
                <strong>{d.ho_ten}</strong>
                <span>
                  {[d.gioi_tinh === 'nam' ? 'Nam' : d.gioi_tinh === 'nu' ? 'Nữ' : '', trangThai(d)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span>
                  Hộ {d.ma_ho} · Sổ {d.so_so === null ? '-' : String(d.so_so).padStart(2, '0')} ·
                  Chủ hộ {d.ho_ten_chu_ho}
                </span>
                {(d.hoc_van || d.cmkt) && (
                  <span>
                    {[ten('hoc_van', d.hoc_van), ten('cmkt', d.cmkt)].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="nut-mo"
                aria-label={`Mở hộ của ${d.ho_ten}`}
                onClick={() => props.moHo(d.ho_id)}
              >
                <BieuTuong ten="tiep" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="bang-cuon">
          <table>
            <thead>
              <tr>
                <th scope="col">Họ tên</th>
                <th scope="col">Giới tính</th>
                <th scope="col">Mã hộ</th>
                <th scope="col">Chủ hộ</th>
                <th scope="col">Số sổ</th>
                <th scope="col">Học vấn</th>
                <th scope="col">CMKT</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {kq?.muc.length === 0 && (
                <tr>
                  <td colSpan={9} className="trong">
                    Không có đối tượng nào phù hợp.
                  </td>
                </tr>
              )}
              {kq?.muc.map((d) => (
                <tr key={d.id}>
                  <td>{d.ho_ten}</td>
                  <td>{d.gioi_tinh === 'nam' ? 'Nam' : d.gioi_tinh === 'nu' ? 'Nữ' : ''}</td>
                  <td>{d.ma_ho}</td>
                  <td>{d.ho_ten_chu_ho}</td>
                  <td>{d.so_so === null ? '-' : String(d.so_so).padStart(2, '0')}</td>
                  <td>{ten('hoc_van', d.hoc_van)}</td>
                  <td>{ten('cmkt', d.cmkt)}</td>
                  <td>{trangThai(d)}</td>
                  <td>
                    <button
                      type="button"
                      aria-label={`Mở hộ của ${d.ho_ten}`}
                      onClick={() => props.moHo(d.ho_id)}
                    >
                      Mở hộ
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className="phan-trang" aria-label="Phân trang">
        <button type="button" disabled={trang <= 1} onClick={() => setTrang(trang - 1)}>
          Trước
        </button>
        <span>
          Trang {trang}/{tongTrang}
        </span>
        <button type="button" disabled={trang >= tongTrang} onClick={() => setTrang(trang + 1)}>
          Sau
        </button>
      </nav>
    </section>
  );
}
