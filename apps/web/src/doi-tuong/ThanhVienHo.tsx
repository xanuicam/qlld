import { useCallback, useEffect, useState } from 'react';
import { xacNhan } from '../giao-dien/hop-thoai';
import { useDienThoai } from '../giao-dien/che-do';
import { goiApi, thongBaoLoi } from '../api';
import { hangDoi, theoDoiHangDoi } from '../offline/dong-bo';
import { FormDoiTuong } from './FormDoiTuong';
import type { DoiTuongDoc } from './form-doi-tuong';

type Mo = { dong: DoiTuongDoc | null; lan: number } | null;

const trangThai = (d: DoiTuongDoc) =>
  d.co_viec_lam ? 'Có việc làm' : d.that_nghiep ? 'Thất nghiệp' : d.khong_hdkt ? 'Không HĐKT' : '-';

const ngayViet = (s: string | null) => s?.slice(0, 10).split('-').reverse().join('/') ?? '';

// Danh sách thành viên của một hộ đã lưu. `yeuCauThem` tăng lên mỗi lần người dùng bấm F9.
export function ThanhVienHo(props: {
  hoId: string;
  kyNam: number;
  yeuCauThem: number;
  duocGhi: boolean;
  duocXoa: boolean;
}) {
  const { hoId, kyNam, yeuCauThem } = props;
  const dt = useDienThoai();
  const [ds, setDs] = useState<DoiTuongDoc[] | null>(null);
  const [mo, setMo] = useState<Mo>(null);
  const [loi, setLoi] = useState('');
  const [tin, setTin] = useState('');

  const tai = useCallback(
    (nen = false) => {
      goiApi<{ muc: DoiTuongDoc[] }>(
        'GET',
        `/api/doi-tuong?ho_id=${hoId}&ky_nam=${kyNam}&kich_thuoc=200`,
        undefined,
        { nen },
      )
        .then((r) => {
          setDs(r.muc);
          setLoi('');
        })
        .catch((e) => setLoi(thongBaoLoi(e)));
    },
    [hoId, kyNam],
  );

  useEffect(() => {
    tai();
    return theoDoiHangDoi(() => tai(true)); // thao tác chờ vừa đồng bộ xong thì danh sách phải mới
  }, [tai]);

  const them = () => {
    setTin('');
    setMo((c) => ({ dong: null, lan: (c?.lan ?? 0) + 1 }));
  };
  useEffect(() => {
    if (yeuCauThem > 0) them();
  }, [yeuCauThem]);

  async function moSua(d: DoiTuongDoc) {
    const dong = await hangDoi.phuThaoTacCho(`/api/doi-tuong/${d.id}`, d);
    setTin('');
    setMo((c) => ({ dong, lan: (c?.lan ?? 0) + 1 }));
  }

  async function xoa(d: DoiTuongDoc) {
    if (!(await xacNhan(`Xoá thành viên ${d.ho_ten}?`, { dongY: 'Xoá', nguyHiem: true }))) return;
    try {
      await goiApi('DELETE', `/api/doi-tuong/${d.id}`, undefined, { coSo: d.sua_luc });
      setTin(`Đã xoá thành viên ${d.ho_ten}.`);
      setMo(null);
      tai();
    } catch (e) {
      setLoi(thongBaoLoi(e));
    }
  }

  return (
    <section aria-labelledby="tieu-de-tv">
      <h3 id="tieu-de-tv">Thành viên trong hộ {ds && <small>- {ds.length} người</small>}</h3>
      {loi && (
        <p role="alert" className="loi">
          {loi}
        </p>
      )}
      {tin && (
        <p role="status" className="tin">
          {tin}
        </p>
      )}
      {dt ? (
        <ul className="ds-the" aria-label="Thành viên trong hộ">
          {ds?.length === 0 && <li className="trong">Hộ chưa có thành viên nào.</li>}
          {ds?.map((d) => (
            <li key={d.id} className="the-dong">
              <div className="noi-dung">
                <strong>{d.ho_ten}</strong>
                <span>
                  {[
                    d.gioi_tinh === 'nam' ? 'Nam' : d.gioi_tinh === 'nu' ? 'Nữ' : '',
                    ngayViet(d.ngay_sinh),
                    trangThai(d),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <div className="nut-dong">
                {props.duocGhi && (
                  <button
                    type="button"
                    aria-label={`Sửa thành viên ${d.ho_ten}`}
                    onClick={() => void moSua(d)}
                  >
                    Sửa
                  </button>
                )}
                {props.duocXoa && (
                  <button
                    type="button"
                    className="phu"
                    aria-label={`Xoá thành viên ${d.ho_ten}`}
                    onClick={() => void xoa(d)}
                  >
                    Xoá
                  </button>
                )}
              </div>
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
                <th scope="col">Ngày sinh</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {ds?.length === 0 && (
                <tr>
                  <td colSpan={5} className="trong">
                    Hộ chưa có thành viên nào.
                  </td>
                </tr>
              )}
              {ds?.map((d) => (
                <tr key={d.id}>
                  <td>{d.ho_ten}</td>
                  <td>{d.gioi_tinh === 'nam' ? 'Nam' : d.gioi_tinh === 'nu' ? 'Nữ' : ''}</td>
                  <td>{ngayViet(d.ngay_sinh)}</td>
                  <td>{trangThai(d)}</td>
                  <td>
                    {props.duocGhi && (
                      <button
                        type="button"
                        aria-label={`Sửa thành viên ${d.ho_ten}`}
                        onClick={() => {
                          void moSua(d);
                        }}
                      >
                        Sửa
                      </button>
                    )}{' '}
                    {props.duocXoa && (
                      <button
                        type="button"
                        className="phu"
                        aria-label={`Xoá thành viên ${d.ho_ten}`}
                        onClick={() => void xoa(d)}
                      >
                        Xoá
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {mo ? (
        <FormDoiTuong
          key={mo.lan}
          hoId={hoId}
          dong={mo.dong}
          xong={(t) => {
            setMo(null);
            setTin(t);
            tai();
          }}
          huy={() => setMo(null)}
        />
      ) : (
        props.duocGhi && (
          <div className="thanh-tac-vu">
            <button type="button" onClick={them}>
              Thêm thành viên
            </button>
          </div>
        )
      )}
    </section>
  );
}
