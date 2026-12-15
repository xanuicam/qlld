// Bộ ghi .xlsx tối giản (không phụ thuộc exceljs vì giới hạn 3 MB của Worker).
// Ô chuỗi dùng inlineStr nên Excel KHÔNG diễn giải thành công thức (chống formula injection); số ghi dạng số.
// Đo 15/12/2026 (50.000 dòng x 15 cột): bản cũ dựng cả XML trong một chuỗi (~68 MB, chuỗi có dấu tiếng Việt
// chiếm 2 byte/ký tự: vượt 128 MB bộ nhớ của Worker) rồi nén bằng fflate (JS) mất ~13 giây. Nay sinh XML theo
// lô LO_DONG dòng và nén bằng CompressionStream gốc của nền tảng: bộ nhớ chỉ giữ bản đã nén.
// Ô không ghi thuộc tính `r` (tuỳ chọn theo ECMA-376 phần 1 mục 18.3.1.4) cho XML gọn hơn.

export type O = string | number | boolean | null | undefined;

export interface BangTinh {
  ten: string; // tên sheet, tối đa 31 ký tự, không chứa : \ / ? * [ ]
  tieuDe?: string; // dòng tiêu đề lớn phía trên (gộp ô)
  cot: string[];
  hang: O[][];
}

const XML_DAU = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

// Ký tự không hợp lệ trong XML 1.0 (điều khiển trừ tab/LF/CR và hai ký tự không phải ký tự).
// eslint-disable-next-line no-control-regex
const KY_TU_XML_CAM = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const THOAT: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export function thoatXml(s: string): string {
  return s.replace(KY_TU_XML_CAM, '').replace(/[&<>"']/g, (c) => THOAT[c]!);
}

export function tenCot(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const tenSheetHopLe = (t: string, i: number) => {
  const s = t
    .replace(/[:\\/?*[\]]/g, ' ')
    .trim()
    .slice(0, 31);
  return s || `Sheet${i + 1}`;
};

function oXml(v: O, kieu: number): string {
  if (v === null || v === undefined || v === '') return `<c s="${kieu}"/>`;
  if (typeof v === 'number')
    return Number.isFinite(v) ? `<c s="${kieu}"><v>${v}</v></c>` : `<c s="${kieu}"/>`;
  if (typeof v === 'boolean')
    return `<c s="${kieu}" t="inlineStr"><is><t>${v ? 'Có' : 'Không'}</t></is></c>`;
  // xml:space="preserve" chỉ cần khi có khoảng trắng XML ở đầu/cuối, hoặc tab/xuống dòng ở giữa.
  const giu = /^[ \t\r\n]|[ \t\r\n]$|[\t\r\n]/.test(v) ? ' xml:space="preserve"' : '';
  return `<c s="${kieu}" t="inlineStr"><is><t${giu}>${thoatXml(v)}</t></is></c>`;
}

const LO_DONG = 1000;
const MA_HOA = new TextEncoder();

// XML của một sheet, sinh theo lô để không giữ cả tệp trong bộ nhớ.
function* sheetXml(b: BangTinh): Generator<Uint8Array> {
  const soCot = Math.max(1, b.cot.length);
  let r = 1;
  let gop = '';
  let dau = '';
  if (b.tieuDe) {
    dau += `<row r="${r}">${oXml(b.tieuDe, 3)}</row>`;
    if (soCot > 1)
      gop = `<mergeCells count="1"><mergeCell ref="A${r}:${tenCot(soCot - 1)}${r}"/></mergeCells>`;
    r += 2;
  }
  dau += `<row r="${r}">${b.cot.map((c) => oXml(c, 1)).join('')}</row>`;
  const dauDuLieu = r + 1;
  const cotXml = b.cot
    .map((c, i) => {
      const rong = Math.min(
        50,
        Math.max(
          10,
          c.length + 4,
          ...b.hang.slice(0, 200).map((h) => String(h[i] ?? '').length + 2),
        ),
      );
      return `<col min="${i + 1}" max="${i + 1}" width="${rong}" customWidth="1"/>`;
    })
    .join('');
  yield MA_HOA.encode(
    `${XML_DAU}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${dauDuLieu - 1}" topLeftCell="A${dauDuLieu}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
      `<cols>${cotXml}</cols><sheetData>${dau}`,
  );
  for (let i = 0; i < b.hang.length; i += LO_DONG) {
    let lo = '';
    const den = Math.min(b.hang.length, i + LO_DONG);
    for (let j = i; j < den; j++) {
      r += 1;
      lo += `<row r="${r}">`;
      for (const v of b.hang[j]!) lo += oXml(v, typeof v === 'number' ? 2 : 0);
      lo += '</row>';
    }
    yield MA_HOA.encode(lo);
  }
  yield MA_HOA.encode(
    `</sheetData>${gop}<pageSetup orientation="landscape" paperSize="9" fitToHeight="0"/></worksheet>`,
  );
}

// CRC-32 (IEEE 802.3) của mục ZIP.
const BANG_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(du: Uint8Array, truoc = 0): number {
  let c = ~truoc;
  for (let i = 0; i < du.length; i++) c = BANG_CRC[(c ^ du[i]!) & 0xff]! ^ (c >>> 8);
  return ~c >>> 0;
}

interface MucZip {
  ten: Uint8Array;
  nen: Uint8Array;
  crc: number;
  goc: number;
}

async function nenMuc(ten: string, phan: Iterable<Uint8Array>): Promise<MucZip> {
  const cs = new CompressionStream('deflate-raw');
  const ghi = cs.writable.getWriter();
  const doc = new Response(cs.readable).arrayBuffer();
  let crc = 0;
  let goc = 0;
  try {
    for (const p of phan) {
      crc = crc32(p, crc);
      goc += p.length;
      await ghi.write(p);
    }
    await ghi.close();
  } catch (e) {
    // Sinh XML hoặc nén lỗi giữa chừng: huỷ luồng để phía đọc không treo, và không để lời hứa bị từ chối mà không ai bắt.
    await ghi.abort(e).catch(() => {});
    doc.catch(() => {});
    throw e;
  }
  const nen = new Uint8Array(await doc);
  // Không dùng ZIP64: mỗi mục phải dưới 4 GiB (TOI_DA_DONG_XUAT giữ xa ngưỡng này).
  if (goc > 0xfffffffe || nen.length > 0xfffffffe) throw new Error('xlsx_qua_lon');
  return { ten: MA_HOA.encode(ten), nen, crc, goc };
}

// Đóng gói ZIP: đầu mục cục bộ + dữ liệu deflate, thư mục trung tâm, bản ghi kết thúc (APPNOTE 4.3).
function dongGoiZip(muc: MucZip[]): Uint8Array {
  const NGAY_DOS = 0x0021; // 01/01/1980: cùng dữ liệu cho cùng tệp
  let tong = 22;
  for (const m of muc) tong += 30 + 46 + 2 * m.ten.length + m.nen.length;
  const ra = new Uint8Array(tong);
  const v = new DataView(ra.buffer);
  let o = 0;
  const u16 = (x: number) => {
    v.setUint16(o, x, true);
    o += 2;
  };
  const u32 = (x: number) => {
    v.setUint32(o, x, true);
    o += 4;
  };
  const chung = (m: MucZip) => {
    u16(20); // phiên bản cần để giải nén
    u16(0); // cờ
    u16(8); // deflate
    u16(0); // giờ
    u16(NGAY_DOS);
    u32(m.crc);
    u32(m.nen.length);
    u32(m.goc);
    u16(m.ten.length);
    u16(0); // độ dài trường phụ
  };
  const viTri: number[] = [];
  for (const m of muc) {
    viTri.push(o);
    u32(0x04034b50);
    chung(m);
    ra.set(m.ten, o);
    o += m.ten.length;
    ra.set(m.nen, o);
    o += m.nen.length;
  }
  const dauTT = o;
  muc.forEach((m, i) => {
    u32(0x02014b50);
    u16(20); // tạo bởi
    chung(m);
    u16(0); // độ dài ghi chú
    u16(0); // số đĩa
    u16(0); // thuộc tính trong
    u32(0); // thuộc tính ngoài
    u32(viTri[i]!);
    ra.set(m.ten, o);
    o += m.ten.length;
  });
  const coTT = o - dauTT;
  u32(0x06054b50);
  u16(0);
  u16(0);
  u16(muc.length);
  u16(muc.length);
  u32(coTT);
  u32(dauTT);
  u16(0);
  return ra;
}

const STYLES =
  `${XML_DAU}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6EDF5"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="4">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>' + // 0: ô chữ
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' + // 1: tiêu đề cột
  '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' + // 2: số
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment horizontal="center"/></xf>' + // 3: tiêu đề lớn
  '</cellXfs></styleSheet>';

export async function taoXlsx(bang: BangTinh[]): Promise<Uint8Array> {
  const ds = bang.length ? bang : [{ ten: 'Bao cao', cot: [], hang: [] }];
  const tep: Record<string, Iterable<Uint8Array>> = {
    '[Content_Types].xml': [
      MA_HOA.encode(
        `${XML_DAU}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          ds
            .map(
              (_, i) =>
                `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
            )
            .join('') +
          '</Types>',
      ),
    ],
    '_rels/.rels': [
      MA_HOA.encode(
        `${XML_DAU}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ),
    ],
    'xl/workbook.xml': [
      MA_HOA.encode(
        `${XML_DAU}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
          ds
            .map(
              (b, i) =>
                `<sheet name="${thoatXml(tenSheetHopLe(b.ten, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
            )
            .join('') +
          '</sheets></workbook>',
      ),
    ],
    'xl/_rels/workbook.xml.rels': [
      MA_HOA.encode(
        `${XML_DAU}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
          ds
            .map(
              (_, i) =>
                `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
            )
            .join('') +
          `<Relationship Id="rId${ds.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      ),
    ],
    'xl/styles.xml': [MA_HOA.encode(STYLES)],
  };
  ds.forEach((b, i) => {
    tep[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(b);
  });
  const muc: MucZip[] = [];
  for (const [ten, phan] of Object.entries(tep)) muc.push(await nenMuc(ten, phan));
  return dongGoiZip(muc);
}

export const KIEU_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
