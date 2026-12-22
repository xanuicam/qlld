// Nhập hộ từ thư mục xuất của hệ thống cũ (ADR-0008). Chỉ đọc thư mục "Quản lý Hộ gia đình"; thư mục "Nhân khẩu" là bản
// sao nên bỏ (chủ dự án chốt 21/12/2026). Mặc định CHẠY THỬ: in báo cáo số đếm, không in họ tên/địa chỉ.
//
//   node tools/nhap-du-lieu/nhap-ho.mjs <thư mục nguồn> [--ky 2026]            # chạy thử
//   set -a; . ~/.config/tsumind/qlld-supabase.env; set +a
//   node tools/nhap-du-lieu/nhap-ho.mjs <thư mục nguồn> [--ky 2026] --ghi      # ghi một giao dịch + nhật ký
//
// Sau khi nhập: chạy tools/nhap-du-lieu/chuan-hoa-ho.mjs --ghi để dựng địa chỉ chuẩn, họ tên viết hoa chữ đầu (Phase 12).
//
// Ghi bằng vai trò qlld_app (DATABASE_URL), TLS kiểm chứng bằng CA gốc Supabase trong repo. Từ chối nếu kỳ đã có hộ
// mang ấp cũ (chống nhập hai lần).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { docSheetDau } from './doc-xlsx.mjs';
import { AP_CU, apCuTheoTenTep, apMoiCuaDong, chuyenTep } from './chuyen-doi.mjs';

const thamSo = process.argv.slice(2);
const goc = thamSo.find((t) => !t.startsWith('--') && !/^\d{4}$/.test(t));
const ghi = thamSo.includes('--ghi');
const iKy = thamSo.indexOf('--ky');
const ky = iKy >= 0 ? Number(thamSo[iKy + 1]) : 2026;
if (!goc || !Number.isInteger(ky) || ky < 2000 || ky > 2100) {
  console.error(
    'Cách dùng: node tools/nhap-du-lieu/nhap-ho.mjs <thư mục nguồn> [--ky 2026] [--ghi]',
  );
  process.exit(2);
}

function timTep(thuMuc) {
  const kq = [];
  for (const t of readdirSync(thuMuc)) {
    const p = join(thuMuc, t);
    if (statSync(p).isDirectory()) kq.push(...timTep(p));
    else if (/\.xlsx$/i.test(t) && !t.startsWith('~$')) kq.push(p);
  }
  return kq;
}

const thuMucHo = readdirSync(goc).find((t) => t.normalize('NFC') === 'Quản lý Hộ gia đình');
if (!thuMucHo) {
  console.error('Không thấy thư mục "Quản lý Hộ gia đình" trong thư mục nguồn.');
  process.exit(1);
}
const tep = timTep(join(goc, thuMucHo)).sort();

const tatCa = [];
let coLoi = false;
const bang = [];
const daGap = new Set();
for (const p of tep) {
  const ap = apCuTheoTenTep(basename(p));
  if (!ap) {
    console.error(`LỖI: không nhận ra ấp cũ từ tên tệp ${basename(p)}`);
    coLoi = true;
    continue;
  }
  if (daGap.has(ap.ma)) {
    console.error(`LỖI: hai tệp cùng ấp cũ ${ap.ten}`);
    coLoi = true;
    continue;
  }
  daGap.add(ap.ma);
  const kq = chuyenTep(docSheetDau(readFileSync(p)), ap);
  for (const l of kq.loi)
    console.error(`  ${ap.ten} hàng ${l.hang}${l.ma_ho ? ` (mã ${l.ma_ho})` : ''}: ${l.ly_do}`);
  for (const l of kq.canh_bao)
    console.error(`  ${ap.ten} hàng ${l.hang} (mã ${l.ma_ho}): ${l.ly_do}`);
  if (kq.loi.some((l) => l.ly_do === 'tiêu đề cột khác mẫu')) coLoi = true;
  tatCa.push(...kq.dong);
  bang.push({
    'Ấp cũ': ap.ten,
    'Số hộ nhập': kq.dong.length,
    'Bỏ qua': kq.loi.length,
    'Có tổ': kq.dong.filter((d) => d.to_cu !== null).length,
    'Chưa có tổ': kq.dong.filter((d) => d.to_cu === null).length,
    'Sổ trống': kq.dong.filter((d) => d.so_so === null).length,
    'Khẩu theo sổ': kq.dong.reduce((n, d) => n + (d.so_khau_so ?? 0), 0),
    'Ấp mới': ap.ap_moi.length === 1 ? ap.ap_moi[0].split('/').pop() : 'chưa xác định (ấp bị tách)',
  });
}
const thieu = AP_CU.filter((a) => !daGap.has(a.ma)).map((a) => a.ten);
console.table(bang);
console.log(
  `Tổng: ${tatCa.length} hộ, ${tatCa.reduce((n, d) => n + (d.so_khau_so ?? 0), 0)} khẩu theo sổ, kỳ ${ky}.` +
    (thieu.length ? ` Thiếu tệp của: ${thieu.join(', ')}.` : ''),
);
if (coLoi) process.exit(1);
if (!ghi) {
  console.log('Chạy thử xong, chưa ghi gì. Thêm --ghi để nhập.');
  process.exit(0);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Thiếu DATABASE_URL: set -a; . ~/.config/tsumind/qlld-supabase.env; set +a');
  process.exit(1);
}
const { default: postgres } = await import('postgres');
const ca = readFileSync(
  new URL('../trien-khai/supabase-root-2021-ca.crt', import.meta.url),
  'utf8',
);
const sql = postgres(url, {
  ssl: { ca, rejectUnauthorized: true },
  max: 1,
  prepare: false,
  connect_timeout: 15,
});
try {
  const soMoi = await sql.begin(async (tx) => {
    const k = await tx`select trang_thai from qlld.ky_nhap_lieu where nam = ${ky}`;
    if (k[0]?.trang_thai !== 'mo') throw new Error(`kỳ ${ky} chưa có hoặc đã khoá`);
    const da =
      await tx`select count(*)::int as n from qlld.ho where ky_nam = ${ky} and ap_cu is not null`;
    if (da[0].n > 0) throw new Error(`kỳ ${ky} đã có ${da[0].n} hộ mang ấp cũ: không nhập lần hai`);
    const apMoi = new Map(
      (await tx`select ma, ap_moi from qlld.ap_cu`).map((r) => [r.ma, r.ap_moi]),
    );
    const bangTo = new Map(
      (await tx`select ap_cu, so_to, ap_moi from qlld.to_cu`).map((r) => [
        `${r.ap_cu}|${r.so_to}`,
        r.ap_moi,
      ]),
    );
    for (const a of AP_CU) {
      if (JSON.stringify(apMoi.get(a.ma)) !== JSON.stringify(a.ap_moi)) {
        throw new Error(
          `danh mục ấp cũ trên CSDL khác công cụ (${a.ma}): chạy migration 0009 trước`,
        );
      }
    }
    const cot = [
      'ma_ho',
      'dia_ban',
      'ap_cu',
      'to_cu',
      'so_so',
      'so_khau_so',
      'loai_ho',
      'ho_ten_chu_ho',
      'dia_chi',
      'loai_bien_dong',
    ];
    const dong = tatCa.map((d) => ({ ...d, dia_ban: apMoiCuaDong(d, apMoi.get(d.ap_cu), bangTo) }));
    let n = 0;
    for (let i = 0; i < dong.length; i += 500) {
      const lo = dong
        .slice(i, i + 500)
        .map((d) => ({ ...Object.fromEntries(cot.map((c) => [c, d[c]])), ky_nam: ky }));
      // Mỗi hộ một dòng nhật ký như thao tác thêm hộ trên giao diện.
      const kq = await tx`
        with moi as (insert into qlld.ho ${tx(lo, [...cot, 'ky_nam'])} returning *)
        insert into qlld.nhat_ky(nguoi_dung, hanh_dong, bang, ban_ghi, dia_ban, truoc, sau)
        select 'cong-cu-nhap-du-lieu', 'nhap_du_lieu', 'ho', moi.id::text, moi.dia_ban, null, to_jsonb(moi) from moi
        returning 1`;
      n += kq.length;
    }
    return n;
  });
  console.log(`Đã nhập ${soMoi} hộ vào kỳ ${ky} (một giao dịch, ${soMoi} dòng nhật ký).`);
} catch (e) {
  console.error(`LỖI, không ghi gì: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
