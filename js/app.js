import * as G from './geo.js';
import { plan, elev, marks, esc } from './draw.js';
import * as DB from './store.js';
import * as Laser from './laser.js';
import { CHECK, HELP } from './texts.js';

const $ = s => document.querySelector(s), main = $('#main'), padEl = $('#pad');
const fmt = v => v === null || v === undefined || Number.isNaN(+v) ? '—' : String(Math.round(v * 100) / 100).replace('.', ',');
const today = d => new Date(d).toLocaleDateString('uk-UA');
const IC = { back: 'M15 5l-7 7 7 7', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', laser: 'M3 12h12M19 12h.01M18 7l2-2M18 17l2 2M3 8v8' };
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

let P = null, list = [], shots = [], urls = {}, undo = [], pad = null, dev = null, tape = {}, tool = 'dim', textMark = '', inst = null, lastHash = null;

// ---------- маршрут: #p/ID/r/ID/w/ID/i/ID
const parse = () => { const a = location.hash.slice(1).split('/'), o = {}; for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1] || true; return o; };
let R = {};
const path = (...k) => '#' + k.filter(x => R[x]).map(x => x + '/' + R[x]).join('/');
const go = h => { location.hash = h; };
const room = () => P?.rooms.find(r => r.id === R.r), wall = () => room()?.walls.find(w => w.id === R.w), item = () => wall()?.items.find(i => i.id === R.i);
const shot = () => shots.find(s => s.id === R.f);

async function route() {
  R = parse(); closePad();
  try {
    if (R.p && P?.id !== R.p) { P = await DB.project(R.p) || null; undo = []; shots = P ? await DB.photos(P.id) : []; if (!P) return go('#'); }
    if (!R.p) { P = null; list = (await DB.projects()).sort((a, b) => b.changed - a.changed); }
  } catch (e) { main.innerHTML = `<p>Телефон не дає зберігати дані (${esc(e?.message)}). Вийди з приватного режиму й відкрий додаток знову.</p>`; return; }
  if ((R.r && !room()) || (R.w && !wall()) || (R.i && !item()) || (R.f && !shot())) return go('#p/' + P.id);
  render();
}

function render() {
  const y = scrollY, same = lastHash === location.hash; lastHash = location.hash;
  const v = R.help ? vHelp() : !P ? vList() : R.print ? vPrint() : R.f ? vPhoto() : R.i ? vItem() : R.w ? vWall() : R.r ? vRoom() : vProject();
  $('#top').innerHTML = (v.back !== undefined ? `<button data-go="${v.back}" aria-label="Назад">${icon('back')}</button>` : '<img src="icons/icon-192.png" alt="">') + `<h1>${esc(v.title)}</h1>` +
    (P ? `<button data-act="undo" aria-label="Скасувати останню зміну"${undo.length ? '' : ' disabled'}>${icon('undo')}</button>` : '') +
    (Laser.supported() ? `<button data-act="laser" class="${dev ? 'on' : ''}" aria-label="Лазерна рулетка">${icon('laser')}</button>` : '');
  main.innerHTML = v.html;
  document.title = v.title === 'Замір М3' ? v.title : v.title + ' — Замір М3';
  if (pad) mark();
  scrollTo(0, same ? y : 0);
  if (R.f) bindEditor();
}

// ---------- зміни
let saving = Promise.resolve();
function save() {
  if (!P) return; P.changed = Date.now();
  const c = structuredClone(P);
  saving = saving.then(() => DB.saveProject(c)).catch(e => toast('Не збереглося: ' + (e?.message || e)));
}
function mutate(fn) { undo.push(JSON.stringify(P)); if (undo.length > 60) undo.shift(); fn(); save(); }

function ref(p) {
  const [k, ...rest] = p.split('.'), key = rest.join('.');
  if (k === 'g') return [room().diag ||= {}, key];
  if (k === 'k') return [tape, key];
  if (k === 'm') return [shot().marks[+key], 'v'];
  return [{ p: P, r: room(), w: wall(), i: item() }[k], key];
}
const getv = p => { const [o, k] = ref(p); return o?.[k] ?? null; };
function setv(p, v) {
  if (p[0] === 'k') { tape[p.slice(2)] = v; tryTape(); return; }
  if (p[0] === 'm') { const s = shot(); ref(p)[0].v = fmt(v); DB.savePhoto(s); return; }
  mutate(() => {
    const [o, k] = ref(p);
    if (p === 'w.a') { o.am = v !== null; o.a = v ?? Math.round(G.cornerAngle(room(), room().walls.indexOf(o)) / 90) * 90; if (!o.am && !(o.a > 0)) o.a = 90; return; }
    o[k] = v;
    if (p === 'w.len' && v) { o.dl = v; const r = room(); if (r.preset === 'rect' && r.walls.length === 4) { const q = r.walls[(r.walls.indexOf(o) + 2) % 4]; if (!q.len) q.dl = v; } }
  });
}
function tryTape() {
  const { a = 1000, b = 1000, c } = tape;
  if (!c) return;
  const an = G.tapeAngle(a || 1000, b || 1000, c);
  if (!an) return toast('Такого трикутника не буває, перевір числа');
  setv('w.a', Math.round(an * 100) / 100); toast('Кут ' + fmt(getv('w.a')) + '°');
}

// ---------- клавіатура для чисел
const fld = (p, label, o = {}) => {
  const v = o.v !== undefined ? o.v : getv(p);
  return `<button class="fld" data-f="${p}" data-l="${esc(o.l || label)}"><span>${label}</span><b class="${o.est ? 'est' : ''}${v === null && o.need ? ' q' : ''}">${v === null ? (o.ph || (o.need ? '?' : '—')) : fmt(v) + (o.u || '')}</b></button>`;
};
function openPad(p, label) {
  pad = { p, label, s: '', old: p[0] === 'm' ? parseFloat(getv(p)) || null : p === 'w.a' ? G.cornerAngle(room(), room().walls.indexOf(wall())) : getv(p) };
  document.body.classList.add('padon'); padEl.hidden = false;
  padEl.innerHTML = `<div><div class="disp"><span>${label}</span><output></output></div><div class="keys">` +
    ['7', '8', '9', '⌫', '4', '5', '6', '+', '1', '2', '3', '−', '0', ',', 'c', 'go'].map(k => k === 'c' ? '<button class="s" data-k="c">Стерти</button>' : k === 'go' ? '<button class="s" style="background:var(--gold);color:var(--ink)" data-k="go">Далі</button>' : `<button data-k="${k}"${k === '⌫' ? ' aria-label="Стерти цифру"' : ''}>${k}</button>`).join('') +
    '</div></div>';
  show(); mark(true);
}
function show() { const o = padEl.querySelector('output'); o.textContent = pad.s || fmt(pad.old); o.className = pad.s ? '' : 'old'; }
function mark(scroll) {
  main.querySelectorAll('.fld.on').forEach(e => e.classList.remove('on'));
  const e = main.querySelector(`[data-f="${pad.p}"]`);
  e?.classList.add('on');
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
  const v = pad.s === 'c' ? null : evalPad(pad.s, pad.p !== 'w.a');
  const { p } = pad; pad.s = '';
  if (v !== null && (Number.isNaN(v) || v < 0 || v > 100000 || (p === 'w.a' && (v < 10 || v > 350)) || (['w.len', 'r.h', 'i.w', 'i.h'].includes(p) && v === 0))) { toast('Число не підходить'); show(); return false; }
  setv(p, v); return true;
}
function next() {
  const p = pad.p;
  if (!commit()) return;
  render();
  if (p[0] === 'm' || !pad) return closePad();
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
  if (!pad) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('svg [data-go]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } return; }
  if (e.target.matches?.('input,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = /^\d$/.test(e.key) ? e.key : { ',': ',', '.': ',', '+': '+', '-': '−', Backspace: '⌫', Enter: 'go', Tab: 'go', Delete: 'c' }[e.key];
  if (k) { e.preventDefault(); key(k); } else if (e.key === 'Escape') { closePad(); render(); }
});

// ---------- екрани
const li = (goto, a, small, v, dot) => `<button class="li" data-go="${goto}">${dot ? `<span class="dotc" style="background:${dot}"></span>` : ''}<span class="t"><b>${a}</b>${small ? `<small>${small}</small>` : ''}</span>${v ? `<span class="v">${v}</span>` : ''}</button>`;
const tx = (p, label, o = {}) => `<label class="tx ${o.cls || ''}">${label}${o.area ? `<textarea data-t="${p}">${esc(getv(p))}</textarea>` : `<input data-t="${p}" value="${esc(getv(p))}" ${o.attr || ''} autocomplete="off">`}</label>`;
const checks = r => {
  const c = G.check(r);
  return `<ul class="chk">${c.length ? c.sort((a, b) => (a.k > b.k) - (a.k < b.k)).map(x => `<li>${x.wall !== undefined ? `<button class="${x.k}" data-go="${path('p')}/r/${r.id}/w/${r.walls[x.wall].id}">${esc(x.t)}</button>` : `<div>${esc(x.t)}</div>`}</li>`.replace('<li><button', '<li style="padding:0;border:0"><button').replace('<li><div>', `<li class="${x.k}"><div>`)).join('') : '<li class="ok">Усе заміряно, розміри сходяться</li>'}</ul>`;
};
const gallery = f => {
  const a = shots.filter(f);
  return (a.length ? `<div class="ph">${a.map(s => `<button data-go="#p/${P.id}/f/${s.id}" aria-label="Відкрити фото"><img src="${url(s)}" alt="">${s.marks?.length ? `<i>${s.marks.length}</i>` : ''}</button>`).join('')}</div>` : '') +
    `<div class="row"><button class="b" data-act="photo">Додати фото</button></div>`;
};
const url = s => urls[s.id] ||= URL.createObjectURL(s.blob);

function vList() {
  return { title: 'Замір М3', html: `<button class="big" data-act="new">Новий замір</button>
    <div class="list">${list.map(p => li('#p/' + p.id, esc(G.label(p)), esc([p.client, G.address(p)].filter(Boolean).join(', ')) + (p.client || G.address(p) ? '<br>' : '') + `${today(p.changed)} · ${p.rooms.map(r => esc(r.name)).join(', ') || 'порожній'}`)).join('') || '<p class="mut">Замірів ще немає. Натисни «Новий замір» або подивись приклад.</p>'}</div>
    <div class="row"><button class="b" data-go="#help/1">Як міряти</button>${list.length ? '' : '<button class="b" data-act="demo">Показати приклад</button>'}<button class="b" data-act="restore">Відновити з копії</button>${inst ? '<button class="b" data-act="install">На головний екран</button>' : ''}</div>
    ${/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? '<p class="mut">Щоб додаток працював без інтернету і не губив дані: «Поділитися» → «На початковий екран». Заміри роби вже з нього.</p>' : ''}` };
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
    <h2>Приміщення</h2>
    <div class="list">${P.rooms.map(r => { const e = G.check(r).filter(c => c.k === 'e').length; return li(`${path('p')}/r/${r.id}`, esc(r.name), e ? `<span class="q">лишилось: ${e}</span>` : 'заміряно', ''); }).join('')}</div>
    <details${P.rooms.length ? '' : ' open'}><summary>Додати приміщення</summary><div class="pres">${Object.entries(G.PRESETS).map(([k, p]) => `<button data-act="room" data-k="${k}">${plan(G.newRoom(k, p.n), { link: false })}${p.n}</button>`).join('')}</div></details>
    <details><summary>Що спитати й перевірити${done ? ` (${done})` : ''}</summary>${Object.entries(CHECK).map(([g, q]) => `<details${g === 'Загальне' ? ' open' : ''}><summary>${g}</summary>${q.map((t, i) => { const k = g + i, c = P.check?.[k] || {}; return `<div class="ask"><input type="checkbox" id="c${k}" data-c="${k}"${c.ok ? ' checked' : ''}><label for="c${k}">${t}</label><input type="text" data-cn="${k}" value="${esc(c.note)}" placeholder="Відповідь" aria-label="Відповідь: ${t}"></div>`; }).join('')}</details>`).join('')}</details>
    <h2>Віддати</h2>
    <button class="big" data-act="bazis">Файл для БАЗИСу</button>
    <div class="row"><button class="b" data-go="${path('p')}/print/1">Аркуш заміру, PDF</button><button class="b" data-act="backup">Резервна копія</button><button class="b red" data-act="delproject">Видалити замір</button></div>` };
}

function vRoom() {
  const r = room(), n = r.walls.length, dp = G.diagPairs(r);
  return { title: r.name, back: path('p'), html: `
    ${plan(r)}
    <div class="flds">${fld('r.h', 'Висота стелі', { need: 1 })}</div>
    <div class="list">${r.walls.map((w, i) => li(`${path('p', 'r')}/w/${w.id}`, 'Стіна ' + G.wname(i), w.items.map(x => esc(G.itemName(x))).join(', ') || 'порожня', w.len ? fmt(w.len) : '<span class="q">?</span>')).join('')}</div>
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
    ${elev(r, i)}
    ${n > 1 ? `<div class="row"><button class="b" data-go="${at(-1)}">← Стіна ${G.wname((i - 1 + n) % n)}</button><button class="b" data-go="${at(1)}">Стіна ${G.wname((i + 1) % n)} →</button></div>` : ''}
    <div class="flds">${fld('w.len', 'Довжина', { need: 1 })}${fld('w.mid', 'Довжина посередині')}${fld('w.top', 'Довжина вгорі')}
    ${fld('w.hl', 'Висота ліворуч', { ph: r.h ? '≈ ' + fmt(r.h) : '—' })}${fld('w.hr', 'Висота праворуч', { ph: w.hl || r.h ? '≈ ' + fmt(w.hl || r.h) : '—' })}
    ${corner ? fld('w.a', 'Кут праворуч', { v: an, u: '°', est: !w.am }) : ''}</div>
    ${corner && an < 180 ? `<details${tape.open === w.id ? ' open' : ''} data-tape><summary>Кут рулеткою</summary><p class="mut">Відклади від правого кута мітки на стінах ${G.wname(i)} і ${G.wname((i + 1) % n)}, заміряй між ними.</p><div class="flds">${fld('k.a', 'По стіні ' + G.wname(i), { v: tape.a ?? 1000 })}${fld('k.b', 'По стіні ' + G.wname((i + 1) % n), { v: tape.b ?? 1000 })}${fld('k.c', 'Між мітками', { ph: '1414 = 90°' })}</div></details>` : ''}
    <h2>На стіні</h2>
    <div class="list">${w.items.map(it => { const q = G.resolve(r, w, it), T = G.TYPES[it.type] || G.TYPES.other; return li(`${path('p', 'r', 'w')}/i/${it.id}`, esc(G.itemName(it)), q.draft.length ? '<span class="q">немає прив\'язки</span>' : `${it.xr === 'R' ? 'справа' : 'зліва'} ${fmt(it.x)}, ${T.f.includes('y') ? (it.yr === 'C' ? 'від стелі ' : 'від підлоги ') + fmt(it.y) : 'від підлоги'}`, q.kind === 'point' ? '' : `${fmt(q.w)}×${fmt(q.h)}`, T.c); }).join('')}</div>
    <div class="types">${Object.entries(G.TYPES).map(([k, t]) => `<button data-act="add" data-k="${k}" style="--c:${t.c}">${t.n}</button>`).join('')}</div>
    <h2>Фото стіни</h2>${gallery(s => s.wid === w.id)}
    ${tx('w.note', 'Нотатки', { area: 1 })}
    <div class="flds">${fld('w.t', 'Товщина стіни для 3D')}</div>
    ${n > 1 ? '<div class="row"><button class="b red" data-act="delwall">Видалити стіну</button></div>' : ''}` };
}

const seg = (p, a) => `<div class="seg">${a.map(([v, n]) => `<button data-act="set" data-p="${p}" data-v="${v}" aria-pressed="${String(getv(p)) === String(v)}">${n}</button>`).join('')}</div>`;
function vItem() {
  const r = room(), w = wall(), it = item(), i = r.walls.indexOf(w), T = G.TYPES[it.type] || G.TYPES.other, pt = T.kind === 'point', f = T.f;
  const part = pt ? 'центру' : 'краю', fx = {
    x: () => fld('i.x', `Від ${it.xr === 'R' ? 'правого' : 'лівого'} кута до ${part}`, { need: 1 }),
    y: () => fld('i.y', `Від ${it.yr === 'C' ? 'стелі' : 'підлоги'} до ${pt ? 'центру' : it.yr === 'C' ? 'верху' : 'низу'}`, { need: 1 }),
    w: () => fld('i.w', 'Ширина', { ph: T.full === 'w' ? 'до кінця' : '' }), h: () => fld('i.h', 'Висота', { ph: T.full === 'h' ? 'до стелі' : '' }),
    d: () => fld('i.d', T.dn || 'Виступ від стіни'), z: () => fld('i.z', 'Зазор до стіни'), o: () => fld(pt ? 'i.dia' : 'i.w', 'Діаметр'), n: () => '',
  };
  return { title: G.itemName(it), back: path('p', 'r', 'w'), html: `
    ${elev(r, i, { sel: it.id })}
    ${f.includes('n') ? seg('i.gang', [1, 2, 3, 4, 5].map(k => [k, k])) + (it.gang > 1 ? seg('i.vert', [['false', 'в ряд'], ['true', 'стовпчиком']]) : '') : ''}
    <div class="flds">${[...f].map(k => fx[k]()).join('')}</div>
    ${f.includes('x') ? seg('i.xr', [['L', 'Від лівого кута'], ['R', 'Від правого кута']]) : ''}
    ${f.includes('y') ? seg('i.yr', [['F', 'Від підлоги'], ['C', 'Від стелі']]) : ''}
    ${tx('i.name', 'Своя назва')}${tx('i.note', 'Нотатка')}
    <div class="row"><button class="b" data-act="copyitem">Ще один такий</button><button class="b" data-go="${path('p', 'r', 'w')}">Готово</button><button class="b red" data-act="delitem">Видалити</button></div>` };
}

function vPhoto() {
  const s = shot();
  return { title: 'Фото', back: s.wid && P.rooms.some(r => r.id === s.rid && r.walls.some(w => w.id === s.wid)) ? `#p/${P.id}/r/${s.rid}/w/${s.wid}` : `#p/${P.id}` + (s.rid ? '/r/' + s.rid : ''), html: `
    <div class="seg"><button data-act="tool" data-v="dim" aria-pressed="${tool === 'dim'}">Розмір</button><button data-act="tool" data-v="txt" aria-pressed="${tool === 'txt'}">Напис</button><button data-act="unmark"${s.marks?.length ? '' : ' disabled'}>Прибрати останнє</button></div>
    ${tool === 'txt' ? `<label class="tx">Текст напису, потім торкнись місця на фото<input id="tm" value="${esc(textMark)}" autocomplete="off"></label>` : '<p class="mut">Проведи пальцем від точки до точки, тоді введи число.</p>'}
    <div class="edit" id="ed" style="max-width:min(100%,calc(72vh*${s.w / s.h}))"><img src="${url(s)}" alt="Фото заміру" draggable="false"><svg viewBox="0 0 ${s.w} ${s.h}">${marks(s)}</svg></div>
    <div class="row"><button class="b" data-act="sharephoto">Надіслати фото</button><button class="b red" data-act="delphoto">Видалити фото</button></div>` };
}
function bindEditor() {
  const ed = $('#ed'), s = shot(), svg = ed.querySelector('svg'); let a = null;
  const pos = e => { const b = ed.getBoundingClientRect(), c = v => Math.max(0, Math.min(1, v)); return [c((e.clientX - b.left) / b.width), c((e.clientY - b.top) / b.height)]; };
  ed.onpointerdown = e => { if (tool === 'dim') { a = pos(e); ed.setPointerCapture(e.pointerId); } };
  ed.onpointermove = e => { if (a) { const [x2, y2] = pos(e); svg.innerHTML = marks({ ...s, marks: [...(s.marks || []), { t: 'dim', x: a[0], y: a[1], x2, y2, v: '' }] }); } };
  ed.onpointercancel = () => { a = null; render(); };
  ed.onpointerup = e => {
    const [x2, y2] = pos(e);
    if (tool === 'txt') {
      if (!textMark.trim()) return toast('Спершу напиши текст');
      (s.marks ||= []).push({ t: 'txt', x: x2, y: y2, v: textMark.trim() }); DB.savePhoto(s); return render();
    }
    if (!a) return;
    const [x, y] = a; a = null;
    if (Math.hypot((x2 - x) * s.w, (y2 - y) * s.h) < Math.max(s.w, s.h) * .02) return render();
    (s.marks ||= []).push({ t: 'dim', x, y, x2, y2, v: '' }); DB.savePhoto(s); render();
    openPad('m.' + (s.marks.length - 1), 'Розмір на фото');
  };
}

function vPrint() {
  const cell = v => `<td class="n">${fmt(v)}</td>`;
  return { title: 'Аркуш заміру', back: path('p'), html: `<div class="row np"><button class="b" data-act="print">Друк або PDF</button></div><div class="sheet">
    <header><img src="icons/icon-192.png" alt="М3"><div><h1>${esc(G.label(P))}</h1>${[[P.client, P.phone].filter(Boolean).join(', '), G.address(P)].filter(Boolean).map(x => esc(x) + '<br>').join('')}${today(P.changed)}</div></header>
    ${P.note ? `<p>${esc(P.note)}</p>` : ''}
    ${P.rooms.map(r => `<section><h2>${esc(r.name)}</h2>${plan(r, { link: false })}${r.note ? `<p>${esc(r.note)}</p>` : ''}${Object.keys(r.diag || {}).some(k => r.diag[k]) ? `<p>Діагоналі: ${Object.entries(r.diag).filter(([, v]) => v).map(([k, v]) => k.split('-').map(x => +x + 1).join('–') + ' = ' + fmt(v)).join(', ')}</p>` : ''}${G.check(r).length ? `<p><b>Увага:</b> ${G.check(r).map(c => esc(c.t)).join('; ')}</p>` : ''}</section>
      ${r.walls.map((w, i) => `<section><h2>${esc(r.name)}, стіна ${G.wname(i)}</h2>${elev(r, i, { link: false })}
        ${w.mid || w.top ? `<p>Довжина внизу ${fmt(w.len)}, посередині ${fmt(w.mid)}, вгорі ${fmt(w.top)}</p>` : ''}
        ${w.items.length ? `<div class="scroll"><table><tr><th>Що</th><th>Від кута</th><th>Від підлоги</th><th>Ш</th><th>В</th><th>Виступ</th><th>Нотатка</th></tr>${w.items.map(it => { const q = G.resolve(r, w, it), pt = q.kind === 'point', T = G.TYPES[it.type] || G.TYPES.other, no = q.draft; return `<tr><td>${esc(G.itemName(it))}</td><td>${no.includes('x') ? '?' : (it.xr === 'R' ? 'справа ' : 'зліва ') + fmt(it.x)}</td><td>${no.includes('y') ? '?' : fmt(pt ? q.y + q.h / 2 : q.y) + (T.f.includes('y') && it.yr === 'C' ? ` (від стелі ${fmt(it.y)})` : '')}</td>${pt && it.gang ? '<td></td><td></td><td></td>' : cell(q.w) + cell(q.h) + cell(pt ? null : q.d)}<td>${esc(it.note)}</td></tr>`; }).join('')}</table></div>` : ''}
        ${w.note ? `<p>${esc(w.note)}</p>` : ''}</section>`).join('')}`).join('')}
    ${Object.values(P.check || {}).some(c => c.ok || c.note) ? `<section><h2>Відповіді</h2><table>${Object.entries(CHECK).flatMap(([g, q]) => q.map((t, i) => [t, P.check[g + i]])).filter(([, c]) => c?.ok || c?.note).map(([t, c]) => `<tr><td>${t}</td><td>${esc(c.note || 'так, перевірено')}</td></tr>`).join('')}</table></section>` : ''}
    ${shots.length ? `<h2>Фото</h2><div class="shots">${shots.map(s => `<div class="shot"><img src="${url(s)}" alt=""><svg viewBox="0 0 ${s.w} ${s.h}">${marks(s)}</svg></div>`).join('')}</div>` : ''}</div>` };
}

// ---------- файли
const TR = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia' };
const slug = s => [...String(s).toLowerCase()].map(c => TR[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'zamir';
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
async function give(blob, name) {
  // .json частина телефонів ділитися не дає, тому через «Поділитися» йде .txt; скрипт БАЗИСу читає обидва
  const touch = matchMedia('(pointer:coarse)').matches;
  if (touch && navigator.canShare) {
    const f = blob.type.startsWith('image') ? new File([blob], name, { type: blob.type }) : new File([blob], name.replace(/\.json$/, '.txt'), { type: 'text/plain' });
    if (navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Збережено: ' + name);
}
const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(f.error); f.readAsDataURL(b); });
async function addPhotos(files) {
  let bad = 0;
  for (const f of files) {
    try {
      const im = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .84));
      const s = { id: G.uid(), pid: P.id, rid: R.r || null, wid: R.w || null, w: c.width, h: c.height, marks: [], blob, at: Date.now() };
      await DB.savePhoto(s); shots.push(s);
    } catch { bad++; }
  }
  render(); if (bad) toast('Не відкрилося фото: ' + bad);
}
async function flat(s) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = s.w; c.height = s.h;
  x.drawImage(await createImageBitmap(s.blob), 0, 0);
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${s.w}" height="${s.h}" viewBox="0 0 ${s.w} ${s.h}">${marks(s)}</svg>`);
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
const del = (a, o) => a.splice(a.indexOf(o), 1);
const A = {
  async new() { const p = newProject('Замір ' + today(Date.now())); await DB.saveProject(p); DB.persist(); go('#p/' + p.id); },
  async demo() { const p = demo(); await DB.saveProject(p); go('#p/' + p.id); },
  room({ k }) { const nm = { one: 'Стіна', gg: 'Кут', pp: 'Ніша', rect: P.rooms.length ? 'Кімната' : 'Кухня', ell: 'Кімната' }[k], c = P.rooms.filter(r => r.name.startsWith(nm)).length, r = G.newRoom(k, nm + (c ? ' ' + (c + 1) : '')); mutate(() => P.rooms.push(r)); go(`#p/${P.id}/r/${r.id}`); },
  copyroom() { const c = structuredClone(room()); c.id = G.uid(); c.name += ' (копія)'; c.walls.forEach(w => { w.id = G.uid(); w.items.forEach(i => { i.id = G.uid(); }); }); mutate(() => P.rooms.push(c)); go(`#p/${P.id}/r/${c.id}`); },
  delroom() { if (confirm('Видалити «' + room().name + '»?')) { const r = room(); mutate(() => del(P.rooms, r)); go('#p/' + P.id); } },
  addwall() { mutate(() => { const r = room(); r.walls.push(G.newWall(2000)); r.preset = 'own'; r.diag = {}; }); render(); },
  delwall() { if (confirm('Видалити стіну з усім, що на ній?')) { const r = room(), w = wall(); mutate(() => { del(r.walls, w); r.preset = 'own'; r.diag = {}; }); go(path('p', 'r')); } },
  closed() { const r = room(); if (!r.closed && r.walls.length < 3) return toast('Для замкненого контуру треба щонайменше 3 стіни'); mutate(() => { r.closed = !r.closed; r.diag = {}; }); render(); },
  solve() { const r = room(), s = G.solveAngles(r); if (!s.ok) return toast(s.why); mutate(() => s.angles.forEach((a, i) => { r.walls[i].a = a; })); render(); toast('Кути пораховано'); },
  add({ k }) { const it = G.newItem(k); mutate(() => wall().items.push(it)); go(path('p', 'r', 'w') + '/i/' + it.id); A.after = () => { const e = main.querySelector('[data-f]'); if (e) openPad(e.dataset.f, e.dataset.l); }; },
  copyitem() { const c = { ...structuredClone(item()), id: G.uid(), x: null }; mutate(() => wall().items.push(c)); go(path('p', 'r', 'w') + '/i/' + c.id); A.after = () => openPad('i.x', 'Від кута'); },
  delitem() { const w = wall(), it = item(); mutate(() => del(w.items, it)); go(path('p', 'r', 'w')); toast('Видалено. Стрілка вгорі поверне'); },
  set({ p, v }) { const [o, k] = ref(p); mutate(() => { o[k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v; }); render(); },
  undo() { if (!undo.length) return; P = JSON.parse(undo.pop()); save(); route(); },
  photo() { $('#fphoto').click(); }, restore() { $('#fback').click(); },
  tool({ v }) { tool = v; render(); },
  unmark() { const s = shot(); s.marks.pop(); DB.savePhoto(s); render(); },
  async delphoto() { if (!confirm('Видалити фото?')) return; const s = shot(), b = vPhoto().back; await DB.delPhoto(s.id); del(shots, s); go(b); },
  async sharephoto() { await give(await flat(shot()), slug(G.label(P)) + '-foto.jpg'); },
  async delproject() { if (!confirm('Видалити замір з фото назавжди?')) return; const id = P.id; await saving; await DB.delProject(id); P = null; go('#'); },
  async backup() { const ph = []; for (const { blob, ...s } of shots) ph.push({ ...s, data: await b64(blob) }); await give(new Blob([JSON.stringify({ fmt: 'm3-zamir-backup', v: 1, project: P, photos: ph })], { type: 'application/json' }), `kopiia-${slug(G.label(P))}-${stamp()}.json`); },
  async bazis() {
    if (!P.rooms.length) return toast('Додай хоч одне приміщення');
    const n = P.rooms.reduce((s, r) => s + G.check(r).filter(c => c.k === 'e').length, 0);
    if (n && !confirm(`Не заміряно або не сходиться: ${n}. У БАЗИСі там будуть приблизні розміри. Все одно зробити файл?`)) return;
    await give(new Blob([G.asciiJson(G.exportBazis(P))], { type: 'application/json' }), `zamir-${slug(G.label(P))}-${stamp()}.json`);
  },
  print() { window.print(); },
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
  if (pad.p === 'w.a') return toast('Це поле для кута, а не довжини');
  if (/[+−]$/.test(pad.s)) { pad.s += fmt(mm); return show(); }
  pad.s = fmt(mm); next(); navigator.vibrate?.(40);
}

document.addEventListener('click', e => {
  const k = e.target.closest('[data-k]:not([data-act])');
  if (k && padEl.contains(k)) return key(k.dataset.k);
  if (padEl.contains(e.target)) return;
  const el = e.target.closest('[data-f],[data-act],[data-go]');
  if (!el) return;
  const d = { ...el.dataset };
  if (pad) { if (!commit()) return; closePad(); render(); }
  if (d.f) { if (d.f[0] === 'k') tape.open = R.w; return openPad(d.f, d.l); }
  if (d.act) return A[d.act]?.(d);
  go(d.go[0] === '#' ? d.go : d.go[0] === 'w' ? path('p', 'r') + '/' + d.go : path('p', 'r', 'w') + '/' + d.go);
});
document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (e.target.id === 'tm') { textMark = e.target.value; return; }
  if (d.t) { const [o, k] = ref(d.t); o[k] = e.target.value; save(); if (d.t === 'p.num' || d.t === 'p.name') $('#top h1').textContent = G.label(P); if (d.t === 'r.name') $('#top h1').textContent = e.target.value || '…'; }
  if (d.c) { ((P.check ||= {})[d.c] ||= {}).ok = e.target.checked; save(); }
  if (d.cn) { ((P.check ||= {})[d.cn] ||= {}).note = e.target.value; save(); }
});
$('#fphoto').onchange = e => { const f = [...e.target.files]; e.target.value = ''; addPhotos(f); };
$('#fback').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); };
let tt; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }

addEventListener('hashchange', async () => { if (parse().w !== R.w) tape = {}; await route(); const f = A.after; delete A.after; f?.(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; if (!P) render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
route();
