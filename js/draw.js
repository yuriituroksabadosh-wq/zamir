import { layout, resolve, TYPES, wname, wlen, hAt, itemName, color, cornerAngle, roomH } from './geo.js';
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
  segs.forEach((s, i) => {
    const w = room.walls[i], t = s.t, L = s.L, pe = i || room.closed ? segs[(i + segs.length - 1) % segs.length].ext : 0;
    let g = `<polygon points="${pts([[0, 0], [L, 0], [L + s.ext, -t], [-pe, -t]])}" class="wall${i === sel ? ' on' : ''}"/>`;
    w.items.forEach(it => {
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
  const list = w.items.map(it => ({ it, r: resolve(room, w, it) })).sort((a, b) => (a.r.kind === 'point') - (b.r.kind === 'point') || b.r.w * b.r.h - a.r.w * a.r.h);
  const arrow = (xa, ya, xb, yb) => `<path d="M${n1(xa)} ${n1(ya)}L${n1(xb)} ${n1(yb)}" class="dim"/><circle cx="${n1(xa)}" cy="${n1(ya)}" r="${n1(fs * .1)}" class="dimd"/><circle cx="${n1(xb)}" cy="${n1(yb)}" r="${n1(fs * .1)}" class="dimd"/>`;
  list.forEach(({ it, r }) => {
    const c = color(it), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    if (r.pts) {
      const q = r.pts.map(p => n1(p[0]) + ',' + Y(p[1])).join(' '), sw = n1(Math.max(r.d, fs * .22));
      o += `<polyline points="${q}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"${it.id === sel ? '' : ' stroke-opacity=".75"'}${r.draft.length ? ' stroke-dasharray="60 40"' : ''}/><circle cx="${n1(r.pts[0][0])}" cy="${Y(r.pts[0][1])}" r="${n1(Math.max(r.d * .7, fs * .26))}" fill="#fff" stroke="${c}" stroke-width="${n1(fs * .1)}"/>`;
      (it.segs || []).forEach((s, k) => { const a = r.pts[k], b = r.pts[k + 1], v = s.d === 'U' || s.d === 'D', m = [(a[0] + b[0]) / 2, H - (a[1] + b[1]) / 2], g = fs * .62, t = s.l === null ? '?' : String(n1(s.l)), bw = t.length * fs * .42; labels += text(put(v ? [[m[0] + g, m[1]], [m[0] - g, m[1]]] : [[m[0], m[1] - g], [m[0], m[1] + g]], v ? fs * .75 : bw, v ? bw : fs * .75), t, fs * .72, 'dt' + (s.l === null ? ' q' : ''), v ? -90 : 0); });
      if (link) hits += `<polyline points="${q}" fill="none" stroke="transparent" stroke-width="${n1(fs * 1.5)}" data-go="i/${it.id}" role="button" tabindex="0" aria-label="${esc(itemName(it))}"/>`;
      return;
    }
    const st = `fill="${r.kind === 'cut' ? '#fff' : c}" ${r.kind === 'box' ? 'fill-opacity=".28"' : ''} stroke="${c}" class="it${it.id === sel ? ' on' : ''}"${r.draft.length ? ' stroke-dasharray="30 24"' : ''}`;
    if (r.kind === 'point' && r.round) o += `<circle cx="${n1(cx)}" cy="${Y(cy)}" r="${n1(Math.max(r.w / 2, fs * .24))}" ${st}/>`;
    else o += `<rect x="${n1(r.x)}" y="${Y(r.y + r.h)}" width="${n1(r.w)}" height="${n1(r.h)}" ${st}/>`;
    if (it.type === 'window') o += `<path d="M${n1(cx)} ${Y(r.y)}V${Y(r.y + r.h)}" stroke="${c}" class="thin"/>`;
    if (it.gang) for (let k = 0; k < it.gang; k++) { const q = 40 + 71 * k; o += `<circle cx="${n1(it.vert ? cx : r.x + q)}" cy="${Y(it.vert ? r.y + q : cy)}" r="24" fill="#fff"/>`; }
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
    const ty = pt ? cy : it.yr === 'C' ? r.y + r.h : r.y, fy = it.yr === 'C' ? r.ceil : 0;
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

// позначки на фото: координати 0…1
export function marks(ph) {
  const W = ph.w, H = ph.h, f = Math.max(W, H) / 34;
  return (ph.marks || []).map((m, i) => {
    const x = m.x * W, y = m.y * H;
    if (m.t === 'txt') return label(x, y, m.v, f, i, m.c, m.on);
    if (m.t === 'ang') {
      const P = [[m.x, m.y], [m.xv, m.yv], [m.x2, m.y2]].filter(p => p[0] !== undefined).map(p => [p[0] * W, p[1] * H]), dot = p => `<circle cx="${p[0]}" cy="${p[1]}" r="${f * (m.hold ? .75 : .25)}" fill="${m.hold ? '#ffd40055' : '#ffd400'}" stroke="#15120f" stroke-width="${f * .1}"/>`;
      let q = 'M' + P.map(p => p.join(' ')).join('L'), at = null;
      if (P[2]) {
        const [a, v, b] = P, u = [a, b].map(p => { const l = Math.hypot(p[0] - v[0], p[1] - v[1]) || 1; return [(p[0] - v[0]) / l, (p[1] - v[1]) / l, l]; }), r = Math.min(f * 2.2, u[0][2] * .6, u[1][2] * .6), s = u[0][0] * u[1][1] - u[0][1] * u[1][0] > 0 ? 1 : 0, big = m.big ? 1 : 0;
        q += `M${v[0] + u[0][0] * r} ${v[1] + u[0][1] * r}A${r} ${r} 0 ${big} ${big ? 1 - s : s} ${v[0] + u[1][0] * r} ${v[1] + u[1][1] * r}`;
        let mx = u[0][0] + u[1][0], my = u[0][1] + u[1][1], l = Math.hypot(mx, my); if (l < .1) { mx = -u[0][1]; my = u[0][0]; l = 1; } if (big) l = -l;
        at = [v[0] + mx / l * f * 3.4, v[1] + my / l * f * 3.4].map((z, j) => Math.max(f * 2, Math.min([W, H][j] - f * 2, z)));
      }
      return `<path d="${q}" stroke="#15120f" stroke-width="${f * .3}" fill="none"/><path d="${q}" stroke="${m.c || '#ffd400'}" stroke-width="${f * (m.on ? .22 : .15)}" fill="none"/>` + (m.hold || P.length < 3 ? P.map(dot).join('') : '') + (m.v && at ? label(at[0], at[1], m.v, f, i, m.c, m.on) : '');
    }
    const x2 = m.x2 * W, y2 = m.y2 * H, a = Math.atan2(y2 - y, x2 - x), q = f * .5;
    const tick = (px, py) => `M${px + Math.sin(a) * q} ${py - Math.cos(a) * q}L${px - Math.sin(a) * q} ${py + Math.cos(a) * q}`;
    const p = `M${x} ${y}L${x2} ${y2}${tick(x, y)}${tick(x2, y2)}`;
    return `<path d="${p}" stroke="#15120f" stroke-width="${f * .3}" fill="none"/><path d="${p}" stroke="${m.c || '#ffd400'}" stroke-width="${f * (m.on ? .22 : .15)}" fill="none"/>` + (m.hold ? [[x, y], [x2, y2]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${f * .75}" fill="#ffd40055" stroke="#15120f" stroke-width="${f * .12}"/>`).join('') : '') + (m.v ? label((x + x2) / 2, (y + y2) / 2, m.v, f, i, m.c, m.on) : '');
  }).join('');
}
const label = (x, y, v, f, i, c, on) => {
  const w = (String(v).length * .6 + .8) * f;
  return `<g data-mark="${i}"><rect x="${x - w / 2}" y="${y - f * .75}" width="${w}" height="${f * 1.5}" rx="${f * .25}" fill="${c || '#ffd400'}" stroke="#15120f" stroke-width="${f * (on ? .2 : .06)}"/><text x="${x}" y="${y}" dy=".35em" font-size="${f}" font-weight="700" text-anchor="middle" fill="#15120f" font-family="Arial,sans-serif">${esc(v)}</text></g>`;
};
