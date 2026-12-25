import type { Simulation } from '../sim/sim';
import { IDLE, type BananaState, type Cmd, type MoodType, type Zone } from '../sim/types';
import type { Region } from '../sim/world';

/** 읽기와 쓰기를 같은 함수로 처리해 필드 순서가 어긋날 수 없게 한다 */
export interface Io { reading: boolean; f(v: number): number; i(v: number): number; u(v: number): number; b(v: boolean): boolean }
export class Writer implements Io {
  reading = false; private v = new DataView(new ArrayBuffer(8192)); n = 0;
  f(x: number) { this.v.setFloat32(this.n, x); this.n += 4; return x; }
  i(x: number) { this.v.setInt16(this.n, Math.max(-32768, Math.min(32767, Math.round(x)))); this.n += 2; return x; }
  u(x: number) { this.v.setUint32(this.n, x >>> 0); this.n += 4; return x; }
  b(x: boolean) { this.v.setUint8(this.n++, x ? 1 : 0); return x; }
  bytes() { return new Uint8Array(this.v.buffer.slice(0, this.n)); }
}
export class Reader implements Io {
  reading = true; private v: DataView; n = 0;
  constructor(b: ArrayBuffer | Uint8Array) { this.v = b instanceof Uint8Array ? new DataView(b.buffer, b.byteOffset, b.byteLength) : new DataView(b); }
  f() { const x = this.v.getFloat32(this.n); this.n += 4; return x; }
  i() { const x = this.v.getInt16(this.n); this.n += 2; return x; }
  u() { const x = this.v.getUint32(this.n); this.n += 4; return x; }
  b() { return this.v.getUint8(this.n++) !== 0; }
}

const BS: BananaState[] = ['LOCKED', 'FREE', 'HELD', 'AIRBORNE', 'BOARDING', 'ENDED'], ZN: Zone[] = ['beach', 'cliff', 'plaza'], RG: Region[] = ['beach', 'bridge', 'cliff', 'core', 'outer', 'south', 'dock'];
const UK = ['board', 'rescue', 'handle', 'pulley', 'pickup', 'coconut', 'weapon'] as const, MD: MoodType[] = ['', 'float', 'slip', 'gust'], NK = ['', 'rope', 'pulley'] as const;
const PF = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'kx', 'kz', 'hx', 'hz', 'hnx', 'hnz', 'hy'] as const;
const PI = ['airTicks', 'coyote', 'jumpBuf', 'roll', 'knock', 'knock0', 'immune', 'pushCd', 'windup', 'grabCd', 'grabbing', 'grabTicks', 'grabbedBy', 'escape', 'hang', 'dead', 'protect', 'useTicks', 'pickBuf', 'coconut', 'pingCd', 'throwAnim', 'weapon', 'ammo', 'wcd', 'swing', 'daze', 'dazeT', 'item', 'boost', 'bubble', 'emote', 'emoteT'] as const;
const list = <T extends object>(o: Io, a: T[], mk: () => T, each: (t: T) => void) => { const n = o.i(a.length); if (o.reading) { a.length = Math.min(n, a.length); while (a.length < n) a.push(mk()); } a.forEach(each); };
const pick = <T>(o: Io, a: readonly T[], v: T) => a[o.i(a.indexOf(v))];

export function syncCmd(o: Io, c: Cmd) {
  c.mx = o.i(c.mx * 1000) / (o.reading ? 1000 : 1); c.mz = o.i(c.mz * 1000) / (o.reading ? 1000 : 1); c.aim = o.f(c.aim);
  const k = o.i((c.jump ? 1 : 0) | (c.use ? 2 : 0) | (c.attack ? 4 : 0) | (c.grab ? 8 : 0) | (c.ping ? 16 : 0) | (c.item ? 32 : 0) | (c.emote << 6));
  if (o.reading) { c.jump = !!(k & 1); c.use = !!(k & 2); c.attack = !!(k & 4); c.grab = !!(k & 8); c.ping = !!(k & 16); c.item = !!(k & 32); c.emote = (k >> 6) & 7; }
}
/** 전선으로 보내는 값과 똑같이 반올림한다. 예측과 서버 판정이 같은 입력을 쓰게 한다 */
export function quantize(c: Cmd): Cmd { const w = new Writer(); syncCmd(w, { ...c }); const r = { ...IDLE }; syncCmd(new Reader(w.bytes()), r); return r; }

/** 경기의 움직이는 상태 전부 */
export function syncSim(o: Io, s: Simulation) {
  s.tick = o.i(s.tick); s.countdown = o.i(s.countdown); s.ended = o.b(s.ended); const w = o.i(s.winner ?? -1); s.winner = w < 0 ? null : w; const er = o.i(s.endReason === 'win' ? 1 : s.endReason === 'judge' ? 3 : s.endReason ? 2 : 0); s.endReason = er === 1 ? 'win' : er === 3 ? 'judge' : er ? 'timeout' : null; for (let i = 0; i < 6; i++) s.rides[i] = o.i(s.rides[i]);
  s.rng.s = o.u(s.rng.s); s.priority = o.i(s.priority); s.spawnTick = o.i(s.spawnTick); s.balloonReady = o.b(s.balloonReady); s.bridgeOpen = o.b(s.bridgeOpen); s.bridgeOpenTick = o.i(s.bridgeOpenTick); s.cliffTick = o.i(s.cliffTick);
  for (const p of s.players) {
    for (const k of PF) p[k] = o.f(p[k]); for (const k of PI) p[k] = o.i(p[k]); p.grounded = o.b(p.grounded); p.hangUsed = o.b(p.hangUsed); p.zone = pick(o, ZN, p.zone);
    const u = o.i(p.use ? UK.indexOf(p.use.kind) : -1), a = o.i(p.use?.a ?? 0), b = o.i(p.use?.b ?? 0); if (o.reading) p.use = u < 0 ? null : { kind: UK[u], a, b };
  }
  const b = s.banana; b.state = pick(o, BS, b.state); const ow = o.i(b.owner ?? -1), lo = o.i(b.lastOwner ?? -1); b.owner = ow < 0 ? null : ow; b.lastOwner = lo < 0 ? null : lo;
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'rx', 'rz'] as const) b[k] = o.f(b[k]); for (const k of ['boardTicks', 'air', 'returning', 'lock'] as const) b[k] = o.i(b[k]); b.pass = o.b(b.pass);
  for (const r of s.ropes) { r.ticks = o.i(r.ticks); r.locked = o.b(r.locked); r.holders[0] = o.i(r.holders[0]); r.holders[1] = o.i(r.holders[1]); }
  s.pulley.ticks = o.i(s.pulley.ticks); s.pulley.done = o.b(s.pulley.done); s.pulley.holders[0] = o.i(s.pulley.holders[0]); s.pulley.holders[1] = o.i(s.pulley.holders[1]);
  for (const d of s.doors) { d.ticks = o.i(d.ticks); d.open = o.b(d.open); d.on[0] = o.b(d.on[0]); d.on[1] = o.b(d.on[1]); }
  for (const c of s.coconuts) { for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) c[k] = o.f(c[k]); c.owner = o.i(c.owner); c.air = o.b(c.air); c.gone = o.b(c.gone); }
  for (const t of s.targets) t.hit = o.i(t.hit);
  const n = s.npc; n.active = o.b(n.active); n.kind = pick(o, NK, n.kind); n.index = o.i(n.index); n.travel = o.i(n.travel); n.working = o.b(n.working);
  for (const q of s.snacks) { q.kind = o.i(q.kind); q.cd = o.i(q.cd); }
  list(o, s.peels, () => ({ x: 0, y: 0, z: 0, owner: 0, age: 0 }), (q) => { q.x = o.f(q.x); q.y = o.f(q.y); q.z = o.f(q.z); q.owner = o.i(q.owner); q.age = o.i(q.age); });
  list(o, s.nuts, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: 0, life: 0 }), (q) => { for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) q[k] = o.f(q[k]); q.owner = o.i(q.owner); q.life = o.i(q.life); });
  for (const q of s.crates) { q.kind = o.i(q.kind); q.cd = o.i(q.cd); }
  list(o, s.shots, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: 0, kind: 1, life: 0 }), (q) => { for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) q[k] = o.f(q[k]); q.owner = o.i(q.owner); q.kind = o.i(q.kind); q.life = o.i(q.life); });
  s.mood.type = pick(o, MD, s.mood.type); s.mood.left = o.i(s.mood.left); s.mood.dir = o.i(s.mood.dir); s.mood.next = o.i(s.mood.next);
  list(o, s.collapseAt, () => ({ tick: 0, region: 'outer' as Region, warned: false, done: false }), (c) => { c.tick = o.i(c.tick); c.region = pick(o, RG, c.region); c.warned = o.b(c.warned); c.done = o.b(c.done); });
  for (const c of s.prev) syncCmd(o, c);
  for (const t of s.tally) for (const k of ['hits', 'falls', 'saves', 'picks', 'hold', 'slips', 'snacks', 'hurt'] as const) t[k] = o.i(t[k]);
  for (const k of ['ownerChanges', 'boardCancels', 'rescues'] as const) s.stats[k] = o.i(s.stats[k]);
  // 바닥과 문: 고체마다 켜짐 여부
  const W = s.world; let ch = false; const L = W.solids; for (let i = 0; i < L.length; i += 15) { let m = 0; for (let k = 0; k < 15 && i + k < L.length; k++) if (L[i + k].active) m |= 1 << k; const r = o.i(m); if (o.reading && r !== m) { ch = true; for (let k = 0; k < 15 && i + k < L.length; k++) L[i + k].active = !!(r & (1 << k)); } }
  for (const set of [W.warned, W.gone]) { let m = 0; RG.forEach((r, i) => { if (set.has(r)) m |= 1 << i; }); const r = o.i(m); if (o.reading && r !== m) { ch = true; set.clear(); RG.forEach((g, i) => { if (r & (1 << i)) set.add(g); }); } }
  if (ch) W.version++;
}
export function encodeSim(s: Simulation, ack: number, tick: number): Uint8Array { const w = new Writer(); w.u(ack); w.u(tick); syncSim(w, s); return w.bytes(); }
