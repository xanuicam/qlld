import { useEffect, useRef, useState } from 'react';
import { goiApi, taiExcel, thongBaoLoi } from '../api';
import { cauNoiAndroid } from '../giao-dien/android';
import { BieuTuong } from '../giao-dien/BieuTuong';
import { useDienThoai } from '../giao-dien/che-do';
import {
  apCuSangBang,
  bienDongSangBang,
  chiTieuSangBang,
  danhSachSangBang,
  tongHopSangBang,
  tuyBienSangBang,
  type BangBaoCao,
} from './chuan-hoa';

type Loai =
  | 'tong-hop'
  | 'ap-cu'
  | 'co_viec_lam'
  | 'that_nghiep'
  | 'khong_hdkt'
  | 'nuoc_ngoai'
  | 'tuy-bien'
  | 'ntm'
  | 'bien-dong';

const MUC: { ma: Loai; ten: string }[] = [
  { ma: 'tong-hop', ten: 'Biểu tổng hợp' },
  { ma: 'ap-cu', ten: 'Hộ theo ấp cũ, tổ' },
  { ma: 'co_viec_lam', ten: 'DS có việc làm' },
  { ma: 'that_nghiep', ten: 'DS thất nghiệp' },
  { ma: 'khong_hdkt', ten: 'DS không HĐKT' },
  { ma: 'nuoc_ngoai', ten: 'DS lao động nước ngoài' },
  { ma: 'tuy-bien', ten: 'Biểu tuỳ biến' },
  { ma: 'ntm', ten: 'Chỉ tiêu nông thôn mới' },
  { ma: 'bien-dong', ten: 'Tổng hợp biến động' },
];

const CHIEU = [
  ['dia_ban', 'Địa bàn'],
  ['ap_cu', 'Ấp cũ'],
  ['to_cu', 'Tổ (cũ)'],
  ['so_so', 'Số sổ'],
  ['loai_ho', 'Loại hộ'],
  ['gioi_tinh', 'Giới tính'],
  ['nhom_tuoi', 'Nhóm tuổi'],
  ['hoc_van', 'Học vấn'],
  ['cmkt', 'CMKT'],
  ['nganh', 'Ngành'],
  ['trang_thai', 'Trạng thái'],
] as const;

// Đường dẫn tải Excel cho các báo cáo dạng GET.
const duongXlsx = (l: Loai) =>
  l === 'tong-hop'
    ? '/api/bao-cao/tong-hop?dinh_dang=xlsx'
    : l === 'ap-cu'
      ? '/api/bao-cao/ho-theo-ap-cu?dinh_dang=xlsx'
      : l === 'co_viec_lam' || l === 'that_nghiep' || l === 'khong_hdkt' || l === 'nuoc_ngoai'
        ? `/api/bao-cao/danh-sach?loai=${l}&dinh_dang=xlsx`
        : null;

// Vỏ Android (WebView) bỏ qua window.print(), nên gọi cầu nối riêng khi có.
function inTrang() {
  const android = cauNoiAndroid();
  if (android) android.inTrang();
  else window.print();
}

async function taiBang(loai: Loai, nhom: string[]): Promise<BangBaoCao | null> {
  switch (loai) {
    case 'tong-hop':
      return tongHopSangBang(await goiApi('GET', '/api/bao-cao/tong-hop'));
    case 'ap-cu':
      return apCuSangBang(await goiApi('GET', '/api/bao-cao/ho-theo-ap-cu'));
    case 'ntm':
      return chiTieuSangBang(await goiApi('GET', '/api/bao-cao/chi-tieu-ntm'));
    case 'bien-dong':
      return bienDongSangBang(await goiApi('GET', '/api/bao-cao/bien-dong'));
    case 'tuy-bien':
      if (nhom.length === 0) return null;
      return tuyBienSangBang(await goiApi('POST', '/api/bao-cao/tuy-bien', { nhom_theo: nhom }));
    default:
      return danhSachSangBang(
        await goiApi('GET', `/api/bao-cao/danh-sach?loai=${loai}&kich_thuoc=200`),
      );
  }
}

export function BaoCao(props: { duocXuat: boolean; xemBienDong: boolean }) {
  const dt = useDienThoai();
  const menuXuat = useRef<HTMLDetailsElement>(null);
  const [loai, setLoai] = useState<Loai>('tong-hop');
  const [nhom, setNhom] = useState<string[]>(['gioi_tinh', 'trang_thai']);
  const [bang, setBang] = useState<BangBaoCao | null>(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);

  useEffect(() => {
    let cu = false; // đã chuyển sang báo cáo khác: kết quả về muộn không được đè lên
    setDang(true);
    setLoi('');
    setBang(null); // không để bảng của báo cáo trước nằm dưới tên báo cáo mới (dễ in nhầm)
    taiBang(loai, nhom)
      .then((b) => {
        if (!cu) setBang(b);
      })
      .catch((e) => {
        if (!cu) setLoi(thongBaoLoi(e));
      })
      .finally(() => {
        if (!cu) setDang(false);
      });
    return () => {
      cu = true;
    };
  }, [loai, nhom]);

  const xlsx = duongXlsx(loai);
  const muc = MUC.filter((m) => m.ma !== 'bien-dong' || props.xemBienDong);

  async function xuat(duongDan: string) {
    setLoi('');
    setDangXuat(true);
    try {
      await taiExcel(duongDan, `${loai}-${new Date().getFullYear()}.xlsx`);
    } catch (e) {
      setLoi(thongBaoLoi(e));
    } finally {
      setDangXuat(false);
    }
  }

  return (
    <section aria-labelledby="tieu-de-bc">
      <h2 id="tieu-de-bc">Báo cáo</h2>
      {dt ? (
        <div className="thanh-bao-cao">
          <label className="chon-loai">
            Chọn biểu
            <select value={loai} onChange={(e) => setLoai(e.target.value as Loai)}>
              {muc.map((m) => (
                <option key={m.ma} value={m.ma}>
                  {m.ten}
                </option>
              ))}
            </select>
          </label>
          <details className="menu-xuat" ref={menuXuat}>
            <summary aria-label="Xuất báo cáo">
              <BieuTuong ten="xuat" />
              Xuất
            </summary>
            <div className="menu-noi" role="group" aria-label="Xuất báo cáo">
              <button
                type="button"
                className="phu"
                disabled={!bang}
                onClick={() => {
                  menuXuat.current?.removeAttribute('open');
                  inTrang();
                }}
              >
                In / Lưu PDF
              </button>
              {xlsx && props.duocXuat && (
                <button
                  type="button"
                  className="phu"
                  disabled={dangXuat}
                  onClick={() => {
                    menuXuat.current?.removeAttribute('open');
                    void xuat(xlsx);
                  }}
                >
                  {dangXuat ? 'Đang xuất…' : 'Xuất Excel'}
                </button>
              )}
            </div>
          </details>
        </div>
      ) : (
        <div className="the-luat" role="tablist" aria-label="Loại báo cáo">
          {muc.map((m) => (
            <button
              key={m.ma}
              role="tab"
              aria-selected={m.ma === loai}
              className={m.ma === loai ? 'chon' : ''}
              onClick={() => setLoai(m.ma)}
            >
              {m.ten}
            </button>
          ))}
        </div>
      )}

      {loai === 'tuy-bien' && (
        <fieldset className="bo-loc">
          <legend>Nhóm theo (tối đa 3)</legend>
          {CHIEU.map(([ma, ten]) => (
            <label key={ma} className="hop-kiem">
              <input
                type="checkbox"
                checked={nhom.includes(ma)}
                disabled={!nhom.includes(ma) && nhom.length >= 3}
                onChange={(e) =>
                  setNhom((c) => (e.target.checked ? [...c, ma] : c.filter((x) => x !== ma)))
                }
              />
              {ten}
            </label>
          ))}
        </fieldset>
      )}

      {!dt && (
        <div className="thanh-tac-vu">
          <button type="button" onClick={inTrang} disabled={!bang}>
            In / Lưu PDF
          </button>
          {xlsx && props.duocXuat && (
            <button type="button" disabled={dangXuat} onClick={() => void xuat(xlsx)}>
              {dangXuat ? 'Đang xuất…' : 'Xuất Excel'}
            </button>
          )}
        </div>
      )}

      {loi && (
        <p role="alert" className="loi">
          {loi}
        </p>
      )}

      {dang && <p role="status">Đang tải báo cáo…</p>}

      {bang && (
        <div className="bang-cuon khu-in" tabIndex={0} role="region" aria-label={bang.tieuDe}>
          <h3 className="tieu-de-in">{bang.tieuDe}</h3>
          {bang.canhBao && (
            <p className="loi">
              {bang.canhBao}
              {props.duocXuat && ' Xuất Excel để có đủ.'}
            </p>
          )}
          <table>
            <thead>
              <tr>
                {bang.cot.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bang.hang.length === 0 && (
                <tr>
                  <td colSpan={bang.cot.length} className="trong">
                    Không có dữ liệu.
                  </td>
                </tr>
              )}
              {bang.hang.map((h, i) => (
                <tr key={i}>
                  {h.map((v, j) => (
                    <td key={j} className={typeof v === 'number' ? 'so' : undefined}>
                      {v ?? ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
