// Стільниця. Кожна частина — предмет «top» на своїй стіні; частини, що сходяться в куті, складають одну Г або П.
// Контур рахується перетином прямих у плані кімнати, тож криві кути виходять самі.
import { layout, resolve, wlen, wname, cornerAngle, newItem, newRoom, itemName, TYPES } from './geo.js';
const num = v => v !== null && v !== undefined && !Number.isNaN(v), r1 = v => Math.round(v * 10) / 10;
export const TOP_H = 870;

export const SHAPES = { one: ['Пряма', 'one', [0]], nish: ['У ніші між стінами', 'pp', [1]], gg: ['Г-подібна', 'gg', [0, 1]], pp: ['П-подібна', 'pp', [0, 1, 2]] };
// x — до центру, для вирізу від стіни до краю; y — від переднього краю або від стіни
export const CUTS = {
  sink: { n: 'Мийка', f: 'xywhr' }, hob: { n: 'Варильна', f: 'xywhr' }, tap: { n: 'Змішувач', dia: 35, yr: 'B', f: 'xyo' },
  hole: { n: 'Круглий отвір', dia: 60, yr: 'B', f: 'xyo' }, rect: { n: 'Інший отвір', f: 'xywhr' },
  // вирізи з краю: П — з будь-якого боку (side), Г — на куті (side = бік + торець)
  wall: { n: 'П-виріз', f: 'xywhr', edge: 1, side: 'B', yr: 'B' }, corner: { n: 'Г-виріз', f: 'whr', edge: 1, side: 'BL' },
};
export const newCut = type => { const t = CUTS[type]; return { type, x: null, xr: 'L', y: null, yr: t.yr || 'F', w: null, h: null, r: null, dia: t.dia ?? null, ...(t.side ? { side: t.side } : {}) }; };
export const SIDES = { B: 'Від стіни', F: 'Спереду', L: 'Лівий торець', R: 'Правий торець', BL: 'Лівий біля стіни', BR: 'Правий біля стіни', FL: 'Лівий спереду', FR: 'Правий спереду' };
export const sideOf = c => c.side || CUTS[c.type]?.side || '';
// які поля потрібні саме цьому вирізу
export const cutF = c => c.type !== 'wall' ? (CUTS[c.type] || CUTS.rect).f : 'LR'.includes(sideOf(c)) ? 'ywhr' : 'xwhr';
// торець є лише там, де немає сусідньої частини; кут біля стіни є завжди
export const sidesFor = (c, first, last) => (c.type === 'corner' ? ['BL', 'BR', 'FL', 'FR'] : ['B', 'F', 'L', 'R']).filter(s => s === 'BL' || s === 'BR' || !(s.endsWith('L') && !first) && !(s.endsWith('R') && !last));
export const cutName = c => (CUTS[c.type] || CUTS.rect).n;

// нове приміщення лише заради стільниці: стелю й порожні стіни не питаємо
export function topRoom(shape, name) {
  const [, preset, on] = SHAPES[shape], r = newRoom(preset, name); r.only = 1; if (shape === 'pp') r.join = 'b';
  ({ pp: [1800, 2800, 1800], nish: [700, 2000, 700] }[shape] || []).forEach((l, i) => { r.walls[i].dl = l; });
  on.forEach((i, k) => r.walls[i].items.push({ ...newItem('top'), x: 0, xr: on.length > 1 && !k ? 'R' : 'L' }));
  return r;
}
// у такому приміщенні стіна не коротша за стільницю
export function fitWalls(room) {
  if (room.only) room.walls.forEach(w => { const t = w.items.find(i => i.type === 'top' && num(i.w)); if (t && !num(w.len)) w.dl = Math.max(1, t.w + (t.x || 0)); });
}

const legs = (room, i) => room.walls[i].items.filter(t => t.type === 'top').map(it => ({ it, i, w: room.walls[i], r: resolve(room, room.walls[i], it), L: wlen(room.walls[i]) }));
const next = (room, i, d) => { const n = room.walls.length, j = i + d; return room.closed ? (j + n) % n : j >= 0 && j < n ? j : -1; };
// кут, у який упирається частина: d = 1 правий, −1 лівий
export const touch = (room, g, d) => (d > 0 ? g.r.x + g.r.w >= g.L - 1 : g.r.x <= 1) && next(room, g.i, d) >= 0;
export function topGroup(room, it) {
  const s = room.walls.findIndex(w => w.items.includes(it)); if (s < 0) return [];
  const out = [legs(room, s).find(g => g.it === it)];
  for (const d of [-1, 1]) for (;;) {
    const g = d < 0 ? out[0] : out[out.length - 1]; if (!touch(room, g, d)) break;
    const j = next(room, g.i, d); if (out.some(o => o.i === j)) break;
    const o = legs(room, j).find(q => touch(room, q, -d)); if (!o) break;
    d < 0 ? out.unshift(o) : out.push(o);
  }
  return out;
}
export function topGroups(room) {
  const seen = new Set(), out = [];
  room.walls.forEach(w => w.items.forEach(it => { if (it.type !== 'top' || seen.has(it)) return; const g = topGroup(room, it); g.forEach(q => seen.add(q.it)); out.push(g); }));
  return out;
}

const line = (p, h) => ({ p, u: [Math.cos(h), Math.sin(h)] });
const meet = (a, b) => { const d = a.u[0] * b.u[1] - a.u[1] * b.u[0]; if (Math.abs(d) < 1e-6) return null; const x = b.p[0] - a.p[0], y = b.p[1] - a.p[1], t = (x * b.u[1] - y * b.u[0]) / d; return [a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t]; };
const cut2 = (a, b, c, d) => { const u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], k = u[0] * v[1] - u[1] * v[0]; if (Math.abs(k) < 1e-9) return null; const x = c[0] - a[0], y = c[1] - a[1], t = (x * v[1] - y * v[0]) / k, s = (x * u[1] - y * u[0]) / k; return t >= 0 && t < 1 && s >= 0 && s < 1 ? { t, s, p: [a[0] + u[0] * t, a[1] + u[1] * t] } : null; };
export const inside = (q, p) => { let c = false; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }); return c; };
const dist = (q, p) => Math.min(...q.map((a, i) => { const b = q[(i + 1) % q.length], u = [b[0] - a[0], b[1] - a[1]], l = u[0] ** 2 + u[1] ** 2 || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / l)); return Math.hypot(p[0] - a[0] - u[0] * t, p[1] - a[1] - u[1] * t); }));
// відкусити від контуру P чотирикутник Q, що заходить із краю; null — не перетинає край рівно двічі
export function bite(P, Q, r = 0) {
  const hit = [];
  P.forEach((a, i) => { const e = []; Q.forEach((c, j) => { const k = cut2(a, P[(i + 1) % P.length], c, Q[(j + 1) % 4]); if (k) e.push({ i, j, ...k }); }); hit.push(...e.sort((x, y) => x.t - y.t)); });
  if (hit.length !== 2) return null;
  // out — де контур виходить із Q назовні
  let [a, b] = hit; const m = P[(a.i + 1) % P.length], first = b.i === a.i ? [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2] : [(a.p[0] + m[0]) / 2, (a.p[1] + m[1]) / 2];
  const [out, into] = inside(Q, first) ? [b, a] : [a, b], keep = [];
  for (let k = (out.i + 1) % P.length, n = 0; n < P.length; k = (k + 1) % P.length, n++) { if (!inside(Q, P[k])) keep.push(P[k]); if (k === into.i) break; }
  const way = d => { const v = []; for (let k = d > 0 ? (into.j + 1) % 4 : into.j, n = 0; n < 4; n++, k = (k + d + 4) % 4) { v.push(Q[k]); if (d > 0 ? k === out.j : k === (out.j + 1) % 4) break; } return into.j === out.j ? [] : v; };
  const w = [way(1), way(-1)].find(v => v.length && v.every(p => inside(P, p))) || [], rw = r > 0 ? w.map(p => [p[0], p[1], r]) : w;
  return [out.p, ...keep, into.p, ...rw].filter((p, i, l) => { const q = l[(i + 1) % l.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .05; });
}

export function topGeo(room, group) {
  const lay = layout(room), R = Math.PI / 180, one = room.join === 'one', odd = room.join === 'b' ? 1 : 0, msg = [];
  const add = (k, t, i) => msg.push({ k, t, wall: i });
  const G = group.map((g, k) => {
    const s = lay.segs[g.i], h = s.h * R, u = [Math.cos(h), Math.sin(h)], at = (x, y) => [s.p[0] + u[0] * x - u[1] * y, s.p[1] + u[1] * x + u[0] * y];
    const xs = g.r.x, xe = xs + g.r.w, d = num(g.it.d) ? g.it.d : 600, dr = num(g.it.dr) ? g.it.dr : d, D = x => d + (dr - d) * (x - xs) / (xe - xs || 1);
    const a = at(xs, d), b = at(xe, dr);
    return { ...g, k, n: wname(g.i), deg: s.h, h, at, xs, xe, d, dr, D, B: line(at(0, 0), h), F: line(a, Math.atan2(b[1] - a[1], b[0] - a[0])), top: num(g.it.y) ? g.r.y + g.r.h : TOP_H };
  });
  // торець: упирається в сусідню стіну — іде по ній, інакше прямо
  const ang = (g, d) => cornerAngle(room, d > 0 ? g.i : next(room, g.i, -1));
  const end = (g, d) => {
    if (touch(room, g, d) && ang(g, d) < 179) { const s = lay.segs[next(room, g.i, d)]; return line(s.p, s.h * R); }
    return line(g.at(d > 0 ? g.xe : g.xs, 0), g.h + Math.PI / 2);
  };
  const last = G.length - 1, thr = k => k % 2 === odd, inner = k => ang(G[k], 1) < 180, side = (g, d) => {
    const o = G[g.k + d]; if (!o) return end(g, d);
    return thr(g.k) === inner(Math.min(g.k, o.k)) ? o.B : o.F;
  };
  let P = [];
  const mk = (l, n, pts) => P.push({ legs: l, n, pts, bad: pts.some(p => !p) || !pts.length });
  if (one || !last) mk(G.map(g => g.k), G.map(g => g.n).join('–'), [...G.map((g, k) => meet(g.B, k ? G[k - 1].B : end(g, -1))), meet(G[last].B, end(G[last], 1)), meet(G[last].F, end(G[last], 1)), ...G.map((g, k) => meet(g.F, k ? G[k - 1].F : end(g, -1))).reverse()]);
  else G.forEach(g => { const l = side(g, -1), r = side(g, 1); mk([g.k], g.n, [meet(g.B, l), meet(g.B, r), meet(g.F, r), meet(g.F, l)]); });
  P.forEach(p => { if (p.bad) { add('e', 'Стільниця: контур не виходить, перевір кути', G[p.legs[0]].i); p.pts = p.pts.filter(Boolean); } });
  for (let k = 0; k < last; k++) if (!inner(k)) add('w', `Стільниця обходить виступ ${G[k].n}–${G[k + 1].n}: звір стик сам`, G[k].i);
  // незаміряні кути, у які впирається стільниця
  const seen = new Set();
  G.forEach(g => [-1, 1].forEach(d => { if (!touch(room, g, d)) return; const j = d > 0 ? g.i : next(room, g.i, -1), w = room.walls[j], a = cornerAngle(room, j); if (seen.has(j) || w.am || Math.abs(a / 90 - Math.round(a / 90)) > 1e-4) return; seen.add(j); add('w', `Кут ${wname(j)}–${wname((j + 1) % room.walls.length)} не заміряно, стільниця рахується на ${Math.round(a)}°`, j); }));

  const cuts = [], notch = [];
  G.forEach(g => {
    const nm = `Стільниця ${g.n}`, low = g.top - g.r.h;
    if (!num(g.it.y) && !g.k && !room.only) add('w', `Стільниця: висота не заміряна, рахую ${TOP_H}`, g.i);
    if (!num(g.it.d)) add('e', `${nm}: ширина не заміряна`, g.i);
    const wallCut = (n, a, b, e, own) => { const f = [a <= g.xs + 1 ? 60 : 0, b >= g.xe - 1 ? 60 : 0]; notch.push({ g, n, own, a, b, e, q: [g.at(a - f[0], -60), g.at(b + f[1], -60), g.at(b + f[1], e), g.at(a - f[0], e)] }); };
    g.w.items.forEach(it => {
      if (['top', 'apron', 'plinth'].includes(it.type)) return;
      const r = resolve(room, g.w, it), z = it.type === 'window' ? it.d || 0 : r.z; if (r.draft.includes('x') || r.x >= g.xe - 1 || r.x + r.w <= g.xs + 1) return;
      if (r.kind === 'cut') { if (it.type !== 'niche' && r.y < g.top - 1 && r.y + r.h > low) add('w', `${nm} перекриває «${itemName(it)}» на ${r1(g.top - r.y)} мм`, g.i); return; }
      if (r.kind === 'point' || r.y >= g.top - 1 || r.y + r.h <= low + 1 || z >= Math.max(g.d, g.dr)) return;
      if (it.type === 'column' || it.type === 'pipe') wallCut(itemName(it), r.x, r.x + r.w, r.z + r.d);
      else add('w', `${nm} проходить крізь «${itemName(it)}», виріз не зроблено`, g.i);
    });
    (g.it.cuts || []).forEach((c, j) => {
      const t = CUTS[c.type] || CUTS.rect, need = [...cutF(c)].filter(k => k !== 'r').some(k => !num(c[k === 'o' ? 'dia' : k])), base = { g, j, c, n: cutName(c), draft: need };
      if (need) add('e', `${nm}, ${base.n.toLowerCase()}: не всі розміри`, g.i);
      const x = num(c.x) ? (c.xr === 'R' ? g.xe - c.x : g.xs + c.x) : (g.xs + g.xe) / 2;
      if (t.edge) {
        const w = c.w || 100, e = c.h || 100, s = sideOf(c), first = !g.k, fin = g.k === last, O = 60, X = (d, y) => { const l = side(g, d), m = l && meet(line(g.at(0, y), g.h), l), a0 = g.at(0, 0); return m ? (m[0] - a0[0]) * Math.cos(g.h) + (m[1] - a0[1]) * Math.sin(g.h) : d > 0 ? g.xe : g.xs; };
        if (!sidesFor(c, first, fin).includes(s)) { add('e', `${nm}, ${base.n.toLowerCase()}: тут стик, вибери інший бік`, g.i); cuts.push({ ...base, edge: 1, out: 1, x0: g.xs, x1: g.xs + w, y0: 0, y1: e, s }); return; }
        let v, a, b, y0, y1; // v — чотирикутник у осях стіни, назовні з запасом
        if (c.type === 'corner') {
          const d = s[1] === 'R' ? 1 : -1, B = s[0] === 'B', E = d > 0 ? g.xe : g.xs, near = y => (first && d < 0) || (fin && d > 0) ? X(d, y) : E;
          const D1 = B ? 0 : g.D(E), ya = B ? -O : D1 - e, yb = B ? e : D1 + O; y0 = B ? 0 : ya; y1 = B ? e : D1;
          const i0 = near(B ? 0 : D1) - d * w; v = [[near(ya) + d * O, ya], [i0, ya], [i0, yb], [near(yb) + d * O, yb]]; a = Math.min(i0, near(y0)); b = Math.max(i0, near(y0));
        } else if (s === 'L' || s === 'R') {
          const d = s === 'R' ? 1 : -1, W = d > 0 ? g.dr : g.d, y = num(c.y) ? c.y : (W - w) / 2; y0 = c.yr === 'F' ? W - y - w : y; y1 = y0 + w; if (y0 < 1 || y1 > W - 1) add('e', `${nm}, ${base.n.toLowerCase()}: виходить на кут, бери Г-виріз`, g.i);
          v = [[X(d, y0) + d * O, y0], [X(d, y0) - d * e, y0], [X(d, y1) - d * e, y1], [X(d, y1) + d * O, y1]]; a = Math.min(X(d, y0), v[1][0]); b = Math.max(X(d, y0), v[1][0]);
        } else {
          a = c.xr === 'R' ? x - w : x; b = a + w; const f = [a <= g.xs + 1 ? O : 0, b >= g.xe - 1 ? O : 0], F = s === 'F'; y0 = F ? g.D((a + b) / 2) - e : 0; y1 = y0 + e;
          v = F ? [[a - f[0], g.D(a) - e], [b + f[1], g.D(b) - e], [b + f[1], g.D(b) + O], [a - f[0], g.D(a) + O]] : [[a - f[0], -O], [b + f[1], -O], [b + f[1], e], [a - f[0], e]];
        }
        const r = Math.min(c.r || 0, e, c.type === 'corner' ? w : w / 2);
        cuts.push({ ...base, edge: 1, s, x: 'LR'.includes(s) || c.type === 'corner' ? null : x, x0: a, x1: b, y0, y1, r });
        if (!need) notch.push({ g, n: base.n, own: 1, r, q: v.map(p => g.at(...p)) });
        return;
      }
      const D = g.D(x);
      if (t.f.includes('o')) { const y = num(c.y) ? (c.yr === 'B' ? c.y : D - c.y) : 60; cuts.push({ ...base, x, y, dia: c.dia || 35, p: g.at(x, y) }); return; }
      const w = c.w || 500, h = c.h || 400, y0 = c.yr === 'B' ? c.y ?? 60 : D - (c.y ?? 60) - h;
      cuts.push({ ...base, x, x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + h, r: Math.min(c.r || 0, w / 2, h / 2), q: [[x - w / 2, y0], [x + w / 2, y0], [x + w / 2, y0 + h], [x - w / 2, y0 + h]].map(p => g.at(...p)) });
    });
  });
  notch.forEach(n => {
    let ok = 0; P.forEach(p => { const q = bite(p.pts, n.q, n.r); if (q) { p.pts = q; ok = 1; } });
    if (!ok) add(n.own ? 'e' : 'w', `Стільниця ${n.g.n}: виріз «${n.n}» не вийшов, перевір розміри`, n.g.i); else if (!n.own) add('w', `Стільниця ${n.g.n}: під «${n.n}» зроблено виріз ${r1(n.b - n.a)}×${r1(n.e)} впритул, без зазору`, n.g.i);
  });
  P.forEach(p => { p.cuts = []; });
  cuts.forEach(c => {
    if (c.draft || c.edge) return;
    const m = c.p || c.g.at(c.x, (c.y0 + c.y1) / 2), p = P.find(z => inside(z.pts, m)), pts = c.p ? [c.p] : c.q, own = p && pts.every(z => inside(p.pts, z)), k = own ? Math.min(...pts.map(z => dist(p.pts, z))) - (c.dia || 0) / 2 : -1;
    const t = `Стільниця ${c.g.n}, ${c.n.toLowerCase()}: `;
    if (k <= 0) { c.out = 1; add('e', t + (P.some(z => pts.some(q => inside(z.pts, q))) ? 'виходить за край або на стик' : 'поза стільницею'), c.g.i); return; }
    if (k < 40 && !c.p) add('w', t + `до краю лишається ${r1(k)} мм`, c.g.i);
    p.cuts.push(c);
  });
  P.forEach(p => {
    const g = G[p.legs[0]], c = Math.cos(g.h), s = Math.sin(g.h), X = p.pts.map(q => q[0] * c + q[1] * s), Y = p.pts.map(q => q[1] * c - q[0] * s);
    p.g = g; p.len = r1(Math.max(...X) - Math.min(...X)); p.wid = r1(Math.max(...Y) - Math.min(...Y));
  });
  return { G, P, cuts, notch, msg };
}
export const topCheck = room => topGroups(room).flatMap(g => topGeo(room, g).msg);
// деталі для БАЗИСу в координатах плану
export function topExport(room, F) {
  const R = v => Math.round(v * 100) / 100, p2 = p => p.map(R);
  return topGroups(room).flatMap(g => { const T = topGeo(room, g); return T.P.filter(p => !p.bad).map(p => ({
    name: 'Стільниця ' + p.n, y: R(p.g.top - p.g.r.h - F), t: p.g.r.h, a: R(p.g.deg), o: p2(p.g.at(0, 0)), pts: p.pts.map(p2),
    cuts: p.cuts.map(c => c.p ? { name: c.n, c: p2(c.p), dia: c.dia } : { name: c.n, pts: c.q.map(p2), r: R(c.r) }) })); });
}
