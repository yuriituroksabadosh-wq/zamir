import * as G from './geo.js';
import { plan, elev, marks, topDraw, esc } from './draw.js';
import * as T from './top.js';
import * as K from './link.js';
import { gray, snap } from './snap.js';
import * as M from './mods.js';
import { create as create3 } from './view3d.js';
import { plan as comm, size } from './comm.js';
import { COMM } from './comm-data.js';
import * as DB from './store.js';
import * as Laser from './laser.js';
import { CHECK, HELP } from './texts.js';

const VER = '1.14.0'; // разом із V у sw.js

const $ = s => document.querySelector(s), main = $('#main'), padEl = $('#pad');
const fmt = v => v === null || v === undefined || Number.isNaN(+v) ? '—' : String(Math.round(v * 100) / 100).replace('.', ',');
const today = d => new Date(d).toLocaleDateString('uk-UA');
const IC = { bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', back: 'M15 5l-7 7 7 7', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', laser: 'M3 12h12M19 12h.01M18 7l2-2M18 17l2 2M3 8v8' };
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

let P = null, list = [], shots = [], urls = {}, undo = [], pad = null, dev = null, tape = {}, tool = 'dim', ptype = 'socket', calib = false, trace = null, drawing = false, sel = null, angp = [], quick = null, inst = null, lastHash = null;

// ---------- маршрут: #p/ID/r/ID/w/ID/i/ID
const parse = () => { const a = location.hash.slice(1).split('/'), o = {}; for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1] || true; return o; };
let R = {};
const path = (...k) => '#' + k.filter(x => R[x]).map(x => x + '/' + R[x]).join('/');
const go = h => { location.hash = h; };
const room = () => P?.rooms.find(r => r.id === R.r), wall = () => room()?.walls.find(w => w.id === R.w), item = () => wall()?.items.find(i => i.id === R.i);
const shot = () => shots.find(s => s.id === R.f), grp = () => T.topGroup(room(), item());
// 3D: вибраний модуль, стіна, відкрита вкладка, стіни для автоматичної розстановки
let d3 = { rid: null, sel: '', wall: 0, tab: 'low', fronts: true, auto: [] }, scene = null;
const mod3 = () => room()?.walls.flatMap(w => w.mods || []).find(m => m.id === d3.sel);

async function route() {
  R = parse(); closePad();
  try {
    if (R.p && P?.id !== R.p) { P = await DB.project(R.p) || null; undo = []; shots = P ? await DB.photos(P.id) : []; if (!P) return go('#'); }
    if (R.p && thumbs[R.p]) { URL.revokeObjectURL(thumbs[R.p]); delete thumbs[R.p]; } // фото могли змінитись
    if (!R.p) { P = null; list = (await DB.projects()).sort((a, b) => b.changed - a.changed); }
  } catch (e) { main.innerHTML = `<p>Телефон не дає зберігати дані (${esc(e?.message)}). Вийди з приватного режиму й відкрий додаток знову.</p>`; return; }
  if ((R.r && !room()) || (R.w && !wall()) || (R.i && !item()) || (R.f && !shot())) return go('#p/' + P.id);
  render();
}

function render() {
  const y = scrollY, same = lastHash === location.hash; lastHash = location.hash;
  const v = R.help ? vHelp() : R.top ? vPick() : !P ? vList() : R.print ? vPrint() : R.f ? vPhoto() : R.i ? (item().type === 'top' ? vTop() : vItem()) : R.w ? vWall() : R.r ? (R.v ? v3D() : vRoom()) : vProject();
  $('#top').innerHTML = (v.back !== undefined ? `<button data-go="${v.back}" aria-label="Назад">${icon('back')}</button>` : '<img src="icons/icon-192.png" alt="">') + `<h1>${esc(v.title)}</h1>` +
    (P ? `<button data-act="undo" aria-label="Скасувати останню зміну"${undo.length ? '' : ' disabled'}>${icon('undo')}</button>` : '') +
    (v.menu ? '<button data-act="sheet" data-v="menu" aria-label="Ще">⋯</button>' : '') +
    (Laser.supported() ? `<button data-act="laser" class="${dev ? 'on' : ''}" aria-label="Лазерна рулетка">${icon('laser')}</button>` : '');
  const im = $('#ed img'); document.body.classList.toggle('fs', !!R.f); main.innerHTML = v.html; const im2 = $('#ed img'); if (im && im2 && im.src === im2.src) im2.replaceWith(im); // те саме фото не блимає
  document.title = v.title === 'Замір М3' ? v.title : v.title + ' — Замір М3';
  if (pad) mark();
  scrollTo(0, same ? y : 0);
  if (R.v) mount3(); if (R.f) bindEditor(); else if (!P && !R.help && !R.top) fillThumbs();
}

// ---------- зміни
let saving = Promise.resolve();
function save() {
  if (!P) return; P.changed = Date.now();
  const c = structuredClone(P);
  saving = saving.then(() => DB.saveProject(c)).catch(e => toast('Не збереглося: ' + (e?.message || e)));
}
const bare = ({ blob, ...s }) => s;
function mutate(fn) { undo.push(JSON.stringify({ P, S: shots.map(bare) })); if (undo.length > 60) undo.shift(); fn(); save(); }

function ref(p) {
  const [k, ...rest] = p.split('.'), key = rest.join('.');
  if (k === 'g') return [room().diag ||= {}, key];
  if (k === 'k') return [tape, key];
  if (k === 'u') return [M.uppers(room()), key];
  if (k === 'n') return [mod3(), key];
  if (k === 'f') return [R.f ? pw(shot())?.r : room(), key];
  // стільниця: t — усі частини разом, l — одна, y — стіна, q — виріз
  if (k === 't') return [item(), key];
  if (k === 'l') return [grp()[rest[0]]?.it, rest[1]];
  if (k === 'y') return [room().walls[rest[0]], rest[1]];
  if (k === 'q') return [grp()[rest[0]]?.it.cuts[rest[1]], rest[2]];
  if (k === 's') return [item().segs[+key.split('.')[0]], 'l'];
  if (k === 'm') return [shot().marks[+key], 'v'];
  if (k === 'o') return [pw(shot())?.w.items.find(i => i.id === rest[0]), rest[1]];
  return [{ p: P, r: room(), w: wall(), i: item() }[k], key];
}
const isA = p => /^(w|y\.\d+)\.a$/.test(p), isDeg = p => isA(p) || (p[0] === 'm' && shot()?.marks[+p.slice(2)]?.t === 'ang');
const getv = p => { if (p[0] === 'm') return mval(shot(), shot().marks[+p.slice(2)]); if (p === 'n.top') return M.topGap(room(), M.mods(room()).find(q => q.m === mod3())); const [o, k] = ref(p); return o?.[k] ?? null; };
function setv(p, v) {
  if (p[0] === 'u' || p === 'n.top') {
    if (v === null) return; let ok; mutate(() => { if (p[0] === 'u') { ok = M.setUppers(room(), p.slice(2), v); return; } const q = M.mods(room()).find(z => z.m === mod3()), h = q.h + M.topGap(room(), q) - v; ok = h >= 200; if (ok) q.m.h = h; });
    if (!ok) { undo.pop(); toast('Не влазить: корпус вийде нижчий за 200 або вищий за стелю'); } return;
  }
  if (p[0] === 'k') { tape[p.slice(2)] = v; tryTape(); return; }
  if (p[0] === 'm') { const s = shot(), m = ref(p)[0], c = pw(s); mutate(() => { m.v = v ?? ''; if (c && K.find(c.w, m.to)) K.set(c.r, c.w, m.to, v); }); DB.savePhoto(s); return; }
  if (/^((w|y\.\d+)\.(len|hl|hr)|r\.h)$/.test(p)) { mutate(() => K.keep(room(), () => put(p, v))); return; }
  mutate(() => put(p, v));
}
function put(p, v) {
    const [o, k] = ref(p);
    if (isA(p)) { o.am = v !== null; o.a = v ?? Math.round(G.cornerAngle(room(), room().walls.indexOf(o)) / 90) * 90; if (!o.am && !(o.a > 0)) o.a = 90; return; }
    if (p[0] === 'n') { const r = room(), q = M.mods(r).find(z => z.m === o), K = q.K, L = G.wlen(r.walls[q.i]); o[k] = v ?? (k === 'x' ? 0 : K[k]); if (k === 'w' && o.side === 'R') o.x = Math.floor(L - o.w); return; }
    if (p[0] === 't') grp().forEach(g => { g.it[k] = v; });
    o[k] = v;
    if (p[0] === 'l') T.fitWalls(room());
    if (p[0] === 's') delete o.a;
    if ('iolt'.includes(p[0]) && o.ap) { o.ap = o.ap.replace(k, ''); if (!o.ap) delete o.ap; }
    if (/^(w|y\.\d+)\.len$/.test(p) && v) { o.dl = v; const r = room(); if (r.preset === 'rect' && r.walls.length === 4) { const q = r.walls[(r.walls.indexOf(o) + 2) % 4]; if (!q.len) q.dl = v; } }
}
function tryTape() {
  const { a = 1000, b = 1000, c } = tape;
  if (!c) return;
  const an = G.tapeAngle(a || 1000, b || 1000, c);
  if (!an) return toast('Такого трикутника не буває, перевір числа');
  const f = R.f ? 'm.' + sel : tape.n !== undefined ? `y.${tape.n}.a` : 'w.a', big = R.f && getv(f) > 180, v = Math.round((big ? 360 - an : an) * 100) / 100;
  setv(f, v); toast('Кут ' + fmt(v) + '°');
}

// ---------- клавіатура для чисел
const fld = (p, label, o = {}) => {
  const v = o.v !== undefined ? o.v : getv(p);
  return `<button class="fld" data-f="${p}" data-l="${esc(o.l || label)}"><span>${label}</span><b class="${o.est ? 'est' : ''}${v === null && o.need ? ' q' : ''}">${v === null ? (o.ph || (o.need ? '?' : '—')) : fmt(v) + (o.u || '')}</b></button>`;
};
function openPad(p, label) {
  pad = { p, label, s: '', old: isA(p) ? G.cornerAngle(room(), room().walls.indexOf(ref(p)[0])) : getv(p) };
  document.body.classList.add('padon'); padEl.hidden = false;
  padEl.innerHTML = `<div><div class="disp"><span>${label}</span><output></output></div><div class="keys">` +
    ['7', '8', '9', '⌫', '4', '5', '6', '+', '1', '2', '3', '−', '0', ',', 'c', 'go'].map(k => k === 'c' ? '<button class="s" data-k="c">Стерти</button>' : k === 'go' ? '<button class="s" style="background:var(--gold);color:var(--ink)" data-k="go">Далі</button>' : `<button data-k="${k}"${k === '⌫' ? ' aria-label="Стерти цифру"' : ''}>${k}</button>`).join('') +
    '</div></div>';
  show(); document.body.style.setProperty('--padh', padEl.offsetHeight + 'px'); if (R.f) fit(); mark(true);
}
function show() { const o = padEl.querySelector('output'); o.textContent = pad.s || fmt(pad.old); o.className = pad.s ? '' : 'old'; }
function mark(scroll) {
  main.querySelectorAll('.fld.on').forEach(e => e.classList.remove('on'));
  const e = main.querySelector(`[data-f="${pad.p}"]`);
  e?.classList.add('on');
  if (R.f) { if (scroll) e?.scrollIntoView({ block: 'nearest' }); return; }
  if (scroll && e) { const r = e.getBoundingClientRect(), top = innerHeight - padEl.offsetHeight; if (r.bottom > top - 8 || r.top < 70) scrollBy(0, r.bottom - top + 40); }
}
function closePad() { pad = null; document.body.classList.remove('padon'); padEl.hidden = true; }
function evalPad(s, isLen = true) {
  s = s.replace(/,/g, '.').replace(/−/g, '-').replace(/[+-]+$/, '');
  if (!s) return null;
  const parts = s.match(/[+-]?[^+-]+/g) || [];
  let t = 0;
  for (const p of parts) {
    let v = parseFloat(p); if (Number.isNaN(v)) return NaN;
    if (isLen && /^[+-]?\d{0,2}\.\d{3,4}$/.test(p)) v *= 1000; // метри: 2,345
    t += v;
  }
  return Math.round(t * 100) / 100;
}
// true, якщо число прийнято або вводити нема чого
function commit() {
  if (!pad || !pad.s) return true;
  const { p } = pad, onH = p === 'r.h' || (p[0] === 'm' && alive(shot(), ref(p)[0]) && ref(p)[0].to.id === 'wall' && ref(p)[0].to.k === 'H');
  const tail = onH && pad.s.match(/^([\d,]+)−(\d{1,2}|1\d\d)$/); // «2564−10» біля висоти стелі: 10 — майбутня чиста підлога
  const v = pad.s === 'c' ? null : evalPad(tail ? tail[1] : pad.s, !isDeg(p));
  pad.s = '';
  if (v !== null && (Number.isNaN(v) || v < 0 || v > 100000 || (p === 'f.fl' && v > 300) || (isDeg(p) && (v < 10 || v > 350)) || (['w.len', 'r.h', 'i.w', 'i.h', 'i.dia', 'n.w', 'n.h', 'n.d'].includes(p) && v === 0) || (p[0] === 's' && v === 0) || (v === 0 && /^(l\.\d+\.(w|d|dr)|q\.\d+\.\d+\.(w|h|dia)|t\.h|y\.\d+\.len)$/.test(p)) || (v === 0 && /^o\..*\.[wh]$/.test(p)) || (v === 0 && p[0] === 'm' && ['w', 'h', 'len', 'mid', 'top', 'H', 'hl', 'hr'].includes(ref(p)[0].to?.k)))) { toast('Число не підходить'); show(); return false; }
  setv(p, v || p !== 'f.fl' ? v : null);
  if (tail) { const r = p === 'r.h' ? room() : pw(shot()).r; r.fl = +tail[2] || null; save(); toast(`Чиста підлога ${tail[2]} мм: висоти в БАЗИС підуть від неї`); }
  return true;
}
function next() {
  const p = pad.p;
  if (!commit()) return;
  render();
  if (!pad) return closePad();
  if (p[0] === 'm') { // далі по стрілках, які додаток поставив до цього ж предмета
    const s = shot(), i = +p.slice(2), m = s.marks[i], c = pw(s), n = m.auto ? s.marks.findIndex((x, j) => j > i && x.auto && x.to.id === m.to.id && K.est(c.w, x.to) && vm(s)[j]) : -1;
    if (n > 0) return pick(n);
    closePad(); if (again) { again = false; sel = null; tool = 'item'; } else if (!alive(s, m) && !chk(s, m) && (m.t === 'ang' || mval(s, m) !== null)) sheet = 'what'; else sel = null;
    render(); return;
  }
  const all = [...main.querySelectorAll('[data-f]')], e = all[all.findIndex(x => x.dataset.f === p) + 1];
  if (e) openPad(e.dataset.f, e.dataset.l); else { closePad(); render(); }
}
function key(k) {
  if (k === 'go') return next();
  if (k === 'c') { pad.s = 'c'; commit(); pad.old = null; render(); show(); return; }
  if (k === '⌫') { pad.s = pad.s.slice(0, -1); return show(); }
  if (/[+−]/.test(k) && !pad.s) { if (pad.old === null) return; pad.s = fmt(pad.old); }
  if (/[+−]$/.test(pad.s) && /[+−]/.test(k)) pad.s = pad.s.slice(0, -1);
  if (k === ',' && /,\d*$/.test(pad.s)) return;
  if (pad.s.length < 16) pad.s += k;
  show();
}
addEventListener('keydown', e => {
  if (!pad) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('svg [data-go],svg [data-fx]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } return; }
  if (e.target.matches?.('input,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = /^\d$/.test(e.key) ? e.key : { ',': ',', '.': ',', '+': '+', '-': '−', Backspace: '⌫', Enter: 'go', Tab: 'go', Delete: 'c' }[e.key];
  if (k) { e.preventDefault(); key(k); } else if (e.key === 'Escape') { closePad(); render(); }
});

// ---------- екрани
const thumbs = {};
async function fillThumbs() { for (const p of list) if (!thumbs[p.id]) { const [s] = await DB.photos(p.id).catch(() => []); thumbs[p.id] = s ? URL.createObjectURL(s.blob) : ''; const e = main.querySelector(`[data-th="${p.id}"]`); if (e && s) e.style.backgroundImage = `url("${thumbs[p.id]}")`; } }
const li = (goto, a, small, v, dot) => `<button class="li" data-go="${goto}">${dot ? `<span class="dotc" style="background:${dot}"></span>` : ''}<span class="t"><b>${a}</b>${small ? `<small>${small}</small>` : ''}</span>${v ? `<span class="v">${v}</span>` : ''}</button>`;
const tx = (p, label, o = {}) => `<label class="tx ${o.cls || ''}">${label}${o.area ? `<textarea data-t="${p}">${esc(getv(p))}</textarea>` : `<input data-t="${p}" value="${esc(getv(p))}" ${o.attr || ''} autocomplete="off">`}</label>`;
const checks = (r, c = G.check(r)) => {
  return `<ul class="chk">${c.length ? c.sort((a, b) => (a.k > b.k) - (a.k < b.k)).map(x => `<li>${x.wall !== undefined ? `<button class="${x.k}" data-go="${path('p')}/r/${r.id}/w/${r.walls[x.wall].id}">${esc(x.t)}</button>` : `<div>${esc(x.t)}</div>`}</li>`.replace('<li><button', '<li style="padding:0;border:0"><button').replace('<li><div>', `<li class="${x.k}"><div>`)).join('') : '<li class="ok">Усе заміряно, розміри сходяться</li>'}</ul>`;
};
const gallery = (f, bare) => {
  const a = shots.filter(f);
  return (a.length ? `<div class="ph">${a.map(s => `<button data-go="#p/${P.id}/f/${s.id}" aria-label="Відкрити фото"><img src="${url(s)}" alt="">${s.marks?.length ? `<i>${s.marks.length}</i>` : ''}</button>`).join('')}</div>` : '') +
    (bare ? '' : `<div class="row"><button class="b" data-act="photo">Додати фото</button></div>`);
};
const url = s => urls[s.id] ||= URL.createObjectURL(s.blob);

function vList() {
  return { title: 'Замір М3', html: `<button class="big" data-act="snap">Сфотографувати стіну</button><p class="mut">Фото, стрілки, числа. З них вийде стіна для БАЗИСу.</p><div class="row"><button class="b wide" data-go="#top/1">Ескіз стільниці</button><button class="b" data-act="new">Замір без фото, від плану</button></div>
    <div class="list">${list.map(p => '<div class="lr">' + `<button class="th" data-go="#p/${p.id}" data-th="${p.id}" aria-hidden="true" tabindex="-1"${thumbs[p.id] ? ` style="background-image:url('${thumbs[p.id]}')"` : ''}></button>` + li('#p/' + p.id, esc(G.label(p)), esc([p.client, G.address(p)].filter(Boolean).join(', ')) + (p.client || G.address(p) ? '<br>' : '') + `${today(p.changed)} · ${p.rooms.map(r => esc(r.name)).join(', ') || 'порожній'}`) + `<button class="del" data-act="delproject" data-id="${p.id}" aria-label="Видалити замір ${esc(G.label(p))}">${icon('bin')}</button></div>`).join('') || '<p class="mut">Замірів ще немає. Сфотографуй стіну або подивись приклад.</p>'}</div>
    <div class="row"><button class="b" data-go="#help/1">Як міряти</button>${list.length ? '' : '<button class="b" data-act="demo">Показати приклад</button>'}<button class="b" data-act="restore">Відновити з копії</button>${inst ? '<button class="b" data-act="install">На головний екран</button>' : ''}</div>
    ${/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? '<p class="mut">Щоб додаток працював без інтернету і не губив дані: «Поділитися» → «На початковий екран». Заміри роби вже з нього.</p>' : ''}
    <p class="mut ver">Версія ${VER} <button class="b" data-act="update">Оновити</button></p>` };
}
const vHelp = () => ({ title: 'Як міряти', back: '#', html: HELP });

function vProject() {
  const done = Object.values(P.check || {}).filter(c => c.ok).length;
  return { title: G.label(P), back: '#', html: `
    <div class="card"><h2>Картка клієнта</h2><div class="cf">
    ${tx('p.num', '№')}${tx('p.name', 'Назва', { cls: 'w3' })}
    ${tx('p.client', 'Клієнт', { cls: 'w2' })}${tx('p.phone', 'Телефон', { cls: 'w2', attr: 'type="tel"' })}
    ${tx('p.city', 'Місто', { cls: 'w2' })}${tx('p.street', 'Вулиця', { cls: 'w2' })}
    ${tx('p.house', 'Будинок')}${tx('p.entrance', 'Під\'їзд')}${tx('p.floor', 'Поверх')}${tx('p.flat', 'Квартира')}
    ${tx('p.code', 'Код дверей', { cls: 'w2' })}${P.address ? tx('p.address', 'Адреса зі старої версії', { cls: 'w4' }) : ''}
    ${tx('p.note', 'Нотатки', { cls: 'w4', area: 1 })}</div></div>
    <h2>Фото з розмірами</h2><button class="big" data-act="snap">Сфотографувати стіну</button>${gallery(() => true, 1)}
    <div class="row"><button class="b" data-go="${path('p')}/top/1">Ескіз стільниці</button></div>
    <h2>Приміщення</h2>
    <div class="list">${P.rooms.map(r => { const e = G.check(r).filter(c => c.k === 'e').length; return li(`${path('p')}/r/${r.id}`, esc(r.name), e ? `<span class="q">лишилось: ${e}</span>` : 'заміряно', ''); }).join('')}</div>
    <details${P.rooms.length ? '' : ' open'}><summary>Додати приміщення</summary><div class="pres">${Object.entries(G.PRESETS).map(([k, p]) => `<button data-act="room" data-k="${k}">${plan(G.newRoom(k, p.n), { link: false })}${p.n}</button>`).join('')}</div></details>
    <details><summary>Що спитати й перевірити${done ? ` (${done})` : ''}</summary>${Object.entries(CHECK).map(([g, q]) => `<details${g === 'Загальне' ? ' open' : ''}><summary>${g}</summary>${q.map((t, i) => { const k = g + i, c = P.check?.[k] || {}; return `<div class="ask"><input type="checkbox" id="c${k}" data-c="${k}"${c.ok ? ' checked' : ''}><label for="c${k}">${t}</label><input type="text" data-cn="${k}" value="${esc(c.note)}" placeholder="Відповідь" aria-label="Відповідь: ${t}"></div>`; }).join('')}</details>`).join('')}</details>
    <h2>Віддати</h2>
    <button class="big" data-act="bazis">Файл для БАЗИСу</button>${loose()}
    <div class="row"><button class="b" data-go="${path('p')}/print/1">Аркуш заміру, PDF</button><button class="b" data-act="backup">Резервна копія</button><button class="b red" data-act="delproject">Видалити замір</button></div>` };
}

function vRoom() {
  const r = room(), n = r.walls.length, dp = G.diagPairs(r);
  return { title: r.name, back: path('p'), html: `
    ${plan(r)}
    <button class="big" data-go="${path('p', 'r')}/v/1">3D: прикинути модулі${M.mods(r).length ? ` (${M.mods(r).length})` : ''}</button>
    <div class="flds">${fld('r.h', 'Висота стелі', { need: !r.only })}${fld('f.fl', 'Чиста підлога, товщина')}</div>${G.floorNote(r) ? `<p class="mut">${G.floorNote(r)}</p>` : ''}
    <div class="list">${r.walls.map((w, i) => li(`${path('p', 'r')}/w/${w.id}`, 'Стіна ' + G.wname(i), w.items.map(x => esc(G.itemName(x))).join(', ') || 'порожня', w.len ? fmt(w.len) : '<span class="q">?</span>')).join('')}</div>
    <h2>Стільниці</h2><div class="list">${T.topGroups(r).map(g => li(`${path('p', 'r')}/w/${g[0].w.id}/i/${g[0].it.id}`, 'Стільниця ' + g.map(q => G.wname(q.i)).join('–'), T.topGeo(r, g).P.map(p => `${fmt(p.len)}×${fmt(p.wid)}`).join(' + '), '', G.TYPES.top.c)).join('')}</div>
    <div class="chips">${r.walls.map((w, i) => `<button data-act="topwall" data-w="${w.id}" style="--c:${G.TYPES.top.c}">+ на стіні ${G.wname(i)}</button>`).join('')}</div>
    ${dp.length ? `<h2>Діагоналі</h2><p class="mut">Між кутами з номерами на плані. Однієї-двох вистачить, щоб порахувати криві кути.</p>
    <div class="flds">${dp.map(k => fld('g.' + k, 'Кут ' + k.split('-').map(x => +x + 1).join(' – '), { ph: '≈ ' + Math.round(G.diagCalc(r, k)), l: 'Діагональ між кутами ' + k.split('-').map(x => +x + 1).join(' і ') })).join('')}</div>` : ''}
    ${G.needSolve(r) ? '<button class="big" data-act="solve">Порахувати кути</button>' : ''}
    <h2>Перевірка</h2>${checks(r)}
    <h2>Фото</h2>${gallery(s => s.rid === r.id)}
    ${tx('r.name', 'Назва приміщення')}${tx('r.note', 'Нотатки', { area: 1 })}
    <div class="row"><button class="b" data-act="addwall">Додати стіну</button><button class="b" data-act="closed">${r.closed ? 'Розімкнути контур' : 'Замкнути контур'}</button><button class="b" data-act="copyroom">Копія приміщення</button><button class="b red" data-act="delroom">Видалити</button></div>` };
}

function vWall() {
  const r = room(), w = wall(), i = r.walls.indexOf(w), n = r.walls.length, corner = r.closed || i < n - 1;
  const at = k => `${path('p', 'r')}/w/${r.walls[(i + k + n) % n].id}`, an = corner ? G.cornerAngle(r, i) : null;
  return { title: 'Стіна ' + G.wname(i), back: path('p', 'r'), html: `
    ${elev(r, i)}${G.floorNote(r) ? `<p class="mut">${G.floorNote(r)}</p>` : ''}
    ${n > 1 ? `<div class="row"><button class="b" data-go="${at(-1)}">← Стіна ${G.wname((i - 1 + n) % n)}</button><button class="b" data-go="${at(1)}">Стіна ${G.wname((i + 1) % n)} →</button></div>` : ''}
    <div class="flds">${fld('w.len', 'Довжина', { need: 1 })}${fld('w.mid', 'Довжина посередині')}${fld('w.top', 'Довжина вгорі')}
    ${fld('w.hl', 'Висота ліворуч', { ph: r.h ? '≈ ' + fmt(r.h) : '—' })}${fld('w.hr', 'Висота праворуч', { ph: w.hl || r.h ? '≈ ' + fmt(w.hl || r.h) : '—' })}
    ${corner ? fld('w.a', 'Кут праворуч', { v: an, u: '°', est: !w.am }) : ''}</div>
    ${corner && an < 180 ? `<details${tape.open === w.id ? ' open' : ''} data-tape><summary>Кут рулеткою</summary><p class="mut">Відклади від правого кута мітки на стінах ${G.wname(i)} і ${G.wname((i + 1) % n)}, заміряй між ними.</p><div class="flds">${fld('k.a', 'По стіні ' + G.wname(i), { v: tape.a ?? 1000 })}${fld('k.b', 'По стіні ' + G.wname((i + 1) % n), { v: tape.b ?? 1000 })}${fld('k.c', 'Між мітками', { ph: '1414 = 90°' })}</div></details>` : ''}
    <h2>На стіні</h2>
    <div class="list">${w.items.map(it => { const q = G.resolve(r, w, it), T = G.TYPES[it.type] || G.TYPES.other; return li(`${path('p', 'r', 'w')}/i/${it.id}`, esc(G.itemName(it)), q.draft.length ? `<span class="q">${q.draft.every(z => z === 's') ? 'немає довжин' : 'немає прив\'язки'}</span>` : `${it.xr === 'R' ? 'справа' : 'зліва'} ${fmt(it.x)}, ${T.f.includes('y') ? (it.yr === 'C' ? 'від стелі ' : 'від підлоги ') + fmt(it.y) : 'від підлоги'}`, q.kind === 'point' ? '' : q.pts ? fmt(it.segs.reduce((s, z) => s + z.l, 0)) : `${fmt(q.w)}×${fmt(it.type === 'top' ? q.d : q.h)}`, G.color(it)); }).join('')}</div>
    <div class="types">${Object.entries(G.TYPES).map(([k, t]) => `<button data-act="add" data-k="${k}" style="--c:${t.c}">${t.n}</button>`).join('')}</div>
    <h2>Фото стіни</h2>${gallery(s => s.wid === w.id)}
    ${tx('w.note', 'Нотатки', { area: 1 })}
    <div class="flds">${fld('w.t', 'Товщина стіни для 3D')}</div>
    ${n > 1 ? '<div class="row"><button class="b red" data-act="delwall">Видалити стіну</button></div>' : ''}` };
}

const seg = (p, a, def) => `<div class="seg">${a.map(([v, n]) => `<button data-act="set" data-p="${p}" data-v="${v}" aria-pressed="${String(getv(p) ?? def) === String(v)}">${n}</button>`).join('')}</div>`;
const vSegs = it => {
  const last = it.segs[it.segs.length - 1]?.d;
  return `<h2>Куди йде труба</h2>${it.segs.length ? '' : '<p class="mut">Від початку до першого повороту, далі від повороту до повороту. Міряй по осі труби.</p>'}
    <div class="segs">${it.segs.map((s, k) => `<div><button class="dir" data-act="segdir" data-n="${k}" aria-label="Напрям: ${G.DIRS[s.d][1]}. Змінити">${G.DIRS[s.d][0]}</button>${fld('s.' + k, (k + 1) + ', ' + G.DIRS[s.d][1], { need: 1, est: s.a })}<button class="del" data-act="segdel" data-n="${k}" aria-label="Прибрати відрізок ${k + 1}">${icon('bin')}</button></div>`).join('')}</div>
    <div class="seg">${Object.entries(G.DIRS).map(([d, a]) => `<button data-act="segadd" data-d="${d}"${last && G.back(last, d) ? ' disabled' : ''}>${a[0]}<br>${a[1]}</button>`).join('')}</div>`;
};
// що саме поставить імпорт у БАЗИС; те саме видно у 3D
function bazis(r, w, it) {
  const e = G.exportItems(r, w)[w.items.filter(t => t.type !== 'top').indexOf(it)]; if (!e || it.type === 'run' || e.kind === 'cut' || ['apron', 'plinth', 'column', 'beam', 'pipe'].includes(it.type)) return ''; if (e.draft) return '<p class="mut">Введи розміри, і покажу, що стане в БАЗИСі.</p>';
  const p = comm(e), nm = k => Object.values(G.MODELS).flat().find(x => x[0] === k)?.[1] || { so1: 'Розетка Asfora', so2: 'Розетка Asfora, 2 місця', so3: 'Розетка Asfora, 3 місця', so4: 'Розетка Asfora, 4 місця', so5: 'Розетка Asfora, 5 місць', tapc: 'Кран синій', taph: 'Кран червоний' }[k] || k;
  return `<p class="mut${p.why ? ' est' : ''}">У БАЗИСі: ${p.as === 'model' ? `${esc(nm(p.k))}${p.at.length > 1 ? `, ${p.at.length} шт у ряд` : ''} з твоєї бази${p.why ? `. Модель ${p.why}` : ''}` : p.as === 'kit' ? 'зібране з тіл рівно за твоїми розмірами' : 'просте тіло за розмірами'}.</p>`;
}
function vItem() {
  const r = room(), w = wall(), it = item(), i = r.walls.indexOf(w), T = G.TYPES[it.type] || G.TYPES.other, run = it.type === 'run', pt = T.kind === 'point' || run, f = T.f;
  const ap = k => !!it.ap?.includes(k), part = pt ? 'центру' : 'краю', fx = {
    x: () => fld('i.x', `${run ? 'Початок: від' : 'Від'} ${it.xr === 'R' ? 'правого' : 'лівого'} кута до ${part}`, { need: 1, est: ap('x') }),
    y: () => fld('i.y', `${run ? 'Початок: від' : 'Від'} ${it.yr === 'C' ? 'стелі' : 'підлоги'} до ${pt ? 'центру' : it.yr === 'C' ? 'верху' : 'низу'}`, { need: 1, est: ap('y') }),
    w: () => fld('i.w', 'Ширина', { ph: T.full === 'w' ? 'до кінця' : '', est: ap('w') }), h: () => fld('i.h', 'Висота', { ph: T.full === 'h' ? 'до стелі' : '', est: ap('h') }),
    d: () => fld('i.d', T.dn || 'Виступ від стіни'), z: () => fld('i.z', 'Зазор до стіни'), o: () => fld(pt ? 'i.dia' : 'i.w', 'Діаметр'), n: () => '',
  };
  return { title: G.itemName(it), back: path('p', 'r', 'w'), html: `
    ${run && drawing ? '<div id="trace">' : ''}${elev(r, i, { sel: it.id })}${run && drawing ? '</div>' : ''}
    ${run ? `<div class="row"><button class="b" data-act="drawrun" aria-pressed="${drawing}">${drawing ? 'Досить малювати' : 'Малювати дотиками'}</button></div>${drawing ? `<p class="mut">Торкнись ${it.x === null || it.y === null ? 'місця, де труба починається' : 'наступного повороту або кінця'}. Лінія сама стає рівно. Потім введи заміряні числа.</p>` : ''}<div class="chips">${Object.entries(G.MEDS).map(([k, m]) => `<button data-act="med" data-k="${k}" aria-pressed="${it.med === k}" style="--c:${m[1]}">${m[0]}</button>`).join('')}</div>` : ''}
    ${f.includes('n') ? seg('i.gang', [1, 2, 3, 4, 5].map(k => [k, k])) + (it.gang > 1 ? seg('i.vert', [['false', 'в ряд'], ['true', 'стовпчиком']]) : '') : ''}
    <div class="flds">${[...f].map(k => fx[k]()).join('')}</div>
    ${run ? vSegs(it) : ''}
    ${G.approx(it) ? '<p class="mut">Сірі числа приблизні. Введи заміряні, і позначка зникне.</p><div class="row"><button class="b" data-act="apok">Числа перевірено</button></div>' : ''}
    ${f.includes('x') ? seg('i.xr', [['L', 'Від лівого кута'], ['R', 'Від правого кута']]) : ''}
    ${f.includes('y') ? seg('i.yr', [['F', 'Від підлоги'], ['C', 'Від стелі']]) : ''}
    ${G.MODELS[it.type] ? `<label class="tx">Модель у БАЗИСі<select data-s="m"><option value="">Підібрати саму</option>${G.MODELS[it.type].map(([k, n]) => `<option value="${k}"${it.m === k ? ' selected' : ''}>${n}</option>`).join('')}<option value="box"${it.m === 'box' ? ' selected' : ''}>Простий об'єм за розмірами</option></select></label>` : ''}
    ${bazis(r, w, it)}
    ${tx('i.name', 'Своя назва')}${tx('i.note', 'Нотатка')}
    <div class="row"><button class="b" data-act="copyitem">Ще один такий</button><button class="b" data-go="${path('p', 'r', 'w')}">Готово</button><button class="b red" data-act="delitem">Видалити</button></div>` };
}

// ---------- 3D і модулі
function v3D() {
  const r = room(), n = r.walls.length; if (d3.rid !== r.id) { const big = r.walls.map((w, i) => [G.wlen(w) - (w.items.some(t => t.type === 'door') ? 1e5 : 0), i]).sort((a, b) => b[0] - a[0])[0][1]; d3 = { rid: r.id, sel: '', wall: big, tab: /ван|сан/i.test(r.name) ? 'bath' : /шаф|гард|перед/i.test(r.name) ? 'ward' : 'low', fronts: true, auto: [big], fresh: 1 }; }
  if (d3.wall >= n) d3.wall = 0; d3.auto = d3.auto.filter(i => i < n); if (!d3.auto.length) d3.auto = [d3.wall]; if (d3.sel && !mod3()) d3.sel = '';
  const all = M.mods(r), m = all.find(q => q.m.id === d3.sel), chk = M.modCheck(r).sort((a, b) => (a.k > b.k) - (a.k < b.k)), W = G.wname(d3.wall), est = r.walls.some(w => !w.len) || !r.h;
  const walls = (act, on) => `<div class="chips">${r.walls.map((w, i) => `<button data-act="${act}" data-v="${i}" aria-pressed="${on(i)}" style="--c:var(--gold)">Стіна ${G.wname(i)}, ${fmt(Math.round(G.wlen(w)))}</button>`).join('')}</div>`;
  const types = (act, tail = '') => `<div class="seg wrap">${Object.entries(M.GROUPS).map(([k, t]) => `<button data-act="tab3" data-v="${k}" aria-pressed="${d3.tab === k}">${t}</button>`).join('')}</div>
      <div class="types">${Object.entries(M.KINDS).filter(([k, K]) => K.g === d3.tab && k !== tail).map(([k, K]) => `<button data-act="${act}" data-k="${k}" style="--c:#8fa398">${K.n}</button>`).join('')}</div>`;
  const on = m ? M.clash(r, m) : [], ob = m ? [...new Map(M.inside(r, m).map(o => [o.it.id, o.it])).values()] : [], big = ob.filter(M.evadable), full = d3.put && M.KINDS[d3.put], riv = full ? M.rivals(r, d3.wall, d3.put) : [];
  const fix = m ? `${on.length ? `<div class="card warn"><p><b>Стоїть в іншому модулі:</b> ${on.map(o => esc(o.name.toLowerCase())).join(', ')}</p><div class="row"><button class="b" data-act="modfree">Пересунути на вільне місце</button>${on.map(o => `<button class="b red" data-act="modrm" data-id="${o.m.id}">Прибрати «${esc(o.name.toLowerCase())}»</button>`).join('')}</div></div>` : ''}
    ${big.length ? `<h2>Що робити з «${big.map(i => esc(G.itemName(i).toLowerCase())).join('», «')}»</h2>${seg('n.ev', [['cut', 'Виріз у корпусі'], ['less', 'Менший корпус'], ['no', 'Не чіпати']], 'cut')}${big.some(i => i.type === 'radiator') ? seg('n.gr', [[0, 'Закрити глухим фасадом'], [1, 'Закрити решіткою']], 0) : ''}` : ''}` : '';
  const up = M.uppers(r), left = m && m.K.cor ? seg('n.side', [['L', 'Кут ліворуч'], ['R', 'Кут праворуч']]) : '', line = M.kitchenLine(r), hang = M.hangLines(r);
  return { title: '3D: ' + r.name, back: path('p', 'r'), html: `
    <div id="v3h"><div class="v3b"><button data-act="look" data-v="corner">Кут</button><button data-act="look" data-v="wall">Прямо</button><button data-act="look" data-v="top">Зверху</button><button data-act="fronts" aria-pressed="${!d3.fronts}">Без фасадів</button></div></div>
    ${est ? '<p class="mut">Не все заміряно: де немає числа, взято приблизне.</p>' : ''}
    ${m ? `<h2>${esc(m.name)}, стіна ${G.wname(m.i)}</h2><div class="flds">${fld('n.x', 'Від лівого кута')}${fld('n.w', 'Ширина')}${fld('n.h', 'Висота')}${fld('n.d', 'Глибина')}${fld('n.y', 'Від підлоги до низу')}${m.K.tier === 'low' ? '' : fld('n.top', 'До стелі')}</div>${left}${fix}
      <p class="mut">Тягни модуль пальцем уздовж стіни, він прилипає до сусідів і кутів.</p>
      <div class="row"><button class="b" data-act="modfit">На все вільне місце</button><button class="b" data-act="modcopy">Ще один такий</button><button class="b" data-act="modsel" data-id="">Готово</button><button class="b red" data-act="moddel">Видалити</button></div>
      <h2>Замінити на</h2><p class="mut">Новий модуль стане на це саме місце, старий зникне.</p>${types('modswap', m.m.k)}`
    : full ? `<h2>Кого замінити</h2><p>На стіні ${G.wname(d3.wall)} немає вільного місця під «${esc(full.n.toLowerCase())}». ${riv.length ? 'Вибери модуль, замість якого його поставити, тут або просто в 3D.' : 'Заважає вікно, двері або виступ, спробуй іншу стіну.'}</p>${walls('putwall', i => i === d3.wall)}
      <div class="list">${riv.map(q => `<button class="li" data-act="modput" data-id="${q.m.id}"><span class="t"><b>${esc(q.name)}</b><small>зліва ${fmt(Math.round(q.x))}</small></span><span class="v">${fmt(Math.round(q.w))}</span></button>`).join('')}</div><div class="row"><button class="b" data-act="putno">Скасувати</button></div>`
    : `${all.length ? '<p class="mut">Торкнись модуля, щоб посунути або змінити розмір. Двома пальцями — ближче й далі.</p>' : ''}
      <h2>Прикинути автоматично</h2>${walls('autow', i => d3.auto.includes(i))}<p class="mut">Вибери одну або кілька стін. Вікна, двері, короби, вода й газ враховуються, модулі на цих стінах розставляться заново.</p>
      <div class="row"><button class="b wide" data-act="auto" data-k="kitchen">Кухня</button><button class="b" data-act="auto" data-k="ward">Шафа</button><button class="b" data-act="auto" data-k="bath">Ванна</button></div>
      <h2>Ручки</h2><div class="seg wrap">${Object.entries(HANDLES).map(([k, t]) => `<button data-act="hnd" data-v="${k}" aria-pressed="${(r.hnd || '') === k}">${t}</button>`).join('')}</div>${r.hnd === 'gola' ? '<p class="mut">Профіль під стільницею й між шухлядами, як у твоїй базі. Верхні й духовка лишаються без профілю.</p>' : ''}
      <h2>Верхні модулі</h2><div class="flds">${fld('u.h', 'Висота')}${fld('u.y', 'Від підлоги до низу')}${fld('u.top', 'До стелі')}</div><p class="mut">${up.mix ? 'Зараз вони різної висоти, нове число вирівняє всі. ' : ''}Постав «До стелі» 0, і корпуси дотягнуться до стелі.</p>
      <h2>Додати модуль</h2>${walls('wall3', i => i === d3.wall)}${types('modadd')}`}
    ${all.length ? `<h2>Перевірка</h2><ul class="chk">${chk.map(c => c.id ? `<li style="padding:0;border:0"><button class="${c.k}" data-act="modsel" data-id="${c.id}">${esc(c.t)}</button></li>` : `<li class="${c.k}">${esc(c.t)}</li>`).join('') || '<li class="ok">Усе влазить, нічого не перекриває</li>'}</ul>
      <h2>Модулі</h2><div class="list">${all.sort((a, b) => a.i - b.i || (a.K.tier === 'up') - (b.K.tier === 'up') || a.x - b.x).map(q => `<button class="li" data-act="modsel" data-id="${q.m.id}"><span class="t"><b>${esc(q.name)}</b><small>стіна ${G.wname(q.i)}, зліва ${fmt(Math.round(q.x))}</small></span><span class="v">${fmt(Math.round(q.w))}×${fmt(Math.round(q.h))}</span></button>`).join('')}</div>
      ${line ? `<h2>Рядок для «Кухня рядком»</h2>${line.line ? `<textarea class="ln" readonly rows="5" aria-label="Рядок для скрипта">${esc(line.line)}</textarea><div class="row"><button class="b" data-act="copyline" data-v="${esc(line.line)}">Скопіювати рядок</button></div>` : ''}${line.notes.length ? `<ul class="bl mut">${line.notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}` : ''}
      ${hang.length ? `<h2>Рядок для «Навісна тумба»</h2>${hang.map(t => `<div class="row"><button class="b" data-act="copyline" data-v="${esc(t)}">${esc(t)}, скопіювати</button></div>`).join('')}` : ''}
      <div class="row"><button class="b" data-act="share3">Надіслати картинку</button><button class="b red" data-act="modclear">Прибрати всі модулі</button></div>` : ''}` };
}
const HANDLES = { '': 'Без', gola: 'Gola', bar: 'Накладні', trim: 'Торцеві' };
// поставити новий тип замість модуля
function putOn(old, k = d3.put) { let a; mutate(() => { a = M.swapMod(room(), old, k); }); if (a.m) { d3.sel = a.m.id; d3.put = ''; } else undo.pop(); render(); scrollTo(0, 0); toast(a.m ? 'Замінено. Стрілка вгорі поверне' : `Не влазить: треба ${fmt(a.need)} мм${a.has ? ', а тут ' + fmt(Math.round(a.has)) : ''}`); }
const draw3 = () => scene.set(room(), { sel: d3.sel, wall: d3.wall, fronts: d3.fronts, bad: new Set(M.modCheck(room()).filter(c => c.k === 'e').map(c => c.id)) });
function mount3() {
  scene ||= create3({
    tap(t) { if (pad) { if (!commit()) return; closePad(); } if (d3.put && t?.q) { putOn(t.q.m); return; } d3.put = ''; d3.sel = t?.q && t.q.m.id !== d3.sel ? t.q.m.id : ''; if (d3.sel) d3.tab = M.KINDS[t.q.m.k]?.g || d3.tab; if (t?.q) d3.wall = t.q.i; else if (t) { d3.wall = t.wall; d3.auto = [t.wall]; } render(); },
    grab(m) { if (pad) closePad(); mutate(() => {}); d3.from = m.x; },
    move(i, m, x) { m.x = m.side === 'R' && M.KINDS[m.k].cor ? m.x : M.KINDS[m.k].cor ? 0 : M.snapX(room(), i, m, x); draw3(); const e = main.querySelector('[data-f="n.x"] b'); if (e) e.textContent = fmt(m.x); },
    drop(m) {
      const r = room(), q = M.mods(r).find(z => z.m === m), s = q && M.settle(r, q.i, q.m, d3.from); save(); render();
      if (s) toast(s === 'swap' ? 'Помінялись місцями' : 'Там зайнято, модуль повернувся');
    },
  });
  const h = $('#v3h'); if (!scene.ok) { h.innerHTML = '<p class="pad">Цей браузер не показує 3D. Модулі можна розставити й без нього, числами.</p>'; return; }
  h.prepend(scene.el); scene.size(); draw3(); if (d3.fresh) { delete d3.fresh; scene.look('corner', d3.wall); }
}

// ---------- стільниця
const vPick = () => ({ title: 'Ескіз стільниці', back: P ? path('p') : '#', html: `<p>Вибери форму, далі лише числа.</p><div class="pres two">${Object.entries(T.SHAPES).map(([k, s]) => `<button data-act="topnew" data-k="${k}">${(r => topDraw(r, T.topGroups(r)[0], { edit: false }))(T.topRoom(k, s[0]))}${s[0]}</button>`).join('')}</div>${P?.rooms.some(r => !r.only) ? '<p class="mut">Кімната вже заміряна? Відкрий її і додай стільницю на стіну: кути, труби й короби врахуються самі.</p>' : ''}` });
function vTop() {
  const r = room(), g = grp(), geo = T.topGeo(r, g), it = item(), many = g.length > 1, n = r.walls.length, nx = (i, d) => r.closed ? (i + d + n) % n : i + d;
  const cors = [], on = new Set(g.map(q => q.i)); g.forEach(q => [-1, 1].forEach(d => { if (!T.touch(r, q, d)) return; const i = d > 0 ? q.i : nx(q.i, -1); if (!cors.includes(i)) cors.push(i); }));
  const cn = i => `Кут ${G.wname(i)}–${G.wname(nx(i, 1))}`, grow = [[g[0], -1], [g[g.length - 1], 1]].filter(([q, d]) => T.touch(r, q, d) && !on.has(nx(q.i, d)));
  const leg = (q, k) => {
    const both = T.touch(r, q, -1) && T.touch(r, q, 1), nm = 'Стіна ' + G.wname(q.i), e = z => !!q.it.ap?.includes(z), o = z => ({ l: nm + ': ' + z.toLowerCase() }), F = (p, l, x = {}) => fld(p, l, { ...o(l), ...x });
    return `<h2>${nm}</h2><div class="flds">${both || !r.only ? F(`y.${q.i}.len`, 'Довжина стіни', { need: 1 }) : ''}${both && r.only ? '' : F(`l.${k}.w`, 'Довжина стільниці', { need: r.only, ph: r.only ? '' : 'на всю стіну', est: e('w') })}
      ${many || r.only ? '' : F(`l.${k}.x`, `Від ${q.it.xr === 'R' ? 'правого' : 'лівого'} кута до краю`, { est: e('x') })}${F(`l.${k}.d`, 'Ширина ліворуч', { need: 1 })}${F(`l.${k}.dr`, 'Ширина праворуч', { ph: q.it.d ? '= ' + fmt(q.it.d) : '—' })}</div>
      ${many || r.only ? '' : seg(`l.${k}.xr`, [['L', 'Від лівого кута'], ['R', 'Від правого кута']])}`;
  };
  const cut = (q, k, c, j) => {
    const t = T.CUTS[c.type], f = T.cutF(c), s = T.sideOf(c), p = `q.${k}.${j}.`, R1 = c.xr === 'R', edge = d => T.touch(r, q, d) ? 'кута' : 'краю', to = t.edge ? 'до вирізу' : 'до центру', F = (z, l, x = {}) => fld(p + z, l, { l: t.n + ': ' + l.toLowerCase(), need: 1, ...x }), G2 = c.type === 'corner';
    return `<div class="card cutc"><h2>${t.n}<button class="del" data-act="cutdel" data-k="${k}" data-n="${j}" aria-label="Прибрати: ${t.n}">${icon('bin')}</button></h2>
      ${many ? `<div class="seg">${g.map((z, m) => `<button data-act="cutleg" data-k="${k}" data-n="${j}" data-v="${m}" aria-pressed="${m === k}">Стіна ${G.wname(z.i)}</button>`).join('')}</div>` : ''}
      ${t.edge ? seg(p + 'side', T.sidesFor(c, !k, k === g.length - 1).map(z => [z, T.SIDES[z]]), s).replace('class="seg"', 'class="seg sq"') : ''}
      <div class="flds">${f.includes('x') ? F('x', `Від ${R1 ? 'правого' : 'лівого'} ${edge(R1 ? 1 : -1)} ${to}`) : ''}${f.includes('y') ? F('y', (c.yr === 'B' ? 'Від стіни ' : 'Від переднього краю ') + (f.includes('o') ? 'до центру' : 'до вирізу')) : ''}
      ${f.includes('w') ? F('w', t.edge && !G2 ? 'Ширина вирізу' : 'Уздовж стіни') + F('h', t.edge && !G2 ? 'Глибина вирізу' : 'Углиб') : ''}${f.includes('r') ? F('r', t.edge ? 'Радіус усередині' : 'Радіус кутів', { need: 0 }) : ''}${f.includes('o') ? F('dia', 'Діаметр') : ''}</div>
      ${f.includes('x') ? seg(p + 'xr', [['L', 'Зліва'], ['R', 'Справа']]) : ''}${f.includes('y') ? seg(p + 'yr', [['F', 'Від переднього краю'], ['B', 'Від стіни']]) : ''}</div>`;
  };
  return { title: 'Стільниця ' + g.map(q => G.wname(q.i)).join('–'), back: path('p', 'r'), html: `
    ${topDraw(r, g)}<p class="mut">Вигляд зверху, стіна ${G.wname(g[0].i)} вгорі. Торкнись числа, щоб виправити.</p>
    <p class="sz">${geo.P.map(p => `<b>${many && geo.P.length > 1 ? 'Деталь ' + p.n + ': ' : ''}${fmt(p.len)}×${fmt(p.wid)}</b>`).join('<br>')}</p>
    ${many ? seg('r.join', g.length > 2 ? [['one', 'Суцільна'], ['b', `${G.wname(g[1].i)} наскрізна`], ['a', `${G.wname(g[0].i)} і ${G.wname(g[2].i)} наскрізні`]] : [['one', 'Суцільна'], ['a', `${G.wname(g[0].i)} до кута`], ['b', `${G.wname(g[1].i)} до кута`]], 'a') : ''}
    ${g.map(leg).join('')}
    ${cors.length ? `<h2>Кути стін</h2><div class="flds">${cors.map(i => fld(`y.${i}.a`, cn(i), { v: G.cornerAngle(r, i), u: '°', est: !r.walls[i].am })).join('')}</div><div class="chips">${cors.map(i => `<button data-act="tapeon" data-n="${i}" aria-pressed="${tape.n === i}" style="--c:var(--gold)">${cn(i)} рулеткою</button>`).join('')}</div>` : ''}
    ${cors.includes(tape.n) ? `<p class="mut">Відклади від кута по 1000 мм на обох стінах, на висоті стільниці, і заміряй між мітками.</p><div class="flds">${fld('k.a', 'По стіні ' + G.wname(tape.n), { v: tape.a ?? 1000 })}${fld('k.b', 'По стіні ' + G.wname(nx(tape.n, 1)), { v: tape.b ?? 1000 })}${fld('k.c', 'Між мітками', { ph: '1414 = 90°' })}</div>` : ''}
    ${r.only ? '' : '<h2>Уся стільниця</h2>'}<div class="flds">${r.only ? '' : fld('t.y', `Від ${it.yr === 'C' ? 'стелі' : 'підлоги'} до верху`, { ph: '≈ ' + T.TOP_H, est: !!it.ap?.includes('y') })}${fld('t.h', 'Товщина')}</div>${!r.only && G.floorNote(r) ? `<p class="mut">${G.floorNote(r)}</p>` : ''}
    <h2>Вирізи</h2>${g.map((q, k) => (q.it.cuts || []).map((c, j) => cut(q, k, c, j)).join('')).join('')}
    <div class="types">${Object.entries(T.CUTS).map(([k, t]) => `<button data-act="cutadd" data-k="${k}" style="--c:${G.TYPES.top.c}">+ ${t.n}</button>`).join('')}</div>
    <h2>Перевірка</h2>${checks(r, G.check(r).filter(c => on.has(c.wall) || cors.includes(c.wall)).map(({ k, t }) => ({ k, t })))}
    ${grow.length ? `<div class="row">${grow.map(([q, d]) => `<button class="b" data-act="legadd" data-d="${d}">Продовжити на стіну ${G.wname(nx(q.i, d))}</button>`).join('')}</div>` : ''}
    <h2>Фото</h2>${gallery(s => s.rid === r.id)}
    <h2>Куди це</h2>${seg('r.goal', Object.entries(GOALS), 'work')}<div class="flds">${tx('p.num', '№ замовлення')}</div>${tx('i.note', r.goal === 'claim' ? 'Що не так: сколи, розмір, крайка' : 'Коментар: декор, крайка, плінтус', { area: 1 })}
    <button class="big sendb" data-act="sendtop">Надіслати: ${(GOALS[r.goal] || GOALS.work).toLowerCase()}</button>
    <div class="row"><button class="b" data-act="bazis">Файл для БАЗИСу</button>${many ? g.map(q => `<button class="b red" data-act="legdel" data-id="${q.it.id}">Прибрати частину ${G.wname(q.i)}</button>`).join('') : ''}<button class="b red" data-act="topdel">Видалити стільницю</button></div>` };
}
// виріз словами: назва, стіна, уздовж, углиб, розмір
const cutInfo = ({ c, g, n, edge }) => {
  const f = T.cutF(c), side = c.xr === 'R' ? 'справа' : 'зліва', y = (c.yr === 'B' ? 'від стіни ' : 'від переду ') + fmt(c.y);
  return [n, g.n, edge ? T.SIDES[T.sideOf(c)] + (f.includes('x') ? `, ${side} ${fmt(c.x)}` : '') : `${side} ${fmt(c.x)} до центру`, edge && !f.includes('y') ? '' : y, f.includes('o') ? '⌀' + fmt(c.dia) : `${fmt(c.w)}×${fmt(c.h)}${c.r ? ', R' + fmt(c.r) : ''}`];
};
const GOALS = { work: 'В роботу', claim: 'Рекламація' };
// аркуш-картинка для месенджера: без телефону й адреси клієнта
async function topSheet(r, g) {
  const q = T.topGeo(r, g), W = 1400, M = 60, box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-9999px;top:0;width:1000px'; box.innerHTML = topDraw(r, g, { edit: false }); document.body.append(box);
  const svg = box.firstElementChild, vb = svg.getAttribute('viewBox').split(' ').map(Number), k = Math.min((W - 2 * M) / vb[2], 1100 / vb[3]), dw = Math.round(vb[2] * k), dh = Math.round(vb[3] * k);
  // картинка не бачить app.css, тому стилі вписуємо в самі елементи
  svg.querySelectorAll('*').forEach(e => { const s = getComputedStyle(e); e.setAttribute('style', ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'paint-order', 'font-weight', 'text-anchor'].map(p => p + ':' + s.getPropertyValue(p)).join(';') + ';font-family:Arial,sans-serif'); });
  svg.removeAttribute('class'); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', dw); svg.setAttribute('height', dh); const src = new XMLSerializer().serializeToString(svg); box.remove();
  const im = new Image(), logo = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); logo.src = 'icons/icon-192.png'; await Promise.all([im.decode(), logo.decode().catch(() => {})]);
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = (n, b) => { x.font = `${b ? 'bold ' : ''}${n}px Arial,sans-serif`; }, lines = [];
  const put = (t, n, b, col = '#15120f') => { font(n, b); String(t).split('\n').forEach(p => { let l = ''; p.split(/\s+/).forEach(w => { if (l && x.measureText(l + ' ' + w).width > W - 2 * M) { lines.push([l, n, b, col]); l = w; } else l = l ? l + ' ' + w : w; while (x.measureText(l).width > W - 2 * M) { let z = l.length; while (z > 1 && x.measureText(l.slice(0, z)).width > W - 2 * M) z--; lines.push([l.slice(0, z), n, b, col]); l = l.slice(z); } }); lines.push([l, n, b, col]); }); };
  const claim = r.goal === 'claim', note = [...new Set(q.G.map(z => z.it.note?.trim()).filter(Boolean))], bad = q.msg.filter(m => m.k === 'e');
  put(q.P.map(p => `${q.P.length > 1 ? 'Деталь ' + p.n + ': ' : ''}${fmt(p.len)}×${fmt(p.wid)}×${fmt(p.g.r.h)}`).join('\n'), 46, 1);
  if (g.length > 1) put(r.join === 'one' ? 'Суцільна' : 'Зі стиком у куті', 34);
  q.cuts.forEach(u => { const [n, w, s, y, z] = cutInfo(u); put(`${n} ${z}: ${[g.length > 1 ? 'стіна ' + w : '', s.toLowerCase(), y].filter(Boolean).join(', ')}`, 34); });
  q.msg.filter(m => m.k === 'w').forEach(m => put('Увага: ' + m.t, 30, 0, '#7d5e2c'));
  if (note.length) { put('', 14); put(claim ? 'Що не так' : 'Коментар', 34, 1, claim ? '#b3261e' : '#7d5e2c'); note.forEach(t => put(t, 38)); }
  if (bad.length) { put('', 14); put('Не заповнено або не сходиться', 34, 1, '#b3261e'); bad.forEach(m => put(m.t, 34, 0, '#b3261e')); }
  const top = 170, H = top + 40 + dh + 40 + lines.reduce((s, l) => s + l[1] * 1.4, 0) + M; c.width = W; c.height = Math.ceil(H);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = claim ? '#b3261e' : '#15120f'; x.fillRect(0, 0, W, top); if (logo.naturalWidth) x.drawImage(logo, 40, 25, 120, 120);
  x.textBaseline = 'middle'; x.fillStyle = '#fff'; font(60, 1); x.fillText((GOALS[r.goal] || GOALS.work).toUpperCase(), 190, 62); font(36); x.fillText([P.num && '№' + String(P.num).replace(/^№\s*/, ''), r.name, today(Date.now())].filter(Boolean).join('   '), 190, 122, W - 190 - M);
  x.drawImage(im, (W - dw) / 2, top + 40, dw, dh); let y = top + 80 + dh; lines.forEach(([t, n, b, col]) => { font(n, b); x.fillStyle = col; x.fillText(t, M, y + n * .7); y += n * 1.4; });
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
const topPrint = r => T.topGroups(r).map(g => { const q = T.topGeo(r, g), x = q.G[0]; return `<section><h2>${esc(r.name)}${r.only ? '' : ', стільниця'} ${q.G.map(z => z.n).join('–')}</h2>${topDraw(r, g, { edit: false })}
  <p>${q.P.map(p => `Деталь ${p.n}: ${fmt(p.len)}×${fmt(p.wid)}×${fmt(p.g.r.h)}`).join('; ')}.${r.only ? '' : ` Верх від підлоги ${x.it.y === null ? '?' : fmt(x.top)}.`}${g.length > 1 ? (r.join === 'one' ? ' Суцільна.' : ' Зі стиком у куті.') : ''}</p>
  ${q.cuts.length ? `<div class="scroll"><table><tr><th>Виріз</th><th>Стіна</th><th>По довжині</th><th>По ширині</th><th>Розмір</th></tr>${q.cuts.map(u => `<tr>${cutInfo(u).map(z => `<td>${z}</td>`).join('')}</tr>`).join('')}</table></div>` : ''}${q.G.map(z => z.it.note).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}</section>`; }).join('');

// фото, прив'язане до стіни
const pw = s => { const r = P.rooms.find(x => x.id === s.rid), w = r?.walls.find(x => x.id === s.wid); return w ? { r, w, i: r.walls.indexOf(w), refs: G.photoRefs(r, w), map: G.photoMap(r, w, s.cal) } : null; };
// предмети стіни поверх фото: рахуються з їхніх чисел, тож виправлене число одразу видно на місці
function over(s, edit) {
  const c = pw(s), f = Math.max(s.w, s.h) / 40; if (!c) return '';
  const pts = a => a.map(p => p[0] * s.w + ',' + p[1] * s.h).join(' ');
  if (edit) return !s.cal ? '' : `<polygon points="${pts(s.cal.q)}" fill="#ffd40022" stroke="#ffd400" stroke-width="${f * .14}"/>` + s.cal.q.map((p, k) => `<circle cx="${p[0] * s.w}" cy="${p[1] * s.h}" r="${f * .8}" fill="#ffd40055" stroke="#15120f" stroke-width="${f * .1}"/><path d="M${p[0] * s.w - f * .5} ${p[1] * s.h}h${f}M${p[0] * s.w} ${p[1] * s.h - f * .5}v${f}" stroke="#15120f" stroke-width="${f * .08}"/>`).join('');
  if (!c.map) return '';
  return c.w.items.map(it => {
    const q = G.resolve(c.r, c.w, it), T = { c: G.color(it) };
    if (q.pts) {
      if (it.x === null || it.y === null) return '';
      const a = q.pts.map(c.map.toPhoto); if (!a.flat().every(v => v > -1 && v < 2)) return '';
      return `<polyline points="${pts(a)}" fill="none" stroke="#15120f" stroke-width="${f * .24}" stroke-linejoin="round"/><polyline points="${pts(a)}" fill="none" stroke="${T.c}" stroke-width="${f * .16}" stroke-linejoin="round"/>` + a.map((p, k) => `<circle cx="${p[0] * s.w}" cy="${p[1] * s.h}" r="${f * (k ? .15 : .24)}" fill="#fff" stroke="${T.c}" stroke-width="${f * .12}"/>`).join('');
    }
    if (q.draft.length || it.type === 'plinth' || it.type === 'beam') return '';
    const a = [[q.x, q.y], [q.x + q.w, q.y], [q.x + q.w, q.y + q.h], [q.x, q.y + q.h]].map(c.map.toPhoto);
    if (!a.flat().every(v => v > -1 && v < 2)) return '';
    const cx = (a[0][0] + a[2][0]) / 2 * s.w, cy = Math.min(...a.map(p => p[1])) * s.h - f * .5;
    return `<polygon points="${pts(a)}" fill="${T.c}44" stroke="${T.c}" stroke-width="${f * .16}"/><text x="${cx}" y="${cy}" font-size="${f * .85}" font-weight="700" text-anchor="middle" fill="#fff" stroke="#15120f" stroke-width="${f * .2}" paint-order="stroke" font-family="Arial,sans-serif">${esc(G.itemName(it))}</text>`;
  }).join('');
}
// ---------- стрілки на фото: число бере з моделі, якщо прив'язана
const DEAD = '#fff';
const alive = (s, m) => { const c = pw(s); return !!(c && K.find(c.w, m.to)); };
const mval = (s, m) => { if (!m) return null; if (alive(s, m)) { const c = pw(s); return K.val(c.r, c.w, m.to); } const v = parseFloat(String(m.v).replace(',', '.')); return Number.isNaN(v) ? null : v; };
// контрольна стрілка: те саме місце, міряне з другого боку. У БАЗИС не йде, лише звіряється
const chk = (s, m) => { const c = pw(s), q = m?.chk, it = c && q && !alive(s, m) ? K.find(c.w, q) : null; if (!it || it[q.k + 'r'] === q.side) return null; const need = K.far(c.r, c.w, it, q.k), v = mval(s, m); return { it, k: q.k, side: q.side, need, d: need === null || v === null ? null : Math.round((v - need) * 100) / 100 }; };
const chkC = q => q.d === null ? DEAD : Math.abs(q.d) > 5 ? '#ff9a8a' : '#a6e8b0';
const vm = s => { const c = pw(s); return (s.marks || []).map((m, i) => {
  const on = R.f === s.id && i === sel;
  const hold = on;
  if (m.t === 'ang') { const ok = alive(s, m), v = mval(s, m); return { ...m, on, hold, big: v > 180, c: ok ? '#ffd400' : DEAD, v: v === null ? '?' : fmt(v) + '°' }; }
  if (m.t !== 'dim') return { ...m, v: m.v || '…', on, hold };
  if (!alive(s, m)) return m.auto ? null : { ...m, v: fmt(mval(s, m)).replace('—', '?'), c: chk(s, m) ? chkC(chk(s, m)) : DEAD, on, hold };
  const v = mval(s, m), p = m.auto ? c.map && K.place(c.r, c.w, c.map, m.to) : m;
  return p && { ...m, ...p, v: v === null ? '?' : (K.est(c.w, m.to) ? '≈ ' : '') + fmt(v) + (v !== null && m.to.id === 'wall' && m.to.k[0] !== 'm' && /^h/i.test(m.to.k) && G.floorT(c.r) ? ' −' + fmt(c.r.fl) : ''), c: '#ffd400', on, hold };
}); };
const mk = (s, more, thin) => marks({ ...s, marks: [...vm(s), ...(more || [])].filter(Boolean) }, thin);
const loose = () => { const n = shots.reduce((q, s) => q + (s.marks || []).filter(m => m.t === 'dim' && !m.auto && !alive(s, m) && !chk(s, m)).length, 0); return n ? `<p class="mut">Білих стрілок без прив'язки: ${n}. Вони лишаться на фото, у БАЗИС не підуть.</p>` : ''; };
const isV = (s, m) => Math.abs((m.y2 - m.y) * s.h) > Math.abs((m.x2 - m.x) * s.w);
// прив'язати стрілку до поля; колишня стрілка цього поля стає звичайною
function tie(s, m, to, side) {
  const c = pw(s), it = K.find(c.w, to); if (!it) return;
  shots.filter(z => z.wid === s.wid).forEach(z => { const n = z.marks.length; z.marks = z.marks.filter(x => { if (x === m || x.to?.id !== to.id || x.to.k !== to.k) return true; if (x.auto) return false; x.v = mval(z, x) ?? ''; delete x.to; if (z !== s) DB.savePhoto(z); return true; }); if (z !== s && z.marks.length !== n) DB.savePhoto(z); });
  const own = mval(s, m); delete m.chk; if (side) K.flip(c.r, c.w, it, to.k, side);
  m.to = { id: to.id, k: to.k }; if (own !== null) K.set(c.r, c.w, m.to, own);
}
// стрілки з числами, намальовані раніше за предмет чи кути, знаходять свої поля самі
function relink(s) {
  const c = pw(s); if (!c?.map) return 0; let n = 0;
  for (let go = true; go;) { go = false; for (const m of s.marks.filter(m => m.t === 'dim' && !m.auto && !m.chk && !alive(s, m) && mval(s, m) !== null)) { const q = pw(s), g = K.guess(q.r, q.w, q.map, [m.x, m.y], [m.x2, m.y2], s.w / s.h); if (g && !K.measured(q.r, q.w, g)) { tie(s, m, g, g.side); n++; go = true; } } }
  return n;
}
// відв'язати: число лишається на стрілці, а поле заміру очищається, щоб у БАЗИС не пішло те, чого не видно
function drop(s, m) {
  delete m.chk; if (!alive(s, m)) return;
  const c = pw(s), to = m.to, it = K.find(c.w, to), v = mval(s, m), e = K.est(c.w, to); m.v = e ? '' : v ?? ''; delete m.to; if (e) return;
  if (K.isAng(to)) { // той самий кут може стояти й на фото сусідньої стіни
    const q = K.corner(c.r, c.w, to.k); if (!shots.some(z => z.marks?.some(x => x !== m && K.isAng(x.to) && alive(z, x) && K.corner(pw(z).r, pw(z).w, x.to.k) === q))) K.set(c.r, c.w, to, null);
  }
  else if (to.id === 'wall') { if (to.k !== 'H') c.w[to.k] = null; else if (to.rh) c.r.h = null; else c.w.hl = c.w.hr = null; }
  else { const d = G.newItem(it.type)[to.k]; it[to.k] = d; if (d !== null && 'wh'.includes(to.k)) it.ap = (it.ap || '') + to.k; }
}
let again = false; // після чисел повернутись до розставляння предметів
let armed = false, sheet = '', view = { k: 1, x: 0, y: 0 }, lift = 0, gr = {}, magnet = localStorage.magnet !== '0', col = '#ffd400';
const COL = ['#ffd400', '#ff3b30', '#34d158', '#2f9bff', '#ffffff', '#15120f'];
const lbl = (s, m) => { const c = pw(s), q = chk(s, m); return q ? 'Контроль: ' + G.itemName(q.it).toLowerCase() + (q.k === 'y' ? q.side === 'C' ? ' від стелі' : ' від підлоги' : q.side === 'R' ? ' від правого кута' : ' від лівого кута') : alive(s, m) ? K.words(c.w, m.to, c.r) : m.t === 'ang' ? 'Кут, градуси' : m.t === 'txt' ? 'Напис' : 'Розмір'; };
function pick(i) { const s = shot(), m = s.marks[i]; sel = i; sheet = m.t === 'txt' ? 'what' : ''; render(); if (m.t === 'txt') $('#mtxt')?.focus(); else openPad('m.' + i, lbl(s, m)); }

function whichWall(s) {
  return `<h2>Яка це стіна?</h2><div class="row">${P.rooms.flatMap(r => r.walls.map((w, i) => `<button class="b" data-act="phwall" data-r="${r.id}" data-w="${w.id}">${P.rooms.length > 1 ? esc(r.name) + ', ' : ''}стіна ${G.wname(i)}</button>`)).join('')}</div>
    <div class="row">${P.rooms.filter(r => !r.closed).map(r => `<button class="b" data-act="phnext" data-r="${r.id}">Нова стіна праворуч від ${G.wname(r.walls.length - 1)}${P.rooms.length > 1 ? ', ' + esc(r.name) : ''}</button>`).join('')}<button class="b" data-act="phroom">Інше приміщення</button></div>`;
}
function vAng(s, m) {
  const c = pw(s), ok = alive(s, m), v = mval(s, m), ks = c ? K.corners(c.r, c.w) : [], me = s.id + sel; if (tape.me !== me) tape = { me };
  const last = ok && m.to.k === 'aR' && !c.r.closed && c.i === c.r.walls.length - 1;
  return `${c ? `<h2>Що це за кут${v === null ? '' : ' ' + fmt(v) + '°'}?</h2><div class="chips">${ks.map(k => `<button data-act="mang" data-k="${k}" style="--c:#ffd400" aria-pressed="${ok && m.to.k === k}">${K.cornerName(c.r, c.w, k)}</button>`).join('')}${ok ? '<button data-act="mtie" data-id="" style="--c:#999">Просто підпис</button>' : ''}</div>${last ? '<p class="mut">Сусідньої стіни ще немає. Кут запам\'ятався і спрацює, коли додаси її.</p>' : ''}` : ''}
    ${ok && v !== null ? `<div class="seg"><button data-act="mbig" data-v="" aria-pressed="${v <= 180}">Внутрішній кут<br>${fmt(v > 180 ? 360 - v : v)}°</button><button data-act="mbig" data-v="1" aria-pressed="${v > 180}">Виступ у кімнату<br>${fmt(v > 180 ? v : 360 - v)}°</button></div>` : ''}
    <h2>Порахувати рулеткою</h2><p class="mut">Відклади від кута по кожній стороні й заміряй між мітками. 1414 означає рівно 90°.</p><div class="flds">${fld('k.a', 'По одній стороні', { v: tape.a ?? 1000 })}${fld('k.b', 'По другій стороні', { v: tape.b ?? 1000 })}${fld('k.c', 'Між мітками', { ph: '1414' })}</div>`;
}
// що означає вибрана стрілка
function vMark(s) {
  const m = s.marks?.[sel]; if (!m) return '';
  if (m.t === 'ang') return vAng(s, m);
  if (m.t === 'txt') return `<label class="tx">Напис<input id="mtxt" value="${esc(m.v)}" autocomplete="off" enterkeyhint="done"></label>`;
  const c = pw(s); if (!c) return whichWall(s);
  const q = chk(s, m), ok = alive(s, m) || !!q, to = q ? m.chk : m.to, it = q ? q.it : ok && to.id !== 'wall' ? K.find(c.w, to) : null, v = isV(s, vm(s)[sel] || m), rs = ok ? K.roles(c.w, to.id, v) : [], cur = q ? q.k + q.side : ok && K.role(c.w, to), num = mval(s, m);
  const LB = { x: it?.xr === 'R' ? 'Від правого кута' : 'Від лівого кута', y: it?.yr === 'C' ? 'Від стелі' : 'Від підлоги', w: 'Ширина', h: 'Висота', d: G.TYPES[it?.type]?.dn || 'Виступ зі стіни' };
  return `<h2>Що таке ${num === null ? 'цей розмір' : fmt(num)}?</h2><div class="chips"><button data-act="mtie" data-id="wall" style="--c:#ffd400" aria-pressed="${ok && !it}">${v ? 'Висота стелі' : 'Довжина стіни'}</button>${[...c.w.items].reverse().filter(x => K.roles(c.w, x.id, v).length).map(x => `<button data-act="mtie" data-id="${x.id}" style="--c:${G.color(x)}" aria-pressed="${it === x}">${esc(G.itemName(x))}</button>`).join('')}${ok ? '<button data-act="mtie" data-id="" style="--c:#999">Просто підпис</button>' : ''}</div>
    ${rs.length > 1 ? `<div class="seg wrap">${rs.map(([k, n]) => `<button data-act="mrole" data-k="${k}" aria-pressed="${k === cur}">${n}</button>`).join('')}</div>` : ''}
    ${q ? `<p class="mut">Контрольна стрілка, у БАЗИС не йде. ${q.need === null ? 'Звірити ще нема з чим.' : `За рештою чисел має бути ${fmt(q.need)}${q.d === null ? '.' : q.d ? `, тут ${fmt(num)}: різниця ${fmt(Math.abs(q.d))} мм.` : ', сходиться.'}`}</p>` : ''}
    ${ok && !it && v ? `<div class="flds">${fld('f.fl', 'Чиста підлога, товщина')}</div>` : ''}
    ${it ? `<div class="flds">${K.fields(it).filter(k => q || k !== m.to.k).map(k => fld(`o.${it.id}.${k}`, LB[k], { need: 'xy'.includes(k), est: it.ap?.includes(k), l: G.itemName(it) + ': ' + LB[k].toLowerCase() })).join('')}</div><div class="row"><button class="b" data-go="#p/${P.id}/r/${c.r.id}/w/${c.w.id}/i/${it.id}">Докладно: ${esc(G.itemName(it))}</button><button class="b red" data-act="mitem">Прибрати предмет</button></div>`
      : ok ? '' : `<p class="mut">Або новий предмет:</p><div class="chips">${G.PHOTO_TYPES.filter(k => k !== 'run').filter(k => (v ? /[yh]/ : /[xw]/).test(G.TYPES[k].f)).map(k => `<button data-act="mnew" data-k="${k}" style="--c:${G.TYPES[k].c}">+ ${G.TYPES[k].n}</button>`).join('')}</div>`}`;
}
function vBazis(s) {
  const c = pw(s), n = s.marks.filter(m => m.t === 'dim' && !m.auto && !alive(s, m) && !chk(s, m)).length, H = K.val(c.r, c.w, { id: 'wall', k: 'H' }), no = z => `<span class="q">${z}</span>`;
  const row = it => { const q = K.fields(it).filter(k => 'xy'.includes(k) && it[k] === null).map(k => k === 'x' ? 'від кута' : 'від підлоги'); return `<li>${esc(G.itemName(it))}: ${q.length ? no('бракує ' + q.join(' і ')) : G.approx(it) ? 'є приблизні числа' : 'заміряно'}</li>`; };
  return `<h2>У БАЗИС піде</h2><ul class="bl"><li>Стіна ${G.wname(c.i)}: довжина ${c.w.len === null ? no('?') : fmt(c.w.len)}, висота ${H === null ? no('?') : fmt(H - G.floorT(c.r)) + (G.floorT(c.r) ? ` від чистої підлоги (заміряно ${fmt(H)})` : '')}</li>${c.w.items.map(row).join('')}</ul>${n ? `<p class="mut">Стрілок без прив'язки: ${n} (білі числа). У БАЗИС вони не підуть. Торкнись числа й вибери, що це.</p>` : ''}
    <div class="flds">${fld('f.fl', 'Чиста підлога, товщина')}</div><button class="big" data-act="bazis">Файл для БАЗИСу</button><div class="row"><button class="b" data-go="#p/${P.id}/r/${c.r.id}/w/${c.w.id}">Розгортка стіни ${G.wname(c.i)}</button><button class="b" data-act="snap">Фото іншої стіни</button></div>`;
}
const vMenu = s => `<div class="row"><button class="b" data-act="sharephoto">Надіслати фото</button><button class="b" data-act="magnet">Прилипання точок: ${magnet ? 'увімкнено' : 'вимкнено'}</button>${pw(s)?.map ? '<button class="b" data-act="phcal">Поправити кути стіни</button>' : ''}<button class="b" data-act="snap">Фото іншої стіни</button><button class="b" data-act="shwall">Змінити стіну</button><button class="b red" data-act="delphoto">Видалити фото</button></div>`;
const T_IC = { dim: 'M4 20L20 4M4 20v-6M4 20h6M20 4v6M20 4h-6', ang: 'M4 20h16M4 20L17 6M12 20a8 8 0 00-2.6-5.8', txt: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5', item: 'M4 4h16v16H4zM12 4v16M4 12h16', baz: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5' };
const rb = (t, n, act, on, dis) => `<button class="rb" ${act} aria-pressed="${!!on}"${dis ? ' disabled' : ''}><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${T_IC[t]}"/></svg></i>${n}</button>`;
function vPhoto() {
  const s = shot(), c = pw(s), m = sel === null ? null : s.marks[sel]; if (!c && !sheet) sheet = 'wall'; s.marks ||= [];
  const cal = tool === 'item' && c && (calib || !c.map), cur = c?.refs.find(x => x.id === s.cal?.ref);
  const tip = cal ? (cur ? `Постав мітки на кути: ${esc(cur.n).toLowerCase()}` : 'Що видно з усіма чотирма кутами?') : tool === 'item' ? (ptype === 'run' ? (trace ? 'Торкнись наступного повороту або кінця труби' : 'Торкнись, де починається труба') : `${G.isTap(ptype) ? 'Торкнись місця' : 'Проведи з кута в кут'}: ${G.TYPES[ptype].n.toLowerCase()}`)
    : tool === 'ang' ? ['Торкнись однієї сторони кута', 'Тепер самого кута', 'Тепер другої сторони'][angp.length] : tool === 'txt' ? 'Проведи від місця до напису або просто торкнись' : armed ? 'Проведи від точки до точки' : !s.marks.length ? 'Проведи пальцем від точки до точки' : m && m.t !== 'txt' ? 'Кінці можна перетягнути' : '';
  const bar = cal ? `<div class="cx">${cur ? `<button class="b gold" data-act="phok">Кути на місці</button>${c.refs.length > 1 ? '<button class="b" data-act="phref" data-id="">Інша опора</button>' : ''}` : c.refs.map(x => `<button class="b" data-act="phref" data-id="${x.id}">${esc(x.n)}</button>`).join('')}<button class="b" data-act="tool" data-v="dim">Без кутів</button></div>`
    : m ? `<div class="cx">${m.t === 'txt' ? '' : `<button class="b num" data-act="num" aria-label="Змінити число">${vm(s)[sel]?.v || '?'}</button>`}<button class="b wh" data-act="sheet" data-v="what">${m.t === 'txt' ? 'Змінити напис' : alive(s, m) || chk(s, m) ? esc(lbl(s, m)) : 'Що це?'}</button><button class="ic" data-act="mcol" aria-label="Змінити колір"><span style="background:${m.col || '#ffd400'}"></span></button><button class="ic red" data-act="mdel" aria-label="Видалити">${icon('bin')}</button><button class="ic" data-act="mdone" aria-label="Готово">✓</button></div>`
    : `${tool === 'item' ? `<div class="strip">${trace ? '<button data-act="phend" style="--c:#ffd400">Труба закінчилась</button>' : ''}${G.PHOTO_TYPES.map(k => `<button data-act="phtype" data-k="${k}" aria-pressed="${k === ptype}" style="--c:${G.TYPES[k].c}">${G.TYPES[k].n}</button>`).join('')}</div>` : ''}<div class="tb">${rb('dim', 'Розмір', 'data-act="tool" data-v="dim"', tool === 'dim' && armed)}${rb('ang', 'Кут', 'data-act="tool" data-v="ang"', tool === 'ang')}${rb('txt', 'Напис', 'data-act="tool" data-v="txt"', tool === 'txt')}${rb('item', 'Предмет', 'data-act="tool" data-v="item"', tool === 'item', !c)}${rb('baz', 'БАЗИС', 'data-act="sheet" data-v="baz"', false, !c)}</div>`;
  const body = sheet === 'wall' ? whichWall(s) : sheet === 'what' ? vMark(s) : sheet === 'baz' && c ? vBazis(s) : sheet === 'menu' ? vMenu(s) : '';
  return { title: c ? `Стіна ${G.wname(c.i)}${P.rooms.length > 1 ? ', ' + c.r.name : ''}` : 'Фото', back: '#p/' + P.id, menu: 1, html: `<div id="stage"><div class="edit" id="ed"><img src="${url(s)}" alt="Фото заміру" draggable="false"><svg viewBox="0 0 ${s.w} ${s.h}">${layer(s)}</svg></div></div>
    ${tip ? `<div id="tip">${tip}</div>` : ''}<button id="z1" data-act="zoom1" hidden>Усе фото</button><div id="bar">${bar}</div>
    ${body ? `<div id="sheet"><button class="x" data-act="sheet" data-v="" aria-label="Закрити">×</button>${body}</div>` : ''}` };
}
const layer = (s, more, thin) => tool === 'item' && (calib || !pw(s)?.map) ? over(s, true) : over(s) + mk(s, tool === 'ang' && angp.length && !more ? [angM(angp)] : more, thin);
const angM = p => ({ t: 'ang', x: p[0]?.[0], y: p[0]?.[1], xv: p[1]?.[0], yv: p[1]?.[1], x2: p[2]?.[0], y2: p[2]?.[1], v: '', col });
const ends = m => m.t === 'ang' ? [['x', 'y'], ['xv', 'yv'], ['x2', 'y2']] : m.x2 !== undefined ? [['x', 'y'], ['x2', 'y2']] : [['x', 'y']];

// фото вписане в екран; view — збільшення двома пальцями, lift — щоб клавіатура не затуляла стрілку
function fit() {
  const ed = $('#ed'), s = shot(); if (!ed || !s) return;
  const W = main.clientWidth, bar = $('#bar').offsetHeight, H = main.clientHeight - (tool === 'item' ? bar : 84), q = Math.min(W / s.w, H / s.h), w = s.w * q, h = s.h * q, k = view.k;
  const lim = (v, a, A) => a <= A ? (A - a) / 2 : Math.min(0, Math.max(A - a, v)), x = lim((W - w) / 2 + view.x, w * k, W), y = lim((H - h) / 2 + view.y, h * k, H); view.x = x - (W - w) / 2; view.y = y - (H - h) / 2;
  lift = 0; const sh = sheet === 'what' && $('#sheet')?.offsetHeight || 0, m = (pad || sh) && sel !== null ? vm(s)[sel] : null;
  if (m) { const z = main.clientHeight - (pad ? padEl.offsetHeight : 0) - (sh || bar), a = ends(m).map(([, Y]) => y + m[Y] * h * k), lo = Math.min(...a), hi = Math.max(...a); if (hi > z - 24) lift = Math.max(z - 24 - hi, Math.min(0, 40 - lo)); if ((lo + hi) / 2 + lift > z - 30) lift = z / 2 - (lo + hi) / 2; }
  ed.style.width = w + 'px'; ed.style.height = h + 'px'; ed.style.transform = `translate(${x}px,${y + lift}px) scale(${k})`;
  $('#z1').hidden = k < 1.05;
}
addEventListener('resize', () => { if (R.f) fit(); });

// лупа: фото зі стрілками навколо точки; зелена — точка прилипла
function lens(p, hot) {
  let l = $('#lens'); if (!p) return l?.remove();
  const s = shot(), b = $('#ed').getBoundingClientRect(), z = 2.6, D = 132;
  if (!l) { l = document.createElement('div'); l.id = 'lens'; l.innerHTML = `<svg><rect x="-9999" y="-9999" width="29999" height="29999" fill="#15120f"/><image href="${url(s)}" width="${s.w}" height="${s.h}"/><g></g></svg><b></b>`; main.append(l); }
  const r = D / z / b.width * s.w, v = l.firstChild; v.setAttribute('viewBox', `${p[0] * s.w - r / 2} ${p[1] * s.h - r / 2} ${r} ${r}`); v.querySelector('g').innerHTML = l.src || '';
  l.classList.toggle('hot', !!hot); const m = main.getBoundingClientRect(), left = b.left + p[0] * b.width - m.left > m.width / 2; l.style.left = left ? '10px' : 'auto'; l.style.right = left ? 'auto' : '10px';
  if (hot && !l.was) navigator.vibrate?.(12); l.was = !!hot;
}
async function prep(s) {
  if (gr.id === s.id) return; gr = { id: s.id };
  try { const im = await createImageBitmap(s.blob), k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); if (gr.id === s.id) gr.g = gray(x.getImageData(0, 0, c.width, c.height)); } catch { /* без прилипання до фото */ }
}
// куди прилипнути: кінці інших стрілок → кути стіни й предметів → кути на фото → краї стіни
function snapTo(s, p, no = {}) {
  if (!magnet) return { p };
  const b = $('#ed').getBoundingClientRect(), d = q => Math.hypot((q[0] - p[0]) * b.width, (q[1] - p[1]) * b.height), far = q => !no.from || Math.hypot((q[0] - no.from[0]) * b.width, (q[1] - no.from[1]) * b.height) > 16;
  const near = (a, r) => { const q = a.filter(q => q.every(v => v >= 0 && v <= 1) && far(q) && d(q) < r).sort((x, y) => d(x) - d(y))[0]; return q && { p: [...q], hot: 1 }; };
  const E = vm(s).flatMap((m, i) => !m || m.t === 'txt' ? [] : ends(m).filter((_, k) => i !== no.i || (no.k >= 0 && k !== no.k && m.t === 'ang')).map(([X, Y]) => [m[X], m[Y]])).concat(no.pts || []);
  let r = near(E, no.cal ? 8 : 20); if (r) return r;
  const c = pw(s), Q = []; if (c?.map && !no.cal) { Q.push(G.photoRefs(c.r, c.w)[0].c.map(c.map.toPhoto)); c.w.items.forEach(it => { const q = G.resolve(c.r, c.w, it); if (!q.pts && !q.draft.length && q.kind !== 'point') Q.push([[q.x, q.y], [q.x + q.w, q.y], [q.x + q.w, q.y + q.h], [q.x, q.y + q.h]].map(c.map.toPhoto)); }); }
  r = near(Q.flat(), 16); if (r) return r;
  const g = gr.id === s.id && gr.g, f = g && snap(g, p[0] * g.w - .5, p[1] * g.h - .5, Math.max(4, Math.min(45, 11 / b.width * g.w))), F = f ? [[(f.p[0] + .5) / g.w, (f.p[1] + .5) / g.h]] : [];
  if (f?.corner) { r = near(F, 14); if (r) return r; }
  const L = Q.flatMap(q => q.map((a, i) => { const z = q[(i + 1) % 4], x = (z[0] - a[0]) * b.width, y = (z[1] - a[1]) * b.height, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * b.width * x + (p[1] - a[1]) * b.height * y) / (x * x + y * y || 1))); return [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t]; }));
  return near(L, 9) || near(F, 14) || { p };
}
const cl = v => Math.max(0, Math.min(1, v));
function bindEditor() {
  const st = $('#stage'), ed = $('#ed'), s = shot(), svg = ed.querySelector('svg'), ptr = new Map(); let op = null, pinch = null;
  fit(); prep(s);
  const box = () => ed.getBoundingClientRect(), pos = e => { const b = box(); return [cl((e.clientX - b.left) / b.width), cl((e.clientY - b.top) / b.height)]; };
  const dist = (p, q) => { const b = box(); return Math.hypot((p[0] - q[0]) * b.width, (p[1] - q[1]) * b.height); };
  const seg = (p, a, z) => { const b = box(), x = (z[0] - a[0]) * b.width, y = (z[1] - a[1]) * b.height, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * b.width * x + (p[1] - a[1]) * b.height * y) / (x * x + y * y || 1))); return dist(p, [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t]); };
  const away = (p, m) => m.t === 'txt' ? dist(p, [m.x, m.y]) - 16 : m.t === 'ang' ? Math.min(seg(p, [m.x, m.y], [m.xv, m.yv]), seg(p, [m.xv, m.yv], [m.x2, m.y2])) : Math.min(seg(p, [m.x, m.y], [m.x2, m.y2]), dist(p, [(m.x + m.x2) / 2, (m.y + m.y2) / 2]) - 14);
  const near = p => { let best = [22, -1]; vm(s).forEach((m, i) => { if (m) { const d = away(p, m); if (d < best[0]) best = [d, i]; } }); return best[1]; };
  // за що взялись: кінець вибраної, кінець будь-якої, тіло вибраної
  const hold = p => {
    const v = vm(s), E = v.flatMap((m, i) => m ? ends(m).map(([X, Y], k) => ({ i, k, d: dist(p, [m[X], m[Y]]) - (i === sel ? 8 : 0) })) : []).filter(e => e.d < 22).sort((a, b) => a.d - b.d)[0];
    if (E) return { ...E, m: { ...v[E.i] } };
    return sel !== null && v[sel] && away(p, v[sel]) < 16 ? { i: sel, k: -1, m: { ...v[sel] } } : null;
  };
  const show = (more, list) => { const f = thin => tool === 'item' ? layer(s, null, thin) + (more || '') : list ? over(s) + marks({ ...s, marks: list.filter(Boolean) }, thin) : layer(s, more, thin); svg.innerHTML = f(); const l = $('#lens'); if (l) { l.src = f(.42); l.querySelector('g').innerHTML = l.src; } };
  const quad = (a, p) => { const c = pw(s), A = c.map.toWall(a), B = c.map.toWall(p), t = [A, [B[0], A[1]], B, [A[0], B[1]]].map(c.map.toPhoto).map(z => z[0] * s.w + ',' + z[1] * s.h).join(' '); return `<polygon points="${t}" fill="#ffd40033" stroke="#ffd400" stroke-width="${s.w / 250}"/>`; };
  const fresh = p => tool === 'txt' ? { t: 'txt', x: p[0], y: p[1], x2: op.a[0], y2: op.a[1], v: '…', col } : { t: 'dim', x: op.a[0], y: op.a[1], x2: p[0], y2: p[1], v: '', col };
  const stop = () => { op = null; lens(); show(); };

  st.onpointerdown = e => {
    ptr.set(e.pointerId, [e.clientX, e.clientY]); st.setPointerCapture(e.pointerId);
    if (ptr.size === 2) { stop(); const [a, b] = [...ptr.values()], c = main.getBoundingClientRect(); pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2 - c.left, y: (a[1] + b[1]) / 2 - c.top, v: { ...view } }; return; }
    if (ptr.size > 1 || pinch) return;
    if (sheet) { op = { t: 'close' }; return; }
    const p = pos(e); op = { t: 'new', p0: p, p, e: [e.clientX, e.clientY] };
    if (tool === 'item') {
      const c = pw(s); if (!s.cal) { op = null; return; }
      if (calib || !c.map) { const d = s.cal.q.map(q => dist(q, p)), k = d.indexOf(Math.min(...d)); Object.assign(op, { t: 'cal', k, q: [...s.cal.q[k]] }); lens(op.q); show(); return; }
    } else if (tool === 'dim' && !armed) { const g = hold(p); if (g) { Object.assign(op, { t: 'grab', g }); if (g.k >= 0) { const [X, Y] = ends(g.m)[g.k]; lens([g.m[X], g.m[Y]]); show(); } return; } }
    const z = tool === 'txt' ? { p } : snapTo(s, p, { pts: angp }); op.a = z.p; lens(z.p, z.hot); show();
  };
  st.onpointermove = e => {
    if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch) { if (ptr.size < 2) return; const [a, b] = [...ptr.values()], c = main.getBoundingClientRect(), v = pinch.v, k = Math.max(1, Math.min(8, v.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d)), q = k / v.k, W = main.clientWidth, H = main.clientHeight - (tool === 'item' ? $('#bar').offsetHeight : 84), w = parseFloat(ed.style.width), h = parseFloat(ed.style.height), ox = (W - w) / 2, oy = (H - h) / 2, mx = (a[0] + b[0]) / 2 - c.left, my = (a[1] + b[1]) / 2 - c.top; view = { k, x: mx - (pinch.x - ox - v.x) * q - ox, y: my - (pinch.y - oy - v.y) * q - oy }; return fit(); }
    if (!op || op.t === 'close') return;
    const p = pos(e); if (!op.go && Math.hypot(e.clientX - op.e[0], e.clientY - op.e[1]) < 7) return; op.go = 1; op.p = p;
    const d = [p[0] - op.p0[0], p[1] - op.p0[1]];
    if (op.t === 'cal') { const z = snapTo(s, [cl(op.q[0] + d[0]), cl(op.q[1] + d[1])], { cal: 1 }); s.cal.q[op.k] = z.p; lens(z.p, z.hot); return show(); }
    if (op.t === 'grab') {
      const { g } = op, m = op.m = { ...g.m }, E = ends(m); m.on = m.hold = true;
      if (g.k < 0) { const b = E.map(([X, Y]) => [m[X], m[Y]]), D = [0, 1].map(j => Math.max(-Math.min(...b.map(q => q[j])), Math.min(1 - Math.max(...b.map(q => q[j])), d[j]))); E.forEach(([X, Y]) => { m[X] += D[0]; m[Y] += D[1]; }); }
      else { const [X, Y] = E[g.k], o = E[g.k ? 0 : 1], q = [cl(m[X] + d[0]), cl(m[Y] + d[1])], z = m.t === 'txt' ? { p: q } : snapTo(s, q, { i: g.i, k: g.k, from: o && [m[o[0]], m[o[1]]] }); [m[X], m[Y]] = z.p; lens(z.p, z.hot); }
      const v = vm(s); v[g.i] = m; return show(null, v);
    }
    const z = tool === 'txt' ? { p } : snapTo(s, p, { from: tool === 'dim' || tool === 'item' ? op.a : null, pts: angp }); op.z = z.p; lens(z.p, z.hot);
    if (tool === 'ang') return show([angM([...angp, z.p])]);
    if (tool === 'item') return show(G.isTap(ptype) ? '' : quad(op.a, z.p));
    show([fresh(z.p)]);
  };
  st.onpointercancel = e => { ptr.delete(e.pointerId); if (!ptr.size) pinch = null; stop(); };
  st.onpointerup = e => {
    ptr.delete(e.pointerId); if (pinch) { if (!ptr.size) pinch = null; return; } const o = op; op = null; if (!o) return; const L = o.go; lens();
    if (o.t === 'close') { if (pad && !commit()) return; closePad(); sheet = ''; return render(); }
    if (o.t === 'cal') { DB.savePhoto(s); return show(); }
    if (o.t === 'grab' && L) { // клавіатура лишається, недописане число теж
      mutate(() => { const m = s.marks[o.g.i]; ends(o.m).flat().forEach(k => { m[k] = o.m[k]; }); delete m.auto; }); DB.savePhoto(s);
      if (pad && sel !== o.g.i) { if (!commit()) return render(); closePad(); } sel = o.g.i; return render();
    }
    if (pad) { if (!commit()) return; closePad(); }
    if (tool === 'dim' && !L) { const i = o.g && o.g.i !== sel && near(o.p) < 0 ? o.g.i : near(o.p); if (i >= 0) { armed = false; return pick(i); } sel = null; return render(); }
    const p = L ? o.z || o.p : o.a;
    if (tool === 'item') return putItem(s, o.a, p, dist(o.a, p));
    if (tool === 'ang') {
      if (angp.some(q => dist(q, p) < 14)) { toast('Занадто близько до попередньої точки'); return render(); }
      angp.push(p); if (angp.length < 3) return render();
      const m = angM(angp), c = pw(s), g = c?.map && K.guessCorner(c.r, c.w, c.map, angp[1], s.w / s.h); angp = []; tool = 'dim'; armed = again = false;
      mutate(() => { s.marks.push(m); if (g && !K.measured(c.r, c.w, g)) tie(s, m, g); }); DB.savePhoto(s); return pick(s.marks.indexOf(m));
    }
    op = o; const m = fresh(p); op = null;
    if (tool === 'txt') { if (!L || dist(o.a, p) < 24) { delete m.x2; delete m.y2; } m.v = ''; tool = 'dim'; armed = false; mutate(() => s.marks.push(m)); DB.savePhoto(s); return pick(s.marks.length - 1); }
    if (dist(o.a, p) < 14) return render();
    const c = pw(s), g = c?.map && K.guess(c.r, c.w, c.map, o.a, p, s.w / s.h);
    mutate(() => { s.marks.push(m); if (g && !K.measured(c.r, c.w, g)) tie(s, m, g, g.side); });
    DB.savePhoto(s); armed = again = false; pick(s.marks.indexOf(m));
  };
}
function putItem(s, p0, p, far) {
  const c = pw(s), A = c.map.toWall(p0), B = c.map.toWall(p), tap = G.isTap(ptype), L = G.wlen(c.w), ok = z => z[0] > -20 && z[0] < L + 20 && z[1] > -20 && z[1] < G.hAt(c.r, c.w, z[0]) + 20;
  if (!tap && (far < 14 || Math.abs(A[0] - B[0]) < 30 || Math.abs(A[1] - B[1]) < 30)) { toast('Проведи пальцем з одного кута предмета в протилежний'); return render(); }
  if (!ok(B) || (!tap && !ok(A))) { toast('Це місце поза стіною'); return render(); }
  if (ptype === 'run') {
    let t = c.w.items.find(x => x.id === trace), done;
    mutate(() => { if (!t) { t = G.newItem('run'); if (s.cal.ref === 'wall') t.aw = 1; c.w.items.push(t); trace = t.id; } done = G.traceTo(c.r, c.w, t, B[0], B[1]); }); render();
    const z = t.segs[t.segs.length - 1]; return toast(!done ? 'Занадто близько або назад по тій самій трубі' : z ? G.DIRS[z.d][1] + ' ≈ ' + fmt(z.l) : `Початок: зліва ≈ ${fmt(t.x)}, від підлоги ≈ ${fmt(t.y)}`);
  }
  const it = G.itemFromPhoto(c.r, c.w, ptype, tap ? B : A, B); if (s.cal.ref === 'wall') it.aw = 1;
  mutate(() => {
    c.w.items.push(it); const r = G.resolve(c.r, c.w, it);
    if (r.x + r.w / 2 > L / 2) K.flip(c.r, c.w, it, 'x', 'R'); if (G.TYPES[ptype].yr === 'C') K.flip(c.r, c.w, it, 'y', 'C');
    relink(s);
    K.fields(it).filter(k => it.ap?.includes(k)).forEach(k => s.marks.push({ t: 'dim', auto: 1, x: 0, y: 0, x2: 0, y2: 0, v: '', to: { id: it.id, k } }));
  }); DB.savePhoto(s);
  const n = s.marks.findIndex((m, j) => m.auto && m.to.id === it.id && vm(s)[j]);
  if (n >= 0) { tool = 'dim'; armed = false; again = true; return pick(n); }
  render();
}

function vPrint() {
  const cell = v => `<td class="n">${fmt(v)}</td>`;
  return { title: 'Аркуш заміру', back: path('p'), html: `<div class="row np"><button class="b" data-act="print">Друк або PDF</button></div><div class="sheet">
    <header><img src="icons/icon-192.png" alt="М3"><div><h1>${esc(G.label(P))}</h1>${[[P.client, P.phone].filter(Boolean).join(', '), G.address(P)].filter(Boolean).map(x => esc(x) + '<br>').join('')}${today(P.changed)}</div></header>
    ${P.note ? `<p>${esc(P.note)}</p>` : ''}
    ${P.rooms.map(r => `<section>${r.only ? '' : `<h2>${esc(r.name)}</h2>`}${r.only ? '' : plan(r, { link: false })}${r.note ? `<p>${esc(r.note)}</p>` : ''}${Object.keys(r.diag || {}).some(k => r.diag[k]) ? `<p>Діагоналі: ${Object.entries(r.diag).filter(([, v]) => v).map(([k, v]) => k.split('-').map(x => +x + 1).join('–') + ' = ' + fmt(v)).join(', ')}</p>` : ''}${G.check(r).length ? `<p><b>Увага:</b> ${G.check(r).map(c => esc(c.t)).join('; ')}</p>` : ''}</section>
      ${topPrint(r)}${r.walls.map((w, i) => r.only && w.items.every(t => t.type === 'top') ? '' : `<section><h2>${esc(r.name)}, стіна ${G.wname(i)}</h2>${elev(r, i, { link: false })}${G.floorNote(r) ? `<p><b>${G.floorNote(r)}</b></p>` : ''}
        ${w.mid || w.top ? `<p>Довжина внизу ${fmt(w.len)}, посередині ${fmt(w.mid)}, вгорі ${fmt(w.top)}</p>` : ''}
        ${w.items.length ? `<div class="scroll"><table><tr><th>Що</th><th>Від кута</th><th>Від підлоги</th><th>Ш</th><th>В</th><th>Виступ</th><th>Нотатка</th></tr>${w.items.filter(t => t.type !== 'top').map(it => { const q = G.resolve(r, w, it), pt = q.kind === 'point', T = G.TYPES[it.type] || G.TYPES.other, no = q.draft; return `<tr><td>${esc(G.itemName(it))}</td><td>${no.includes('x') ? '?' : (it.xr === 'R' ? 'справа ' : 'зліва ') + fmt(it.x)}</td><td>${no.includes('y') ? '?' : fmt(q.pts ? q.pts[0][1] : pt ? q.y + q.h / 2 : q.y) + (T.f.includes('y') && it.yr === 'C' ? ` (від стелі ${fmt(it.y)})` : '')}</td>${q.pts ? `<td colspan="3">⌀${fmt(q.d)}: ${G.runText(it)}</td>` : pt && it.gang ? '<td></td><td></td><td></td>' : cell(q.w) + cell(q.h) + cell(pt ? null : q.d)}<td>${esc(it.note)}</td></tr>`; }).join('')}</table></div>` : ''}
        ${w.note ? `<p>${esc(w.note)}</p>` : ''}</section>`).join('')}`).join('')}
    ${Object.values(P.check || {}).some(c => c.ok || c.note) ? `<section><h2>Відповіді</h2><table>${Object.entries(CHECK).flatMap(([g, q]) => q.map((t, i) => [t, P.check[g + i]])).filter(([, c]) => c?.ok || c?.note).map(([t, c]) => `<tr><td>${t}</td><td>${esc(c.note || 'так, перевірено')}</td></tr>`).join('')}</table></section>` : ''}
    ${shots.length ? `<h2>Фото</h2><div class="shots">${shots.map(s => `<div class="shot"><img src="${url(s)}" alt=""><svg viewBox="0 0 ${s.w} ${s.h}">${over(s) + mk(s)}</svg></div>`).join('')}</div>` : ''}</div>` };
}

// ---------- файли
const TR = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia' };
const slug = s => [...String(s).toLowerCase()].map(c => TR[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'zamir';
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
// кілька картинок одним «Поділитися»; false — телефон просить торкнутись ще раз
async function giveAll(l) {
  const fs = l.map(([b, n]) => new File([b], n, { type: b.type }));
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: fs })) {
    try { await navigator.share({ files: fs }); return true; } catch (e) { if (e.name === 'AbortError') return true; if (e.name === 'NotAllowedError') return false; }
  }
  for (const [b, n] of l) await give(b, n, 1);
  return true;
}
async function give(blob, name, save) {
  // .json частина телефонів ділитися не дає, тому через «Поділитися» йде .txt; скрипт БАЗИСу читає обидва
  const touch = matchMedia('(pointer:coarse)').matches;
  if (!save && touch && navigator.canShare) {
    const f = blob.type.startsWith('image') ? new File([blob], name, { type: blob.type }) : new File([blob], name.replace(/\.json$/, '.txt'), { type: 'text/plain' });
    if (navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Збережено: ' + name);
}
const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(f.error); f.readAsDataURL(b); });
async function addPhotos(files, to) {
  let bad = 0; const got = [];
  for (const f of files) {
    try {
      const im = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .84));
      const s = { id: G.uid(), pid: P.id, ...(to || { rid: R.r || null, wid: R.w || null }), w: c.width, h: c.height, marks: [], blob, at: Date.now() };
      await DB.savePhoto(s); shots.push(s); got.push(s); if (to) to = { rid: null, wid: null };
    } catch { bad++; }
  }
  if (!to) render(); if (bad) toast('Не відкрилося фото: ' + bad);
  return got;
}
async function flat(s) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = s.w; c.height = s.h;
  x.drawImage(await createImageBitmap(s.blob), 0, 0);
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${s.w}" height="${s.h}" viewBox="0 0 ${s.w} ${s.h}">${over(s) + mk(s)}</svg>`);
  await im.decode(); x.drawImage(im, 0, 0);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .9));
}
const okId = o => !o || typeof o !== 'object' || ((o.id === undefined || /^[\w-]+$/.test(o.id)) && Object.values(o).every(okId));
async function restore(file) {
  try {
    const d = JSON.parse(await file.text());
    if (d.fmt === 'm3-zamir') return toast('Це файл для БАЗИСу. Потрібна резервна копія');
    if (d.fmt !== 'm3-zamir-backup' || !Array.isArray(d.project?.rooms) || !d.project.id || !okId(d)) throw 0;
    if (await DB.project(d.project.id) && !confirm('Такий замір уже є в телефоні. Замінити його копією?')) return;
    await DB.delProject(d.project.id); await DB.saveProject(d.project);
    for (const s of d.photos || []) { const [h, b] = s.data.split(','); const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); delete s.data; await DB.savePhoto({ ...s, w: +s.w, h: +s.h, pid: d.project.id, blob: new Blob([u], { type: 'image/jpeg' }) }); }
    P = null; location.hash = '#p/' + d.project.id; toast('Відновлено');
  } catch { toast('Це не резервна копія заміру'); }
}
function newProject(name) { return { id: G.uid(), num: '', name, client: '', phone: '', city: '', street: '', house: '', entrance: '', floor: '', flat: '', code: '', note: '', check: {}, rooms: [], changed: Date.now() }; }
function demo() {
  const p = newProject('Приклад: кухня'), r = G.newRoom('rect', 'Кухня'); r.h = 2705;
  [[3620, 90], [2840, 90], [3632, 90], [2835, 90]].forEach(([l], i) => { r.walls[i].len = r.walls[i].dl = l; }); r.diag['0-2'] = 4618;
  const add = (w, t, o) => r.walls[w].items.push({ ...G.newItem(t), ...o });
  add(0, 'cold', { x: 640, y: 480 }); add(0, 'hot', { x: 720, y: 480 }); add(0, 'sewer', { x: 560, y: 260 }); add(0, 'socket', { x: 1500, y: 1100, gang: 3 }); add(0, 'socket', { x: 420, xr: 'R', y: 300 }); add(0, 'vent', { x: 700, xr: 'R', y: 160 }); add(0, 'gas', { x: 2300, y: 700 });
  add(1, 'window', { x: 720, y: 870, w: 1410, h: 1430, d: 180 }); add(1, 'radiator', { x: 1000, y: 140 });
  add(2, 'door', { x: 310, w: 880 }); add(3, 'column', { x: 0, xr: 'R', w: 350, d: 240 }); add(3, 'switch', { x: 300, y: 950 });
  const s = G.solveAngles(r); if (s.ok) s.angles.forEach((a, i) => { r.walls[i].a = a; });
  p.rooms.push(r); return p;
}

// ---------- дії
const firstPad = () => { const e = main.querySelector('[data-f]'); if (e) openPad(e.dataset.f, e.dataset.l); };
const del = (a, o) => a.splice(a.indexOf(o), 1);
const A = {
  async new() { const p = newProject('Замір ' + today(Date.now())); await DB.saveProject(p); DB.persist(); go('#p/' + p.id); },
  async demo() { const p = demo(); await DB.saveProject(p); go('#p/' + p.id); },
  room({ k }) { const nm = { one: 'Стіна', gg: 'Кут', pp: 'Ніша', rect: P.rooms.length ? 'Кімната' : 'Кухня', ell: 'Кімната' }[k], c = P.rooms.filter(r => r.name.startsWith(nm)).length, r = G.newRoom(k, nm + (c ? ' ' + (c + 1) : '')); mutate(() => P.rooms.push(r)); go(`#p/${P.id}/r/${r.id}`); },
  async topnew({ k }) {
    const fresh = !P; if (fresh) { P = newProject('Стільниця ' + today(Date.now())); shots = []; undo = []; DB.persist(); }
    const c = P.rooms.filter(r => r.name.startsWith('Стільниця')).length, r = T.topRoom(k, 'Стільниця' + (c ? ' ' + (c + 1) : '')), w = r.walls.find(z => z.items.length);
    mutate(() => P.rooms.push(r)); await saving; A.after = firstPad; go(`#p/${P.id}/r/${r.id}/w/${w.id}/i/${w.items[0].id}`);
  },
  look({ v }) { scene?.look(v, d3.wall); }, fronts() { d3.fronts = !d3.fronts; render(); }, tab3({ v }) { d3.tab = v; render(); }, wall3({ v }) { d3.wall = +v; render(); scene?.look('corner', d3.wall); },
  autow({ v }) { v = +v; const on = d3.auto.includes(v); d3.auto = on && d3.auto.length > 1 ? d3.auto.filter(i => i !== v) : on ? d3.auto : [...d3.auto, v]; render(); },
  auto({ k }) { const r = room(); mutate(() => M.autofill(r, d3.auto, k)); const n = d3.auto.reduce((s, i) => s + r.walls[i].mods.length, 0); d3.wall = d3.auto[0]; d3.tab = { kitchen: 'low', ward: 'ward', bath: 'bath' }[k]; render(); scene?.look('corner', d3.wall); scrollTo(0, 0); toast(n ? 'Розставлено модулів: ' + n : 'На цих стінах немає вільного місця'); },
  modadd({ k }) { let m; mutate(() => { m = M.addMod(room(), d3.wall, k); }); if (m) d3.sel = m.id; else { undo.pop(); d3.put = k; } render(); scrollTo(0, 0); },
  putwall({ v }) { d3.wall = +v; const k = d3.put; d3.put = ''; A.modadd({ k }); },
  hnd({ v }) { mutate(() => M.setHandles(room(), v)); render(); },
  putno() { d3.put = ''; render(); },
  modput({ id }) { putOn(M.mods(room()).find(z => z.m.id === id).m); },
  modswap({ k }) { putOn(mod3(), k); },
  modrm({ id }) { const w = room().walls.find(z => z.mods?.some(m => m.id === id)); mutate(() => { w.mods = w.mods.filter(m => m.id !== id); }); render(); toast('Прибрано. Стрілка вгорі поверне'); },
  modfree() { const r = room(), m = mod3(); let ok; mutate(() => { ok = M.toFree(r, m); }); if (!ok) undo.pop(); render(); toast(ok ? 'Переставлено' : 'На стіні немає вільного місця такої ширини'); },
  modsel({ id }) { d3.sel = id; d3.put = ''; if (id) { const q = M.mods(room()).find(z => z.m.id === id); if (q) { d3.wall = q.i; d3.tab = q.K.g; } } render(); scrollTo(0, 0); },
  moddel() { const m = mod3(), w = room().walls.find(z => z.mods?.includes(m)); mutate(() => del(w.mods, m)); d3.sel = ''; render(); toast('Видалено. Стрілка вгорі поверне'); },
  modcopy() { const r = room(), q = M.mods(r).find(z => z.m.id === d3.sel), { w, h, d, y, k } = q.m; let m; mutate(() => { m = M.addMod(r, q.i, k); if (m) { Object.assign(m, { h, d, y }); if (m.w >= w) m.w = w; } }); if (m) d3.sel = m.id; else undo.pop(); render(); toast(m ? 'Додано поруч' : 'На цій стіні більше немає вільного місця'); },
  modfit() { const r = room(), q = M.mods(r).find(z => z.m.id === d3.sel), l = r.walls[q.i].mods, c = q.x + q.w / 2; mutate(() => { l.splice(l.indexOf(q.m), 1); const f = M.spans(r, q.i, q.y, q.y + q.h, q.d, { self: true }).find(z => z[0] <= c && z[1] >= c); l.push(q.m); if (f && !q.K.cor) { q.m.x = f[0]; q.m.w = f[1] - f[0]; } }); render(); },
  modclear() { if (!confirm('Прибрати всі модулі в цьому приміщенні?')) return; mutate(() => room().walls.forEach(w => { delete w.mods; })); d3.sel = ''; render(); },
  async copyline({ v }) { try { await navigator.clipboard.writeText(v); toast('Скопійовано. Встав у скрипт у БАЗИСі'); } catch { toast('Не скопіювалось: виділи рядок і скопіюй сам'); } },
  async share3() { const r = room(); await give(await scene.shot([P.num && '№' + String(P.num).replace(/^№\s*/, ''), r.name].filter(Boolean).join('  ')), slug(P.num ? P.num + ' ' + r.name : r.name) + '-3d.png'); },
  topwall({ w }) { const q = room().walls.find(z => z.id === w), it = G.newItem('top'); mutate(() => q.items.push(it)); go(`${path('p', 'r')}/w/${w}/i/${it.id}`); },
  topdel() { const g = grp(), r = room(); mutate(() => g.forEach(q => del(q.w.items, q.it))); go(path('p', 'r')); toast('Видалено. Стрілка вгорі поверне'); },
  legdel({ id }) { const g = grp(), q = g.find(z => z.it.id === id), o = g.find(z => z !== q); mutate(() => del(q.w.items, q.it)); if (id === R.i) go(`${path('p', 'r')}/w/${o.w.id}/i/${o.it.id}`); else render(); },
  legadd({ d }) { const r = room(), g = grp(), q = +d > 0 ? g[g.length - 1] : g[0], n = r.walls.length, { y, yr, h } = q.it; mutate(() => r.walls[(q.i + +d + n) % n].items.push({ ...G.newItem('top'), y, yr, h, d: +d > 0 ? q.it.dr ?? q.it.d : q.it.d, xr: +d > 0 ? 'L' : 'R' })); render(); },
  cutadd({ k }) { const g = grp(), m = g.reduce((a, q, i) => q.r.w > g[a].r.w ? i : a, 0), l = g[m].it.cuts ||= []; mutate(() => l.push(T.newCut(k))); render(); const e = main.querySelector(`[data-f^="q.${m}.${l.length - 1}."]`); openPad(e.dataset.f, e.dataset.l); },
  cutdel({ k, n }) { mutate(() => grp()[k].it.cuts.splice(+n, 1)); render(); toast('Прибрано. Стрілка вгорі поверне'); },
  cutleg({ k, n, v }) { if (k === v) return; mutate(() => { const g = grp(), [c] = g[k].it.cuts.splice(+n, 1); (g[v].it.cuts ||= []).push(c); }); render(); },
  tapeon({ n }) { tape = tape.n === +n ? {} : { n: +n }; render(); if (tape.n !== undefined) openPad('k.c', 'Між мітками'); },
  copyroom() { const c = structuredClone(room()); c.id = G.uid(); c.name += ' (копія)'; c.walls.forEach(w => { w.id = G.uid(); [...w.items, ...(w.mods || [])].forEach(i => { i.id = G.uid(); }); }); mutate(() => P.rooms.push(c)); go(`#p/${P.id}/r/${c.id}`); },
  delroom() { if (confirm('Видалити «' + room().name + '»?')) { const r = room(); mutate(() => del(P.rooms, r)); go('#p/' + P.id); } },
  addwall() { mutate(() => { const r = room(); r.walls.push(G.newWall(2000)); r.preset = 'own'; r.diag = {}; }); render(); },
  delwall() { if (confirm('Видалити стіну з усім, що на ній?')) { const r = room(), w = wall(); mutate(() => { del(r.walls, w); r.preset = 'own'; r.diag = {}; }); go(path('p', 'r')); } },
  closed() { const r = room(); if (!r.closed && r.walls.length < 3) return toast('Для замкненого контуру треба щонайменше 3 стіни'); mutate(() => { r.closed = !r.closed; r.diag = {}; }); render(); },
  solve() { const r = room(), s = G.solveAngles(r); if (!s.ok) return toast(s.why); mutate(() => s.angles.forEach((a, i) => { r.walls[i].a = a; })); render(); toast('Кути пораховано'); },
  add({ k }) { const it = G.newItem(k); mutate(() => wall().items.push(it)); go(path('p', 'r', 'w') + '/i/' + it.id); A.after = () => { const e = main.querySelector(k === 'run' ? '[data-f="i.x"]' : '[data-f]'); if (e) openPad(e.dataset.f, e.dataset.l); }; },
  copyitem() { const c = { ...structuredClone(item()), id: G.uid(), x: null }; mutate(() => wall().items.push(c)); go(path('p', 'r', 'w') + '/i/' + c.id); A.after = () => openPad('i.x', 'Від кута'); },
  delitem() { const w = wall(), it = item(); mutate(() => del(w.items, it)); go(path('p', 'r', 'w')); toast('Видалено. Стрілка вгорі поверне'); },
  drawrun() { drawing = !drawing; render(); },
  med({ k }) { mutate(() => { item().med = k; }); render(); },
  segadd({ d }) { mutate(() => item().segs.push({ d, l: null })); render(); const n = item().segs.length - 1; openPad('s.' + n, 'Відрізок ' + (n + 1) + ', ' + G.DIRS[d][1]); },
  segdel({ n }) { mutate(() => item().segs.splice(+n, 1)); render(); },
  segdir({ n }) { mutate(() => { const s = item().segs[+n], k = 'URDL'; s.d = k[(k.indexOf(s.d) + 1) % 4]; }); render(); },
  apok() { mutate(() => { const it = item(); delete it.ap; it.segs?.forEach(s => { delete s.a; }); }); render(); },
  set({ p, v }) { const [o, k] = ref(p); mutate(() => { if (k === 'gang') o.m = ''; o[k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v; }); render(); },
  undo() {
    if (!undo.length) return; const z = JSON.parse(undo.pop()); P = z.P; sel = null; sheet = ''; angp = []; calib = false;
    z.S.forEach(q => { const s = shots.find(x => x.id === q.id); if (!s || JSON.stringify(bare(s)) === JSON.stringify(q)) return; for (const k in s) if (k !== 'blob') delete s[k]; DB.savePhoto(Object.assign(s, q)); });
    save(); route();
  },
  photo() { quick = null; $('#fphoto').click(); }, snap() { quick = P ? 'add' : 'new'; $('#fphoto').click(); }, restore() { $('#fback').click(); },
  tool({ v }) { armed = v === 'dim' && !(tool === 'dim' && armed); if (tool === v && v !== 'dim') v = 'dim'; tool = v; calib = false; sel = null; sheet = ''; angp = []; const s = shot(), c = pw(s); if (v === 'item' && c && !s.cal && c.refs.length === 1) return A.phref({ id: 'wall' }); render(); },
  phwall({ r, w }) { const s = shot(); sheet = ''; mutate(() => { s.rid = r; s.wid = w; delete s.cal; }); DB.savePhoto(s); render(); },
  phnext({ r }) { const s = shot(); sheet = ''; mutate(() => { const q = P.rooms.find(x => x.id === r), w = G.newWall(2000); q.walls.push(w); q.preset = 'own'; q.diag = {}; s.rid = q.id; s.wid = w.id; delete s.cal; }); DB.savePhoto(s); render(); },
  phroom() { const s = shot(); sheet = ''; mutate(() => { const q = G.newRoom('one', 'Кімната ' + (P.rooms.length + 1)); P.rooms.push(q); s.rid = q.id; s.wid = q.walls[0].id; delete s.cal; }); DB.savePhoto(s); render(); },
  mtie({ id }) {
    const s = shot(), m = s.marks[sel], c = pw(s), v = isV(s, vm(s)[sel] || m);
    mutate(() => {
      if (!id) { drop(s, m); return; }
      if (alive(s, m) ? m.to.id !== id : m.chk) drop(s, m);
      // перша роль, яку ще не заміряно; бік — той, до якого стрілка ближче
      const rs = K.roles(c.w, id, v).map(x => x[0]), my0 = alive(s, m) && m.to.id === id, mx = (m.x + m.x2) / 2, my = (m.y + m.y2) / 2; let k = rs.find(k => !K.measured(c.r, c.w, { id, k: id === 'wall' ? k : k[0] })); const it = c.w.items.find(x => x.id === id);
      if (my0) return;
      // усе вже заміряно: ця стрілка звіряє відстань з другого боку
      const z = !k && id !== 'wall' && rs.find(q => 'xy'.includes(q[0]) && q[1] !== it[q[0] + 'r']); if (z) { m.chk = { id, k: z[0], side: z[1] }; return; }
      k ||= rs[0];
      const side = id === 'wall' || !'xy'.includes(k[0]) ? '' : k[0] === 'x' ? (it.x === null || it.ap?.includes('x') ? (mx > .5 ? 'R' : 'L') : it.xr) : it.y === null || it.ap?.includes('y') ? (my < .35 ? 'C' : 'F') : it.yr;
      tie(s, m, { id, k: side ? k[0] : k }, side);
    }); DB.savePhoto(s); sel = s.marks.indexOf(m); render();
  },
  mrole({ k }) {
    const s = shot(), m = s.marks[sel], c = pw(s), it = K.find(c.w, m.to || m.chk), id = (m.to || m.chk).id, side = id !== 'wall' && 'xy'.includes(k[0]) ? k[1] : '', to = { id, k: side ? k[0] : k };
    mutate(() => {
      // з другого боку вже міряно іншою стрілкою: не затираємо, звіряємо
      if (side && m.to?.k !== k[0] && it[k[0] + 'r'] !== side && K.measured(c.r, c.w, { id, k: k[0] })) { drop(s, m); m.chk = { id, k: k[0], side }; return; }
      if (side && m.to?.k === k[0]) { if (it.ap?.includes(k[0])) K.flip(c.r, c.w, it, k[0], side); else it[k[0] === 'x' ? 'xr' : 'yr'] = side; return; }
      // число належить стрілці: зі старого поля забираємо, у нове кладемо
      drop(s, m);
      if (side) it[k[0] === 'x' ? 'xr' : 'yr'] = side;
      tie(s, m, to);
    }); DB.savePhoto(s); sel = s.marks.indexOf(m); render();
  },
  mnew({ k }) {
    const s = shot(), c = pw(s), it = G.newItem(k), ap = ['w', 'h'].filter(z => K.fields(it).includes(z) && it[z] !== null).join('');
    mutate(() => { if (ap) it.ap = ap; c.w.items.push(it); }); const n = undo.length; A.mtie({ id: it.id }); undo.length = n;
  },
  mang({ k }) { const s = shot(), m = s.marks[sel]; mutate(() => { if (alive(s, m) && m.to.k !== k) drop(s, m); tie(s, m, { id: 'wall', k }); }); DB.savePhoto(s); sel = s.marks.indexOf(m); render(); },
  mbig({ v }) { const x = mval(shot(), shot().marks[sel]); if ((x > 180) !== !!v) setv('m.' + sel, Math.round((360 - x) * 100) / 100); render(); },
  sheet({ v }) { sheet = sheet === v ? '' : v; render(); }, shwall() { sheet = 'wall'; render(); }, num() { pick(sel); }, mdone() { sel = null; sheet = ''; render(); },
  zoom1() { view = { k: 1, x: 0, y: 0 }; fit(); }, magnet() { magnet = !magnet; localStorage.magnet = magnet ? '1' : '0'; render(); },
  mcol() { const s = shot(), m = s.marks[sel]; mutate(() => { m.col = col = COL[(COL.indexOf(m.col || COL[0]) + 1) % COL.length]; }); DB.savePhoto(s); render(); },
  mdel() { const s = shot(); mutate(() => { const m = s.marks[sel]; if (!m.auto && alive(s, m)) drop(s, m); s.marks.splice(sel, 1); }); DB.savePhoto(s); sel = null; sheet = ''; render(); },
  mitem() { const s = shot(), c = pw(s), id = (s.marks[sel].to || s.marks[sel].chk).id; mutate(() => { del(c.w.items, K.find(c.w, { id })); shots.forEach(z => { const n = z.marks?.length; z.marks = (z.marks || []).filter(m => m.to?.id !== id && m.chk?.id !== id); if (n !== z.marks.length) DB.savePhoto(z); }); }); sel = null; sheet = ''; render(); toast('Прибрано. Стрілка вгорі поверне'); },

  phref({ id }) { const s = shot(); if (id) { s.cal = { ref: id, q: [[.2, .8], [.8, .8], [.8, .2], [.2, .2]] }; calib = true; } else { delete s.cal; calib = false; } DB.savePhoto(s); render(); },
  phok() { const s = shot(); if (!pw(s)?.map) return toast('Кути перекручені: перевір, щоб мітки не помінялись місцями'); calib = false; const s1 = shot(); let n = 0; mutate(() => { n = relink(s1); }); if (n) toast('Прив\'язано стрілок: ' + n); else undo.pop(); DB.savePhoto(s1); render(); },
  phcal() { tool = 'item'; sel = null; sheet = ''; calib = true; render(); },
  phend() { trace = null; render(); toast('Трубу закінчено. Наступний дотик почне нову'); },
  phtype({ k }) { ptype = k; trace = null; render(); },
  async delphoto() { if (!confirm('Видалити фото?')) return; const s = shot(), b = vPhoto().back; await DB.delPhoto(s.id); del(shots, s); go(b); },
  async sendtop() {
    const r = room(), g = grp(), ph = shots.filter(s => s.rid === r.id), sig = JSON.stringify([r, P.num, ph.map(s => [s.id, s.marks])]);
    if (A.busy) return; A.busy = 1;
    try {
      if (A.ready?.sig !== sig) {
        toast('Готую картинку…'); const nm = `${r.goal === 'claim' ? 'reklamatsiia' : 'v-robotu'}-${slug(P.num ? P.num + ' ' + r.name : r.name)}`, l = [[await topSheet(r, g), nm + '.png']];
        for (const [i, s] of ph.entries()) l.push([await flat(s), `${nm}-foto-${i + 1}.jpg`]);
        A.ready = { sig, l };
      }
      if (await giveAll(A.ready.l)) A.ready = null; else toast('Готово. Торкнись «Надіслати» ще раз');
    } catch (e) { console.error(e); toast('Картинка не вийшла: ' + e.message); } finally { A.busy = 0; }
  },
  async sharephoto() { await give(await flat(shot()), slug(G.label(P)) + '-foto.jpg'); },
  async delproject({ id = P?.id }) { const p = P || list.find(x => x.id === id); if (!p || !confirm(`Видалити «${G.label(p)}» разом з фото? Повернути можна буде лише з резервної копії.`)) return; await saving; await DB.delProject(id); toast('Видалено: ' + G.label(p)); if (P) { P = null; go('#'); } else route(); },
  async backup() { const ph = []; for (const { blob, ...s } of shots) ph.push({ ...s, data: await b64(blob) }); await give(new Blob([JSON.stringify({ fmt: 'm3-zamir-backup', v: 1, project: P, photos: ph })], { type: 'application/json' }), `kopiia-${slug(G.label(P))}-${stamp()}.json`); },
  async bazis() {
    if (!P.rooms.length) return toast('Додай хоч одне приміщення');
    const n = P.rooms.reduce((s, r) => s + G.check(r).filter(c => c.k === 'e').length, 0);
    if (n && !confirm(`Не заміряно або не сходиться: ${n}. У БАЗИСі там будуть приблизні розміри. Все одно зробити файл?`)) return;
    await give(new Blob([G.asciiJson(G.exportBazis(P))], { type: 'application/json' }), `zamir-${slug(G.label(P))}-${stamp()}.json`);
  },
  print() { window.print(); },
  async update() {
    if (fresh) { await saving; return location.reload(); }
    toast('Шукаю нову версію…');
    try { const t = await fetch('sw.js?t=' + Date.now(), { cache: 'no-store' }).then(r => r.text()), v = t.match(/zamir-([\d.]+)/)?.[1]; if (v === VER) return toast('У тебе найновіша версія, ' + VER); await swr?.update(); if (!swr?.installing && !swr?.waiting) news(); } catch { toast('Немає інтернету, оновлю пізніше'); }
  },
  async install() { inst.prompt(); await inst.userChoice; inst = null; render(); },
  async laser() {
    if (dev) { dev.gatt.disconnect(); return; }
    try { dev = await Laser.connect(onLaser, () => { dev = null; render(); toast('Лазер відключився'); }); toast('Лазер підключено: ' + (dev.name || '')); }
    catch (e) { dev = null; if (e.name !== 'NotFoundError') toast('Лазер не підключився: ' + (e.message || e)); }
    render();
  },
};
function onLaser(mm) {
  if (!pad) return toast(fmt(mm) + ' мм. Відкрий поле, куди записати');
  if (isDeg(pad.p)) return toast('Це поле для кута, а не довжини');
  if (/[+−]$/.test(pad.s)) { pad.s += fmt(mm); return show(); }
  pad.s = fmt(mm); next(); navigator.vibrate?.(40);
}

// дотик до фото відкриває кнопки просто під пальцем; клік, що приходить слідом, не має їх натискати
let onStage = false;
document.addEventListener('pointerdown', e => { onStage = !!e.target.closest?.('#stage'); }, true);
document.addEventListener('click', e => { if (onStage && e.isTrusted && e.detail && !e.target.closest('#stage')) { e.stopPropagation(); e.preventDefault(); } onStage = false; }, true);
document.addEventListener('click', e => {
  const k = e.target.closest('[data-k]:not([data-act])');
  if (k && padEl.contains(k)) return key(k.dataset.k);
  if (padEl.contains(e.target)) return;
  const tr = drawing && e.target.closest('#trace svg');
  if (tr) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(tr.getScreenCTM().inverse()), r = room(), w = wall(), L = G.wlen(w), H = Math.max(G.hAt(r, w, 0), G.hAt(r, w, L)), c = (v, m) => Math.max(0, Math.min(m, v));
    let ok; const X = c(p.x, L), Y = c(H - p.y, G.hAt(r, w, c(p.x, L)));
    mutate(() => { ok = G.traceTo(r, w, item(), X, Y); }); if (!ok) { undo.pop(); toast('Занадто близько або назад по тій самій трубі'); }
    return render();
  }
  const el = e.target.closest('[data-f],[data-fx],[data-act],[data-go]');
  if (!el) return;
  const d = { ...el.dataset };
  if (pad) { if (!commit()) return; closePad(); render(); }
  if (d.fx) return openPad(d.fx, d.l);
  if (d.f) { if (d.f[0] === 'k') tape.open = R.w; return openPad(d.f, d.l); }
  if (d.act) return A[d.act]?.(d);
  go(d.go[0] === '#' ? d.go : d.go[0] === 'w' ? path('p', 'r') + '/' + d.go : path('p', 'r', 'w') + '/' + d.go);
});
document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.s) { const it = item(), v = e.target.value; mutate(() => { it.m = v; const g = G.MODELS[it.type].find(x => x[0] === v)?.[2]; if (g) { it.gang = g; it.vert = false; } const T = G.TYPES[it.type], z = COMM[v] && T.kind === 'box' && it.w === T.w && it.h === T.h && size(v); if (z) [it.w, it.h, it.d] = z.map(Math.round); }); return render(); }
  if (e.target.id === 'mtxt') { const s = shot(); s.marks[sel].v = e.target.value; DB.savePhoto(s); $('#ed svg').innerHTML = layer(s); return; }
  if (d.t) { const [o, k] = ref(d.t); o[k] = e.target.value; save(); if (d.t === 'p.num' || d.t === 'p.name') $('#top h1').textContent = G.label(P); if (d.t === 'r.name') $('#top h1').textContent = e.target.value || '…'; }
  if (d.c) { ((P.check ||= {})[d.c] ||= {}).ok = e.target.checked; save(); }
  if (d.cn) { ((P.check ||= {})[d.cn] ||= {}).note = e.target.value; save(); }
});
$('#fphoto').onchange = async e => {
  const f = [...e.target.files]; e.target.value = ''; if (!f.length) return;
  if (!quick) return addPhotos(f);
  const fresh = quick === 'new'; quick = null;
  try {
    if (fresh) { P = newProject('Замір ' + today(Date.now())); shots = []; undo = []; DB.persist(); }
    let to = { rid: null, wid: null };
    if (!P.rooms.length) { const r = G.newRoom('one', 'Кімната'); P.rooms.push(r); to = { rid: r.id, wid: r.walls[0].id }; }
    await DB.saveProject(structuredClone(P)); const got = await addPhotos(f, to); tool = 'dim';
    go('#p/' + P.id + (got.length ? '/f/' + got[0].id : ''));
  } catch (x) { toast('Не збереглося: ' + (x?.message || x)); }
};
$('#fback').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
let tt; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }

addEventListener('hashchange', async () => { if (parse().w !== R.w || parse().i !== R.i) tape = {}; trace = null; drawing = false; sel = null; angp = []; sheet = ''; armed = false; tool = 'dim'; view = { k: 1, x: 0, y: 0 }; await route(); const f = A.after; delete A.after; f?.(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; if (!P) render(); });
// нова версія: айфон тримає додаток у пам'яті, тому перевіряємо щоразу, як його розгорнули
let swr = null, fresh = false;
function news() {
  if (fresh) return; fresh = true;
  if (!P && !R.help && !R.top) return location.reload();
  const b = document.createElement('button'); b.id = 'news'; b.dataset.act = 'update'; b.textContent = 'Є нова версія. Оновити'; document.body.append(b);
}
if ('serviceWorker' in navigator) {
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', news);
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { swr = r; }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) swr?.update().catch(() => {}); });
}
route();
