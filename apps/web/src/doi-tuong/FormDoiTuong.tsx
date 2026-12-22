import { useRef, useState, type FormEvent } from 'react';
import {
  DANH_MUC,
  kiemTraLoi,
  MA_NHOM_NGHE,
  TEN_LUAT,
  type LoaiDanhMuc,
  type TrangThaiLd,
} from '@qlld/shared';
import { LoiApi, thongBaoLoi } from '../api';
import { ghiCoXepHang } from '../offline/dong-bo';
import { useBieuMauBan } from '../giao-dien/bieu-mau-ban';
import {
  doiTuongTrong,
  hopLeDeGui,
  sangMayChu,
  tuMayChu,
  type DoiTuongDoc,
  type TruongDoiTuong,
} from './form-doi-tuong';

const TEN_TRANG_THAI: Record<TrangThaiLd, string> = {
  co_viec_lam: 'Có việc làm',
  that_nghiep: 'Thất nghiệp',
  khong_hdkt: 'Không hoạt động kinh tế',
};

function ChonDanhMuc(props: {
  nhan: string;
  loai: LoaiDanhMuc;
  giaTri: string;
  doi: (v: string) => void;
}) {
  return (
    <label>
      {props.nhan}
      <select value={props.giaTri} onChange={(e) => props.doi(e.target.value)}>
        <option value="">Chưa nhập</option>
        {DANH_MUC[props.loai].map((m) => (
          <option key={m.ma} value={m.ma}>
            {m.ten}
          </option>
        ))}
      </select>
    </label>
  );
}

// Thêm (dong = null) hoặc sửa một thành viên của hộ đã có trên máy chủ.
export function FormDoiTuong(props: {
  hoId: string;
  dong: DoiTuongDoc | null;
  xong: (tin: string) => void;
  huy: () => void;
}) {
  const [f, setF] = useState<TruongDoiTuong>(() =>
    props.dong ? tuMayChu(props.dong) : doiTuongTrong(),
  );
  const [loi, setLoi] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const opCho = useRef<string | undefined>(undefined);
  // Có chữ chưa lưu: hộp thoại bắt buộc cập nhật chờ (ADR-0010). Lưu xong biểu mẫu đóng nên cờ tự bỏ.
  const [ban, setBan] = useState(false);
  useBieuMauBan(ban);
  const dat = <K extends keyof TruongDoiTuong>(k: K, v: TruongDoiTuong[K]) => {
    setF((c) => ({ ...c, [k]: v }));
    setBan(true);
  };
  const canhBao = kiemTraLoi(sangMayChu(f));

  async function luu(e: FormEvent) {
    e.preventDefault();
    if (!hopLeDeGui(f)) {
      setLoi('Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.');
      return;
    }
    setLoi('');
    setDangLuu(true);
    try {
      const body = sangMayChu(f);
      const kq = await ghiCoXepHang(
        props.dong
          ? {
              method: 'PUT',
              url: `/api/doi-tuong/${props.dong.id}`,
              body,
              coSo: props.dong.sua_luc,
              nhan: `Sửa thành viên ${body.ho_ten}`,
            }
          : {
              method: 'POST',
              url: '/api/doi-tuong',
              body: { ...body, ho_id: props.hoId },
              nhan: `Thêm thành viên ${body.ho_ten}`,
              thayThe: opCho.current,
            },
      );
      opCho.current = kq.opId;
      if (kq.trangThai === 'da_ghi') props.xong(`Đã lưu thành viên ${body.ho_ten}.`);
      else if (kq.trangThai === 'da_xep')
        props.xong(`Chưa gửi được: thành viên ${body.ho_ten} đã lưu tạm, sẽ tự đồng bộ.`);
      else if (kq.trangThai === 'xung_dot')
        props.xong('Thành viên này đã được người khác sửa trước. Xem mục "Xung đột" ở đầu trang.');
      else if (kq.trangThai === 'can_dang_nhap')
        setLoi('Phiên đăng nhập đã hết, vui lòng đăng nhập lại; thay đổi vẫn được giữ trên máy.');
      else {
        const ma = (kq.phanHoi?.json as { loi?: string } | undefined)?.loi ?? 'loi_khong_ro';
        throw new LoiApi(kq.phanHoi?.status ?? 400, ma);
      }
    } catch (err) {
      setLoi(thongBaoLoi(err));
    } finally {
      setDangLuu(false);
    }
  }

  return (
    <form className="form-ho" aria-label="Thông tin thành viên" onSubmit={(e) => void luu(e)}>
      <h3 className="rong">{props.dong ? 'Sửa thành viên' : 'Thêm thành viên'}</h3>
      <label className="rong">
        Họ và tên
        <input
          value={f.ho_ten}
          maxLength={120}
          required
          autoFocus
          onChange={(e) => dat('ho_ten', e.target.value)}
        />
      </label>
      <label>
        Giới tính
        <select value={f.gioi_tinh} onChange={(e) => dat('gioi_tinh', e.target.value)}>
          <option value="">Chưa nhập</option>
          <option value="nam">Nam</option>
          <option value="nu">Nữ</option>
        </select>
      </label>
      <label>
        Ngày sinh
        <input
          type="date"
          min="1900-01-01"
          max={new Date().toLocaleDateString('en-CA')}
          value={f.ngay_sinh}
          onChange={(e) => dat('ngay_sinh', e.target.value)}
        />
      </label>
      <ChonDanhMuc
        nhan="Trình độ học vấn"
        loai="hoc_van"
        giaTri={f.hoc_van}
        doi={(v) => dat('hoc_van', v)}
      />
      <ChonDanhMuc
        nhan="Chuyên môn kỹ thuật"
        loai="cmkt"
        giaTri={f.cmkt}
        doi={(v) => dat('cmkt', v)}
      />
      <label>
        Trạng thái lao động
        <select
          value={f.trang_thai}
          onChange={(e) => dat('trang_thai', e.target.value as TrangThaiLd | '')}
        >
          <option value="">Chưa nhập</option>
          {Object.entries(TEN_TRANG_THAI).map(([ma, ten]) => (
            <option key={ma} value={ma}>
              {ten}
            </option>
          ))}
        </select>
      </label>
      {f.trang_thai === 'co_viec_lam' && (
        <>
          <ChonDanhMuc nhan="Ngành" loai="nganh" giaTri={f.nganh} doi={(v) => dat('nganh', v)} />
          <label>
            Nhóm công việc
            <select value={f.nhom_nghe} onChange={(e) => dat('nhom_nghe', e.target.value)}>
              <option value="">Chưa nhập</option>
              {MA_NHOM_NGHE.map((m) => (
                <option key={m} value={m}>
                  Mã {m}
                </option>
              ))}
            </select>
          </label>
          <label className="hop-kiem">
            <input
              type="checkbox"
              checked={f.lam_viec_nuoc_ngoai}
              onChange={(e) => dat('lam_viec_nuoc_ngoai', e.target.checked)}
            />
            Làm việc ở nước ngoài
          </label>
          {f.lam_viec_nuoc_ngoai && (
            <label>
              Nước làm việc
              <input
                value={f.nuoc_lam_viec}
                maxLength={80}
                onChange={(e) => dat('nuoc_lam_viec', e.target.value)}
              />
            </label>
          )}
        </>
      )}
      {f.trang_thai === 'that_nghiep' && (
        <ChonDanhMuc
          nhan="Loại thất nghiệp"
          loai="loai_that_nghiep"
          giaTri={f.loai_that_nghiep}
          doi={(v) => dat('loai_that_nghiep', v)}
        />
      )}
      {f.trang_thai === 'khong_hdkt' && (
        <ChonDanhMuc
          nhan="Lý do không hoạt động kinh tế"
          loai="ly_do_khong_hdkt"
          giaTri={f.ly_do_khong_hdkt}
          doi={(v) => dat('ly_do_khong_hdkt', v)}
        />
      )}
      {f.ho_ten.trim() !== '' && canhBao.length > 0 && (
        <p className="goi-y rong">
          Vẫn lưu được, nhưng sẽ bị báo ở mục Kiểm tra dữ liệu lỗi:{' '}
          {canhBao.map((l) => TEN_LUAT[l]).join('; ')}.
        </p>
      )}
      <div className="thanh-tac-vu thanh-luu rong">
        {loi && (
          <p role="alert" className="loi">
            {loi}
          </p>
        )}
        <button type="submit" disabled={dangLuu}>
          Lưu thành viên
        </button>
        <button type="button" className="phu" onClick={props.huy}>
          Đóng
        </button>
      </div>
    </form>
  );
}
