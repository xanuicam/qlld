import { useEffect, useState, type FormEvent } from 'react';
import { xacNhan } from '../giao-dien/hop-thoai';
import { goiApi, thongBaoLoi } from '../api';
import type { MucDiaBan } from './loc';

interface Ky {
  nam: number;
  trang_thai: string;
}

function ChonThon(props: {
  nhan: string;
  thon: MucDiaBan[];
  giaTri: string;
  doi: (v: string) => void;
}) {
  return (
    <label>
      {props.nhan}
      <select value={props.giaTri} required onChange={(e) => props.doi(e.target.value)}>
        <option value="">Chọn ấp</option>
        {props.thon.map((t) => (
          <option key={t.duong_dan} value={t.duong_dan}>
            {t.ten}
          </option>
        ))}
      </select>
    </label>
  );
}

// Biến động cả thôn (chỉ quản lý): sáp nhập thôn, đánh lại mã hộ. Biến động theo hộ chọn nằm ở danh sách hộ.
export function BienDongHo() {
  const [thon, setThon] = useState<MucDiaBan[]>([]);
  const [ky, setKy] = useState<number | null>(null);
  const [nguon, setNguon] = useState('');
  const [dich, setDich] = useState('');
  const [thonMa, setThonMa] = useState('');
  const [tienTo, setTienTo] = useState('');
  const [batDau, setBatDau] = useState('1');
  const [loi, setLoi] = useState('');
  const [tin, setTin] = useState('');
  const [dang, setDang] = useState(false);

  useEffect(() => {
    goiApi<{ muc: MucDiaBan[] }>('GET', '/api/dia-ban')
      .then((r) => setThon(r.muc.filter((d) => d.cap === 'thon')))
      .catch((e) => setLoi(thongBaoLoi(e)));
    goiApi<{ muc: Ky[] }>('GET', '/api/ky')
      .then((r) => setKy(r.muc.find((k) => k.trang_thai === 'mo')?.nam ?? null))
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

  const ten = (dd: string) => thon.find((t) => t.duong_dan === dd)?.ten ?? dd;

  async function chay(hoi: string, viec: () => Promise<string>) {
    if (
      !(await xacNhan(`${hoi} Không có nút hoàn tác; mọi thay đổi đều được ghi nhật ký.`, {
        tieuDe: 'Biến động hộ',
        dongY: 'Thực hiện',
        nguyHiem: true,
      }))
    )
      return;
    setLoi('');
    setTin('');
    setDang(true);
    try {
      setTin(await viec());
    } catch (e) {
      setLoi(thongBaoLoi(e));
    } finally {
      setDang(false);
    }
  }

  function sapNhap(e: FormEvent) {
    e.preventDefault();
    if (nguon === dich) {
      setLoi('Ấp nguồn và ấp nhận phải khác nhau.');
      return;
    }
    void chay(`Chuyển TẤT CẢ hộ của ${ten(nguon)} sang ${ten(dich)} trong kỳ ${ky}?`, async () => {
      const r = await goiApi<{ da_chuyen: number }>('POST', '/api/bien-dong/sap-nhap-thon', {
        nguon,
        dich,
        ky_nam: ky,
      });
      return `Đã chuyển ${r.da_chuyen} hộ từ ${ten(nguon)} sang ${ten(dich)}.`;
    });
  }

  function danhLai(e: FormEvent) {
    e.preventDefault();
    const dau = `${tienTo}${batDau.padStart(4, '0')}`;
    void chay(
      `Đánh lại mã TẤT CẢ hộ của ${ten(thonMa)} trong kỳ ${ky}, bắt đầu từ ${dau}? Mã hộ gốc theo sổ của ấp cũ sẽ không còn (ấp cũ, tổ vẫn giữ).`,
      async () => {
        const r = await goiApi<{ tong: number; da_doi: number }>(
          'POST',
          '/api/bien-dong/danh-lai-ma-ho',
          { dia_ban: thonMa, ky_nam: ky, tien_to: tienTo, bat_dau: Number(batDau) },
        );
        return `Đã đánh lại ${r.da_doi}/${r.tong} mã hộ của ${ten(thonMa)}.`;
      },
    );
  }

  return (
    <section aria-labelledby="tieu-de-bd">
      <h2 id="tieu-de-bd">Biến động hộ {ky !== null && <small>- kỳ {ky}</small>}</h2>
      {ky === null && <p className="goi-y">Cần có kỳ nhập liệu đang mở để thực hiện biến động.</p>}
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
      <form className="form-ho" aria-label="Sáp nhập ấp" onSubmit={sapNhap}>
        <h3 className="rong">Sáp nhập ấp</h3>
        <ChonThon nhan="Ấp nguồn" thon={thon} giaTri={nguon} doi={setNguon} />
        <ChonThon nhan="Ấp nhận" thon={thon} giaTri={dich} doi={setDich} />
        <button type="submit" disabled={dang || ky === null}>
          Sáp nhập
        </button>
      </form>
      <form className="form-ho" aria-label="Đánh lại mã hộ" onSubmit={danhLai}>
        <h3 className="rong">Đánh lại mã hộ (theo số sổ, mã hộ hiện tại)</h3>
        <ChonThon nhan="Ấp cần đánh lại" thon={thon} giaTri={thonMa} doi={setThonMa} />
        <label>
          Tiền tố mã
          <input
            value={tienTo}
            maxLength={10}
            pattern="[A-Za-z0-9_\-]*"
            title="Chỉ gồm chữ không dấu, số, gạch nối, gạch dưới"
            onChange={(e) => setTienTo(e.target.value)}
          />
        </label>
        <label>
          Bắt đầu từ số
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={99999}
            required
            value={batDau}
            onChange={(e) => setBatDau(e.target.value)}
          />
        </label>
        <button type="submit" disabled={dang || ky === null}>
          Đánh lại mã
        </button>
      </form>
    </section>
  );
}
