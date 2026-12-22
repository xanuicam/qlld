import { useCallback, useEffect, useRef, useState } from 'react';
import { DANH_MUC, LOAI_BIEN_DONG, type HanhDongPhimTat } from '@qlld/shared';
import { goiApi, goiApiCoDuPhong, LoiApi, thongBaoLoi } from '../api';
import { ghiCoXepHang, hangDoi } from '../offline/dong-bo';
import { usePhimTatFormHo } from '../phim-tat';
import { ThanhVienHo } from '../doi-tuong/ThanhVienHo';
import { useDienThoai } from '../giao-dien/che-do';
import { useBieuMauBan } from '../giao-dien/bieu-mau-ban';
import type { DongHo } from './DanhSachHo';
import type { MucDiaBan } from './loc';
import { apMoiCoThe, boChuAp, duocTamCapXa, nhomTheoXaCu, timApCu, useApCu } from './ap-cu';

interface TruongForm {
  ma_ho: string;
  dia_ban: string;
  ap_cu: string;
  to_cu: string;
  so_khau_so: string;
  so_so: string;
  loai_ho: string;
  ho_ten_chu_ho: string;
  dia_chi: string;
  loai_bien_dong: string;
}

const soHoacNull = (v: string) => (v.trim() === '' ? null : Number(v));

const NAM_HIEN_TAI = new Date().getFullYear();

const trong = (dia_ban: string): TruongForm => ({
  ma_ho: '',
  dia_ban,
  ap_cu: '',
  to_cu: '',
  so_khau_so: '',
  so_so: '',
  loai_ho: 'HK',
  ho_ten_chu_ho: '',
  dia_chi: '',
  loai_bien_dong: '',
});

export function FormHo(props: {
  id: string | null;
  diaBanGoc: string;
  duocGhi: boolean;
  duocXoa: boolean;
  quayLai: () => void;
  daTao: (id: string) => void; // hộ mới vừa có mã trên máy chủ
  moHoMoi: () => void; // F10/"Hộ mới": đường dẫn về #/ho/moi để tải lại trang không mở lại hộ cũ
}) {
  const dt = useDienThoai();
  const dmAp = useApCu();
  const [id, setId] = useState(props.id);
  const [f, setF] = useState<TruongForm>(trong(props.diaBanGoc));
  // Có chữ chưa lưu: hộp thoại bắt buộc cập nhật chờ (ADR-0010). soSua đếm lần sửa để lượt lưu xong không xoá cờ của
  // chữ gõ thêm trong lúc đang gửi.
  const [ban, setBan] = useState(false);
  const soSua = useRef(0);
  useBieuMauBan(ban);
  const daSua = () => {
    soSua.current += 1;
    setBan(true);
  };
  const [thon, setThon] = useState<MucDiaBan[]>([]);
  const [loi, setLoi] = useState('');
  const [tin, setTin] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const dangLuuRef = useRef(false); // phím tắt cần giá trị tức thời, không chờ vẽ lại
  const kyNam = useRef(NAM_HIEN_TAI);
  const suaLuc = useRef<string | undefined>(undefined);
  const [daXep, setDaXep] = useState(false);
  const opCho = useRef<string | undefined>(undefined);
  const [yeuCauThem, setYeuCauThem] = useState(0);
  const [daTai, setDaTai] = useState<string | null>(null);
  const daTaiRef = useRef<string | null>(null);

  useEffect(() => {
    // Kỳ nhập liệu cho hộ mới: kỳ đang mở gần nhất (API trả giảm dần theo năm).
    goiApiCoDuPhong<{ muc: { nam: number; trang_thai: string }[] }>('/api/ky')
      .then((r) => {
        const mo = r.muc.find((k) => k.trang_thai === 'mo');
        if (mo) kyNam.current = mo.nam;
      })
      .catch((e) => setLoi(thongBaoLoi(e)));
    goiApiCoDuPhong<{ muc: MucDiaBan[] }>('/api/dia-ban')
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
    if (!id || daTaiRef.current === id) return; // đã tải rồi thì không nạp đè nội dung đang sửa
    let boQua = false; // đã sang hộ khác hoặc tải lại: phản hồi về muộn không được đè nội dung đang gõ
    goiApi<DongHo & { ky_nam: number }>('GET', `/api/ho/${id}`)
      .then((h) => hangDoi.phuThaoTacCho(`/api/ho/${id}`, h))
      .then((h) => {
        if (boQua) return;
        kyNam.current = h.ky_nam;
        suaLuc.current = (h as { sua_luc?: string }).sua_luc;
        setF({
          ma_ho: h.ma_ho,
          dia_ban: h.dia_ban,
          ap_cu: h.ap_cu ?? '',
          to_cu: h.to_cu === null || h.to_cu === undefined ? '' : String(h.to_cu),
          so_khau_so:
            h.so_khau_so === null || h.so_khau_so === undefined ? '' : String(h.so_khau_so),
          so_so: h.so_so === null ? '' : String(h.so_so),
          loai_ho: h.loai_ho,
          ho_ten_chu_ho: h.ho_ten_chu_ho,
          dia_chi: h.dia_chi,
          loai_bien_dong: h.loai_bien_dong ?? '',
        });
        daTaiRef.current = id;
        setBan(false);
        setDaTai(id);
      })
      .catch((e) => {
        if (!boQua) setLoi(thongBaoLoi(e));
      });
    return () => {
      boQua = true;
    };
  }, [id]);

  // Sửa nội dung sau khi đã xếp hàng đợi: lần lưu sau thay thế thao tác đang chờ.
  const dat = (k: keyof TruongForm) => (e: { target: { value: string } }) => {
    setF((c) => ({ ...c, [k]: e.target.value }));
    daSua();
    setDaXep(false);
    setTin(''); // "Đã lưu." không còn đúng khi đang sửa tiếp
  };

  const luu = useCallback(async () => {
    if (dangLuuRef.current) return;
    dangLuuRef.current = true;
    setLoi('');
    setTin('');
    setDangLuu(true);
    const soSuaLucGui = soSua.current;
    try {
      const chung = {
        ma_ho: f.ma_ho.trim(),
        so_so: soHoacNull(f.so_so),
        ap_cu: f.ap_cu || null,
        to_cu: soHoacNull(f.to_cu),
        so_khau_so: soHoacNull(f.so_khau_so),
        loai_ho: f.loai_ho,
        ho_ten_chu_ho: f.ho_ten_chu_ho.trim(),
        loai_bien_dong: f.loai_bien_dong || null,
      };
      const kq = await ghiCoXepHang(
        id
          ? {
              method: 'PUT',
              url: `/api/ho/${id}`,
              body: chung,
              coSo: suaLuc.current,
              nhan: `Sửa hộ ${chung.ma_ho}`,
            }
          : {
              method: 'POST',
              url: '/api/ho',
              body: { ...chung, dia_ban: f.dia_ban, ky_nam: kyNam.current },
              nhan: `Thêm hộ ${chung.ma_ho}`,
              thayThe: opCho.current,
            },
      );
      opCho.current = kq.opId;
      setTin(''); // bỏ dòng "Đang lưu" của phím tắt
      if (kq.trangThai === 'da_xep') {
        setDaXep(true);
        if (soSua.current === soSuaLucGui) setBan(false);
        setTin(`Chưa gửi được: đã lưu tạm trên máy, sẽ tự đồng bộ.`);
        return;
      }
      if (kq.trangThai === 'xung_dot') {
        setLoi(
          'Bản ghi đã được người khác sửa trước. Xem mục "Xung đột" ở đầu trang để chọn giữ bản máy chủ hoặc ghi đè.',
        );
        return;
      }
      if (kq.trangThai === 'can_dang_nhap') {
        setLoi('Phiên đăng nhập đã hết, vui lòng đăng nhập lại; thay đổi vẫn được giữ trên máy.');
        return;
      }
      if (kq.trangThai === 'loi') {
        const ma = (kq.phanHoi?.json as { loi?: string } | undefined)?.loi ?? 'loi_khong_ro';
        throw new LoiApi(kq.phanHoi?.status ?? 400, ma);
      }
      const ph = kq.phanHoi?.json as
        { id?: string; sua_luc?: string; dia_chi?: string; ho_ten_chu_ho?: string } | undefined;
      // Máy chủ chuẩn hoá địa chỉ, họ tên: hiện đúng bản đã lưu (họ tên chỉ thay khi chưa gõ thêm trong lúc gửi).
      if (ph?.dia_chi !== undefined || ph?.ho_ten_chu_ho !== undefined) {
        setF((cu) => ({
          ...cu,
          dia_chi: ph.dia_chi ?? cu.dia_chi,
          ho_ten_chu_ho:
            ph.ho_ten_chu_ho !== undefined && cu.ho_ten_chu_ho.trim() === chung.ho_ten_chu_ho
              ? ph.ho_ten_chu_ho
              : cu.ho_ten_chu_ho,
        }));
      }
      if (ph?.id && !id) {
        setId(ph.id);
        props.daTao(ph.id);
      }
      if (ph?.sua_luc) suaLuc.current = ph.sua_luc;
      setDaXep(false);
      if (soSua.current === soSuaLucGui) setBan(false);
      setTin('Đã lưu.');
    } catch (e) {
      setLoi(thongBaoLoi(e));
    } finally {
      dangLuuRef.current = false;
      setDangLuu(false);
    }
  }, [f, id, props]);

  const xuLyPhim = useCallback(
    (h: HanhDongPhimTat) => {
      if (h === 'quay_lai') props.quayLai();
      else if (!props.duocGhi)
        return; // phím tắt cũng không được xếp hàng thao tác mà máy chủ sẽ từ chối
      else if (dangLuuRef.current)
        setTin('Đang lưu, vui lòng chờ…'); // đổi hộ lúc này thì kết quả lưu gán nhầm vào hộ mới
      else if (h === 'luu') void luu();
      else if (h === 'them_ho_moi') {
        if (id) props.moHoMoi();
        setId(null);
        daTaiRef.current = null;
        setYeuCauThem(0);
        opCho.current = undefined; // hộ khác, không thay thao tác của hộ trước
        setDaXep(false);
        setF(trong(f.dia_ban));
        setBan(false);
        setTin('');
        setLoi('');
      } else if (id) setYeuCauThem((n) => n + 1);
      else
        setTin(
          daXep
            ? 'Hộ đang chờ đồng bộ; có mạng trở lại mới thêm được thành viên.'
            : 'Hãy lưu hộ trước rồi mới thêm thành viên.',
        );
    },
    [props, luu, f.dia_ban, id, daXep],
  );
  usePhimTatFormHo(xuLyPhim);

  // Ấp mới chọn được: theo ấp cũ (và bảng tổ nếu có); hộ ấp cũ bị tách được tạm ở cấp xã khi người dùng có quyền cấp xã.
  const toSo = soHoacNull(f.to_cu);
  const coThe = f.ap_cu ? apMoiCoThe(dmAp, f.ap_cu, toSo) : null;
  const xaCuaAp = coThe?.[0]?.replace(/\/[^/]+$/, '') ?? '';
  const choTamXa =
    !!f.ap_cu &&
    duocTamCapXa(dmAp, f.ap_cu, toSo) &&
    (props.diaBanGoc === xaCuaAp || xaCuaAp.startsWith(props.diaBanGoc + '/'));
  const luaChonAp = coThe ? thon.filter((d) => coThe.includes(d.duong_dan)) : thon;
  const apCuChon = timApCu(dmAp, f.ap_cu);
  const datApCu = (ma: string, to: string) => {
    const ds = ma ? apMoiCoThe(dmAp, ma, soHoacNull(to)) : null;
    setF((c) => {
      // Hộ đã có: không đổi ấp mới ở đây (dùng thao tác chuyển hộ).
      // Địa chỉ dựng lại khi lưu: bỏ bản cũ để ô xem trước không hiện địa chỉ đã sai.
      if (id || !ds || ds.includes(c.dia_ban)) return { ...c, ap_cu: ma, to_cu: to, dia_chi: '' };
      const dau = thon.find((d) => ds.includes(d.duong_dan))?.duong_dan;
      return { ...c, ap_cu: ma, to_cu: to, dia_ban: dau ?? c.dia_ban, dia_chi: '' };
    });
    daSua();
    setDaXep(false);
    setTin('');
  };

  const thongBao = (
    <>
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
    </>
  );

  return (
    <section aria-labelledby="tieu-de-form">
      <h2 id="tieu-de-form">
        {!props.duocGhi ? 'Xem hộ gia đình' : id ? 'Sửa hộ gia đình' : 'Thêm hộ gia đình'}
      </h2>
      <form
        className="form-ho"
        onSubmit={(e) => {
          e.preventDefault();
          if (props.duocGhi) void luu();
        }}
      >
        <fieldset className="khong-khung" disabled={!props.duocGhi}>
          <label>
            Ấp cũ (trước 01/7/2025)
            <select value={f.ap_cu} onChange={(e) => datApCu(e.target.value, f.to_cu)}>
              <option value="">Không có (hộ lập sau sáp nhập)</option>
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
          <label>
            Tổ (cũ)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              value={f.to_cu}
              placeholder="Để trống nếu chưa biết"
              onChange={(e) => datApCu(f.ap_cu, e.target.value)}
              disabled={!f.ap_cu}
            />
          </label>
          <label>
            Ấp mới (hiện nay)
            <select value={f.dia_ban} onChange={dat('dia_ban')} disabled={!!id} required>
              {choTamXa && <option value={xaCuaAp}>Chưa xác định (tạm ở cấp xã)</option>}
              {(id ? thon : luaChonAp).map((d) => (
                <option key={d.duong_dan} value={d.duong_dan}>
                  {d.ten}
                </option>
              ))}
              {id && !thon.some((d) => d.duong_dan === f.dia_ban) && (
                <option value={f.dia_ban}>Chưa xác định (tạm ở cấp xã)</option>
              )}
            </select>
          </label>
          {apCuChon && (
            <p className="goi-y rong">
              {apCuChon.ten} (xã {apCuChon.xa_cu} cũ)
              {apCuChon.ghi_chu ? `: ${apCuChon.ghi_chu}.` : '.'}
              {!id && luaChonAp.length === 0 && !choTamXa
                ? ' Ấp cũ này không thuộc ấp bạn được giao.'
                : ''}
            </p>
          )}
          <label>
            Mã hộ
            <input value={f.ma_ho} onChange={dat('ma_ho')} maxLength={30} required />
          </label>
          <label>
            Số khẩu theo sổ
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={f.so_khau_so}
              onChange={dat('so_khau_so')}
              placeholder="Không bắt buộc"
            />
          </label>
          <label>
            Số sổ
            <select value={f.so_so} onChange={dat('so_so')}>
              <option value="">Chưa có</option>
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
            <input
              value={f.ho_ten_chu_ho}
              onChange={dat('ho_ten_chu_ho')}
              maxLength={120}
              required
            />
          </label>
          {/* Máy chủ tự dựng "Tổ, ấp, xã, tỉnh" từ tổ cũ, ấp cũ, địa bàn (Phase 12): không nhập tay. */}
          <div className="rong o-chi-xem">
            <span>Địa chỉ thường trú</span>
            <output>{f.dia_chi || 'Tự điền theo tổ, ấp khi lưu'}</output>
          </div>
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
        </fieldset>

        {!(dt && props.duocGhi) && thongBao}

        {dt ? (
          // Điện thoại: Quay lại ở thanh trên/nút của máy; Thêm thành viên ở danh sách bên dưới.
          props.duocGhi && (
            <div className="thanh-luu rong">
              {/* Trong thanh dính đáy: đặt ngoài thì thanh che mất, người dùng không thấy kết quả lưu. */}
              {thongBao}
              <button type="button" className="phu" onClick={() => xuLyPhim('them_ho_moi')}>
                Hộ mới
              </button>
              <button type="submit" disabled={dangLuu || daXep}>
                {dangLuu ? 'Đang lưu…' : 'Lưu hộ'}
              </button>
            </div>
          )
        ) : (
          <div className="thanh-tac-vu rong">
            <button type="button" onClick={props.quayLai}>
              Quay lại (F7)
            </button>
            {props.duocGhi && (
              <>
                <button type="submit" disabled={dangLuu || daXep}>
                  Lưu (F8)
                </button>
                <button type="button" onClick={() => xuLyPhim('them_thanh_vien')}>
                  Thêm thành viên (F9)
                </button>
                <button type="button" onClick={() => xuLyPhim('them_ho_moi')}>
                  Thêm hộ mới (F10)
                </button>
              </>
            )}
          </div>
        )}
      </form>
      {id && daTai === id && (
        <ThanhVienHo
          key={id}
          hoId={id}
          kyNam={kyNam.current}
          yeuCauThem={yeuCauThem}
          duocGhi={props.duocGhi}
          duocXoa={props.duocXoa}
        />
      )}
    </section>
  );
}
