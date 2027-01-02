import { layout, resolve, TYPES, wname, wlen, hAt, itemName, color, cornerAngle, roomH, floorT, exportItems } from './geo.js';
import { plan as comm, shape } from './comm.js';
import { topGeo, topGroups, touch, cutF, cutName as cutLabel } from './top.js';
const num = v => v !== null && v !== undefined;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = v => Math.round(v * 10) / 10;
const pts = a => a.map(p => p.map(n1).join(',')).join(' ');

export function plan(room, { sel = -1, link = true } = {}) {
  const { segs, pts: P } = layout(room);
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.max(x1 - x0, y1 - y0, 1200), fs = span / 20, m = 100 + fs * 2.3;
  x0 -= m; y0 -= m; x1 += m; y1 += m;
  if (!room.closed && y1 - y0 < span * .55) y1 = y0 + span * .55;
  let o = '';
  if (room.closed) o += `<polygon points="${pts(P.slice(0, -1))}" class="floor"/>`;
  topGroups(room).forEach(g => topGeo(room, g).P.forEach(p => { o += `<polygon points="${pts(p.pts)}" class="ctop"/>`; }));
  segs.forEach((s, i) => {
    const w = room.walls[i], t = s.t, L = s.L, pe = i || room.closed ? segs[(i + segs.length - 1) % segs.length].ext : 0;
    let g = `<polygon points="${pts([[0, 0], [L, 0], [L + s.ext, -t], [-pe, -t]])}" class="wall${i === sel ? ' on' : ''}"/>`;
    w.items.forEach(it => {
      if (it.type === 'top') return;
      const r = resolve(room, w, it), c = color(it), dr = r.draft.length ? ' stroke-dasharray="40 30"' : '';
      if (r.kind === 'cut') {
        g += it.type === 'niche' ? `<rect x="${n1(r.x)}" y="${-Math.min(r.d || t, t)}" width="${n1(r.w)}" height="${Math.min(r.d || t, t)}" class="hole"/>`
          : `<rect x="${n1(r.x)}" y="${-t}" width="${n1(r.w)}" height="${t}" class="hole"/>`;
        if (it.type === 'window') g += `<path d="M${r.x} ${-t * .35}H${r.x + r.w}M${r.x} ${-t * .65}H${r.x + r.w}" class="thin" stroke="${c}"/>`;
        if (it.type === 'door') g += `<path d="M${r.x} ${-t / 2}H${r.x + r.w}" class="thin" stroke="${c}"/>`;
      } else if (r.kind !== 'point') {
        g += r.round ? `<circle cx="${n1(r.x + r.w / 2)}" cy="${n1(r.z + r.w / 2)}" r="${n1(r.w / 2)}" fill="${c}"/>`
          : `<rect x="${n1(r.x)}" y="${n1(r.z)}" width="${n1(r.w)}" height="${n1(r.d)}" fill="${c}" fill-opacity="${it.type === 'beam' ? .18 : .55}" stroke="${c}" class="thin"${dr}/>`;
      } else g += `<path d="M${n1(r.x + r.w / 2)} 0l${fs * .32} ${fs * .55}h${-fs * .64}z" fill="${c}"/>`;
    });
    const flip = s.h > 90.5 && s.h < 270.5, known = w.len > 0;
    const lab = (x, y, txt, cls, size) => `<text transform="translate(${n1(x)} ${n1(y)})${flip ? ' rotate(180)' : ''}" font-size="${n1(size)}" class="${cls}" dy=".35em">${txt}</text>`;
    g += lab(L / 2, -t - fs * .75, known ? n1(w.len) : '?', known ? 'num' : 'num q', fs);
    g += `<circle cx="${L / 2}" cy="${fs * 1.25}" r="${n1(fs * .72)}" class="tag${i === sel ? ' on' : ''}"/>` + `<text transform="translate(${n1(L / 2)} ${n1(fs * 1.25)}) rotate(${n1(-s.h)})" font-size="${n1(fs * .85)}" class="tagt" dy=".35em">${wname(i)}</text>`;
    if (link) g += `<rect x="0" y="${-t - fs * 1.5}" width="${L}" height="${t + fs * 3.6}" fill="transparent" data-go="w/${w.id}" role="button" tabindex="0" aria-label="Стіна ${wname(i)}"/>`;
    o += `<g transform="translate(${n1(s.p[0])} ${n1(s.p[1])}) rotate(${n1(s.h)})">${g}</g>`;
  });
  const cs = room.closed ? P.slice(0, -1) : P;
  cs.forEach((p, i) => {
    const k = room.closed ? (i + segs.length - 1) % segs.length : i - 1;
    if (!room.closed && (i === 0 || i === cs.length - 1)) { o += `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${fs * .14}" class="dot"/>`; }
    else {
      const a = cornerAngle(room, k), A = segs[k], B = segs[(k + 1) % segs.length];
      const bx = -A.c + B.c, by = -A.s + B.s, l = Math.hypot(bx, by) || 1, sg = a > 180 ? -1 : 1;
      if (Math.abs(a - 90) > .05 && Math.abs(a - 270) > .05) o += `<text x="${n1(p[0] + sg * bx / l * fs * 2.3)}" y="${n1(p[1] + sg * by / l * fs * 2.3)}" font-size="${n1(fs * .7)}" class="ang" dy=".35em">${n1(a)}°</text>`;
      o += `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${n1(fs * .14)}" class="dot"/>`;
    }
    let dx = p[0] - (x0 + x1) / 2, dy = p[1] - (y0 + y1) / 2;
    if (room.closed || (i > 0 && i < cs.length - 1)) { const A = segs[k], B = segs[(k + 1) % segs.length], sg = cornerAngle(room, k) > 180 ? 1 : -1, bx = -A.c + B.c, by = -A.s + B.s; if (Math.hypot(bx, by) > .2) { dx = sg * bx; dy = sg * by; } }
    const l = Math.hypot(dx, dy) || 1, off = 150 + fs * .8;
    o += `<text x="${n1(p[0] + dx / l * off)}" y="${n1(p[1] + dy / l * off)}" font-size="${n1(fs * .6)}" class="cn" dy=".35em">${i + 1}</text>`;
  });
  return `<svg class="draw plan" viewBox="${[x0, y0, x1 - x0, y1 - y0].map(n1).join(' ')}" role="img" aria-label="План: ${esc(room.name)}">${o}</svg>`;
}

// розгортка стіни: вигляд зсередини кімнати, з прив'язками
export function elev(room, i, { sel = '', link = true } = {}) {
  const w = room.walls[i], L = wlen(w), hl = hAt(room, w, 0), hr = hAt(room, w, L), H = Math.max(hl, hr);
  const fs = Math.max(L, H * 1.1, 1200) / (link ? 20 : 27), Y = y => n1(H - y);
  let o = `<polygon points="0,${Y(0)} 0,${Y(hl)} ${n1(L)},${Y(hr)} ${n1(L)},${Y(0)}" class="face"/>`, d = '', labels = '', hits = '';
  // зайняті місця, щоб підписи не налазили
  const busy = [], free = (x, y, bw, bh) => !busy.some(b => Math.abs(b[0] - x) < (b[2] + bw) / 2 && Math.abs(b[1] - y) < (b[3] + bh) / 2);
  const put = (spots, bw, bh) => { const p = spots.find(q => free(q[0], q[1], bw, bh)) || spots[0]; busy.push([p[0], p[1], bw, bh]); return p; };
  const text = (p, s, size, cls, rot = 0) => `<text transform="translate(${n1(p[0])} ${n1(p[1])})${rot ? ` rotate(${rot})` : ''}" font-size="${n1(size)}" class="${cls}" dy=".35em">${s}</text>`;
  const F = floorT(room), el = exportItems(room, w), ex = new Map(w.items.filter(t => t.type !== 'top').map((t, k) => [t, el[k]]));
  const list = w.items.map(it => ({ it, r: resolve(room, w, it) })).sort((a, b) => (a.r.kind === 'point') - (b.r.kind === 'point') || b.r.w * b.r.h - a.r.w * a.r.h);
  const arrow = (xa, ya, xb, yb) => `<path d="M${n1(xa)} ${n1(ya)}L${n1(xb)} ${n1(yb)}" class="dim"/><circle cx="${n1(xa)}" cy="${n1(ya)}" r="${n1(fs * .1)}" class="dimd"/><circle cx="${n1(xb)}" cy="${n1(yb)}" r="${n1(fs * .1)}" class="dimd"/>`;
  list.forEach(({ it, r }) => {
    const c = color(it), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    if (r.pts) {
      const q = r.pts.map(p => n1(p[0]) + ',' + Y(p[1])).join(' '), sw = n1(Math.max(r.d, fs * .22));
      o += `<polyline points="${q}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"${it.id === sel ? '' : ' stroke-opacity=".75"'}${r.draft.length ? ' stroke-dasharray="60 40"' : ''}/><polyline points="${q}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="${n1(Math.max(r.d, fs * .22) * .28)}" stroke-linejoin="round"/><circle cx="${n1(r.pts[0][0])}" cy="${Y(r.pts[0][1])}" r="${n1(Math.max(r.d * .7, fs * .26))}" fill="#fff" stroke="${c}" stroke-width="${n1(fs * .1)}"/>`;
      (it.segs || []).forEach((s, k) => { const a = r.pts[k], b = r.pts[k + 1], v = s.d === 'U' || s.d === 'D', m = [(a[0] + b[0]) / 2, H - (a[1] + b[1]) / 2], g = fs * .62, t = s.l === null ? '?' : String(n1(s.l)), bw = t.length * fs * .42; labels += text(put(v ? [[m[0] + g, m[1]], [m[0] - g, m[1]]] : [[m[0], m[1] - g], [m[0], m[1] + g]], v ? fs * .75 : bw, v ? bw : fs * .75), t, fs * .72, 'dt' + (s.l === null ? ' q' : ''), v ? -90 : 0); });
      if (link) hits += `<polyline points="${q}" fill="none" stroke="transparent" stroke-width="${n1(fs * 1.5)}" data-go="i/${it.id}" role="button" tabindex="0" aria-label="${esc(itemName(it))}"/>`;
      return;
    }
    const st = `fill="${r.kind === 'cut' ? '#fff' : c}" ${r.kind === 'box' ? 'fill-opacity=".28"' : ''} stroke="${c}" class="it${it.id === sel ? ' on' : ''}"${r.draft.length ? ' stroke-dasharray="30 24"' : ''}`;
    // модель із бази малюємо її справжніми лініями
    const pl = ex.get(it) && comm(ex.get(it));
    if (pl?.as === 'model') {
      const X = pl.ax; o += `<rect x="${n1(r.x)}" y="${Y(r.y + r.h)}" width="${n1(r.w)}" height="${n1(r.h)}" ${st.replace(/fill-opacity="[^"]*"/, '')} fill-opacity=".13"/>`; if (r.kind === 'point' && r.round && r.w < fs * .48) o += `<circle cx="${n1(cx)}" cy="${Y(cy)}" r="${n1(fs * .24)}" fill="${c}" fill-opacity=".25"/>`;
      let q = ''; pl.at.forEach(p => shape(pl.k).forEach(m => { const at = j => { const a = m.v[j * 3] / 10, b = m.v[j * 3 + 1] / 10, e = m.v[j * 3 + 2] / 10; return Math.round(p[0] + X[0][0] * a + X[1][0] * b + X[2][0] * e) + ' ' + Math.round(H - F - p[1] - X[0][1] * a - X[1][1] * b - X[2][1] * e); }; for (let j = 0; j < m.e.length; j += 2) { const a = at(m.e[j]), b = at(m.e[j + 1]); if (a !== b) q += `M${a}L${b}`; } }));
      o += `<path d="${q}" fill="none" stroke="${c}" stroke-width="${n1(fs * .035)}"/>`;
    } else if (r.kind === 'point' && r.round) o += `<circle cx="${n1(cx)}" cy="${Y(cy)}" r="${n1(Math.max(r.w / 2, fs * .24))}" ${st}/>`;
    else o += `<rect x="${n1(r.x)}" y="${Y(r.y + r.h)}" width="${n1(r.w)}" height="${n1(r.h)}" ${st}/>`;
    if (it.type === 'window') o += `<path d="M${n1(cx)} ${Y(r.y)}V${Y(r.y + r.h)}" stroke="${c}" class="thin"/>`;
    if (it.gang && pl?.as !== 'model') for (let k = 0; k < it.gang; k++) { const q = 40 + 71 * k; o += `<circle cx="${n1(it.vert ? cx : r.x + q)}" cy="${Y(it.vert ? r.y + q : cy)}" r="24" fill="#fff"/>`; }
    if (r.kind === 'point') busy.push([cx, H - cy, Math.max(r.w, fs * .5), Math.max(r.h, fs * .5)]);
    const hx = Math.max(r.w, fs * 1.6), hy = Math.max(r.h, fs * 1.6);
    if (link) hits += `<rect x="${n1(cx - hx / 2)}" y="${n1(+Y(cy) - hy / 2)}" width="${n1(hx)}" height="${n1(hy)}" fill="transparent" data-go="i/${it.id}" role="button" tabindex="0" aria-label="${esc(itemName(it))}"/>`;
  });
  // розміри прив'язки: горизонтальні — рядами під підлогою, вертикальні — біля предмета
  const rows = [];
  list.filter(({ it, r }) => !r.draft.length && it.type !== 'plinth' && !(it.type === 'beam' && !it.x)).sort((a, b) => a.it.x - b.it.x).forEach(({ it, r }) => {
    const pt = r.kind === 'point' || !!r.pts, cx = r.pts ? r.pts[0][0] : r.x + r.w / 2, cy = r.pts ? r.pts[0][1] : r.y + r.h / 2, tx = pt ? cx : it.xr === 'R' ? r.x + r.w : r.x, from = it.xr === 'R' ? L : 0;
    if (Math.abs(tx - from) > 1) {
      const lo = Math.min(tx, from), hi = Math.max(tx, from, lo + fs * 1.8);
      let k = rows.findIndex(q => q.every(z => hi < z[0] - fs * .4 || lo > z[1] + fs * .4));
      if (k < 0) k = rows.push([]) - 1;
      rows[k].push([lo, hi]);
      const ry = H + fs * (1.15 + k * 1.05);
      d += `<path d="M${n1(tx)} ${Y(pt ? cy : r.y)}V${n1(ry)}" class="ext"/>` + arrow(from, ry, tx, ry) + text([(from + tx) / 2, ry - fs * .42], n1(it.x), fs * .72, 'dt');
    }
    const ty = pt ? cy : it.yr === 'C' || it.type === 'top' ? r.y + r.h : r.y, fy = it.yr === 'C' ? r.ceil : 0;
    if (Math.abs(ty - fy) > 1) {
      const vx = pt ? cx : r.x + Math.min(r.w * .15, fs), s = String(n1(it.y)), bh = s.length * fs * .42;
      d += arrow(vx, H - fy, vx, H - ty);
      const my = H - (fy + ty) / 2, side = [[vx - fs * .55, my], [vx + fs * .55, my], [vx + fs * 1.1, my]];
      labels += text(put(Math.abs(ty - fy) < bh * 1.7 ? side : [.5, .3, .7].map(q => [vx, H - fy - (ty - fy) * q]).concat(side), fs * .75, bh), s, fs * .72, 'dt', -90);
    }
  });
  list.forEach(({ it, r }) => {
    if (it.type === 'plinth') return;
    const nm = itemName(it), size = fs * .66, bw = nm.length * size * .56, cx = Math.max(bw / 2, Math.min(L - bw / 2, r.x + r.w / 2)), cy = H - r.y - r.h / 2, up = H - r.y - r.h;
    const inside = r.w > bw && r.h > size * 1.6, st = size * 1.15;
    const rx = r.x + r.w + bw / 2 + size * .4, tall = r.h > H * .6 ? [[rx, cy], [rx, cy + st], [r.x - bw / 2 - size * .4, cy]] : [];
    labels += text(put(inside ? [[cx, cy], [cx, cy - st], [cx, cy + st], [cx, cy - 2 * st]] : tall.length ? tall : [0, 1, 2, 3, 4].map(k => [cx, up - size * .95 - k * st]).filter(p => p[1] > size * .5).concat([1, 2, 3].map(k => [cx, H - r.y + size * .3 + k * st])), bw, st), esc(nm), size, 'il');
    if (r.kind === 'cut' && inside) labels += text([cx, cy + st * 1.15], `${n1(r.w)}×${n1(r.h)}`, size, 'dt');
  });
  const yb = H + fs * (1.35 + rows.length * 1.05), k = v => v === null || v === undefined ? ' q' : '', hk = v => v ?? room.h;
  d += arrow(0, yb, L, yb) + text([L / 2, yb - fs * .52], w.len ? n1(w.len) : '?', fs * .92, 'num' + k(w.len));
  d += text([-fs * .6, H - hl / 2], hk(w.hl ?? w.hr) ? n1(hl) : '?', fs * .92, 'num' + k(hk(w.hl ?? w.hr)), -90);
  d += text([L + fs * .6, H - hr / 2], hk(w.hr ?? w.hl) ? n1(hr) : '?', fs * .92, 'num' + k(hk(w.hr ?? w.hl)), 90);
  const m = fs * 1.2;
  return `<svg class="draw elev" viewBox="${[-m, -fs * .7, L + 2 * m, yb + fs * 1.2].map(n1).join(' ')}" role="img" aria-label="Стіна ${wname(i)}, вигляд із кімнати">${o}${d}${labels}${hits}</svg>`;
}

// позначки на фото: координати 0…1; thin — тонше, для лупи
export function marks(ph, thin = 1) {
  const W = ph.w, H = ph.h, F = Math.max(W, H) / 40, f = F * thin, D = '#15120f';
  const line = (q, c, on) => `<path d="${q}" stroke="${c === D ? '#fff' : D}" stroke-width="${f * (on ? .32 : .2)}" fill="none"/><path d="${q}" stroke="${c}" stroke-width="${f * (on ? .2 : .12)}" fill="none"/>`;
  const head = (x, y, a, c, k) => { const q = [[0, 0], [-.62 * k, .2 * k], [-.62 * k, -.2 * k]].map(([u, v]) => (x + (u * Math.cos(a) - v * Math.sin(a)) * f) + ',' + (y + (u * Math.sin(a) + v * Math.cos(a)) * f)).join(' '); return `<polygon points="${q}" fill="${c}" stroke="${c === D ? '#fff' : D}" stroke-width="${f * .07}" stroke-linejoin="round"/>`; };
  const ring = p => `<circle cx="${p[0]}" cy="${p[1]}" r="${f * .8}" fill="#ffffff30" stroke="#fff" stroke-width="${f * .16}"/><circle cx="${p[0]}" cy="${p[1]}" r="${f * .8}" fill="none" stroke="${D}" stroke-width="${f * .05}"/>`;
  return (ph.marks || []).map((m, i) => {
    const x = m.x * W, y = m.y * H, c = m.col || '#ffd400', x2 = m.x2 * W, y2 = m.y2 * H;
    if (m.t === 'txt') {
      const L = String(m.v).split(/\s+/).reduce((a, w) => { const l = a[a.length - 1]; if (l && (l + ' ' + w).length > 18) a.push(w); else a[a.length - 1] = l ? l + ' ' + w : w; return a; }, ['']), w = (Math.max(...L.map(l => l.length)) * .56 + 1) * f, h = (L.length * 1.15 + .5) * f;
      return `<g data-mark="${i}">${Number.isFinite(x2) ? line(`M${x} ${y}L${x2} ${y2}`, c, m.on) + head(x2, y2, Math.atan2(y2 - y, x2 - x), c, 1) + (m.hold ? ring([x2, y2]) : '') : ''}<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${f * .35}" fill="#fff" stroke="${m.on ? D : c}" stroke-width="${f * .14}"/><text font-size="${f}" font-weight="600" text-anchor="middle" fill="${D}" font-family="Arial,sans-serif">${L.map((l, j) => `<tspan x="${x}" y="${y + (j - (L.length - 1) / 2) * 1.15 * f}" dy=".35em">${esc(l)}</tspan>`).join('')}</text></g>`;
    }
    if (m.t === 'ang') {
      const P = [[m.x, m.y], [m.xv, m.yv], [m.x2, m.y2]].filter(p => p[0] !== undefined).map(p => [p[0] * W, p[1] * H]);
      let q = 'M' + P.map(p => p.join(' ')).join('L'), at = null;
      if (P[2]) {
        const [a, v, b] = P, u = [a, b].map(p => { const l = Math.hypot(p[0] - v[0], p[1] - v[1]) || 1; return [(p[0] - v[0]) / l, (p[1] - v[1]) / l, l]; }), r = Math.min(F * 2.2, u[0][2] * .6, u[1][2] * .6), s = u[0][0] * u[1][1] - u[0][1] * u[1][0] > 0 ? 1 : 0, big = m.big ? 1 : 0;
        q += `M${v[0] + u[0][0] * r} ${v[1] + u[0][1] * r}A${r} ${r} 0 ${big} ${big ? 1 - s : s} ${v[0] + u[1][0] * r} ${v[1] + u[1][1] * r}`;
        let mx = u[0][0] + u[1][0], my = u[0][1] + u[1][1], l = Math.hypot(mx, my); if (l < .1) { mx = -u[0][1]; my = u[0][0]; l = 1; } if (big) l = -l;
        at = [v[0] + mx / l * F * 3.4, v[1] + my / l * F * 3.4].map((z, j) => Math.max(F * 2, Math.min([W, H][j] - F * 2, z)));
      }
      return line(q, c, m.on) + (m.hold || P.length < 3 ? P.map(ring).join('') : '') + (m.v && at ? label(at[0], at[1], m.v, f, i, m.c, m.on) : '');
    }
    const l = Math.hypot(x2 - x, y2 - y), a = Math.atan2(y2 - y, x2 - x), k = Math.min(1, l / f / 3), u = [Math.cos(a) * f * .5 * k, Math.sin(a) * f * .5 * k];
    let g = a * 180 / Math.PI; if (g > 90) g -= 180; if (g < -90) g += 180; if (g > 75) g -= 180;
    // число вздовж стрілки; на короткій — поруч
    const w = (String(m.v).length * .6 + .8) * f, o = w > l - 2 * f ? f * 1.35 : 0, s = g * Math.PI / 180;
    const cx = Math.max(f, Math.min(W - f, (x + x2) / 2 + Math.sin(s) * o)), cy = Math.max(f, Math.min(H - f, (y + y2) / 2 - Math.cos(s) * o));
    return line(`M${x + u[0]} ${y + u[1]}L${x2 - u[0]} ${y2 - u[1]}`, c, m.on) + head(x, y, a + Math.PI, c, k) + head(x2, y2, a, c, k) + (m.hold ? ring([x, y]) + ring([x2, y2]) : '') + (m.v ? label(cx, cy, m.v, f, i, m.c, m.on, g) : '');
  }).join('');
}
function label(x, y, v, f, i, c, on, g = 0) {
  const w = (String(v).length * .6 + .8) * f;
  return `<g data-mark="${i}" transform="rotate(${g} ${x} ${y})"><rect x="${x - w / 2}" y="${y - f * .72}" width="${w}" height="${f * 1.44}" rx="${f * .3}" fill="${c || '#ffd400'}" stroke="#15120f" stroke-width="${f * (on ? .18 : .06)}"/><text x="${x}" y="${y}" dy=".35em" font-size="${f}" font-weight="700" text-anchor="middle" fill="#15120f" font-family="Arial,sans-serif">${esc(v)}</text></g>`;
}

// стільниця зверху: стіна вгорі, розміри за стіною. Число в кресленні можна торкнутись і виправити
export function topDraw(room, group, { edit = true } = {}) {
  const { G, P, cuts } = topGeo(room, group), c = Math.cos(-G[0].h), s = Math.sin(-G[0].h), o0 = G[0].at(0, 0), all = [];
  const S = p => { const x = p[0] - o0[0], y = p[1] - o0[1], q = [x * c - y * s, x * s + y * c]; all.push(q); return q; };
  const span = Math.max(1200, ...P.map(p => p.len)), fs = span / (edit ? 19 : 26);
  let o = '', d = '', t = '';
  const text = (p, v, h, cls, f) => { let a = ((h * 180 / Math.PI) % 360 + 540) % 360 - 180; if (a > 90.1) a -= 180; if (a <= -90) a += 180; const w = String(v).length * fs * .55 + fs * .8, q = S(p); all.push([q[0] - w / 2, q[1] - w / 2], [q[0] + w / 2, q[1] + w / 2]);
    t += `<g transform="translate(${n1(q[0])} ${n1(q[1])}) rotate(${n1(a)})"${f && edit ? ` data-fx="${f[0]}" data-l="${esc(f[1])}" role="button" tabindex="0" aria-label="${esc(f[1])}"` : ''}>${f && edit ? `<rect x="${n1(-w / 2 - fs * .3)}" y="${n1(-fs)}" width="${n1(w + fs * .6)}" height="${n1(fs * 2)}" fill="transparent"/>` : ''}<text font-size="${n1(fs * .8)}" class="${cls}" dy=".35em">${v}</text></g>`; };
  const seg = (a, b, cls) => { const p = S(a), q = S(b); return `<path d="M${n1(p[0])} ${n1(p[1])}L${n1(q[0])} ${n1(q[1])}" class="${cls}"/>`; };
  const arrow = (a, b) => { d += seg(a, b, 'dim') + [a, b].map(S).map(p => `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${n1(fs * .1)}" class="dimd"/>`).join(''); };
  const h0 = G[0].h, val = v => v === null || v === undefined ? '?' : n1(v), q = v => v === null || v === undefined ? ' q' : '';
  // контур із радіусами: третє число точки — радіус у цьому куті
  const ring = l => 'M' + l.map((p, i) => { const q = S(p); if (!(p[2] > 0)) return n1(q[0]) + ' ' + n1(q[1]); const [a, b] = [l[(i + l.length - 1) % l.length], l[(i + 1) % l.length]].map(S).map(z => { const u = [z[0] - q[0], z[1] - q[1]], m = Math.hypot(...u) || 1; return [q[0] + u[0] / m * p[2], q[1] + u[1] / m * p[2]]; }), k = (q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0]) > 0 ? 1 : 0; return `${n1(a[0])} ${n1(a[1])}A${p[2]} ${p[2]} 0 0 ${k} ${n1(b[0])} ${n1(b[1])}`; }).join('L') + 'Z';
  P.forEach(p => { if (p.pts.length) o += `<path d="${ring(p.pts)}" class="ctop"/>`; });
  G.forEach((g, k) => {
    const h = g.h - h0, a = g.xs, b = g.xe, nm = `Стіна ${g.n}: `, w0 = Math.min(0, a), w1 = Math.max(g.L, b);
    // стіна смужкою, лише поруч зі стільницею
    const x0 = Math.max(w0, a - fs * 2), x1 = Math.min(w1, b + fs * 2);
    o = `<polygon points="${pts([[x0, 0], [x1, 0], [x1, -fs * .3], [x0, -fs * .3]].map(z => S(g.at(...z))))}" class="wall"/>` + o;
    // бокова стіна, у яку впирається торець
    [-1, 1].forEach(z => { if (G[k + z] || !touch(room, g, z)) return; const j = (g.i + z + room.walls.length) % room.walls.length, H = layout(room).segs[j], l = Math.min(H.L, 900), f = z > 0 ? 0 : H.L - l, e = -fs * .3, A = (x, y) => S([H.p[0] + H.c * x - H.s * y, H.p[1] + H.s * x + H.c * y]); o = `<polygon points="${pts([A(f, 0), A(f + l, 0), A(f + l, e), A(f, e)])}" class="wall"/>` + o; });
    let row = fs * 1.5;
    (g.it.cuts || []).map((u, j) => [u, j]).filter(([u]) => cutF(u).includes('x')).sort((x, y) => (x[0].x ?? 0) - (y[0].x ?? 0)).forEach(([u, j]) => {
      const R = u.xr === 'R', from = R ? b : a, x = u.x === null ? (a + b) / 2 : R ? b - u.x : a + u.x;
      if (u.x !== null && Math.abs(x - from) < 1) return;
      arrow(g.at(from, -row), g.at(x, -row)); d += seg(g.at(x, -row), g.at(x, 0), 'ext');
      text(g.at((from + x) / 2, -row - fs * .55), val(u.x), h, 'dt' + q(u.x), [`q.${k}.${j}.x`, nm + cutLabel(u)]); row += fs * 1.35;
    });
    const wl = !num(g.it.w), kn = wl ? g.w.len : g.it.w;
    arrow(g.at(a, -row), g.at(b, -row)); d += seg(g.at(a, -row), g.at(a, 0), 'ext') + seg(g.at(b, -row), g.at(b, 0), 'ext');
    text(g.at((a + b) / 2, -row - fs * .6), kn ? n1(b - a) : '?', h, 'num' + (kn ? '' : ' q'), wl ? [`y.${g.i}.len`, nm + 'довжина стіни'] : [`l.${k}.w`, nm + 'довжина стільниці']);
    const wd = (x, off, f, v) => { arrow(g.at(x + off, 0), g.at(x + off, g.D(x))); text(g.at(x + off + Math.sign(off) * fs * .6, g.D(x) / 2), val(v), h + Math.PI / 2, 'num' + q(v), [`l.${k}.${f}`, nm + (f === 'd' ? 'ширина ліворуч' : 'ширина праворуч')]); };
    if (!k) wd(a, -fs * .8, 'd', g.it.d); if (k === G.length - 1) wd(b, fs * .8, k || num(g.it.dr) ? 'dr' : 'd', g.it.dr ?? g.it.d);
    [[-1, a], [1, b]].forEach(([z, x]) => { if (!G[k + z] && touch(room, g, z)) { const j = z > 0 ? g.i : (g.i - 1 + room.walls.length) % room.walls.length; text(g.at(x + z * fs * 2.2, -fs * .9), n1(cornerAngle(room, j)) + '°', h, 'ang', [`y.${j}.a`, `Кут ${wname(j)}–${wname((j + 1) % room.walls.length)}`]); } });
    if (k < G.length - 1) { const an = cornerAngle(room, g.i), z = g.at(b, 0); text([z[0] + (G[k + 1].at(0, -fs * 1.2)[0] - G[k + 1].at(0, 0)[0]) + (g.at(0, -fs * 1.2)[0] - g.at(0, 0)[0]), z[1] + (G[k + 1].at(0, -fs * 1.2)[1] - G[k + 1].at(0, 0)[1]) + (g.at(0, -fs * 1.2)[1] - g.at(0, 0)[1])], n1(an) + '°', 0, 'ang', [`y.${g.i}.a`, `Кут ${g.n}–${G[k + 1].n}`]); }
    text(g.at((a + b) / 2, Math.min(fs * .9, g.d * .2)), 'Стіна ' + g.n, h, 'cn');
  });
  const lab = []; // підписи вирізів: сусідні не налазять один на одного
  cuts.forEach(e => {
    const { g, j, c: u } = e, k = g.k, st = `class="chole${e.draft || e.out ? ' dr' : ''}"`, h = g.h - h0;
    if (e.dia) { const p = S(e.p); o += `<circle cx="${n1(p[0])}" cy="${n1(p[1])}" r="${n1(Math.max(e.dia / 2, fs * .2))}" ${st}/>`; return; }
    if (!e.edge) o += `<polygon points="${pts(e.q.map(S))}" ${st}/>`;
    const tw = fs * 2.6, E = e.s?.slice(-1), front = e.s?.[0] === 'F', cx = !e.edge ? (e.x0 + e.x1) / 2 : e.s === 'L' ? e.x1 + tw : e.s === 'R' ? e.x0 - tw : e.s.length > 1 ? (E === 'L' ? Math.max((e.x0 + e.x1) / 2, e.x0 + tw) : Math.min((e.x0 + e.x1) / 2, e.x1 - tw)) : (e.x0 + e.x1) / 2; let cy = !e.edge || e.s === 'L' || e.s === 'R' ? (e.y0 + e.y1) / 2 : front ? e.y0 - fs * .7 : e.y1 + fs * .7;
    if (e.edge) for (let n = 0; n < 6 && lab.some(l => l[0] === g && Math.abs(l[1] - cx) < fs * 4.6 && Math.abs(l[2] - cy) < fs * 1.05); n++) cy += (front ? -1 : 1) * fs * 1.1;
    lab.push([g, cx, cy]);
    if (e.edge && u.y !== null && (e.s === 'L' || e.s === 'R')) { const Fy = u.yr === 'F' ? [e.y1, g.D(e.x0)] : [0, e.y0], x = (e.x0 + e.x1) / 2; if (Fy[1] - Fy[0] > 1) { arrow(g.at(x, Fy[0]), g.at(x, Fy[1])); text(g.at(x + (e.s === 'L' ? 1 : -1) * fs * 1.1, (Fy[0] + Fy[1]) / 2), val(u.y), h, 'dt', [`q.${k}.${j}.y`, `${cutLabel(u)}: ${u.yr === 'F' ? 'від переднього краю' : 'від стіни'}`]); } }
    text(g.at(cx, cy - (e.edge ? 0 : fs * .5)), `${val(u.w)}×${val(u.h)}`, h, 'dt' + (u.w && u.h ? '' : ' q'), [`q.${k}.${j}.w`, `${cutLabel(u)}: ${e.edge ? 'ширина вирізу' : 'розмір уздовж стіни'}`]);
    if (!e.edge) { text(g.at(cx, cy + fs * .5), cutLabel(u), h, 'il'); const F = u.yr === 'B' ? [0, e.y0] : [e.y1, g.D(cx)], x = e.x1 - fs * .6; arrow(g.at(x, F[0]), g.at(x, F[1])); text(g.at(x + fs * .9, (F[0] + F[1]) / 2), val(u.y), h, 'dt' + q(u.y), [`q.${k}.${j}.y`, `${cutLabel(u)}: ${u.yr === 'B' ? 'від стіни' : 'від переднього краю'}`]); }
  });
  const X = all.map(p => p[0]), Y = all.map(p => p[1]), m = fs * .5, bx = [Math.min(...X) - m, Math.min(...Y) - m, Math.max(...X) + m, Math.max(...Y) + m];
  return `<svg class="draw ctopd" viewBox="${[bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]].map(n1).join(' ')}" role="img" aria-label="Стільниця, вигляд зверху">${o}${d}${t}</svg>`;
}
