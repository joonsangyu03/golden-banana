import * as THREE from 'three';

/** 둥근 원뿔(round cone) 하나. 여러 개를 부드럽게 합쳐 몸을 조각한다 */
export interface Prim { a: THREE.Vector3; b: THREE.Vector3; ra: number; rb: number; bone: number; k: number; fur: number; comb: [number, number, number]; s?: [number, number, number] }

function cone(p: THREE.Vector3, q: Prim) {
  const s = q.s; let px = p.x - q.a.x, py = p.y - q.a.y, pz = p.z - q.a.z, m = 1;
  if (s) { px /= s[0]; py /= s[1]; pz /= s[2]; m = Math.min(s[0], s[1], s[2]); }
  const bx = q.b.x - q.a.x, by = q.b.y - q.a.y, bz = q.b.z - q.a.z, l2 = bx * bx + by * by + bz * bz;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2)) : 0;
  return (Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (q.ra + (q.rb - q.ra) * t)) * m;
}
function field(p: THREE.Vector3, prims: Prim[]) {
  let d = 1e9;
  for (const q of prims) { const e = cone(p, q), k = q.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; }
  return d;
}

/** surface nets로 SDF를 메시화하고 뼈 가중치, 털 길이, 결 방향을 정점에 굽는다 */
export function sculpt(prims: Prim[], cell = 0.022): THREE.BufferGeometry {
  const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9), v = new THREE.Vector3();
  for (const q of prims) for (const c of [q.a, q.b]) { const r = Math.max(q.ra, q.rb) * Math.max(...(q.s ?? [1])) + cell * 2.5; lo.min(v.copy(c).subScalar(r)); hi.max(v.copy(c).addScalar(r)); }
  const nx = Math.ceil((hi.x - lo.x) / cell) + 1, ny = Math.ceil((hi.y - lo.y) / cell) + 1, nz = Math.ceil((hi.z - lo.z) / cell) + 1;
  const f = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[id(i, j, k)] = field(v.set(lo.x + i * cell, lo.y + j * cell, lo.z + k * cell), prims);
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], idx: number[] = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => f[id(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]);
    const m = c.reduce((a, x) => a + (x < 0 ? 1 : 0), 0); if (m === 0 || m === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
    vert[id(i, j, k)] = pos.length / 3; pos.push(lo.x + (i + x / n) * cell, lo.y + (j + y / n) * cell, lo.z + (k + z / n) * cell);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[id(i, j, k)] < 0;
    if (s !== f[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !s);
    if (s !== f[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !s);
    if (s !== f[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), fur = new Float32Array(N * 4);
  const p = new THREE.Vector3(), e = 0.004;
  for (let i = 0; i < N; i++) {
    p.fromArray(pos, i * 3); const g = (dx: number, dy: number, dz: number) => field(v.set(p.x + dx, p.y + dy, p.z + dz), prims);
    const n = new THREE.Vector3(g(e, 0, 0) - g(-e, 0, 0), g(0, e, 0) - g(0, -e, 0), g(0, 0, e) - g(0, 0, -e)).normalize(); n.toArray(nor, i * 3);
    const w = new Map<number, number>(); let sum = 0, len = 0, cx = 0, cy = 0, cz = 0;
    for (const q of prims) { const o = Math.exp(-Math.max(-0.05, cone(p, q)) / 0.013); w.set(q.bone, (w.get(q.bone) ?? 0) + o); sum += o; len += o * q.fur; cx += o * q.comb[0]; cy += o * q.comb[1]; cz += o * q.comb[2]; }
    const top = [...w.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), t = top.reduce((a, x) => a + x[1], 0);
    top.forEach(([b, x], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = x / t; });
    fur.set([cx / sum, cy / sum, cz / sum, len / sum], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setAttribute('fur', new THREE.BufferAttribute(fur, 4));
  geo.setIndex(idx); return geo;
}

/** 여러 단순 도형을 뼈 하나씩에 고정해 한 번에 그린다 */
export class RigidBuilder {
  private parts: { g: THREE.BufferGeometry; bone: number; color: THREE.Color }[] = [];
  add(g: THREE.BufferGeometry, bone: number, color: THREE.ColorRepresentation, m?: THREE.Matrix4) { const n = g.index ? g.toNonIndexed() : g; if (m) n.applyMatrix4(m); this.parts.push({ g: n, bone, color: new THREE.Color(color) }); return this; }
  build() {
    let n = 0; for (const p of this.parts) n += p.g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); let o = 0;
    for (const p of this.parts) { const c = p.g.attributes.position.count; pos.set(p.g.attributes.position.array, o * 3); nor.set(p.g.attributes.normal.array, o * 3); for (let i = o; i < o + c; i++) { p.color.toArray(col, i * 3); si[i * 4] = p.bone; sw[i * 4] = 1; } o += c; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return g;
  }
}
