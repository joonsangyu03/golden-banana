import { ARMS, BANANA, BOARD, COOP, DT, EMOTE, FIGHT, HIT, ITEM, LIFE, MOOD, MOVE, PAD, MODES, PING, SNACK, T, TEAM, WEAPON, teamOf, type GameMode } from './config';
import { Rng } from './rng';
import { IDLE, type Banana, type CharId, type Cmd, type Coconut, type Crate, type Shot, type EventType, type MoodType, type Nut, type Peel, type Player, type Snack, type Tally, type SimEvent, type Stats, type UseTarget } from './types';
import { BALLOON, COCONUTS, CRATES, DOORS, PADS, PEDESTAL_CENTER, PEDESTALS, PULLEYS, RESPAWNS, ROPES, SNACKS, SPAWNS, TARGETS, World, rampY, type Region, type V2 } from './world';

const OUT = 30000; // 2대2에서 비어 있는 5·6번 자리
export interface SimOptions { seed: number; roundId?: number; scenario?: 'normal' | 'p0'; mode?: GameMode; record?: boolean }
export const CHARS: CharId[] = ['PINK', 'MINT', 'AQUA', 'PINK', 'MINT', 'AQUA'];
const JUMP_V = Math.sqrt(2 * MOVE.gravity * MOVE.jumpHeight);
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

/** 경기 규칙의 단일 권한. 렌더러를 모르며, 같은 시드와 입력이면 항상 같은 결과를 낸다. */
export class Simulation {
  readonly seed: number; readonly roundId: number;
  rng: Rng; world = new World();
  tick = 0; countdown: number = T.countdown; ended = false; winner: number | null = null; endReason: 'win' | 'judge' | 'timeout' | null = null; /** 지금까지 탄 만큼(틱). 개인전은 번호마다, 팀전은 0번과 1번 칸에 팀마다 */ rides: number[] = [0, 0, 0, 0, 0, 0];
  players: Player[] = [];
  banana: Banana = { state: 'LOCKED', owner: null, x: PEDESTAL_CENTER.x, y: 2.5, z: PEDESTAL_CENTER.z, vx: 0, vy: 0, vz: 0, boardTicks: 0, air: 0, returning: 0, rx: 0, rz: 0, lastOwner: null, lock: 0, pass: false };
  ropes = ROPES.map(() => ({ ticks: 0, locked: false, holders: [-1, -1] }));
  bridgeOpen = false; bridgeOpenTick = -1;
  cliffTick = -1;
  pulley = { ticks: 0, done: false, holders: [0, 0] };
  doors = DOORS.map((d) => ({ id: d.id, ticks: 0, open: false, on: [false, false] }));
  coconuts: Coconut[] = COCONUTS.map((c) => ({ x: c.x, y: 2, z: c.z, vx: 0, vy: 0, vz: 0, owner: -1, air: false, gone: false }));
  targets = TARGETS.map(() => ({ hit: 0 }));
  npc = { active: false, kind: '' as '' | 'rope' | 'pulley', index: 0, travel: 0, working: false };
  snacks: Snack[] = SNACKS.map((_, i) => ({ spot: i, kind: 0, cd: 60 + i * 40 })); peels: Peel[] = []; nuts: Nut[] = [];
  crates: Crate[] = CRATES.map((_, i) => ({ spot: i, kind: 0, cd: 30 + i * 25 })); shots: Shot[] = [];
  mood = { type: '' as MoodType, left: 0, dir: 1, next: 0 };
  tally: Tally[] = Array.from({ length: 6 }, () => ({ hits: 0, falls: 0, saves: 0, picks: 0, hold: 0, slips: 0, snacks: 0, hurt: 0 }));
  spawnTick = -1; balloonReady = false;
  events: SimEvent[] = []; private eventId = 0;
  stats: Stats = { firstCoopTick: null, rescues: 0, npcRescues: 0, ownerChanges: 0, boardCancels: 0, pushes: 0, hits: 0, falls: 0, targets: 0 };
  log: { tick: number; slot: number; cmd: Cmd }[] = [];
  prev: Cmd[] = Array.from({ length: 6 }, () => ({ ...IDLE }));
  priority: number; collapseAt: { tick: number; region: Region; warned: boolean; done: boolean }[];
  private frame = 0;

  constructor(readonly opt: SimOptions) {
    this.seed = opt.seed; this.roundId = opt.roundId ?? 1;
    this.rng = new Rng(opt.seed);
    this.priority = this.rng.int(6);
    this.collapseAt = [
      { tick: T.collapseOuter, region: 'outer', warned: false, done: false },
      { tick: T.collapseSouth, region: 'south', warned: false, done: false },
    ];
    for (let i = 0; i < 6; i++) this.players.push(this.makePlayer(i));
    if (this.teams) for (const p of this.players) if (this.out(p)) p.dead = OUT; else { const s = SPAWNS[(this.mode === 'duo' ? 4 : 5) - p.slot]; p.x = s.x; p.z = s.z; }
    if (opt.scenario === 'p0') this.setupP0();
  }

  get mode(): GameMode { return this.opt.mode ?? 'solo'; }
  /** 팀전인가 */
  get teams() { return this.mode !== 'solo'; }
  team(slot: number) { return teamOf(slot, this.mode); }
  get boardHold() { return this.teams ? TEAM.boardHold[this.mode] : BOARD.hold; }
  /** 탄 만큼을 쌓는 칸 */
  rideKey(slot: number) { return this.teams ? this.team(slot) : slot; }
  /** 얼마나 탔는가. 0~1 */
  ride(slot: number) { return Math.min(1, this.rides[this.rideKey(slot)] / this.boardHold); }
  /** 마지막 1분. 두 배로 빨리 탄다 */
  get rush() { return this.tick >= T.limit - BOARD.rush; }
  /** 경기에 없는 자리 */
  out(p: Player) { return p.slot >= MODES[this.mode].size; }
  /** 같은 편인가. 개인전에서는 언제나 아니다 */
  ally(a: number, b: number) { return this.teams && a !== b && this.team(a) === this.team(b); }
  mates(p: Player): Player[] { return this.players.filter((o) => this.ally(o.slot, p.slot) && !this.out(o)); }
  get time() { return this.tick * DT; }
  /** 바나나가 나올 틱. 광장이 열리기 전에는 알 수 없다 */
  get bananaAt() { return this.pulley.done && this.bridgeOpen ? Math.max(this.cliffTick, Math.min(this.cliffTick + T.bananaWait, T.bananaLatest)) : Infinity; }
  /** 열기구가 열리는 틱. 바나나가 나오고 30초 뒤 */
  get balloonAt() { return this.opt.scenario === 'p0' ? T.boardingP0 : this.spawnTick < 0 ? Infinity : this.spawnTick + T.balloonWait; }
  get contest() { return this.banana.state !== 'LOCKED'; }

  private makePlayer(slot: number): Player {
    const s = SPAWNS[slot];
    return {
      slot, char: CHARS[slot], x: s.x, y: 0, z: s.z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, grounded: true, airTicks: 0, coyote: 0, jumpBuf: 0,
      roll: 0, kx: 0, kz: 0, knock: 0, knock0: 1, immune: 0, pushCd: 0, windup: 0, grabCd: 0, grabbing: -1, grabTicks: 0, grabbedBy: -1, escape: 0,
      hang: 0, hangUsed: false, hx: 0, hz: 0, hnx: 0, hnz: 0, hy: 0, dead: 0, protect: 0, use: null, useTicks: 0, pickBuf: 0, zone: 'beach', coconut: -1, pingCd: 0, throwAnim: 0, weapon: 0, ammo: 0, wcd: 0, swing: 0, daze: 0, dazeT: 0, item: 0, boost: 0, bubble: 0, emote: 0, emoteT: 0,
    };
  }

  /** P0 개발용 시작점: t=295, 두 장치 완료, 바나나 FREE */
  private setupP0() {
    this.countdown = 0; this.tick = 295 * 60;
    this.ropes.forEach((r) => (r.locked = true)); this.bridgeOpen = true; this.pulley.done = true; this.pulley.ticks = COOP.pulleyTotal;
    this.world.setActive('gateBridge', false); this.world.setActive('gateCliff', false);
    this.doors.forEach((d) => this.openDoor(d));
    for (const r of ['beach', 'bridge', 'cliff'] as Region[]) this.world.collapse(r);
    this.players.forEach((p, i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      p.x = Math.sin(a) * 6; p.z = -18 + Math.cos(a) * 5; p.y = 2; p.yaw = a + Math.PI; p.zone = 'plaza';
      this.world.pushOut(p);
    });
    this.mood.next = MOOD.at.length; // 결말 검증에는 변덕을 끈다
    this.spawnTick = this.tick - 60 * 60; this.freeBanana(PEDESTAL_CENTER.x, 2, PEDESTAL_CENTER.z);
    this.coconuts.forEach((c) => (c.gone = true));
  }

  emit(type: EventType, d: Partial<SimEvent> = {}) { this.events.push({ id: ++this.eventId, roundId: this.roundId, tick: this.tick, type, ...d }); }
  private at(p: { x: number; y: number; z: number }) { return { x: p.x, y: p.y, z: p.z }; }
  drain(): SimEvent[] { const e = this.events; this.events = []; return e; }

  // ───────────────────────────────────────────── 한 틱
  step(cmds: Cmd[]) {
    if (this.ended) return;
    if (this.opt.record) cmds.forEach((c, slot) => { if (this.frame === 0 || !sameCmd(c, this.prev[slot])) this.log.push({ tick: this.frame, slot, cmd: { ...c } }); });
    this.frame++;
    if (this.countdown > 0) {
      if (--this.countdown === 0) this.emit('round.start');
      this.savePrev(cmds); return;
    }
    this.tick++;
    if (this.tick >= T.limit) return this.judge(); // 1) 시간이 다 되면 판정으로 가린다
    this.schedule();
    for (const t of this.targets) if (t.hit > 0) t.hit--;

    // 2) 이동, 추락, 피격
    const picks: number[] = [];
    for (const p of this.players) this.act(p, cmds[p.slot], this.prev[p.slot], picks);
    this.separate();
    for (const p of this.players) this.falls(p);
    this.resolveHits();
    // 3) 잡기와 탑승 취소
    for (const p of this.players) this.grabTick(p, cmds[p.slot]);
    for (const p of this.players) this.useTick(p, cmds[p.slot]);
    this.boardCancel();
    this.devices();
    this.arms();
    this.fun();
    // 4) 투척과 착지
    this.bananaPhysics();
    for (const c of this.coconuts) this.coconutPhysics(c);
    // 5) 획득
    this.pickup(picks);
    // 6) 탑승 진행과 완료
    this.boardProgress();
    this.savePrev(cmds);
  }
  private savePrev(cmds: Cmd[]) { for (let i = 0; i < 6; i++) this.prev[i] = { ...cmds[i] }; }

  /** 시간이 다 되었다. 가장 많이 탄 쪽 → 바나나를 든 쪽 → 가장 오래 든 쪽 순으로 가린다. 아무도 바나나를 만지지 않았을 때만 승자가 없다 */
  private judge() {
    const live = this.players.filter((p) => !this.out(p)), top = Math.max(...this.rides), lead = top > 0 ? live.filter((p) => this.rides[this.rideKey(p.slot)] === top) : [], pool = lead.length ? lead : live, own = this.banana.owner, hold = pool.slice().sort((a, b) => this.tally[b.slot].hold - this.tally[a.slot].hold)[0];
    this.end(own !== null && pool.some((p) => p.slot === own) ? own : lead.length || this.tally[hold.slot].hold > 0 ? hold.slot : null, true);
  }
  private end(winner: number | null, judged = false) {
    if (this.ended) return;
    this.ended = true; this.winner = winner; this.endReason = winner === null ? 'timeout' : judged ? 'judge' : 'win';
    if (this.banana.state === 'BOARDING' && this.endReason !== 'win') this.emit('board.cancel', { slot: this.banana.owner!, info: 'timeout' });
    this.banana.state = 'ENDED';
    this.emit(winner === null ? 'round.fail' : 'round.win', { slot: winner ?? undefined, x: BOARD.x, y: 2, z: BOARD.z, info: this.endReason! });
  }

  // ───────────────────────────────────────────── 일정
  private schedule() {
    const w = this.world;
    if (this.banana.state === 'LOCKED' && this.tick >= this.bananaAt) {
      this.doors.forEach((d) => this.openDoor(d)); // 남은 지름길도 함께 열린다
      this.spawnTick = this.tick;
      this.collapseAt.push({ tick: this.tick + T.collapseBeachAfterSpawn, region: 'beach', warned: false, done: false },
        { tick: this.tick + T.collapseBeachAfterSpawn, region: 'bridge', warned: false, done: false },
        { tick: this.tick + T.collapseCliffAfterSpawn, region: 'cliff', warned: false, done: false });
      this.coconuts.forEach((c) => { c.gone = true; c.owner = -1; }); this.players.forEach((p) => (p.coconut = -1));
      this.freeBanana(PEDESTAL_CENTER.x, 2, PEDESTAL_CENTER.z);
      this.emit('banana.spawn', { x: PEDESTAL_CENTER.x, y: 2, z: PEDESTAL_CENTER.z });
    }
    for (const c of this.collapseAt) {
      if (!c.warned && this.tick >= c.tick - T.floorWarn) { c.warned = true; w.warn(c.region); this.emit('floor.warn', { info: c.region, n: c.tick }); }
      if (!c.done && this.tick >= c.tick) { c.done = true; w.collapse(c.region); this.emit('floor.collapse', { info: c.region }); }
    }
    if (!this.balloonReady && this.tick >= this.balloonAt) {
      this.balloonReady = true; w.setActive('basket', true); this.emit('balloon.ready', { ...BALLOON, y: 2 });
    }
    this.moodTick();
    if (this.tick >= T.rescueNpc && !(this.bridgeOpen && this.pulley.done)) this.npcTick(); else this.npc.active = false;
  }
  collapseTick(r: Region) { return this.collapseAt.find((c) => c.region === r)?.tick ?? Infinity; }

  /** 270초 이후: 구조용 원숭이 두 마리가 남은 장치를 순서대로 끝낸다 */
  private npcTick() {
    const n = this.npc;
    const kind = !this.bridgeOpen ? 'rope' : 'pulley';
    const index = kind === 'rope' ? this.ropes.findIndex((r) => !r.locked) : 0;
    if (!n.active || n.kind !== kind || n.index !== index) {
      n.active = true; n.kind = kind; n.index = index; n.travel = COOP.npcMove; n.working = false; this.stats.npcRescues++;
    }
    if (n.travel > 0) { if (--n.travel === 0) { n.working = true; this.emit('npc.arrive', { info: kind, n: index }); } }
  }

  private openDoor(d: { id: string; open: boolean }) {
    if (d.open) return;
    d.open = true; this.world.setActive(d.id, false);
    const s = this.world.byId.get(d.id)!; this.emit('door.open', { info: d.id, x: s.x, y: 2, z: s.z });
  }

  // ───────────────────────────────────────────── 플레이어
  free(p: Player) { return p.dead === 0 && p.hang === 0 && p.roll === 0 && p.grabbedBy < 0; }
  holding(p: Player) { return this.banana.owner === p.slot; }

  private act(p: Player, c: Cmd, pc: Cmd, picks: number[]) {
    for (const k of ['pushCd', 'grabCd', 'immune', 'protect', 'pingCd', 'throwAnim', 'jumpBuf', 'pickBuf', 'boost', 'bubble', 'emoteT', 'wcd'] as const) if (p[k] > 0) p[k]--;
    if (p.dazeT > 0 && --p.dazeT === 0) p.daze = 0;
    if (this.out(p)) return;
    if (p.dead > 0) { if (--p.dead === 0) this.respawn(p); else return; }
    const jumpEdge = c.jump && !pc.jump, useEdge = c.use && !pc.use, atkEdge = c.attack && !pc.attack, grabEdge = c.grab && !pc.grab;
    if (jumpEdge) p.jumpBuf = MOVE.jumpBuffer;

    if (c.emote > 0 && c.emote !== pc.emote && c.emote <= EMOTE.count && p.emoteT < EMOTE.life - EMOTE.cooldown) { p.emote = Math.floor(c.emote); p.emoteT = EMOTE.life; this.emit('emote', { slot: p.slot, n: p.emote, ...this.at(p) }); }
    if (c.ping && !pc.ping && p.pingCd === 0) this.ping(p, c.aim);

    if (p.hang > 0) {
      p.vx = p.vy = p.vz = 0;
      const plat = this.world.ground(p.hx - p.hnx * 0.05, p.hz - p.hnz * 0.05, p.hy + 0.01);
      if (--p.hang === 0 || jumpEdge || !plat) { p.hang = 0; p.vy = -1; }
      else return;
    }
    if (p.roll > 0) p.roll--;

    // 공격·줍기 입력은 복귀 보호를 먼저 푼다
    if (p.protect > 0 && (atkEdge || grabEdge || useEdge)) p.protect = 0;

    const free = this.free(p);
    if (free) {
      if (useEdge) {
        p.use = this.findUse(p, c.aim); p.useTicks = 0;
        if (!p.use) p.pickBuf = BANANA.pickBuffer;
      }
      if (c.use && p.pickBuf > 0 && !p.use && this.canPick(p)) p.use = { kind: 'pickup', a: 0, b: 0 };
      if (p.use?.kind === 'pickup') { picks.push(p.slot); }
      const armed = p.weapon > 0 && p.grabbing < 0 && p.coconut < 0 && !this.holding(p);
      if (armed && (atkEdge || (c.attack && ARMS[p.weapon].auto))) this.fire(p, c.aim);
      else if (atkEdge && !armed) this.attack(p, c.aim);
      else if (grabEdge) this.tryGrab(p, c.aim);
      if (c.item && !pc.item && p.item && !this.holding(p) && p.windup === 0) this.useSnack(p, c.aim);
    }

    // 이동
    let sp = this.holding(p) ? MOVE.carrySpeed : MOVE.speed;
    if (p.grabbing >= 0) sp *= 0.5;
    if (p.boost > 0) sp *= this.holding(p) ? 1 : SNACK.boostSpeed;
    if (p.daze > 0) sp *= 1 - FIGHT.dazeSlow * p.daze;
    let mx = c.mx, mz = c.mz; const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    if (!free) { mx = 0; mz = 0; }
    const acc = (p.grounded ? MOVE.accel * (this.mood.type === 'slip' ? MOOD.slipAccel : 1) : MOVE.airAccel) * DT;
    const dvx = mx * sp - p.vx, dvz = mz * sp - p.vz, dl = Math.hypot(dvx, dvz);
    if (dl <= acc) { p.vx = mx * sp; p.vz = mz * sp; } else { p.vx += (dvx / dl) * acc; p.vz += (dvz / dl) * acc; }
    if (free && ml > 0.1 && p.windup === 0 && p.swing === 0 && !(p.weapon && p.wcd > 0) && p.throwAnim === 0 && p.grabbing < 0) p.yaw = turn(p.yaw, Math.atan2(mx, mz), 14 * DT);

    if (free && p.jumpBuf > 0 && (p.grounded || p.coyote > 0) && p.grabbing < 0) {
      p.vy = JUMP_V; p.grounded = false; p.coyote = 0; p.jumpBuf = 0; this.emit('foot.jump', { slot: p.slot, ...this.at(p) });
    }

    let dx = p.vx * DT, dz = p.vz * DT;
    if (p.knock > 0) { // 선형 감속. 합이 정확히 목표 거리
      const f = (2 * (p.knock - 0.5)) / (p.knock0 * p.knock0);
      dx = p.kx * f; dz = p.kz * f; p.knock--;
    }
    if (this.mood.type === 'gust' && !p.hang) dx += this.mood.dir * MOOD.gust * DT * (p.grounded ? 1 : 1.6);
    p.x += dx; p.z += dz;
    this.world.pushOut(p);

    // 수직
    const wasY = p.y;
    if (p.grounded) {
      const g = this.world.ground(p.x, p.z, p.y + MOVE.step);
      if (g && g.y >= p.y - MOVE.snap) { p.y = g.y; p.vy = 0; p.hangUsed = false; this.setZone(p, g.solid.region); }
      else { p.grounded = false; p.coyote = MOVE.coyote; p.airTicks = 0; p.vy = 0; }
    } else {
      if (p.coyote > 0) p.coyote--;
      p.airTicks++;
      const gr = MOVE.gravity * (this.mood.type === 'float' ? MOOD.floatGravity : 1);
      p.y += p.vy * DT - 0.5 * gr * DT * DT; p.vy = Math.max(-25, p.vy - gr * DT);
      if (p.vy <= 0) {
        const g = this.world.ground(p.x, p.z, Math.max(wasY, p.y) + 0.02);
        if (g && p.y <= g.y) {
          p.y = g.y; const hard = p.vy < -4; p.vy = 0; p.grounded = true; p.hangUsed = false; this.setZone(p, g.solid.region);
          if (hard) this.emit('foot.land', { slot: p.slot, ...this.at(p), info: g.solid.look });
        }
      }
    }
  }
  private setZone(p: Player, r: Region) { p.zone = r === 'beach' || r === 'bridge' ? 'beach' : r === 'cliff' ? 'cliff' : 'plaza'; }

  private separate() {
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const a = this.players[i], b = this.players[j];
      if (a.dead || b.dead || a.hang || b.hang || Math.abs(a.y - b.y) > MOVE.height || a.grabbing === j || b.grabbing === i) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), R = MOVE.radius * 2;
      if (d >= R) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, m = Math.min(0.02, (R - d) * 0.25); // 약하게
      a.x -= nx * m; a.z -= nz * m; b.x += nx * m; b.z += nz * m;
      this.world.pushOut(a); this.world.pushOut(b);
    }
  }

  private falls(p: Player) {
    if (p.dead > 0 || p.hang > 0 || p.grounded) return;
    if (!p.hangUsed && p.vy < 0) {
      const e = this.world.edge(p, 1.05);
      if (e && !this.world.gone.has(this.world.byId.get(e.id)!.region)) {
        p.hang = COOP.hang; p.hangUsed = true; p.hx = e.x; p.hz = e.z; p.hnx = e.nx; p.hnz = e.nz; p.hy = e.y;
        p.x = e.x + e.nx * 0.36; p.z = e.z + e.nz * 0.36; p.y = e.y - 1.0; p.vx = p.vy = p.vz = 0; p.roll = 0; p.knock = 0;
        p.yaw = Math.atan2(-e.nx, -e.nz); p.use = null; p.windup = 0;
        this.releaseGrab(p, 'fall'); this.releaseFrom(p, 'fall');
        if (this.holding(p)) this.dropBanana(p, -e.nx, -e.nz, 'fall');
        this.emit('hang.start', { slot: p.slot, ...this.at(p) });
        return;
      }
    }
    if (this.holding(p) && p.y < 0.6 && !this.world.ground(p.x, p.z, p.y)) this.dropBanana(p, 0, 0, 'fall');
    if (p.y < LIFE.killY) {
      this.stats.falls++; this.tally[p.slot].falls++; this.emit('fall', { slot: p.slot, ...this.at(p) });
      if (this.holding(p)) this.dropBanana(p, 0, 0, 'fall');
      this.releaseGrab(p, 'fall'); this.releaseFrom(p, 'fall'); this.loseCoconut(p);
      p.weapon = p.ammo = p.swing = p.daze = p.dazeT = 0;
      p.dead = LIFE.respawn; p.use = null; p.windup = 0; p.knock = 0; p.roll = 0; p.vx = p.vy = p.vz = 0;
    }
  }

  private respawn(p: Player) {
    const w = this.world;
    const plaza = [...RESPAWNS.plaza], tries: V2[][] = [];
    if (p.zone === 'beach') tries.push(RESPAWNS.beach, RESPAWNS.plazaSouth);
    else if (p.zone === 'cliff') tries.push(RESPAWNS.cliff, RESPAWNS.plazaSouth);
    tries.push(plaza);
    let best = plaza[0], bd = -1;
    for (const list of tries) {
      for (const q of list) {
        if (!w.validGround(q)) continue;
        const d = Math.min(...this.players.filter((o) => o !== p && !o.dead).map((o) => dist(o, q)), 99);
        if (d > bd) { bd = d; best = q; }
      }
      if (bd >= 0) break;
    }
    p.x = best.x; p.z = best.z; p.y = w.ground(best.x, best.z, 2.3)!.y; p.vx = p.vy = p.vz = 0; p.grounded = true; p.hangUsed = false; p.immune = 0; p.jumpBuf = 0;
    p.yaw = Math.atan2(-best.x, -18 - best.z); p.protect = LIFE.protect;
    this.emit('respawn', { slot: p.slot, ...this.at(p) });
  }

  // ───────────────────────────────────────────── 대상 선택
  private inFront(p: Player, x: number, z: number, aim?: number) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.6) return true;
    const dot = (y: number) => (dx * Math.sin(y) + dz * Math.cos(y)) / d;
    return dot(p.yaw) >= HIT.arcCos || (aim !== undefined && dot(aim) >= HIT.arcCos);
  }
  canPick(p: Player) {
    const b = this.banana;
    return b.state === 'FREE' && b.owner === null && Math.hypot(b.x - p.x, b.z - p.z) <= BANANA.pickRange && Math.abs(b.y - p.y) < 1.4
      && !(b.lock > 0 && b.lastOwner === p.slot) && this.world.sight(p.x, p.z, b.x, b.z, p.y);
  }
  canBoard(p: Player) {
    return this.balloonReady && this.holding(p) && p.grounded && this.free(p) && Math.hypot(p.x - BOARD.x, p.z - BOARD.z) <= BOARD.radius;
  }

  /** E 우선순위: 구조 → 장치 → 줍기. 화면 안내도 이 함수를 쓴다 */
  findUse(p: Player, aim: number): UseTarget | null {
    if (!this.free(p)) return null;
    if (this.holding(p)) return null; // 탑승은 원 안에 서 있기만 하면 된다
    let best: UseTarget | null = null, bd = Infinity;
    const near = (x: number, z: number, r: number, t: UseTarget) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d <= r && d < bd && this.inFront(p, x, z, aim) && this.world.sight(p.x, p.z, x, z, p.y)) { bd = d; best = t; }
    };
    if (p.grounded) for (const o of this.players) if (o !== p && o.hang > 0 && Math.abs(o.hy - p.y) < 0.6) near(o.x, o.z, COOP.rescueRange, { kind: 'rescue', a: o.slot, b: 0 });
    if (best) return best;
    if (!this.bridgeOpen) this.ropes.forEach((r, i) => { if (!r.locked) ROPES[i].handles.forEach((h, k) => { if (r.holders[k] < 0 || r.holders[k] === p.slot) near(h.x, h.z, COOP.handleRange, { kind: 'handle', a: i, b: k }); }); });
    else if (!this.pulley.done) PULLEYS.forEach((h, k) => near(h.x, h.z, COOP.handleRange + 0.5, { kind: 'pulley', a: k, b: 0 }));
    if (best) return best;
    if (this.canPick(p)) near(this.banana.x, this.banana.z, BANANA.pickRange, { kind: 'pickup', a: 0, b: 0 });
    if (!best && p.weapon) this.crates.forEach((q, i) => { if (q.kind && q.kind !== p.weapon) near(CRATES[i].x, CRATES[i].z, FIGHT.pick + 0.3, { kind: 'weapon', a: i, b: 0 }); });
    if (!this.contest && p.coconut < 0) this.coconuts.forEach((c, i) => { if (!c.gone && c.owner < 0 && !c.air) near(c.x, c.z, BANANA.pickRange, { kind: 'coconut', a: i, b: 0 }); });
    return best;
  }

  private targetPlayer(p: Player, range: number): Player | null {
    let best: Player | null = null, bd = range;
    for (const o of this.players) {
      if (o === p || this.ally(o.slot, p.slot) || !this.vulnerable(o) || Math.abs(o.y - p.y) > 1.1) continue;
      const d = dist(o, p);
      if (d <= bd && this.inFront(p, o.x, o.z) && this.world.sight(p.x, p.z, o.x, o.z, p.y)) { bd = d; best = o; }
    }
    return best;
  }
  vulnerable(o: Player) { return o.dead === 0 && o.hang === 0 && o.immune === 0 && o.protect === 0; }

  // ───────────────────────────────────────────── 공격
  private attack(p: Player, aim: number) {
    if (this.holding(p)) { p.yaw = aim; return this.throwBanana(p); }
    if (p.coconut >= 0) {
      p.yaw = aim; const c = this.coconuts[p.coconut]; p.coconut = -1; c.owner = -1; c.air = true; p.throwAnim = 18;
      c.x = p.x + Math.sin(aim) * 0.4; c.y = p.y + 1.2; c.z = p.z + Math.cos(aim) * 0.4; c.vy = 8; c.vx = Math.sin(aim) * 9; c.vz = Math.cos(aim) * 9;
      this.emit('coconut.throw', { slot: p.slot, ...this.at(p) }); return;
    }
    if (p.grabbing >= 0) {
      const o = this.players[p.grabbing]; p.yaw = aim; p.throwAnim = 18;
      this.releaseGrab(p, 'throw'); this.emit('grab.throw', { slot: p.slot, other: o.slot, ...this.at(o) });
      this.strike(o, Math.sin(aim), Math.cos(aim), HIT.throwDistance, p.slot); return;
    }
    if (!this.contest || p.pushCd > 0) return;
    p.yaw = aim; p.pushCd = HIT.pushCooldown; p.windup = HIT.pushWindup; this.stats.pushes++;
    this.emit('push.start', { slot: p.slot, ...this.at(p) });
  }
  private resolveHits() {
    const hits: [Player, Player][] = [];
    for (const p of this.players) if (p.windup > 0 && --p.windup === 0) {
      const o = this.free(p) ? this.targetPlayer(p, HIT.pushRange) : null;
      if (o) hits.push([p, o]); else this.emit('push.miss', { slot: p.slot, ...this.at(p) });
    }
    const done = new Set<Player>();
    for (const [p, o] of hits) if (!done.has(o)) { done.add(o); this.strike(o, Math.sin(p.yaw), Math.cos(p.yaw), HIT.pushDistance, p.slot); }
  }
  private strike(o: Player, dx: number, dz: number, d: number, by: number) {
    if (o.bubble > 0) { o.bubble = 0; o.immune = Math.max(o.immune, 30); this.emit('bubble.pop', { slot: o.slot, other: by, ...this.at(o) }); return; } // 거품이 한 번 대신 맞는다
    this.stats.hits++; this.tally[o.slot].hurt++; if (by !== o.slot) this.tally[by].hits++;
    if (this.holding(o)) this.dropBanana(o, dx, dz, 'hit');
    this.releaseGrab(o, 'hit'); this.releaseFrom(o, 'hit'); this.loseCoconut(o);
    o.roll = HIT.roll; o.immune = HIT.roll + HIT.immune; o.windup = 0; o.swing = 0; o.daze = o.dazeT = 0; o.use = null; o.jumpBuf = 0;
    o.kx = dx * d; o.kz = dz * d; o.knock = o.knock0 = HIT.roll; o.vx = o.vz = 0; o.yaw = Math.atan2(-dx, -dz);
    this.emit('body.hit', { slot: o.slot, other: by, ...this.at(o) });
  }

  private tryGrab(p: Player, aim: number) {
    if (!this.contest || this.holding(p) || p.grabCd > 0 || p.grabbing >= 0 || p.windup > 0) return;
    p.yaw = aim;
    const o = this.targetPlayer(p, HIT.grabRange);
    if (!o || o.grabbedBy >= 0) return;
    this.releaseGrab(o, 'grabbed');
    p.grabbing = o.slot; p.grabTicks = HIT.grabMax; o.grabbedBy = p.slot; o.escape = 0; o.use = null; o.windup = 0; o.jumpBuf = 0;
    this.emit('grab.start', { slot: p.slot, other: o.slot, ...this.at(o) });
  }
  private grabTick(p: Player, c: Cmd) {
    if (p.grabbing < 0) return;
    const o = this.players[p.grabbing];
    const oc = o.jumpBuf > 0; if (oc && o.escape === 0) { o.escape = HIT.grabEscape; o.jumpBuf = 0; }
    if (o.escape > 0 && --o.escape === 0) return this.releaseGrab(p, 'escape');
    if (--p.grabTicks <= 0 || !c.grab || o.dead || o.hang) return this.releaseGrab(p, 'end');
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
    if (d > HIT.grabRange + 0.8) return this.releaseGrab(p, 'far');
    if (d > 1e-3) p.yaw = turn(p.yaw, Math.atan2(dx, dz), 10 * DT);
    if (d > HIT.grabGap) { const m = Math.min(0.09, d - HIT.grabGap); o.x -= (dx / d) * m; o.z -= (dz / d) * m; this.world.pushOut(o); }
  }
  private releaseGrab(p: Player, why: string) {
    if (p.grabbing < 0) return;
    const o = this.players[p.grabbing]; o.grabbedBy = -1; o.escape = 0; p.grabbing = -1; p.grabCd = HIT.grabCooldown;
    this.emit('grab.end', { slot: p.slot, other: o.slot, info: why });
  }
  private releaseFrom(o: Player, why: string) { if (o.grabbedBy >= 0) this.releaseGrab(this.players[o.grabbedBy], why); }

  // ───────────────────────────────────────────── 누르고 있는 상호작용
  private useTick(p: Player, c: Cmd) {
    const u = p.use; if (!u) return;
    if (!c.use || !this.free(p)) { p.use = null; p.useTicks = 0; return; }
    p.useTicks++;
    if (u.kind === 'rescue') {
      const o = this.players[u.a];
      if (o.hang === 0 || dist(o, p) > COOP.rescueRange + 0.1) { p.use = null; return; }
      p.yaw = turn(p.yaw, Math.atan2(o.x - p.x, o.z - p.z), 12 * DT);
      if (p.useTicks >= COOP.rescueHold) {
        const ix = -o.hnx, iz = -o.hnz;
        o.hang = 0; o.x = o.hx + ix * 0.5; o.z = o.hz + iz * 0.5; o.y = o.hy; o.vy = 0; o.grounded = true;
        for (const q of [o, p]) { q.roll = HIT.roll; q.kx = ix * (q === o ? 1.1 : 1.5); q.kz = iz * (q === o ? 1.1 : 1.5); q.knock = q.knock0 = HIT.roll; q.vx = q.vz = 0; q.use = null; }
        this.stats.rescues++; this.tally[p.slot].saves++; this.emit('rescue.ok', { slot: p.slot, other: o.slot, x: (o.x + p.x) / 2, y: o.y, z: (o.z + p.z) / 2 });
      }
    } else if (u.kind === 'handle' || u.kind === 'pulley') {
      const h = u.kind === 'handle' ? ROPES[u.a].handles[u.b] : PULLEYS[u.a];
      const done = u.kind === 'handle' ? this.ropes[u.a].locked : this.pulley.done;
      if (done || dist(h, p) > COOP.handleRange + (u.kind === 'pulley' ? 0.7 : 0.2)) { p.use = null; return; }
      this.loseCoconut(p);
      if (Math.hypot(c.mx, c.mz) < 0.1) p.yaw = turn(p.yaw, Math.atan2(h.x - p.x, h.z - p.z), 12 * DT);
    } else if (u.kind === 'weapon') {
      const q = this.crates[u.a]; if (q.kind) this.arm(p, u.a); p.use = null;
    } else if (u.kind === 'coconut') {
      const k = this.coconuts[u.a]; if (!k.gone && k.owner < 0) { k.owner = p.slot; p.coconut = u.a; this.emit('coconut.pick', { slot: p.slot, ...this.at(p) }); }
      p.use = null;
    }
  }

  private devices() {
    // 줄: 서로 다른 두 명이 동시에 2초
    this.ropes.forEach((r, i) => {
      r.holders = [-1, -1]; if (r.locked) return;
      for (const p of this.players) if (p.use?.kind === 'handle' && p.use.a === i) { if (r.holders[p.use.b] < 0) r.holders[p.use.b] = p.slot; else p.use = null; }
      const npc = this.npc.active && this.npc.kind === 'rope' && this.npc.index === i && this.npc.working;
      const n = (r.holders[0] >= 0 ? 1 : 0) + (r.holders[1] >= 0 ? 1 : 0);
      if (n === 2 || npc) {
        if (++r.ticks >= COOP.ropeHold) {
          r.locked = true; this.stats.firstCoopTick ??= this.tick;
          this.emit('rope.lock', { n: i, x: ROPES[i].x, y: 1, z: 26 });
          if (this.ropes.every((q) => q.locked)) {
            this.bridgeOpen = true; this.bridgeOpenTick = this.tick; this.world.setActive('ramp', true); this.world.setActive('gateBridge', false);
            this.emit('bridge.open', { x: 0, y: 1, z: 16 });
          }
        }
      } else { r.ticks = 0; if (n === 1 && this.tick % 60 === 0) this.emit('rope.wait', { n: i, x: ROPES[i].x, y: 1, z: 26 }); }
    });
    // 도르래: 양쪽 동시 시간 누적 12초
    const pl = this.pulley; pl.holders = [0, 0];
    if (!pl.done) {
      for (const p of this.players) if (p.use?.kind === 'pulley') pl.holders[p.use.a]++;
      const npc = this.npc.active && this.npc.kind === 'pulley' && this.npc.working;
      if ((pl.holders[0] && pl.holders[1]) || npc) {
        if (++pl.ticks % 40 === 0) this.emit('pulley.turn', { x: 0, y: 2, z: 4 });
        if (pl.ticks >= COOP.pulleyTotal) { pl.done = true; this.cliffTick = this.tick; this.world.setActive('gateCliff', false); this.emit('cliff.open', { x: 0, y: 2, z: -2 }); }
      } else if (this.tick % 60 === 0) pl.holders.forEach((n, k) => { if (n) this.emit('rope.wait', { n: 3 + k, ...PULLEYS[k], y: 3 }); });
    }
    // 지름길 발판
    this.doors.forEach((d, i) => {
      if (d.open) return;
      const who = DOORS[i].plates.map((q) => this.players.find((p) => p.grounded && !p.dead && dist(p, q) <= COOP.plateRadius && p.y > 1.8)?.slot ?? -1);
      d.on = who.map((s) => s >= 0);
      if (who[0] >= 0 && who[1] >= 0 && who[0] !== who[1]) { if (++d.ticks >= COOP.plateHold) this.openDoor(d); } else d.ticks = 0;
    });
  }

  // ───────────────────────────────────────────── 바나나
  private freeBanana(x: number, y: number, z: number) {
    const b = this.banana; b.state = 'FREE'; b.owner = null; b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0; b.air = 0; b.returning = 0;
  }
  private launch(p: Player, dx: number, dz: number, d: number, vy: number) {
    const b = this.banana, h = 0.8, g = BANANA.gravity, t = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
    if (b.state === 'BOARDING') { this.stats.boardCancels++; this.emit('board.cancel', { slot: p.slot, info: 'drop' }); }
    b.state = 'AIRBORNE'; b.lastOwner = p.slot; b.owner = null; b.boardTicks = 0; b.air = 0; b.returning = 0; b.lock = 0; b.pass = false;
    b.x = p.x; b.y = p.y + h; b.z = p.z; b.vy = vy; b.vx = (dx * d) / t; b.vz = (dz * d) / t;
    p.use = null;
  }
  private dropBanana(p: Player, dx: number, dz: number, why: string) { this.launch(p, dx, dz, BANANA.dropDistance, 4); this.emit('banana.drop', { slot: p.slot, ...this.at(p), info: why }); }
  private throwBanana(p: Player) {
    this.launch(p, Math.sin(p.yaw), Math.cos(p.yaw), BANANA.throwDistance, 6); this.banana.pass = this.teams; p.throwAnim = 18; p.wcd = Math.max(p.wcd, 24); p.pushCd = Math.max(p.pushCd, 20);
    this.emit('banana.throw', { slot: p.slot, ...this.at(p) });
  }

  private ballistic(b: { x: number; y: number; z: number; vx: number; vy: number; vz: number }): number | null {
    const w = this.world, g = BANANA.gravity, wasY = b.y;
    b.x += b.vx * DT; b.z += b.vz * DT; b.y += b.vy * DT - 0.5 * g * DT * DT; b.vy -= g * DT;
    if (w.pushOut(b, 0.18, 0.3)) { b.vx *= -0.25; b.vz *= -0.25; }
    if (b.vy <= 0) {
      const f = w.ground(b.x, b.z, wasY + 0.02);
      if (f && b.y <= f.y) {
        if (f.solid.tall) { // 울타리 위에는 얹히지 않는다
          const s = f.solid; if (s.kind === 'cyl') b.x += 0.2; else if (s.hx < s.hz) b.x += b.x < s.x ? -0.1 : 0.1; else b.z += b.z < s.z ? -0.1 : 0.1;
          b.y = f.y; b.vy = 0; b.vx = b.vz = 0; return null;
        }
        b.y = f.y; b.vx = b.vy = b.vz = 0; return f.y;
      }
    }
    return null;
  }

  private bananaPhysics() {
    const b = this.banana;
    if (b.lock > 0) b.lock--;
    if (b.returning > 0) { if (--b.returning === 0) { this.freeBanana(b.rx, 2, b.rz); b.lastOwner = null; this.emit('banana.returned', this.at(b)); } return; }
    if (b.state === 'HELD' || b.state === 'BOARDING') { const p = this.players[b.owner!]; this.tally[p.slot].hold++; b.x = p.x; b.y = p.y + 0.6; b.z = p.z; return; }
    if (b.state === 'FREE') { if (!this.world.ground(b.x, b.z, b.y + 0.05)) { b.state = 'AIRBORNE'; b.air = 0; b.vx = b.vy = b.vz = 0; } return; }
    if (b.state !== 'AIRBORNE') return;
    const land = this.ballistic(b); b.air++;
    // 팀전: 던진 바나나를 우리 편이 바로 받는다
    if (b.pass && b.air > 5 && b.lastOwner !== null) {
      const m = this.mates(this.players[b.lastOwner]).find((q) => this.free(q) && Math.hypot(q.x - b.x, q.z - b.z) < TEAM.catchRange && b.y > q.y - 0.2 && b.y < q.y + 2);
      if (m) { this.take(m); this.emit('pass', { slot: m.slot, other: b.lastOwner, ...this.at(m) }); return; }
    }
    if (land !== null) { b.state = 'FREE'; b.lock = b.lastOwner !== null ? BANANA.selfLock : 0; this.emit('banana.land', this.at(b)); }
    else if (b.y < -1 || b.air >= BANANA.airStall) this.returnBanana();
  }
  private returnBanana() {
    const b = this.banana, ok = PEDESTALS.filter((q) => this.world.validGround(q));
    const q = ok.sort((m, n) => dist(m, b) - dist(n, b))[0] ?? PEDESTAL_CENTER;
    b.returning = BANANA.returnDelay; b.rx = q.x; b.rz = q.z; b.vx = b.vy = b.vz = 0;
    this.emit('banana.return', { x: q.x, y: 2, z: q.z });
  }

  private pickup(picks: number[]) {
    const c = picks.map((s) => this.players[s]).filter((p) => p.use?.kind === 'pickup');
    for (const p of c) p.use = null;
    const ok = c.filter((p) => this.free(p) && this.canPick(p));
    if (!ok.length) return;
    const b = this.banana, d = (p: Player) => Math.round(Math.hypot(b.x - p.x, b.z - p.z) * 1e4), turnOrder = (p: Player) => (p.slot - this.priority + 6) % 6;
    ok.sort((p, q) => d(p) - d(q) || turnOrder(p) - turnOrder(q));
    if (ok.length > 1 && d(ok[0]) === d(ok[1])) this.priority = (ok[0].slot + 1) % 6;
    this.take(ok[0]);
  }
  private take(p: Player) {
    const b = this.banana; b.pass = false; b.state = 'HELD'; b.owner = p.slot; b.boardTicks = 0; this.stats.ownerChanges++; this.tally[p.slot].picks++; p.bubble = 0;
    this.emit('banana.pick', { slot: p.slot, ...this.at(p) });
  }

  private boardCancel() {
    const b = this.banana;
    if (b.state !== 'BOARDING') return;
    const p = this.players[b.owner!];
    if (this.canBoard(p)) return;
    b.state = 'HELD'; b.boardTicks = 0; p.use = null; this.stats.boardCancels++;
    this.emit('board.cancel', { slot: p.slot, info: p.grabbedBy >= 0 ? 'grabbed' : 'leave' });
  }
  private boardProgress() {
    const b = this.banana; if (b.owner === null) return;
    const p = this.players[b.owner];
    const k = this.rideKey(p.slot); if (b.state === 'HELD' && this.canBoard(p)) { b.state = 'BOARDING'; b.boardTicks = this.rides[k]; this.emit('board.start', { slot: p.slot, ...this.at(p) }); }
    if (b.state !== 'BOARDING') return;
    b.boardTicks = this.rides[k] += (this.mates(p).some((m) => this.free(m) && Math.hypot(m.x - BOARD.x, m.z - BOARD.z) <= BOARD.radius) ? 2 : 1) * (this.rush ? 2 : 1);
    if (b.boardTicks >= this.boardHold) this.end(p.slot);
  }

  // ───────────────────────────────────────────── 재미 요소
  private moodTick() {
    const m = this.mood; if (m.left > 0 && --m.left === 0) { this.emit('mood.end', { info: m.type }); m.type = ''; }
    if (this.spawnTick < 0 || m.next >= MOOD.at.length || this.tick < this.spawnTick + MOOD.at[m.next]) return;
    m.next++; m.type = (['float', 'slip', 'gust'] as const)[this.rng.int(3)]; m.left = MOOD.life; m.dir = this.rng.next() < 0.5 ? -1 : 1; this.emit('mood.start', { info: m.type, n: m.dir });
  }
  // ───────────────────────────────────────────── 무기
  private arm(p: Player, i: number) {
    const q = this.crates[i]; p.weapon = q.kind; p.ammo = ARMS[q.kind].ammo; p.wcd = 12; q.kind = 0; q.cd = FIGHT.respawn;
    this.emit('weapon.pick', { slot: p.slot, n: p.weapon, x: CRATES[i].x, y: 2, z: CRATES[i].z });
  }
  private fire(p: Player, aim: number) {
    if (p.wcd > 0 || p.windup > 0 || p.swing > 0) return;
    const k = p.weapon, w = ARMS[k], sx = Math.sin(aim), sz = Math.cos(aim); p.yaw = aim; p.wcd = w.cd; p.protect = 0;
    if (k === WEAPON.sword) p.swing = FIGHT.windup;
    else {
      const o = k === WEAPON.bomb ? 0.35 : 0.55, q = { x: p.x + sx * o, y: p.y + FIGHT.height, z: p.z + sz * o };
      if (this.shots.length >= 40) this.shots.shift();
      this.shots.push({ ...q, vx: sx * w.speed, vy: w.up, vz: sz * w.speed, owner: p.slot, kind: k, life: w.life }); if (k === WEAPON.bomb) p.throwAnim = 18;
    }
    this.emit('weapon.fire', { slot: p.slot, n: k, x: p.x + sx * 0.6, y: p.y + FIGHT.height, z: p.z + sz * 0.6 });
    if (--p.ammo <= 0 && k !== WEAPON.sword) this.disarm(p);
  }
  private disarm(p: Player) { const k = p.weapon; p.weapon = p.ammo = 0; this.emit('weapon.empty', { slot: p.slot, n: k, ...this.at(p) }); }
  /** 바나나가 나오기 전에는 연습만 된다. 맞아도 넘어지지 않는다 */
  private hurt(o: Player, dx: number, dz: number, d: number, by: number, kind: number) {
    this.emit('weapon.hit', { slot: o.slot, other: by, n: kind, ...this.at(o) }); if (this.contest) this.strike(o, dx, dz, d, by);
  }
  private foe(o: Player, by: number) { return o.slot !== by && !this.ally(o.slot, by) && this.vulnerable(o); }
  private blast(q: Shot) {
    const w = ARMS[q.kind]; this.emit('boom', { slot: q.owner, n: q.kind, x: q.x, y: q.y, z: q.z });
    for (const o of this.players) {
      const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz); if (d > w.radius || Math.abs(o.y + 0.6 - q.y) > w.radius) continue;
      const nx = d > 0.05 ? dx / d : q.vx / (w.speed || 1), nz = d > 0.05 ? dz / d : q.vz / (w.speed || 1);
      if (d > 0.4 && !this.world.sight(q.x, q.z, o.x, o.z, o.y)) continue; // 벽 뒤는 안전하다
      if (o.slot === q.owner) { // 자기 폭발은 다치지 않고 높이 뛴다
        if (this.free(o) && !this.holding(o)) { o.vy = FIGHT.blastJump; o.grounded = false; o.coyote = 0; o.airTicks = 0; o.kx = nx * 1.6; o.kz = nz * 1.6; o.knock = o.knock0 = HIT.roll; }
      } else if (this.foe(o, q.owner)) this.hurt(o, nx, nz, w.knock * (1 - 0.35 * (d / w.radius)), q.owner, q.kind);
    }
  }
  private arms() {
    // 상자: 광장이 열리면 나온다
    if (this.pulley.done) for (const q of this.crates) {
      const at = CRATES[q.spot], ok = this.world.validGround(at);
      if (q.cd > 0) { if (--q.cd === 0) { if (ok) q.kind = 1 + this.rng.int(5); else q.cd = 60; } continue; }
      if (!ok) { q.cd = 60; q.kind = 0; continue; }
      const i = q.spot, p = this.players.find((o) => (o.weapon === 0 || o.weapon === q.kind && o.ammo < ARMS[q.kind].ammo) && this.free(o) && dist(o, at) < FIGHT.pick && Math.abs(o.y - 2) < 1.3 && !this.holding(o));
      if (p) this.arm(p, i);
    }
    // 칼: 앞쪽 140도를 한 번에
    for (const p of this.players) if (p.swing > 0 && --p.swing === 0) {
      const w = ARMS[WEAPON.sword], dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
      if (this.free(p)) for (const o of this.players) {
        const x = o.x - p.x, z = o.z - p.z, d = Math.hypot(x, z);
        if (d > w.radius || Math.abs(o.y - p.y) > 1.2 || !this.foe(o, p.slot) || (d > 0.5 && (x * dx + z * dz) / d < FIGHT.swordCos) || !this.world.sight(p.x, p.z, o.x, o.z, p.y)) continue;
        this.hurt(o, dx, dz, w.knock, p.slot, WEAPON.sword);
      }
      if (p.ammo <= 0 && p.weapon === WEAPON.sword) this.disarm(p);
    }
    // 날아가는 것들. 빠른 탄이 벽이나 사람을 건너뛰지 않게 잘게 나눈다
    for (const q of this.shots) {
      const w = ARMS[q.kind], n = Math.max(1, Math.ceil((w.speed * DT) / 0.28)), h = DT / n, bomb = q.kind === WEAPON.bomb, boom = bomb || q.kind === WEAPON.bazooka; q.life--;
      for (let i = 0; i < n && q.life > 0; i++) {
        q.x += q.vx * h; q.z += q.vz * h; q.y += q.vy * h; q.vy -= w.gravity * h;
        const t = this.world.pushOut(q, 0.1, 0.15), g = this.world.ground(q.x, q.z, q.y + 0.35);
        if (bomb) { if (t) { q.vx *= -0.35; q.vz *= -0.35; } if (g && q.y < g.y + 0.16 && q.vy < 0) { q.y = g.y + 0.16; q.vy *= -0.42; q.vx *= 0.72; q.vz *= 0.72; } }
        else if (t || (g && g.y > q.y)) { q.life = 0; break; }
        const o = this.players.find((r) => this.foe(r, q.owner) && Math.hypot(r.x - q.x, r.z - q.z) < (boom ? 0.55 : w.radius) && q.y > r.y - 0.1 && q.y < r.y + 1.5);
        if (!o) continue;
        q.life = 0;
        if (!boom) {
          const v = Math.hypot(q.vx, q.vz) || 1, dx = q.vx / v, dz = q.vz / v;
          if (q.kind === WEAPON.gun && o.bubble === 0 && this.contest && o.daze + 1 < FIGHT.daze) { o.daze++; o.dazeT = FIGHT.dazeLife; this.emit('weapon.hit', { slot: o.slot, other: q.owner, n: q.kind, ...this.at(o) }); }
          else this.hurt(o, dx, dz, w.knock, q.owner, q.kind);
        }
      }
      if (q.life <= 0 && boom) { q.life = 0; this.blast(q); }
      if (q.y < -3) q.life = 0;
    }
    this.shots = this.shots.filter((q) => q.life > 0);
  }
  private useSnack(p: Player, aim: number) {
    const k = p.item; p.item = 0; this.tally[p.slot].snacks++; const sx = Math.sin(aim), sz = Math.cos(aim);
    if (k === ITEM.chili) p.boost = SNACK.boost;
    else if (k === ITEM.bubble) p.bubble = SNACK.bubble;
    else if (k === ITEM.peel) { if (this.peels.length >= 12) this.peels.shift(); this.peels.push({ x: p.x - Math.sin(p.yaw) * 0.7, y: p.y, z: p.z - Math.cos(p.yaw) * 0.7, owner: p.slot, age: 0 }); }
    else if (k === ITEM.nut) { p.yaw = aim; p.throwAnim = 18; this.nuts.push({ x: p.x + sx * 0.5, y: p.y + 1.0, z: p.z + sz * 0.5, vx: sx * SNACK.nutSpeed, vy: 1.6, vz: sz * SNACK.nutSpeed, owner: p.slot, life: SNACK.nutLife }); }
    this.emit('snack.use', { slot: p.slot, n: k, ...this.at(p) });
  }
  private fun() {
    // 간식 상자: 광장이 열리면 나온다. 바나나 전에는 서로 해치지 않는 간식만
    if (this.pulley.done) for (const s of this.snacks) {
      const q = SNACKS[s.spot], ok = this.world.validGround(q);
      if (s.cd > 0) { if (--s.cd === 0) { if (ok) s.kind = this.contest ? 1 + this.rng.int(4) : this.rng.next() < 0.6 ? ITEM.chili : ITEM.bubble; else s.cd = 60; } continue; }
      if (!ok) { s.cd = 60; s.kind = 0; continue; }
      const p = this.players.find((o) => o.item === 0 && this.free(o) && dist(o, q) < SNACK.range && Math.abs(o.y - 2) < 1.3 && !this.holding(o));
      if (p) { p.item = s.kind; s.kind = 0; s.cd = SNACK.respawn; this.emit('snack.pick', { slot: p.slot, n: p.item, x: q.x, y: 2, z: q.z }); }
    }
    for (const q of this.peels) {
      q.age++; const g = this.world.ground(q.x, q.z, q.y + 0.1); if (!g) { q.age = 1e6; continue; }
      const p = this.players.find((o) => o.grounded && this.vulnerable(o) && o.roll === 0 && (o.slot !== q.owner || q.age > SNACK.peelArm) && !this.ally(o.slot, q.owner) && dist(o, q) < SNACK.peelRange && Math.abs(o.y - q.y) < 0.5);
      if (p) { q.age = 1e6; this.tally[p.slot].slips++; const v = Math.hypot(p.vx, p.vz), a = v > 0.5 ? Math.atan2(p.vx, p.vz) : p.yaw; this.emit('slip', { slot: p.slot, other: q.owner, ...this.at(p) }); this.strike(p, Math.sin(a), Math.cos(a), SNACK.slipDistance, q.owner); }
    }
    this.peels = this.peels.filter((q) => q.age < SNACK.peelLife);
    for (const n of this.nuts) {
      n.life--; n.x += n.vx * DT; n.z += n.vz * DT; n.y += n.vy * DT; n.vy -= SNACK.nutGravity * DT;
      const o = this.players.find((t) => this.foe(t, n.owner) && Math.hypot(t.x - n.x, t.z - n.z) < SNACK.nutRange && n.y > t.y - 0.1 && n.y < t.y + 1.5);
      if (o) { n.life = 0; const v = Math.hypot(n.vx, n.vz) || 1; this.emit('nut.hit', { slot: o.slot, other: n.owner, ...this.at(o) }); this.strike(o, n.vx / v, n.vz / v, SNACK.nutKnock, n.owner); }
      else if (this.world.pushOut({ x: n.x, y: n.y, z: n.z }, 0.12, 0.2) || (this.world.ground(n.x, n.z, n.y + 0.4)?.y ?? -9) > n.y) n.life = 0;
    }
    this.nuts = this.nuts.filter((n) => n.life > 0);
    // 버섯 점프대: 울타리를 넘을 만큼 튕긴다
    for (const p of this.players) if (p.grounded && !p.dead && !p.hang && p.grabbedBy < 0) for (const q of PADS) if (Math.abs(p.y - 2) < 0.1 && dist(p, q) < PAD.radius) {
      p.vy = Math.sqrt(2 * MOVE.gravity * PAD.height); p.grounded = false; p.coyote = 0; p.airTicks = 0; this.emit('pad.bounce', { slot: p.slot, x: q.x, y: 2, z: q.z });
    }
  }

  // ───────────────────────────────────────────── 연습용 코코넛, 핑
  private loseCoconut(p: Player) { if (p.coconut >= 0) { const c = this.coconuts[p.coconut]; c.owner = -1; c.air = true; c.x = p.x; c.y = p.y + 0.9; c.z = p.z; c.vx = c.vz = 0; c.vy = 3; p.coconut = -1; } }
  private coconutPhysics(c: Coconut) {
    if (c.gone) return;
    if (c.owner >= 0) { const p = this.players[c.owner]; c.x = p.x; c.y = p.y + 0.6; c.z = p.z; return; }
    if (!c.air) return;
    TARGETS.forEach((t, i) => { if (this.targets[i].hit === 0 && Math.hypot(c.x - t.x, c.y - t.y, c.z - t.z) < 1.1) { this.targets[i].hit = 60; this.stats.targets++; this.emit('target.hit', { n: i, ...t }); } });
    if (this.ballistic(c) !== null) { c.air = false; this.emit('coconut.land', this.at(c)); }
    else if (c.y < -2) { const i = this.coconuts.indexOf(c); Object.assign(c, { ...COCONUTS[i], y: 4, vx: 0, vy: 0, vz: 0 }); }
  }
  private ping(p: Player, aim: number) {
    p.pingCd = PING.cooldown;
    let x = p.x + Math.sin(aim) * 4, z = p.z + Math.cos(aim) * 4, info = '', n = 0, bd = 5;
    const dev = (q: V2, label: string, need: number) => { const d = dist(p, q); if (d < bd && this.inFront(p, q.x, q.z, aim)) { bd = d; x = q.x; z = q.z; info = label; n = need; } };
    this.ropes.forEach((r, i) => { if (!r.locked) ROPES[i].handles.forEach((h, k) => dev(h, 'handle:' + i + ':' + k, 2)); });
    if (this.bridgeOpen && !this.pulley.done) PULLEYS.forEach((h, k) => dev(h, 'pulley:' + k, 2));
    this.doors.forEach((d, i) => { if (!d.open) DOORS[i].plates.forEach((q, k) => dev(q, 'plate:' + i + ':' + k, 2)); });
    if (!info) { const g = this.world.ground(x, z, p.y + 1); if (!g) { x = p.x; z = p.z; } }
    this.emit('ping', { slot: p.slot, x, y: this.world.ground(x, z, p.y + 1)?.y ?? p.y, z, info, n });
  }

  /** 재현성 확인용 상태 지문 */
  hash(): string {
    let h = 2166136261;
    const add = (v: number) => { h ^= Math.round(v * 1e5) | 0; h = Math.imul(h, 16777619); };
    for (const p of this.players) { add(p.x); add(p.y); add(p.z); add(p.yaw); add(p.roll); }
    add(this.banana.x); add(this.banana.z); add(this.banana.owner ?? -1); add(this.tick); add(this.winner ?? -1);
    return (h >>> 0).toString(16);
  }
}

export function turn(a: number, b: number, max: number) {
  let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-max, Math.min(max, d));
}
export const sameCmd = (a: Cmd, b: Cmd) => a.mx === b.mx && a.mz === b.mz && a.aim === b.aim && a.jump === b.jump && a.use === b.use && a.attack === b.attack && a.grab === b.grab && a.ping === b.ping && a.item === b.item && a.emote === b.emote;

/** 기록한 입력으로 같은 경기를 다시 돌린다 */
export function replay(opt: SimOptions, log: Simulation['log'], frames: number): Simulation {
  const sim = new Simulation({ ...opt, record: false }), cur: Cmd[] = Array.from({ length: 6 }, () => ({ ...IDLE }));
  let i = 0;
  for (let f = 0; f < frames && !sim.ended; f++) {
    while (i < log.length && log[i].tick === f) { cur[log[i].slot] = log[i].cmd; i++; }
    sim.step(cur); sim.events.length = 0;
  }
  return sim;
}
export { rampY };
