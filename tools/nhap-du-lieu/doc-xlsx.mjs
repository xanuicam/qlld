// Bộ đọc xlsx tối giản cho công cụ nhập (ADR-0008): chỉ đọc giá trị ô của sheet đầu tiên (chuỗi dùng chung, chuỗi
// trong ô, số). Không thêm thư viện: zip đọc qua thư mục trung tâm, giải nén bằng zlib có sẵn của Node.
import { inflateRawSync } from 'node:zlib';

const TOI_DA_GIAI_NEN = 200 * 1024 * 1024; // chặn tệp zip "bom"

function docZip(buf) {
  // Bản ghi kết thúc thư mục trung tâm (EOCD) nằm trong 64 KiB cuối.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('không phải tệp xlsx (thiếu thư mục zip)');
  const soMuc = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const tep = new Map();
  for (let k = 0; k < soMuc; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('thư mục zip hỏng');
    const phuongThuc = buf.readUInt16LE(p + 10);
    const coNen = buf.readUInt32LE(p + 20);
    const goc = buf.readUInt32LE(p + 24);
    const dTen = buf.readUInt16LE(p + 28);
    const dThem = buf.readUInt16LE(p + 30);
    const dChu = buf.readUInt16LE(p + 32);
    const viTri = buf.readUInt32LE(p + 42);
    const ten = buf.toString('utf8', p + 46, p + 46 + dTen);
    tep.set(ten, { phuongThuc, coNen, goc, viTri });
    p += 46 + dTen + dThem + dChu;
  }
  return (ten) => {
    const m = tep.get(ten);
    if (!m) return null;
    if (m.goc > TOI_DA_GIAI_NEN) throw new Error(`${ten} quá lớn`);
    const dau = m.viTri + 30 + buf.readUInt16LE(m.viTri + 26) + buf.readUInt16LE(m.viTri + 28);
    const du = buf.subarray(dau, dau + m.coNen);
    if (m.phuongThuc === 0) return du.toString('utf8');
    if (m.phuongThuc === 8) {
      return inflateRawSync(du, { maxOutputLength: TOI_DA_GIAI_NEN }).toString('utf8');
    }
    throw new Error(`kiểu nén ${m.phuongThuc} chưa hỗ trợ`);
  };
}

const THUC_THE = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
// Mã ký tự ngoài Unicode (tệp hỏng) thành ký tự thay thế, không ném lỗi.
const kyTu = (n) =>
  Number.isInteger(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\uFFFD';
const giaiXml = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) =>
    e[0] === '#'
      ? kyTu(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1))
      : THUC_THE[e.toLowerCase()],
  );
// Nối mọi <t> trong một phần tử (chuỗi có định dạng chia thành nhiều đoạn <r><t>).
const noiT = (xml) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)]
    .map((m) => giaiXml(m[1] ?? ''))
    .join('');

const cotSangSo = (chu) => [...chu].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

// Trả mảng hàng (đánh số từ 1), mỗi hàng là mảng giá trị theo cột (A = 0): chuỗi, số hoặc null.
export function docSheetDau(buf) {
  const doc = docZip(buf);
  const wb = doc('xl/workbook.xml');
  const rels = doc('xl/_rels/workbook.xml.rels');
  let duong = 'xl/worksheets/sheet1.xml';
  if (wb && rels) {
    // Chỉ nhận mã quan hệ chữ/số/gạch dưới (rId1...): giá trị này được ghép vào biểu thức chính quy bên dưới.
    const rid = /<sheet\b[^>]*\br:id="([A-Za-z0-9_]+)"/.exec(wb)?.[1];
    const dich =
      rid && new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1];
    const dich2 =
      rid && new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(rels)?.[1];
    const t = dich ?? dich2;
    if (t) duong = t.startsWith('/') ? t.slice(1) : `xl/${t}`;
  }
  const sheet = doc(duong);
  if (!sheet) throw new Error('không thấy sheet đầu tiên');
  const ss = doc('xl/sharedStrings.xml');
  const chung = ss ? [...ss.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => noiT(m[1])) : [];

  const hang = [];
  for (const h of sheet.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const so = Number(/\br="(\d+)"/.exec(h[1])?.[1]);
    const o = [];
    let cot = -1; // ô không ghi r= (chuẩn cho phép) thì là cột kế tiếp
    for (const c of h[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const thuocTinh = c[1];
      const ref = /\br="([A-Z]+)\d+"/.exec(thuocTinh)?.[1];
      cot = ref ? cotSangSo(ref) : cot + 1;
      const kieu = /\bt="([^"]+)"/.exec(thuocTinh)?.[1];
      const ben = c[2] ?? '';
      const v = /<v>([\s\S]*?)<\/v>/.exec(ben)?.[1];
      let gt = null;
      if (kieu === 's') gt = v === undefined ? null : (chung[Number(v)] ?? null);
      else if (kieu === 'inlineStr') gt = noiT(ben);
      else if (kieu === 'str' || kieu === 'e') gt = v === undefined ? null : giaiXml(v);
      else if (kieu === 'b') gt = v === undefined ? null : Number(v);
      else if (v !== undefined) gt = Number.isFinite(Number(v)) ? Number(v) : giaiXml(v);
      o[cot] = gt;
    }
    hang[so] = Array.from(o, (x) => x ?? null);
  }
  return hang;
}
