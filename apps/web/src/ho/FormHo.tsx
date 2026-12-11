import { useCallback, useEffect, useRef, useState } from 'react';
import { DANH_MUC, LOAI_BIEN_DONG, type HanhDongPhimTat } from '@qlld/shared';
import { goiApi, thongBaoLoi } from '../api';
import { usePhimTatFormHo } from '../phim-tat';
import type { DongHo } from './DanhSachHo';
import type { MucDiaBan } from './loc';

interface TruongForm {
  ma_ho: string;
  dia_ban: string;
  so_so: string;
  loai_ho: string;
  ho_ten_chu_ho: string;
  dia_chi: string;
  loai_bien_dong: string;
}

const NAM_HIEN_TAI = new Date().getFullYear();

const trong = (dia_ban: string): TruongForm => ({
  ma_ho: '',
  dia_ban,
  so_so: '1',
  loai_ho: 'HK',
  ho_ten_chu_ho: '',
  dia_chi: '',
  loai_bien_dong: '',
});

export function FormHo(props: { id: string | null; diaBanGoc: string; quayLai: () => void }) {
  const [id, setId] = useState(props.id);
  const [f, setF] = useState<TruongForm>(trong(props.diaBanGoc));
  const [thon, setThon] = useState<MucDiaBan[]>([]);
  const [loi, setLoi] = useState('');
  const [tin, setTin] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const kyNam = useRef(NAM_HIEN_TAI);

  useEffect(() => {
    // Kỳ nhập liệu cho hộ mới: kỳ đang mở gần nhất (API trả giảm dần theo năm).
    goiApi<{ muc: { nam: number; trang_thai: string }[] }>('GET', '/api/ky')
      .then((r) => {
        const mo = r.muc.find((k) => k.trang_thai === 'mo');
        if (mo) kyNam.current = mo.nam;
      })
      .catch((e) => setLoi(thongBaoLoi(e)));
    goiApi<{ muc: MucDiaBan[] }>('GET', '/api/dia-ban')
      .then((r) => {
        const t = r.muc.filter((d) => d.cap === 'thon');
        setThon(t);
        setF((c) =>
          c.dia_ban && t.some((d) => d.duong_dan === c.dia_ban)
            ? c
            : { ...c, dia_ban: t[0]?.duong_dan ?? '' },
        );
      })
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

  useEffect(() => {
    if (!id) return;
    goiApi<DongHo & { ky_nam: number }>('GET', `/api/ho/${id}`)
      .then((h) => {
        kyNam.current = h.ky_nam;
        setF({
          ma_ho: h.ma_ho,
          dia_ban: h.dia_ban,
          so_so: String(h.so_so),
          loai_ho: h.loai_ho,
          ho_ten_chu_ho: h.ho_ten_chu_ho,
          dia_chi: h.dia_chi,
          loai_bien_dong: h.loai_bien_dong ?? '',
        });
      })
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, [id]);

  const dat = (k: keyof TruongForm) => (e: { target: { value: string } }) =>
    setF((c) => ({ ...c, [k]: e.target.value }));

  const luu = useCallback(async () => {
    setLoi('');
    setTin('');
    setDangLuu(true);
    try {
      const chung = {
        ma_ho: f.ma_ho.trim(),
        so_so: Number(f.so_so),
        loai_ho: f.loai_ho,
        ho_ten_chu_ho: f.ho_ten_chu_ho.trim(),
        dia_chi: f.dia_chi.trim(),
        loai_bien_dong: f.loai_bien_dong || null,
      };
      if (id) {
        await goiApi('PUT', `/api/ho/${id}`, chung);
      } else {
        const moi = await goiApi<{ id: string }>('POST', '/api/ho', {
          ...chung,
          dia_ban: f.dia_ban,
          ky_nam: kyNam.current,
        });
        setId(moi.id);
      }
      setTin('Đã lưu.');
    } catch (e) {
      setLoi(thongBaoLoi(e));
    } finally {
      setDangLuu(false);
    }
  }, [f, id]);

  const xuLyPhim = useCallback(
    (h: HanhDongPhimTat) => {
      if (h === 'quay_lai') props.quayLai();
      else if (h === 'luu') void luu();
      else if (h === 'them_ho_moi') {
        setId(null);
        setF(trong(f.dia_ban));
        setTin('');
        setLoi('');
      } else setTin('Quản lý thành viên của hộ sẽ có ở Phase 4 (đối tượng/nhân khẩu).');
    },
    [props, luu, f.dia_ban],
  );
  usePhimTatFormHo(xuLyPhim);

  return (
    <section aria-labelledby="tieu-de-form">
      <h2 id="tieu-de-form">{id ? 'Sửa hộ gia đình' : 'Thêm hộ gia đình'}</h2>
      <form
        className="form-ho"
        onSubmit={(e) => {
          e.preventDefault();
          void luu();
        }}
      >
        <label>
          Thôn/Khóm/Tổ
          <select value={f.dia_ban} onChange={dat('dia_ban')} disabled={!!id} required>
            {thon.map((d) => (
              <option key={d.duong_dan} value={d.duong_dan}>
                {d.ten}
              </option>
            ))}
          </select>
        </label>
        <label>
          Mã hộ
          <input value={f.ma_ho} onChange={dat('ma_ho')} maxLength={30} required />
        </label>
        <label>
          Số sổ
          <select value={f.so_so} onChange={dat('so_so')}>
            {Array.from({ length: 30 }, (_, i) => String(i + 1)).map((n) => (
              <option key={n} value={n}>
                {n.padStart(2, '0')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Loại hộ
          <select value={f.loai_ho} onChange={dat('loai_ho')}>
            {DANH_MUC.loai_ho.map((m) => (
              <option key={m.ma} value={m.ma}>
                {m.ma} - {m.ten}
              </option>
            ))}
          </select>
        </label>
        <label className="rong">
          Họ tên chủ hộ
          <input value={f.ho_ten_chu_ho} onChange={dat('ho_ten_chu_ho')} maxLength={120} required />
        </label>
        <label className="rong">
          Địa chỉ
          <input value={f.dia_chi} onChange={dat('dia_chi')} maxLength={300} />
        </label>
        <label>
          Loại biến động
          <select value={f.loai_bien_dong} onChange={dat('loai_bien_dong')}>
            <option value="">Không</option>
            {LOAI_BIEN_DONG.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>

        {loi && (
          <p role="alert" className="loi rong">
            {loi}
          </p>
        )}
        {tin && (
          <p role="status" className="tin rong">
            {tin}
          </p>
        )}

        <div className="thanh-tac-vu rong">
          <button type="button" onClick={props.quayLai}>
            Quay lại (F7)
          </button>
          <button type="submit" disabled={dangLuu}>
            Lưu (F8)
          </button>
          <button type="button" onClick={() => xuLyPhim('them_thanh_vien')}>
            Thêm thành viên (F9)
          </button>
          <button type="button" onClick={() => xuLyPhim('them_ho_moi')}>
            Thêm hộ mới (F10)
          </button>
        </div>
      </form>
    </section>
  );
}
