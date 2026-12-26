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
  assert.equal(G.photoRefs(G.newRoom('one', 'n'), G.newWall(2000)).length, 0);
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
console.log('geo: ok');
