import assert from 'node:assert/strict';
import * as G from '../js/geo.js';
const near = (a, b, e = 0.6, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} ≠ ${b}`);
// усі заготовки замкнені без зазору
for (const k in G.PRESETS) near(G.layout(G.newRoom(k, k)).gap, 0, 1e-6, k);
// кривий чотирикутник: беремо справжні точки, міряємо сторони й одну діагональ, відновлюємо кути
const P = [[0, 0], [4000, 0], [4085, 3010], [-20, 2950]], D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r = G.newRoom('rect', 'x');
r.walls.forEach((w, i) => { w.len = D(P[i], P[(i + 1) % 4]); });
r.diag['0-2'] = D(P[0], P[2]);
assert.ok(G.needSolve(r));
const s = G.solveAngles(r); assert.ok(s.ok, s.why);
s.angles.forEach((a, i) => { r.walls[i].a = a; });
const l = G.layout(r); near(l.gap, 0, 2);
l.pts.slice(0, 4).forEach((p, i) => { near(p[0], P[i][0], 2, 'x' + i); near(p[1], P[i][1], 2, 'y' + i); });
near(G.diagCalc(r, '1-3'), D(P[1], P[3]), 3);
// неможливий набір
r.walls[0].len = 99000; assert.equal(G.solveAngles(r).ok, false);
// відкритий кут за діагоналлю
const g = G.newRoom('gg', 'g'); g.walls[0].len = 3000; g.walls[1].len = 2000; g.diag['0-2'] = Math.sqrt(3000 ** 2 + 2000 ** 2 - 2 * 3000 * 2000 * Math.cos(93 * Math.PI / 180));
near(G.solveAngles(g).angles[0], 93, 0.02);
near(G.tapeAngle(1000, 1000, Math.SQRT2 * 1000), 90, 1e-6);
// прив'язка справа і від стелі, похила стеля
const w = G.newRoom('one', 'w'), W = w.walls[0]; W.len = 3000; W.hl = 2600; W.hr = 2700;
const it = { ...G.newItem('socket'), x: 500, xr: 'R', y: 300, yr: 'C' }, q = G.resolve(w, W, it);
near(q.x + q.w / 2, 2500); near(q.y + q.h / 2, 2600 + 100 * 2500 / 3000 - 300);
const c = G.resolve(w, W, { ...G.newItem('column'), x: 0, xr: 'R' }); near(c.x, 2700); near(c.h, 2690);
assert.match(G.asciiJson({ a: 'Кухня' }), /^[\x00-\x7e]*$/);
assert.equal(G.label({ num: '560', name: 'Кухня' }), '№560 Кухня'); assert.equal(G.label({ num: '№ 7' }), '№7'); assert.equal(G.label({ name: 'Старий' }), 'Старий'); assert.equal(G.label({}), 'Без назви');
assert.equal(G.address({ city: 'Львів', street: 'Наукова', house: '5', entrance: '2' }), "Львів, Наукова, буд. 5, під'їзд 2"); assert.equal(G.address({ address: 'стара' }), 'стара');
// фото: справжня перспектива камери, трапецієподібна стіна
{
  const R = G.newRoom('one', 'ф'); R.h = 2700; const W = R.walls[0]; W.len = 3600; W.hl = 2650; W.hr = 2710;
  const cam = ([x, y]) => { const a = .35, X = x - 1500, Y = y - 1500, Z = 4000 + X * Math.sin(a); return [.5 + X * Math.cos(a) / Z * .55, .5 - (Y - .05 * X) / Z * .75]; };
  const c = G.photoRefs(R, W)[0].c, m = G.photoMap(R, W, { ref: 'wall', q: c.map(cam) });
  for (const p of [[420, 300], [1500, 1100], [3300, 2500]]) { const q = m.toWall(cam(p)); near(q[0], p[0], .01); near(q[1], p[1], .01); const z = m.toPhoto(p), t = cam(p); near(z[0], t[0], 1e-9); near(z[1], t[1], 1e-9); }
  const so = G.itemFromPhoto(R, W, 'socket', m.toWall(cam([1502, 1099]))); assert.deepEqual([so.x, so.y, so.ap], [1500, 1100, 'xy']);
  W.items.push(so); assert.ok(G.check(R).some(k => k.k === 'w' && /з фото/.test(k.t))); assert.ok(!G.check(R).some(k => k.k === 'e'));
  const wi = G.itemFromPhoto(R, W, 'window', [2300, 2300], [900, 900]); assert.deepEqual([wi.x, wi.y, wi.w, wi.h], [900, 900, 1400, 1400]);
  const dr = G.itemFromPhoto(R, W, 'door', [100, 30], [1000, 2050]); assert.deepEqual([dr.x, dr.y, dr.w, dr.h], [100, 0, 900, 2050]);
  const co = G.itemFromPhoto(R, W, 'column', [3000, 100], [3300, 2000]); assert.deepEqual([co.x, co.w, co.h], [3000, 300, null]);
  assert.equal(G.photoMap(R, W, { ref: 'wall', q: [[.2, .8], [.8, .2], [.8, .8], [.2, .2]] }), null);
  assert.equal(G.photoRefs(G.newRoom('one', 'n'), G.newWall(2000))[0].id, 'wall');
  assert.equal(G.photoRefs(R, { ...W, items: [wi] }).length, 1, 'предмет з фото не може бути опорою');
  const ex = G.exportBazis({ id: 'q', name: 'q', rooms: [R] }).rooms[0].walls[0].items[0]; assert.deepEqual([ex.gang, ex.photo, ex.m], [1, true, '']);
}
// труба з поворотами
{
  const R = G.newRoom('one', 'т'); R.h = 2700; const W = R.walls[0]; W.len = 3000; const p = G.newItem('run'); W.items.push(p);
  assert.ok(G.check(R).filter(k => k.k === 'e').length >= 2);
  p.x = 500; p.xr = 'R'; p.y = 0; p.segs = [{ d: 'U', l: 600 }, { d: 'L', l: 1200 }, { d: 'D', l: 300 }];
  assert.deepEqual(G.runPts(R, W, p), [[2500, 0], [2500, 600], [1300, 600], [1300, 300]]); assert.deepEqual(G.check(R), []);
  p.segs[1].l = 2600; assert.ok(G.check(R).some(k => /за край/.test(k.t))); p.segs[1].l = null; assert.ok(G.check(R).some(k => /не всі відрізки/.test(k.t))); assert.ok(!G.check(R).some(k => /прив/.test(k.t)));
  p.segs = [{ d: 'U', l: 600 }, { d: 'D', l: 100 }]; assert.ok(G.check(R).some(k => /розвертається/.test(k.t)));
  const t = G.newItem('run'); [[402, 303], [410, 900], [398, 1201], [1600, 1190], [1590, 1195], [300, 1200]].forEach(a => G.traceTo(R, W, t, ...a));
  assert.deepEqual([t.x, t.y, t.segs], [400, 300, [{ d: 'U', l: 900, a: 1 }, { d: 'R', l: 1200, a: 1 }]]);
  W.items = [t]; const e = G.exportBazis({ id: 'q', name: 'q', rooms: [R] }).rooms[0].walls[0].items[0]; assert.deepEqual(e.pts, [[400, 300], [400, 1200], [1600, 1200]]); assert.equal(e.kind, 'path'); assert.equal(e.dia, 25); assert.ok(e.photo);
}
// стрілка на фото = поле заміру
{
  const K = await import('../js/link.js'), R = G.newRoom('one', 'ф'), W = R.walls[0];
  const cam = (L, H) => ([x, y]) => { const X = x / L * 3620 - 1700, Y = y / H * 2705 - 1400, Z = 4200 + X * .29; return [.5 + X * .95 / Z * .85, .5 - Y / Z * 1.1]; };
  const real = cam(3620, 2705), cal = { ref: 'wall', q: [[0, 0], [3620, 0], [3620, 2705], [0, 2705]].map(real) }, M = () => G.photoMap(R, W, cal), g = (a, b) => K.guess(R, W, M(), real(a), real(b), 4 / 3);
  // предмети стають до того, як відомі довжина й висота
  const win = G.itemFromPhoto(R, W, 'window', M().toWall(real([900, 900])), M().toWall(real([2300, 2300]))), so = G.itemFromPhoto(R, W, 'socket', M().toWall(real([3000, 300]))); win.aw = so.aw = 1; W.items.push(win, so); K.flip(R, W, so, 'x', 'R');
  assert.deepEqual(g([10, 800], [3600, 800]), { id: 'wall', k: 'len' }); assert.equal(g([100, 2700], [100, 10]).k, 'H');
  K.set(R, W, { id: 'wall', k: 'len' }, 3620); K.set(R, W, { id: 'wall', k: 'H' }, 2705); assert.equal(R.h, 2705);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 12, a + ' ≠ ' + b); near(win.x, 900); near(win.w, 1400); near(win.y, 900); near(win.h, 1400); near(so.x, 620); near(so.y, 300);
  assert.deepEqual(g([0, 1500], [905, 1500]), { id: win.id, k: 'x', side: 'L' }); assert.deepEqual(g([3620, 1500], [2300, 1500]), { id: win.id, k: 'x', side: 'R' }); assert.equal(g([900, 1600], [2300, 1600]).k, 'w'); assert.equal(g([1500, 0], [1500, 900]).k, 'y'); assert.equal(g([1500, 2300], [1500, 2705]).side, 'C');
  assert.deepEqual(g([3000, 300], [3620, 300]), { id: so.id, k: 'x', side: 'R' }); assert.equal(g([1200, 1200], [1900, 1200]), null);
  for (const k of ['x', 'y', 'w', 'h']) { const p = K.place(R, W, M(), { id: win.id, k }); assert.equal(K.guess(R, W, M(), [p.x, p.y], [p.x2, p.y2], 4 / 3).k, k); }
  K.set(R, W, { id: win.id, k: 'w' }, 1410); assert.ok(!win.ap.includes('w')); K.keep(R, () => { W.len = 4000; }); assert.equal(win.w, 1410); near(win.x, 994);
  so.x = 600; delete so.ap; K.flip(R, W, so, 'x', 'L'); assert.equal(so.x, 3400); win.x = 900; K.flip(R, W, win, 'x', 'R'); assert.equal(win.x, 4000 - 900 - 1410);
  assert.equal(K.words(W, { id: so.id, k: 'x' }), 'Розетка: від лівого кута до центру'); assert.equal(K.val(R, W, { id: 'нема', k: 'x' }), null);
  // кути: праворуч тримає своя стіна, ліворуч — попередня
  { const Q = G.newRoom('gg', 'к'), [a, b] = Q.walls; assert.deepEqual(K.corners(Q, a), ['aR']); assert.equal(K.cornerName(Q, b, 'aL'), 'Кут ліворуч, стіни А–Б'); assert.equal(K.val(Q, b, { id: 'wall', k: 'aL' }), null);
    K.set(Q, b, { id: 'wall', k: 'aL' }, 94); assert.deepEqual([a.a, a.am, K.val(Q, a, { id: 'wall', k: 'aR' })], [94, true, 94]); K.set(Q, a, { id: 'wall', k: 'aR' }, null); assert.deepEqual([a.a, a.am], [90, false]);
    const Z = G.newRoom('rect', 'к'); K.set(Z, Z.walls[0], { id: 'wall', k: 'aL' }, 88); assert.equal(Z.walls[3].a, 88);
    assert.deepEqual(K.guessCorner(R, W, M(), real([3620, 1200]), 4 / 3), { id: 'wall', k: 'aR' }); assert.equal(K.guessCorner(R, W, M(), real([1800, 1200]), 4 / 3), null); }
  // інша висота на другій стіні не чіпає першу
  const W2 = G.newWall(2000); R.walls.push(W2); K.set(R, W2, { id: 'wall', k: 'H' }, 2600); assert.deepEqual([R.h, W2.hl, W2.hr], [2705, 2600, 2600]);
}
// прилипання до кута на фото: косий прямокутник із шумом
{
  const { gray, snap } = await import('../js/snap.js'), w = 200, h = 160, data = new Uint8ClampedArray(w * h * 4); let rnd = 7; const R = () => (rnd = rnd * 16807 % 2147483647) / 2147483647 - .5;
  const C = [60.3, 50.7], a = .15; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (const i of [.25, .75]) for (const j of [.25, .75]) { const X = x - .5 + i - C[0], Y = y - .5 + j - C[1]; s += X * Math.cos(a) + Y * Math.sin(a) > 0 && -X * Math.sin(a) + Y * Math.cos(a) > 0 ? 1 : 0; } const v = 170 + s / 4 * 45 + R() * 12; data.set([v, v, v, 255], (y * w + x) * 4); }
  const g = gray({ width: w, height: h, data }), q = snap(g, 64, 45, 20); assert.ok(q?.corner && Math.hypot(q.p[0] - C[0], q.p[1] - C[1]) < 1.5, JSON.stringify(q)); assert.equal(snap(g, 20, 120, 12), null, 'на рівному місці не липне');
  const e = snap(g, 120, 66, 12); assert.ok(e && !e.corner && Math.abs(-(e.p[0] - C[0]) * Math.sin(a) + (e.p[1] - C[1]) * Math.cos(a)) < .8, 'на краю липне до краю ' + JSON.stringify(e)); snap(g, 0, 0, 20); snap(g, 199, 159, 20);
}
// фартух: на всю стіну, розетка на ньому стоїть на плитці, звірка від стелі
{
  const G = await import('../js/geo.js'), K = await import('../js/link.js'), room = G.newRoom('one', 'к'), w = room.walls[0]; w.len = 4595; room.h = 2564;
  const it = G.newItem('apron'); it.y = 908; w.items.push(it); assert.equal(K.far(room, w, it, 'y'), 1056);
  const so = G.newItem('socket'); so.x = 500; so.y = 1000; w.items.push(so); const lo = G.newItem('socket'); lo.x = 500; lo.y = 300; w.items.push(lo);
  const f = G.exportBazis({ id: 'x', name: 'x', rooms: [room] }).rooms[0].walls[0].items; assert.deepEqual([f[0].x, f[0].y, f[0].w, f[0].h, f[0].d, f[0].draft], [0, 908, 4595, 600, 10, false]); assert.equal(f[1].z, 10); assert.equal(f[2].z, 0);
}
// чиста підлога: висоти від неї, проріз від підлоги коротшає, прив'язка від стелі лишається
{
  const G = await import('../js/geo.js'), room = G.newRoom('one', 'к'), w = room.walls[0], add = (t, o) => w.items.push(Object.assign(G.newItem(t), o)); w.len = 4595; room.h = 2564; room.fl = 10;
  add('apron', { y: 908 }); add('door', { x: 100 }); add('socket', { x: 900, y: 1000 }); add('vent', { x: 2000, y: 200 }); add('column', { x: 3000 }); add('plinth', {}); add('run', { x: 500, y: 300, segs: [{ d: 'U', l: 400 }] });
  const e = G.exportBazis({ id: 'x', name: 'x', rooms: [room] }).rooms[0], q = e.walls[0], f = q.items; assert.equal(e.floor, 10); assert.deepEqual([q.hl, q.hr], [2554, 2554]);
  assert.deepEqual([f[0].y, f[0].h], [898, 600]); assert.deepEqual([f[1].y, f[1].h], [0, 2040]); assert.deepEqual([f[2].y + f[2].h / 2, f[2].z], [990, 10]); assert.equal(q.hl - f[3].y - f[3].h / 2, 200); assert.deepEqual([f[4].y, f[4].h], [0, 2554]); assert.deepEqual([f[5].y, f[5].h], [0, 80]); assert.deepEqual(f[6].pts, [[500, 290], [500, 690]]);
  room.fl = null; assert.equal(G.exportBazis({ id: 'x', name: 'x', rooms: [room] }).rooms[0].walls[0].hl, 2564);
}
console.log('geo: ok');
// стільниця: Г під 90° і 87°, торці по сусідніх стінах, вирізи, короб у куті, чиста підлога
{
  const T = await import('../js/top.js'), area = q => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const mk = (a, join) => { const r = T.topRoom('gg', 'к'), [A, B] = r.walls; Object.assign(A.items[0], { w: 3000, y: 870 }); Object.assign(B.items[0], { w: 2000, y: 870 }); T.fitWalls(r); A.a = a; A.am = true; r.join = join; return r; };
  const geo = r => { const g = T.topGroups(r); assert.equal(g.length, 1); return T.topGeo(r, g[0]); };
  let r = mk(90), t = geo(r); assert.deepEqual(t.P.map(p => [p.n, p.len, p.wid]), [['А', 3000, 600], ['Б', 1400, 600]]); assert.deepEqual(G.check(r), []);
  t = geo(mk(90, 'b')); assert.deepEqual(t.P.map(p => [p.len, p.wid]), [[2400, 600], [2000, 600]]);
  t = geo(mk(90, 'one')); assert.deepEqual([t.P.length, area(t.P[0].pts)], [1, 3000 * 600 + 1400 * 600]); assert.equal(t.P[0].pts.length, 6);
  // кривий кут: частини разом = суцільна, стик лежить на передній лінії наскрізної
  for (const a of [87, 94]) { const s = geo(mk(a, 'one')), p = geo(mk(a)), q = geo(mk(a, 'b')); near(area(s.P[0].pts), area(p.P[0].pts) + area(p.P[1].pts), 1); near(area(s.P[0].pts), area(q.P[0].pts) + area(q.P[1].pts), 1); assert.ok(p.P[1].pts.filter(z => Math.abs(z[1] - 600) < .01).length === 2, 'стик'); }
  // П і ніша з різною шириною
  const u = T.topRoom('pp', 'п'); u.walls.forEach((w, i) => { w.items[0].y = 870; w.items[0].w = [1500, null, 1200][i]; }); u.walls[1].len = 2800; T.fitWalls(u); u.join = 'b'; t = geo(u); assert.deepEqual(t.P.map(p => [p.len, p.wid]), [[900, 600], [2800, 600], [600, 600]]); u.join = 'a'; assert.deepEqual(geo(u).P.map(p => p.len), [1500, 1600, 1200]); u.join = 'one'; near(area(geo(u).P[0].pts), 2800 * 600 + 900 * 600 + 600 * 600, 1);
  const n = T.topRoom('nish', 'н'); Object.assign(n.walls[1], { len: 2000, a: 88, am: true }); n.walls[0].a = 92; n.walls[0].am = true; Object.assign(n.walls[1].items[0], { y: 900, dr: 650 }); t = geo(n); near(t.P[0].len, 2000 + 600 * Math.tan(2 * Math.PI / 180), 1.5); assert.deepEqual(G.check(n), []);
  // мийка на другій частині, від стіни і від переднього краю; виліт за край
  r = mk(90); const c = { ...T.newCut('sink'), x: 1300, y: 60, w: 500, h: 400 }; r.walls[1].items[0].cuts.push(c); t = geo(r); assert.equal(t.P[1].cuts.length, 1); const y = t.P[1].cuts[0]; assert.deepEqual([y.x0, y.x1, y.y0, y.y1], [1050, 1550, 140, 540]);
  let e = G.exportBazis({ id: 'x', name: 'x', rooms: [r] }).rooms[0]; assert.equal(e.walls[0].items.length, 0); assert.deepEqual([e.tops.length, e.tops[1].y, e.tops[1].t, e.tops[1].a], [2, 832, 38, 90]); assert.deepEqual(e.tops[1].cuts[0].pts[0], [2860, 1050]);
  c.x = 700; assert.ok(G.check(r).some(k => k.k === 'e' && /стик/.test(k.t))); r.join = 'one'; assert.ok(!G.check(r).some(k => k.k === 'e')); c.x = 5000; assert.ok(G.check(r).some(k => /поза стільницею/.test(k.t)));
  // короб у самому куті на стіні Б ріже наскрізну А; труба посередині; кран далі від стелі не чіпає
  r = mk(90); r.fl = 10; r.walls[1].items.push(Object.assign(G.newItem('column'), { x: 0, w: 300, d: 200 })); r.walls[0].items.push(Object.assign(G.newItem('pipe'), { x: 1000, w: 50, z: 30 }));
  t = geo(r); near(area(t.P[0].pts), 3000 * 600 - 200 * 300 - 50 * 80, 1); near(area(t.P[1].pts), 1400 * 600, 1); e = G.exportBazis({ id: 'x', name: 'x', rooms: [r] }).rooms[0]; assert.equal(e.tops[0].y, 822);
  r.join = 'one'; near(area(geo(r).P[0].pts), 3000 * 600 + 1400 * 600 - 200 * 300 - 50 * 80, 1);
  // виріз від стіни з краю, вікно нижче стільниці
  r = mk(90); r.walls[0].items[0].cuts.push({ ...T.newCut('wall'), x: 0, w: 150, h: 100 }); near(area(geo(r).P[0].pts), 3000 * 600 - 15000, 1); r.walls[0].items.push(Object.assign(G.newItem('window'), { x: 500, y: 850 })); assert.ok(G.check(r).some(k => /перекриває «Вікно» на 20/.test(k.t)));
  // у замкненій кімнаті через останній кут, у тому числі прив'язка справа
  const q = G.newRoom('rect', 'к'); q.h = 2700; q.walls.forEach((w, i) => { w.len = [4000, 3000][i % 2]; }); q.walls[3].items.push(Object.assign(G.newItem('top'), { x: 0, xr: 'R', w: 2000, y: 870 })); q.walls[0].items.push(Object.assign(G.newItem('top'), { w: 2500, y: 870 })); assert.deepEqual(geo(q).P.map(p => [p.n, p.len]), [['Г', 2000], ['А', 1900]]);
  const ph = G.itemFromPhoto(q, q.walls[1], 'top', [500, 800], [2500, 880]); assert.deepEqual([ph.x, ph.w, ph.y, ph.h, ph.d], [500, 2000, 880, 38, 600]);
}
// модулі меблів: розстановка, перевірка, рядок для «Кухня рядком»
{
  const M = await import('../js/mods.js'), V = await import('../js/view3d.js'), mk = (k, ...l) => { const r = G.newRoom(k, 'м'); r.h = 2700; l.forEach((v, i) => { r.walls[i].len = v; }); return r; }, err = r => M.modCheck(r).filter(c => c.k === 'e').map(c => c.t);
  const a = mk('gg', 3000, 2400); M.autofill(a, [0, 1], 'kitchen'); assert.deepEqual(err(a), []);
  assert.equal(M.kitchenLine(a).line, 'ліва 3000: пенал хол 600, 1ф 300, мийка 600, 1ф 437, кут; пряма 2400: 1ф 350, духовка 600, 2ф 837; верх ліва 3000 h600: пусто 600, 1ф 300, сушка 2ф 600, 2ф 800, кут; верх пряма 2400 h600: 1ф 263, витяжка 600, 2ф 837');
  const b = mk('one', 3000); M.addMod(b, 0, 'f2'); const d = M.addMod(b, 0, 'd3'); assert.equal(d.x, 800); d.x = 700; assert.ok(err(b).some(t => /налазить/.test(t))); assert.equal(M.snapX(b, 0, d, 815), 800); d.x = 2600; assert.ok(err(b).some(t => /за стіну на 200/.test(t)));
  b.h = 2000; M.addMod(b, 0, 'wd').h = 2100; assert.ok(err(b).some(t => /вищий за стелю на 100/.test(t)));
  const c = mk('one', 3000); c.walls[0].items.push({ ...G.newItem('door'), x: 1000, w: 900 }); M.autofill(c, [0], 'ward'); assert.deepEqual(c.walls[0].mods.map(m => [m.x, m.w]), [[0, 1000], [1900, 1100 / 2], [2450, 550]]); assert.deepEqual(err(c), []);
  c.walls[0].mods[0].w = 1200; assert.ok(err(c).some(t => /перекриває «двері»/.test(t)));
  // двері, вікна, колони, вода навмання: автомат не ставить модулі одне в одного
  let z = 7; const R = (p, q) => Math.round(p + (z = z * 16807 % 2147483647) / 2147483647 * (q - p));
  for (let t = 0; t < 300; t++) { const p = R(1500, 5000), q = R(1500, 4500), r = mk('rect', p, q, p, q); r.h = R(2350, 3100); r.walls.forEach(w => { const k = ['door', 'window', 'column', 'sewer', 'gas', 'apron'][R(0, 5)]; w.items.push({ ...G.newItem(k), x: R(0, 600), y: k === 'window' ? 900 : 0 }); }); M.autofill(r, [0, 1, 2, 3].filter(i => t >> i & 1), ['kitchen', 'ward', 'bath'][t % 3]); assert.deepEqual(err(r), [], JSON.stringify([t, p, q])); M.kitchenLine(r); }
  for (const k in M.KINDS) { const r = mk('one', 4000), m = M.addMod(r, 0, k), q = M.mods(r)[0]; assert.ok(M.parts(q).every(x => x.b.every(Number.isFinite) && x.b[0] >= q.x - 1 && x.b[3] <= q.x + q.w + 1), k); assert.ok(V.build(r, { sel: m.id }).get('m').t.every(Number.isFinite), k); }
  // порядок автокухні: холодильник, 300+, мийка 600+, 300+, варильна, 300+; або дзеркально
  for (let L = 2700; L <= 6000; L += 70) for (const at of [0, 900, L - 700]) { const r = mk('one', L); if (at) r.walls[0].items.push({ ...G.newItem('sewer'), x: at, y: 300 }); M.autofill(r, [0], 'kitchen'); const g = k => M.mods(r).find(q => q.m.k === k), f = g('tf'), s = g('sink'), o = g('oven'), t = JSON.stringify([L, at]); assert.ok(f && s && o && s.w >= 600, t);
    const d = f.x < s.x ? 1 : -1, gap = (a, b) => d > 0 ? b.x - a.x - a.w : a.x - b.x - b.w; assert.ok(f.x === 0 || f.x + f.w === L, t); assert.ok(gap(f, s) >= 300 && gap(s, o) >= 300, t); assert.ok((d > 0 ? L - o.x - o.w : o.x) >= 300 || at, t); if (!at) assert.equal(d, 1);
    const l = M.mods(r).filter(q => q.K.tier !== 'up').sort((a, b) => a.x - b.x); l.reduce((x, q) => { assert.equal(q.x, x, t); return x + q.w; }, 0); assert.equal(l.at(-1).x + l.at(-1).w, L, t); assert.deepEqual(err(r), [], t); }
  // новий модуль ніколи не стає в інший: заміна, обмін місцями, повернення
  { const r = mk('one', 1800), [x, y, z] = ['f2', 'd3', 'f1l'].map(k => M.addMod(r, 0, k)); assert.deepEqual([x, y, z].map(m => [m.x, m.w]), [[0, 800], [800, 600], [1400, 400]]); assert.equal(M.addMod(r, 0, 'd2'), null); assert.equal(r.walls[0].mods.length, 3); assert.deepEqual(M.rivals(r, 0, 'd2').map(q => q.m.id), [x.id, y.id, z.id]);
    const a = M.swapMod(r, y, 'sink').m; assert.deepEqual([a.x, a.w, r.walls[0].mods.length], [800, 600, 3]); assert.deepEqual(M.swapMod(r, z, 'oven'), { need: 600, has: 400 }); assert.equal(r.walls[0].mods.length, 3); a.x = 100; assert.equal(M.settle(r, 0, a, 800), 'swap'); assert.deepEqual([a.x, x.x], [0, 600]); z.x = a.x; z.w = 600; assert.equal(M.clash(r, M.mods(r).find(q => q.m === z)).length, 1); assert.deepEqual(err(r).length, 1); }
  // верхні: висота й відстань до стелі; ручки
  { const r = mk('one', 3600); M.autofill(r, [0], 'kitchen'); const U = () => M.uppers(r); assert.deepEqual([U().y, U().h, U().top], [1509, 600, 591]); assert.ok(M.setUppers(r, 'top', 0)); assert.deepEqual([U().h, U().top], [1191, 0]); assert.ok(!M.setUppers(r, 'h', 1200)); assert.ok(M.setUppers(r, 'h', 720)); assert.equal(U().top, 471); M.autofill(r, [0], 'kitchen'); assert.equal(U().h, 720); assert.ok(M.setUppers(r, 'y', 1450)); assert.ok(M.kitchenLine(r).notes.some(t => /1509/.test(t))); assert.deepEqual(err(r), []);
    M.setHandles(r, 'gola'); assert.equal(M.mods(r).find(q => q.m.k === 'tf').w, 600); M.autofill(r, [0], 'kitchen'); const f = M.mods(r).find(q => q.m.k === 'tf'); assert.equal(f.w, 648); assert.deepEqual(err(r), []); const P = k => M.parts({ ...M.mods(r)[0], ...M.box({ k, x: 0 }), m: { k }, hnd: 'gola' }).filter(p => p.c === 'front').map(p => [p.b[1], p.b[4]].map(Math.round)).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(P('d2'), [[100, 456], [486, 841]]); assert.deepEqual(P('d3'), [[100, 456], [486, 662], [665, 841]]); assert.deepEqual(P('sink'), [[100, 841]]); assert.deepEqual(P('to'), [[100, 452], [1536, 2497]]); assert.deepEqual(P('tff').at(-1), [2085, 2497]);
    for (const h of ['gola', 'bar', 'trim']) for (const k in M.KINDS) { const z = mk('one', 4000); z.hnd = h; M.addMod(z, 0, k); const q = M.mods(z)[0], l = M.parts(q); assert.ok(l.every(p => p.b.every(Number.isFinite) && p.b[0] < p.b[3] && p.b[1] < p.b[4] && p.b[2] < p.b[5]), h + k); } }
  // виступ, балка й радіатор: виріз не лишає матеріалу в перешкоді; менший корпус стає поруч
  for (const [t, o, k] of [['radiator', { x: 100, y: 100, w: 500 }, 'f2'], ['column', { x: 200, w: 150, d: 200 }, 'f2'], ['column', { x: 0, w: 200, d: 590 }, 'f2'], ['beam', {}, 'tf'], ['beam', {}, 'wd']]) for (const ev of ['cut', 'less']) { const r = mk('one', 3000), it = { ...G.newItem(t), ...o }; r.walls[0].items.push(it); const m = { id: 'q', k, x: 0, ev, ...(k === 'f2' ? {} : { h: 2690 }) }; r.walls[0].mods = [m]; const q = M.mods(r)[0], O = M.inside(r, q); assert.ok(O.length, t); M.build(r, q).forEach(p => O.forEach(({ b }) => assert.ok([0, 1, 2].some(i => p.b[i] >= b[i + 3] - .1 || p.b[i + 3] <= b[i] + .1), t + ev + k + p.c))); }
  const area = p => V.earcut(p).reduce((s, [i, j, k]) => s + Math.abs((p[j][0] - p[i][0]) * (p[k][1] - p[i][1]) - (p[k][0] - p[i][0]) * (p[j][1] - p[i][1])) / 2, 0); near(area([[0, 0], [4, 0], [4, 3], [2, 3], [2, 4.5], [0, 4.5]]), 15, 1e-9);
}
console.log('top: ok');
{ const fs = await import('node:fs'), f = n => fs.readFileSync(new URL('../' + n, import.meta.url), 'utf8'); assert.equal(f('js/app.js').match(/VER = '([\d.]+)'/)[1], f('sw.js').match(/zamir-([\d.]+)/)[1], 'версія в app.js і sw.js'); }
// П- і Г-вирізи з усіх боків, радіус, косий торець, стик
{
  const T = await import('../js/top.js'), area = q => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2, S0 = 3000 * 600;
  const one = (o, f) => { const r = T.topRoom('one', 'к'), it = r.walls[0].items[0]; Object.assign(it, { w: 3000, y: 870 }); f?.(r, it); T.fitWalls(r); it.cuts.push({ ...T.newCut(o.type), ...o }); return [T.topGeo(r, T.topGroups(r)[0]), r]; };
  for (const [side, box] of [['B', [500, 0, 800, 200]], ['F', [500, 400, 800, 600]]]) { const [t, r] = one({ type: 'wall', side, x: 500, w: 300, h: 200, r: 20 }); near(area(t.P[0].pts), S0 - 60000, 1, side); assert.equal(t.P[0].pts.length, 8); const q = t.P[0].pts.filter(p => p[2] === 20); assert.equal(q.length, 2); q.forEach(p => { assert.ok(Math.abs(p[0] - box[0]) < .1 || Math.abs(p[0] - box[2]) < .1); near(p[1], side === 'B' ? 200 : 400, .1); }); assert.deepEqual(G.check(r), []); assert.ok(G.exportBazis({ id: 'x', name: 'x', rooms: [r] }).rooms[0].tops[0].pts.some(p => p[2] === 20)); }
  for (const side of ['L', 'R']) { const [t] = one({ type: 'wall', side, y: 100, w: 300, h: 150 }), q = t.P[0].pts; near(area(q), S0 - 45000, 1, side); assert.equal(q.length, 8); assert.ok(q.some(p => Math.abs(p[0] - (side === 'L' ? 150 : 2850)) < .1 && Math.abs(p[1] - 100) < .1)); }
  for (const side of ['BL', 'BR', 'FL', 'FR']) { const [t] = one({ type: 'corner', side, w: 400, h: 150, r: 30 }), q = t.P[0].pts.filter(p => p[2]); near(area(t.P[0].pts), S0 - 60000, 1, side); assert.equal(q.length, 1); near(q[0][0], side[1] === 'L' ? 400 : 2600, .1); near(q[0][1], side[0] === 'B' ? 150 : 450, .1); }
  // різна ширина: виріз спереду лишає глибину; виріз на всю ширину — помилка
  { const [t] = one({ type: 'wall', side: 'F', x: 500, w: 300, h: 200 }, (r, it) => { it.dr = 700; }); near(area(t.P[0].pts), 3000 * 650 - 60000, 1); } assert.ok(one({ type: 'wall', side: 'B', x: 500, w: 300, h: 700 })[0].msg.some(m => m.k === 'e')); assert.ok(one({ type: 'wall', side: 'L', y: 0, w: 300, h: 100 })[0].msg.some(m => /Г-виріз/.test(m.t)));
  // ніша з кривими стінами: торець і кут по скошеному краю
  for (const o of [{ type: 'corner', side: 'FR', w: 300, h: 200 }, { type: 'corner', side: 'BL', w: 300, h: 200 }, { type: 'wall', side: 'R', y: 150, w: 300, h: 100 }]) { const n = T.topRoom('nish', 'н'); n.walls.forEach(w => { w.a = 85; w.am = true; }); Object.assign(n.walls[1], { len: 2000 }); const it = n.walls[1].items[0]; it.y = 870; const a0 = area(T.topGeo(n, T.topGroups(n)[0]).P[0].pts); it.cuts.push({ ...T.newCut(o.type), ...o }); const t = T.topGeo(n, T.topGroups(n)[0]), d = a0 - area(t.P[0].pts); assert.ok(!t.msg.some(m => m.k === 'e'), JSON.stringify(t.msg)); near(d, o.w * o.h, o.type === 'corner' ? o.h * o.h * .1 : 1, JSON.stringify(o)); }
  // Г-стільниця: торця біля стику немає, кут біля стіни є; старий «виріз від стіни» без side лишається від стіни
  const L = T.topRoom('gg', 'к'), A = L.walls[0].items[0]; Object.assign(A, { w: 3000, y: 870 }); L.walls[1].items[0].w = 2000; T.fitWalls(L); const c = { ...T.newCut('corner'), side: 'BR', w: 100, h: 80 }; A.cuts.push(c); const g = () => T.topGeo(L, T.topGroups(L)[0]); near(area(g().P[0].pts), S0 - 8000, 1); assert.deepEqual(T.sidesFor(c, true, false), ['BL', 'BR', 'FL']); c.side = 'FR'; assert.ok(g().msg.some(m => /тут стик/.test(m.t))); A.cuts = [{ type: 'wall', x: 500, xr: 'L', y: null, yr: 'F', w: 100, h: 100 }]; near(area(g().P[0].pts), S0 - 10000, 1);
}
