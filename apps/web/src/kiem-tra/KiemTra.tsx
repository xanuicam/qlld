import { useCallback, useEffect, useState } from 'react';
import { DANH_MUC, TEN_LUAT, TRUONG_SUA_THEO_LUAT, type LuatLoi } from '@qlld/shared';
import { goiApi, thongBaoLoi } from '../api';

interface TongHop {
  tong_doi_tuong: number;
  luat: { luat: LuatLoi; ten: string; so_luong: number }[];
}
interface DongLoi {
  id: string;
  ho_ten: string;
  ma_ho: string;
  dia_ban: string;
  so_so: number;
  gioi_tinh: string | null;
  hoc_van: string | null;
  cmkt: string | null;
  nganh: string | null;
}
interface KetQua {
  muc: DongLoi[];
  tong: number;
}

type GiaTri = Record<string, string>;

// Ô chọn giá trị sửa cho từng trường được phép của luật.
const NHAN: Record<string, string> = {
  hoc_van: 'Trình độ học vấn',
  cmkt: 'Chuyên môn kỹ thuật',
  nganh: 'Ngành',
  nhom_nghe: 'Nhóm công việc',
  gioi_tinh: 'Giới tính',
  trang_thai: 'Giữ trạng thái',
  loai_that_nghiep: 'Loại thất nghiệp',
  ly_do_khong_hdkt: 'Lý do không HĐKT',
};
const LUA_CHON: Record<string, { ma: string; ten: string }[]> = {
  hoc_van: [...DANH_MUC.hoc_van],
  cmkt: [...DANH_MUC.cmkt],
  nganh: [...DANH_MUC.nganh],
  gioi_tinh: [
    { ma: 'nam', ten: 'Nam' },
    { ma: 'nu', ten: 'Nữ' },
  ],
  trang_thai: [
    { ma: 'co_viec_lam', ten: 'Có việc làm' },
    { ma: 'that_nghiep', ten: 'Thất nghiệp' },
    { ma: 'khong_hdkt', ten: 'Không hoạt động kinh tế' },
  ],
  loai_that_nghiep: [...DANH_MUC.loai_that_nghiep],
  ly_do_khong_hdkt: [...DANH_MUC.ly_do_khong_hdkt],
};

export function KiemTra() {
  const [tong, setTong] = useState<TongHop | null>(null);
  const [luat, setLuat] = useState<LuatLoi>(1);
  const [kq, setKq] = useState<KetQua | null>(null);
  const [chon, setChon] = useState<Set<string>>(new Set());
  const [gt, setGt] = useState<GiaTri>({});
  const [kichThuoc, setKichThuoc] = useState(35);
  const [trang, setTrang] = useState(1);
  const [loi, setLoi] = useState('');
  const [tin, setTin] = useState('');

  const taiTong = useCallback(() => {
    goiApi<TongHop>('GET', '/api/kiem-tra/tong-hop')
      .then(setTong)
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

  const taiDs = useCallback(() => {
    goiApi<KetQua>('GET', `/api/kiem-tra?luat=${luat}&trang=${trang}&kich_thuoc=${kichThuoc}`)
      .then((r) => {
        setKq(r);
        setChon(new Set());
      })
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, [luat, trang, kichThuoc]);

  useEffect(taiTong, [taiTong]);
  useEffect(taiDs, [taiDs]);

  const truong = TRUONG_SUA_THEO_LUAT[luat].filter((t) => LUA_CHON[t]);
  const duGiaTri = truong.some((t) => gt[t]);

  async function suaHangLoat() {
    if (chon.size === 0 || !duGiaTri) return;
    const mo = truong
      .filter((t) => gt[t])
      .map((t) => `${NHAN[t]}: ${gt[t]}`)
      .join(', ');
    if (
      !window.confirm(
        `Sửa ${chon.size} đối tượng (luật ${luat}) với ${mo}? Mọi thay đổi đều được ghi nhật ký.`,
      )
    )
      return;
    setLoi('');
    try {
      const r = await goiApi<{ da_sua: number; bo_qua: { ly_do: string }[] }>(
        'POST',
        '/api/kiem-tra/sua-hang-loat',
        {
          luat,
          ids: [...chon],
          xac_nhan: true,
          gia_tri: Object.fromEntries(truong.filter((t) => gt[t]).map((t) => [t, gt[t]])),
        },
      );
      setTin(`Đã sửa ${r.da_sua}; bỏ qua ${r.bo_qua.length}.`);
      taiTong();
      taiDs();
    } catch (e) {
      setLoi(thongBaoLoi(e));
    }
  }

  const tongTrang = Math.max(1, Math.ceil((kq?.tong ?? 0) / kichThuoc));

  return (
    <section aria-labelledby="tieu-de-kt">
      <h2 id="tieu-de-kt">Kiểm tra dữ liệu lỗi</h2>
      <div className="the-luat" role="tablist" aria-label="Loại lỗi">
        {tong?.luat.map((l) => (
          <button
            key={l.luat}
            role="tab"
            aria-selected={l.luat === luat}
            className={l.luat === luat ? 'chon' : ''}
            onClick={() => {
              setLuat(l.luat);
              setTrang(1);
              setGt({});
              setTin('');
            }}
          >
            {l.luat}. {TEN_LUAT[l.luat]} ({l.so_luong})
          </button>
        ))}
      </div>

      <div className="bo-loc">
        {truong.map((t) => (
          <label key={t}>
            {NHAN[t]}
            <select value={gt[t] ?? ''} onChange={(e) => setGt({ ...gt, [t]: e.target.value })}>
              <option value="">- chọn -</option>
              {LUA_CHON[t]!.map((m) => (
                <option key={m.ma} value={m.ma}>
                  {m.ma} - {m.ten}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Số dòng/trang
          <select
            value={kichThuoc}
            onChange={(e) => {
              setKichThuoc(Number(e.target.value));
              setTrang(1);
            }}
          >
            {[35, 50, 100, 200].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={chon.size === 0 || !duGiaTri}
          onClick={() => void suaHangLoat()}
        >
          Sửa {chon.size} dòng đã chọn
        </button>
      </div>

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

      <div className="bang-cuon">
        <table>
          <thead>
            <tr>
              <th scope="col">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả dòng trong trang"
                  checked={!!kq?.muc.length && chon.size === kq.muc.length}
                  onChange={(e) =>
                    setChon(new Set(e.target.checked ? kq?.muc.map((m) => m.id) : []))
                  }
                />
              </th>
              <th scope="col">Họ tên</th>
              <th scope="col">Mã hộ</th>
              <th scope="col">Số sổ</th>
              <th scope="col">Giới tính</th>
              <th scope="col">Học vấn</th>
              <th scope="col">CMKT</th>
              <th scope="col">Ngành</th>
            </tr>
          </thead>
          <tbody>
            {kq?.muc.length === 0 && (
              <tr>
                <td colSpan={8} className="trong">
                  Không có đối tượng nào vi phạm luật này.
                </td>
              </tr>
            )}
            {kq?.muc.map((d) => (
              <tr key={d.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Chọn ${d.ho_ten}`}
                    checked={chon.has(d.id)}
                    onChange={(e) =>
                      setChon((c) => {
                        const m = new Set(c);
                        if (e.target.checked) m.add(d.id);
                        else m.delete(d.id);
                        return m;
                      })
                    }
                  />
                </td>
                <td>{d.ho_ten}</td>
                <td>{d.ma_ho}</td>
                <td>{String(d.so_so).padStart(2, '0')}</td>
                <td>{d.gioi_tinh ?? ''}</td>
                <td>{d.hoc_van ?? ''}</td>
                <td>{d.cmkt ?? ''}</td>
                <td>{d.nganh ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="phan-trang" aria-label="Phân trang">
        <button type="button" disabled={trang <= 1} onClick={() => setTrang(trang - 1)}>
          Trước
        </button>
        <span>
          Trang {trang}/{tongTrang} ({kq?.tong ?? 0} dòng)
        </span>
        <button type="button" disabled={trang >= tongTrang} onClick={() => setTrang(trang + 1)}>
          Sau
        </button>
      </nav>
    </section>
  );
}
