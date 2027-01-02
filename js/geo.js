// Геометрія заміру: чисті функції без браузера.
// План: x праворуч, y униз. Стіни йдуть за годинниковою стрілкою, дивлячись зсередини кімнати:
// на кожній стіні «ліворуч» — її початок. У БАЗИСі x → X, y → Z, тож стіна А лягає на Z = 0, кімната — у +Z.

export const DEF_H = 2700, DEF_T = 100;
export const LETTERS = 'АБВГДЕЖИКЛМНПРСТУФХЦЧШЩЮЯ';
export const wname = i => LETTERS[i] || 'Ст' + (i + 1);

import { topCheck, topExport, TOP_H } from './top.js';
// kind: cut — проріз у стіні, box — виступає зі стіни (x/y до краю), point — вивід (x/y до центру)
// f — поля, які питаємо; full: порожня ширина/висота = на всю стіну / до стелі
export const TYPES = {
  door:   { n: 'Двері', kind: 'cut', w: 900, h: 2050, y: 0, f: 'xwh', c: '#a8834c' },
  window: { n: 'Вікно', kind: 'cut', w: 1400, h: 1400, f: 'xywhd', dn: 'Виступ підвіконня', c: '#3f86b5' },
  arch:   { n: 'Прохід', kind: 'cut', w: 900, h: 2100, y: 0, f: 'xwh', c: '#8a8072' },
  niche:  { n: 'Ніша', kind: 'cut', w: 600, h: 600, d: 100, f: 'xywhd', dn: 'Глибина ніші', c: '#8a8072' },
  apron:  { n: 'Фартух', kind: 'box', x: 0, h: 600, d: 10, full: 'w', f: 'xywhd', dn: 'Товщина фартуха', c: '#5f9a86' },
  top:    { n: 'Стільниця', kind: 'box', x: 0, h: 38, d: 600, full: 'w', f: 'xywhd', dn: 'Ширина стільниці', c: '#8f6b3f' },
  socket: { n: 'Розетка', kind: 'point', gang: 1, f: 'xyn', c: '#c4462f' },
  switch: { n: 'Вимикач', kind: 'point', gang: 1, f: 'xyn', c: '#c47a2f' },
  cable:  { n: 'Вивід кабелю', kind: 'point', dia: 25, f: 'xy', c: '#c4462f' },
  cold:   { n: 'Холодна вода', kind: 'point', dia: 25, f: 'xy', c: '#2673c9' },
  hot:    { n: 'Гаряча вода', kind: 'point', dia: 25, f: 'xy', c: '#d43d3d' },
  sewer:  { n: 'Каналізація', kind: 'point', dia: 50, f: 'xyo', c: '#6d5843' },
  gas:    { n: 'Газ', kind: 'point', dia: 25, f: 'xyo', c: '#b89500' },
  vent:   { n: 'Витяжка / вентканал', kind: 'point', dia: 125, yr: 'C', f: 'xyo', c: '#5f7a83' },
  radiator:{ n: 'Радіатор', kind: 'box', w: 800, h: 500, d: 100, z: 30, f: 'xywhdz', c: '#9a9a9a' },
  column: { n: 'Короб / виступ', kind: 'box', w: 300, d: 200, y: 0, full: 'h', f: 'xwdhy', c: '#8a8072' },
  beam:   { n: 'Балка / ригель', kind: 'box', x: 0, h: 200, d: 200, y: 0, yr: 'C', full: 'w', f: 'hdxwy', c: '#8a8072' },
  pipe:   { n: 'Труба / стояк', kind: 'box', w: 50, d: 50, y: 0, full: 'h', round: 1, f: 'xozhy', c: '#6d5843' },
  run:    { n: 'Труба з поворотами', kind: 'path', dia: 25, z: 20, f: 'xyoz', c: '#b86f2a' },
  meter:  { n: 'Лічильник', kind: 'box', w: 200, h: 250, d: 160, f: 'xywhd', c: '#b89500' },
  boiler: { n: 'Бойлер / котел', kind: 'box', w: 450, h: 750, d: 350, f: 'xywhd', c: '#9a9a9a' },
  panel:  { n: 'Щиток / люк', kind: 'box', w: 300, h: 300, d: 15, f: 'xywhd', c: '#8a8072' },
  plinth: { n: 'Плінтус', kind: 'box', x: 0, y: 0, h: 80, d: 16, full: 'w', f: 'hdxw', c: '#a8834c' },
  other:  { n: 'Інше', kind: 'box', w: 300, h: 300, d: 100, f: 'xywhdz', c: '#7d6aa8' },
};

// моделі з папки «Комунікації»: ключ → назва, g — скільки місць. Файли до ключів знає скрипт БАЗИСу
export const MODELS = {
  socket: [['so1usb', 'Розетка + USB', 2], ['so2usb', '2 розетки + USB', 3], ['sousb', 'USB A+C', 1], ['hob', 'Вивід кабелю під плиту', 1]],
  switch: [['sw1', 'Вимикач одинарний', 1], ['sw2', 'Вимикач подвійний', 1], ['sw3', 'Вимикач потрійний', 1], ['swp', 'Вимикач прохідний', 1], ['swr1', 'Вимикач + розетка', 2], ['sw2r', 'Подвійний вимикач + розетка', 2], ['swr2', 'Вимикач + 2 розетки', 3], ['swr3', 'Вимикач + 3 розетки', 4]],
  cable: [['wire', 'Провід зі стіни'], ['hob', 'Рамка під плиту']],
  sewer: [['pipe45', 'Труба 50, відвід 45°'], ['wset', 'Комплект: труба 50 і два крани']],
  gas: [['gas12', 'Кран газовий 1/2'], ['gas34', 'Кран газовий 3/4'], ['gas1', 'Кран газовий 1']],
  vent: [['vent100', 'Пластина Ø100'], ['vent125', 'Пластина Ø125'], ['vent150', 'Пластина Ø150']],
  meter: [['gasm', 'Газовий лічильник з трубами']],
  boiler: [['baxi', 'Котел Baxi'], ['baxi410', 'Котел Baxi 410'], ['ewh50', 'Бойлер Electrolux EWH 50']],
  radiator: [['rad', 'Радіатор 10 секцій із бази'], ['kit', 'Секціями за моїми розмірами']],
  panel: [['hatch', 'Люк'], ['hatch20', 'Дверцята ревізійні 200×200']],
  other: [['cond', 'Кондиціонер'], ['inst', 'Інсталяція'], ['wash', 'Пральна машина 600'], ['tv32', 'Телевізор 32″ на стіну'], ['tv42', 'Телевізор 42″ на стіну'], ['tv55', 'Телевізор 55″ на стіну']],
};

// труба з поворотами: початок (центр) і відрізки між поворотами, по осі труби
export const DIRS = { U: ['↑', 'вгору', 0, 1], R: ['→', 'праворуч', 1, 0], D: ['↓', 'вниз', 0, -1], L: ['←', 'ліворуч', -1, 0] };
export const MEDS = { gas: ['Газ', '#b89500'], heat: ['Опалення', '#b86f2a'], cold: ['Холодна вода', '#2673c9'], hot: ['Гаряча вода', '#d43d3d'], sewer: ['Каналізація', '#6d5843'], other: ['Інша труба', '#7d6aa8'] };
export const color = it => it.type === 'run' ? (MEDS[it.med] || MEDS.heat)[1] : (TYPES[it.type] || TYPES.other).c;
export const approx = it => !!it.ap || !!it.segs?.some(s => s.a);
export const back = (a, b) => !!DIRS[a] && !!DIRS[b] && DIRS[a][2] === -DIRS[b][2] && DIRS[a][3] === -DIRS[b][3];
export function runPts(room, w, it) {
  const L = wlen(w), x = num(it.x) ? (it.xr === 'R' ? L - it.x : it.x) : L / 2, C = hAt(room, w, x), p = [[x, num(it.y) ? (it.yr === 'C' ? C - it.y : it.y) : 300]];
  (it.segs || []).forEach(s => { const q = p[p.length - 1], d = DIRS[s.d] || DIRS.U, l = num(s.l) ? s.l : 300; p.push([q[0] + d[2] * l, q[1] + d[3] * l]); });
  return p;
}
export const runText = it => (it.segs || []).map(s => (DIRS[s.d] || DIRS.U)[1] + ' ' + (num(s.l) ? r1(s.l) : '?')).join(', ');
// дотик до стіни: перша точка — початок, далі рівно вздовж або вгору; повертає, чи щось додано
export function traceTo(room, w, it, X, Y) {
  const R = v => Math.round(v / 10) * 10;
  if (!num(it.x) || !num(it.y)) { it.x = R(X); it.y = R(Y); it.xr = 'L'; it.yr = 'F'; it.ap = 'xy'; return true; }
  const p = runPts(room, w, it), q = p[p.length - 1], dx = X - q[0], dy = Y - q[1], h = Math.abs(dx) > Math.abs(dy), l = R(Math.abs(h ? dx : dy)), d = h ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'U' : 'D';
  const last = it.segs[it.segs.length - 1];
  if (l < 20 || (last && back(last.d, d))) return false;
  if (last?.d === d && last.a) last.l += l; else it.segs.push({ d, l, a: 1 });
  return true;
}

const RAD = Math.PI / 180;
const num = v => v !== null && v !== undefined && !Number.isNaN(v);
const r1 = v => Math.round(v * 10) / 10;

export const PRESETS = {
  one:  { n: 'Одна стіна', closed: false, l: [3000], a: [90] },
  gg:   { n: 'Кут (2 стіни)', closed: false, l: [3000, 2000], a: [90, 90] },
  pp:   { n: 'П / ніша (3 стіни)', closed: false, l: [600, 2000, 600], a: [90, 90, 90] },
  rect: { n: 'Кімната 4 стіни', closed: true, l: [4000, 3000, 4000, 3000], a: [90, 90, 90, 90] },
  ell:  { n: 'Кімната Г-подібна', closed: true, l: [4000, 3000, 2000, 1500, 2000, 4500], a: [90, 90, 270, 90, 90, 90] },
};

let seq = 0;
export const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export function newWall(dl, a = 90) {
  return { id: uid(), len: null, dl, mid: null, top: null, hl: null, hr: null, a, am: false, t: DEF_T, items: [], note: '' };
}
export function newRoom(preset, name) {
  const p = PRESETS[preset];
  return { id: uid(), name, preset, closed: p.closed, h: null, diag: {}, note: '', walls: p.l.map((l, i) => newWall(l, p.a[i])) };
}
export function newItem(type) {
  const t = TYPES[type], more = type === 'run' ? { med: 'heat', segs: [] } : type === 'top' ? { dr: null, cuts: [] } : {};
  return { ...more, id: uid(), type, name: '', note: '', x: t.x ?? null, xr: 'L', y: t.y ?? null, yr: t.yr || 'F',
    w: t.w ?? null, h: t.h ?? null, d: t.d ?? null, z: t.z ?? 0, dia: t.dia ?? null, gang: t.gang ?? null, vert: false };
}

export const wlen = w => num(w.len) && w.len > 0 ? w.len : w.dl;
// чиста підлога ще не покладена: заміри лишаються від теперішньої, а у файл усе йде вже від майбутньої
export const floorT = r => num(r.fl) && r.fl > 0 ? r.fl : 0;
export const floorNote = r => floorT(r) ? `Чиста підлога +${r1(r.fl)} мм. Числа тут від теперішньої підлоги, у БАЗИС висоти підуть від чистої.` : '';
function lift(r, F, type) {
  if (!F || type === 'plinth') return r;
  const y = r.y - F, cut = r.kind === 'cut' || r.kind === 'box' ? Math.max(0, -y) : 0;
  return { ...r, y: y + cut, h: Math.max(1, r.h - cut), ...(r.pts ? { pts: r.pts.map(p => [p[0], p[1] - F]) } : {}) };
}
export const roomH = r => num(r.h) && r.h > 0 ? r.h : DEF_H;
export const hAt = (room, w, x) => {
  const H = roomH(room), l = num(w.hl) ? w.hl : num(w.hr) ? w.hr : H, r = num(w.hr) ? w.hr : num(w.hl) ? w.hl : H;
  return l + (r - l) * Math.max(0, Math.min(1, x / wlen(w)));
};

// кут у правому кінці стіни i; у замкненій кімнаті останній випливає з решти, якщо не заміряний
export function cornerAngle(room, i) {
  const n = room.walls.length;
  if (room.closed && i === n - 1 && !room.walls[i].am) {
    let s = 0;
    for (let k = 0; k < n - 1; k++) s += 180 - room.walls[k].a;
    return 180 - (360 - s);
  }
  return room.walls[i].a;
}

export function layout(room) {
  const segs = [];
  let h = 0, p = [0, 0];
  const n = room.walls.length;
  room.walls.forEach((w, i) => {
    const L = wlen(w), c = Math.cos(h * RAD), s = Math.sin(h * RAD), q = [p[0] + L * c, p[1] + L * s];
    const last = i === n - 1, turn = last && !room.closed ? 0 : 180 - cornerAngle(room, i);
    // стіна продовжується за опуклий кут на товщину сусідньої, щоб зовні не було щербини
    const nt = room.walls[(i + 1) % n].t || DEF_T;
    const ext = turn > 1 ? Math.min(3 * nt, nt * Math.tan(Math.min(turn, 150) / 2 * RAD)) : 0;
    segs.push({ p, q, h, L, c, s, turn, ext, hl: hAt(room, w, 0), hr: hAt(room, w, L), t: w.t || DEF_T });
    p = q; h += turn;
  });
  const gap = room.closed ? Math.hypot(p[0], p[1]) : 0;
  return { segs, gap, pts: [[0, 0], ...segs.map(s => s.q)] };
}

// пари кутів для діагоналей: через один
export function diagPairs(room) {
  const n = room.walls.length, m = room.closed ? n : n + 1, out = [];
  if (m < 3 || (room.closed && n < 4)) return out;
  for (let i = 0; i < m; i++) {
    const j = i + 2;
    if (!room.closed && j >= m) break;
    const a = Math.min(i, j % m), b = Math.max(i, j % m), k = a + '-' + b;
    if (!out.includes(k)) out.push(k);
  }
  return out;
}
export function diagCalc(room, key, lay = layout(room)) {
  const [a, b] = key.split('-').map(Number);
  return Math.hypot(lay.pts[a][0] - lay.pts[b][0], lay.pts[a][1] - lay.pts[b][1]);
}
const measuredDiags = room => diagPairs(room).filter(k => num(room.diag?.[k]) && room.diag[k] > 0);

// Підбирає незаміряні кути так, щоб зійшлися довжини стін і діагоналі, з найменшим відхиленням.
export function solveAngles(room) {
  const r = structuredClone(room), n = r.walls.length;
  const free = [];
  for (let i = 0; i < n - 1; i++) if (!r.walls[i].am) free.push(i);
  const ds = measuredDiags(r), lastAm = r.closed && r.walls[n - 1].am;
  if (!free.length || (!r.closed && !ds.length)) return { ok: false, why: 'Немає що підбирати: потрібна діагональ або замкнена кімната' };
  const res = () => {
    const l = layout(r), e = l.pts[n], v = [];
    if (r.closed) v.push(e[0], e[1]);
    ds.forEach(k => v.push(diagCalc(r, k, l) - r.diag[k]));
    if (lastAm) v.push((r.walls.reduce((s, w) => s + 180 - w.a, 0) - 360) * 20);
    return v;
  };
  let v = res();
  for (let it = 0; it < 60 && Math.max(...v.map(Math.abs)) > 0.05; it++) {
    const J = v.map(() => []);
    free.forEach((k, c) => {
      const a = r.walls[k].a;
      r.walls[k].a = a + 0.01; const u = res(); r.walls[k].a = a;
      u.forEach((x, q) => { J[q][c] = (x - v[q]) / 0.01; });
    });
    const m = v.length, A = v.map((_, i) => v.map((__, j) => J[i].reduce((s, x, c) => s + x * J[j][c], 0)));
    const tr = A.reduce((s, row, i) => s + row[i], 0) || 1;
    for (let i = 0; i < m; i++) A[i][i] += tr * 1e-9;
    const y = gauss(A, v.slice());
    const st = free.map((_, c) => J.reduce((s, row, q) => s + row[c] * y[q], 0));
    const k = Math.min(1, 8 / Math.max(1e-9, ...st.map(Math.abs)));
    free.forEach((w, c) => { r.walls[w].a -= st[c] * k; });
    v = res();
  }
  const err = Math.max(...v.map(Math.abs));
  const bad = free.some(i => !(r.walls[i].a > 20 && r.walls[i].a < 340));
  if (!(err < 1) || bad) return { ok: false, why: 'Розміри не сходяться за жодних кутів. Перемір довжини чи діагоналі' };
  return { ok: true, angles: r.walls.map((w, i) => free.includes(i) ? Math.round(w.a * 100) / 100 : w.a) };
}
function gauss(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-12) { b[i] = 0; continue; }
    for (let k = 0; k < n; k++) if (k !== i) {
      const f = A[k][i] / A[i][i];
      for (let j = i; j < n; j++) A[k][j] -= f * A[i][j];
      b[k] -= f * b[i];
    }
  }
  return b.map((x, i) => Math.abs(A[i][i]) < 1e-12 ? 0 : x / A[i][i]);
}

// кут за трьома розмірами рулеткою: a і b від кута вздовж стін, c між мітками
export function tapeAngle(a, b, c) {
  const k = (a * a + b * b - c * c) / (2 * a * b);
  return Math.abs(k) < 1 ? Math.acos(k) / RAD : null;
}

// прямокутник предмета на стіні: x, y — лівий нижній кут, z — відступ від стіни, d — виступ
export function resolve(room, w, it) {
  const t = TYPES[it.type] || TYPES.other, L = wlen(w), f = t.f;
  const draft = [];
  if (t.kind === 'path') {
    const p = runPts(room, w, it), D = it.dia || 25, xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs) - D / 2, y = Math.min(...ys) - D / 2;
    if (!num(it.x)) draft.push('x'); if (!num(it.y)) draft.push('y'); if (!it.segs?.length || it.segs.some(s => !num(s.l))) draft.push('s');
    return { x, y, w: Math.max(...xs) + D / 2 - x, h: Math.max(...ys) + D / 2 - y, z: it.z || 0, d: D, ceil: hAt(room, w, p[0][0]), draft, kind: 'path', round: false, pts: p };
  }
  let W, H;
  if (t.kind === 'point') {
    if (it.gang) { const a = 80 + 71 * (it.gang - 1); W = it.vert ? 80 : a; H = it.vert ? a : 80; }
    else W = H = it.dia || 25;
  } else if (t.round) { W = it.w || 50; }
  else W = it.w;
  if (!num(it.x)) draft.push('x');
  const off = num(it.x) ? it.x : null;
  if (!num(W)) W = t.full === 'w' ? Math.max(1, L - (off || 0)) : 300;
  let x = off === null ? (L - W) / 2 : t.kind === 'point' ? (it.xr === 'R' ? L - off - W / 2 : off - W / 2) : (it.xr === 'R' ? L - off - W : off);
  const C = hAt(room, w, x + W / 2);
  if (!num(it.y) && f.includes('y') && it.type !== 'top') draft.push('y');
  const yo = num(it.y) ? it.y : null;
  if (t.kind !== 'point') H = num(it.h) ? it.h : t.full === 'h' ? Math.max(1, Math.min(hAt(room, w, x), hAt(room, w, x + W)) - (yo || 0)) : it.type === 'top' ? 38 : 300;
  let y = yo === null ? C / 2 - H / 2 : t.kind === 'point' ? (it.yr === 'C' ? C - yo - H / 2 : yo - H / 2) : (it.yr === 'C' ? C - yo - H : yo);
  // висоту стільниці міряють до верху
  if (it.type === 'top') y = (yo === null ? TOP_H : it.yr === 'C' ? C - yo : yo) - H;
  const d = t.round ? W : num(it.d) ? it.d : t.kind === 'point' ? 10 : 0;
  return { x, y, w: W, h: H, z: it.z || 0, d, ceil: C, draft, kind: t.kind, round: !!t.round || (t.kind === 'point' && !it.gang) };
}
// ---------- фото стіни → міліметри
// переводить чотирикутник src у dst (по 4 точки), повертає функцію точка → точка
export function homography(src, dst) {
  const A = [], b = [];
  src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(u, v); });
  const h = gauss(A, b), f = ([x, y]) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
  return src.every((p, i) => { const q = f(p); return Math.hypot(q[0] - dst[i][0], q[1] - dst[i][1]) < 1e-6; }) ? f : null;
}
export const convex = q => { const s = q.map((p, i) => { const a = q[(i + 1) % 4], b = q[(i + 2) % 4]; return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]); }); return s.every(v => v > 1e-4) || s.every(v => v < -1e-4); };
// опори для фото: уся стіна або заміряний проріз; кути за порядком: низ ліворуч, низ праворуч, верх праворуч, верх ліворуч
export function photoRefs(room, w) {
  const out = [], H = num(room.h) || num(w.hl) || num(w.hr);
  const L = wlen(w); // без замірів кути стіни теж годяться: розміри поки умовні
  out.push({ id: 'wall', n: num(w.len) && H ? `Уся стіна ${Math.round(L)}×${Math.round(hAt(room, w, 0))}` : 'Уся стіна', c: [[0, 0], [L, 0], [L, hAt(room, w, L)], [0, hAt(room, w, 0)]] });
  w.items.forEach(it => {
    const t = TYPES[it.type] || TYPES.other, r = resolve(room, w, it);
    if ((t.kind !== 'cut' && it.type !== 'panel') || it.ap || r.draft.length || !num(it.w) || !num(it.h) || (!num(w.len) && it.xr === 'R')) return;
    out.push({ id: it.id, n: `${itemName(it)} ${Math.round(r.w)}×${Math.round(r.h)}`, c: [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]] });
  });
  return out;
}
// cal = { ref, q: 4 точки фото 0…1 }; повертає { toWall, toPhoto } або null
export function photoMap(room, w, cal) {
  const ref = cal && photoRefs(room, w).find(r => r.id === cal.ref);
  if (!ref || !Array.isArray(cal.q) || cal.q.length !== 4 || !convex(cal.q)) return null;
  const m = ref.c.map(p => [p[0] / 1000, p[1] / 1000]), a = homography(cal.q, m), b = homography(m, cal.q);
  return a && b ? { toWall: p => a(p).map(v => v * 1000), toPhoto: p => b([p[0] / 1000, p[1] / 1000]) } : null;
}
export const PHOTO_TYPES = Object.keys(TYPES).filter(k => k !== 'beam' && k !== 'plinth');
export const isTap = type => TYPES[type].kind === 'point' || TYPES[type].kind === 'path' || !!TYPES[type].round;
// предмет із фото: a, b — точки на стіні в мм (для виводу — одна)
export function itemFromPhoto(room, w, type, a, b = a) {
  const it = newItem(type), t = TYPES[type], R = v => Math.round(v / 5) * 5, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  it.ap = 'x';
  if (t.kind === 'point') { it.x = R(a[0]); it.y = R(a[1]); it.yr = 'F'; it.ap = 'xy'; }
  else if (t.round) it.x = R(a[0] - it.w / 2);
  else if (type === 'top') { it.x = R(x0); it.w = Math.max(5, R(x1 - x0)); it.y = R(y1); it.ap = 'xwy'; const L = wlen(w); if (x0 < L * .04 && x1 > L * .96) { it.x = 0; it.w = null; it.ap = 'y'; } }
  else {
    it.x = R(x0); it.w = Math.max(5, R(x1 - x0)); it.ap += 'w';
    if (t.full !== 'h') { it.ap += 'h'; if (t.f.includes('y')) { it.y = Math.max(0, R(y0)); it.h = Math.max(5, R(y1) - it.y); it.ap += 'y'; } else it.h = Math.max(5, R(y1)); }
    // від кута до кута — на всю стіну
    const L = wlen(w); if (type === 'apron' && x0 < L * .04 && x1 > L * .96) { it.x = 0; it.w = null; it.ap = it.ap.replace(/[xw]/g, ''); }
  }
  return it;
}

export const itemName = it => it.name || (it.type === 'run' ? 'Труба: ' + (MEDS[it.med] || MEDS.heat)[0].toLowerCase() : '') || (TYPES[it.type] || TYPES.other).n + (it.gang > 1 ? ' ×' + it.gang : '');

// перевірка: e — помилка, w — увага
export function check(room) {
  const out = [], add = (k, t, wall) => out.push({ k, t, wall });
  const lay = layout(room);
  if (!num(room.h) && !room.only && room.walls.some(w => !num(w.hl) && !num(w.hr))) add('e', 'Висота стелі не заміряна');
  room.walls.forEach((w, i) => {
    const nm = 'Стіна ' + wname(i), L = wlen(w);
    if (!num(w.len) && (!room.only || w.items.some(t => t.type === 'top' && !num(t.w)))) add('e', nm + ': довжина не заміряна', i);
    const ls = [w.len, w.mid, w.top].filter(v => num(v) && v > 0);
    if (ls.length > 1 && Math.max(...ls) - Math.min(...ls) > 2) add('w', `${nm}: по висоті гуляє на ${r1(Math.max(...ls) - Math.min(...ls))} мм, найвужче ${r1(Math.min(...ls))}`, i);
    const rs = w.items.map(it => ({ it, r: resolve(room, w, it) }));
    rs.forEach(({ it, r }) => {
      const n = `${nm}, ${itemName(it).toLowerCase()}`;
      if (approx(it)) add('w', n + (it.type === 'run' ? ': намальовано приблизно, введи заміряне' : ': поставлено з фото, перевір рулеткою'), i);
      if (it.type === 'run' && it.segs.some((s, k) => k && back(it.segs[k - 1].d, s.d))) add('e', n + ': розвертається сама в себе', i);
      if (r.draft.includes('s')) add('e', n + (it.segs.length ? ': не всі відрізки заміряні' : ': немає жодного відрізка'), i);
      if (r.draft.length) { if (r.draft.some(k => k !== 's')) add('e', n + ': немає прив\'язки' + (r.draft.includes('x') ? ' від кута' : '') + (r.draft.includes('x') && r.draft.includes('y') ? ' і' : '') + (r.draft.includes('y') ? ' по висоті' : ''), i); }
      else if (r.pts) {
        if (r.pts.some(p => p[0] < -0.5 || p[0] > L + 0.5)) add('e', n + ': виходить за край стіни', i);
        if (r.pts.some(p => p[1] < -0.5 || p[1] > hAt(room, w, p[0]) + 0.5)) add('e', n + ': вище стелі або нижче підлоги', i);
      } else {
        if (r.x < -0.5 || r.x + r.w > L + 0.5) add('e', n + ': виходить за край стіни', i);
        if (r.y < -0.5 || r.y + r.h > Math.max(hAt(room, w, r.x), hAt(room, w, r.x + r.w)) + 0.5) add('e', n + ': вище стелі або нижче підлоги', i);
      }
    });
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
      const p = rs[a].r, q = rs[b].r;
      if (p.draft.length || q.draft.length || (p.kind !== 'cut' && q.kind !== 'cut') || p.pts || q.pts) continue;
      if ([rs[a].it.type, rs[b].it.type].some(t => t === 'radiator' || t === 'top' || t === 'apron' || t === 'beam' || t === 'plinth')) continue;
      if (p.x < q.x + q.w - 1 && q.x < p.x + p.w - 1 && p.y < q.y + q.h - 1 && q.y < p.y + p.h - 1)
        add('w', `${nm}: ${itemName(rs[a].it).toLowerCase()} накладається на ${itemName(rs[b].it).toLowerCase()}`, i);
    }
  });
  topCheck(room).forEach(m => out.push(m));
  const all = room.walls.every(w => num(w.len));
  if (room.closed && all && lay.gap > 5) add(lay.gap > 50 ? 'e' : 'w', `Контур не сходиться на ${Math.round(lay.gap)} мм`);
  if (all) measuredDiags(room).forEach(k => {
    const df = room.diag[k] - diagCalc(room, k, lay);
    if (Math.abs(df) > 5) add('w', `Діагональ ${k.split('-').map(x => +x + 1).join('–')} не збігається на ${Math.round(Math.abs(df))} мм`);
  });
  const lastW = room.walls[room.walls.length - 1];
  if (room.closed && lastW.am) {
    const s = room.walls.reduce((q, w) => q + 180 - w.a, 0) - 360;
    if (Math.abs(s) > 0.5) add('w', `Сума заміряних кутів хибить на ${r1(Math.abs(s))}°`);
  }
  return out;
}
export const needSolve = room => room.walls.every(w => num(w.len)) &&
  (layout(room).gap > 1 || measuredDiags(room).some(k => Math.abs(room.diag[k] - diagCalc(room, k)) > 1));

// картка клієнта: підпис заміру й адреса одним рядком
export const label = p => [String(p.num || '').trim().replace(/^№?\s*/, m => p.num ? '№' : m), String(p.name || '').trim()].filter(x => x && x !== '№').join(' ') || 'Без назви';
export const address = p => [p.city, p.street, p.house && 'буд. ' + p.house, p.entrance && 'під\'їзд ' + p.entrance, p.floor && 'поверх ' + p.floor, p.flat && 'кв. ' + p.flat, p.code && 'код ' + p.code, p.address].filter(Boolean).join(', ');

// файл для БАЗИСу: лише геометрія, без телефону, адреси й фото
const R2 = v => Math.round(v * 100) / 100;
// предмети стіни так, як вони йдуть у БАЗИС: висоти від чистої підлоги; з цього ж малюється 3D
export const exportItems = (room, w, F = floorT(room)) => w.items.filter(it => it.type !== 'top').map(it => {
  const r = lift(resolve(room, w, it), F, it.type), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  // вивід на фартусі стоїть на плитці, а не під нею
  if (r.kind === 'point') w.items.filter(a => a.type === 'apron').forEach(a => { const q = lift(resolve(room, w, a), F, a.type); if (!q.draft.length && cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h) r.z = Math.max(r.z, q.z + q.d); });
  return { type: it.type, name: itemName(it), note: it.note || '', kind: r.kind, round: r.round, x: R2(r.x), y: R2(r.y), w: R2(r.w), h: R2(r.h), z: R2(r.z), d: R2(r.d), draft: r.draft.length > 0, gang: it.gang || 0, vert: !!it.vert, m: it.m || '', photo: approx(it), ...(r.pts ? { med: it.med, dia: r.d, pts: r.pts.map(p => p.map(R2)) } : {}) };
});
export function exportBazis(project) {
  const R = v => Math.round(v * 100) / 100;
  return {
    fmt: 'm3-zamir', v: 1, id: project.id, project: label(project), date: new Date(project.changed || Date.now()).toISOString(),
    rooms: project.rooms.map(room => {
      const lay = layout(room), F = floorT(room);
      return {
        id: room.id, floor: F, name: room.name, closed: room.closed, note: room.note || '', pts: lay.pts.slice(0, room.closed ? room.walls.length : undefined).map(p => p.map(R)),
        warn: check(room).map(c => c.t), tops: topExport(room, F),
        walls: room.walls.map((w, i) => {
          const s = lay.segs[i];
          return {
            name: wname(i), p: s.p.map(R), a: R(s.h), len: R(s.L), hl: R(s.hl - F), hr: R(s.hr - F), t: s.t, ext: R(s.ext), note: w.note || '',
            items: exportItems(room, w)
          };
        })
      };
    })
  };
}
// лише ASCII, щоб БАЗИС не спіткнувся об кодування
export const asciiJson = o => JSON.stringify(o, null, 1).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
