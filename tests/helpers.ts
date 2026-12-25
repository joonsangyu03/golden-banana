import { Simulation, type SimOptions } from '../src/sim/sim';
import { IDLE, type Cmd, type SimEvent } from '../src/sim/types';
export class Rig {
  sim: Simulation; ev: SimEvent[] = []; c: Cmd[] = Array.from({ length: 6 }, () => ({ ...IDLE }));
  constructor(o: Partial<SimOptions> = {}) { this.sim = new Simulation({ seed: 7, ...o }); }
  get p() { return this.sim.players; } get b() { return this.sim.banana; }
  set(i: number, c: Partial<Cmd>) { Object.assign(this.c[i], c); return this; }
  run(n: number) { for (let i = 0; i < n; i++) { this.sim.step(this.c); this.ev.push(...this.sim.drain()); } return this; }
  until(f: () => boolean, max = 6000) { let i = 0; while (!f() && i++ < max) this.run(1); if (i >= max) throw new Error('조건 미달'); return i; }
  put(i: number, x: number, z: number, yaw = Math.PI) { const p = this.p[i]; p.x = x; p.z = z; p.yaw = yaw; p.y = this.sim.world.ground(x, z, 2.3)?.y ?? p.y; p.vx = p.vy = p.vz = 0; p.grounded = true; return this; }
  /** 나머지를 멀리 치운다 */
  clear(...keep: number[]) { [[-12, -13.2], [12, -13.2], [-11, -31], [11, -31], [-10, -47], [10, -47]].forEach(([x, z], i) => { if (!keep.includes(i)) this.put(i, x, z); }); return this; }
  give(i: number) { Object.assign(this.b, { state: 'HELD', owner: i, boardTicks: 0, returning: 0 }); return this; }
  n(t: string) { return this.ev.filter((e) => e.type === t).length; }
  start() { this.run(180); return this; }
}
