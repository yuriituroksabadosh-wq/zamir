// Прилипання до кутів на самому фото (Ші — Томасі + уточнення між пікселями). Чисті функції без браузера.
export function gray({ width: w, height: h, data }) {
  const a = new Float32Array(w * h), d = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = data[i * 4] * .3 + data[i * 4 + 1] * .59 + data[i * 4 + 2] * .11;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) { s += a[j * w + i]; n++; } d[y * w + x] = s / n; }
  return { w, h, d };
}
const W = 3;
export function corner(g, cx, cy, r, min = 8) {
  const at = (x, y) => g.d[y * g.w + x], x0 = Math.max(1 + W, Math.floor(cx - r)), x1 = Math.min(g.w - 2 - W, Math.ceil(cx + r)), y0 = Math.max(1 + W, Math.floor(cy - r)), y1 = Math.min(g.h - 2 - W, Math.ceil(cy + r));
  const n = x1 - x0 + 1 + 2 * W, m = y1 - y0 + 1 + 2 * W; if (n <= 2 * W || m <= 2 * W) return null;
  const I = [0, 1, 2].map(() => new Float64Array((n + 1) * (m + 1))), N = n + 1; // інтегральні суми добутків градієнтів
  for (let j = 0; j < m; j++) { const s = [0, 0, 0]; for (let i = 0; i < n; i++) {
    const x = x0 - W + i, y = y0 - W + j, gx = (at(x + 1, y) - at(x - 1, y)) / 2, gy = (at(x, y + 1) - at(x, y - 1)) / 2;
    [gx * gx, gx * gy, gy * gy].forEach((v, k) => { s[k] += v; I[k][(j + 1) * N + i + 1] = I[k][j * N + i + 1] + s[k]; });
  } }
  let best = null, top = 0; const A = (2 * W + 1) ** 2;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const q = Math.hypot(x - cx, y - cy) / r; if (q > 1) continue;
    const i = x - x0, j = y - y0, [a, b, c] = I.map(t => (t[(j + 2 * W + 1) * N + i + 2 * W + 1] - t[j * N + i + 2 * W + 1] - t[(j + 2 * W + 1) * N + i] + t[j * N + i]) / A);
    const l = (a + c) / 2 - Math.sqrt(((a - c) / 2) ** 2 + b * b), z = l * (1 - .6 * q); if (l > min && z > top) { top = z; best = [x, y]; }
  }
  if (!best) return null;
  let [px, py] = best;
  for (let k = 0; k < 4; k++) {
    let a = 0, b = 0, c = 0, u = 0, v = 0; const X = Math.round(px), Y = Math.round(py); if (X < 7 || Y < 7 || X > g.w - 8 || Y > g.h - 8) break;
    for (let y = Y - 5; y <= Y + 5; y++) for (let x = X - 5; x <= X + 5; x++) { const gx = (at(x + 1, y) - at(x - 1, y)) / 2, gy = (at(x, y + 1) - at(x, y - 1)) / 2; a += gx * gx; b += gx * gy; c += gy * gy; u += gx * gx * x + gx * gy * y; v += gx * gy * x + gy * gy * y; }
    const D = a * c - b * b; if (D < 1e-3) break; const nx = (c * u - b * v) / D, ny = (a * v - b * u) / D;
    if (Math.hypot(nx - best[0], ny - best[1]) > 5) break; px = nx; py = ny;
  }
  return [px, py];
}
