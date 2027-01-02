// Модулі меблів: моделі корпусів, розстановка по стінах, перевірка, рядок для «Кухня рядком». Чисті функції без браузера.
// Модуль лежить у wall.mods: x — від лівого кута до лівого боку, y — від підлоги до низу, w/h/d — габарит разом із фасадом.
import { layout, resolve, wlen, hAt, wname, itemName, uid, cornerAngle, floorT } from './geo.js';
const num = v => v !== null && v !== undefined && !Number.isNaN(v), R = Math.round;

// розміри з «Кухня рядком 1.1»: верх нижніх, стільниця, фартух, кутовий
export const BASE_H = 871, TOP_T = 38, TOP_D = 600, APRON = 600, COR_W = 1063, COR_OFF = 613;
const UP_Y = BASE_H + TOP_T + APRON, T = 18, FR = 20;
// рядки фасаду згори вниз: t — що, mm — висота (без неї ділять решту порівну), n — стулок, sh — полиць, rod — штанга, hg — петлі
const D = (o = {}) => ({ t: 'door', n: 1, hg: 'L', sh: 1, ...o }), W = (o = {}) => ({ t: 'draw', ...o }), low = { w: 600, h: BASE_H, d: 580, y: 0, pl: 100, top: 1, tier: 'low' }, up = { w: 600, h: 720, d: 340, y: UP_Y, tier: 'up' }, tall = { w: 600, h: 2200, d: 580, y: 0, pl: 100, tier: 'tall' }, ward = { ...tall, w: 900, d: 600, pl: 60, full: 1 };
export const KINDS = {
  f1l: { n: '1 фасад, петлі зліва', g: 'low', ...low, w: 450, lim: [150, 600], s: '1ф', r: [D()] },
  f1r: { n: '1 фасад, петлі справа', g: 'low', ...low, w: 450, lim: [150, 600], s: '1ф п', r: [D({ hg: 'R' })] },
  f2: { n: '2 фасади', g: 'low', ...low, w: 800, lim: [400, 1000], s: '2ф', r: [D({ n: 2 })] },
  d2: { n: '2 шухляди', g: 'low', ...low, lim: [300, 1200], s: '2ш', r: [W(), W()] },
  d3: { n: '3 шухляди', g: 'low', ...low, lim: [300, 1200], s: '3ш', r: [W({ mm: 150 }), W(), W()] },
  sink: { n: 'Мийка', g: 'low', ...low, lim: [450, 1000], s: 'мийка', on: 'sink', r: [D({ n: 2, sh: 0 })] },
  oven: { n: 'Духовка + варильна', g: 'low', ...low, fix: [600], s: 'духовка', on: 'hob', r: [{ t: 'oven', mm: 595 }, W()] },
  pm: { n: 'Посудомийка', g: 'low', ...low, fix: [450, 600], s: 'пм', r: [{ t: 'mach' }] },
  stove: { n: 'Плита окрема', g: 'low', ...low, h: 900, pl: 0, top: 0, free: 1, s: 'плита', on: 'hob', r: [{ t: 'oven' }] },
  cor1: { n: 'Кутовий нижній', g: 'low', ...low, w: COR_W, fix: [COR_W], s: 'кут', cor: 1, r: [D()] },
  tf: { n: 'Пенал холодильник', g: 'tall', ...tall, lim: [600, 700], s: 'пенал хол', r: [D({ sh: 2 }), D({ mm: 1300, sh: 3 })] },
  tff: { n: 'Холодильник окремий', g: 'tall', ...tall, w: 666, lim: [666, 800], s: 'пенал хол окремий', r: [D({ mm: 300, n: 2, sh: 0 }), { t: 'fridge' }] },
  to: { n: 'Пенал духовка + СВЧ', g: 'tall', ...tall, fix: [600], s: 'пенал духовка', r: [D({ sh: 1 }), { t: 'mw', mm: 382 }, { t: 'oven', mm: 595 }, W({ mm: 560 })] },
  tv: { n: 'Пенал вітрина', g: 'tall', ...tall, lim: [400, 700], s: 'пенал вітрина', r: [{ t: 'glass', sh: 3 }, { t: 'glass', mm: 800, sh: 1 }] },
  u1l: { n: 'Верх 1 фасад, петлі зліва', g: 'up', ...up, w: 450, lim: [250, 600], s: '1ф', r: [D()] },
  u1r: { n: 'Верх 1 фасад, петлі справа', g: 'up', ...up, w: 450, lim: [250, 600], s: '1ф п', r: [D({ hg: 'R' })] },
  u2: { n: 'Верх 2 фасади', g: 'up', ...up, w: 800, lim: [500, 1200], s: '2ф', r: [D({ n: 2 })] },
  us2: { n: 'Сушка', g: 'up', ...up, fix: [600], s: 'сушка 2ф', r: [D({ n: 2 })] },
  hood: { n: 'Витяжка', g: 'up', ...up, h: 720, d: 340, s: 'витяжка', free: 1, r: [D({ n: 2, sh: 0 }), { t: 'hood', mm: 60 }] },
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
export const mods = room => room.walls.flatMap((w, i) => (w.mods || []).map(m => ({ m, i, ...box(m) })));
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
    if (q.K.fix && !q.K.fix.some(v => Math.abs(v - q.w) < .5)) add('w', `${nm}: буває лише ${q.K.fix.join(' або ')}`, q);
    for (let b = a + 1; b < all.length; b++) {
      const o = all[b]; if (q.y + q.h <= o.y + .5 || o.y + o.h <= q.y + .5) continue;
      const v = Math.max(...F.flatMap(f => feet(lay.segs[o.i], o).map(g => overlap(f, g)))); if (v > 1) add('e', `${nm} налазить на «${o.name.toLowerCase()}» (${wname(o.i)}) на ${R(v)} мм`, q);
    }
    B.forEach(o => {
      if (q.y + q.h <= o.y0 + (o.it.type === 'window' ? 5 : .5) || o.y1 <= q.y + .5) return; const v = Math.max(...F.map(f => overlap(f, o.q))); if (v <= 1) return;
      const t = itemName(o.it).toLowerCase(); add(o.it.type === 'window' ? 'w' : 'e', o.cut ? `${nm} перекриває «${t}» на ${R(v)} мм` : `${nm} впирається в «${t}» на ${R(v)} мм`, q);
    });
  });
  counters(room).forEach(c => B.forEach(o => { const t = R(c.y + TOP_T - o.y0); if (o.it.type === 'window' && o.i === c.i && t > 0 && c.y < o.y1 && c.x0 < o.r.x + o.r.w - 1 && c.x1 > o.r.x + 1 && !out.some(z => z.win === o.it.id)) out.push({ win: o.it.id, k: 'w', t: `${wname(c.i)}: верх стільниці ${R(c.y + TOP_T)} вищий за низ вікна на ${t} мм` }); }));
  // мийка там, де каналізація
  all.filter(q => q.K.on === 'sink' || q.K.on === 'bowl').forEach(q => { const w = room.walls[q.i], p = w.items.filter(i => i.type === 'sewer' && num(i.x)).map(i => { const r = resolve(room, w, i); return r.x + r.w / 2; }); if (p.length && !p.some(x => x > q.x && x < q.x + q.w)) { const d = Math.min(...p.map(x => x < q.x ? q.x - x : x - q.x - q.w)); add('w', `${wname(q.i)}: каналізація поза «${q.name.toLowerCase()}», ${R(d)} мм убік`, q); } });
  return out;
}

// ---------- з чого складається корпус: бокси в осях стіни, f — фасад (ховається), c — матеріал
export function parts(q) {
  const { K } = q, out = [], x0 = q.x, x1 = q.x + q.w, y1 = q.y + q.h, side = q.m?.side || 'L', add = (c, a, f) => { if (a[3] - a[0] > .5 && a[4] - a[1] > .5 && a[5] - a[2] > .5) out.push({ c, b: a, f: !!f }); };
  const pl = Math.min(K.pl || 0, q.h / 3), yb = q.y + pl, open = K.r.every(r => r.t === 'open'), zc = open ? q.d : q.d - FR, zf = q.d - T;
  if (K.ell) { // Г-подібний верхній: два крила й фасади на внутрішньому розі
    const L = side === 'L', E = K.ell, a = L ? x0 : x1 - q.d, b = L ? x0 + q.d : x1;
    for (const y of [yb, y1 - T, (yb + y1) / 2]) { add('body', [x0, y, 0, x1, y + T, q.d - FR]); add('body', [L ? x0 : x1 - q.d + FR, y, q.d - FR, L ? x0 + q.d - FR : x1, y + T, E]); }
    add('body', [L ? x1 - T : x0, yb, 0, L ? x1 : x0 + T, y1, q.d - FR]); add('body', [a + (L ? 0 : FR), yb, E - T, b - (L ? FR : 0), y1, E]); add('back', [x0, yb, 0, x1, y1, 4]); add('back', [L ? x0 : x1 - 4, yb, 0, L ? x0 + 4 : x1, y1, E]);
    add('front', [L ? x0 + q.d : x0 + 2, yb + 2, zf, L ? x1 - 2 : x1 - q.d, y1 - 2, q.d], 1); add('front', [L ? x0 + q.d - T : x1 - q.d, yb + 2, q.d + 2, L ? x0 + q.d : x1 - q.d + T, y1 - 2, E - 2], 1);
    return out;
  }
  const one = K.r.length === 1 && K.r[0].t, mach = one === 'mach', solo = K.free && one === 'oven';
  if (pl) add('plinth', [x0, q.y, 40, x1, yb, Math.max(60, q.d - 70)]);
  if (mach || solo) add('steel', [x0 + 3, yb, 20, x1 - 3, y1, zc]);
  else { add('body', [x0, yb, 0, x0 + T, y1, zc]); add('body', [x1 - T, yb, 0, x1, y1, zc]); add('body', [x0 + T, yb, 0, x1 - T, yb + T, zc]); add('body', [x0 + T, y1 - T, 0, x1 - T, y1, zc]); add('back', [x0 + T, yb + T, 0, x1 - T, y1 - T, 4]); }
  // висоти рядків: задані, решта порівну; якщо не влазить, стискаємо все
  const H = y1 - yb, mm = K.r.reduce((s, r) => s + (r.mm || 0), 0), fr = K.r.filter(r => !r.mm).length, k = mm > H * (fr ? .8 : 1) ? H * (fr ? .8 : 1) / mm : 1, rest = fr ? (H - mm * k) / fr : 0;
  // глуха частина кутового закрита сусіднім рядом
  let fx0 = x0, fx1 = x1; if (K.cor) { if (side === 'L') fx0 = x0 + Math.min(COR_OFF, q.w * .7); else fx1 = x1 - Math.min(COR_OFF, q.w * .7); add('back', [side === 'L' ? x0 : fx1, yb, zf, side === 'L' ? fx0 : x1, y1, q.d]); }
  let y = y1;
  K.r.forEach((r, i) => {
    const h = r.mm ? r.mm * k : rest, a = y - h, b = y, g = 1.5; y = a; if (i < K.r.length - 1 && !mach && !solo) add('body', [x0 + T, a - T / 2, 4, x1 - T, a + T / 2, zc]);
    const shelf = (n, xa = x0 + T, xb = x1 - T) => { for (let s = 1; s <= n; s++) { const yy = a + h * s / (n + 1); add('body', [xa, yy - T / 2, 4, xb, yy + T / 2, zc - 20]); } };
    const rod = (xa, xb) => add('steel', [xa, b - 90, zc / 2 - 12, xb, b - 66, zc / 2 + 12]);
    const knob = (xa, ya, xb, yb2) => add('handle', [xa, ya, q.d, xb, yb2, q.d + 22], 1);
    const face = (c, xa = fx0, xb = fx1) => add(c, [xa + g, a + g, zf, xb - g, b - g, q.d], 1);
    if (r.t === 'door' || r.t === 'mirror' || r.t === 'glass') {
      const n = r.n || 1, sw = (fx1 - fx0) / n, c = r.t === 'door' ? 'front' : r.t, hi = K.tier === 'up', m = Math.min(h * .35, 160);
      shelf(h < 350 ? 0 : r.sh || 0); if (r.rod) rod(x0 + T, x1 - T);
      for (let j = 0; j < n; j++) { const xa = fx0 + sw * j, xb = xa + sw, hL = n > 1 ? j % 2 === 0 : K.cor ? side === 'R' : (r.hg || 'L') === 'L', hx = hL ? xb - 45 : xa + 33; face(c, xa, xb); const yh = K.tier === 'low' || b - a > 1500 && a > 900 ? b - 40 - m : hi || a > 1100 ? a + 40 : b - 40 - m; knob(hx, yh, hx + 12, yh + m); }
    } else if (r.t === 'draw') { face('front'); add('body', [x0 + T + 13, a + 25, 40, x1 - T - 13, a + Math.min(h - 30, 190), zc - 2]); const c = (fx0 + fx1) / 2, l = Math.min(160, (fx1 - fx0) / 4); knob(c - l / 2, b - 50, c + l / 2, b - 38); }
    else if (r.t === 'open') shelf(r.sh);
    else if (r.t === 'slide') { const n = Math.max(2, Math.ceil(q.w / 1000)), mid = R(n / 2), xm = x0 + q.w * mid / n; add('body', [xm - T / 2, yb + T, 4, xm + T / 2, y1 - T, zc - 90]); shelf(r.sh, xm + T / 2); rod(x0 + T, xm); for (let j = 0; j < n; j++) { const z = j % 2 ? q.d - 70 : q.d - 30; add(j % 2 ? 'mirror' : 'front', [x0 + q.w * j / n - (j ? 12 : 0), yb + 10, z, x0 + q.w * (j + 1) / n + 12 * (j < n - 1), y1 - 10, z + 28], 1); } }
    else if (r.t === 'oven' || r.t === 'mw') { add('steel', [fx0 + 3, a + 3, 60, fx1 - 3, b - 3, q.d]); add('dark', [fx0 + 40, a + 40, q.d, fx1 - 40, b - Math.min(130, h * .3), q.d + 3]); add('handle', [fx0 + 60, b - Math.min(110, h * .27), q.d, fx1 - 60, b - Math.min(95, h * .2), q.d + 35]); }
    else if (r.t === 'mach') { face('front'); knob((x0 + x1) / 2 - 80, b - 50, (x0 + x1) / 2 + 80, b - 38); }
    else if (r.t === 'hood') add('steel', [x0 + 20, a, 20, x1 - 20, b - 4, q.d + 30]);
    else if (r.t === 'fridge') { const c = a + h * .35; add('steel', [x0 + 25, a + 5, 30, x1 - 25, c - 3, q.d + 40]); add('steel', [x0 + 25, c + 3, 30, x1 - 25, b - 25, q.d + 40]); add('handle', [x1 - 80, c - 350, q.d + 40, x1 - 66, c - 60, q.d + 70]); add('handle', [x1 - 80, c + 60, q.d + 40, x1 - 66, c + 420, q.d + 70]); }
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
export function spans(room, i, y0, y1, d, { self = false, min = 1, taken = [] } = {}) {
  const lay = layout(room), s = lay.segs[i], L = s.L, busy = [], strip = quad(s, 0, L, 1, d), B = blocks(room, lay);
  const put = (q, pad = 0) => { if (overlap(strip, q) <= 1) return; const x = q.map(p => toLocal(s, p)).map(p => p[0]); busy.push([Math.min(...x) - pad, Math.max(...x) + pad]); };
  B.forEach(o => { if (o.y1 > y0 + 1 && o.y0 < y1 - (o.it.type === 'window' ? 5 : 1)) put(o.q); });
  mods(room).forEach(q => { if ((q.i === i && !self) || q.y + q.h <= y0 + 1 || q.y >= y1 - 1) return; feet(lay.segs[q.i], q).forEach(f => put(f, q.i === i ? 0 : q.K.ell ? 0 : q.K.cor ? COR_OFF - q.d : q.K.tier === 'low' ? Math.max(0, TOP_D - q.d) : 20)); });
  taken.forEach(q => put(q, 1));
  let free = [[0, L]];
  busy.forEach(([a, b]) => { free = free.flatMap(([x, y]) => b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(z => z[1] - z[0] > .5)); });
  return free.map(([a, b]) => [Math.ceil(a - .01), Math.floor(b + .01)]).filter(z => z[1] - z[0] >= min);
}
export function newMod(room, w, k, o = {}) {
  const K = KINDS[k], m = { id: uid(), k, x: 0, y: K.y, w: K.w, h: K.h, d: K.d, ...o }; if (K.cor && !m.side) m.side = 'L';
  const C = ceilAt(room, w, 0, wlen(w)); if (K.full) m.h = Math.min(2750, Math.floor(C - 20)); else if (m.y + m.h > C - 10 && K.tier !== 'low') m.h = Math.max(300, Math.floor(C - 20 - m.y));
  return m;
}
// новий модуль стає у перше вільне місце; якщо місце вужче, підлаштовує ширину в дозволених межах
export function addMod(room, i, k) {
  const w = room.walls[i], K = KINDS[k], m = newMod(room, w, k), L = wlen(w), free = spans(room, i, m.y, m.y + m.h, m.d, { self: true });
  if (K.cor) { const l = free.find(f => f[0] < 1 && f[1] >= m.w), r = free.find(f => f[1] > L - 1 && f[1] - f[0] >= m.w), n = room.walls.length, has = d => room.closed || (i + d >= 0 && i + d < n); m.side = r && has(1) && !(l && has(-1) && !has(1)) ? 'R' : 'L'; m.x = m.side === 'R' ? Math.floor(L - m.w) : 0; }
  else {
    const f = free.find(f => f[1] - f[0] >= m.w), g = !f && K.lim && free.filter(f => f[1] - f[0] >= K.lim[0]).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0];
    if (f) m.x = f[0]; else if (g) { m.x = g[0]; m.w = g[1] - g[0]; } else m.x = Math.max(0, R((L - m.w) / 2));
  }
  (w.mods ||= []).push(m); return m;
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
// де на стіні вода, газ, витяжка; ряд — ближче до каналізації
const spot = (room, i, ...t) => { for (const k of t) for (const it of room.walls[i].items) if (it.type === k && num(it.x)) { const r = resolve(room, room.walls[i], it); return r.x + r.w / 2; } return null; };
export function autofill(room, idx, what) {
  idx = [...idx].sort((a, b) => a - b); if (!idx.length) return; idx.forEach(i => { room.walls[i].mods = []; });
  const n = room.walls.length, put = (i, a) => a.forEach(o => room.walls[i].mods.push(newMod(room, room.walls[i], o.k, o))), biggest = l => [...l].sort((p, q) => q[1] - q[0] - p[1] + p[0])[0];
  const wet = idx.find(i => spot(room, i, 'sewer', 'cold', 'hot') !== null);
  if (what === 'ward') { idx.forEach(i => { const h = newMod(room, room.walls[i], 'wd').h; spans(room, i, 0, h, 600, { min: 300 }).forEach(([a, b]) => put(i, run(a, b, [], FILL.ward, 200))); }); return; }
  if (what === 'bath') {
    const i = wet ?? idx[0], at = spot(room, i, 'sewer', 'cold', 'hot'), f = spans(room, i, 0, 1900, 480, { min: 400 }), g = (at !== null && f.find(z => at >= z[0] && at <= z[1])) || biggest(f); if (!g) return;
    const len = g[1] - g[0], hi = newMod(room, room.walls[i], 'wm').h, high = spans(room, i, 0, hi, 620), c0 = at ?? (g[0] + g[1]) / 2, wx = c0 < (g[0] + g[1]) / 2 ? g[1] - 680 : g[0], wm = len >= 1700 && high.some(f => f[0] <= wx + 1 && f[1] >= wx + 679) ? 680 : 0, pen = len - wm >= 1100 ? 350 : 0, w = Math.min(1000, Math.floor((len - wm - pen) / 10) * 10), c = at ?? (g[0] + g[1]) / 2, right = c < (g[0] + g[1]) / 2;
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
  const total = [...free.values()].flat().reduce((s, f) => s + f[1] - f[0], 0);
  const where = (i, at) => free.get(i)?.find(f => at >= f[0] && at <= f[1]), must = new Map(), want = (i, f, o) => { const k = i + ':' + f[0]; must.set(k, [...(must.get(k) || []), o]); }, lens = (i, f) => f[1] - f[0] - (must.get(i + ':' + f[0]) || []).reduce((s, o) => s + o.w, 0);
  const best = w => idx.flatMap(i => free.get(i).map(f => ({ i, f }))).filter(z => lens(z.i, z.f) >= w).sort((p, q) => lens(q.i, q.f) - lens(p.i, p.f))[0];
  let sk = null; if (wet !== undefined) { const at = spot(room, wet, 'sewer', 'cold', 'hot'), f = where(wet, at); if (f) sk = { i: wet, f, at }; } if (!sk) { const z = best(600); if (z) sk = { ...z, at: z.f[0] + (z.f[1] - z.f[0]) * .35 }; }
  if (sk && lens(sk.i, sk.f) >= 450) { const w = lens(sk.i, sk.f) < 600 ? 450 : 600; want(sk.i, sk.f, { k: 'sink', at: sk.at, w }); const p = total > 2600 ? 600 : 450; if (total > 1900 && lens(sk.i, sk.f) >= p) { const right = sk.f[1] - sk.at > sk.at - sk.f[0]; want(sk.i, sk.f, { k: 'pm', at: sk.at + (right ? 1 : -1) * (w + p) / 2, w: p }); } }
  // пенал холодильника — у край найдовшого вільного місця, подалі від мийки
  if (total > 2700) { const z = idx.flatMap(i => free.get(i).filter(f => lens(i, f) >= 1000 && spans(room, i, 0, 2200, 580, { self: true }).some(g => g[0] <= f[0] && g[1] >= f[0] + 600 || g[1] >= f[1] && g[0] <= f[1] - 600)).map(f => ({ i, f }))).sort((p, q) => lens(q.i, q.f) - lens(p.i, p.f))[0];
    if (z) { const S = spans(room, z.i, 0, 2200, 580, { self: true }), ok = x => S.some(g => g[0] <= x + 1 && g[1] >= x + 599), L = wlen(room.walls[z.i]), ends = [z.f[0], z.f[1] - 600].filter(ok).filter(x => !(C[z.i]?.start && x < 700) && !(C[z.i]?.end && x + 600 > L - COR_W - 1)), far = x => sk && sk.i === z.i ? Math.abs(x - sk.at) : 0, x = ends.sort((p, q) => far(q) - far(p))[0]; if (x !== undefined) { put(z.i, [{ k: 'tf', x, w: 600 }]); const k = z.i + ':' + z.f[0], f = x === z.f[0] ? [x + 600, z.f[1]] : [z.f[0], x], v = must.get(k); must.delete(k); free.set(z.i, free.get(z.i).map(g => g === z.f ? f : g)); if (v) must.set(z.i + ':' + f[0], v); if (sk && sk.f === z.f) sk.f = f; } } }
  // варильна — де газ або витяжка, інакше у найдовшому залишку
  for (const i of idx) { const at = spot(room, i, 'vent', 'gas'), f = at !== null && where(i, at); if (f && lens(i, f) >= 600) { want(i, f, { k: 'oven', at, w: 600 }); break; } }
  if (![...must.values()].flat().some(o => o.k === 'oven')) { const z = best(600); if (z) { const far = sk && sk.i === z.i ? sk.at < (z.f[0] + z.f[1]) / 2 : 1; want(z.i, z.f, { k: 'oven', at: z.f[0] + (z.f[1] - z.f[0]) * (far ? .8 : .2), w: 600 }); } }
  idx.forEach(i => free.get(i).forEach(f => put(i, run(f[0], f[1], must.get(i + ':' + f[0]) || [], FILL.low, 200))));
  // верх повторює низ: витяжка над варильною, сушка над мийкою
  idx.forEach(i => {
    const w = room.walls[i], h = newMod(room, w, 'u2').h, L = wlen(w), y1 = UP_Y + h; if (UP_Y + 300 > ceilAt(room, w, 0, L)) return;
    if (C[i]?.end && spans(room, i, UP_Y, y1, 340, { self: true }).some(f => f[1] > L - 2 && f[1] - f[0] >= 700) && spans(room, (i + 1) % n, UP_Y, y1, 340, { self: true }).some(f => f[0] < 2 && f[1] >= 700)) put(i, [{ k: 'ucor', x: Math.floor(L - 700), w: 700, side: 'R' }]);
  });
  idx.forEach(i => { const w = room.walls[i], h = newMod(room, w, 'u2').h; if (UP_Y + 300 > ceilAt(room, w, 0, wlen(w))) return; const lowm = w.mods.filter(m => KINDS[m.k].top), A = Math.min(...lowm.map(m => m.x)), Z = Math.max(...lowm.map(m => m.x + m.w));
    spans(room, i, UP_Y, UP_Y + h, 340, { self: true, min: 250 }).forEach(([a, b]) => { a = Math.max(a, a > 340 || !C[i]?.start ? A : 0); b = Math.min(b, Z); if (b - a < 250) return; const over = lowm.filter(m => ['oven', 'sink'].includes(m.k) && m.x >= a - 1 && m.x + m.w <= b + 1).map(m => ({ k: m.k === 'oven' ? 'hood' : 'us2', at: m.x + m.w / 2, w: 600 })); put(i, run(a, b, over, FILL.up, 250)); }); });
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
  return { line: rows.join('; '), notes: [...new Set(notes)] };
}
// «Навісна тумба»: ШxВxГ і що в ній
export const hangLines = room => mods(room).filter(q => q.K.hang).map(q => `${R(q.w)}x${R(q.h)}x${R(q.d)} ${q.K.hang}`);
