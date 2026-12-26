// Прилипання до прямих країв на самому фото: край плитки, стелі, вікна. Два краї поруч дають кут.
// Прожилки, шпалери й шум не мають довгого рівного переходу, тому не ловляться. Чисті функції без браузера.
export function gray({ width: w, height: h, data }) {
  const a = new Float32Array(w * h), d = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = data[i * 4] * .3 + data[i * 4 + 1] * .59 + data[i * 4 + 2] * .11;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) { s += a[j * w + i]; n++; } d[y * w + x] = s / n; }
  return { w, h, d };
}
const HALF = 26, STEP = 2, CAP = 6; // пів довжини відрізка, крок уздовж, стеля для одного різкого місця
// прямі поруч із точкою: [сила, кут нормалі, відступ від точки]
function lines(g, cx, cy, r) {
  const px = (x, y) => { x = Math.max(0, Math.min(g.w - 1.001, x)); y = Math.max(0, Math.min(g.h - 1.001, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * g.w + i; return (g.d[o] * (1 - u) + g.d[o + 1] * u) * (1 - v) + (g.d[o + g.w] * (1 - u) + g.d[o + g.w + 1] * u) * v; };
  const R = Math.ceil(r), out = [], N = 2 * R + 3, val = new Float32Array(N + 2);
  const row = (t, keep) => {
    const nx = Math.cos(t), ny = Math.sin(t), s = [new Float32Array(N), new Float32Array(N)], c = [0, 0];
    for (let k = -HALF; k <= HALF; k += STEP) {
      const x = cx - ny * k, y = cy + nx * k, side = k < 0 ? 0 : 1; if (x < 1 || y < 1 || x > g.w - 2 || y > g.h - 2) continue; c[side]++;
      for (let i = -1; i <= N; i++) val[i + 1] = px(x + nx * (i - R - 1), y + ny * (i - R - 1));
      for (let i = 0; i < N; i++) { const v = (val[i + 2] - val[i]) / 2; s[side][i] += v / (1 + Math.abs(v) / CAP); }
    }
    // цілий край або лише його половина (кут, де край закінчується)
    const f = i => { const a = c[0] > 4 ? s[0][i] / c[0] : 0, b = c[1] > 4 ? s[1][i] / c[1] : 0; return Math.max(Math.abs(a + b) / 2, Math.max(Math.abs(a), Math.abs(b)) * .72); };
    for (let i = 1; i < N - 1; i++) { const z = f(i), a = f(i - 1), b = f(i + 1); if (z >= a && z > b) { const D = a + b - 2 * z; keep(z, t, i - R - 1 + (D ? (a - b) / (2 * D) : 0)); } }
  };
  for (let k = 0; k < 36; k++) row(k * Math.PI / 36, (z, t, p) => { if (Math.abs(p) <= r) out.push([z, t, p]); });
  return { out, fine(l) { let b = l; for (let k = -4; k <= 4; k++) row(l[1] + k * Math.PI / 180, (z, t, p) => { if (z > b[0] && Math.abs(p - l[2]) < 4) b = [z, t, p]; }); return b; } };
}
// { p, corner } або null
export function snap(g, cx, cy, r, min = .9) {
  const { out, fine } = lines(g, cx, cy, r), w = l => l[0] * (1 - .55 * Math.abs(l[2]) / r), best = a => a.reduce((m, l) => !m || w(l) > w(m) ? l : m, null);
  const ok = out.filter(l => l[0] > min), A0 = best(ok); if (!A0) return null; const A = fine(A0);
  const ang = l => { const d = Math.abs(l[1] - A[1]) % Math.PI; return Math.min(d, Math.PI - d); };
  const B0 = best(ok.filter(l => ang(l) > .7 && l[0] > A[0] * .3));
  if (B0) {
    const B = fine(B0), D = Math.sin(B[1] - A[1]), x = (A[2] * Math.sin(B[1]) - B[2] * Math.sin(A[1])) / D, y = (B[2] * Math.cos(A[1]) - A[2] * Math.cos(B[1])) / D;
    if (Math.hypot(x, y) <= r * .6) return { p: [cx + x, cy + y], corner: true };
  }
  return { p: [cx + Math.cos(A[1]) * A[2], cy + Math.sin(A[1]) * A[2]], corner: false };
}
