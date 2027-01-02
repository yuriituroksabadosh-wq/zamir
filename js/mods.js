// Модулі меблів: моделі корпусів, розстановка по стінах, перевірка, рядок для «Кухня рядком». Чисті функції без браузера.
// Модуль лежить у wall.mods: x — від лівого кута до лівого боку, y — від підлоги до низу, w/h/d — габарит разом із фасадом.
import { layout, resolve, wlen, hAt, wname, itemName, uid, cornerAngle, floorT } from './geo.js';
const num = v => v !== null && v !== undefined && !Number.isNaN(v), R = Math.round;

// будова й розміри з бази «Корпус» (1.МН Стандарт, 2.МВ) і «Кухня рядком 1.1»: верх нижніх, стільниця, фартух, кутовий
// bk — відступ задньої стінки від стіни: за нижніми лишається 54 мм на труби
export const BASE_H = 871, TOP_T = 38, TOP_D = 600, APRON = 600, COR_W = 1063, COR_OFF = 613;
const UP_Y = BASE_H + TOP_T + APRON, T = 18;
// рядки фасаду згори вниз: t — що, mm — висота (без неї ділять решту порівну), n — стулок, sh — полиць, rod — штанга, hg — петлі
const D = (o = {}) => ({ t: 'door', n: 1, hg: 'L', sh: 1, ...o }), W = (o = {}) => ({ t: 'draw', ...o }), low = { w: 600, h: BASE_H, d: 597, y: 0, pl: 100, bk: 54, legs: 1, top: 1, tier: 'low' }, up = { w: 600, h: 600, d: 338, y: UP_Y, tier: 'up' }, tall = { w: 600, h: 2500, d: 597, y: 0, pl: 100, bk: 14, legs: 1, tier: 'tall' }, ward = { ...tall, w: 900, d: 600, pl: 60, legs: 0, bk: 0, full: 1 };
export const KINDS = {
  f1l: { n: '1 фасад, петлі зліва', g: 'low', ...low, w: 450, lim: [150, 600], s: '1ф', r: [D()] },
  f1r: { n: '1 фасад, петлі справа', g: 'low', ...low, w: 450, lim: [150, 600], s: '1ф п', r: [D({ hg: 'R' })] },
  f2: { n: '2 фасади', g: 'low', ...low, w: 800, lim: [400, 1000], s: '2ф', r: [D({ n: 2 })] },
  d2: { n: '2 шухляди', g: 'low', ...low, lim: [300, 1200], s: '2ш', r: [W(), W()] },
  d3: { n: '3 шухляди', g: 'low', ...low, lim: [300, 1200], s: '3ш', r: [W({ mm: 192 }), W(), W()] },
  sink: { n: 'Мийка', g: 'low', ...low, lim: [450, 1000], s: 'мийка', on: 'sink', bk: 37, nb: 1, r: [D({ sh: 0 })] },
  oven: { n: 'Духовка + варильна', g: 'low', ...low, fix: [600], s: 'духовка', on: 'hob', nb: 1, r: [{ t: 'oven' }, W({ mm: 175 })] },
  pm: { n: 'Посудомийка', g: 'low', ...low, fix: [450, 600], s: 'пм', r: [{ t: 'mach' }] },
  stove: { n: 'Плита окрема', g: 'low', ...low, h: 900, pl: 0, top: 0, free: 1, s: 'плита', on: 'hob', r: [{ t: 'oven' }] },
  cor1: { n: 'Кутовий нижній', g: 'low', ...low, w: COR_W, fix: [COR_W], s: 'кут', cor: 1, r: [D()] },
  tf: { n: 'Пенал холодильник', g: 'tall', ...tall, lim: [600, 700], s: 'пенал хол', nb: 1, r: [D({ sh: 1 }), { t: 'cold', mm: 1064.5 }, { t: 'cold', mm: 782 }] },
  tff: { n: 'Холодильник окремий', g: 'tall', ...tall, w: 666, pl: 0, legs: 0, nb: 1, lim: [666, 800], s: 'пенал хол окремий', r: [D({ n: 2, sh: 0 }), { t: 'fridge', mm: 2050 }] },
  to: { n: 'Пенал духовка + СВЧ', g: 'tall', ...tall, fix: [600], s: 'пенал духовка', nb: 1, r: [D({ sh: 2 }), { t: 'mw', mm: 406 }, { t: 'oven', mm: 600 }, W({ mm: 400 })] },
  tv: { n: 'Пенал вітрина', g: 'tall', ...tall, lim: [400, 700], s: 'пенал вітрина', r: [{ t: 'glass', sh: 4 }, D({ mm: 778 })] },
  u1l: { n: 'Верх 1 фасад, петлі зліва', g: 'up', ...up, w: 450, lim: [250, 600], s: '1ф', r: [D()] },
  u1r: { n: 'Верх 1 фасад, петлі справа', g: 'up', ...up, w: 450, lim: [250, 600], s: '1ф п', r: [D({ hg: 'R' })] },
  u2: { n: 'Верх 2 фасади', g: 'up', ...up, w: 800, lim: [500, 1200], s: '2ф', r: [D({ n: 2 })] },
  us2: { n: 'Сушка', g: 'up', ...up, fix: [600], s: 'сушка 2ф', r: [D({ n: 2 })] },
  hood: { n: 'Витяжка', g: 'up', ...up, s: 'витяжка', free: 1, r: [D({ n: 2, sh: 0 }), { t: 'hood', mm: 60 }] },
  ucor: { n: 'Верхній кутовий 700×700', g: 'up', ...up, w: 700, fix: [700], s: 'кут', cor: 1, ell: 700, r: [D()] },
  wd: { n: 'Шафа: штанга, 2 двері', g: 'ward', ...ward, lim: [500, 1200], r: [D({ mm: 400, n: 2, sh: 0 }), D({ n: 2, sh: 0, rod: 1 })] },
  wdr: { n: 'Шафа: штанга й шухляди', g: 'ward', ...ward, lim: [400, 1200], r: [D({ mm: 400, n: 2, sh: 0 }), D({ n: 2, sh: 0, rod: 1 }), W({ mm: 220 }), W({ mm: 220 }), W({ mm: 220 })] },
  wsh: { n: 'Шафа: полиці, 1 двері', g: 'ward', ...ward, w: 500, lim: [250, 600], r: [D({ mm: 400, sh: 0 }), D({ sh: 5 })] },
  wop: { n: 'Відкрита секція', g: 'ward', ...ward, w: 400, lim: [200, 1000], r: [{ t: 'open', sh: 6 }] },
  coupe: { n: 'Шафа-купе', g: 'ward', ...ward, w: 1800, lim: [1200, 4000], r: [{ t: 'slide', sh: 5 }] },
  van: { n: 'Тумба під раковину, 2 шухляди', g: 'bath', tier: 'low', w: 800, h: 500, d: 480, y: 350, lim: [400, 1500], on: 'bowl', hang: 'ш2', r: [W(), W()] },
  vand: { n: 'Тумба під раковину, двері', g: 'bath', tier: 'low', w: 600, h: 500, d: 450, y: 350, lim: [400, 1200], on: 'bowl', hang: 'д', r: [D({ n: 2, sh: 0 })] },
  bt: { n: 'Пенал підвісний', g: 'bath', tier: 'tall', w: 350, h: 1600, d: 320, y: 300, lim: [200, 600], r: [D({ sh: 2 }), D({ sh: 2 })] },
  mir: { n: 'Дзеркальна шафка', g: 'bath', tier: 'up', w: 800, h: 700, d: 150, y: 1200, lim: [400, 1500], r: [{ t: 'mirror', n: 2, sh: 2 }] },
  wm: { n: 'Колона: пральна внизу', g: 'bath', ...tall, w: 680, d: 620, pl: 0, full: 1, lim: [640, 800], r: [D({ n: 2, sh: 2 }), { t: 'wash', mm: 900 }] },
  box: { n: 'Свій корпус', g: 'bath', tier: 'low', w: 600, h: 800, d: 400, y: 0, r: [{ t: 'open', sh: 1 }] },
};
export const GROUPS = { low: 'Кухня, низ', up: 'Кухня, верх', tall: 'Пенали', ward: 'Шафа', bath: 'Ванна' };
const kind = m => KINDS[m.k] || KINDS.box;

// підлога для меблів — чиста: усе в 3D міряємо від неї
export const ceilAt = (room, w, x0, x1) => Math.min(hAt(room, w, x0), hAt(room, w, x1)) - floorT(room);
// предмет стіни у висотах від чистої підлоги
export const itemBox = (room, w, it) => { const r = resolve(room, w, it), F = floorT(room); return { ...r, y: r.y - F }; };
export function box(m) { const K = kind(m), v = k => num(m[k]) ? m[k] : K[k]; return { x: m.x || 0, y: v('y'), w: v('w'), h: v('h'), d: v('d'), K, name: m.name || K.n }; }
export const mods = room => room.walls.flatMap((w, i) => (w.mods || []).map(m => ({ m, i, ...box(m), hnd: room.hnd || '' })));
export const local = (s, x, z) => [s.p[0] + s.c * x - s.s * z, s.p[1] + s.s * x + s.c * z];
export const toLocal = (s, p) => { const a = p[0] - s.p[0], b = p[1] - s.p[1]; return [a * s.c + b * s.s, b * s.c - a * s.s]; };
const quad = (s, x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(p => local(s, ...p));
// сліди на підлозі: звичайний — один прямокутник, верхній кутовий — два
export const feet = (s, q) => q.K.ell ? [quad(s, q.x, q.x + q.w, 0, q.d), q.m.side === 'L' ? quad(s, q.x, q.x + q.d, q.d, q.K.ell) : quad(s, q.x + q.w - q.d, q.x + q.w, q.d, q.K.ell)] : [quad(s, q.x, q.x + q.w, 0, q.d)];
// наскільки перекриваються два опуклі чотирикутники, мм (≤0 — не перекриваються)
export function overlap(a, b) {
  let best = Infinity;
  for (const q of [a, b]) for (let i = 0; i < 4; i++) {
    const p = q[i], n = q[(i + 1) % 4], l = Math.hypot(n[0] - p[0], n[1] - p[1]); if (l < 1e-6) continue;
    const u = [(n[1] - p[1]) / l, (p[0] - n[0]) / l], A = a.map(v => v[0] * u[0] + v[1] * u[1]), B = b.map(v => v[0] * u[0] + v[1] * u[1]);
    best = Math.min(best, Math.max(...A) - Math.min(...B), Math.max(...B) - Math.min(...A));
  }
  return best;
}
const SKIP = ['apron', 'plinth', 'top'];
// перешкоди кімнати: двері й проходи займають місце перед собою, решта — свій об'єм
function blocks(room, lay) {
  return room.walls.flatMap((w, i) => w.items.filter(it => !SKIP.includes(it.type)).map(it => ({ it, i, r: itemBox(room, w, it) })).filter(({ r }) => (r.kind === 'cut' || r.kind === 'box') && !r.draft.includes('x')).filter(({ it }) => it.type !== 'niche')
    .map(o => { const cut = o.r.kind === 'cut', z0 = cut ? 0 : o.r.z, z1 = cut ? (o.it.type === 'window' ? Math.max(20, o.r.d || 0) : 100) : o.r.z + o.r.d; return { ...o, cut, z1, q: quad(lay.segs[o.i], o.r.x, o.r.x + o.r.w, z0, z1), y0: o.r.y, y1: o.r.y + o.r.h }; }));
}

export function modCheck(room) {
  const out = [], lay = layout(room), all = mods(room), B = blocks(room, lay), add = (k, t, q) => out.push({ k, t, id: q.m.id }), poly = lay.pts.slice(0, room.walls.length);
  all.forEach((q, a) => {
    const nm = `${wname(q.i)}: ${q.name.toLowerCase()}`, s = lay.segs[q.i], F = feet(s, q), C = ceilAt(room, room.walls[q.i], q.x, q.x + q.w);
    if (q.x < -.5 || q.x + q.w > s.L + .5) add('e', `${nm} виходить за стіну на ${R(Math.max(-q.x, q.x + q.w - s.L))} мм`, q);
    else F.forEach((f, k) => {
      if (k) return;
      // криві кути: передні роги модуля не мають заходити за сусідню стіну
      [[3, -1], [2, 1]].forEach(([c, d]) => { const n = room.walls.length, j = room.closed ? (q.i + d + n) % n : q.i + d; if (!lay.segs[j] || j === q.i || cornerAngle(room, d > 0 ? q.i : j) >= 180) return; const [x, z] = toLocal(lay.segs[j], f[c]); if (z < -3 && x > -1 && x < lay.segs[j].L + 1) add('w', `${nm}: кут кривий, заходить у стіну ${wname(j)} на ${R(-z)} мм`, q); });
    });
    if (q.y + q.h > C + .5) add('e', `${nm} вищий за стелю на ${R(q.y + q.h - C)} мм`, q);
    if (q.K.lim && (q.w < q.K.lim[0] || q.w > q.K.lim[1])) add('w', `${nm}: ширина ${R(q.w)} незвична, звично ${q.K.lim.join('–')}`, q);
    if (q.hnd === 'gola' && q.m.k === 'tf' && q.w < 648) add('w', `${nm}: з вертикальною gola у базі 648 завширшки, тут ${R(q.w)}`, q);
    if (q.K.fix && !q.K.fix.some(v => Math.abs(v - q.w) < .5)) add('w', `${nm}: буває лише ${q.K.fix.join(' або ')}`, q);
    for (let b = a + 1; b < all.length; b++) {
      const o = all[b]; if (q.y + q.h <= o.y + .5 || o.y + o.h <= q.y + .5) continue;
      const v = Math.max(...F.flatMap(f => feet(lay.segs[o.i], o).map(g => overlap(f, g)))); if (v > 1) add('e', `${nm} налазить на «${o.name.toLowerCase()}» (${wname(o.i)}) на ${R(v)} мм`, q);
    }
    const ob = evade(q.m) === 'no' ? [] : inside(room, q, lay).filter(o => !o.small && can(o.it) && !(o.b[1] < tech(q.K) && o.b[5] > 60)), L = ob.length && evade(q.m) === 'less' ? lesser(q, ob) : null, ids = new Set(ob.map(o => o.it.id));
    if (L) add('w', `${nm}: через «${[...new Set(ob.map(o => itemName(o.it).toLowerCase()))].join('», «')}» корпус менший, ${R(L.w)}×${R(L.h)}, глибина ${R(q.d - L.bk)}`, q);
    else ids.forEach(id => { const l = ob.filter(o => o.it.id === id), o = l[0], b = [0, 1, 2].map(i => Math.min(...l.map(o => o.b[i]))).concat([3, 4, 5].map(i => Math.max(...l.map(o => o.b[i])))); add('w', `${nm}: виріз під «${itemName(o.it).toLowerCase()}» ${R(Math.min(b[3] + GAP, q.x + q.w) - Math.max(b[0] - GAP, q.x))}×${R(Math.min(b[4] + GAP, q.y + q.h) - Math.max(b[1] - GAP, q.y))}, ${b[5] + GAP > q.d - 20 ? 'і фасад ріжеться' : 'фасад цілий'}`, q); });
    B.forEach(o => {
      if (ids.has(o.it.id) || q.y + q.h <= o.y0 + (o.it.type === 'window' ? 5 : .5) || o.y1 <= q.y + .5) return; const v = Math.max(...F.map(f => overlap(f, o.q))); if (v <= 1) return;
      const t = itemName(o.it).toLowerCase(); add(o.it.type === 'window' ? 'w' : 'e', o.cut ? `${nm} перекриває «${t}» на ${R(v)} мм` : `${nm} впирається в «${t}» на ${R(v)} мм`, q);
    });
  });
  counters(room).forEach(c => B.forEach(o => { const t = R(c.y + TOP_T - o.y0); if (o.it.type === 'window' && o.i === c.i && t > 0 && c.y < o.y1 && c.x0 < o.r.x + o.r.w - 1 && c.x1 > o.r.x + 1 && !out.some(z => z.win === o.it.id)) out.push({ win: o.it.id, k: 'w', t: `${wname(c.i)}: верх стільниці ${R(c.y + TOP_T)} вищий за низ вікна на ${t} мм` }); }));
  // мийка там, де каналізація
  all.filter(q => q.K.on === 'sink' || q.K.on === 'bowl').forEach(q => { const w = room.walls[q.i], p = w.items.filter(i => i.type === 'sewer' && num(i.x)).map(i => { const r = resolve(room, w, i); return r.x + r.w / 2; }); if (p.length && !p.some(x => x > q.x && x < q.x + q.w)) { const d = Math.min(...p.map(x => x < q.x ? q.x - x : x - q.x - q.w)); add('w', `${wname(q.i)}: каналізація поза «${q.name.toLowerCase()}», ${R(d)} мм убік`, q); } });
  return out;
}

// ---------- перешкоди всередині корпуса: виступ, балка, радіатор, труба. Бокси в осях стіни модуля: [x0, y0, z0, x1, y1, z1]
const OPEN = ['door', 'window', 'arch', 'niche', 'apron', 'plinth', 'top'];
export function inside(room, q, lay = layout(room)) {
  const out = [], s = lay.segs[q.i], far = q.K.ell ? Math.max(q.d, q.K.ell) : q.d;
  room.walls.forEach((w, i) => w.items.forEach(it => {
    if (OPEN.includes(it.type)) return; const r = itemBox(room, w, it); if (r.draft.includes('x')) return; const small = r.kind === 'path' || r.kind === 'point', put = (x0, y0, z0, x1, y1, z1) => {
      if (i !== q.i) { const c = quad(lay.segs[i], x0, x1, z0, z1).map(p => toLocal(s, p)), X = c.map(p => p[0]), Z = c.map(p => p[1]); x0 = Math.min(...X); x1 = Math.max(...X); z0 = Math.min(...Z); z1 = Math.max(...Z); }
      const v = [Math.min(x1, q.x + q.w) - Math.max(x0, q.x), Math.min(y1, q.y + q.h) - Math.max(y0, q.y), Math.min(z1, far) - Math.max(z0, q.K.bk || 0)]; if (v.every(a => a > 1)) out.push({ it, small, b: [x0, y0, z0, x1, y1, z1], v });
    };
    if (r.pts) r.pts.slice(1).forEach((p, j) => { const o = r.pts[j], e = r.d / 2, F = floorT(room); put(Math.min(p[0], o[0]) - e, Math.min(p[1], o[1]) - e - F, r.z, Math.max(p[0], o[0]) + e, Math.max(p[1], o[1]) + e - F, r.z + r.d); });
    else if (r.kind === 'point') put(r.x, r.y, r.z, r.x + r.w, r.y + r.h, r.z + ({ cold: 60, hot: 60, sewer: 120, gas: 90 }[it.type] || 15)); else put(r.x, r.y, r.z, r.x + r.w, r.y + r.h, r.z + r.d);
  }));
  return out;
}
// що корпус може обійти: будівельне, труби, радіатор; техніку з моделлю — ні
const EVADE = ['column', 'beam', 'pipe', 'run', 'radiator', 'meter', 'boiler', 'panel', 'other'], can = it => EVADE.includes(it.type) && !(it.type === 'other' && it.m);
export const evadable = can;
// перешкода мілка: фасад лишається цілим, а корпус її обходить
const TECH = ['oven', 'mw', 'mach', 'cold', 'fridge', 'wash'], tech = K => K.r.some(r => TECH.includes(r.t)) && (K.tier === 'tall' ? 2060 : Infinity); // до якої висоти техніка: там різати не можна
const shallow = (o, d, hard) => can(o.it) && o.r.kind === 'box' && o.r.z + o.r.d <= (hard && o.y0 < hard ? 60 : d - 150);
const minus = (a, o) => {
  if ([0, 1, 2].some(i => o[i] >= a[i + 3] - .01 || o[i + 3] <= a[i] + .01)) return [a]; const r = [], c = [...a];
  for (const i of [1, 0, 2]) { if (o[i] > c[i]) { const t = [...c]; t[i + 3] = o[i]; r.push(t); c[i] = o[i]; } if (o[i + 3] < c[i + 3]) { const t = [...c]; t[i] = o[i + 3]; r.push(t); c[i + 3] = o[i + 3]; } } return r;
};
const GAP = 10;
// що робить модуль із перешкодою: cut — виріз у корпусі, less — менший корпус, no — нічого
export const evade = m => m.ev || 'cut';
// менший корпус: балка згори опускає верх, глибокий виступ скраю звужує, решта відсуває корпус від стіни. null — не виходить
export function lesser(q, ob) {
  let x = q.x, x1 = q.x + q.w, h = q.h, bk = q.K.bk || 0;
  ob.filter(o => !o.small && can(o.it)).forEach(({ b }) => {
    if (b[1] > q.y + q.h * .5 && b[4] >= q.y + q.h - 30) h = Math.min(h, b[1] - GAP - q.y);
    else if (b[5] + GAP <= q.d - 130) bk = Math.max(bk, b[5] + GAP);
    else if (b[0] - q.x < q.x + q.w - b[3]) x = Math.max(x, b[3] + GAP); else x1 = Math.min(x1, b[0] - GAP);
  });
  return h < 200 || x1 - x < 150 || q.K.cor && x1 - x < q.w ? null : { x: Math.ceil(x), w: Math.floor(x1) - Math.ceil(x), h: Math.floor(h), bk };
}
// решітка замість глухого фасаду: рейки 40 мм через 20
const grille = P => P.splice(0, P.length, ...P.flatMap(p => { if (p.c !== 'front') return [p]; const [x0, y0, z0, x1, y1, z1] = p.b, n = Math.floor((y1 - y0 - 40) / 60), k = n > 1 ? (y1 - y0 - 40) / n : 0, e = Math.min(40, (x1 - x0) / 4); return !k ? [p] : [{ ...p, b: [x0, y0, z0, x0 + e, y1, z1] }, { ...p, b: [x1 - e, y0, z0, x1, y1, z1] }, ...Array.from({ length: n + 1 }, (_, i) => ({ ...p, b: [x0 + e, y0 + i * k, z0, x1 - e, y0 + i * k + 40, z1] }))]; }));
export function build(room, q, lay) {
  const ob = inside(room, q, lay), ev = evade(q.m), L = ev === 'less' && lesser(q, ob), P = parts(L ? { ...q, ...L } : q); if (ev !== 'no' && q.m.gr) grille(P); if (ev === 'no' || !ob.length) return P;
  const cut = ob.filter(o => o.small || can(o.it)).map(o => o.b.map((v, i) => v + (i < 3 ? -1 : 1) * (o.small ? 5 : GAP)));
  return P.flatMap(p => cut.reduce((l, o) => l.flatMap(b => minus(b, o)), [p.b]).map(b => ({ ...p, b })));
}

// ---------- з чого складається корпус, як у базі: бокси в осях стіни, f — фасад (ховається), c — матеріал
// профілі gola з бази (Ferro Fiori): L 50 мм під стільницею, C 70 мм між фасадами, вертикальний у пеналі холодильника; глибина 25
const GROWS = { d2: [0, 371], d3: [206, 194, 371], to: [0, 406, 600, 382], tv: [0, 771] };
export function parts(q) {
  if (q.hnd === 'gola' && q.m?.k === 'tf') { // збоку ліворуч: лицева боковина 18 і профіль 30
    const x = q.x, a = (c, b, f) => ({ c, b, f: !!f }), y = q.y + 100, y1 = q.y + q.h, z = q.d - 45; return [a('front', [x, y, 17, x + 18, y1, q.d]), a('handle', [x + 18, y, z - 12, x + 48, y1, z - 7]), a('handle', [x + 41, y, z - 7, x + 48, y1, z + 20]), a('plinth', [x, q.y, q.d - 92, x + 48, y - 2, q.d - 77], 1), ...parts({ ...q, hnd: '', x: x + 48, w: q.w - 48 })];
  }
  const out = panels(q), G = out.filter(p => p.cut).map(p => p.cut); return G.length ? out.flatMap(p => p.cut || p.c !== 'body' && p.c !== 'white' && !(p.c === 'steel' && q.K.r[0].t === 'mach') ? [p] : G.reduce((l, g) => l.flatMap(b => minus(b, g)), [p.b]).map(b => ({ ...p, b }))) : out;
}
function panels(q) {
  const { K } = q, gola = q.hnd === 'gola' && ['low', 'tall'].includes(K.g), grip = ['bar', 'trim'].includes(q.hnd) ? q.hnd : '', out = [], x0 = q.x, x1 = q.x + q.w, y1 = q.y + q.h, side = q.m?.side || 'L', add = (c, a, f) => { if (a[3] - a[0] > .5 && a[4] - a[1] > .5 && a[5] - a[2] > .5) out.push({ c, b: a, f: !!f }); };
  const pl = Math.min(K.pl || 0, q.h / 3), yb = q.y + pl, open = K.r.every(r => r.t === 'open'), up = K.tier === 'up', zc = open ? q.d : q.d - (up ? 18 : 20), zf = q.d - T, zb = (q.bk ?? K.bk ?? 0) + 3, legs = (a, b) => [a + 20, b - 60].forEach(x => [zb + 20, zc - 142].forEach(z => add('dark', [x, q.y, z, x + 40, yb, z + 40])));
  // профіль gola: t = L або C, yy — низ; cut вирізає його місце з боковин
  const golaP = (t, a, b, yy) => { const g = (y0, z0, yt, z1) => add('handle', [a, yy + y0, zc - 25 + z0, b, yy + yt, zc - 25 + z1]), n = out.length, H = t === 'L' ? 50 : 70; if (t === 'L') { g(0, 7, 6, 25); g(5, 4, 13, 11); g(12, 0, 50, 5); } else { g(0, 7, 6, 25); g(5, 4, 12, 11); g(11, 0, 59, 5); g(58, 4, 65, 11); g(64, 7, 70, 25); } out.slice(n).forEach(p => { p.cut = [a - 1, yy, zc - 25, b + 1, yy + H, zc + 1]; }); };
  // накладні: скоба 156×8×25 (GIFF 128) або торцева TRIM 38×13 завдовжки 295…895. Фасад [xa, a, xb, b]; lay — поперек (шухляда), hg — бік петель
  const handle = (xa, a, xb, b, lay, hg) => {
    if (!grip || b - a < 60) return; const high = a > 1300 || up, z = q.d, w = xb - xa;
    if (grip === 'bar') {
      if (lay) { const c = (xa + xb) / 2, h = Math.min(78, w / 2 - 10), y = b - Math.min(50, (b - a) / 2); add('handle', [c - h, y - 4, z + 17, c + h, y + 4, z + 25], 1); for (const x of [c - h, c + h - 8]) add('handle', [x, y - 4, z, x + 8, y + 4, z + 17], 1); }
      else { const x = hg === 'L' ? xb - 44 : xa + 36, y = high ? a + 50 : b > 1400 ? Math.max(a + 50, 950) : b - 206; add('handle', [x, y, z + 17, x + 8, Math.min(y + 156, b - 20), z + 25], 1); for (const e of [y, Math.min(y + 156, b - 20) - 8]) add('handle', [x, e, z, x + 8, e + 8, z + 17], 1); }
      return;
    }
    const size = l => [895, 595, 445, 395, 295].find(v => v <= l + .6) || l;
    if (!lay && !high && b > 1400) { const l = size(Math.min(600, b - a)), y = Math.max(a, 950), e = Math.min(y + l, b), L = hg === 'L'; add('handle', L ? [xb, y, z - 18, xb + 2.5, e, z + 20] : [xa - 2.5, y, z - 18, xa, e, z + 20], 1); add('handle', L ? [xb - 10, y, z + 17, xb, e, z + 20] : [xa, y, z + 17, xa + 10, e, z + 20], 1); return; }
    const l = size(w) / 2, c = (xa + xb) / 2; add('handle', high ? [c - l, a - 3, z - 18, c + l, a, z + 20] : [c - l, b, z - 18, c + l, b + 3, z + 20], 1); add('handle', high ? [c - l, a, z + 17, c + l, a + 10, z + 20] : [c - l, b - 10, z + 17, c + l, b, z + 20], 1);
  };
  const plinth = (a, b) => add('plinth', [a, q.y, q.d - 92, b, yb - 2, q.d - 77], 1);
  if (K.ell) { // Г-подібний верхній 700×700: дно й верх буквою Г, два фасади на внутрішньому розі
    const L = side === 'L', E = K.ell, w = q.d - 18, X = (a, b) => L ? [x0 + x1 - b, x0 + x1 - a] : [a, b], put = (c, a, b, ya, yy, za, z, f) => { const [p, r] = X(a, b); add(c, [p, ya, za, r, yy, z], f); }, a = x1 - q.d;
    for (const [y, t] of [[yb, 18], [y1 - 18, 18], [(yb + y1) / 2 - 9, 18]]) { put('body', x0, x1, y, y + t, 20, w); put('body', a + 18, x1, y, y + t, w, E); }
    put('body', x0, x0 + 18, yb + 18, y1 - 18, 0, w); put('body', a + 18, x1, yb + 18, y1 - 18, E - 18, E); put('body', x1 - 38, x1 - 20, yb + 18, y1 - 18, 20, E - 18); put('back', x0 + 8, x1 - 28, yb + 8, y1 - 2, 16.8, 19.8);
    put('front', x0 + 1.5, a - 3 + 18, yb, y1 - 2, w, q.d, 1); put('front', a, a + 18, yb, y1 - 2, q.d + 3, E - 1.5, 1);
    if (grip === 'bar') { put('handle', a - 25, a - 17, yb + 50, yb + 206, E - 48, E - 40, 1); for (const y of [yb + 50, yb + 198]) put('handle', a - 17, a, y, y + 8, E - 48, E - 40, 1); }
    if (grip === 'trim') { put('handle', a - 20, a + 18, yb - 3, yb, q.d + 20, E - 20, 1); put('handle', a - 20, a - 17, yb, yb + 10, q.d + 20, E - 20, 1); } return out;
  }
  const one = K.r.length === 1 && K.r[0].t, mach = one === 'mach', solo = K.free && one === 'oven', hang = up && !open;
  // кутовий нижній: корпус 960, далі 103 мм до стіни; фасад, планка і глуха фальшпанель
  const cor = K.cor ? Math.max(400, q.w - 103) : 0, bx0 = cor && side === 'L' ? x1 - cor : x0, bx1 = cor && side === 'R' ? x0 + cor : x1;
  if (pl) { if (K.legs && !solo) { legs(bx0, bx1); if (cor) { const l = side === 'L' ? x0 : x1 - TOP_D; add('plinth', side === 'L' ? [l + TOP_D - 85, q.y, q.d - 92, x1, yb - 2, q.d - 77] : [x0, q.y, q.d - 92, l + 85, yb - 2, q.d - 77], 1); } else plinth(x0, x1); } else add('plinth', [x0, q.y, 40, x1, yb, q.d - 70]); }
  const wood = !(mach || solo), full = K.r.some(r => r.t === 'fridge');
  if (!wood) add('steel', [x0 + 3, yb, 20, x1 - 3, y1 - 3, zc]);
  else if (hang) { add('body', [x0, yb + T, 20, x0 + T, y1, zc]); add('body', [x1 - T, yb + T, 20, x1, y1, zc]); add('body', [x0 + T, y1 - T, 20, x1 - T, y1, zc]); add('body', [x0, yb, 0, x1, yb + T, zc - 25]); add('back', [x0 + 12, yb + 10, 17, x1 - 13, y1 - 1, 20]); }
  else {
    for (const x of [bx0, bx1 - T]) add('body', [x, full ? yb : yb + T, zb, x + T, y1, zc]); if (!full) add('body', [bx0, yb, zb, bx1, yb + T, zc]);
    // нижні зверху відкриті: дві царги; мийка без задньої стінки й царг, царга ззаду внизу
    if (K.on === 'sink') add('body', [bx0 + T, yb + T, zb, bx1 - T, yb + T + 100, zb + T]);
    else if (K.g === 'low' && K.top) { if (!K.nb) add('body', [bx0 + T, y1 - T, zc - 100, bx1 - T, y1, zc]); if (!K.nb && !cor) add('body', [bx0 + T, y1 - T, zb, bx1 - T, y1, zb + 100]); }
    else add('body', [bx0 + T, y1 - T, zb, bx1 - T, y1, zc]);
    if (!K.nb) add(cor ? 'body' : 'back', [bx0 + 1.5, yb + 1.5, zb - 3, bx1 - 1.5, y1 - 1.5, zb]);
  }
  // висоти рядків: задані, решта порівну; якщо не влазить, стискаємо все
  const gr = gola && GROWS[q.m?.k], rows = gr ? K.r.map((r, i) => ({ ...r, mm: gr[i] || undefined })) : K.r, hob = K.r.some(r => r.t === 'oven'), golaL = gola && K.g === 'low' && !hob;
  if (golaL) golaP('L', bx0, bx1, y1 - 51);
  const H = y1 - yb, mm = rows.reduce((s, r) => s + (r.mm || 0), 0), fr = rows.filter(r => !r.mm).length, k = mm > H * (fr ? .88 : 1) ? H * (fr ? .88 : 1) / mm : 1, rest = fr ? (H - mm * k) / fr : 0;
  let fx0 = bx0, fx1 = bx1;
  if (cor) { const R_ = side === 'R', dw = Math.min(448.5, cor * .47), X = (a, b) => R_ ? [x0 + a, x0 + b] : [x1 - b, x1 - a], put = (c, a, b, za, zz, f) => { const [p, r] = X(a, b); add(c, [p, yb, za, r, y1 - 3, zz], f); }; if (R_) fx1 = x0 + dw; else fx0 = x1 - dw; put('front', dw + 1.5, dw + 67.5, zf, q.d, 1); put('body', dw + 67.5, cor, zf, q.d); put('front', dw + 19.5, dw + 37.5, q.d, q.d + 62, 1); }
  let y = y1;
  rows.forEach((r, i) => {
    const h = r.mm ? r.mm * k : rest, a = y - h, b = y, nx = rows[i + 1]; y = a;
    if (nx && wood && !(r.t === 'draw' && nx.t === 'draw') && !(r.t === 'cold' && nx.t === 'cold')) add('body', r.t === 'mw' ? [x0 + T, a, zb, x1 - T, a + T, zc] : [bx0 + T, a - T, zb, bx1 - T, a, zc]);
    const z0 = hang ? 20 : zb, shelf = (n, xa = bx0 + T, xb = bx1 - T, c = 'body') => { for (let s = 1; s <= n; s++) { const yy = a + h * s / (n + 1); add(c, [xa + .5, yy - (c === 'body' ? 9 : 3), z0, xb - .5, yy + (c === 'body' ? 9 : 3), zc - 5]); } };
    const rod = (xa, xb) => add('steel', [xa, b - 90, (z0 + zc) / 2 - 12, xb, b - 66, (z0 + zc) / 2 + 12]), last = y1 - (hang ? 2 : 3);
    // межі фасаду: звичайно зазор 3 мм, з gola відступ під профіль
    let fa = a, fb = Math.min(b - 3, last);
    if (gola) { const k = q.m?.k, end = rows.length - 1; if (golaL && !i) fb = y1 - 30;
      if (k === 'd2' || k === 'd3') { if (i === end) { fb = b - 15; golaP('C', x0, x1, b - 35); } else if (i === end - 1) fa = a + 15; }
      if (k === 'to') { if (!i) { fa = a + 48; golaP('C', x0, x1, a - 2); } if (i === end) { fb = b - 30; golaP('L', x0, x1, b - 51); } }
      if (k === 'tv' && i === end) { fb = b - 30; golaP('C', x0, x1, b - 50); }
      if (k === 'tff' && !i) { fa = a + 35; golaP('C', x0, x1, a - 15); } }
    const face = (c, xa = fx0, xb = fx1, hg = r.hg || 'L', lay) => { add(c, [xa + 1.5, fa, zf, xb - 1.5, fb, q.d], 1); if (['front', 'glass'].includes(c)) handle(xa + 1.5, fa, xb - 1.5, fb, lay, hg); };
    if (r.t === 'door' || r.t === 'mirror' || r.t === 'glass') {
      const n = r.n || 1, sw = (fx1 - fx0) / n, c = r.t === 'door' ? 'front' : r.t; shelf(h < 350 ? 0 : r.sh || 0, undefined, undefined, c === 'glass' ? 'glass' : 'body'); if (r.rod) rod(x0 + T, x1 - T);
      for (let j = 0; j < n; j++) { const xa = fx0 + sw * j, xb = xa + sw; face(c, xa, xb, n > 1 ? j % 2 ? 'R' : 'L' : cor ? side === 'L' ? 'R' : 'L' : r.hg); if (c === 'glass') { const a = fa, t = fb, z = [zf - .5, q.d + .5]; add('dark', [xa + 1.5, a, z[0], xa + 19, t, z[1]], 1); add('dark', [xb - 19, a, z[0], xb - 1.5, t, z[1]], 1); add('dark', [xa + 19, a, z[0], xb - 19, a + 18, z[1]], 1); add('dark', [xa + 19, t - 18, z[0], xb - 19, t, z[1]], 1); } }
    } else if (r.t === 'draw') { face('front', fx0, fx1, 'L', 1); const t = Math.min(h - 45, h < 220 ? 84 : 200), zd = Math.max(zb + 18, zc - 502); add('body', [fx0 + 37, a + 25, zd + 18, fx1 - 37, a + 43, zc - 12]); add('body', [fx0 + 37, a + 43, zd, fx1 - 37, a + 25 + t, zd + 18]); add('white', [fx0 + 20, a + 20, zd, fx0 + 37, a + 20 + t, zc - 12]); add('white', [fx1 - 37, a + 20, zd, fx1 - 20, a + 20 + t, zc - 12]); }
    else if (r.t === 'open') shelf(r.sh);
    else if (r.t === 'slide') { const n = Math.max(2, Math.ceil(q.w / 1000)), mid = R(n / 2), xm = x0 + q.w * mid / n; add('body', [xm - T / 2, yb + T, zb, xm + T / 2, y1 - T, zc - 90]); shelf(r.sh, xm + T / 2); rod(x0 + T, xm); for (let j = 0; j < n; j++) { const z = j % 2 ? q.d - 70 : q.d - 30; add(j % 2 ? 'mirror' : 'front', [x0 + q.w * j / n - (j ? 12 : 0), yb + 10, z, x0 + q.w * (j + 1) / n + 12 * (j < n - 1), y1 - 10, z + 28], 1); } }
    else if (r.t === 'cold') { face('front'); add('steel', [x0 + 30, a + (nx ? 0 : 37), zb + 3, x1 - 30, b - (i && K.r[i - 1].t === 'cold' ? 0 : 22), zc]); }
    else if (r.t === 'oven' || r.t === 'mw') {
      const ov = r.t === 'oven', lo = ov ? a + (K.g === 'low' && !solo ? -3 : 0) : a + T, hi = b - (ov && K.g === 'tall' ? 6 : 3), H2 = hi - lo; add('steel', [x0 + (ov ? 20 : 30), lo + 2, ov ? 60 : Math.max(zb, zc - 270), x1 - (ov ? 20 : 30), hi - 2, zc]); add('steel', [x0 + 2, lo, zc, x1 - 2, hi, q.d]);
      if (ov) { add('dark', [x0 + 6, lo + 6, q.d, x1 - 6, hi - H2 * .19, q.d + 3]); add('dark', [x0 + q.w * .33, hi - H2 * .13, q.d, x1 - q.w * .33, hi - H2 * .06, q.d + 2]); add('steel', [x0 + 45, hi - H2 * .245, q.d + 32, x1 - 45, hi - H2 * .21, q.d + 48]); for (const x of [x0 + 45, x1 - 65]) add('steel', [x, hi - H2 * .245, q.d + 3, x + 20, hi - H2 * .21, q.d + 32]); }
      else { add('dark', [x0 + 20, lo + 20, q.d, x1 - 130, hi - 20, q.d + 3]); add('dark', [x1 - 105, lo + H2 * .6, q.d, x1 - 25, hi - 30, q.d + 2]); }
    } else if (r.t === 'mach') face('front', fx0, fx1, 'L', 1);
    else if (r.t === 'hood') add('steel', [x0 + 20, a, 20, x1 - 20, b - 4, q.d + 30]);
    else if (r.t === 'fridge') { const c = a + Math.min(h, 2030) * .36, t = a + Math.min(h, 2030), m = (x0 + x1) / 2, w = Math.min(300, q.w / 2 - 22), z = Math.max(q.d + 164, 700); add('steel', [m - w, a + 5, 42, m + w, t, z - 60]); add('steel', [m - w, a + 40, z - 56, m + w, c - 4, z]); add('steel', [m - w, c + 4, z - 56, m + w, t, z]); add('dark', [m - w + 30, c - 40, z, m - w + 210, c - 22, z + 14]); add('dark', [m - w + 30, c + 22, z, m - w + 210, c + 40, z + 14]); add('body', [x0 + T, a, zb, x1 - T, a + 100, zb + T]); }
    else if (r.t === 'wash') { const c = (x0 + x1) / 2, w = Math.min(600, q.w - 40), t = Math.min(a + 850, b - 20); add('white', [c - w / 2, a + 10, 30, c + w / 2, t, q.d - 20]); add('dark', [c - 170, a + 250, q.d - 20, c + 170, a + 590, q.d - 8]); add('steel', [c - w / 2 + 20, t - 110, q.d - 20, c + w / 2 - 20, t - 25, q.d - 14]); }
  });
  if (K.on === 'bowl') { add('top', [x0, y1, 0, x1, y1 + 20, q.d + 5]); const c = (x0 + x1) / 2, w = Math.min(520, q.w - 60) / 2; add('white', [c - w, y1 + 20, 60, c + w, y1 + 130, q.d - 30]); add('steel', [c - 15, y1 + 130, 75, c + 15, y1 + 290, 105]); add('steel', [c - 12, y1 + 266, 105, c + 12, y1 + 290, 215]); }
  const z = K.top ? y1 + TOP_T : y1;
  if (K.on === 'hob') add('dark', [x0 + 20, z, 60, x1 - 20, z + 6, 550]);
  if (K.on === 'sink') { const c = (x0 + x1) / 2, w = Math.min(500, q.w - 80) / 2; add('steel', [c - w, z, 90, c + w, z + 5, 510]); add('dark', [c - w + 30, z + 5, 130, c + w - 30, z + 7, 480]); add('steel', [c - 14, z, 45, c + 14, z + 280, 73]); add('steel', [c - 12, z + 256, 73, c + 12, z + 280, 240]); }
  return out;
}
// стільниця над нижніми, що стоять упритул. Де стільницю вже заміряно, своєї не малюємо
export function counters(room) {
  const out = [], all = mods(room);
  room.walls.forEach((w, i) => {
    if (w.items.some(t => t.type === 'top')) return;
    const L = wlen(w), a = all.filter(q => q.i === i && q.K.top).sort((p, q) => p.x - q.x); let c = null;
    a.forEach(q => { const t = q.y + q.h; if (c && Math.abs(c.y - t) < 1 && q.x - c.x1 < 21) c.x1 = Math.max(c.x1, q.x + q.w); else out.push(c = { i, x0: q.x, x1: q.x + q.w, y: t, d: TOP_D }); });
    // кутова частина сусіда вже доходить до стіни: підводимо впритул
    const n = room.walls.length, near = d => { const j = room.closed ? (i + d + n) % n : i + d; return j !== i && all.some(q => q.i === j && q.K.top && (d < 0 ? q.x + q.w > wlen(room.walls[j]) - 30 : q.x < 30)); };
    out.filter(o => o.i === i).forEach(o => { if (near(-1) && o.x0 > TOP_D && o.x0 < TOP_D + 30) o.x0 = TOP_D; if (near(1) && o.x1 < L - TOP_D && o.x1 > L - TOP_D - 30) o.x1 = L - TOP_D; });
  });
  return out;
}

// ---------- вільні місця й автоматична розстановка
export function spans(room, i, y0, y1, d, { self = false, min = 1, taken = [], hard = false } = {}) {
  const lay = layout(room), s = lay.segs[i], L = s.L, busy = [], strip = quad(s, 0, L, 1, d), B = blocks(room, lay);
  const put = (q, pad = 0) => { if (overlap(strip, q) <= 1) return; const x = q.map(p => toLocal(s, p)).map(p => p[0]); busy.push([Math.min(...x) - pad, Math.max(...x) + pad]); };
  B.forEach(o => { if (!(o.i === i && shallow(o, d, hard)) && o.y1 > y0 + 1 && o.y0 < y1 - (o.it.type === 'window' ? 5 : 1)) put(o.q); });
  mods(room).forEach(q => { if ((q.i === i && !self) || q.y + q.h <= y0 + 1 || q.y >= y1 - 1) return; feet(lay.segs[q.i], q).forEach(f => put(f, q.i === i ? 0 : q.K.ell ? 0 : q.K.cor ? COR_OFF - q.d : q.K.tier === 'low' ? Math.max(0, TOP_D - q.d) : 20)); });
  taken.forEach(q => put(q, 1));
  let free = [[0, L]];
  busy.forEach(([a, b]) => { free = free.flatMap(([x, y]) => b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(z => z[1] - z[0] > .5)); });
  return free.map(([a, b]) => [Math.ceil(a - .01) + 0, Math.floor(b + .01)]).filter(z => z[1] - z[0] >= min);
}
// висота верхніх — одна на кімнату: uy — низ, uh — висота
export const upY = room => num(room.uy) ? room.uy : UP_Y;
const golaW = (room, k) => k === 'tf' && room.hnd === 'gola' ? 648 : KINDS[k].w;
export function uppers(room) {
  const l = mods(room).filter(q => q.K.g === 'up'), C = Math.min(...(l.length ? l.map(q => ceilAt(room, room.walls[q.i], q.x, q.x + q.w)) : room.walls.map(w => ceilAt(room, w, 0, wlen(w))))), y = l.length ? l[0].y : upY(room), h = l.length ? l[0].h : newMod(room, room.walls[0], 'u2').h;
  return { n: l.length, y, h, top: R(C - y - h), C, mix: l.some(q => Math.abs(q.y - y) > .5 || Math.abs(q.h - h) > .5) };
}
// k: h — висота, y — низ, top — до стелі (низ лишається на місці). false — не влазить
export function setUppers(room, k, v) {
  const u = uppers(room), y = k === 'y' ? v : u.y, h = k === 'h' ? v : k === 'top' ? R(u.C - v - y) : u.h; if (h < 200 || y + h > u.C + .5) return false;
  room.uy = y; room.uh = h; mods(room).forEach(q => { if (q.K.g === 'up') Object.assign(q.m, { y, h }); }); return true;
}
export const topGap = (room, q) => R(ceilAt(room, room.walls[q.i], q.x, q.x + q.w) - q.y - q.h);
// ручки на всю кухню; вертикальна gola робить пенал холодильника ширшим на 48, як у базі
export function setHandles(room, v) {
  room.hnd = v; mods(room).filter(q => q.m.k === 'tf').forEach(q => { const was = [q.m.x, q.m.w], w = golaW(room, 'tf'); if (v === 'gola' ? q.w >= 648 : q.w !== 648) return; const atEnd = Math.abs(q.x + q.w - wlen(room.walls[q.i])) < 1; q.m.w = w; if (atEnd) q.m.x = q.x + q.w - w; const z = mods(room).find(o => o.m === q.m); if (clash(room, z).length || z.x < 0 || z.x + z.w > wlen(room.walls[q.i]) + .5) [q.m.x, q.m.w] = was; });
}
export function newMod(room, w, k, o = {}) {
  const K = KINDS[k], up = K.g === 'up', m = { id: uid(), k, x: 0, y: up ? upY(room) : K.y, w: golaW(room, k), h: up && num(room.uh) ? room.uh : K.h, d: K.d, ...o }; if (K.cor && !m.side) m.side = 'L';
  const C = ceilAt(room, w, 0, wlen(w)); if (K.full) m.h = Math.min(2750, Math.floor(C - 20)); else if (m.y + m.h > C - 10 && K.tier !== 'low') m.h = Math.max(300, Math.floor(C - 20 - m.y));
  return m;
}
// новий модуль стає у перше вільне місце; якщо місце вужче, підлаштовує ширину в дозволених межах. Немає місця — null, зверху на інший не ставить
export function addMod(room, i, k) {
  const w = room.walls[i], K = KINDS[k], m = newMod(room, w, k), L = wlen(w), free = spans(room, i, m.y, m.y + m.h, m.d, { self: true, hard: tech(K) });
  if (K.cor) { const l = free.find(f => f[0] < 1 && f[1] >= m.w), r = free.find(f => f[1] > L - 1 && f[1] - f[0] >= m.w), n = room.walls.length, has = d => room.closed || (i + d >= 0 && i + d < n); if (!l && !r) return null; m.side = r && (!l || has(1) && !has(-1)) ? 'R' : 'L'; if (l && r && has(1) && has(-1)) m.side = 'L'; m.x = m.side === 'R' ? Math.floor(L - m.w) : 0; }
  else if (!fit(m, K, free)) return null;
  (w.mods ||= []).push(m); return m;
}
function fit(m, K, free) {
  const f = free.find(f => f[1] - f[0] >= m.w); if (f) { m.x = f[0]; return true; }
  const room = Math.max(0, ...free.map(f => f[1] - f[0])), g = free.find(f => f[1] - f[0] === room), fw = K.fix?.filter(v => v <= room).pop(); if (!g) return false;
  if (fw) m.w = fw; else if (!K.fix && room >= (K.lim ? K.lim[0] : 150)) m.w = room; else return false; m.x = g[0]; return true;
}
const hits = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
// модулі тієї ж стіни, що сидять один в одному
export const clash = (room, q) => mods(room).filter(o => o.i === q.i && o.m !== q.m && hits(q, o));
// кого на стіні може замінити новий модуль: ті, що стоять на тій самій висоті
export function rivals(room, i, k) { const m = newMod(room, room.walls[i], k); return mods(room).filter(o => o.i === i && o.y < m.y + m.h - 1 && m.y < o.y + o.h - 1).sort((a, b) => a.x - b.x); }
// замінити модуль іншим: місце й ширина ті самі, якщо тип дозволяє. Повертає { m } або { need, has }: скільки треба й скільки є
export function swapMod(room, old, k) {
  const w = room.walls.find(z => z.mods?.includes(old)), i = room.walls.indexOf(w), was = w.mods, K = KINDS[k], o = box(old), m = newMod(room, w, k); if (K.g === o.K.g && K.tier === o.K.tier && !K.cor && !o.K.cor && !K.on === !o.K.on) Object.assign(m, { y: o.y, h: o.h, d: o.d });
  w.mods = was.filter(z => { if (z === old) return false; const b = box(z); return !hits({ ...o, y: m.y, h: m.h }, b) || hits(o, b) && b.K.tier !== o.K.tier; });
  if (K.cor) { const c = addMod(room, i, k); if (c) return { m: c }; w.mods = was; return { need: m.w, has: 0 }; }
  const c = o.x + o.w / 2, f = spans(room, i, m.y, m.y + m.h, m.d, { self: true, hard: tech(K) }).find(z => z[0] <= c && z[1] >= c), has = f ? f[1] - f[0] : 0, want = K.fix ? K.fix.filter(v => v <= Math.max(has, 0)).sort((a, b) => Math.abs(a - o.w) - Math.abs(b - o.w))[0] : Math.min(has, K.lim ? Math.max(K.lim[0], Math.min(K.lim[1], o.w)) : o.w), least = K.fix ? K.fix[0] : K.lim ? K.lim[0] : 150;
  if (!want || want < least) { w.mods = was; return { need: least, has }; }
  m.w = want; m.x = Math.max(f[0], Math.min(o.x, f[1] - want)); if (old.ev) m.ev = old.ev; if (old.gr) m.gr = old.gr; w.mods.push(m); return { m };
}
export function toFree(room, m) {
  const q = mods(room).find(z => z.m === m), w = room.walls[q.i], was = w.mods; w.mods = was.filter(z => z !== m); const f = spans(room, q.i, q.y, q.y + q.h, q.d, { self: true, hard: tech(q.K) }).filter(z => z[1] - z[0] >= q.w).sort((a, b) => Math.abs(a[0] - q.x) - Math.abs(b[0] - q.x))[0]; w.mods = was;
  if (!f || q.K.cor) return false; m.x = Math.max(f[0], Math.min(q.x, f[1] - q.w)); return true;
}
// після перетягування: якщо модуль упав на сусіда, міняються місцями, інакше вертається, звідки взяли. true — щось змінено
export function settle(room, i, m, x0) {
  const w = room.walls[i], all = () => mods(room), me = () => all().find(q => q.m === m), q = me(), on = clash(room, q); if (!on.length) return '';
  const o = on.sort((a, b) => Math.abs(a.x + a.w / 2 - q.x - q.w / 2) - Math.abs(b.x + b.w / 2 - q.x - q.w / 2))[0];
  if (!o.K.cor && !q.K.cor && o.m.x !== undefined) { const a = Math.min(x0, o.x), b = Math.max(x0 + q.w, o.x + o.w), ox = o.m.x; if (x0 < o.x) { o.m.x = a; m.x = b - q.w; } else { m.x = a; o.m.x = b - o.w; } if (!clash(room, me()).length && !clash(room, all().find(z => z.m === o.m)).length) return 'swap'; o.m.x = ox; }
  m.x = x0; return 'back';
}
// у проміжок a…b: обов'язкові модулі стоять біля своїх місць, решту довжини ділять звичайні
function run(a, b, must, fill, min) {
  const put = [], it = must.filter(q => q.w <= b - a).sort((p, q) => p.at - q.at); let used = 0;
  const keep = it.filter(q => (used += q.w) <= b - a);
  let lo = a; keep.forEach((q, k) => { const tail = keep.slice(k + 1).reduce((s, z) => s + z.w, 0); let x = Math.max(lo, Math.min(R(q.at - q.w / 2), b - tail - q.w)); if (x - lo < min) x = lo; if (b - tail - x - q.w < min && k === keep.length - 1) x = b - q.w - (b - q.w - lo >= min || b - q.w - lo < 1 ? 0 : b - q.w - lo); put.push({ k: q.k, x, w: q.w, ...(q.side ? { side: q.side } : {}) }); lo = x + q.w; });
  const gaps = []; lo = a; put.forEach(q => { gaps.push([lo, q.x]); lo = q.x + q.w; }); gaps.push([lo, b]); let c = 0;
  gaps.forEach(([x, y]) => { const len = y - x; if (len < min) return; const { max } = fill, n = Math.max(1, Math.ceil(len / max)), one = Math.floor(len / n); for (let j = 0; j < n; j++) { const w = j === n - 1 ? len - one * (n - 1) : one; put.push({ k: fill.k(w, c++), x: x + one * j, w }); } });
  return put.sort((p, q) => p.x - q.x);
}
const FILL = {
  low: { max: 900, k: (w, c) => w < 400 ? 'f1l' : c % 2 ? w >= 600 ? 'f2' : 'f1l' : 'd3' },
  up: { max: 900, k: w => w < 500 ? 'u1l' : 'u2' },
  ward: { max: 1000, k: (w, c) => w < 300 ? 'wop' : w <= 500 ? 'wsh' : c % 2 ? 'wdr' : 'wd' },
};
const ZONE = 300;
// заповнити робочу зону [a, b] звичайними модулями; pm — з якого боку поставити посудомийку: -1 ліворуч, 1 праворуч
function zone(a, b, pm, c = 0, big = 600) {
  const len = b - a, out = []; if (len < 150) return out;
  const p = pm && [600, 450].find(w => w <= big && (len === w || len - w >= 150)); if (p) return [{ k: 'pm', x: pm < 0 ? a : b - p, w: p }, ...(pm < 0 ? zone(a + p, b, 0, c) : zone(a, b - p, 0, c))];
  const n = Math.ceil(len / 900), one = n > 1 ? Math.floor(len / n / 50) * 50 : len; for (let j = 0; j < n; j++) { const w = j === n - 1 ? len - one * j : one; out.push({ k: FILL.low.k(w, c + j), x: a + one * j, w }); } return out;
}
// Перебір місць через 50 мм. Тверді правила: порядок, 300 між холодильником і мийкою, 300 між мийкою і варильною. Далі найменша «ціна»: вода, газ, зона за варильною
function kitchenRow(room, idx, free, C) {
  const first = idx.filter(i => !C[i]?.start), order = []; (first.length ? first : idx.slice(0, 1)).forEach(i => { do { order.push(i); i = (i + 1) % room.walls.length; } while (C[i]?.start && !order.includes(i)); });
  let o = 0; const S = order.flatMap(i => free.get(i).map(f => { const z = { i, a: f[0], b: f[1], o, cl: C[i]?.start && f[0] === COR_OFF, cr: C[i]?.end && f[1] >= wlen(room.walls[i]) - COR_W - 1 }; o += f[1] - f[0] + 1000; return z; })); if (!S.length) return [];
  const F = 600, FW = golaW(room, 'tf'), near = (i, ...t) => t.map(k => spot(room, i, k)).find(v => v !== null) ?? null, V = (z, x) => z.o + x - z.a, tall = S.map(z => spans(room, z.i, 0, newMod(room, room.walls[z.i], 'tf').h, 597, { self: true, hard: 2060 })), solid = S.map(z => spans(room, z.i, 0, BASE_H, 597, { self: true, hard: Infinity })), fits = (j, x, w) => solid[j].some(g => g[0] <= x + 1 && g[1] >= x + w - 1), wall = order.map(i => [i, near(i, 'sewer', 'cold', 'hot'), near(i, 'gas', 'vent')]), water = wall.some(w => w[1] !== null), fire = wall.some(w => w[2] !== null);
  const win = S.map(z => room.walls[z.i].items.filter(it => it.type === 'window').map(it => itemBox(room, room.walls[z.i], it)).filter(r => !r.draft.includes('x')));
  const all = S.flatMap((z, j) => { const L = z.b - z.a, [, at, g] = wall.find(w => w[0] === z.i), X = new Set([z.b - F]); if (L < F) return []; for (let x = z.a; x <= z.b - F; x += 50) X.add(x); [at, g].forEach(v => { if (v !== null) X.add(Math.max(z.a, Math.min(z.b - F, R(v - F / 2)))); });
    return [...X].map(x => ({ j, z, x, v: V(z, x), sink: (!water ? 0 : at === null ? 6000 : Math.abs(x + F / 2 - at) * 3) + (fits(j, x, F) ? 0 : 500), bad: !fits(j, x, F), hob: (!fire ? 0 : g === null ? 3000 : Math.abs(x + F / 2 - g) * 2) + (win[j].some(r => r.x < x + F - 20 && r.x + r.w > x + 20) ? 800 : 0) })); });
  const ok = v => v === 0 || v >= 150, ends = S.flatMap((z, j) => z.b - z.a < FW ? [] : [-1, 1].map(s => ({ j, z, s, x: s < 0 ? z.a : z.b - FW })).filter(e => !(e.s < 0 ? z.cl : z.cr) && tall[j].some(g => g[0] <= e.x + 1 && g[1] >= e.x + FW - 1)));
  let best = { c: Infinity };
  for (const dir of [1, -1]) {
    // dir = 1 — зліва направо; відстань рахуємо в напрямку ходу
    const edge = (q, d) => d > 0 ? q.z.b - q.x - F : q.x - q.z.a, dist = (p, q) => dir * (q.v - p.v) - F, soft = (q, d) => d > 0 ? q.z.cr : q.z.cl;
    for (const fr of [null, ...ends.filter(e => e.s === -dir)]) {
      const c0 = (dir < 0 ? 40 : 0) + (fr ? 300 * (dir > 0 ? fr.j : S.length - 1 - fr.j) : 7000), fv = fr && { ...fr, v: V(fr.z, fr.x) };
      for (const sk of all) {
        const g1 = fv && dist(fv, sk) - (dir > 0 ? FW - F : 0), same = fv && fv.j === sk.j; if (fv && g1 < (same ? ZONE : 0) || !same && !ok(edge(sk, -dir))) continue;
        const c1 = c0 + sk.sink + Math.max(0, same ? g1 - ZONE : edge(sk, -dir)) * .5; if (c1 >= best.c) continue;
        for (const hb of [null, ...all]) {
          if (!hb) { const c = c1 + 20000; if (c < best.c && ok(edge(sk, dir))) best = { c, fr, sk, hb, dir }; continue; }
          if (hb.bad) continue; const g2 = dist(sk, hb), here = hb.j === sk.j, r = edge(hb, dir); if (g2 < (here ? ZONE : 0) || !ok(r) || !here && (!ok(edge(sk, dir)) || !ok(edge(hb, -dir)))) continue;
          const c = c1 + hb.hob + (soft(hb, dir) ? 0 : Math.max(0, ZONE - r) * 20) + (soft(hb, dir) ? Math.max(0, ZONE + 50 - r) * 5 : 0) + (!here && soft(hb, -dir) ? Math.max(0, ZONE + 50 - edge(hb, -dir)) * 5 : 0) + (here ? Math.abs(g2 - .6 * (g2 + r)) * .3 : !edge(sk, dir) && !soft(sk, dir) ? 400 : 0); if (c < best.c) best = { c, fr, sk, hb, dir };
        }
      }
    }
  }
  const total = S.reduce((s, z) => s + z.b - z.a, 0); let c = 0, pm = total > 1900;
  return S.map((z, j) => {
    const l = [['tf', best.fr], ['sink', best.sk], ['oven', best.hb]].filter(([, q]) => q && q.j === j).map(([k, q]) => ({ k, x: q.x, w: k === 'tf' ? FW : F })).sort((p, q) => p.x - q.x), out = [...l], G = []; let x = z.a; l.forEach((q, n) => { G.push([x, q.x, l[n - 1]?.k, q.k]); x = q.x + q.w; }); G.push([x, z.b, l[l.length - 1]?.k, null]);
    // посудомийка — одразу за мийкою, з боку варильної
    G.forEach(([a, b, p, q]) => { const side = p === 'sink' && best.dir > 0 ? -1 : q === 'sink' && best.dir < 0 ? 1 : 0, at = side < 0 ? a : b - 600, sd = pm && (fits(j, at, 600) || fits(j, side < 0 ? a : b - 450, 450)) ? side : 0, t = zone(a, b, sd, c, fits(j, at, 600) ? 600 : 450); if (t.some(m => m.k === 'pm')) pm = false; c += t.length; out.push(...t); });
    return { i: z.i, l: out };
  });
}
// де на стіні вода, газ, витяжка; ряд — ближче до каналізації
const spot = (room, i, ...t) => { for (const k of t) for (const it of room.walls[i].items) if (it.type === k && num(it.x)) { const r = resolve(room, room.walls[i], it); return r.x + r.w / 2; } return null; };
export function autofill(room, idx, what) {
  const UY = upY(room); idx = [...idx].sort((a, b) => a - b); if (!idx.length) return; idx.forEach(i => { room.walls[i].mods = []; });
  const n = room.walls.length, put = (i, a) => a.forEach(o => room.walls[i].mods.push(newMod(room, room.walls[i], o.k, o))), biggest = l => [...l].sort((p, q) => q[1] - q[0] - p[1] + p[0])[0];
  const wet = idx.find(i => spot(room, i, 'sewer', 'cold', 'hot') !== null);
  if (what === 'ward') { idx.forEach(i => { const h = newMod(room, room.walls[i], 'wd').h; spans(room, i, 0, h, 600, { min: 300 }).forEach(([a, b]) => put(i, run(a, b, [], FILL.ward, 200))); }); return; }
  if (what === 'bath') {
    const i = wet ?? idx[0], at = spot(room, i, 'sewer', 'cold', 'hot'), f = spans(room, i, 0, 1900, 480, { min: 400 }), g = (at !== null && f.find(z => at >= z[0] && at <= z[1])) || biggest(f); if (!g) return;
    const len = g[1] - g[0], hi = newMod(room, room.walls[i], 'wm').h, high = spans(room, i, 0, hi, 620, { hard: 2060 }), c0 = at ?? (g[0] + g[1]) / 2, wx = c0 < (g[0] + g[1]) / 2 ? g[1] - 680 : g[0], wm = len >= 1700 && high.some(f => f[0] <= wx + 1 && f[1] >= wx + 679) ? 680 : 0, pen = len - wm >= 1100 ? 350 : 0, w = Math.min(1000, Math.floor((len - wm - pen) / 10) * 10), c = at ?? (g[0] + g[1]) / 2, right = c < (g[0] + g[1]) / 2;
    // колона й пенал — на боці, далі від води; тумба — якнайближче до виводів
    const x = right ? Math.max(g[0], Math.min(R(c - w / 2), g[1] - wm - pen - w)) : Math.min(g[1] - w, Math.max(R(c - w / 2), g[0] + wm + pen)); put(i, [{ k: 'van', x, w }, { k: 'mir', x, w }]);
    if (pen) put(i, [{ k: 'bt', x: right ? x + w : x - pen, w: pen }]); if (wm) put(i, [{ k: 'wm', x: right ? g[1] - wm : g[0], w: wm }]);
    return;
  }
  // кухня: кути між вибраними сусідніми стінами закриває кутовий модуль на першій з них
  const C = {}; idx.forEach(i => { const j = room.closed ? (i + 1) % n : i + 1; if (!idx.includes(j) || j === i || Math.abs(cornerAngle(room, i) - 90) > 10) return; const L = wlen(room.walls[i]), e = spans(room, i, 0, BASE_H, TOP_D).find(f => f[1] > L - 2), b = spans(room, j, 0, BASE_H, TOP_D).find(f => f[0] < 2); if (!e || !b || e[1] - e[0] < COR_W || b[1] < COR_OFF + 300 || (C[i]?.start && e[1] - e[0] < COR_W + COR_OFF) || (C[j]?.end && b[1] < COR_W + COR_OFF)) return; (C[i] ||= {}).end = 1; (C[j] ||= {}).start = 1; });
  idx.forEach(i => { if (C[i]?.end) put(i, [{ k: 'cor1', x: Math.floor(wlen(room.walls[i]) - COR_W), w: COR_W, side: 'R' }]); });
  // місце, яке дістанеться попередній стіні, наступна вже не займає
  const lay = layout(room), taken = [], free = new Map();
  idx.forEach(i => { const f = spans(room, i, 0, BASE_H, TOP_D, { self: true, min: 300, taken }).map(f => C[i]?.start && f[0] < COR_OFF + 1 ? [Math.max(f[0], COR_OFF), f[1]] : f).filter(f => f[1] - f[0] >= 300); free.set(i, f); f.forEach(([a, b]) => taken.push(quad(lay.segs[i], a, b, 0, TOP_D))); });
  // порядок як на кресленні, зліва направо або дзеркально: холодильник, відступ від 300, мийка від 600, робоча зона, варильна з духовкою, робоча зона
  kitchenRow(room, idx, free, C).forEach(({ i, l }) => put(i, l));
  // верх повторює низ: витяжка над варильною, сушка над мийкою
  idx.forEach(i => {
    const w = room.walls[i], h = newMod(room, w, 'u2').h, L = wlen(w), y1 = UY + h; if (UY + 300 > ceilAt(room, w, 0, L)) return;
    if (C[i]?.end && spans(room, i, UY, y1, 338, { self: true }).some(f => f[1] > L - 2 && f[1] - f[0] >= 700) && spans(room, (i + 1) % n, UY, y1, 338, { self: true }).some(f => f[0] < 2 && f[1] >= 700)) put(i, [{ k: 'ucor', x: Math.floor(L - 700), w: 700, side: 'R' }]);
  });
  idx.forEach(i => { const w = room.walls[i], h = newMod(room, w, 'u2').h; if (UY + 300 > ceilAt(room, w, 0, wlen(w))) return; const lowm = w.mods.filter(m => KINDS[m.k].top), A = Math.min(...lowm.map(m => m.x)), Z = Math.max(...lowm.map(m => m.x + m.w));
    spans(room, i, UY, UY + h, 338, { self: true, min: 250 }).forEach(([a, b]) => { a = Math.max(a, a > 340 || !C[i]?.start ? A : 0); b = Math.min(b, Z); if (b - a < 250) return; const over = lowm.filter(m => ['oven', 'sink'].includes(m.k) && m.x >= a - 1 && m.x + m.w <= b + 1).map(m => ({ k: m.k === 'oven' ? 'hood' : 'us2', at: m.x + m.w / 2, w: 600 })); put(i, run(a, b, over, FILL.up, 250)); }); });
}

// прилипання під час перетягування
export function snapX(room, i, m, x) {
  const q = box(m), L = wlen(room.walls[i]), E = [0, L]; mods(room).forEach(o => { if (o.i === i && o.m !== m && o.y < q.y + q.h && o.y + o.h > q.y) E.push(o.x, o.x + o.w); });
  room.walls[i].items.forEach(it => { const r = itemBox(room, room.walls[i], it); if ((r.kind === 'cut' || r.kind === 'box') && !r.draft.length && !SKIP.includes(it.type)) E.push(r.x, r.x + r.w); }); spans(room, i, q.y, q.y + q.h, q.d).forEach(f => E.push(...f));
  let best = R(x / 10) * 10, d = 41; E.forEach(e => [e, e - q.w].forEach(v => { if (Math.abs(v - x) < d) { d = Math.abs(v - x); best = v; } }));
  return Math.max(0, Math.min(Math.floor(L - q.w), R(best)));
}

// ---------- рядки для скриптів БАЗИСу
// «Кухня рядком»: до трьох стін підряд. Числа менші за 100 той скрипт не читає, про них кажемо окремо
export function kitchenLine(room) {
  const K = ['low', 'up', 'tall'], all = mods(room).filter(q => K.includes(q.K.g)), on = [...new Set(all.map(q => q.i))], n = room.walls.length, notes = []; if (!all.length) return null;
  const start = on.find(i => !on.includes(room.closed ? (i - 1 + n) % n : i - 1)) ?? on[0], chain = []; for (let i = start; on.includes(i) && !chain.includes(i); i = room.closed ? (i + 1) % n : i + 1) chain.push(i);
  if (chain.length < on.length || chain.length > 3) return { line: '', notes: ['«Кухня рядком» бере до трьох сусідніх стін, тут розставлено інакше'] };
  const nm = ['ліва', 'пряма', 'права'], at = chain.length === 1 ? 1 : 0, rows = [], edge = {};
  for (let c = 0; c < chain.length - 1; c++) if (Math.abs(cornerAngle(room, chain[c]) - 90) > .3) notes.push(`Кут ${wname(chain[c])}–${wname(chain[c + 1])} не 90°: скрипт ставить ряди під прямим кутом`);
  for (const u of [0, 1]) chain.forEach((i, c) => {
    const a = all.filter(q => q.i === i && (q.K.g === 'up') === !!u).sort((p, q) => p.x - q.x), L = Math.floor(wlen(room.walls[i])), W = nm[c + at]; if (!a.length) return;
    const side = (j, last) => { const b = all.filter(q => q.i === j && (q.K.g === 'up') === !!u).sort((p, q) => p.x - q.x), m = last ? b[b.length - 1] : b[0]; return b.length ? { cor: m.K.cor && (m.m.side === 'R') === !!last ? 1 : 0 } : null; };
    // звідки ряд починає сам скрипт
    const pr = c ? side(chain[c - 1], 1) : null, nx = c < chain.length - 1 ? side(chain[c + 1], 0) : null, me0 = a[0].K.cor && a[0].m.side !== 'R', off0 = pr ? pr.cor ? u ? 700 : COR_OFF : me0 ? 0 : u ? 360 : TOP_D : 0, off1 = nx?.cor ? u ? 700 : COR_OFF : 0;
    let x = off0, lost = 0; const s = []; if (a[0].x < off0 - 1) notes.push(`${W}${u ? ', верх' : ''}: перший модуль стане на ${off0} мм від кута, у 3D він на ${R(a[0].x)}`);
    a.forEach((q, k) => { const g = R(q.x - x - lost); if (g >= 100) { s.push('пусто ' + g); x += g; } else if (g > 1) notes.push(`${W}${u ? ', верх' : ''}: зазор ${g} мм перед «${q.name.toLowerCase()}» рядком не передається`), lost += g; if (q.K.cor && k && k < a.length - 1) notes.push(`${W}: кутовий має стояти крайнім`); const w = q.K.g === 'low' || u || q.K.g === 'tall' ? R(q.w) : 0; s.push(q.K.s + (q.K.cor ? '' : ' ' + w)); x += w; });
    if (L - off1 - x > 1) { if (!a[a.length - 1].K.cor || a.length === 1) s.push('пусто'); } else if (L - off1 - x < -1) notes.push(`${W}${u ? ', верх' : ''}: ряд довший за стіну на ${R(x - L + off1)} мм`);
    const hs = [...new Set(a.filter(q => !q.K.free).map(q => R(q.h)))]; if (u && hs.length > 1) notes.push(`${W}: верхні різної висоти, скрипт візьме ${hs[0]}`); if (!u && a.some(q => q.K.top && Math.abs(q.h - BASE_H) > 1)) notes.push(`${W}: нижні у скрипті завжди ${BASE_H} мм заввишки`);
    rows.push(`${u ? 'верх ' : ''}${W} ${L}${u && hs.length ? ' h' + hs[0] : ''}: ${s.join(', ')}`);
  });
  if (all.some(q => q.K.g === 'up' && Math.abs(q.y - UP_Y) > 1)) notes.push(`Низ верхніх у скрипті завжди ${UP_Y} від підлоги, тут інакше`);
  if (room.hnd === 'gola') notes.push('У вікні скрипта вибери «Gola Ferro Fiori»'); else if (room.hnd) notes.push('Накладні ручки рядком не передаються, постав їх у БАЗИСі');
  return { line: rows.join('; '), notes: [...new Set(notes)] };
}
// «Навісна тумба»: ШxВxГ і що в ній
export const hangLines = room => mods(room).filter(q => q.K.hang).map(q => `${R(q.w)}x${R(q.h)}x${R(q.d)} ${q.K.hang}`);
