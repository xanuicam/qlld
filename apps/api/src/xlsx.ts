import { strToU8, zipSync } from 'fflate';

// Bộ ghi .xlsx tối giản (không phụ thuộc exceljs vì giới hạn 3 MB của Worker).
// Ô chuỗi dùng inlineStr nên Excel KHÔNG diễn giải thành công thức (chống formula injection); số ghi dạng số.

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

function oXml(v: O, ref: string, kieu: number): string {
  if (v === null || v === undefined || v === '') return `<c r="${ref}" s="${kieu}"/>`;
  if (typeof v === 'number') {
    return Number.isFinite(v)
      ? `<c r="${ref}" s="${kieu}"><v>${v}</v></c>`
      : `<c r="${ref}" s="${kieu}"/>`;
  }
  if (typeof v === 'boolean')
    return `<c r="${ref}" s="${kieu}" t="inlineStr"><is><t>${v ? 'Có' : 'Không'}</t></is></c>`;
  return `<c r="${ref}" s="${kieu}" t="inlineStr"><is><t xml:space="preserve">${thoatXml(v)}</t></is></c>`;
}

function sheetXml(b: BangTinh): string {
  const soCot = Math.max(1, b.cot.length);
  const dong: string[] = [];
  let r = 1;
  const gop: string[] = [];
  if (b.tieuDe) {
    dong.push(`<row r="${r}">${oXml(b.tieuDe, `A${r}`, 3)}</row>`);
    if (soCot > 1) gop.push(`<mergeCell ref="A${r}:${tenCot(soCot - 1)}${r}"/>`);
    r += 2;
  }
  dong.push(`<row r="${r}">${b.cot.map((c, i) => oXml(c, `${tenCot(i)}${r}`, 1)).join('')}</row>`);
  const dauDuLieu = r + 1;
  for (const h of b.hang) {
    r += 1;
    dong.push(
      `<row r="${r}">${h.map((v, i) => oXml(v, `${tenCot(i)}${r}`, typeof v === 'number' ? 2 : 0)).join('')}</row>`,
    );
  }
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
  return (
    `${XML_DAU}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${dauDuLieu - 1}" topLeftCell="A${dauDuLieu}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cotXml}</cols><sheetData>${dong.join('')}</sheetData>` +
    (gop.length ? `<mergeCells count="${gop.length}">${gop.join('')}</mergeCells>` : '') +
    `<pageSetup orientation="landscape" paperSize="9" fitToHeight="0"/></worksheet>`
  );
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

export function taoXlsx(bang: BangTinh[]): Uint8Array {
  const ds = bang.length ? bang : [{ ten: 'Bao cao', cot: [], hang: [] }];
  const tep: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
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
    '_rels/.rels': strToU8(
      `${XML_DAU}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    'xl/workbook.xml': strToU8(
      `${XML_DAU}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
        ds
          .map(
            (b, i) =>
              `<sheet name="${thoatXml(tenSheetHopLe(b.ten, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
          )
          .join('') +
        '</sheets></workbook>',
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `${XML_DAU}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        ds
          .map(
            (_, i) =>
              `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
          )
          .join('') +
        `<Relationship Id="rId${ds.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': strToU8(STYLES),
  };
  ds.forEach((b, i) => {
    tep[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(b));
  });
  return zipSync(tep, { level: 6 });
}

export const KIEU_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
