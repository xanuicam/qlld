import { useEffect, useMemo, useState } from 'react';
import { LoiApi, thongBaoLoi } from '../api';
import { baoKetQuaViTri, dauViTri } from '../vi-tri';
import { chuyenThang, cungNgay, dinhDangNgay, luoiThang, THU_NGAN } from './lich';
import { cauNoiAndroid } from '../giao-dien/android';

interface ThongKe {
  ky_nam: number | null;
  so_ho: number;
  so_nguoi: number;
  trong_tuoi_ld?: number;
  co_viec_lam?: number;
  that_nghiep?: number;
  khong_hdkt?: number;
  nn?: number;
  cnxd?: number;
  tmdv?: number;
}

interface GioiThieu {
  anh: { url: string; mo_ta: string }[];
  video: { url: string; poster?: string; mo_ta: string } | null;
}

const fmt = new Intl.NumberFormat('vi-VN');

// Thăm dò nhẹ mỗi phút bằng ETag (304 khi không đổi), tạm dừng khi thẻ trình duyệt bị ẩn.
function useThongKe() {
  const [tk, setTk] = useState<ThongKe | null>(null);
  const [loi, setLoi] = useState('');
  useEffect(() => {
    let etag = '';
    let dung = false;
    async function tai() {
      if (document.hidden) return;
      try {
        const res = await fetch('/api/thong-ke/trang-chu', {
          credentials: 'same-origin',
          headers: { ...(await dauViTri()), ...(etag ? { 'if-none-match': etag } : {}) },
        });
        if (res.status < 400) baoKetQuaViTri(res.status, null);
        if (res.status === 304) {
          if (!dung) setLoi(''); // số liệu không đổi nhưng đã kết nối lại được
          return;
        }
        if (res.status === 401) {
          window.location.href = '/api/dang-nhap';
          return;
        }
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { loi?: string };
          baoKetQuaViTri(res.status, j);
          throw new LoiApi(res.status, j.loi ?? 'loi_khong_ro');
        }
        const moi = (await res.json()) as ThongKe;
        etag = res.headers.get('etag') ?? ''; // chỉ nhớ khi đã đọc trọn nội dung
        if (!dung) {
          setTk(moi);
          setLoi('');
        }
      } catch (e) {
        if (!dung) setLoi(thongBaoLoi(e));
      }
    }
    void tai();
    const t = window.setInterval(() => void tai(), 60_000);
    const khiHien = () => !document.hidden && void tai();
    document.addEventListener('visibilitychange', khiHien);
    return () => {
      dung = true;
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', khiHien);
    };
  }, []);
  return { tk, loi };
}

function DongHo() {
  const [bay, setBay] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setBay(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="the dong-ho" role="timer" aria-live="off">
      <div className="gio">{bay.toLocaleTimeString('vi-VN', { hour12: false })}</div>
      <div className="ngay-chu">{dinhDangNgay(bay)}</div>
    </div>
  );
}

type CheDo = 'thang' | 'nam';

function Lich() {
  const hnay = new Date();
  const [nam, setNam] = useState(hnay.getFullYear());
  const [thang, setThang] = useState(hnay.getMonth() + 1);
  const [che, setChe] = useState<CheDo>('thang');
  const luoi = useMemo(() => luoiThang(nam, thang), [nam, thang]);
  const dichThang = (d: number) => {
    const m = chuyenThang(nam, thang, d);
    setNam(m.nam);
    setThang(m.thang);
  };
  return (
    <div className="the lich">
      <div className="lich-dau">
        <button
          type="button"
          aria-label={che === 'thang' ? 'Tháng trước' : 'Năm trước'}
          onClick={() => (che === 'thang' ? dichThang(-1) : setNam(nam - 1))}
        >
          ‹
        </button>
        <strong aria-live="polite">
          {che === 'thang' ? `Tháng ${thang}/${nam}` : `Năm ${nam}`}
        </strong>
        <button
          type="button"
          aria-label={che === 'thang' ? 'Tháng sau' : 'Năm sau'}
          onClick={() => (che === 'thang' ? dichThang(1) : setNam(nam + 1))}
        >
          ›
        </button>
        <button
          type="button"
          className="phu"
          onClick={() => {
            setNam(hnay.getFullYear());
            setThang(hnay.getMonth() + 1);
          }}
        >
          Hôm nay
        </button>
        <button
          type="button"
          className="phu"
          onClick={() => setChe(che === 'thang' ? 'nam' : 'thang')}
        >
          {che === 'thang' ? 'Xem cả năm' : 'Xem theo tháng'}
        </button>
      </div>
      {che === 'thang' ? (
        <table className="luoi-lich" aria-label={`Lịch tháng ${thang} năm ${nam}`}>
          <thead>
            <tr>
              {THU_NGAN.map((t) => (
                <th key={t} scope="col">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {luoi.map((h, i) => (
              <tr key={i}>
                {h.map((n, j) => (
                  <td
                    key={j}
                    className={n && cungNgay({ nam, thang, ngay: n }, hnay) ? 'hom-nay' : undefined}
                    aria-current={n && cungNgay({ nam, thang, ngay: n }, hnay) ? 'date' : undefined}
                  >
                    {n ?? ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="luoi-nam">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <button
              key={m}
              type="button"
              className={m === hnay.getMonth() + 1 && nam === hnay.getFullYear() ? 'hom-nay' : ''}
              onClick={() => {
                setThang(m);
                setChe('thang');
              }}
            >
              Tháng {m}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function The(props: { nhan: string; gia: number | undefined }) {
  return (
    <div className="the so-lieu">
      <div className="nhan">{props.nhan}</div>
      <div className="gia-tri">{props.gia === undefined ? '-' : fmt.format(props.gia)}</div>
    </div>
  );
}

// Biểu đồ cột ngang một hue: nhãn + giá trị luôn hiện bằng chữ; bảng thay thế cho trình đọc màn hình.
function BieuDoCot(props: { tieuDe: string; muc: { ten: string; gia: number }[] }) {
  const max = Math.max(1, ...props.muc.map((m) => m.gia));
  return (
    <figure className="the bieu-do">
      <figcaption>{props.tieuDe}</figcaption>
      <ul className="cot-ngang" role="list">
        {props.muc.map((m) => (
          <li key={m.ten} title={`${m.ten}: ${fmt.format(m.gia)}`}>
            <span className="ten">{m.ten}</span>
            <span className="thanh-nen">
              <span className="thanh" style={{ width: `${(m.gia / max) * 100}%` }} />
            </span>
            <span className="gt">{fmt.format(m.gia)}</span>
          </li>
        ))}
      </ul>
      <details>
        <summary>Xem dạng bảng</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Mục</th>
              <th scope="col">Số người</th>
            </tr>
          </thead>
          <tbody>
            {props.muc.map((m) => (
              <tr key={m.ten}>
                <td>{m.ten}</td>
                <td className="so">{fmt.format(m.gia)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function GioiThieuMedia() {
  const [g, setG] = useState<GioiThieu | null>(null);
  useEffect(() => {
    fetch('/gioi-thieu.json')
      .then((r) => (r.ok ? (r.json() as Promise<GioiThieu>) : null))
      .then(setG)
      .catch(() => setG(null));
  }, []);
  const co = !!g && (g.anh.length > 0 || g.video);
  return (
    <section className="the gioi-thieu" aria-label="Giới thiệu">
      {co && g?.video ? (
        <video controls preload="none" poster={g.video.poster} aria-label={g.video.mo_ta}>
          <source src={g.video.url} />
        </video>
      ) : co && g ? (
        <img src={g.anh[0]!.url} alt={g.anh[0]!.mo_ta} loading="lazy" />
      ) : (
        <div className="minh-hoa" aria-hidden="true">
          <img src="/logo.png" alt="" width="96" height="96" />
        </div>
      )}
      <p>Hệ thống hỗ trợ cán bộ xã, ấp nhập, kiểm tra và tổng hợp dữ liệu cung - cầu lao động.</p>
    </section>
  );
}

export function TrangChu(props: { phamVi: string; vaoDanhSach: () => void }) {
  const { tk, loi } = useThongKe();
  const trangThai = [
    { ten: 'Có việc làm', gia: tk?.co_viec_lam ?? 0 },
    { ten: 'Thất nghiệp', gia: tk?.that_nghiep ?? 0 },
    { ten: 'Không hoạt động kinh tế', gia: tk?.khong_hdkt ?? 0 },
  ];
  const nganh = [
    { ten: 'Nông, lâm, thuỷ sản', gia: tk?.nn ?? 0 },
    { ten: 'Công nghiệp, xây dựng', gia: tk?.cnxd ?? 0 },
    { ten: 'Thương mại, dịch vụ', gia: tk?.tmdv ?? 0 },
  ];
  return (
    <div className="trang-chu">
      <DongHo />
      <Lich />
      <GioiThieuMedia />
      <section className="luoi-so-lieu" aria-label="Số liệu tổng quan">
        <The nhan={`Số hộ${tk?.ky_nam ? ` (kỳ ${tk.ky_nam})` : ''}`} gia={tk?.so_ho} />
        <The nhan="Số khẩu" gia={tk?.so_nguoi} />
        <The nhan="Trong độ tuổi lao động" gia={tk?.trong_tuoi_ld} />
        <The nhan="Có việc làm" gia={tk?.co_viec_lam} />
      </section>
      {loi && (
        <p role="alert" className="loi">
          {loi}
        </p>
      )}
      {/* Chưa có số liệu thì không vẽ: cột 0 dễ bị đọc nhầm là số thật. */}
      {tk && <BieuDoCot tieuDe="Trạng thái lao động" muc={trangThai} />}
      {tk && <BieuDoCot tieuDe="Lao động có việc làm theo ngành" muc={nganh} />}
      <div className="thanh-tac-vu">
        <button type="button" onClick={props.vaoDanhSach}>
          Vào quản lý hộ gia đình
        </button>
        <span className="goi-y">Phạm vi: {props.phamVi}</span>
      </div>
      {/* Trong vỏ Android thì đã cài rồi, không mời tải nữa. */}
      {!cauNoiAndroid() && (
        <p className="goi-y">
          Dùng trên điện thoại Android: <a href="/tai-ung-dung">tải ứng dụng</a>.
        </p>
      )}
    </div>
  );
}
