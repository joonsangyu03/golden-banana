import { inside, type Region, type World } from '../sim/world';

const X0 = -18, Z0 = -50, W = 36, H = 92;
/** 1m 격자 A*. 바닥이 바뀔 때마다(world.version) 다시 굽는다 */
export class Nav {
  private version = -1; private cost = new Float32Array(W * H); gap = new Uint8Array(W * H); region: (Region | null)[] = new Array(W * H).fill(null);
  private g = new Float32Array(W * H); private from = new Int32Array(W * H); private stamp = new Int32Array(W * H); private run = 0;
  constructor(private world: World) {}

  cell(x: number, z: number) { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }
  cx(c: number) { return X0 + (c % W) + 0.5; }
  cz(c: number) { return Z0 + Math.floor(c / W) + 0.5; }

  bake() {
    if (this.version === this.world.version) return;
    this.version = this.world.version;
    for (let c = 0; c < W * H; c++) {
      const x = this.cx(c), z = this.cz(c); this.gap[c] = 0; this.cost[c] = 0; this.region[c] = null;
      let g = this.world.ground(x, z, 2.05);
      if (!g) { // 발판 사이의 좁은 틈은 점프로 건넌다
        if (x > 9.9 && x < 12.1 && z < -16 && z > -24.8) { this.gap[c] = 1; this.cost[c] = 2.2; this.region[c] = 'core'; }
        continue;
      }
      if (!g.solid.floor) continue;
      const blocked = this.world.solids.some((s) => s.active && !s.floor && s.y1 > g!.y + 0.2 && s.y0 < g!.y + 1.2 && inside(s, x, z, 0.42));
      if (blocked) continue;
      this.region[c] = g.solid.region;
      this.cost[c] = this.world.warned.has(g.solid.region) ? 25 : 1;
    }
  }
  walkable(x: number, z: number) { this.bake(); const c = this.cell(x, z); return c >= 0 && this.cost[c] > 0; }
  regionAt(x: number, z: number) { this.bake(); const c = this.cell(x, z); return c < 0 ? null : this.region[c]; }
  private nearest(x: number, z: number): number {
    const c = this.cell(Math.max(X0 + 0.1, Math.min(X0 + W - 0.1, x)), Math.max(Z0 + 0.1, Math.min(Z0 + H - 0.1, z)));
    if (this.cost[c] > 0 && !this.gap[c]) return c;
    let best = -1, bd = 1e9; const i0 = c % W, j0 = Math.floor(c / W);
    for (let j = Math.max(0, j0 - 5); j <= Math.min(H - 1, j0 + 5); j++) for (let i = Math.max(0, i0 - 5); i <= Math.min(W - 1, i0 + 5); i++) {
      const k = j * W + i; if (!(this.cost[k] > 0) || this.gap[k]) continue;
      const d = (this.cx(k) - x) ** 2 + (this.cz(k) - z) ** 2; if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  path(ax: number, az: number, bx: number, bz: number): number[] | null {
    this.bake();
    const s = this.nearest(ax, az), e = this.nearest(bx, bz);
    if (s < 0 || e < 0) return null;
    this.run++; const ex = e % W, ez = Math.floor(e / W);
    const h = (c: number) => { const dx = Math.abs((c % W) - ex), dz = Math.abs(Math.floor(c / W) - ez); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const heap: [number, number][] = [[h(s), s]]; this.g[s] = 0; this.stamp[s] = this.run; this.from[s] = -1;
    const push = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    while (heap.length) {
      const [f, c] = pop();
      if (c === e) { const out: number[] = []; for (let k = e; k !== -1; k = this.from[k]) out.push(k); return out.reverse(); }
      if (f > this.g[c] + h(c) + 1e-3) continue;
      const i = c % W, j = Math.floor(c / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const n = nj * W + ni; if (!(this.cost[n] > 0)) continue;
        if (di && dj && (!(this.cost[j * W + ni] > 0) || !(this.cost[nj * W + i] > 0) || this.gap[n] || this.gap[c])) continue;
        const g = this.g[c] + this.cost[n] * (di && dj ? 1.414 : 1);
        if (this.stamp[n] !== this.run || g < this.g[n] - 1e-4) { this.stamp[n] = this.run; this.g[n] = g; this.from[n] = c; push([g + h(n), n]); }
      }
    }
    return null;
  }
  /** 직선으로 걸어갈 수 있는가(틈과 예고 구역은 제외) */
  straight(ax: number, az: number, bx: number, bz: number) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.4);
    for (let i = 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      for (const [ox, oz] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) { const c = this.cell(x + ox, z + oz); if (c < 0 || !(this.cost[c] > 0) || this.gap[c] || this.cost[c] > 2) return false; }
    }
    return true;
  }
}
