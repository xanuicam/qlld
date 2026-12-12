import { useCallback, useEffect, useState } from 'react';
import { goiApi, thongBaoLoi } from '../api';
import {
  bienDongSangBang,
  chiTieuSangBang,
  danhSachSangBang,
  tongHopSangBang,
  tuyBienSangBang,
  type BangBaoCao,
} from './chuan-hoa';

type Loai =
  | 'tong-hop'
  | 'co_viec_lam'
  | 'that_nghiep'
  | 'khong_hdkt'
  | 'nuoc_ngoai'
  | 'tuy-bien'
  | 'ntm'
  | 'bien-dong';

const MUC: { ma: Loai; ten: string }[] = [
  { ma: 'tong-hop', ten: 'Biểu tổng hợp' },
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
  ['so_so', 'Số sổ'],
  ['loai_ho', 'Loại hộ'],
  ['gioi_tinh', 'Giới tính'],
  ['nhom_tuoi', 'Nhóm tuổi'],
  ['hoc_van', 'Học vấn'],
  ['cmkt', 'CMKT'],
  ['nganh', 'Ngành'],
  ['trang_thai', 'Trạng thái'],
] as const;

// Đường dẫn tải Excel cho các báo cáo dạng GET (cùng nguồn gốc nên cookie phiên tự đi kèm).
const duongXlsx = (l: Loai) =>
  l === 'tong-hop'
    ? '/api/bao-cao/tong-hop?dinh_dang=xlsx'
    : l === 'co_viec_lam' || l === 'that_nghiep' || l === 'khong_hdkt' || l === 'nuoc_ngoai'
      ? `/api/bao-cao/danh-sach?loai=${l}&dinh_dang=xlsx`
      : null;

export function BaoCao() {
  const [loai, setLoai] = useState<Loai>('tong-hop');
  const [nhom, setNhom] = useState<string[]>(['gioi_tinh', 'trang_thai']);
  const [bang, setBang] = useState<BangBaoCao | null>(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);

  const tai = useCallback(async () => {
    setDang(true);
    setLoi('');
    try {
      if (loai === 'tong-hop') {
        setBang(tongHopSangBang(await goiApi('GET', '/api/bao-cao/tong-hop')));
      } else if (loai === 'ntm') {
        setBang(chiTieuSangBang(await goiApi('GET', '/api/bao-cao/chi-tieu-ntm')));
      } else if (loai === 'bien-dong') {
        setBang(bienDongSangBang(await goiApi('GET', '/api/bao-cao/bien-dong')));
      } else if (loai === 'tuy-bien') {
        if (nhom.length === 0) {
          setBang(null);
        } else {
          setBang(
            tuyBienSangBang(await goiApi('POST', '/api/bao-cao/tuy-bien', { nhom_theo: nhom })),
          );
        }
      } else {
        setBang(
          danhSachSangBang(
            await goiApi('GET', `/api/bao-cao/danh-sach?loai=${loai}&kich_thuoc=200`),
          ),
        );
      }
    } catch (e) {
      setBang(null);
      setLoi(thongBaoLoi(e));
    } finally {
      setDang(false);
    }
  }, [loai, nhom]);

  useEffect(() => {
    void tai();
  }, [tai]);

  const xlsx = duongXlsx(loai);

  return (
    <section aria-labelledby="tieu-de-bc">
      <h2 id="tieu-de-bc">Báo cáo</h2>
      <div className="the-luat" role="tablist" aria-label="Loại báo cáo">
        {MUC.map((m) => (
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

      <div className="thanh-tac-vu">
        <button type="button" onClick={() => window.print()} disabled={!bang}>
          In / Lưu PDF
        </button>
        {xlsx && (
          <a className="nut-lien-ket" href={xlsx} download>
            Xuất Excel
          </a>
        )}
      </div>

      {loi && (
        <p role="alert" className="loi">
          {loi}
        </p>
      )}

      {bang && (
        <div className="bang-cuon khu-in" aria-busy={dang}>
          <h3 className="tieu-de-in">{bang.tieuDe}</h3>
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
