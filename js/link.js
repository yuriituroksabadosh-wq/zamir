// Стрілка на фото = поле заміру. to = { id: 'wall' | id предмета, k: поле }. Число живе в моделі, стрілка його лише показує.
import { TYPES, wlen, hAt, resolve, itemName, wname, cornerAngle } from './geo.js';
const num = v => v !== null && v !== undefined && !Number.isNaN(v);
const has = (it, k) => (TYPES[it.type] || TYPES.other).f.includes(k);
const toC = it => ['point', 'path'].includes((TYPES[it.type] || TYPES.other).kind);
const low = it => it.type !== 'top'; // стільницю по висоті міряють до верху, решту до низу
const WALL = { len: 'Довжина стіни', mid: 'Довжина посередині', top: 'Довжина вгорі', H: 'Висота стелі', hl: 'Висота ліворуч', hr: 'Висота праворуч' };

// кут між стінами зберігає та стіна, від якої він праворуч: aR — свій, aL — попередньої
export const corner = (room, w, k) => { const n = room.walls.length, i = room.walls.indexOf(w); return k === 'aR' ? w : i > 0 || room.closed ? room.walls[(i - 1 + n) % n] : null; };
export const cornerName = (room, w, k) => { const n = room.walls.length, i = room.walls.indexOf(w), j = k === 'aR' ? i + 1 : i - 1; return (k === 'aR' ? 'Кут праворуч' : 'Кут ліворуч') + (room.closed || (j >= 0 && j < n) ? ', стіни ' + (k === 'aR' ? wname(i) + '–' + wname((j + n) % n) : wname((j + n) % n) + '–' + wname(i)) : ''); };
export const isAng = to => to?.k === 'aR' || to?.k === 'aL';
export const corners = (room, w) => ['aL', 'aR'].filter(k => corner(room, w, k));
export function guessCorner(room, w, map, p, asp) {
  const y = map.toWall(p)[1], d = e => { const q = map.toPhoto([e, y]); return Math.hypot((q[0] - p[0]) * asp, q[1] - p[1]); }, l = d(0), r = d(wlen(w)), k = l < r ? 'aL' : 'aR';
  return Math.min(l, r) < .035 * Math.max(asp, 1) && corner(room, w, k) ? { id: 'wall', k } : null;
}
export const find = (w, to) => !to ? null : to.id === 'wall' ? w : w.items.find(i => i.id === to.id) || null;
// ролі для напряму стрілки: [ключ, підпис]; у ключі x і y друга літера — від чого міряно
export function roles(w, id, vert) {
  if (id === 'wall') return (vert ? ['H', 'hl', 'hr'] : ['len', 'mid', 'top']).map(k => [k, WALL[k]]);
  const it = w.items.find(i => i.id === id); if (!it) return [];
  const all = vert ? [['h', low(it) ? 'висота' : 'товщина'], ['yF', low(it) ? 'від підлоги' : 'від підлоги до верху'], ['yC', 'від стелі']] : [['w', low(it) ? 'ширина' : 'довжина'], ['xL', 'від лівого кута'], ['xR', 'від правого кута']];
  return [...all, ['d', (TYPES[it.type]?.dn || 'виступ зі стіни').toLowerCase()]].filter(([k]) => has(it, k[0]));
}
export const role = (w, to) => { const it = find(w, to); return !it || to.id === 'wall' ? to?.k : to.k === 'x' ? 'x' + it.xr : to.k === 'y' ? 'y' + it.yr : to.k; };
export function words(w, to, room) {
  const it = find(w, to); if (!it) return '';
  if (isAng(to)) return cornerName(room, w, to.k);
  if (to.id === 'wall') return WALL[to.k];
  const c = toC(it) ? ' до центру' : ' до краю';
  return itemName(it) + ': ' + ({ w: low(it) ? 'ширина' : 'довжина', h: low(it) ? 'висота' : 'товщина', d: (TYPES[it.type]?.dn || 'виступ зі стіни').toLowerCase(), x: (it.xr === 'R' ? 'від правого кута' : 'від лівого кута') + c, y: (it.yr === 'C' ? 'від стелі' : 'від підлоги') + (low(it) ? c : ' до верху') })[to.k];
}
export function val(room, w, to) {
  const it = find(w, to); if (!it) return null;
  if (isAng(to)) { const c = corner(room, w, to.k); return c?.am ? c.a : null; }
  if (to.id === 'wall') return to.k === 'H' ? w.hl ?? w.hr ?? room.h : w[to.k];
  return it[to.k] ?? null;
}
export const est = (w, to) => to?.id !== 'wall' && !!find(w, to)?.ap?.includes(to.k);
export const measured = (room, w, to) => num(val(room, w, to)) && !est(w, to);

// Поставлене з фото рахується від кутів стіни. Уточнили довжину чи висоту — приблизне розтягується разом зі стіною
export function keep(room, fn) {
  const was = room.walls.map(w => [w, wlen(w), hAt(room, w, 0)]), res = fn();
  was.forEach(([w, l, h]) => {
    if (!room.walls.includes(w)) return;
    const kx = wlen(w) / l, ky = hAt(room, w, 0) / h; if (kx === 1 && ky === 1) return;
    w.items.filter(it => it.aw).forEach(it => {
      [['x', kx], ['w', kx], ['y', ky], ['h', ky]].forEach(([k, q]) => { if (it.ap?.includes(k) && num(it[k])) it[k] = Math.round(it[k] * q); });
      it.segs?.forEach(s => { if (s.a) s.l = Math.round(s.l * (s.d === 'U' || s.d === 'D' ? ky : kx)); });
    });
  });
  return res;
}
export function set(room, w, to, v) {
  const o = find(w, to); if (!o) return;
  if (isAng(to)) { const c = corner(room, w, to.k); if (!c) return; c.am = v !== null; c.a = v ?? (Math.round(cornerAngle(room, room.walls.indexOf(c)) / 90) * 90 || 90); return; }
  if (to.id !== 'wall') { o[to.k] = v; if (o.ap) { o.ap = o.ap.replace(to.k, ''); if (!o.ap) delete o.ap; } return; }
  keep(room, () => {
    if (to.k !== 'H') { w[to.k] = v; if (to.k === 'len' && v) w.dl = v; return; }
    // висота спільна для кімнати; інша висота на іншій стіні — лише для цієї стіни
    if (!num(w.hl) && !num(w.hr) && (!num(room.h) || room.walls.length === 1 || to.rh)) { room.h = v; to.rh = 1; }
    else if (v !== room.h || num(w.hl) || num(w.hr)) w.hl = w.hr = v;
  });
}
// той самий предмет, але міряний від іншого кута чи від стелі
export function flip(room, w, it, k, side) {
  const s = k === 'x' ? 'xr' : 'yr'; if (it[s] === side) return;
  if (num(it[k])) { const r = resolve(room, w, it), full = k === 'x' ? wlen(w) : r.ceil; it[k] = Math.max(0, Math.round((full - it[k] - (toC(it) ? 0 : k === 'x' ? r.w : low(it) ? r.h : 0)) * 100) / 100); }
  it[s] = side;
}
// скільки мало б бути з другого боку: від стелі, коли міряно від підлоги, і навпаки
export function far(room, w, it, k) {
  if (!num(it[k])) return null; const r = resolve(room, w, it);
  return Math.round(((k === 'x' ? wlen(w) : r.ceil) - it[k] - (toC(it) ? 0 : k === 'x' ? r.w : low(it) ? r.h : 0)) * 100) / 100;
}
// що саме міряє стрілка: порівнюємо її кінці з кутами стіни й краями предметів
export function guess(room, w, map, a, b, asp) {
  let A = map.toWall(a), B = map.toWall(b), pa = a, pb = b;
  const v = Math.abs(B[1] - A[1]) > Math.abs(B[0] - A[0]), j = v ? 1 : 0; if (A[j] > B[j]) { [A, B] = [B, A]; [pa, pb] = [pb, pa]; }
  const mid = (A[1 - j] + B[1 - j]) / 2, lim = .035 * Math.max(asp, 1);
  const off = (P, p, e) => { const q = map.toPhoto(v ? [P[0], e] : [e, P[1]]); return Math.hypot((q[0] - p[0]) * asp, q[1] - p[1]); };
  const full = v ? hAt(room, w, mid) : wlen(w), c = [[{ id: 'wall', k: v ? 'H' : 'len' }, 0, full, 0]];
  w.items.forEach(it => {
    if (['plinth', 'beam'].includes(it.type)) return;
    const r = resolve(room, w, it), p = r.pts?.[0] || [r.x + r.w / 2, r.y + r.h / 2], ax = v ? 'y' : 'x', sz = v ? 'h' : 'w';
    if (r.draft.includes('x') || r.draft.includes('y')) return;
    const lo = toC(it) ? p[j] : r[ax], hi = toC(it) ? p[j] : r[ax] + r[sz], s0 = v ? r.x : r.y, s1 = s0 + (v ? r.w : r.h), far = Math.max(0, s0 - mid, mid - s1) / 1e5;
    if (has(it, ax)) c.push([{ id: it.id, k: ax, side: v ? 'F' : 'L' }, 0, v && !low(it) ? hi : lo, far], [{ id: it.id, k: ax, side: v ? 'C' : 'R' }, hi, full, far]);
    if (has(it, sz) && !toC(it)) c.push([{ id: it.id, k: sz }, lo, hi, far]);
  });
  const best = c.map(([to, x, y, far]) => { const p = off(A, pa, x), q = off(B, pb, y); return [Math.max(p, q) > lim || Math.abs(y - x) < 1 ? 9 : p + q + far * 5, to]; }).sort((x, y) => x[0] - y[0])[0];
  return best[0] < 9 ? best[1] : null;
}
// де намалювати стрілку, яку додаток ставить сам
export function place(room, w, map, to) {
  const it = find(w, to); if (!it || to.id === 'wall') return null;
  const r = resolve(room, w, it), p = r.pts?.[0], cx = p ? p[0] : r.x + r.w / 2, cy = p ? p[1] : r.y + r.h / 2, c = toC(it), R = it.xr === 'R', C = it.yr === 'C';
  const s = { x: [[R ? wlen(w) : 0, cy], [c ? cx : R ? r.x + r.w : r.x, cy]], y: [[cx, C ? r.ceil : 0], [cx, c ? cy : C || !low(it) ? r.y + r.h : r.y]], w: [[r.x, r.y + r.h * .88], [r.x + r.w, r.y + r.h * .88]], h: [[r.x + r.w * .88, r.y], [r.x + r.w * .88, r.y + r.h]] }[to.k];
  if (!s) return null;
  const [a, b] = s.map(map.toPhoto); let t0 = 0, t1 = 1; // кут за кадром — стрілка до краю фото
  for (const j of [0, 1]) { const d = b[j] - a[j]; if (Math.abs(d) < 1e-9) { if (a[j] < 0 || a[j] > 1) return null; continue; } const q = [-a[j] / d, (1 - a[j]) / d].sort((x, y) => x - y); t0 = Math.max(t0, q[0]); t1 = Math.min(t1, q[1]); }
  const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u = at(t0), z = at(t1);
  return t1 <= t0 || Math.hypot(u[0] - z[0], u[1] - z[1]) < .01 ? null : { x: u[0], y: u[1], x2: z[0], y2: z[1] };
}
export const fields = it => ['x', 'y', 'w', 'h', 'd'].filter(k => has(it, k));
