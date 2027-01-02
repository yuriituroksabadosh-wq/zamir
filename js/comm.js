// Комунікації в 3D: що саме й куди поставить «Імпорт заміру 1.9» у БАЗИСі. Правила тут і в скрипті однакові, це звіряє tools/test-geo.mjs.
import { COMM } from './comm-data.js';
export const RGB = { socket: [205, 80, 60], switch: [205, 130, 60], cable: [205, 80, 60], cold: [40, 115, 200], hot: [212, 60, 60], sewer: [110, 90, 68], gas: [225, 190, 30], vent: [95, 122, 131], radiator: [235, 235, 235], column: [214, 206, 190], beam: [214, 206, 190], pipe: [150, 130, 110], meter: [225, 190, 30], boiler: [240, 240, 240], panel: [225, 225, 225], apron: [238, 234, 226], plinth: [168, 131, 76], other: [150, 130, 190] };
export const MED = { gas: [225, 190, 30], heat: [184, 111, 42], cold: [40, 115, 200], hot: [212, 60, 60], sewer: [110, 90, 68], other: [150, 130, 190] };
const PITCH = 71, FLOOR = ['inst', 'wash'], TURN = ['gas12', 'gas34', 'gas1'], AUTO = { cable: ['wire'], cold: ['tapc'], hot: ['taph'], boiler: ['baxi410', 'baxi', 'ewh50'], radiator: ['rad'], panel: ['hatch', 'hatch20'] };
export const size = k => { const b = COMM[k].b; return [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; };
// список моделей на вибір; own — без перевірки розміру; n — скільки однакових поруч у спільній рамці
export function pick(it) {
  const n = it.gang || Math.max(1, Math.round((Math.max(it.w, it.h) - 80) / PITCH) + 1), near = (d, k) => Math.abs(it.w - d) <= 10 ? { l: [k], own: true, n: 1 } : null;
  if (it.m === 'box' || it.m === 'kit') return null;
  if (it.m) return COMM[it.m] ? { l: [it.m], own: true, n: 1 } : null;
  if (it.type === 'socket') return n <= 5 ? { l: ['so' + n], own: true, n: 1 } : { l: ['so1'], own: true, n };
  if (it.type === 'switch') return { l: ['sw1'], own: true, n };
  if (it.type === 'sewer') return near(50, 'pipe45');
  if (it.type === 'vent') return near(100, 'vent100') || near(125, 'vent125') || near(150, 'vent150');
  if (it.type === 'gas') return it.w > 45 ? null : { l: [it.w <= 22 ? 'gas12' : it.w <= 29 ? 'gas34' : 'gas1'], own: true, n: 1 };
  return AUTO[it.type] ? { l: AUTO[it.type], own: it.kind === 'point', n: 1 } : null;
}
// простіші тіла за заміряними розмірами: [назва, x0, y0, x1, y1, відступ від стіни, товщина, колір] або з r — круг навколо x0, y0
export function kit(it) {
  const o = [], x = it.x, y = it.y, w = it.w, h = it.h, z = it.z, d = Math.max(it.d, 1), add = (n, a, b, c, e, k, t, rgb) => { if (c - a > 1 && e - b > 1 && t > .5) o.push({ n, b: [a, b, c, e], k, t, c: rgb }); };
  if (it.m === 'box') return o;
  if (it.type === 'radiator') {
    const n = Math.max(1, Math.min(40, Math.round(w / 80))), s = w / n, W = [245, 245, 243];
    add('колектор', x + 4, y + h * .06, x + w - 4, y + h * .94, z, d * .65, [226, 226, 224]); for (let i = 0; i < n; i++) add('секція ' + (i + 1), x + s * i + 2.5, y, x + s * (i + 1) - 2.5, y + h, z + d * .65, d * .35, W);
  } else if (it.type === 'meter') {
    const nm = String(it.name).toLowerCase(), el = /елект|світл|струм/.test(nm), c = /вод/.test(nm) ? [40, 115, 200] : [225, 190, 30], t = el ? 0 : h * .18, B = el ? [236, 236, 234] : [178, 182, 186];
    add('корпус', x, y, x + w, y + h - t, z, d * .96, B); add('табло', x + w * .22, y + (h - t) * .55, x + w * .78, y + (h - t) * .8, z + d * .96, d * .04, [60, 62, 64]);
    if (!el) { const r = Math.min(w * .09, 14); [.25, .75].forEach((f, i) => add('патрубок ' + (i + 1), x + w * f - r, y + h - t, x + w * f + r, y + h, z + d / 2 - r, r * 2, c)); }
  } else if (it.type === 'boiler') { add('корпус', x, y, x + w, y + h, z, d - 4, [245, 245, 243]); add('панель', x + w * .3, y + h * .08, x + w * .7, y + h * .14, z + d - 4, 4, [44, 45, 48]); }
  else if (it.type === 'panel') { const f = Math.min(25, w * .1, h * .1); add('рамка', x, y, x + w, y + h, z, d * .7, [232, 232, 230]); add('дверцята', x + f, y + f, x + w - f, y + h - f, z + d * .7, d * .3, [245, 245, 243]); add('замок', x + w - f - 30, y + h / 2 - 8, x + w - f - 14, y + h / 2 + 8, z + d, 1.5, [120, 124, 128]); }
  else if (it.type === 'sewer' && it.kind === 'point') o.push({ n: 'розтруб', r: [x + w / 2, y + h / 2, w / 2, w / 2 - 3], k: z, t: 60, c: [150, 153, 156] }, { n: 'отвір', r: [x + w / 2, y + h / 2, w / 2 - 3], k: z, t: 2, c: [60, 62, 64] });
  return o;
}
// осі моделі в осях стіни (уздовж, угору, у кімнату) і точка, куди лягає її нуль
export function plan(it) {
  if (it.kind === 'cut') return { as: 'cut' }; if (it.kind === 'path') return { as: 'run' };
  const p = it.draft ? null : pick(it), cx = it.x + it.w / 2, cy = it.y + it.h / 2; let why = '';
  for (const k of p?.l || []) {
    const b = COMM[k].b, [w, h] = size(k), fl = FLOOR.includes(k), turn = TURN.includes(k);
    if (it.kind === 'box') {
      if (!p.own && Math.max(Math.abs(w - it.w) / it.w, Math.abs(h - it.h) / it.h) > .15) continue;
      if (Math.abs(w - it.w) > 20 || Math.abs(h - it.h) > 20) why = `${R(w)}×${R(h)}, а заміряно ${R(it.w)}×${R(it.h)}`;
      const c = [(b[0] + b[3]) / 2, fl ? b[1] : (b[1] + b[4]) / 2]; return { as: 'model', k, why, at: [[cx - c[0], (fl ? it.y : cy) - c[1], it.z]], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] };
    }
    const z = (it.z || 0) + (turn ? -b[0] : 0), v = it.vert && it.gang > 1, at = Array.from({ length: p.n }, (_, i) => { const e = (i - (p.n - 1) / 2) * PITCH; return v ? [cx, cy + e, z] : [cx + e, cy, z]; });
    return { as: 'model', k, why, at, hole: it.type === 'vent' && { r: [cx, cy, it.w / 2], k: it.z || 0, t: 1, c: [60, 62, 64] }, ax: turn ? [[0, 0, 1], [0, 1, 0], [-1, 0, 0]] : v ? [[0, 1, 0], [-1, 0, 0], [0, 0, 1]] : [[1, 0, 0], [0, 1, 0], [0, 0, 1]] };
  }
  const q = kit(it); return q.length ? { as: 'kit', q } : { as: 'box' };
}
const R = Math.round;
// масиви моделі розпаковуємо раз, коли вона вперше потрібна
const cache = new Map(), raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export function shape(k) {
  if (!cache.has(k)) cache.set(k, COMM[k].p.map(([c, v, f, e]) => ({ c: c.map(x => x / 255), v: raw(v, Int16Array), f: raw(f, Uint16Array), e: raw(e, Uint16Array) })));
  return cache.get(k);
}
// вісь труби з поворотами: радіус 1,5 діаметра, як у скрипті
export function runPath(pts, dia, seg = 6) {
  const P = [], len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); pts.forEach(p => { if (!P.length || len(P[P.length - 1], p) > .5) P.push(p); });
  for (let i = P.length - 2; i > 0; i--) if (Math.abs((P[i][0] - P[i - 1][0]) * (P[i + 1][1] - P[i][1]) - (P[i][1] - P[i - 1][1]) * (P[i + 1][0] - P[i][0])) < .5) P.splice(i, 1);
  if (P.length < 2) return []; const o = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], l1 = len(a, b), l2 = len(b, c), r = Math.min(dia * 1.5, l1 / (i === 1 ? 1 : 2) - .5, l2 / (i === P.length - 2 ? 1 : 2) - .5); if (r < 1) { o.push(b); continue; }
    const d1 = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], d2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], q = [b[0] + (d2[0] - d1[0]) * r, b[1] + (d2[1] - d1[1]) * r];
    for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI / 2; o.push([q[0] - d2[0] * r * Math.cos(t) + d1[0] * r * Math.sin(t), q[1] - d2[1] * r * Math.cos(t) + d1[1] * r * Math.sin(t)]); }
  }
  o.push(P[P.length - 1]); return o;
}
