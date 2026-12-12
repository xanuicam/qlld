import type { Db } from '@qlld/db';
import type { VaiTro } from '@qlld/shared';
import type { BanGhiPhien, KhoPhien } from './phien';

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
}
