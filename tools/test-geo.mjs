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
console.log('geo: ok');
