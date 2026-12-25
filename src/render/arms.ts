import * as THREE from 'three';
import { ARMS, WEAPON } from '../sim/config';
import type { Simulation } from '../sim/sim';
import { CRATES } from '../sim/world';
import { nut } from './toys';

const M = (c: string, r = 0.6, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; return o; };
const wood = M('#a9774a', 0.8), dark = M('#173b40', 0.6), cream = M('#fff1dc', 0.6), coral = M('#e4674f', 0.45), teal = M('#2f7f82', 0.45), steel = M('#dfe8ea', 0.22, { metalness: 0.75 }), brass = M('#b98a5a', 0.35, { metalness: 0.6 });
const melonTex = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d')!; g.fillStyle = '#7dbb6a'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#2f6b45'; for (let i = 0; i < 8; i++) { g.beginPath(); for (let y = 0; y <= 32; y += 4) g.lineTo(i * 16 + 4 + Math.sin(y * 0.7 + i) * 2, y); for (let y = 32; y >= 0; y -= 4) g.lineTo(i * 16 + 10 + Math.sin(y * 0.6 + i * 2) * 2, y); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
let melonM: THREE.Material | null = null;
/** 장난감 무기. 앞은 +z. 금색은 목표물 전용이라 쓰지 않는다 */
export function weaponMesh(k: number): THREE.Group {
  const g = new THREE.Group(), C = (a: number, b: number, h: number, n = 16) => new THREE.CylinderGeometry(a, b, h, n), H = Math.PI / 2;
  if (k === WEAPON.gun) { g.add(mesh(new THREE.CapsuleGeometry(0.075, 0.2, 6, 14), coral, 0, 0.03, 0.06, H), mesh(C(0.04, 0.045, 0.2), cream, 0, 0.04, 0.27, H), mesh(new THREE.TorusGeometry(0.05, 0.018, 8, 18), dark, 0, 0.04, 0.37), mesh(new THREE.CapsuleGeometry(0.038, 0.11, 5, 10), dark, 0, -0.09, -0.02, 0.3), mesh(new THREE.SphereGeometry(0.062, 14, 10), teal, 0, 0.12, 0.02), mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 14), dark, 0, -0.05, 0.08, 0, H)); }
  else if (k === WEAPON.bazooka) { const bam = M('#9dbb6b', 0.6), ring = M('#6c8a43', 0.7); g.add(mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.92, 20, 1, true), Object.assign(bam, { side: THREE.DoubleSide }), 0, 0.1, 0.08, H)); for (const z of [-0.32, -0.02, 0.28]) g.add(mesh(new THREE.TorusGeometry(0.122, 0.017, 8, 22), ring, 0, 0.1, z)); g.add(mesh(new THREE.TorusGeometry(0.135, 0.03, 8, 22), coral, 0, 0.1, 0.54), mesh(new THREE.CapsuleGeometry(0.034, 0.12, 5, 10), wood, 0, -0.08, 0.06, 0.2), mesh(new THREE.CapsuleGeometry(0.034, 0.1, 5, 10), wood, 0, -0.07, 0.3), mesh(new THREE.SphereGeometry(0.1, 14, 10), M('#7b5a40', 0.95), 0, 0.1, 0.5)); }
  else if (k === WEAPON.sword) { const s = new THREE.Shape(); s.moveTo(-0.045, 0); s.quadraticCurveTo(-0.09, 0.4, 0.09, 0.78); s.quadraticCurveTo(0.12, 0.42, 0.055, 0); s.closePath(); const b = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 14 }); b.translate(0, 0.06, -0.009); const q = new THREE.Group(); q.add(mesh(b, steel), mesh(new THREE.SphereGeometry(0.095, 18, 10, 0, 6.2832, 0, 1.4), brass, 0, 0.03, 0, Math.PI), mesh(new THREE.CapsuleGeometry(0.03, 0.12, 5, 10), coral, 0, -0.06), mesh(new THREE.SphereGeometry(0.042, 12, 10), brass, 0, -0.16)); q.rotation.set(0.75, -H, 0, 'YXZ'); g.add(q); }
  else if (k === WEAPON.bomb) { melonM ??= new THREE.MeshStandardMaterial({ map: melonTex(), roughness: 0.4 }); g.add(mesh(new THREE.SphereGeometry(0.17, 24, 18), melonM, 0, 0.08, 0.06), mesh(C(0.035, 0.045, 0.06), dark, 0, 0.26, 0.06), mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14, 2.4), cream, 0.05, 0.29, 0.06)); }
  else if (k === WEAPON.sling) { const band = M('#d8392b', 0.5); g.add(mesh(new THREE.CapsuleGeometry(0.036, 0.22, 5, 10), wood, 0, -0.06, 0.12), mesh(new THREE.CapsuleGeometry(0.028, 0.18, 5, 10), wood, -0.075, 0.13, 0.12, 0, 0, 0.55), mesh(new THREE.CapsuleGeometry(0.028, 0.18, 5, 10), wood, 0.075, 0.13, 0.12, 0, 0, -0.55)); for (const x of [-1, 1]) { const l = new THREE.Vector3(-x * 0.125, 0, -0.26).length(); g.add(mesh(C(0.011, 0.011, l, 6), band, x * 0.0625, 0.21, -0.01, H, 0, 0)); g.children.at(-1)!.rotation.set(H, 0, 0); g.children.at(-1)!.rotateZ(x * -0.45); } g.add(mesh(new THREE.SphereGeometry(0.045, 12, 10), dark, 0, 0.21, -0.14), mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 18), steel, 0, 0.3, 0.12)); }
  return g;
}
const SIZE = [0, 1.15, 1.1, 1.1, 1.15, 1.2];
/** 손에 든 무기 하나. 가슴 앞 기준 */
export class Hand {
  g = new THREE.Group(); private kind = -1; private all: (THREE.Group | null)[] = Array(6).fill(null);
  constructor(parent: THREE.Object3D) { parent.add(this.g); }
  /** swing: 1에서 0으로 줄어드는 발사 직후 값 */
  set(k: number, fire: number) {
    if (k !== this.kind) { this.kind = k; if (k && !this.all[k]) { const w = weaponMesh(k); w.scale.setScalar(SIZE[k]); this.all[k] = w; this.g.add(w); } this.all.forEach((w, i) => { if (w) w.visible = i === k; }); }
    if (!k) return; const w = this.all[k]!, e = fire * fire;
    if (k === WEAPON.sword) { const a = fire > 0 ? 1.9 - 3.6 * (1 - fire) : 0; w.position.set(-0.24 + (fire > 0 ? Math.sin((1 - fire) * 3.14) * 0.3 : 0), 0.02, 0.2); w.rotation.set(fire > 0 ? 0.9 : 0, a * (fire > 0 ? 1 : 0), 0); }
    else if (k === WEAPON.bazooka) { w.position.set(-0.22, 0.16, 0.12 - e * 0.2); w.rotation.set(-e * 0.35, 0, 0); }
    else { w.position.set(-0.13, 0.03, 0.3 - e * 0.12); w.rotation.set(-e * 0.5, 0, 0); }
  }
}

/** 상자, 날아가는 탄, 폭발, 칼 궤적 */
export class Arsenal {
  private box: { g: THREE.Group; kinds: THREE.Group[]; f: THREE.Group; pop: number }[] = []; private pool: THREE.Object3D[][] = Array.from({ length: 6 }, () => []); private fx: { m: THREE.Mesh; t: number; max: number; kind: 'ball' | 'ring' | 'slash' }[] = []; smoke = 0;
  constructor(private sim: Simulation, private G: THREE.Group, private low: boolean) {
    const base = M('#c89a6a', 0.85), band = M('#e4674f', 0.5), ringM = new THREE.MeshBasicMaterial({ color: '#ff9b83', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    for (const q of CRATES) { const g = new THREE.Group(), f = new THREE.Group(), kinds = [1, 2, 3, 4, 5].map((k) => { const w = weaponMesh(k); w.scale.setScalar(k === 2 ? 1.15 : 1.45); f.add(w); return w; }); kinds[2].position.y = -0.3; const d = mesh(new THREE.CylinderGeometry(0.52, 0.6, 0.12, 6), base, 0, 0.04); d.receiveShadow = true; g.add(d, mesh(new THREE.TorusGeometry(0.54, 0.035, 8, 6), band, 0, 0.1, 0, Math.PI / 2, 0, Math.PI / 6), new THREE.Mesh(new THREE.RingGeometry(0.66, 0.74, 36).rotateX(-Math.PI / 2), ringM)); g.children[2].position.y = 0.03; f.position.y = 0.85; g.add(f); g.position.set(q.x, 2, q.z); G.add(g); this.box.push({ g, kinds, f, pop: 0 }); }
  }
  private shot(k: number): THREE.Object3D {
    if (k === WEAPON.gun) return new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34, 4, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff8a66' }));
    if (k === WEAPON.sling) return new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 1.5, 4, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#eafcff', transparent: true, opacity: 0.85 }));
    if (k === WEAPON.bazooka) return nut(0.2); const w = weaponMesh(k); w.scale.setScalar(1.15); return w;
  }
  boom(x: number, y: number, z: number, r: number) {
    const add = (g: THREE.BufferGeometry, c: string, o: number, kind: 'ball' | 'ring', max: number) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(this.low ? 1 : 1.7), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, kind === 'ring' ? Math.max(2.06, y - 0.5) : y, z); m.userData.r = r; this.G.add(m); this.fx.push({ m, t: 0, max, kind }); };
    add(new THREE.IcosahedronGeometry(1, 3), '#ffb27a', 0.75, 'ball', 0.26); add(new THREE.RingGeometry(0.82, 1, 44).rotateX(-Math.PI / 2), '#fff1dc', 0.9, 'ring', 0.42);
  }
  slash(x: number, y: number, z: number, yaw: number) { const g = new THREE.RingGeometry(1.0, 2.1, 30, 1, -1.22 - Math.PI / 2, 2.44).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#f4fdff', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = yaw; this.G.add(m); this.fx.push({ m, t: 0, max: 0.2, kind: 'slash' }); }
  update(dt: number, t: number, puff: (x: number, y: number, z: number) => void) {
    const s = this.sim; this.box.forEach((b, i) => { const q = s.crates[i], on = q.kind > 0; b.g.visible = s.pulley.done && s.world.validGround(CRATES[i]); b.pop += ((on ? 1 : 0) - b.pop) * Math.min(1, dt * 9); b.kinds.forEach((k, n) => { k.visible = q.kind === n + 1; }); b.f.scale.setScalar(Math.max(0.001, b.pop)); b.f.position.y = 0.85 + Math.sin(t * 2.1 + i) * 0.07; b.f.rotation.y = t * 1.1 + i; b.g.children[2].visible = on; });
    const n = Array(6).fill(0); this.smoke += dt; const puffNow = this.smoke > 0.035; if (puffNow) this.smoke = 0;
    for (const q of s.shots) { const P = this.pool[q.kind], i = n[q.kind]++; if (!P[i]) { P[i] = this.shot(q.kind); this.G.add(P[i]); } const o = P[i]; o.visible = true; o.position.set(q.x, q.y, q.z); if (q.kind === WEAPON.bomb) { o.rotation.x += dt * 9; const k = q.life < 36 && (q.life >> 2) % 2 ? 1.32 : 1.15; o.scale.setScalar(k); } else { o.rotation.y = Math.atan2(q.vx, q.vz); if (q.kind === WEAPON.bazooka && puffNow) puff(q.x, q.y, q.z); } }
    this.pool.forEach((P, k) => P.forEach((o, i) => { if (i >= n[k]) o.visible = false; }));
    this.fx = this.fx.filter((e) => { e.t += dt; const k = e.t / e.max, m = e.m.material as THREE.MeshBasicMaterial; if (k >= 1) { this.G.remove(e.m); e.m.geometry.dispose(); m.dispose(); return false; } const r = (e.m.userData.r ?? 1) as number; if (e.kind === 'slash') { e.m.scale.setScalar(0.85 + k * 0.25); m.opacity = 0.75 * (1 - k); } else { e.m.scale.setScalar(r * (1 - (1 - k) ** 3) * (e.kind === 'ball' ? 0.8 : 1)); m.opacity = (e.kind === 'ball' ? 0.75 : 0.9) * (1 - k) ** 1.5; } return true; });
  }
}
export const spec = (k: number) => ARMS[k];
