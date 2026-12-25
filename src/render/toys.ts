import * as THREE from 'three';
import type { Simulation } from '../sim/sim';
import { PADS, SNACKS } from '../sim/world';
import { SNACK } from '../sim/config';

const M = (c: string, r = 0.6, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const cast = <T extends THREE.Object3D>(o: T) => { o.traverse((k) => { k.castShadow = true; }); return o; };
export const bubbleMat = new THREE.MeshPhysicalMaterial({ color: '#dff6ff', roughness: 0.05, transparent: true, opacity: 0.24, iridescence: 1, iridescenceIOR: 1.35, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 });
export function chili() { const g = new THREE.Group(), c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.24, 0), new THREE.Vector3(0.03, 0.05, 0), new THREE.Vector3(0.0, -0.14, 0), new THREE.Vector3(-0.12, -0.27, 0)]), t = new THREE.TubeGeometry(c, 20, 0.105, 12), p = t.attributes.position; for (let i = 0; i <= 20; i++) { const o = c.getPoint(i / 20), k = Math.max(0.05, Math.sin(Math.min(1, i / 20 + 0.22) * Math.PI * 0.98)) * (1.05 - i / 40); for (let j = 0; j <= 12; j++) { const n = i * 13 + j; p.setXYZ(n, o.x + (p.getX(n) - o.x) * k, o.y + (p.getY(n) - o.y) * k, o.z + (p.getZ(n) - o.z) * k); } } t.computeVertexNormals(); g.add(new THREE.Mesh(t, M('#d8392b', 0.25, { emissive: '#5a0d05', emissiveIntensity: 0.5 }))); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.14, 7), M('#5d8a5c')); s.position.set(0, 0.29, 0); g.add(s); return cast(g); }
/** 금색은 목표물 전용이라 껍질은 풋바나나 색이다 */
export function peel() { const g = new THREE.Group(), out = M('#a9c464', 0.55, { side: THREE.DoubleSide }); for (let i = 0; i < 4; i++) { const s = new THREE.Shape(); s.moveTo(-0.07, 0); s.quadraticCurveTo(-0.12, 0.22, 0, 0.42); s.quadraticCurveTo(0.12, 0.22, 0.07, 0); const q = new THREE.ShapeGeometry(s, 8), p = q.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setXYZ(k, p.getX(k), 0.17 * Math.cos(y * 5.4) + 0.02, y); } q.computeVertexNormals(); const m = new THREE.Mesh(q, out); m.rotation.y = i * 1.571 + 0.3; g.add(m); } const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.13, 8), M('#6f7f3a')); c.position.y = 0.2; g.add(c); return cast(g); }
export function nut(r = 0.2) { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), M('#7b5a40', 0.95))); for (let i = 0; i < 3; i++) { const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.17, 8, 6), M('#33241a')); e.position.set(Math.cos(i * 2.1) * r * 0.36, r * 0.86, Math.sin(i * 2.1) * r * 0.36); g.add(e); } return cast(g); }

/** 간식, 점프대, 껍질, 날아가는 코코넛 */
export class Toys {
  private box: { g: THREE.Group; kinds: THREE.Object3D[]; pop: number }[] = []; private pads: { cap: THREE.Group; v: number; s: number }[] = []; private peels: THREE.Object3D[] = []; private nuts: THREE.Object3D[] = []; private G: THREE.Group;
  constructor(private sim: Simulation, G: THREE.Group) {
    this.G = G; const base = M('#efe3ca', 0.85), ringM = new THREE.MeshBasicMaterial({ color: '#8fe0d2', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
    for (const q of SNACKS) { const g = new THREE.Group(), kinds = [chili(), peel(), nut(0.23), new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), bubbleMat)]; kinds[1].scale.setScalar(1.15); const f = new THREE.Group(); f.add(...kinds); f.position.y = 0.72; g.add(f); const r = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.47, 32).rotateX(-Math.PI / 2), ringM), d = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.07, 26), base); d.position.y = 0.02; d.receiveShadow = true; r.position.y = 0.075; g.add(d, r); g.position.set(q.x, 2, q.z); G.add(g); this.box.push({ g, kinds, pop: 0 }); }
    const capM = M('#e4674f', 0.5), dot = M('#fff1dc', 0.7), stem = M('#f4e6cd', 0.9);
    for (const q of PADS) { const g = new THREE.Group(), cap = new THREE.Group(), c = new THREE.Mesh(new THREE.SphereGeometry(0.85, 32, 16, 0, 6.2832, 0, 1.45), capM); c.scale.y = 0.42; cap.add(c); for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 0.52 : 0, s = new THREE.Mesh(new THREE.SphereGeometry(0.12 + (i % 3) * 0.025, 12, 8), dot); s.scale.y = 0.35; s.position.set(Math.cos(a) * r, 0.357 * Math.sqrt(1 - (r / 0.85) ** 2), Math.sin(a) * r); cap.add(s); } cap.position.y = 0.0; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.16, 20), stem); st.position.y = 0.03; g.add(st, cap); cast(g); c.receiveShadow = true; g.position.set(q.x, 2, q.z); G.add(g); this.pads.push({ cap, v: 0, s: 0 }); }
  }
  bounce(x: number, z: number) { PADS.forEach((q, i) => { if (Math.hypot(q.x - x, q.z - z) < 0.5) this.pads[i].v = -9; }); }
  update(dt: number, t: number) {
    const s = this.sim; this.box.forEach((b, i) => { const q = s.snacks[i], on = q.kind > 0; b.g.visible = s.pulley.done && s.world.validGround(SNACKS[i]); b.pop += ((on ? 1 : 0) - b.pop) * Math.min(1, dt * 9); b.kinds.forEach((k, n) => { k.visible = on && q.kind === n + 1; }); const f = b.kinds[0].parent!; f.scale.setScalar(Math.max(0.001, b.pop)); f.position.y = 0.72 + Math.sin(t * 2.4 + i) * 0.07; f.rotation.y = t * 1.3 + i; (b.g.children[2] as THREE.Mesh).visible = on; });
    this.pads.forEach((p) => { p.v += (-p.s * 320 - p.v * 9) * dt; p.s += p.v * dt; p.s = Math.max(-0.5, Math.min(0.5, p.s)); p.cap.scale.set(1 - p.s * 0.35, 1 + p.s * 0.9, 1 - p.s * 0.35); });
    const pool = (a: THREE.Object3D[], n: number, mk: () => THREE.Object3D) => { while (a.length < n) { const o = mk(); a.push(o); this.G.add(o); } a.forEach((o, i) => { o.visible = i < n; }); };
    pool(this.peels, s.peels.length, peel); s.peels.forEach((q, i) => { const o = this.peels[i]; o.position.set(q.x, q.y, q.z); o.rotation.y = q.x * 7; o.scale.setScalar(Math.min(1, q.age / 8 + 0.2) * (q.age > SNACK.peelLife - 60 ? 0.7 : 1)); });
    pool(this.nuts, s.nuts.length, () => nut(0.21)); s.nuts.forEach((q, i) => { const o = this.nuts[i]; o.position.set(q.x, q.y, q.z); o.rotation.x += dt * 14; });
  }
}
