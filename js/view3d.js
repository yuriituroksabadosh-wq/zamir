// 3D кімнати із заміру: власний маленький WebGL без бібліотек, щоб працювало без інтернету.
import { layout, wlen, hAt, wname, floorT, resolve, exportItems } from './geo.js';
import { topGroups, topGeo } from './top.js';
import * as M from './mods.js';
import { plan, shape, runPath, RGB, MED } from './comm.js';
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const MAT = { body: '#efe7d8', back: '#ddd2bd', front: '#8fa398', plinth: '#4a4239', top: '#b98d5a', steel: '#b9bec2', dark: '#24211e', handle: '#3a332a', white: '#fafaf7', glass: '#a9cbd6', mirror: '#c9dde4', floor: '#d9c7a6', wall: '#f7f2e8', edge: '#4a4239', sel: '#c9a46a', bad: '#d2564a' };
const C = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [k, hex(v)]));

// трикутники багатокутника (вухами), бо підлога й стільниця бувають Г- і П-подібні
export function earcut(p) {
  const n = p.length, idx = [...p.keys()], out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (p.reduce((s, a, i) => { const b = p[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0) idx.reverse();
  for (let guard = n * n; idx.length > 3 && guard--;) {
    let hit = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length]; if (cr(p[a], p[b], p[c]) <= 1e-6) continue;
      if (idx.some(k => k !== a && k !== b && k !== c && cr(p[a], p[b], p[k]) >= 0 && cr(p[b], p[c], p[k]) >= 0 && cr(p[c], p[a], p[k]) >= 0)) continue;
      out.push([a, b, c]); idx.splice(i, 1); hit = true; break;
    }
    if (!hit) idx.splice(0, 1); // вироджений шматок
  }
  if (idx.length === 3) out.push(idx.slice());
  return out;
}

// ---------- сцена: набір трикутників і ребер; wall — номер стіни, яку ховаємо, коли дивимось їй у спину
function mesh() {
  const g = new Map(), get = k => { if (!g.has(k)) g.set(k, { t: [], l: [] }); return g.get(k); };
  const tri = (k, a, b, c, col, al = 1) => { const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const p of [a, b, c]) get(k).t.push(...p, n[0] / l, n[1] / l, n[2] / l, ...col, al); };
  const quad = (k, a, b, c, d, col, al) => { tri(k, a, b, c, col, al); tri(k, a, c, d, col, al); };
  const line = (k, a, b, col = C.edge) => { for (const p of [a, b]) get(k).l.push(...p, 0, 0, 0, ...col, 1); };
  const prism = (k, poly, y0, y1, col, { al = 1, edge = true } = {}) => {
    const A = poly.map(p => [p[0], y0, p[1]]), B = poly.map(p => [p[0], y1, p[1]]);
    earcut(poly).forEach(([a, b, c]) => { tri(k, B[a], B[b], B[c], col, al); tri(k, A[a], A[b], A[c], col, al); });
    poly.forEach((_, i) => { const j = (i + 1) % poly.length; quad(k, A[i], A[j], B[j], B[i], col, al); if (edge) { line(k, A[i], A[j]); line(k, B[i], B[j]); if (poly.length < 12) line(k, A[i], B[i]); } });
  };
  return { g, tri, quad, line, prism };
}
export function floorPoly(room, lay = layout(room)) {
  const n = room.walls.length; if (room.closed) return lay.pts.slice(0, n);
  const a = lay.segs[0], b = lay.segs[n - 1], z = Math.max(1800, ...M.mods(room).map(q => q.d + 800)); if (n === 1) return [a.p, a.q, M.local(a, a.L, z), M.local(a, 0, z)];
  if (n === 2) return [a.p, a.q, b.q, [a.p[0] + b.q[0] - a.q[0], a.p[1] + b.q[1] - a.q[1]]];
  return lay.pts;
}
export function build(room, { sel = '', fronts = true, bad = new Set() } = {}) {
  const S = mesh(), lay = layout(room), F = floorT(room), fl = floorPoly(room, lay);
  earcut(fl).forEach(t => S.tri('floor', ...t.map(i => [fl[i][0], 0, fl[i][1]]), C.floor));
  const bx = (k, s, b, col, o) => S.prism(k, [[b[0], b[2]], [b[3], b[2]], [b[3], b[5]], [b[0], b[5]]].map(p => M.local(s, ...p)), b[1], b[4], col, o);
  room.walls.forEach((w, i) => {
    const s = lay.segs[i], k = 'w' + i, L = s.L, H = x => hAt(room, w, x) - F, P = (x, y, z = 0) => { const q = M.local(s, x, z); return [q[0], y, q[1]]; };
    const cuts = w.items.map(it => ({ it, r: M.itemBox(room, w, it) })).filter(({ r }) => r.kind === 'cut').map(({ it, r }) => ({ it, x0: Math.max(0, r.x), x1: Math.min(L, r.x + r.w), y0: Math.max(0, r.y), y1: r.y + r.h, d: it.type === 'niche' ? r.d || 100 : s.t })).filter(c => c.x1 > c.x0 && c.y1 > c.y0);
    // стіна смугами між краями прорізів
    const X = [...new Set([0, L, ...cuts.flatMap(c => [c.x0, c.x1])])].sort((a, b) => a - b);
    for (let j = 0; j < X.length - 1; j++) {
      const a = X[j], b = X[j + 1], m = (a + b) / 2, hs = cuts.filter(c => c.x0 < m && c.x1 > m).sort((p, q) => p.y0 - q.y0); let y = 0;
      hs.forEach(c => { if (c.y0 > y) S.quad(k, P(a, y), P(b, y), P(b, c.y0), P(a, c.y0), C.wall); y = Math.max(y, c.y1); });
      if (Math.min(H(a), H(b)) > y) S.quad(k, P(a, y), P(b, y), P(b, H(b)), P(a, H(a)), C.wall);
    }
    [[P(0, 0), P(L, 0)], [P(0, H(0)), P(L, H(L))], [P(0, 0), P(0, H(0))], [P(L, 0), P(L, H(L))]].forEach(e => S.line(k, ...e));
    cuts.forEach(c => {
      const q = [[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]], col = hex('#e4dac6'), bk = (z, cl, al) => S.quad(k, ...q.map(p => P(p[0], p[1], z)), cl, al);
      q.forEach((p, j) => { const n = q[(j + 1) % 4]; S.quad(k, P(...p), P(...n), P(n[0], n[1], -c.d), P(p[0], p[1], -c.d), col); S.line(k, P(...p), P(...n)); });
      if (c.it.type === 'window') { bk(-c.d * .7, hex('#bfe0ee')); const m = (c.x0 + c.x1) / 2, f = (a, b) => S.line(k, P(a[0], a[1], -c.d * .65), P(b[0], b[1], -c.d * .65)); f([m, c.y0], [m, c.y1]); if (c.it.d) bx(k, s, [c.x0 - 30, c.y0 - 30, 0, c.x1 + 30, c.y0, c.it.d], C.white); }
      else if (c.it.type === 'door') { bk(-c.d * .5, hex('#c8a878')); bx(k, s, [c.x1 - 90, 950, -c.d * .5, c.x1 - 60, 1080, -c.d * .5 + 40], C.handle); } else if (c.it.type === 'niche') bk(-c.d, C.back);
    });
  });
  topGroups(room).forEach(g => topGeo(room, g).P.forEach(p => { if (!p.bad) S.prism('m', p.pts, p.g.top - p.g.r.h - F, p.g.top - F, C.top); }));
  M.counters(room).forEach(c => bx('m', lay.segs[c.i], [c.x0, c.y, 0, c.x1, c.y + M.TOP_T, c.d], C.top));
  M.mods(room).forEach(q => {
    const s = lay.segs[q.i], on = q.m.id === sel, er = bad.has(q.m.id);
    M.build(room, q, lay).forEach(p => { if (p.f && !fronts) return; const gl = p.c === 'glass' && p.f; let c = C[p.c] || C.body; if (p.f && p.c !== 'handle') c = er ? C.bad : on ? C.sel : c; else if (on && !fronts && p.c === 'body') c = C.sel; bx(gl ? 'glass' : 'm', s, p.b, c, { al: gl ? .45 : 1 }); });
  });
  return S.g;
}

// ---------- комунікації: справжні моделі з бази на тих самих місцях, куди їх ставить імпорт у БАЗИС
// світло для дрібних деталей: лице найясніше, скоси й боки темніші
const glow = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return .7 + .3 * Math.abs(z) / l + .17 * Math.abs(y) / l; };
export function buildComm(room) {
  const g = new Map(), get = k => { if (!g.has(k)) g.set(k, { t: [], l: [] }); return g.get(k); }, lay = layout(room);
  room.walls.forEach((w, i) => {
    const s = lay.segs[i], P = (x, y, z) => { const q = M.local(s, x, z); return [q[0], y, q[1]]; };
    const put = (a, p, c, k) => a.push(p[0], p[1], p[2], 0, 0, 0, Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k), 1);
    const tri = (G, a, b, c, col) => { const u = b.map((v, j) => v - a[j]), v = c.map((z, j) => z - a[j]), k = glow(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); for (const p of [a, b, c]) put(G.t, P(...p), col, k); };
    const line = (G, a, b, col) => { put(G.l, P(...a), col, 1); put(G.l, P(...b), col, 1); };
    const box = (G, [x0, y0, x1, y1], z0, z1, col) => { const V = [0, 1, 2, 3, 4, 5, 6, 7].map(j => [j & 1 ? x1 : x0, j & 2 ? y1 : y0, j & 4 ? z1 : z0]), e = col.map(v => v * .62); [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]].forEach(f => { tri(G, V[f[0]], V[f[1]], V[f[2]], col); tri(G, V[f[0]], V[f[2]], V[f[3]], col); }); [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(f => line(G, V[f[0]], V[f[1]], e)); };
    // труба вздовж ламаної, гладка: колір іде по колу плавно
    const tube = (G, path, r, col, N = 14) => {
      const U = path.map((p, j) => { const a = path[Math.max(0, j - 1)], b = path[Math.min(path.length - 1, j + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map(v => v / l); });
      const ring = path.map((p, j) => { const t = U[j], e1 = Math.abs(t[2]) > .9 ? [1, 0, 0] : [-t[1], t[0], 0], l = Math.hypot(...e1), a = e1.map(v => v / l), b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]]; return Array.from({ length: N }, (_, n) => { const q = n * 2 * Math.PI / N, v = a.map((x, h) => x * Math.cos(q) + b[h] * Math.sin(q)); return { p: P(p[0] + v[0] * r, p[1] + v[1] * r, p[2] + v[2] * r), k: .62 + .42 * Math.max(0, v[2] * .75 + v[1] * .5 + v[0] * .25) }; }); });
      for (let j = 0; j < ring.length - 1; j++) for (let n = 0; n < N; n++) { const a = ring[j][n], b = ring[j][(n + 1) % N], c = ring[j + 1][(n + 1) % N], d = ring[j + 1][n]; for (const q of [a, b, c, a, c, d]) put(G.t, q.p, col, q.k); }
      for (const j of [0, ring.length - 1]) { const c = P(...path[j]); for (let n = 0; n < N; n++) { put(G.t, c, col, .8); put(G.t, ring[j][n].p, col, .8); put(G.t, ring[j][(n + 1) % N].p, col, .8); } }
    };
    const disc = (G, q, col) => { const [x, y, r, r2] = q.r, N = 24, at = (n, R, z) => [x + R * Math.cos(n * 2 * Math.PI / N), y + R * Math.sin(n * 2 * Math.PI / N), z], z1 = q.k + q.t; for (let n = 0; n < N; n++) { const A = R => at(n, R, z1), B = R => at(n + 1, R, z1); if (r2) { tri(G, A(r), B(r), B(r2), col); tri(G, A(r), B(r2), A(r2), col); tri(G, A(r2), B(r2), at(n + 1, r2, q.k), col); tri(G, A(r2), at(n + 1, r2, q.k), at(n, r2, q.k), col); } else tri(G, [x, y, z1], A(r), B(r), col); tri(G, A(r), B(r), at(n + 1, r, q.k), col); tri(G, A(r), at(n + 1, r, q.k), at(n, r, q.k), col); } };
    exportItems(room, w).forEach((it, n) => {
      const src = w.items.filter(t => t.type !== 'top')[n], p = plan(it); if (p.as === 'cut' || resolve(room, w, src).draft.includes('x')) return;
      const G = get(it.kind === 'point' ? 'w' + i : 'm'), col = (RGB[it.type] || RGB.other).map(v => v / 255), one = q => q.r ? disc(G, q, q.c.map(v => v / 255)) : box(G, q.b, q.k, q.k + q.t, q.c.map(v => v / 255));
      if (p.as === 'run') { const o = runPath(it.pts, it.dia).map(q => [q[0], q[1], it.z + it.dia / 2]); if (o.length) tube(G, o, it.dia / 2, (MED[it.med] || MED.other).map(v => v / 255)); return; }
      if (p.as === 'model') {
        if (p.hole) one(p.hole); const X = p.ax;
        p.at.forEach(o => shape(p.k).forEach(q => { const at = j => { const a = q.v[j * 3] / 10, b = q.v[j * 3 + 1] / 10, c = q.v[j * 3 + 2] / 10; return [0, 1, 2].map(h => o[h] + X[0][h] * a + X[1][h] * b + X[2][h] * c); }, e = q.c.map(v => v * .66); for (let j = 0; j < q.f.length; j += 3) tri(G, at(q.f[j]), at(q.f[j + 1]), at(q.f[j + 2]), q.c); for (let j = 0; j < q.e.length; j += 2) line(G, at(q.e[j]), at(q.e[j + 1]), e); })); return;
      }
      if (p.as === 'kit') { p.q.forEach(one); return; }
      if (it.kind === 'box' && it.round) { const c = [it.x + it.w / 2, it.z + it.w / 2]; tube(G, [[c[0], it.y, c[1]], [c[0], it.y + it.h, c[1]]], it.w / 2, col, 20); return; }
      if (it.round) disc(G, { r: [it.x + it.w / 2, it.y + it.h / 2, it.w / 2], k: it.z || 0, t: Math.max(it.d, 5) }, col); else box(G, [it.x, it.y, it.x + it.w, it.y + it.h], it.z || 0, (it.z || 0) + Math.max(it.d, 1), col);
    });
  });
  return g;
}

// ---------- матриці
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const FOV = 42 * Math.PI / 180;
const VS = 'attribute vec3 p;attribute vec3 n;attribute vec4 c;uniform mat4 m;uniform float e;varying vec4 v;void main(){gl_Position=m*vec4(p,1.);gl_Position.z-=e*gl_Position.w;v=c;}';
// світло рахуємо на процесорі: нормаль дивиться в обидва боки, тому тінь залежить лише від напряму грані
const shade = n => { const y = Math.abs(n[1]), x = Math.abs(n[0]); return .84 + .16 * y + .08 * (1 - y) * x; };
const FS = 'precision mediump float;varying vec4 v;void main(){gl_FragColor=v;}';

export function create(h) {
  const el = document.createElement('div'); el.className = 'v3'; el.innerHTML = '<canvas class="gl" role="img" aria-label="3D огляд кімнати"></canvas><canvas class="ov" aria-hidden="true"></canvas>';
  const cv = el.firstChild, ov = el.lastChild; let gl = null, prog, loc, buf = [], com = [], cKey = '', room = null, opt = {}, lay = null, all = [], cam = { yaw: .5, pitch: .5, dist: 6000, at: [0, 1000, 0] }, W = 1, H = 1, raf = 0, mat = null, eye = [0, 0, 0], ax = null;
  const init = () => {
    gl = cv.getContext('webgl', { antialias: true, alpha: false }); if (!gl) return false;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    com = []; cKey = '';
    loc = { p: gl.getAttribLocation(prog, 'p'), c: gl.getAttribLocation(prog, 'c'), m: gl.getUniformLocation(prog, 'm'), e: gl.getUniformLocation(prog, 'e') }; buf = []; return true;
  };
  const ok = init();
  // телефон може забрати відеопам'ять, поки додаток у фоні
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { init(); if (room) set(room, opt); });
  const pack = a => { const o = new Float32Array(a.length / 10 * 7); for (let i = 0, j = 0; i < a.length; i += 10, j += 7) { const k = a[i + 3] || a[i + 4] || a[i + 5] ? shade([a[i + 3], a[i + 4], a[i + 5]]) : 1; o[j] = a[i] / 1000; o[j + 1] = a[i + 1] / 1000; o[j + 2] = a[i + 2] / 1000; o[j + 3] = a[i + 6] * k; o[j + 4] = a[i + 7] * k; o[j + 5] = a[i + 8] * k; o[j + 6] = a[i + 9]; } return o; };
  const up = a => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, pack(a), gl.STATIC_DRAW); return { b, n: a.length / 10 }; };
  function set(r, o = {}) {
    room = r; opt = o; lay = layout(r); all = M.mods(r); if (!gl) return;
    buf.forEach(x => { gl.deleteBuffer(x.t.b); gl.deleteBuffer(x.l.b); }); buf = [...build(r, o)].map(([k, v]) => ({ k, t: up(v.t), l: up(v.l) })).sort((a, b) => (a.k === 'glass') - (b.k === 'glass'));
    // моделі комунікацій важкі: перебудовуємо, лише коли змінилась сама кімната, а не модулі
    const key = JSON.stringify([r.h, r.fl, r.closed, r.diag, r.walls.map(({ mods, ...w }) => w)]); if (key !== cKey) { cKey = key; com.forEach(x => { gl.deleteBuffer(x.t.b); gl.deleteBuffer(x.l.b); }); com = [...buildComm(r)].map(([k, v]) => ({ k, t: up(v.t), l: up(v.l) })); } draw();
  }
  function bounds() { const p = floorPoly(room, lay), x = p.map(a => a[0]), z = p.map(a => a[1]); return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]; }
  // вигляди: кут кімнати, прямо на стіну, зверху
  function look(how, i = 0) {
    const [x0, x1, z0, z1] = bounds(), R = Math.hypot(x1 - x0, z1 - z0), s = lay.segs[i] || lay.segs[0], asp = W / H, top = Math.max(s.hl, s.hr), fit = (w, h) => Math.max(h, w / asp) / 2 / Math.tan(FOV / 2);
    if (how === 'top') cam = { yaw: 0, pitch: Math.PI / 2 - .001, dist: fit(x1 - x0 + 500, z1 - z0 + 500) + 2300, at: [(x0 + x1) / 2, 0, (z0 + z1) / 2] };
    else if (how === 'wall') { const c = M.local(s, s.L / 2, 300); cam = { yaw: Math.atan2(-s.s, s.c), pitch: .06, dist: fit(s.L + 300, top + 300) + 300, at: [c[0], top / 2, c[1]] }; }
    // з кута дивимось так, щоб було видно й сусідню стіну з модулями
    else { const n = room.walls.length, near = d => room.walls[room.closed ? (i + d + n) % n : i + d]?.mods?.length || 0, sg = near(1) > near(-1) ? -1 : 1; cam = { yaw: Math.atan2(-s.s, s.c) + .6 * sg, pitch: .5, dist: Math.max(R, 3200) * (asp < 1.2 ? 1.7 : 1.5), at: [(x0 + x1) / 2, 1150, (z0 + z1) / 2] }; }
    draw();
  }
  function size() { const r = el.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width)), q = Math.max(1, Math.round(r.height)); if (W === w && H === q && cv.width === Math.round(w * d)) return false; W = w; H = q; for (const c of [cv, ov]) { c.width = Math.round(w * d); c.height = Math.round(q * d); } return true; }
  function frame() {
    const { yaw, pitch, dist, at } = cam, f = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]; eye = at.map((v, i) => v - f[i] * dist);
    const x = unit([Math.cos(yaw), 0, -Math.sin(yaw)]), y = cross(x, f).map(v => v), e = eye.map(v => v / 1000), t = 1 / Math.tan(FOV / 2), n = .3, fa = 80; ax = { x, y, f };
    const V = new Float32Array([x[0], y[0], -f[0], 0, x[1], y[1], -f[1], 0, x[2], y[2], -f[2], 0, -dot(x, e), -dot(y, e), dot(f, e), 1]), Pm = new Float32Array([t / (W / H), 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); mat = mul(Pm, V);
  }
  const faces = i => { const s = lay.segs[i]; return M.toLocal(s, [eye[0], eye[2]])[1] > -1; }; // камера зсередини відносно стіни
  function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); }
  function paint() {
    if (!gl || !room || !el.isConnected) return; size(); frame();
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.93, .9, .84, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.useProgram(prog); gl.uniformMatrix4fv(loc.m, false, mat);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const go = (v, mode, e) => { if (!v.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, v.b); gl.enableVertexAttribArray(loc.p); gl.enableVertexAttribArray(loc.c); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(loc.c, 4, gl.FLOAT, false, 28, 12); gl.uniform1f(loc.e, e); gl.drawArrays(mode, 0, v.n); };
    [...com, ...buf].forEach(b => { if (b.k[0] === 'w' && !faces(+b.k.slice(1))) return; go(b.t, gl.TRIANGLES, 0); go(b.l, gl.LINES, .00007); });
    labels();
  }
  const proj = p => { const q = p.map(v => v / 1000), w = mat[3] * q[0] + mat[7] * q[1] + mat[11] * q[2] + mat[15]; return w <= .05 ? null : [((mat[0] * q[0] + mat[4] * q[1] + mat[8] * q[2] + mat[12]) / w + 1) / 2 * W, (1 - (mat[1] * q[0] + mat[5] * q[1] + mat[9] * q[2] + mat[13]) / w) / 2 * H]; };
  function labels() {
    const c = ov.getContext('2d'), d = cv.width / W; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; const used = [];
    const put = (p, t, bg, fg, n) => { if (!p) return; c.font = `700 ${n}px system-ui,Arial,sans-serif`; const w = c.measureText(t).width + 10, h = n + 7; p = [Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, p[0])), p[1]]; if (used.some(u => Math.abs(u[0] - p[0]) < (u[2] + w) / 2 && Math.abs(u[1] - p[1]) < (u[3] + h) / 2)) return; used.push([p[0], p[1], w, h]); c.fillStyle = bg; c.beginPath(); c.roundRect ? c.roundRect(p[0] - w / 2, p[1] - h / 2, w, h, 6) : c.rect(p[0] - w / 2, p[1] - h / 2, w, h); c.fill(); c.fillStyle = fg; c.fillText(t, p[0], p[1]); };
    const at = (s, x, y, z) => { const q = M.local(s, x, z); return proj([q[0], y, q[1]]); };
    // верхні: висота й скільки до стелі — біля вибраного або крайнього на кожній стіні
    const sel = all.find(q => q.m.id === opt.sel), show = sel ? sel.K.tier === 'low' ? [] : [sel] : lay.segs.map((_, i) => all.filter(q => q.i === i && q.K.g === 'up').sort((a, b) => b.x + b.w - a.x - a.w)[0]).filter(Boolean);
    if (cam.pitch <= 1.2) show.forEach(q => { if (!faces(q.i)) return; const s = lay.segs[q.i], g = M.topGap(room, q), x = q.x + q.w - 40, t = q.y + q.h, line = (y0, y1, z) => { const a = at(s, x, y0, z), b = at(s, x, y1, z); if (!a || !b) return; for (const [w, k] of [[4, '#ffffffcc'], [1.6, '#b3261e']]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(...a); c.lineTo(...b); for (const p of [a, b]) { c.moveTo(p[0] - 5, p[1]); c.lineTo(p[0] + 5, p[1]); } c.stroke(); } };
      if (g > 0) { line(t, t + g, 0); put(at(s, x, t + g / 2, 0), 'до стелі ' + g, '#b3261e', '#fff', 11); } line(q.y, t, q.d); put(at(s, x, q.y + q.h * .4, q.d), 'висота ' + Math.round(q.h), '#b3261e', '#fff', 11); });
    [...all].sort((a, b) => (b.m.id === opt.sel) - (a.m.id === opt.sel)).forEach(q => { if (!faces(q.i)) return; const s = lay.segs[q.i], on = q.m.id === opt.sel; put(at(s, q.x + q.w / 2, q.K.tier === 'up' ? q.y + q.h - 90 : q.K.tier === 'tall' ? q.y + q.h * .62 : q.y + q.h * .55, q.d), on ? `${Math.round(q.w)}×${Math.round(q.h)}×${Math.round(q.d)}` : String(Math.round(q.w)), on ? '#15120f' : '#ffffffd9', on ? '#eadfcc' : '#15120f', 12); });
    lay.segs.forEach((s, i) => { if (faces(i) || cam.pitch > 1.2) put(at(s, s.L / 2, cam.pitch > 1.2 ? 0 : Math.max(s.hl, s.hr) - floorT(room) + 110, cam.pitch > 1.2 ? -180 : 0), `${wname(i)} ${Math.round(s.L)}`, i === opt.wall ? '#c9a46a' : '#15120fcc', i === opt.wall ? '#15120f' : '#eadfcc', 12); });
  }
  // ---------- дотики
  const ray = (px, py) => { const t = Math.tan(FOV / 2), a = (2 * px / W - 1) * t * W / H, b = (1 - 2 * py / H) * t; return unit([0, 1, 2].map(i => ax.f[i] + ax.x[i] * a + ax.y[i] * b)); };
  const toWall = (s, v, dir) => { const q = dir ? [v[0] * s.c + v[2] * s.s, v[2] * s.c - v[0] * s.s] : M.toLocal(s, [v[0], v[2]]); return [q[0], v[1], q[1]]; };
  function hit(px, py) {
    const d = ray(px, py); let best = null, near = Infinity;
    all.forEach(q => { const s = lay.segs[q.i], o = toWall(s, eye), v = toWall(s, d, 1), lo = [q.x, q.y, 0], hi = [q.x + q.w, q.y + q.h, q.d]; let a = 0, b = Infinity; for (let i = 0; i < 3; i++) { if (Math.abs(v[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return; continue; } const p = (lo[i] - o[i]) / v[i], r = (hi[i] - o[i]) / v[i]; a = Math.max(a, Math.min(p, r)); b = Math.min(b, Math.max(p, r)); } if (a <= b && a < near) { near = a; best = { q, t: a }; } });
    if (best) return best;
    lay.segs.forEach((s, i) => { if (!faces(i)) return; const o = toWall(s, eye), v = toWall(s, d, 1), t = -o[2] / v[2]; if (!(t > 0) || t > near) return; const x = o[0] + v[0] * t, y = o[1] + v[1] * t; if (x < 0 || x > s.L || y < 0 || y > Math.max(s.hl, s.hr)) return; near = t; best = { wall: i }; });
    return best;
  }
  // точка на площині перетягування: фасад модуля, а зверху — горизонтальна площина
  const along = (s, px, py, pl) => { const d = ray(px, py), o = toWall(s, eye), v = toWall(s, d, 1), k = pl.flat ? 1 : 2, t = (pl.v - o[k]) / v[k]; return t > 0 && Number.isFinite(t) ? o[0] + v[0] * t : null; };
  const pts = new Map(); let g = null; const pos = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const pinch = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
  const pan = (dx, dy) => { const k = 2 * cam.dist * Math.tan(FOV / 2) / H; cam.at = cam.at.map((v, i) => v - ax.x[i] * dx * k + ax.y[i] * dy * k); };
  el.addEventListener('pointerdown', e => {
    if (!gl || !ax) return; el.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, pos(e)); if (pts.size > 2) return;
    if (pts.size === 2) { if (g?.drag) h.drop?.(g.m); g = { pinch: pinch() }; return; }
    const p = pos(e), t = hit(...p); g = { p, s: p, moved: 0, t, pan: e.button === 2 || e.shiftKey };
    if (t?.q && t.q.m.id === opt.sel && !g.pan) { const s = lay.segs[t.q.i], flat = cam.pitch > .9, pl = { flat, v: flat ? t.q.y + t.q.h : t.q.d }, x = along(s, ...p, pl); if (x !== null) Object.assign(g, { m: t.q.m, seg: s, pl, off: x - t.q.x, i: t.q.i }); }
  });
  el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !g) return; const p = pos(e); pts.set(e.pointerId, p);
    if (g.pinch) { if (pts.size < 2) return; const n = pinch(); cam.dist = Math.max(900, Math.min(40000, cam.dist * g.pinch.d / n.d)); pan(n.c[0] - g.pinch.c[0], n.c[1] - g.pinch.c[1]); g.pinch = n; draw(); return; }
    if (!g.moved && Math.hypot(p[0] - g.s[0], p[1] - g.s[1]) < 7) return; const d = [p[0] - g.p[0], p[1] - g.p[1]]; g.p = p; g.moved = 1;
    if (g.m) { if (!g.drag) { g.drag = 1; h.grab?.(g.m); } const x = along(g.seg, ...p, g.pl); if (x !== null) h.move?.(g.i, g.m, x - g.off); return; }
    if (g.pan) pan(...d); else { cam.yaw -= d[0] * .007; cam.pitch = Math.max(-.1, Math.min(Math.PI / 2 - .001, cam.pitch + d[1] * .006)); } draw();
  });
  const end = e => { if (!pts.delete(e.pointerId) || !g) return; if (g.pinch) { if (!pts.size) g = null; return; } if (g.drag) h.drop?.(g.m); else if (!g.moved && e.type === 'pointerup') h.tap?.(g.t); g = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(900, Math.min(40000, cam.dist * Math.exp(e.deltaY * .001))); draw(); }, { passive: false });
  new ResizeObserver(draw).observe(el);
  // картинка для месенджера: 3D разом з підписами
  const shot = title => { paint(); const c = document.createElement('canvas'), b = Math.round(cv.width * .07); c.width = cv.width; c.height = cv.height + b; const x = c.getContext('2d'); x.fillStyle = '#15120f'; x.fillRect(0, 0, c.width, b); x.fillStyle = '#eadfcc'; x.font = `700 ${Math.round(b * .5)}px Arial,sans-serif`; x.textBaseline = 'middle'; x.fillText(title, b * .4, b / 2, c.width - b * .8); x.drawImage(cv, 0, b); x.drawImage(ov, 0, b); return new Promise(k => c.toBlob(k, 'image/png')); };
  return { el, ok, set, look, draw, shot, size: () => { size(); }, at: (i, x, y, z) => { const q = M.local(lay.segs[i], x, z), r = el.getBoundingClientRect(), p = proj([q[0], y, q[1]]); return p && [p[0] + r.left, p[1] + r.top]; } };
}
