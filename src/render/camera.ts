import * as THREE from 'three';
import type { World } from '../sim/world';
/** 3인칭 카메라. 거리 5.2m, 축 높이 1.1m, 아래로 18°, 화각 52° */
export class OrbitCam {
  cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 900); yaw = Math.PI; pitch = (18 * Math.PI) / 180; dist = 5.2; private lift = 0; private piv = new THREE.Vector3(); private init = false; private shake = 0; shakeOn = true;
  look(dx: number, dy: number) { this.yaw -= dx; this.pitch = Math.max(-0.35, Math.min(1.2, this.pitch + dy)); }
  kick(v: number) { if (this.shakeOn) this.shake = Math.max(this.shake, v); }
  snap() { this.init = false; }
  update(dt: number, target: THREE.Vector3, world: World) {
    const want = target.clone().add(new THREE.Vector3(0, 1.1, 0)); if (!this.init) { this.piv.copy(want); this.init = true; }
    this.piv.x = want.x; this.piv.z = want.z; this.piv.y += (want.y - this.piv.y) * Math.min(1, dt * 12);
    // 뒤가 막히면 먼저 위로 넘겨 보고, 그래도 막히면 앞으로 당긴다
    const reach = (pt: number) => { const c = Math.cos(pt), fx = Math.sin(this.yaw) * c, fy = -Math.sin(pt), fz = Math.cos(this.yaw) * c; for (let t = 0.4; t <= 5.2; t += 0.12) if (blocked(world, this.piv.x - fx * t, this.piv.y - fy * t, this.piv.z - fz * t)) return Math.max(0.7, t - 0.25); return 5.2; };
    let d = reach(this.pitch), up = 0; if (d < 3.4 && this.pitch > -0.05) for (const a of [0.2, 0.4, 0.6, 0.8]) { const r = reach(Math.min(1.35, this.pitch + a)); if (r > d + 0.6) { d = r; up = a; } if (d > 3.8) break; }
    this.lift += (up - this.lift) * Math.min(1, dt * 7); const pt = Math.min(1.35, this.pitch + this.lift), f = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pt), -Math.sin(pt), Math.cos(this.yaw) * Math.cos(pt)); d = Math.min(d, reach(pt));
    this.dist += (d - this.dist) * Math.min(1, dt * (d < this.dist ? 22 : 5)); this.shake = Math.max(0, this.shake - dt * 1.6);
    this.cam.position.copy(this.piv).addScaledVector(f, -this.dist); if (this.shake > 0) { this.cam.position.x += (Math.random() - 0.5) * this.shake * 0.25; this.cam.position.y += (Math.random() - 0.5) * this.shake * 0.25; }
    this.cam.position.y = Math.max(-0.1, this.cam.position.y); this.cam.lookAt(this.piv.x + f.x * 2, this.piv.y + f.y * 2 + 0.25, this.piv.z + f.z * 2);
  }
  ease(pos: THREE.Vector3, look: THREE.Vector3, k: number) { this.cam.position.lerp(pos, k); const m = new THREE.Matrix4().lookAt(this.cam.position, look, new THREE.Vector3(0, 1, 0)); this.cam.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(m), k); }
}
function blocked(w: World, x: number, y: number, z: number) {
  for (const s of w.solids) { if (!s.active || s.kind === 'cyl') continue; const top = s.kind === 'ramp' ? Math.max(0, Math.min(2, (22 - z) / 6)) : s.y1; if (y < top + 0.15 && y > s.y0 - 0.1 && Math.abs(x - s.x) < s.hx + 0.12 && Math.abs(z - s.z) < s.hz + 0.12) return true; } return false;
}
