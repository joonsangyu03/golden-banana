import * as THREE from 'three';
/** 먼지, 물보라, 반짝임. 고정 크기 풀 하나로 끝낸다 */
export class Fx {
  private N = 260; private m: THREE.InstancedMesh; private p = Array.from({ length: this.N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0, g: 0 })); private i = 0; private D = new THREE.Object3D();
  constructor(scene: THREE.Scene) { this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.85 }), this.N); this.m.frustumCulled = false; const c = new THREE.Color('#fff'); for (let i = 0; i < this.N; i++) { this.m.setColorAt(i, c); this.D.scale.setScalar(0); this.D.updateMatrix(); this.m.setMatrixAt(i, this.D.matrix); } scene.add(this.m); }
  burst(x: number, y: number, z: number, n: number, color: string, o: { sp?: number; up?: number; s?: number; life?: number; g?: number } = {}) {
    const c = new THREE.Color(color); for (let k = 0; k < n; k++) { const q = this.p[this.i], a = Math.random() * 6.283, v = (o.sp ?? 1.5) * (0.4 + Math.random()); Object.assign(q, { x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (o.up ?? 1) * (0.4 + Math.random()), life: (o.life ?? 0.55) * (0.6 + Math.random() * 0.6), s: (o.s ?? 0.09) * (0.6 + Math.random() * 0.8), g: o.g ?? 1 }); q.max = q.life; this.m.setColorAt(this.i, c); this.i = (this.i + 1) % this.N; } this.m.instanceColor!.needsUpdate = true;
  }
  update(dt: number) { this.p.forEach((q, i) => { if (q.life <= 0) return; q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - 2.5 * dt; q.vz *= 1 - 2.5 * dt; const k = Math.max(0, q.life / q.max); this.D.position.set(q.x, q.y, q.z); this.D.scale.setScalar(q.s * Math.sin(Math.min(1, k * 1.3 + 0.1) * 1.57) * (k > 0 ? 1 : 0)); this.D.updateMatrix(); this.m.setMatrixAt(i, this.D.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
}
