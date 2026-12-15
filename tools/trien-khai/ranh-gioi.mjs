// Rút gọn GeoJSON ranh giới cho vừa một secret của Worker (tối đa 5 KB) rồi in ra stdout; thống kê in ra stderr.
// Dùng: node tools/trien-khai/ranh-gioi.mjs <tep.geojson>. Douglas-Peucker, dung sai tăng dần; dừng nếu phải vượt 50 m
// (máy chủ cho thêm vùng đệm 5 km quanh ranh).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const TOI_DA_BYTE = 5000;
const DUNG_SAI = [0, 2, 5, 10, 20, 30, 50];
const MET_MOI_DO = 111_320;

function daGiac(g) {
  // Tệp `ranhXa.json` của bản đồ UBND (repo ubnd): { nguon, giayPhep, xa: Feature, ap, lanCan } - chỉ lấy ranh xã.
  if (g.type === undefined && g.xa) return daGiac(g.xa);
  if (g.type === 'FeatureCollection') return g.features.flatMap(daGiac);
  if (g.type === 'Feature') return daGiac(g.geometry);
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  throw new Error(`Không hỗ trợ kiểu ${g.type}`);
}

function cach(p, a, b) {
  const kx = MET_MOI_DO * Math.cos((p[1] * Math.PI) / 180);
  const ax = (a[0] - p[0]) * kx;
  const ay = (a[1] - p[1]) * MET_MOI_DO;
  const dx = (b[0] - p[0]) * kx - ax;
  const dy = (b[1] - p[1]) * MET_MOI_DO - ay;
  const d2 = dx * dx + dy * dy;
  const t = d2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / d2));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function rutGon(v, dungSai) {
  if (v.length < 3) return v;
  let xa = 0;
  let k = 0;
  for (let i = 1; i < v.length - 1; i++) {
    const d = cach(v[i], v[0], v[v.length - 1]);
    if (d > xa) {
      xa = d;
      k = i;
    }
  }
  if (xa <= dungSai) return [v[0], v[v.length - 1]];
  return rutGon(v.slice(0, k + 1), dungSai)
    .slice(0, -1)
    .concat(rutGon(v.slice(k), dungSai));
}

export function gonRanhGioi(geojson) {
  const goc = daGiac(geojson);
  for (const dungSai of DUNG_SAI) {
    const coordinates = goc.map((d) =>
      d
        .map((v) => rutGon(v, dungSai).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]))
        .filter((v, i) => i === 0 || v.length >= 4),
    );
    if (coordinates.some((d) => d[0].length < 4)) break;
    const json = JSON.stringify({ type: 'MultiPolygon', coordinates });
    if (json.length <= TOI_DA_BYTE) return { json, dungSai, soDiem: coordinates.flat(2).length };
  }
  throw new Error('Không rút gọn được xuống dưới 5 KB trong dung sai 50 m.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const kq = gonRanhGioi(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.error(`${kq.soDiem} điểm, ${kq.json.length} byte, dung sai ${kq.dungSai} m`);
  process.stdout.write(kq.json);
}
