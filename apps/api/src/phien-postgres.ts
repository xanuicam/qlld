import type { Db } from '@qlld/db';
import type { VaiTro } from '@qlld/shared';
import { bamSha256 } from './bao-mat';
import type { BanGhiPhien, KhoPhien, ThuHoi } from './phien';

// Dấu thu hồi nằm chung bảng chống gửi trùng, dưới tên người dùng có tiền tố để không lẫn với khoá của người thật.
const TIEN_TO_THU_HOI = 'thu-hoi:';

interface Dong {
  ma_bam: string;
  nguoi_dung: string;
  vai_tro: VaiTro;
  dia_ban: string;
  csrf: string;
  het_han_ms: string | number;
}

// Kho phiên trên bảng qlld.phien (chỉ lưu băm của mã phiên).
export class KhoPhienPostgres implements KhoPhien {
  constructor(private readonly db: Db) {}

  async luu(p: BanGhiPhien) {
    await this.db.query(
      `insert into qlld.phien (ma_bam, nguoi_dung, vai_tro, dia_ban, csrf, het_han)
       values ($1,$2,$3,$4,$5, to_timestamp($6::double precision / 1000))`,
      [p.maBam, p.nguoiDung, p.vaiTro, p.diaBan, p.csrf, p.hetHan],
    );
    // Dọn phiên hết hạn thỉnh thoảng (rẻ nhờ chỉ mục het_han).
    if (Math.random() < 0.05) {
      await this.db.query(`delete from qlld.phien where het_han < now() - interval '1 day'`);
    }
  }

  async lay(maBam: string): Promise<BanGhiPhien | null> {
    const [d] = await this.db.query<Dong>(
      `select ma_bam, nguoi_dung, vai_tro, dia_ban, csrf,
              (extract(epoch from het_han) * 1000)::bigint as het_han_ms
         from qlld.phien where ma_bam = $1`,
      [maBam],
    );
    if (!d) return null;
    return {
      maBam: d.ma_bam,
      nguoiDung: d.nguoi_dung,
      vaiTro: d.vai_tro,
      diaBan: d.dia_ban,
      csrf: d.csrf,
      hetHan: Number(d.het_han_ms),
    };
  }

  async xoa(maBam: string) {
    await this.db.query(`delete from qlld.phien where ma_bam = $1`, [maBam]);
  }

  // Hai câu lệnh tự commit, KHÔNG gộp giao dịch: dấu phải thấy được trước khi xoá. Nhờ vậy phiên ghi xen giữa hoặc bị câu
  // xoá bắt được, hoặc lượt đăng nhập đó đọc thấy dấu. Đứt giữa hai câu: gửi lại cùng token vẫn xoá phiên.
  async thuHoi(t: ThuHoi) {
    const moi = await this.db.query(
      `insert into qlld.yeu_cau_da_xu_ly (khoa, nguoi_dung, phuong_thuc, duong_dan, trang_thai_http, ket_qua)
       values ($1,$2,'POST','/api/oidc/dang-xuat-kenh-sau',200, jsonb_build_object('iat', $3::double precision))
       on conflict do nothing returning khoa`,
      [await bamSha256(t.jti), TIEN_TO_THU_HOI + t.nguoiDung, t.iat],
    );
    await this.db.query(`delete from qlld.phien where nguoi_dung = $1`, [t.nguoiDung]);
    return moi.length > 0;
  }

  async daThuHoiTu(nguoiDung: string, iat: number) {
    const d = await this.db.query(
      `select 1 from qlld.yeu_cau_da_xu_ly
        where nguoi_dung = $1 and (ket_qua->>'iat')::double precision >= $2::double precision limit 1`,
      [TIEN_TO_THU_HOI + nguoiDung, iat],
    );
    return d.length > 0;
  }
}
