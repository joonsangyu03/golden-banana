/** 도깨비 마을. 술래잡기의 땅. 단위 m, 북쪽이 -Z, 가운데가 0. 그림과 판정이 같은 자료를 쓴다 */
export const HALF = 34;
export interface Box { x: number; z: number; hx: number; hz: number; h: number; kind: 'house' | 'wall' | 'rim' | 'tree' | 'well' | 'jar' | 'tower'; yaw?: number }
/** 낮은 담. 넘어갈 수 있다. ax가 참이면 x쪽으로 긴 담 */
export interface Low { x: number; z: number; len: number; ax: boolean }
/** 병풍. 넘어뜨리면 길을 막는다. ax가 참이면 넘어졌을 때 x쪽으로 길을 막는다 */
export interface Fold { x: number; z: number; ax: boolean }
const H = (x: number, z: number, hx: number, hz: number): Box => ({ x, z, hx, hz, h: 4.4, kind: 'house' }), W = (x: number, z: number, hx: number, hz: number): Box => ({ x, z, hx, hz, h: 2.3, kind: 'wall' });
const R = HALF, rim: Box[] = [{ x: 0, z: -R - 0.6, hx: R + 1.2, hz: 0.6, h: 3.4, kind: 'rim' }, { x: 0, z: R + 0.6, hx: R + 1.2, hz: 0.6, h: 3.4, kind: 'rim' }, { x: -R - 0.6, z: 0, hx: 0.6, hz: R + 1.2, h: 3.4, kind: 'rim' }, { x: R + 0.6, z: 0, hx: 0.6, hz: R + 1.2, h: 3.4, kind: 'rim' }];
/** 대문 둘. 테두리 담에 붙어 있고 열리면 밖으로 나간다 */
export const GATES = [{ x: -R + 0.2, z: -13, dx: -1, dz: 0 }, { x: R - 0.2, z: 14, dx: 1, dz: 0 }];
export const BOXES: Box[] = [
  ...rim,
  H(-20, -22, 5.2, 3.2), H(1, -25, 4.6, 3), H(21, -20, 3.4, 5), H(-23, 2, 3.2, 5.4), H(-3.5, -7.5, 4.4, 3), H(22, 2, 3.6, 3.4), H(-18, 23, 5, 3.2), H(4, 24, 4.4, 3), H(24, 24, 3.4, 4.2), H(7.5, 7.5, 3.2, 3.8),
  W(-11, -17, 0.35, 5), W(-14.6, -12.35, 3.95, 0.35), W(11.5, -25.5, 0.35, 4), W(12.4, -12, 4.6, 0.35), W(10.8, -6.5, 0.35, 3), W(-12.5, 6.5, 0.35, 5), W(-9, 11.85, 3.85, 0.35), W(-9.5, 27.5, 0.35, 4), W(15.5, 14.5, 0.35, 4.5), W(18.5, 10.35, 3.35, 0.35), W(-28.5, -14, 3, 0.35), W(29, -8.5, 3, 0.35), W(-27.5, 14.5, 3.6, 0.35), W(14.5, 28.5, 0.35, 3.4), W(1.2, 14.6, 4.2, 0.35),
  { x: 0, z: 0.4, hx: 1.25, hz: 1.25, h: 1.1, kind: 'well' }, ...([[-29, -28], [30, -29], [-30, 29], [29.5, 30.5], [-16, 14.5], [15, -18.5], [28.5, 9], [-6, 18.5], [6, -17], [-29.5, -5.5]] as const).map(([x, z]): Box => ({ x, z, hx: 0.6, hz: 0.6, h: 6, kind: 'tree' })), ...([[-15.4, -18.5], [26, -13.4], [-18.2, 9.5], [10.4, 20.5], [26.5, 17.8]] as const).map(([x, z]): Box => ({ x, z, hx: 1.1, hz: 0.7, h: 1.1, kind: 'jar' })), { x: -30.4, z: 6.8, hx: 0.9, hz: 0.9, h: 7, kind: 'tower' },
];
/** 넘는 담 */
export const LOWS: Low[] = [{ x: -11, z: -10.3, len: 3.4, ax: false }, { x: 11.5, z: -19.2, len: 4.2, ax: false }, { x: -12.5, z: -0.4, len: 3.4, ax: false }, { x: 15.5, z: 21.2, len: 3.8, ax: false }, { x: -9.5, z: 21, len: 4.4, ax: false }, { x: 21.5, z: -8.4, len: 7.6, ax: true }, { x: -18.4, z: 14.5, len: 3.2, ax: true }, { x: 8.4, z: 14.6, len: 5, ax: true }];
/** 병풍 자리. 좁은 길목 */
export const FOLDS: Fold[] = [{ x: -11, z: -23.7, ax: true }, { x: 6.9, z: -12, ax: false }, { x: 18.4, z: -13.7, ax: true }, { x: -20.3, z: -13, ax: false }, { x: -5, z: 13.6, ax: false }, { x: 3.4, z: 3.4, ax: true }, { x: 12.6, z: 10.2, ax: true }, { x: -16.8, z: 3.4, ax: true }, { x: 22, z: 17.6, ax: false }, { x: -13.8, z: 27.6, ax: false }, { x: 0.4, z: 19.4, ax: false }, { x: 16.5, z: -2, ax: true }];
/** 초롱 일곱 자리. 다섯을 밝히면 대문이 깬다 */
export const LAMPS: [number, number][] = [[-27, -21], [-5.5, -18.2], [28, -20], [-8, 2.6], [16.8, 5.4], [-23, 17.8], [9.6, 27.8]];
export const NEED = 5;
/** 빨랫줄. 잡힌 종이를 집게로 걸어 두는 곳 */
export const LINES: [number, number][] = [[-15, -28.6], [15.4, -22.6], [-17.6, -6], [27, -3.6], [-27, 23.5], [20, 29.4], [2.4, 11.2]];
export const WELL = { x: 0, z: 0.4 };
export const SPAWN: [number, number][] = [[-7, 31], [0, 31], [18, 31], [-26, 31]], SEEK: [number, number] = [0, -20.5];
/** 도망치다 들를 자리. 넓게 흩어 둔다 */
export const SPOTS: [number, number][] = [[-31, -31], [-12.5, -30], [8, -30.5], [27.5, -30], [-31, -9], [-14, -8], [7.5, -9], [31, -13], [-17, 10], [-5, 8], [13.5, 1], [31, 5.5], [-31, 19], [-13, 18], [6, 18], [20, 16], [-24, 30], [-3, 29], [18.5, 25], [30.5, 19], [0, -13], [-19, -3], [16, -29]];

/** 길찾기 격자. 1m 칸. 값: 0 빈 길, 1 막힘, 2 넘는 담, 3+i 병풍 i */
export const N = HALF * 2; const grid = new Uint8Array(N * N);
export const cell = (x: number, z: number) => { const i = Math.max(0, Math.min(N - 1, Math.floor(x + HALF))), j = Math.max(0, Math.min(N - 1, Math.floor(z + HALF))); return j * N + i; }; export const mid = (c: number): [number, number] => [(c % N) - HALF + 0.5, Math.floor(c / N) - HALF + 0.5];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, z] = mid(j * N + i); if (BOXES.some((b) => Math.abs(x - b.x) < b.hx + 0.42 && Math.abs(z - b.z) < b.hz + 0.42)) grid[j * N + i] = 1; }
for (const l of LOWS) for (let k = -l.len / 2; k <= l.len / 2; k += 0.5) { const c = cell(l.x + (l.ax ? k : 0), l.z + (l.ax ? 0 : k)); if (grid[c] === 0) grid[c] = 2; } FOLDS.forEach((f, i) => { for (const k of [-0.8, 0, 0.8]) { const c = cell(f.x + (f.ax ? k : 0), f.z + (f.ax ? 0 : k)); if (grid[c] === 0) grid[c] = 3 + i; } });
export const GRID = grid;
/** 칸 하나를 지나는 값. down은 넘어진 병풍들 */
const cost = (v: number, down: boolean[], seek: boolean) => (v === 1 ? 0 : v === 2 ? (seek ? 6 : 2.5) : v > 2 && down[v - 3] ? (seek ? 9 : 3) : 1);
const g = new Float32Array(N * N), from = new Int32Array(N * N), heap: number[] = [], key = new Float32Array(N * N);
const up = (i: number) => { while (i > 0) { const p = (i - 1) >> 1; if (key[heap[p]] <= key[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, dn = (i: number) => { for (;;) { let m = i; const a = i * 2 + 1, b = a + 1; if (a < heap.length && key[heap[a]] < key[heap[m]]) m = a; if (b < heap.length && key[heap[b]] < key[heap[m]]) m = b; if (m === i) return; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
/** A*. fear가 있으면 그 둘레를 비싸게 쳐서 피해 간다 */
export function route(ax: number, az: number, bx: number, bz: number, down: boolean[], seek: boolean, fear?: { x: number; z: number; r: number }): [number, number][] {
  let s = cell(ax, az), e = cell(bx, bz); const near = (c: number) => { if (grid[c] !== 1) return c; const i = c % N, j = (c / N) | 0; let best = c, bd = 99; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const p = i + x, q = j + y; if (p < 0 || q < 0 || p >= N || q >= N || grid[q * N + p] === 1) continue; const d = x * x + y * y; if (d < bd) { bd = d; best = q * N + p; } } return best; }; s = near(s); e = near(e); g.fill(1e9); heap.length = 0; g[s] = 0; from[s] = -1; const ex = e % N, ez = (e / N) | 0, est = (c: number) => { const dx = Math.abs((c % N) - ex), dz = Math.abs(((c / N) | 0) - ez); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); }; key[s] = est(s); heap.push(s);
  while (heap.length) { const c = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; dn(0); } if (c === e) break; const i = c % N, j = (c / N) | 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { if (!x && !y) continue; const p = i + x, q = j + y; if (p < 0 || q < 0 || p >= N || q >= N) continue; const n = q * N + p, v = cost(grid[n], down, seek); if (!v) continue; if (x && y && (!cost(grid[j * N + p], down, seek) || !cost(grid[q * N + i], down, seek))) continue; let w = (x && y ? 1.414 : 1) * v; if (fear) { const f = Math.hypot(p + 0.5 - HALF - fear.x, q + 0.5 - HALF - fear.z); if (f < fear.r) w += (fear.r - f) * 2.2; } const d = g[c] + w; if (d < g[n] - 1e-4) { const isNew = g[n] === 1e9; g[n] = d; from[n] = c; key[n] = d + est(n); if (isNew) { heap.push(n); up(heap.length - 1); } else { const k = heap.indexOf(n); if (k >= 0) up(k); else { heap.push(n); up(heap.length - 1); } } } } }
  if (g[e] === 1e9) return []; const o: [number, number][] = []; let c = e, n = 0; while (c >= 0 && n++ < 400) { o.push(mid(c)); c = from[c]; } o.reverse(); o.shift(); return o;
}
/** 눈길이 닿는가. 높이 1.5m가 넘는 것만 가린다 */
export function sight(ax: number, az: number, bx: number, bz: number): boolean { const dx = bx - ax, dz = bz - az; for (const b of BOXES) { if (b.h < 1.5 || b.kind === 'tree') continue; let t0 = 0, t1 = 1; let ok = true; for (const [p, d, c, h] of [[ax, dx, b.x, b.hx], [az, dz, b.z, b.hz]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p - c) > h) { ok = false; break; } } else { let a = (c - h - p) / d, z = (c + h - p) / d; if (a > z) [a, z] = [z, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, z); if (t0 > t1) { ok = false; break; } } } if (ok) return false; } return true; }
/** 부딪히는 것 밖으로 */
export function shove(p: { x: number; z: number }, r: number, down: boolean[], over: boolean) {
  for (const b of BOXES) box(p, r, b.x, b.z, b.hx, b.hz); if (!over) { for (const l of LOWS) box(p, r, l.x, l.z, l.ax ? l.len / 2 : 0.3, l.ax ? 0.3 : l.len / 2); FOLDS.forEach((f, i) => { if (down[i]) box(p, r, f.x, f.z, f.ax ? 1.35 : 0.45, f.ax ? 0.45 : 1.35); }); }
}
function box(p: { x: number; z: number }, r: number, x: number, z: number, hx: number, hz: number) { const dx = p.x - x, dz = p.z - z, ox = hx + r - Math.abs(dx), oz = hz + r - Math.abs(dz); if (ox <= 0 || oz <= 0) return; if (Math.abs(dx) > hx && Math.abs(dz) > hz) { const cx = Math.abs(dx) - hx, cz = Math.abs(dz) - hz, d = Math.hypot(cx, cz); if (d >= r) return; const k = d > 1e-4 ? r / d : 1; p.x = x + Math.sign(dx) * (hx + cx * k); p.z = z + Math.sign(dz) * (hz + cz * k); return; } if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; }
