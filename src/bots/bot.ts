import { ARMS, BOARD, HIT, ITEM, T, WEAPON } from '../sim/config';
import { Rng } from '../sim/rng';
import type { Simulation } from '../sim/sim';
import { IDLE, type Cmd, type Player, type SimEvent } from '../sim/types';
import { CRATES, DOORS, PULLEYS, ROPES, SNACKS, TARGETS, type V2 } from '../sim/world';
import { Nav } from './nav';

export interface Controller { readonly kind: 'human' | 'bot'; cmd(sim: Simulation, slot: number): Cmd }

/** 봇 전체가 공유하는 상황판: 격자와 사람의 핑. 규칙을 바꾸지 않고 읽기만 한다 */
export class BotBrain {
  nav: Nav; ping: { slot: number; x: number; z: number; info: string; until: number; responder: number } | null = null;
  acks: { slot: number; tick: number }[] = [];
  constructor(public sim: Simulation, public humans: Set<number>) { this.nav = new Nav(sim.world); }
  onEvents(ev: SimEvent[]) {
    for (const e of ev) if (e.type === 'ping' && this.humans.has(e.slot!)) {
      const me = this.sim.players[e.slot!];
      const near = this.sim.players.filter((p) => !this.humans.has(p.slot) && !p.dead && !p.hang).sort((a, b) => d2(a, me) - d2(b, me))[0];
      if (near && !this.sim.contest) { this.ping = { slot: e.slot!, x: e.x!, z: e.z!, info: e.info ?? '', until: e.tick + 6 * 60, responder: near.slot }; this.acks.push({ slot: near.slot, tick: e.tick }); }
    }
  }
}
const d2 = (a: V2, b: V2) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

interface Goal extends V2 { use?: boolean; near?: number; face?: V2; tag: string }

const HIDEOUTS: V2[] = [{ x: -11, z: -13.3 }, { x: 11, z: -13.5 }, { x: -6, z: -20 }, { x: 6, z: -18 }, { x: -11, z: -30.5 }, { x: 11, z: -30.5 }, { x: 0, z: -31 }, { x: -9, z: -38 }, { x: 9, z: -38 }, { x: -9, z: -47 }, { x: 9, z: -47 }, { x: 0, z: -13.5 }, { x: 16, z: -20 }, { x: -16, z: -20 }];

export class BotController implements Controller {
  readonly kind = 'bot' as const;
  private rng: Rng; private goal: Goal | null = null; private path: number[] | null = null; private pathKey = ''; private step = 0;
  private react = -1; private pickReact = -1; private lastX = 0; private lastZ = 0; private still = 0; private jink = 0; private jx = 0; private jz = 0;
  private hideout = -1; private hideUntil = 0; private grabHold = 0; private breath = 0; private wander: V2 | null = null; private wanderUntil = 0;
  private wasUse = false; private wasAtk = false; private wasGrab = false; private wasJump = false; private lazy: number;

  constructor(private brain: BotBrain, readonly slot: number) { this.rng = new Rng((brain.sim.seed * 2654435761 + slot * 40503 + 77) >>> 0); this.lazy = this.rng.next(); }

  cmd(sim: Simulation, slot: number): Cmd {
    const p = sim.players[slot], c: Cmd = { ...IDLE, aim: p.yaw };
    if (sim.countdown > 0 || p.dead > 0) { this.path = null; this.wasUse = this.wasAtk = this.wasJump = this.wasGrab = false; return c; }
    if ((sim.tick + slot * 3) % 15 === 0 || !this.goal) this.goal = this.decide(sim, p);
    if (p.grabbedBy >= 0) { c.jump = !this.wasJump && p.escape === 0 && sim.tick % 24 === slot; this.wasJump = c.jump; return c; }
    if (p.hang > 0) return c;
    if (p.roll > 0) this.breath = Math.max(this.breath, sim.teams ? 34 : 45);
    const g = this.goal;
    this.fight(sim, p, c); this.play(sim, p, c);
    const near = dist(p, g) <= (g.near ?? 0.5);
    if (!near) this.follow(sim, p, g, c);
    else if (g.face) c.aim = Math.atan2(g.face.x - p.x, g.face.z - p.z);
    if (g.tag === 'practice' && near && p.coconut >= 0) { if (--this.grabHold <= 0) { c.attack = !this.wasAtk; this.grabHold = 40; } }
    if (g.use && near) { c.use = !(this.wasUse && !p.use); }
    if (sim.holding(p) && g.tag === 'board' && sim.canBoard(p)) { c.use = !(this.wasUse && !p.use); if (sim.banana.state === 'BOARDING' && dist(p, BOARD) < 0.6) { c.mx = c.mz = 0; } }
    this.stuck(sim, p, c, near);
    this.wasUse = c.use; this.wasAtk = c.attack; this.wasGrab = c.grab; this.wasJump = c.jump;
    return c;
  }

  // ───────────── 목표 결정(0.25초마다)
  private decide(sim: Simulation, p: Player): Goal {
    const { nav } = this.brain, w = sim.world; nav.bake();
    // 붕괴 회피가 모든 행동보다 먼저
    const here = nav.regionAt(p.x, p.z), w0 = w.ground(p.x, p.z, p.y + 0.2)?.solid.region ?? here;
    const lost = sim.contest && p.z > -2 && sim.spawnTick >= 0;
    if ((w0 && w.warned.has(w0)) || lost) {
      const safe = [{ x: -5.5, z: -13.4 }, { x: 5.5, z: -16.5 }, { x: 0, z: -14 }, { x: -12.8, z: -24.5 }, { x: 13, z: -29.5 }, { x: -11, z: -30 }].sort((a, b) => d2(a, p) - d2(b, p))[0];
      return { ...safe, near: 1, tag: 'evade' };
    }
    const hang = sim.players.find((o) => o !== p && o.hang > 40 && dist(o, p) < 7 && Math.abs(o.hy - p.y) < 0.7);
    if (hang && !sim.holding(p) && (!sim.contest || (hang.slot + p.slot + Math.floor(sim.tick / 200)) % 3 === 0)) {
      const closest = sim.players.filter((o) => !this.brain.humans.has(o.slot) && !o.hang && !o.dead).sort((a, b) => d2(a, hang) - d2(b, hang))[0];
      if (closest === p) return { x: hang.hx - hang.hnx * 0.75, z: hang.hz - hang.hnz * 0.75, near: 0.45, use: true, face: hang, tag: 'rescue' };
    }
    if (!sim.contest) return this.coop(sim, p);
    return this.contestGoal(sim, p);
  }

  private coop(sim: Simulation, p: Player): Goal {
    const bots = sim.players.filter((q) => !this.brain.humans.has(q.slot) && !q.dead && !q.hang), humans = sim.players.filter((q) => this.brain.humans.has(q.slot));
    const ping = this.brain.ping;
    if (ping && ping.until > sim.tick && ping.responder === p.slot) {
      const [k, i, h] = ping.info.split(':');
      if (k === 'handle' && !sim.ropes[+i].locked) { const o = ROPES[+i].handles[1 - +h], mine = dist(sim.players[ping.slot], ROPES[+i].handles[+h]) < 2 ? o : ROPES[+i].handles[+h]; return { x: mine.x, z: mine.z + 0.7, near: 0.4, use: true, face: mine, tag: 'ping' }; }
      if (k === 'pulley' && !sim.pulley.done) { const o = PULLEYS[1 - +i]; return { x: o.x, z: o.z + 1, near: 0.4, use: true, face: o, tag: 'ping' }; }
      if (k === 'plate' && !sim.doors[+i].open) { const pl = DOORS[+i].plates, o = dist(sim.players[ping.slot], pl[+h]) < 1.2 ? pl[1 - +h] : pl[+h]; return { ...o, near: 0.3, tag: 'ping' }; }
      if (!k) return { x: ping.x, z: ping.z, near: 1, tag: 'ping' };
    }
    const urgent = sim.tick >= T.botPriority;
    if (!sim.bridgeOpen) {
      // 사람이 잡은(또는 다가간) 줄의 반대편부터, 다음으로 빈 쌍
      const slots: { x: number; z: number; rope: number; k: number }[] = [];
      const near = (r: number, k: number) => humans.some((q) => dist(q, ROPES[r].handles[k]) < (q.use?.kind === 'handle' ? 1.6 : 1.1));
      const open = sim.ropes.map((r, i) => i).filter((i) => !sim.ropes[i].locked);
      const withHuman = open.filter((i) => near(i, 0) || near(i, 1));
      for (const i of withHuman) { const k = near(i, 0) ? 1 : 0; slots.push({ ...ROPES[i].handles[k], rope: i, k }); }
      const empty = open.filter((i) => !withHuman.includes(i));
      // 처음 45초는 마지막 한 줄의 한 자리를 사람에게 남겨 둔다
      const save = humans.length > 0 && !urgent && sim.tick < 45 * 60 && open.length === 1 && empty.length === 1;
      for (const i of empty) for (const k of [0, 1]) if (!(save && k === 1)) slots.push({ ...ROPES[i].handles[k], rope: i, k });
      const mine = assign(bots, slots, p, (q) => q.use?.kind === 'handle' ? q.use.a * 2 + q.use.b : -1, (s) => s.rope * 2 + s.k);
      if (mine) return { x: mine.x, z: mine.z + 0.7, near: 0.4, use: true, face: mine, tag: 'handle' };
      return this.idle(sim, p, 0, 31, 9, 5);
    }
    if (!sim.pulley.done) {
      const side = humans.length && !urgent && sim.tick < sim.bridgeOpenTick + 14 * 60 ? 1 : 2; // 잠깐은 한쪽만 맡고 사람을 기다린다
      const hs = humans.find((q) => q.z < 10.5), hk = hs ? (hs.x < 0 ? 0 : 1) : 1;
      const slots = [{ ...PULLEYS[1 - hk], k: 1 - hk, dz: 1 }, ...(side === 2 ? [{ ...PULLEYS[hk], k: hk, dz: 1 }] : []), { ...PULLEYS[1 - hk], k: 1 - hk, dz: -1 }];
      const mine = assign(bots, slots, p, (q) => (q.use?.kind === 'pulley' ? q.use.a : -1), (s) => s.k);
      if (mine) return { x: mine.x, z: mine.z + mine.dz, near: 0.45, use: true, face: mine, tag: 'pulley' };
      return this.idle(sim, p, 0, 3, 7, 3);
    }
    // 광장 도착: 지름길 열기
    const doors = sim.doors.map((d, i) => i).filter((i) => !sim.doors[i].open);
    if (doors.length) {
      const slots = doors.flatMap((i) => DOORS[i].plates.map((q, k) => ({ ...q, i, k })));
      const mine = assign(bots, slots.filter((s) => !humans.some((h) => dist(h, s) < 0.9)), p, () => -1, () => -2);
      if (mine) return { x: mine.x, z: mine.z, near: 0.3, tag: 'plate' };
    }
    if (p.item === 0 && this.lazy < 0.6) { const s = sim.snacks.filter((q) => q.kind).map((q) => SNACKS[q.spot]).sort((q, r) => d2(q, p) - d2(r, p))[0]; if (s && dist(s, p) < 8) return { ...s, near: 0.4, tag: 'post' }; }
    const gun = this.gear(sim, p, 12); if (gun) return gun;
    // 기다리는 동안 코코넛 던지기 연습
    if (p.coconut >= 0) { const t = TARGETS[(p.slot + Math.floor(sim.tick / 900)) % 3]; return { x: t.x * 0.86, z: t.z + 4.4, near: 0.7, face: t, tag: 'practice' }; }
    if (this.lazy > 0.35) {
      const k = sim.coconuts.filter((q) => !q.gone && q.owner < 0 && !q.air).sort((q, r) => d2(q, p) - d2(r, p))[0];
      if (k && !bots.some((q) => q !== p && d2(q, k) < d2(p, k) && q.coconut < 0) && !humans.some((h) => dist(h, k) < 3)) return { x: k.x, z: k.z, near: 0.9, use: true, face: k, tag: 'coconut' };
    }
    return this.idle(sim, p, 0, -18, 12, 5);
  }
  private idle(sim: Simulation, p: Player, x: number, z: number, rx: number, rz: number): Goal {
    if (!this.wander || sim.tick > this.wanderUntil || Math.abs(this.wander.z - z) > rz + 1) {
      this.wander = { x: x + this.rng.range(-rx, rx), z: z + this.rng.range(-rz, rz) }; this.wanderUntil = sim.tick + this.rng.range(2, 6) * 60;
      if (!this.brain.nav.walkable(this.wander.x, this.wander.z)) this.wander = { x: p.x, z: p.z };
    }
    return { ...this.wander, near: 0.8, tag: 'idle' };
  }

  private contestGoal(sim: Simulation, p: Player): Goal {
    const b = sim.banana, bots = sim.players.filter((q) => !this.brain.humans.has(q.slot) && q.slot !== b.owner && !q.dead && (!sim.teams || q === p || sim.ally(q.slot, p.slot)));
    const ready = sim.balloonReady;
    if (sim.holding(p)) {
      const eta = dist(p, BOARD) / 4;
      if (ready || sim.tick > sim.balloonAt - (eta + 1) * 60) return { x: BOARD.x, z: BOARD.z, near: 0.35, tag: 'board' };
      return this.flee(sim, p);
    }
    const rank = bots.slice().sort((q, r) => d2(q, b) - d2(r, b)).indexOf(p);
    if (b.returning > 0) return rank < 2 ? { x: b.rx, z: b.rz, near: 0.8, tag: 'chase' } : this.post(sim, p, rank);
    if (b.owner === null) return rank < 2 ? { x: b.x, z: b.z, near: 0.5, tag: 'fetch' } : this.post(sim, p, rank);
    const gun = this.gear(sim, p, sim.teams ? 9 : rank < 2 ? 3 : 10); if (gun && !(ready && dist(p, BOARD) < 6)) return gun;
    // 우리 편이 들고 있으면 곁에서 지키고, 탈 때는 탑승 원에 함께 선다
    if (sim.ally(b.owner, p.slot)) { const m = sim.players[b.owner]; if (ready && dist(m, BOARD) < 9) return { x: BOARD.x + [-1.1, 1.1, 0][p.slot % 3], z: BOARD.z + (p.slot % 3 === 2 ? 1.3 : 0.3), near: 0.5, tag: 'chase' }; const t = this.nearestFoe(sim, m, 9); return t ? { x: m.x + (t.x - m.x) * 0.45, z: m.z + (t.z - m.z) * 0.45, near: 0.8, tag: 'chase' } : { x: m.x, z: m.z, near: 2.2, tag: 'chase' }; }
    if (rank >= 2 && p.item === 0) { const s = sim.snacks.filter((q) => q.kind).map((q) => SNACKS[q.spot]).sort((q, r) => d2(q, p) - d2(r, p))[0]; if (s && dist(s, p) < 9 && !(ready && dist(p, BOARD) < 6)) return { ...s, near: 0.4, tag: 'post' }; }
    if (rank < 2) { const o = sim.players[b.owner]; return { x: o.x + o.vx * 0.15, z: o.z + o.vz * 0.15, near: 0.9, tag: 'chase' }; }
    return this.post(sim, p, rank);
  }
  private nearestFoe(sim: Simulation, p: Player, r: number): Player | null { return sim.players.filter((o) => o !== p && !sim.ally(o.slot, p.slot) && !o.dead && !o.hang && dist(o, p) < r).sort((a, b) => d2(a, p) - d2(b, p))[0] ?? null; }
  /** 빈손이면 가까운 무기 상자로 */
  private gear(sim: Simulation, p: Player, r: number): Goal | null { if (p.weapon) return null; const s = sim.crates.filter((q) => q.kind).map((q) => CRATES[q.spot]).filter((q) => dist(q, p) < r && sim.world.validGround(q)).sort((a, b) => d2(a, p) - d2(b, p))[0]; return s ? { ...s, near: 0.35, tag: 'post' } : null; }
  /** 나머지는 출구와 우회로를 지킨다 */
  private post(sim: Simulation, p: Player, rank: number): Goal {
    const late = sim.tick > sim.balloonAt - 8 * 60;
    const spots = late ? [{ x: 0, z: -36 }, { x: -6, z: -43.5 }, { x: 6, z: -43.5 }, { x: 0, z: -35 }] : [{ x: 0, z: -29.5 }, { x: -11, z: -29.5 }, { x: 11, z: -29.5 }, { x: 0, z: -13.5 }];
    const s = spots[(rank + 2) % 4];
    // 탑승이 시작되면 한 명은 막으러 간다
    if (sim.banana.state === 'BOARDING' && rank === 2 && sim.banana.boardTicks > 20 + this.lazy * 50) return { x: BOARD.x, z: BOARD.z, near: 0.9, tag: 'chase' };
    return { ...s, near: 1.2, tag: 'post' };
  }
  private flee(sim: Simulation, p: Player): Goal {
    const threat = Math.min(99, ...sim.players.filter((o) => o !== p && !o.dead && !sim.ally(o.slot, p.slot)).map((o) => dist(o, p)));
    if (this.hideout < 0 || sim.tick > this.hideUntil || dist(p, HIDEOUTS[this.hideout]) < 1.2 && threat < 4) {
      let best = 0, bs = -1e9;
      HIDEOUTS.forEach((h, i) => {
        if (!sim.world.validGround(h)) return;
        const dir = Math.atan2(h.x - p.x, h.z - p.z);
        let s = -dist(h, p) * 0.12 + this.rng.next() * 1.5;
        for (const o of sim.players) if (o !== p && !o.dead && !sim.ally(o.slot, p.slot)) { s += Math.min(8, dist(o, h)) * 0.35; const od = dist(o, p); if (od < 6) s -= Math.max(0, Math.cos(Math.atan2(o.x - p.x, o.z - p.z) - dir)) * (6 - od) * 1.2; }
        if (dist(h, p) < 3) s -= 4;
        if (s > bs) { bs = s; best = i; }
      });
      this.hideout = best; this.hideUntil = sim.tick + 100;
    }
    return { ...HIDEOUTS[this.hideout], near: 0.8, tag: 'flee' };
  }

  // ───────────── 전투와 줍기: 사람이든 봇이든 같은 기준
  private fight(sim: Simulation, p: Player, c: Cmd) {
    const b = sim.banana;
    if (sim.contest && sim.holding(p) && sim.free(p)) this.pass(sim, p, c);
    if (!sim.contest || !sim.free(p) || sim.holding(p)) { this.react = -1; if (!sim.contest) this.pickReact = -1; return; }
    if (p.grabbing >= 0) {
      c.grab = true;
      if (--this.grabHold <= 0) { const out = { x: p.x * 2, z: p.z }; c.aim = Math.atan2(out.x - p.x || 0.3, out.z - p.z + 0.4); c.attack = !this.wasAtk; }
      return;
    }
    if (sim.canPick(p)) {
      if (this.pickReact < 0) this.pickReact = Math.round(this.rng.range(0.15, 0.4) * 60);
      if (this.pickReact-- <= 0) { c.use = !this.wasUse; c.aim = Math.atan2(b.x - p.x, b.z - p.z); }
    } else this.pickReact = -1;
    const o = b.owner !== null && !sim.ally(b.owner, p.slot) ? sim.players[b.owner] : sim.teams ? this.nearestFoe(sim, p, 12) : null; if (!o) return; const d = dist(o, p);
    const rush = b.state === 'BOARDING' && b.owner === o.slot; if (rush && this.breath > 25) this.breath = 25; // 상대가 타는 중이면 숨 고를 틈이 없다
    if (rush && sim.teams && this.react > 12) this.react = 12;
    if (this.breath > 0) { this.breath--; return; } // 한 번 덤빈 뒤에는 숨을 고른다
    if (p.weapon) { this.shoot(sim, p, o, d, c); return; }
    if (d < HIT.pushRange - 0.1 && sim.vulnerable(o) && p.pushCd === 0 && sim.world.sight(p.x, p.z, o.x, o.z, p.y)) {
      if (this.react < 0) this.react = Math.round(this.rng.range(0.25, 0.55) * 60);
      if (this.react-- <= 0) {
        c.aim = Math.atan2(o.x - p.x, o.z - p.z);
        if (p.grabCd === 0 && d < HIT.grabRange - 0.1 && this.lazy > 0.6 && o.grabbedBy < 0) { c.grab = !this.wasGrab; this.grabHold = Math.round(this.rng.range(20, 45)); }
        else c.attack = !this.wasAtk;
        this.react = -1; this.breath = Math.round(this.rng.range(1.0, 2.3) * (sim.teams ? 46 : 60));
      }
    } else if (d > 2.2) this.react = -1;
  }

  /** 조준은 조금 빗나가고, 쏜 뒤에는 쉰다 */
  private burst = 0;
  private shoot(sim: Simulation, p: Player, o: Player, d: number, c: Cmd) {
    const k = p.weapon, w = ARMS[k], near = k === WEAPON.bazooka ? 2.6 : k === WEAPON.bomb ? 4 : 0, far = k === WEAPON.sword ? 1.9 : k === WEAPON.bomb ? 9 : Math.min(w.reach * 0.8, 15);
    if (d < near || d > far || p.wcd > 0 || !sim.vulnerable(o) || Math.abs(o.y - p.y) > 1 || !sim.world.sight(p.x, p.z, o.x, o.z, p.y)) { if (d > far + 1) this.react = -1; return; }
    if (this.burst <= 0) { if (this.react < 0) this.react = Math.round(this.rng.range(0.35, 0.8) * 60); if (this.react-- > 0) return; this.burst = k === WEAPON.gun ? 4 : 1; }
    const t = w.speed ? d / w.speed : 0, e = this.rng.range(-1, 1) * (k === WEAPON.sword ? 0.1 : 0.03 + 0.5 / (d + 3)); c.aim = Math.atan2(o.x + o.vx * t * 0.7 - p.x, o.z + o.vz * t * 0.7 - p.z) + e; c.attack = w.auto || !this.wasAtk;
    if (c.attack && --this.burst <= 0) { this.react = -1; this.breath = Math.round(this.rng.range(1.2, 2.8) * (sim.teams ? 46 : 60)); }
  }
  /** 쫓기면 비어 있는 우리 편에게 던진다 */
  private pass(sim: Simulation, p: Player, c: Cmd) {
    const m = sim.mates(p).filter((q) => sim.free(q) && dist(q, p) >= 3 && dist(q, p) <= 6.8).sort((a, q) => d2(a, BOARD) - d2(q, BOARD))[0]; if (!m || sim.banana.state === 'BOARDING' || (sim.tick + p.slot * 11) % 10 !== 0) return; const d = dist(m, p); if (d < 3 || d > 6.8 || !sim.world.sight(p.x, p.z, m.x, m.z, p.y)) return;
    const f = this.nearestFoe(sim, p, 2.6), g = this.nearestFoe(sim, m, 1.5); if (f && !g && this.rng.next() < 0.5) { c.aim = Math.atan2(m.x - p.x, m.z - p.z); c.attack = !this.wasAtk; }
  }

  // ───────────── 간식과 감정 표현
  private snackWait = 0; private mood = 0; private lastOwner: number | null = null;
  private play(sim: Simulation, p: Player, c: Cmd) {
    const b = sim.banana;
    if (b.owner !== this.lastOwner) { if (b.owner === p.slot && this.rng.next() < 0.45) this.mood = 1; else if (this.lastOwner === p.slot && this.rng.next() < 0.45) this.mood = 4; this.lastOwner = b.owner; }
    if (this.mood) { c.emote = this.mood; this.mood = 0; }
    if (!p.item || sim.holding(p) || !sim.free(p)) { this.snackWait = Math.round(this.rng.range(0.6, 2.2) * 60); return; }
    if (this.snackWait-- > 0) return;
    const o = b.owner !== null && !sim.ally(b.owner, p.slot) ? sim.players[b.owner] : sim.teams ? this.nearestFoe(sim, p, 9) : null, d = o ? dist(o, p) : 99;
    if (p.item === ITEM.nut) { if (!o || d < 2.5 || d > 9 || !sim.vulnerable(o) || !sim.world.sight(p.x, p.z, o.x, o.z, p.y)) return; const t = d / 15, e = this.rng.range(-0.09, 0.09); c.aim = Math.atan2(o.x + o.vx * t - p.x, o.z + o.vz * t - p.z) + e; }
    else if (p.item === ITEM.chili) { if (sim.contest ? d < 4 : this.rng.next() > 0.01) return; }
    else if (p.item === ITEM.bubble) { if (sim.contest ? d > 4 : this.rng.next() > 0.01) return; }
    else if (sim.contest && !sim.players.some((q) => q !== p && dist(q, p) < 5)) return;
    c.item = true; this.snackWait = 60;
  }

  // ───────────── 이동
  private follow(sim: Simulation, p: Player, g: Goal, c: Cmd) {
    const { nav } = this.brain, key = nav.cell(g.x, g.z) + ':' + sim.world.version;
    if (this.pathKey !== key || !this.path || (sim.tick + this.slot * 7) % 45 === 0) { this.path = nav.path(p.x, p.z, g.x, g.z); this.pathKey = key; this.step = 0; }
    let tx = g.x, tz = g.z, gapAhead = false;
    if (nav.straight(p.x, p.z, g.x, g.z)) { /* 바로 간다 */ }
    else if (this.path && this.path.length) {
      let bi = this.step, bd = 1e9;
      for (let i = Math.max(0, this.step - 1); i < Math.min(this.path.length, this.step + 6); i++) { const d = (nav.cx(this.path[i]) - p.x) ** 2 + (nav.cz(this.path[i]) - p.z) ** 2; if (d <= bd) { bd = d; bi = i; } }
      this.step = bi; let t = Math.min(bi + 1, this.path.length - 1);
      for (let i = bi; i <= Math.min(bi + 2, this.path.length - 1); i++) if (nav.gap[this.path[i]]) gapAhead = true;
      if (gapAhead) { t = Math.min(bi + 2, this.path.length - 1); }
      else for (let i = Math.min(bi + 6, this.path.length - 1); i > t; i--) if (nav.straight(p.x, p.z, nav.cx(this.path[i]), nav.cz(this.path[i]))) { t = i; break; }
      tx = nav.cx(this.path[t]); tz = nav.cz(this.path[t]);
      if (gapAhead) tx = Math.max(10.4, Math.min(11.6, tx));
    }
    let dx = tx - p.x, dz = tz - p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (this.jink > 0) { this.jink--; dx = dx * 0.4 + this.jx; dz = dz * 0.4 + this.jz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    if (!sim.contest) { const v = 0.72 + this.lazy * 0.2; dx *= v; dz *= v; } // 협력 구간은 여유롭게
    c.mx = dx; c.mz = dz; c.aim = Math.atan2(dx, dz);
    const w = sim.world, il = 1 / (Math.hypot(dx, dz) || 1), ahead = (m: number) => w.ground(p.x + dx * il * m, p.z + dz * il * m, p.y + 0.3);
    if (p.grounded && !ahead(0.35)) {
      if (gapAhead || ahead(1.6)) c.jump = !this.wasJump;
      else if (!sim.contest || p.z < -2) { c.mx *= -0.3; c.mz *= -0.3; } // 절벽 앞에서 멈칫
    } else if (!p.grounded && c.mx === 0) c.mx = dx;
  }
  private stuck(sim: Simulation, p: Player, c: Cmd, near: boolean) {
    if (near || Math.hypot(c.mx, c.mz) < 0.1 || !sim.free(p)) { this.still = 0; this.lastX = p.x; this.lastZ = p.z; return; }
    if (Math.hypot(p.x - this.lastX, p.z - this.lastZ) > 0.8) { this.still = 0; this.lastX = p.x; this.lastZ = p.z; return; }
    if (++this.still > 120) {
      this.still = 60; this.path = null; this.goal = null; this.hideout = -1; this.jink = 30; const a = this.rng.range(0, Math.PI * 2); this.jx = Math.sin(a); this.jz = Math.cos(a);
      if (p.grounded) c.jump = !this.wasJump;
    }
  }
}

/** 가까운 봇부터 자리에 배정. 이미 잡고 있는 자리는 지킨다 */
function assign<S extends V2>(bots: Player[], slots: S[], me: Player, held: (p: Player) => number, key: (s: S) => number): S | null {
  const left = bots.slice(), open = slots.slice();
  for (const b of bots) { const h = held(b); if (h < 0) continue; const i = open.findIndex((s) => key(s) === h); if (i >= 0) { const s = open.splice(i, 1)[0]; left.splice(left.indexOf(b), 1); if (b === me) return s; } }
  for (const s of open) {
    if (!left.length) return null;
    left.sort((a, b) => d2(a, s) - d2(b, s) || a.slot - b.slot); const b = left.shift()!; if (b === me) return s;
  }
  return null;
}
