import { useCallback, useEffect, useState } from 'react';
import { DANH_MUC } from '@qlld/shared';
import { goiApi, thongBaoLoi } from '../api';
import {
  diaBanCon,
  LOC_MAC_DINH,
  taoTruyVan,
  tongSoTrang,
  type BoLocHo,
  type MucDiaBan,
} from './loc';

export interface DongHo {
  id: string;
  ma_ho: string;
  dia_ban: string;
  so_so: number;
  loai_ho: string;
  ho_ten_chu_ho: string;
  dia_chi: string;
  loai_bien_dong: string | null;
  so_khau: number;
  sua_luc: string;
}

interface KetQua {
  muc: DongHo[];
  tong_ho: number;
  tong_khau: number;
}

export function DanhSachHo(props: {
  diaBanGoc: string;
  quanLy: boolean;
  duocThem: boolean;
  moForm: (id: string | null) => void;
}) {
  const [loc, setLoc] = useState<BoLocHo>({ ...LOC_MAC_DINH, dia_ban: props.diaBanGoc });
  const [diaBan, setDiaBan] = useState<MucDiaBan[]>([]);
  const [kq, setKq] = useState<KetQua | null>(null);
  const [loi, setLoi] = useState('');
  const [dangTai, setDangTai] = useState(false);
  const [chon, setChon] = useState<Set<string>>(new Set());
  const [tin, setTin] = useState('');
  const [dich, setDich] = useState('');
  const [soSoMoi, setSoSoMoi] = useState('');

  useEffect(() => {
    goiApi<{ muc: MucDiaBan[] }>('GET', '/api/dia-ban')
      .then((r) => setDiaBan(r.muc))
      .catch((e) => setLoi(thongBaoLoi(e)));
  }, []);

  const tai = useCallback(async (l: BoLocHo) => {
    setDangTai(true);
    setLoi('');
    try {
      setKq(await goiApi<KetQua>('GET', `/api/ho?${taoTruyVan(l)}`));
      setChon(new Set());
    } catch (e) {
      setLoi(thongBaoLoi(e));
    } finally {
      setDangTai(false);
    }
  }, []);

  useEffect(() => {
    void tai(loc);
  }, [loc, tai]);

  const capNhat = (p: Partial<BoLocHo>) => setLoc((c) => ({ ...c, trang: 1, ...p }));
  const tenDiaBan = (dd: string) => diaBan.find((d) => d.duong_dan === dd)?.ten ?? dd;

  async function xoaDaChon() {
    if (chon.size === 0) return;
    if (!window.confirm(`Xoá ${chon.size} hộ đã chọn? Có thể khôi phục sau.`)) return;
    const loiXoa: string[] = [];
    for (const id of chon) {
      try {
        await goiApi('DELETE', `/api/ho/${id}`, undefined, {
          coSo: kq?.muc.find((h) => h.id === id)?.sua_luc,
        });
      } catch (e) {
        loiXoa.push(thongBaoLoi(e));
      }
    }
    if (loiXoa.length) setLoi(`${loiXoa.length} hộ không xoá được: ${loiXoa[0]}`);
    void tai(loc);
  }

  // Biến động cả lô: máy chủ nhận hết hoặc không hộ nào, có nhật ký từng hộ.
  async function bienDong(hoi: string, duongDan: string, them: Record<string, unknown>) {
    if (chon.size === 0 || !window.confirm(hoi)) return;
    setLoi('');
    setTin('');
    try {
      const r = await goiApi<{ da_chuyen?: number; da_doi?: number }>('POST', duongDan, {
        ho_ids: [...chon],
        ...them,
      });
      await tai(loc);
      setTin(`Đã cập nhật ${r.da_chuyen ?? r.da_doi ?? 0} hộ.`);
    } catch (e) {
      setLoi(thongBaoLoi(e));
    }
  }

  async function khoiPhuc(id: string) {
    try {
      await goiApi('POST', `/api/ho/${id}/khoi-phuc`);
      void tai(loc);
    } catch (e) {
      setLoi(thongBaoLoi(e));
    }
  }

  const tongTrang = kq ? tongSoTrang(kq.tong_ho, loc.kich_thuoc) : 1;
  const tangLoc = diaBan.filter(
    (d) => d.duong_dan.split('/').length >= props.diaBanGoc.split('/').length,
  );
  const conCuaLoc = diaBanCon(tangLoc, loc.dia_ban);

  return (
    <section aria-labelledby="tieu-de-ho">
      <h2 id="tieu-de-ho">
        Quản lý hộ gia đình
        {kq && (
          <small>
            {' '}
            - {kq.tong_ho} hộ, {kq.tong_khau} khẩu
          </small>
        )}
      </h2>

      <form
        className="bo-loc"
        onSubmit={(e) => {
          e.preventDefault();
          void tai(loc);
        }}
      >
        <label>
          Địa bàn
          <select value={loc.dia_ban} onChange={(e) => capNhat({ dia_ban: e.target.value })}>
            <option value={props.diaBanGoc}>{tenDiaBan(props.diaBanGoc)} (tất cả)</option>
            {tangLoc
              .filter((d) => d.duong_dan !== props.diaBanGoc)
              .map((d) => (
                <option key={d.duong_dan} value={d.duong_dan}>
                  {tenDiaBan(d.duong_dan)}
                </option>
              ))}
          </select>
        </label>
        {conCuaLoc.length > 0 && <span className="goi-y">{conCuaLoc.length} địa bàn con</span>}
        <label>
          Số sổ
          <select value={loc.so_so} onChange={(e) => capNhat({ so_so: e.target.value })}>
            <option value="">Tất cả</option>
            {Array.from({ length: 30 }, (_, i) => String(i + 1)).map((n) => (
              <option key={n} value={n}>
                {n.padStart(2, '0')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Loại hộ
          <select value={loc.loai_ho} onChange={(e) => capNhat({ loai_ho: e.target.value })}>
            <option value="">Tất cả</option>
            {DANH_MUC.loai_ho.map((m) => (
              <option key={m.ma} value={m.ma}>
                {m.ma}
              </option>
            ))}
          </select>
        </label>
        <label className="rong">
          Tìm (mã hộ, tên chủ hộ)
          <input
            type="search"
            value={loc.q}
            maxLength={120}
            onChange={(e) => capNhat({ q: e.target.value })}
          />
        </label>
        <label className="hop-kiem">
          <input
            type="checkbox"
            checked={loc.trung_ma}
            onChange={(e) => capNhat({ trung_ma: e.target.checked })}
          />
          Trùng lặp mã hộ
        </label>
        <label className="hop-kiem">
          <input
            type="checkbox"
            checked={loc.da_xoa}
            onChange={(e) => capNhat({ da_xoa: e.target.checked })}
          />
          Hộ đã xoá
        </label>
        <button type="submit">Tìm kiếm</button>
      </form>

      <div className="thanh-tac-vu">
        {props.duocThem && (
          <button type="button" onClick={() => props.moForm(null)}>
            Thêm hộ
          </button>
        )}
        {props.quanLy && (
          <button
            type="button"
            disabled={chon.size === 0 || loc.da_xoa}
            onClick={() => void xoaDaChon()}
          >
            Xoá hộ đã chọn ({chon.size})
          </button>
        )}
      </div>

      {props.quanLy && chon.size > 0 && !loc.da_xoa && (
        <fieldset className="bo-loc">
          <legend>Biến động {chon.size} hộ đã chọn</legend>
          <label>
            Chuyển sang thôn
            <select value={dich} onChange={(e) => setDich(e.target.value)}>
              <option value="">Chọn thôn</option>
              {diaBan
                .filter((d) => d.cap === 'thon')
                .map((d) => (
                  <option key={d.duong_dan} value={d.duong_dan}>
                    {d.ten}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!dich}
            onClick={() =>
              void bienDong(
                `Chuyển ${chon.size} hộ sang ${tenDiaBan(dich)}?`,
                '/api/bien-dong/chuyen-ho',
                { dia_ban_dich: dich },
              )
            }
          >
            Chuyển hộ
          </button>
          <label>
            Số sổ mới
            <input
              type="number"
              min={1}
              max={30}
              value={soSoMoi}
              onChange={(e) => setSoSoMoi(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={!(Number(soSoMoi) >= 1 && Number(soSoMoi) <= 30)}
            onClick={() =>
              void bienDong(
                `Đổi số sổ của ${chon.size} hộ thành ${soSoMoi}?`,
                '/api/bien-dong/cap-nhat-so-so',
                { so_so: Number(soSoMoi) },
              )
            }
          >
            Cập nhật số sổ
          </button>
        </fieldset>
      )}
      {tin && (
        <p role="status" className="tin">
          {tin}
        </p>
      )}

      {loi && (
        <p role="alert" className="loi">
          {loi}
        </p>
      )}

      <div className="bang-cuon" aria-busy={dangTai}>
        <table>
          <thead>
            <tr>
              <th scope="col">Chọn</th>
              <th scope="col">Số sổ</th>
              <th scope="col">Mã hộ</th>
              <th scope="col">Chủ hộ</th>
              <th scope="col">Địa chỉ</th>
              <th scope="col">Số khẩu</th>
              <th scope="col">Loại hộ</th>
              <th scope="col">Biến động</th>
              <th scope="col">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {kq?.muc.length === 0 && (
              <tr>
                <td colSpan={9} className="trong">
                  Không có hộ nào phù hợp bộ lọc.
                </td>
              </tr>
            )}
            {kq?.muc.map((h) => (
              <tr key={h.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Chọn hộ ${h.ma_ho}`}
                    checked={chon.has(h.id)}
                    disabled={loc.da_xoa}
                    onChange={(e) =>
                      setChon((c) => {
                        const m = new Set(c);
                        if (e.target.checked) m.add(h.id);
                        else m.delete(h.id);
                        return m;
                      })
                    }
                  />
                </td>
                <td>{String(h.so_so).padStart(2, '0')}</td>
                <td>{h.ma_ho}</td>
                <td>{h.ho_ten_chu_ho}</td>
                <td>{h.dia_chi}</td>
                <td>{h.so_khau}</td>
                <td>{h.loai_ho}</td>
                <td>{h.loai_bien_dong ?? ''}</td>
                <td>
                  {loc.da_xoa ? (
                    <button type="button" onClick={() => void khoiPhuc(h.id)}>
                      Khôi phục
                    </button>
                  ) : (
                    <button type="button" onClick={() => props.moForm(h.id)}>
                      Sửa
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <nav className="phan-trang" aria-label="Phân trang">
        <button
          type="button"
          disabled={loc.trang <= 1}
          onClick={() => setLoc({ ...loc, trang: loc.trang - 1 })}
        >
          Trước
        </button>
        <span>
          Trang {loc.trang}/{tongTrang}
        </span>
        <button
          type="button"
          disabled={loc.trang >= tongTrang}
          onClick={() => setLoc({ ...loc, trang: loc.trang + 1 })}
        >
          Sau
        </button>
      </nav>
    </section>
  );
}
