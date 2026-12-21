import { beforeAll, describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { crc32 as zlibCrc32 } from 'node:zlib';
import type { Db } from '@qlld/db';
import { dungMoiTruong, hoMau, type Tieude } from './thu-nghiem';
import { crc32, taoXlsx, tenCot, thoatXml } from './xlsx';

let db: Db;
let goi: Awaited<ReturnType<typeof dungMoiTruong>>['goi'];
let hQL: Tieude, hNhap: Tieude, hKhac: Tieude, hXem: Tieude;

const json = async <T>(r: Response) => (await r.json()) as T;

async function themHo(h: Tieude, ma: string, thon: string) {
  return (
    await json<{ id: string }>(await goi(h, 'POST', '/api/ho', hoMau({ ma_ho: ma, dia_ban: thon })))
  ).id;
}

type TV = {
  ten: string;
  gt: 'nam' | 'nu' | null;
  ns: string | null;
  vl?: boolean;
  tn?: boolean;
  kh?: boolean;
  nganh?: string;
  cmkt?: string;
  nn?: boolean;
};
async function themTv(hoId: string, v: TV) {
  await db.query(
    `insert into qlld.doi_tuong(ho_id,ho_ten,gioi_tinh,ngay_sinh,co_viec_lam,that_nghiep,khong_hdkt,nganh,cmkt,lam_viec_nuoc_ngoai,nuoc_lam_viec)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      hoId,
      v.ten,
      v.gt,
      v.ns,
      !!v.vl,
      !!v.tn,
      !!v.kh,
      v.nganh ?? null,
      v.cmkt ?? null,
      !!v.nn,
      v.nn ? 'Nhật Bản' : null,
    ],
  );
}

beforeAll(async () => {
  const mt = await dungMoiTruong();
  db = mt.db;
  goi = mt.goi;
  hQL = await mt.dangNhapGia({ id: 'ql', vaiTro: 'quan_ly', diaBan: 'AG/NC' });
  hNhap = await mt.dangNhapGia({ id: 'nhap', vaiTro: 'nhap', diaBan: 'AG/NC/T1' });
  hXem = await mt.dangNhapGia({ id: 'xem', vaiTro: 'xem', diaBan: 'AG/NC' });
  hKhac = await mt.dangNhapGia({ id: 'khac', vaiTro: 'quan_ly', diaBan: 'AG/KH' });
  const a = await themHo(hQL, 'A1', 'AG/NC/T1');
  await themTv(a, {
    ten: 'Nguyễn Văn Một',
    gt: 'nam',
    ns: '1990-05-10',
    vl: true,
    nganh: 'NN',
    cmkt: '5101',
  });
  await themTv(a, {
    ten: 'Trần Thị Hai',
    gt: 'nu',
    ns: '1992-03-03',
    vl: true,
    nganh: 'CNXD',
    cmkt: '5110',
  });
  await themTv(a, { ten: 'Lê Thị Ba', gt: 'nu', ns: '1969-12-31', kh: true });
  await themTv(a, { ten: 'Phạm Bốn', gt: 'nam', ns: '2015-01-01', kh: true });
  await themTv(a, { ten: 'Võ Năm', gt: 'nam', ns: '1995-01-01', tn: true });
  await themTv(a, {
    ten: '=CMD|calc!A1',
    gt: 'nu',
    ns: '1990-01-01',
    vl: true,
    nganh: 'TMDV',
    cmkt: '5107',
    nn: true,
  });
  const b = await themHo(hQL, 'B1', 'AG/NC/T2');
  await themTv(b, {
    ten: 'Đinh Sáu',
    gt: 'nam',
    ns: '1985-06-06',
    vl: true,
    nganh: 'NN',
    cmkt: '5104',
  });
  const k = await themHo(hKhac, 'K1', 'AG/KH/T1');
  await themTv(k, { ten: 'Người xã khác', gt: 'nam', ns: '1980-01-01', vl: true, nganh: 'NN' });
});

describe('biểu tổng hợp', () => {
  it('đếm đúng theo thôn, độ tuổi lao động theo năm kỳ, tổng cộng; không lẫn xã khác', async () => {
    const r = await json<{ muc: Record<string, number | string>[]; tong: Record<string, number> }>(
      await goi(hQL, 'GET', '/api/bao-cao/tong-hop'),
    );
    expect(r.muc.map((m) => m['dia_ban'])).toEqual(['AG/NC/T1', 'AG/NC/T2']);
    // Báo cáo hiện tên ấp, không hiện đường dẫn thô (lộ tên tỉnh).
    expect(r.muc.map((m) => m['ten_dia_ban'])).toEqual(['Thôn 1', 'Thôn 2']);
    const t1 = r.muc[0]!;
    expect(t1).toMatchObject({
      so_ho: 1,
      so_nguoi: 6,
      nam: 3,
      nu: 3,
      trong_tuoi_ld: 4,
      co_viec_lam: 3,
      that_nghiep: 1,
      khong_hdkt: 2,
      nn: 1,
      cnxd: 1,
      tmdv: 1,
      nuoc_ngoai: 1,
      co_viec_lam_qua_dao_tao: 2,
    });
    expect(r.tong).toMatchObject({ so_ho: 2, so_nguoi: 7, co_viec_lam: 4 });
  });

  it('người ngoài địa bàn không thấy; vai trò xem đọc được JSON nhưng không xuất Excel', async () => {
    expect((await goi(hKhac, 'GET', '/api/bao-cao/tong-hop?dia_ban=AG/NC')).status).toBe(403);
    expect((await goi(hXem, 'GET', '/api/bao-cao/tong-hop')).status).toBe(200);
    expect((await goi(hXem, 'GET', '/api/bao-cao/tong-hop?dinh_dang=xlsx')).status).toBe(403);
    expect((await goi(hQL, 'GET', '/api/bao-cao/tong-hop?ky_nam=2024')).status).toBe(404);
  });
});

describe('danh sách theo trạng thái', () => {
  it('lọc đúng từng loại và phân trang', async () => {
    const dem = async (loai: string) =>
      (await json<{ tong: number }>(await goi(hQL, 'GET', `/api/bao-cao/danh-sach?loai=${loai}`)))
        .tong;
    expect(await dem('co_viec_lam')).toBe(4);
    expect(await dem('that_nghiep')).toBe(1);
    expect(await dem('khong_hdkt')).toBe(2);
    expect(await dem('nuoc_ngoai')).toBe(1);
    expect((await goi(hQL, 'GET', '/api/bao-cao/danh-sach?loai=khac')).status).toBe(400);
    const t = await json<{ muc: unknown[] }>(
      await goi(hQL, 'GET', '/api/bao-cao/danh-sach?loai=co_viec_lam&kich_thuoc=1&trang=2'),
    );
    expect(t.muc.length).toBe(1);
  });
  it('vai trò nhập chỉ thấy phạm vi của mình', async () => {
    const r = await json<{ tong: number }>(
      await goi(hNhap, 'GET', '/api/bao-cao/danh-sach?loai=co_viec_lam'),
    );
    expect(r.tong).toBe(3);
  });
});

describe('xuất Excel', () => {
  it('trả tệp xlsx hợp lệ, có tiêu đề + dữ liệu, ô bắt đầu "=" vẫn là chuỗi, ghi nhật ký', async () => {
    const res = await goi(hQL, 'GET', '/api/bao-cao/danh-sach?loai=nuoc_ngoai&dinh_dang=xlsx');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('spreadsheetml.sheet');
    expect(res.headers.get('content-disposition')).toContain('.xlsx');
    expect(res.headers.get('cache-control')).toBe('no-store');
    const tep = unzipSync(new Uint8Array(await res.arrayBuffer()));
    expect(Object.keys(tep)).toEqual(
      expect.arrayContaining([
        '[Content_Types].xml',
        'xl/workbook.xml',
        'xl/worksheets/sheet1.xml',
        'xl/styles.xml',
      ]),
    );
    const sheet = strFromU8(tep['xl/worksheets/sheet1.xml']!);
    expect(sheet).toContain('Danh sách lao động làm việc ở nước ngoài');
    expect(sheet).toContain('=CMD|calc!A1');
    expect(sheet).toContain('t="inlineStr"');
    expect(sheet).not.toContain('<f>');
    const nk = await db.query<{ hanh_dong: string; nguoi_dung: string }>(
      "select hanh_dong, nguoi_dung from qlld.nhat_ky where bang='bao_cao'",
    );
    expect(nk).toEqual([{ hanh_dong: 'xuat_xlsx', nguoi_dung: 'ql' }]);
  });
  it('vai trò nhập không xuất được', async () => {
    expect(
      (await goi(hNhap, 'GET', '/api/bao-cao/danh-sach?loai=co_viec_lam&dinh_dang=xlsx')).status,
    ).toBe(403);
  });
  it('biểu tổng hợp xlsx có dòng tổng cộng', async () => {
    const res = await goi(hQL, 'GET', '/api/bao-cao/tong-hop?dinh_dang=xlsx');
    const tep = unzipSync(new Uint8Array(await res.arrayBuffer()));
    expect(strFromU8(tep['xl/worksheets/sheet1.xml']!)).toContain('Tổng cộng');
  });
});

describe('biểu tuỳ biến', () => {
  it('nhóm theo chiều hợp lệ, cộng khớp tổng', async () => {
    const r = await json<{ cot: string[]; hang: (string | number)[][] }>(
      await goi(hQL, 'POST', '/api/bao-cao/tuy-bien', { nhom_theo: ['gioi_tinh', 'trang_thai'] }),
    );
    expect(r.cot).toEqual(['Giới tính', 'Trạng thái', 'Số người', 'Số hộ']);
    expect(r.hang.reduce((n, h) => n + Number(h[2]), 0)).toBe(7);
    const nuCoViec = r.hang.find((h) => h[0] === 'nu' && h[1] === 'có việc làm');
    expect(nuCoViec?.[2]).toBe(2);
  });
  it('nhóm theo địa bàn: hiện tên ấp, không hiện đường dẫn', async () => {
    const r = await json<{ hang: (string | number)[][] }>(
      await goi(hQL, 'POST', '/api/bao-cao/tuy-bien', { nhom_theo: ['dia_ban'] }),
    );
    expect(r.hang.map((h) => h[0])).toEqual(['Thôn 1', 'Thôn 2']);
  });
  it('nhóm tuổi phân đúng', async () => {
    const r = await json<{ hang: (string | number)[][] }>(
      await goi(hQL, 'POST', '/api/bao-cao/tuy-bien', { nhom_theo: ['nhom_tuoi'] }),
    );
    const m = Object.fromEntries(r.hang.map((h) => [h[0], h[1]]));
    expect(m['dưới 15']).toBe(1); // 2015
    expect(m['từ 55']).toBe(1); // 1969-12-31 (56 tuổi)
  });
  it('chặn chiều lạ và chuỗi SQL chèn vào', async () => {
    for (const x of ['d.ho_ten; drop table qlld.ho', 'toString', '1=1', '']) {
      expect((await goi(hQL, 'POST', '/api/bao-cao/tuy-bien', { nhom_theo: [x] })).status).toBe(
        400,
      );
    }
    expect((await goi(hQL, 'POST', '/api/bao-cao/tuy-bien', { nhom_theo: [] })).status).toBe(400);
    const con = await db.query<{ n: number }>('select count(*)::int as n from qlld.ho');
    expect(con[0]?.n).toBe(3);
  });
});

describe('chỉ tiêu NTM, biến động, sổ thôn', () => {
  it('tính tỷ lệ từ dữ liệu, không bịa ngưỡng', async () => {
    const r = await json<Record<string, unknown>>(
      await goi(hQL, 'GET', '/api/bao-cao/chi-tieu-ntm'),
    );
    expect(r['trong_tuoi_lao_dong']).toBe(5);
    expect(r['ty_le_lao_dong_co_viec_lam']).toBe(80); // 4/5
    expect(r['ty_le_co_viec_lam_qua_dao_tao']).toBe(75); // 3/4
    expect(String(r['ghi_chu'])).toContain('chưa được cấu hình');
  });
  it('tổng hợp biến động từ nhật ký trong phạm vi và vai trò đúng', async () => {
    const r = await json<{ muc: { bang: string; hanh_dong: string; so_luong: number }[] }>(
      await goi(hQL, 'GET', '/api/bao-cao/bien-dong'),
    );
    const them = r.muc.find((m) => m.bang === 'ho' && m.hanh_dong === 'them');
    expect(them?.so_luong).toBe(2); // KHÔNG tính hộ xã khác
    expect((await goi(hXem, 'GET', '/api/bao-cao/bien-dong')).status).toBe(403);
    expect(
      (await goi(hQL, 'GET', '/api/bao-cao/bien-dong?tu=2026-12-31&den=2026-01-01')).status,
    ).toBe(400);
    expect((await goi(hQL, 'GET', '/api/bao-cao/bien-dong?tu=abc')).status).toBe(400);
    expect((await goi(hQL, 'GET', '/api/bao-cao/bien-dong?tu=2026-02-31')).status).toBe(400);
  });
  it('sổ thôn: chỉ cấp thôn, đủ hộ + thành viên, xuất xlsx', async () => {
    const r = await json<{ hang: unknown[][] }>(
      await goi(hQL, 'GET', '/api/bao-cao/so-thon?dia_ban=AG/NC/T1'),
    );
    expect(r.hang.length).toBe(6);
    const nk = await db.query<{ n: number }>(
      "select count(*)::int as n from qlld.nhat_ky where hanh_dong = 'xem_so_thon' and dia_ban = 'AG/NC/T1'",
    );
    expect(nk[0]?.n).toBe(1);
    expect((await goi(hQL, 'GET', '/api/bao-cao/so-thon?dia_ban=AG/NC')).status).toBe(400);
    expect(
      (await goi(hQL, 'GET', '/api/bao-cao/so-thon?dia_ban=AG/NC/T1&dinh_dang=xlsx')).status,
    ).toBe(200);
    expect((await goi(hNhap, 'GET', '/api/bao-cao/so-thon?dia_ban=AG/NC/T2')).status).toBe(403);
  });
});

describe('tổng hợp hộ theo ấp cũ, tổ (ADR-0008)', () => {
  it('đếm hộ, cộng số khẩu theo sổ; tổng khớp số hộ trong phạm vi; xuất xlsx', async () => {
    const r = await json<{ muc: { ap_cu: string; so_ho: number }[]; tong: { so_ho: number } }>(
      await goi(hQL, 'GET', '/api/bao-cao/ho-theo-ap-cu'),
    );
    const dem = await db.query<{ n: number }>(
      `select count(*)::int as n from qlld.ho where da_xoa_luc is null and ky_nam = 2026
         and (dia_ban = 'AG/NC' or dia_ban like 'AG/NC/%')`,
    );
    expect(r.tong.so_ho).toBe(dem[0]?.n);
    expect(r.muc.every((m) => m.ap_cu === 'Hộ lập sau sáp nhập')).toBe(true);
    expect((await goi(hQL, 'GET', '/api/bao-cao/ho-theo-ap-cu?dinh_dang=xlsx')).status).toBe(200);
  });
});

describe('xlsx: tiện ích', () => {
  it('thoát XML, bỏ ký tự điều khiển, tên cột Excel', () => {
    expect(thoatXml('a<b>&"c\'')).toBe('a&lt;b&gt;&amp;&quot;c&apos;');
    expect(thoatXml('x\u0000y\u0007z')).toBe('xyz');
    expect([0, 25, 26, 27, 701, 702].map(tenCot)).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
  });
  it('tên sheet không hợp lệ được làm sạch; không dữ liệu vẫn tạo tệp hợp lệ', async () => {
    const tep = unzipSync(await taoXlsx([{ ten: 'a/b:c*?[x]', cot: ['C'], hang: [] }]));
    expect(strFromU8(tep['xl/workbook.xml']!)).toContain('name="a b c   x"');
    expect(Object.keys(unzipSync(await taoXlsx([]))).length).toBeGreaterThan(3);
  });
  it('CRC-32 khớp zlib; ZIP nhiều lô dòng có CRC, kích thước đúng và thứ tự dòng giữ nguyên', async () => {
    const mau = new TextEncoder().encode('Nguyễn Văn An - ấp An Hòa');
    expect(crc32(mau)).toBe(zlibCrc32(mau));
    expect(crc32(mau.subarray(9), crc32(mau.subarray(0, 9)))).toBe(zlibCrc32(mau));
    const hang = Array.from({ length: 2501 }, (_, i) => [i, ` có cách ${i}`, i % 2 === 0, null]);
    const zip = await taoXlsx([{ ten: 'Lớn', tieuDe: 'Tiêu đề', cot: ['A', 'B', 'C', 'D'], hang }]);
    const tep = unzipSync(zip);
    // Đối chiếu CRC + kích thước gốc ghi trong thư mục trung tâm với nội dung giải nén (fflate không tự kiểm CRC).
    const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const cuoi = zip.byteLength - 22;
    expect(v.getUint32(cuoi, true)).toBe(0x06054b50);
    let o = v.getUint32(cuoi + 16, true);
    for (let i = 0; i < v.getUint16(cuoi + 10, true); i++) {
      expect(v.getUint32(o, true)).toBe(0x02014b50);
      const ten = strFromU8(zip.subarray(o + 46, o + 46 + v.getUint16(o + 28, true)));
      expect(v.getUint32(o + 16, true)).toBe(zlibCrc32(tep[ten]!));
      expect(v.getUint32(o + 24, true)).toBe(tep[ten]!.length);
      o += 46 + v.getUint16(o + 28, true);
    }
    const sheet = strFromU8(tep['xl/worksheets/sheet1.xml']!);
    expect(sheet.match(/<row /g)).toHaveLength(2503);
    expect(sheet).toContain('<row r="2504"><c s="2"><v>2500</v></c>');
    expect(sheet).toContain('<t xml:space="preserve"> có cách 1000</t>');
    expect(sheet.indexOf('>999<')).toBeLessThan(sheet.indexOf('>1000<'));
    expect(sheet).toContain('<mergeCell ref="A1:D1"/>');
  });
});

describe('thống kê trang chủ + ETag', () => {
  it('trả số liệu đúng phạm vi và 304 khi không đổi', async () => {
    const r1 = await goi(hQL, 'GET', '/api/thong-ke/trang-chu');
    expect(r1.status).toBe(200);
    const d = (await r1.json()) as Record<string, number>;
    expect(d).toMatchObject({
      ky_nam: 2026,
      so_ho: 2,
      so_nguoi: 7,
      co_viec_lam: 4,
      that_nghiep: 1,
    });
    const etag = r1.headers.get('etag')!;
    expect(etag).toBeTruthy();
    const r2 = await app_goi(hQL, etag);
    expect(r2.status).toBe(304);
    const kh = (await (await goi(hKhac, 'GET', '/api/thong-ke/trang-chu')).json()) as Record<
      string,
      number
    >;
    expect(kh['so_ho']).toBe(1); // chỉ thấy xã mình
  });
  it('chưa đăng nhập bị chặn', async () => {
    expect((await goi({}, 'GET', '/api/thong-ke/trang-chu')).status).toBe(401);
  });
});

function app_goi(h: Tieude, etag: string) {
  return goi({ ...h, 'if-none-match': etag }, 'GET', '/api/thong-ke/trang-chu');
}
