/** 납작 마커로 그은 글자. 획마다 털 자국과 마른 끝이 있고, 획이 겹치면 밝아진다. 글자는 직접 디자인한 획 목록이다 */
type P = [number, number]; type Stroke = P[];
const rng = (s: number) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
/** 0~1 상자 안의 획. 오른쪽으로 누운 몸통과 튀어나온 팔이 특징 */
const GLYPH: Record<string, { w: number; s: Stroke[] }> = {
  G: { w: 0.8, s: [[[0.78, 0.16], [0.5, 0.0], [0.16, 0.2], [0.04, 0.62], [0.2, 0.98], [0.52, 0.94], [0.68, 0.66]], [[0.4, 0.6], [0.86, 0.52]]] },
  O: { w: 0.74, s: [[[0.5, 0.02], [0.16, 0.2], [0.04, 0.66], [0.22, 1.0], [0.52, 0.86], [0.68, 0.38], [0.5, 0.02]]] },
  L: { w: 0.62, s: [[[0.3, -0.08], [0.1, 0.98]], [[0.02, 0.95], [0.66, 0.84]]] },
  D: { w: 0.78, s: [[[0.28, 0.0], [0.08, 1.04]], [[0.06, 0.07], [0.52, 0.06], [0.76, 0.36], [0.56, 0.82], [0.02, 0.98]]] },
  E: { w: 0.66, s: [[[0.24, 0.0], [0.06, 1.0]], [[0.16, 0.05], [0.74, -0.04]], [[0.12, 0.5], [0.58, 0.44]], [[0.02, 0.98], [0.64, 0.9]]] },
  N: { w: 0.84, s: [[[0.22, 0.0], [0.04, 1.06]], [[0.2, 0.02], [0.58, 0.98]], [[0.86, -0.12], [0.58, 1.0]]] },
  B: { w: 0.74, s: [[[0.26, -0.02], [0.06, 1.04]], [[0.12, 0.05], [0.56, 0.02], [0.64, 0.26], [0.16, 0.49]], [[0.18, 0.48], [0.66, 0.54], [0.6, 0.88], [0.0, 1.0]]] },
  A: { w: 0.82, s: [[[0.5, -0.04], [0.0, 1.04]], [[0.46, 0.0], [0.72, 1.02]], [[0.1, 0.68], [0.84, 0.58]]] },
};
const curve = (p: Stroke, n: number): P[] => { if (p.length === 2) return Array.from({ length: n + 1 }, (_, i) => [p[0][0] + ((p[1][0] - p[0][0]) * i) / n, p[0][1] + ((p[1][1] - p[0][1]) * i) / n + Math.sin((i / n) * 3.14) * -0.012]); const o: P[] = []; for (let i = 0; i <= n; i++) { const u = (i / n) * (p.length - 1), k = Math.min(p.length - 2, Math.floor(u)), t = u - k, q = (j: number) => p[Math.max(0, Math.min(p.length - 1, j))], [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)], f = (x: 0 | 1) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t); o.push([f(0), f(1)]); } return o; };
/** 획 하나를 제 층에 긋고 반투명하게 얹는다 */
export function stroke(c: CanvasRenderingContext2D, pts: P[], w: number, col: string, seed: number, dry = 0.16, alpha = 0.9) {
  const W = c.canvas.width, H = c.canvas.height, L = document.createElement('canvas'); L.width = W; L.height = H; const g = L.getContext('2d')!, r = rng(seed * 97 + 13), n = pts.length - 1, nor = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] as P; }), M = Math.max(14, Math.round(w / 1.15)); g.strokeStyle = col; g.lineCap = 'butt'; const wet = r() * 6;
  for (let m = 0; m <= M; m++) { const o = (m / M - 0.5) * w, s0 = Math.floor(r() * n * 0.035), end = n - Math.floor(r() ** 3 * n * dry), ink = 0.8 + 0.2 * (0.5 + 0.5 * Math.sin(m * 0.55 + wet)) * (0.7 + r() * 0.3); g.lineWidth = (w / M) * (1.5 + r() * 0.5); let on = false; g.globalAlpha = ink; g.beginPath(); for (let i = s0; i <= end; i++) { const u = i / n, gap = r() < 0.004 + Math.max(0, u - 0.62) * dry * 0.7; const x = pts[i][0] + nor[i][0] * o, y = pts[i][1] + nor[i][1] * o; if (gap) { on = false; i += 1; continue; } g[on ? 'lineTo' : 'moveTo'](x, y); on = true; } g.stroke(); }
  // 누른 자리와 뗀 자리는 진하다
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = w * 0.05; for (const i of [Math.min(n, 1), Math.max(0, n - 1)]) { g.beginPath(); g.moveTo(pts[i][0] - nor[i][0] * w * 0.5, pts[i][1] - nor[i][1] * w * 0.5); g.lineTo(pts[i][0] + nor[i][0] * w * 0.5, pts[i][1] + nor[i][1] * w * 0.5); g.stroke(); } c.save(); c.globalAlpha = alpha; c.drawImage(L, 0, 0); c.restore();
}
/** 두 줄로 쌓은 제목. 글자마다 높이와 기울기가 달라 서로 맞물린다 */
export function logo(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 760; const c = cv.getContext('2d')!; const rows: [string, number, number, number, string, number][] = [['GOLDEN', 60, 66, 262, '#fff6e4', -0.075], ['BANANA', 28, 372, 268, '#ffe04a', -0.075]]; let seed = 1;
  for (const [t, x0, y0, h, col, tilt] of rows) { let x = x0; [...t].forEach((ch, i) => { const g = GLYPH[ch], k = 1 + [0.1, -0.07, 0.05, -0.02, 0.07, -0.04][i], hh = h * k, w = h * 0.84, y = y0 + (h - hh) * 0.5 + [0, 12, -8, 10, -6, 8][i]; for (const s of g.s) { const big = s.length > 2, p = curve(s, big ? 90 : 46).map(([a, b]) => { const X = x + a * w, Y = y + b * hh; return [X, Y + (X - 100) * tilt + 78] as P; }); stroke(c, p, h * 0.2, col, seed++, big ? 0.05 : 0.13); } x += g.w * w + h * 0.035; }); }
  const u: P[] = Array.from({ length: 60 }, (_, i) => [330 + i * 11.6, 722 - i * 1.05 + Math.sin(i / 19) * -9]); stroke(c, u, 34, '#f27a4e', 77, 0.5, 0.97); return cv;
}
/** 제목 밑에 긋는 한 획 */
export function under(col: string, seed = 5): string { const cv = document.createElement('canvas'); cv.width = 520; cv.height = 44; const c = cv.getContext('2d')!; stroke(c, Array.from({ length: 60 }, (_, i) => [12 + i * 8.3, 26 - i * 0.12 + Math.sin(i / 16) * -5] as P), 19, col, seed, 0.6, 0.95); return cv.toDataURL(); }
