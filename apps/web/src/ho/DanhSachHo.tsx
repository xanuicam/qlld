import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { DANH_MUC } from '@qlld/shared';
import { goiApi, thongBaoLoi } from '../api';
import { BieuTuong } from '../giao-dien/BieuTuong';
import { useDienThoai } from '../giao-dien/che-do';
import { xacNhan } from '../giao-dien/hop-thoai';
import { useKeoTaiLai } from '../giao-dien/keo-tai-lai';
import {
  diaBanCon,
  LOC_MAC_DINH,
  taoTruyVan,
  tongSoTrang,
  type BoLocHo,
  type MucDiaBan,
  tenDiaBan as tenHienThi,
} from './loc';
import { boChuAp, nhanApCu, nhomTheoXaCu, useApCu } from './ap-cu';

export interface DongHo {
  id: string;
  ma_ho: string;
  dia_ban: string;
  so_so: number | null;
  ap_cu: string | null;
  to_cu: number | null;
  so_khau_so: number | null;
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

// Điện thoại: các ô lọc phụ gom vào một mục mở/đóng; máy tính: nằm thẳng trong lưới bộ lọc.
export function BoLocPhu(props: { dt: boolean; soDangLoc: number; children: ReactNode }) {
  if (!props.dt) return <>{props.children}</>;
  return (
    <details className="rong bo-loc-phu">
      <summary>
        <BieuTuong ten="loc" />
        Bộ lọc{props.soDangLoc > 0 && ` (${props.soDangLoc} đang dùng)`}
      </summary>
      <div className="luoi-loc">{props.children}</div>
    </details>
  );
}

export function DanhSachHo(props: {
  diaBanGoc: string;
  quanLy: boolean;
  duocThem: boolean;
  hien: boolean;
  moForm: (id: string | null) => void;
}) {
  const dt = useDienThoai();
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
      const r = await goiApi<KetQua>('GET', `/api/ho?${taoTruyVan(l)}`);
      setKq(r);
      // Giữ các hộ đã chọn còn trong kết quả mới: tải lại ngầm khi quay lại màn không được xoá lựa chọn vừa tích.
      setChon((c) => new Set(Array.from(c).filter((id) => r.muc.some((h) => h.id === id))));
    } catch (e) {
      setLoi(thongBaoLoi(e));
    } finally {
      setDangTai(false);
    }
  }, []);

  useEffect(() => {
    void tai(loc);
  }, [loc, tai]);

  // Quay lại danh sách (sau khi sửa hộ): tải lại ngầm, giữ bộ lọc và trang đang xem.
  const daHien = useRef(props.hien);
  useEffect(() => {
    if (props.hien && !daHien.current) void tai(loc);
    daHien.current = props.hien;
  }, [props.hien, loc, tai]);
  const keo = useKeoTaiLai(dt && props.hien, () => tai(loc));

  const capNhat = (p: Partial<BoLocHo>) => setLoc((c) => ({ ...c, trang: 1, ...p }));
  const tenDiaBan = (dd: string) => tenHienThi(diaBan, dd);

  async function xoaDaChon() {
    if (chon.size === 0) return;
    if (
      !(await xacNhan(`Xoá ${chon.size} hộ đã chọn? Có thể khôi phục sau.`, {
        dongY: 'Xoá',
        nguyHiem: true,
      }))
    )
      return;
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
    setChon(new Set());
    void tai(loc);
  }

  // Biến động cả lô: máy chủ nhận hết hoặc không hộ nào, có nhật ký từng hộ.
  async function bienDong(hoi: string, duongDan: string, them: Record<string, unknown>) {
    if (chon.size === 0 || !(await xacNhan(hoi, { dongY: 'Cập nhật' }))) return;
    setLoi('');
    setTin('');
    try {
      const r = await goiApi<{ da_chuyen?: number; da_doi?: number }>('POST', duongDan, {
        ho_ids: [...chon],
        ...them,
      });
      setChon(new Set()); // xong thao tác cả lô thì bỏ chọn, tránh vô tình áp tiếp lên đúng các hộ đó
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
  const dmAp = useApCu();
  const capXaTroLen = props.diaBanGoc.split('/').length <= 2;
  // Ấp mới của hộ; hộ ấp cũ bị tách chưa xác định thì đang tạm ở cấp xã.
  const apMoi = (h: DongHo) =>
    h.dia_ban.split('/').length <= 2 ? 'Chưa xác định ấp mới' : tenDiaBan(h.dia_ban);
  const soSo = (n: number | null) => (n === null ? '-' : String(n).padStart(2, '0'));
  const khau = (h: DongHo) =>
    h.so_khau_so === null ? String(h.so_khau) : `${h.so_khau}/${h.so_khau_so}`;
  const tangLoc = diaBan.filter(
    (d) => d.duong_dan.split('/').length >= props.diaBanGoc.split('/').length,
  );
  const conCuaLoc = diaBanCon(tangLoc, loc.dia_ban);

  const soDangLoc =
    Number(loc.dia_ban !== props.diaBanGoc) +
    Number(!!loc.so_so) +
    Number(!!loc.loai_ho) +
    Number(loc.trung_ma) +
    Number(loc.da_xoa) +
    Number(!!loc.ap_cu) +
    Number(loc.chua_co_to) +
    Number(loc.ten_can_xem) +
    Number(loc.chua_xac_dinh);
  const oTim = (
    <label className="rong">
      Tìm (mã hộ, tên chủ hộ)
      <input
        type="search"
        enterKeyHint="search"
        value={loc.q}
        maxLength={120}
        onChange={(e) => capNhat({ q: e.target.value })}
      />
    </label>
  );
  const chonHo = (id: string, co: boolean) =>
    setChon((c) => {
      const m = new Set(c);
      if (co) m.add(id);
      else m.delete(id);
      return m;
    });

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

      {keo}
      <form
        className="bo-loc"
        onSubmit={(e) => {
          e.preventDefault();
          void tai(loc);
        }}
      >
        {dt && oTim}
        <BoLocPhu dt={dt} soDangLoc={soDangLoc}>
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
            Ấp cũ
            <select
              value={loc.ap_cu}
              onChange={(e) => capNhat({ ap_cu: e.target.value, to_cu: '' })}
            >
              <option value="">Tất cả</option>
              {nhomTheoXaCu(dmAp).map(([xa, ds]) => (
                <optgroup key={xa} label={`Xã ${xa} (cũ)`}>
                  {ds.map((a) => (
                    <option key={a.ma} value={a.ma}>
                      {boChuAp(a.ten)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {loc.ap_cu && (
            <label>
              Tổ (cũ)
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                value={loc.to_cu}
                placeholder="Tất cả"
                onChange={(e) => capNhat({ to_cu: e.target.value })}
              />
            </label>
          )}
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
          {!dt && oTim}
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
              checked={loc.ten_can_xem}
              onChange={(e) => capNhat({ ten_can_xem: e.target.checked })}
            />
            Họ tên cần xem lại
          </label>
          <label className="hop-kiem">
            <input
              type="checkbox"
              checked={loc.chua_co_to}
              onChange={(e) => capNhat({ chua_co_to: e.target.checked })}
            />
            Chưa có tổ
          </label>
          {capXaTroLen && (
            <label className="hop-kiem">
              <input
                type="checkbox"
                checked={loc.chua_xac_dinh}
                onChange={(e) => capNhat({ chua_xac_dinh: e.target.checked })}
              />
              Chưa xác định ấp mới
            </label>
          )}
          <label className="hop-kiem">
            <input
              type="checkbox"
              checked={loc.da_xoa}
              onChange={(e) => capNhat({ da_xoa: e.target.checked })}
            />
            Hộ đã xoá
          </label>
        </BoLocPhu>
        {!dt && <button type="submit">Tìm kiếm</button>}
      </form>

      <div className="thanh-tac-vu">
        {props.duocThem && !dt && (
          <button type="button" onClick={() => props.moForm(null)}>
            Thêm hộ
          </button>
        )}
        {props.quanLy && (!dt || chon.size > 0) && (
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
            Chuyển sang ấp
            <select value={dich} onChange={(e) => setDich(e.target.value)}>
              <option value="">Chọn ấp</option>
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
              inputMode="numeric"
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

      {dt ? (
        <ul className="ds-the" aria-busy={dangTai} aria-label="Danh sách hộ">
          {kq?.muc.length === 0 && <li className="trong">Không có hộ nào phù hợp bộ lọc.</li>}
          {kq?.muc.map((h) => (
            <li key={h.id} className="the-dong">
              {props.quanLy && !loc.da_xoa && (
                <label className="o-chon">
                  <input
                    type="checkbox"
                    aria-label={`Chọn hộ ${h.ma_ho}`}
                    checked={chon.has(h.id)}
                    onChange={(e) => chonHo(h.id, e.target.checked)}
                  />
                </label>
              )}
              <div className="noi-dung">
                <strong>{h.ho_ten_chu_ho}</strong>
                <span>
                  Mã {h.ma_ho} · Sổ {soSo(h.so_so)} · {apMoi(h)}
                </span>
                {h.ap_cu && <span>Ấp cũ: {nhanApCu(dmAp, h.ap_cu, h.to_cu)}</span>}
                <span>
                  {khau(h)} khẩu · {h.loai_ho}
                  {h.loai_bien_dong && ` · ${h.loai_bien_dong}`}
                </span>
                {h.dia_chi && <span>{h.dia_chi}</span>}
              </div>
              {loc.da_xoa ? (
                <button type="button" className="phu" onClick={() => void khoiPhuc(h.id)}>
                  Khôi phục
                </button>
              ) : (
                <button
                  type="button"
                  className="nut-mo"
                  aria-label={`Mở hộ ${h.ma_ho}`}
                  onClick={() => props.moForm(h.id)}
                >
                  <BieuTuong ten="tiep" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="bang-cuon" aria-busy={dangTai}>
          <table>
            <thead>
              <tr>
                <th scope="col">Chọn</th>
                <th scope="col">Số sổ</th>
                <th scope="col">Mã hộ</th>
                <th scope="col">Ấp mới · (ấp cũ, tổ)</th>
                <th scope="col">Chủ hộ</th>
                <th scope="col">Địa chỉ</th>
                <th scope="col" title="Thành viên đã nhập / số khẩu theo sổ">
                  Số khẩu
                </th>
                <th scope="col">Loại hộ</th>
                <th scope="col">Biến động</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {kq?.muc.length === 0 && (
                <tr>
                  <td colSpan={10} className="trong">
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
                      onChange={(e) => chonHo(h.id, e.target.checked)}
                    />
                  </td>
                  <td>{soSo(h.so_so)}</td>
                  <td>{h.ma_ho}</td>
                  <td>
                    {boChuAp(apMoi(h))}
                    {h.ap_cu && (
                      <>
                        <br />
                        <small>({nhanApCu(dmAp, h.ap_cu, h.to_cu)})</small>
                      </>
                    )}
                  </td>
                  <td>{h.ho_ten_chu_ho}</td>
                  <td>{h.dia_chi}</td>
                  <td>{khau(h)}</td>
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
      )}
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
      {dt && props.duocThem && !loc.da_xoa && (
        <button type="button" className="nut-noi" onClick={() => props.moForm(null)}>
          <BieuTuong ten="them-moi" />
          Thêm hộ
        </button>
      )}
    </section>
  );
}
