import { useCallback, useEffect, useRef, useState } from 'react';
import { DANH_MUC, TEN_LUAT, TRUONG_SUA_THEO_LUAT, type LuatLoi } from '@qlld/shared';
import { goiApi, thongBaoLoi } from '../api';
import { tongSoTrang } from '../ho/loc';
import { useDienThoai } from '../giao-dien/che-do';
import { xacNhan } from '../giao-dien/hop-thoai';
import { useKeoTaiLai } from '../giao-dien/keo-tai-lai';

interface TongHop {
  tong_doi_tuong: number;
  luat: { luat: LuatLoi; ten: string; so_luong: number }[];
}
interface DongLoi {
  id: string;
  ho_ten: string;
  ma_ho: string;
  dia_ban: string;
  so_so: number | null;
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

// Lý do máy chủ bỏ qua một dòng khi sửa hàng loạt.
const LY_DO: Record<string, string> = {
  khong_co: 'không tìm thấy hoặc ngoài phạm vi',
  da_xoa: 'đã bị xoá',
  ky_khong_mo: 'kỳ đã khoá',
  khong_con_loi: 'đã được sửa trước đó',
  van_con_loi: 'giá trị đã chọn chưa khắc phục được lỗi',
  rang_buoc: 'mâu thuẫn với thông tin lao động khác',
};

export function KiemTra(props: { hien: boolean }) {
  const dt = useDienThoai();
  const choTai = useRef<(() => void) | null>(null);
  const [tong, setTong] = useState<TongHop | null>(null);
  const [luat, setLuat] = useState<LuatLoi>(1);
  const [kq, setKq] = useState<KetQua | null>(null);
  const [chon, setChon] = useState<Set<string>>(new Set());
  const [gt, setGt] = useState<GiaTri>({});
  const [kichThuoc, setKichThuoc] = useState(35);
  const [trang, setTrang] = useState(1);
  const [loi, setLoi] = useState('');
  const [tin, setTin] = useState('');
  const [lan, setLan] = useState(0); // tăng để tải lại danh sách
  const [dangSua, setDangSua] = useState(false);

  const taiTong = useCallback(() => {
    goiApi<TongHop>('GET', '/api/kiem-tra/tong-hop')
      .then(setTong)
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

  useEffect(() => {
    let cu = false;
    // Bỏ danh sách và lựa chọn cũ ngay: nếu giữ, dòng chọn ở luật trước có thể bị sửa theo luật mới.
    setKq(null);
    setChon(new Set());
    setLoi('');
    goiApi<KetQua>('GET', `/api/kiem-tra?luat=${luat}&trang=${trang}&kich_thuoc=${kichThuoc}`)
      .then((r) => {
        if (cu) return;
        const cuoi = tongSoTrang(r.tong, kichThuoc);
        // Sửa hết trang cuối thì lùi lại, tránh báo nhầm là không còn dòng lỗi nào.
        if (trang > cuoi) setTrang(cuoi);
        else setKq(r);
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
  }, [luat, trang, kichThuoc, lan]);

  useEffect(taiTong, [taiTong]);

  // Quay lại màn này: số liệu có thể đã đổi ở nơi khác, tải lại.
  const daHien = useRef(props.hien);
  useEffect(() => {
    if (props.hien && !daHien.current) {
      taiTong();
      setLan((n) => n + 1);
    }
    daHien.current = props.hien;
  }, [props.hien, taiTong]);
  const keo = useKeoTaiLai(
    dt && props.hien,
    () =>
      new Promise<void>((xong) => {
        choTai.current = xong;
        taiTong();
        setLan((n) => n + 1);
      }),
  );
  const doiLuat = (l: LuatLoi) => {
    setLuat(l);
    setTrang(1);
    setGt({});
    setTin('');
    setLoi('');
    setLan((n) => n + 1); // bấm lại đúng mục đang xem cũng tải lại
  };
  const chonDong = (id: string, co: boolean) =>
    setChon((c) => {
      const m = new Set(c);
      if (co) m.add(id);
      else m.delete(id);
      return m;
    });

  const truong = TRUONG_SUA_THEO_LUAT[luat].filter((t) => LUA_CHON[t]);
  const duGiaTri = truong.some((t) => gt[t]);

  async function suaHangLoat() {
    if (chon.size === 0 || !duGiaTri || dangSua) return;
    const mo = truong
      .filter((t) => gt[t])
      .map((t) => `${NHAN[t]}: ${LUA_CHON[t]!.find((m) => m.ma === gt[t])?.ten ?? gt[t]}`)
      .join(', ');
    if (
      !(await xacNhan(
        `Sửa ${chon.size} đối tượng (luật ${luat}) với ${mo}? Mọi thay đổi đều được ghi nhật ký.`,
        { tieuDe: 'Sửa hàng loạt', dongY: 'Sửa' },
      ))
    )
      return;
    setLoi('');
    setTin('');
    setDangSua(true);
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
      const lyDo = [...new Set(r.bo_qua.map((b) => LY_DO[b.ly_do] ?? b.ly_do))].join('; ');
      setTin(`Đã sửa ${r.da_sua}; bỏ qua ${r.bo_qua.length}${lyDo && ` (${lyDo})`}.`);
      taiTong();
      setLan((n) => n + 1);
    } catch (e) {
      setLoi(thongBaoLoi(e));
    } finally {
      setDangSua(false);
    }
  }

  const tongTrang = tongSoTrang(kq?.tong ?? 0, kichThuoc);

  return (
    <section aria-labelledby="tieu-de-kt">
      <h2 id="tieu-de-kt">Kiểm tra dữ liệu lỗi</h2>
      {keo}
      {dt ? (
        <label className="chon-loai">
          Loại lỗi
          <select
            value={luat}
            disabled={dangSua}
            onChange={(e) => doiLuat(Number(e.target.value) as LuatLoi)}
          >
            {tong?.luat.map((l) => (
              <option key={l.luat} value={l.luat}>
                {l.luat}. {TEN_LUAT[l.luat]} ({l.so_luong})
              </option>
            ))}
          </select>
        </label>
      ) : (
        <div className="the-luat" role="tablist" aria-label="Loại lỗi">
          {tong?.luat.map((l) => (
            <button
              key={l.luat}
              role="tab"
              aria-selected={l.luat === luat}
              className={l.luat === luat ? 'chon' : ''}
              disabled={dangSua}
              onClick={() => doiLuat(l.luat)}
            >
              {l.luat}. {TEN_LUAT[l.luat]} ({l.so_luong})
            </button>
          ))}
        </div>
      )}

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
          disabled={chon.size === 0 || !duGiaTri || dangSua}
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

      {!kq && !loi && <p role="status">Đang tải…</p>}
      {dt ? (
        <>
          <label className="hop-kiem chon-tat-ca">
            <input
              type="checkbox"
              checked={!!kq?.muc.length && chon.size === kq.muc.length}
              onChange={(e) => setChon(new Set(e.target.checked ? kq?.muc.map((m) => m.id) : []))}
            />
            Chọn tất cả dòng trong trang
          </label>
          <ul className="ds-the" aria-label="Đối tượng có lỗi">
            {kq?.muc.length === 0 && (
              <li className="trong">Không có đối tượng nào vi phạm luật này.</li>
            )}
            {kq?.muc.map((d) => (
              <li key={d.id} className="the-dong">
                <label className="o-chon">
                  <input
                    type="checkbox"
                    aria-label={`Chọn ${d.ho_ten}`}
                    checked={chon.has(d.id)}
                    onChange={(e) => chonDong(d.id, e.target.checked)}
                  />
                </label>
                <div className="noi-dung">
                  <strong>{d.ho_ten}</strong>
                  <span>
                    Hộ {d.ma_ho} · Sổ {d.so_so === null ? '-' : String(d.so_so).padStart(2, '0')}
                    {d.gioi_tinh && ` · Giới tính ${d.gioi_tinh}`}
                  </span>
                  <span>
                    Học vấn {d.hoc_van ?? '-'} · CMKT {d.cmkt ?? '-'} · Ngành {d.nganh ?? '-'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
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
                      onChange={(e) => chonDong(d.id, e.target.checked)}
                    />
                  </td>
                  <td>{d.ho_ten}</td>
                  <td>{d.ma_ho}</td>
                  <td>{d.so_so === null ? '-' : String(d.so_so).padStart(2, '0')}</td>
                  <td>{d.gioi_tinh ?? ''}</td>
                  <td>{d.hoc_van ?? ''}</td>
                  <td>{d.cmkt ?? ''}</td>
                  <td>{d.nganh ?? ''}</td>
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
          Trang {trang}/{tongTrang} ({kq?.tong ?? 0} dòng)
        </span>
        <button type="button" disabled={trang >= tongTrang} onClick={() => setTrang(trang + 1)}>
          Sau
        </button>
      </nav>
    </section>
  );
}
