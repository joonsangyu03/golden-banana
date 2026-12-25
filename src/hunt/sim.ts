/** 술래잡기 판정. 종이 도망자 넷과 술래 하나. 60Hz, 화면을 모른다. 시험과 봇과 게임이 같은 코드를 쓴다 */
import { rng } from '../open/land';
import type { Who } from '../open/eco';
import { BOXES, FOLDS, GATES, HALF, LAMPS, LINES, LOWS, NEED, SEEK, SPAWN, WELL, shove, sight } from './map';
export type Beast = 'sack' | 'shade';
export interface HIn { x: number; z: number; aim: number; walk: boolean; use: boolean; tap: boolean; attack: boolean; skill: boolean; skill2: boolean }
export const HREST: HIn = { x: 0, z: 0, aim: 0, walk: false, use: false, tap: false, attack: false, skill: false, skill2: false };
export type Life = 'ok' | 'torn' | 'down' | 'held' | 'hung' | 'out' | 'free';
export interface Runner { id: number; who: Who; skin: string; name: string; x: number; z: number; yaw: number; vx: number; vz: number; life: Life; hang: number; hangs: number; bleed: number; boost: number; hit: number; flat: number; cd: [number, number]; act: Act | null; prog: number; over: number; ox: number; oz: number; dash: number; line: number; struggle: number; qte: { at: number; t: number; w: number } | null; nextQ: number; lit: number; saves: number; patches: number }
export interface Act { k: 'lamp' | 'patch' | 'rescue' | 'gate' | 'break' | 'hang'; i: number }
export interface Seeker { kind: Beast; x: number; z: number; yaw: number; vx: number; vz: number; stun: number; slow: number; wind: number; cdA: number; cd: number; carry: number; shade: number; over: number; ox: number; oz: number; blind: number; hits: number; act: Act | null; prog: number; swing: number; hook: { x: number; z: number; vx: number; vz: number; t: number } | null }
export interface HEv { t: string; x: number; z: number; n?: number; s?: string }
export const RULE = { run: 4.7, walk: 2.2, torn: 4.5, crawl: 0.8, seek: 5.25, carry: 4.3, lamp: 30, patch: 9, rescue: 1.3, gate: 9, hang: 55, bleed: 80, dawn: 420, reach: 2.35, hook: 13 };
const D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const up = (r: Runner) => r.life === 'ok' || r.life === 'torn', alive = (r: Runner) => r.life !== 'out' && r.life !== 'free';

export class Hunt {
  t = 0; run: Runner[]; seek: Seeker; lamps = LAMPS.map(() => 0); awake = false; gates = GATES.map(() => ({ p: 0, open: false })); down = FOLDS.map(() => false); gone = FOLDS.map(() => false); well = false; ended = false; won: 'run' | 'seek' | null = null; why = ''; ev: HEv[] = []; steps: { x: number; z: number; t: number; id: number }[] = []; pings: { x: number; z: number; t: number }[] = []; private r: () => number;
  constructor(seed: number, folk: { who: Who; skin: string; name: string }[], kind: Beast) {
    this.r = rng((seed % 100000) + 17); for (let i = 0; i < 5; i++) this.r(); this.run = folk.map((f, id) => ({ id, ...f, x: SPAWN[id][0], z: SPAWN[id][1], yaw: Math.PI, vx: 0, vz: 0, life: 'ok', hang: RULE.hang, hangs: 0, bleed: RULE.bleed, boost: 0, hit: 0, flat: 0, cd: [8, 8], act: null, prog: 0, over: 0, ox: 0, oz: 0, dash: 0, line: -1, struggle: 0, qte: null, nextQ: 4, lit: 0, saves: 0, patches: 0 }));
    this.seek = { kind, x: SEEK[0], z: SEEK[1], yaw: 0, vx: 0, vz: 0, stun: 4, slow: 0, wind: 0, cdA: 0, cd: 6, carry: -1, shade: 0, over: 0, ox: 0, oz: 0, blind: 0, hits: 0, act: null, prog: 0, swing: 0, hook: null };
  }
  rand() { return this.r(); }
  emit(t: string, x: number, z: number, n?: number, s?: string) { this.ev.push({ t, x, z, n, s }); }
  get lit() { return this.lamps.filter((v) => v >= 1).length; }
  get left() { return this.run.filter(alive).length; }
  get freed() { return this.run.filter((r) => r.life === 'free').length; }
  /** 술래가 다가온 정도. 0~1. 심장 소리에 쓴다 */
  dread(r: { x: number; z: number }) { return Math.max(0, 1 - Math.max(0, D(r, this.seek) - 3) / 15); }

  // ── 할 수 있는 일
  can(r: Runner): Act | null {
    if (!up(r) || r.over || r.dash) return null; const m = this.run.find((o) => o !== r && o.life === 'hung' && D(o, r) < 2.3); if (m) return { k: 'rescue', i: m.id }; const w = this.run.find((o) => o !== r && (o.life === 'down' || o.life === 'torn') && D(o, r) < 1.7 && (o.life === 'down' || !o.act)); if (w) return { k: 'patch', i: w.id };
    for (const [i, p] of LAMPS.entries()) if (this.lamps[i] < 1 && !this.awake && Math.hypot(p[0] - r.x, p[1] - r.z) < 2) return { k: 'lamp', i }; for (const [i, q] of GATES.entries()) if (this.awake && !this.gates[i].open && D(q, r) < 3.2) return { k: 'gate', i }; return null;
  }
  /** 한 번 눌러 하는 일: 담 넘기, 병풍 넘기기 */
  leap(p: { x: number; z: number }): { k: 'vault' | 'fold' | 'step'; i: number } | null { for (const [i, f] of FOLDS.entries()) if (!this.gone[i] && D(f, p) < 1.9) return { k: this.down[i] ? 'step' : 'fold', i }; for (const [i, l] of LOWS.entries()) { const a = l.ax ? p.x - l.x : p.z - l.z, b = l.ax ? p.z - l.z : p.x - l.x; if (Math.abs(a) < l.len / 2 + 0.2 && Math.abs(b) < 1.35) return { k: 'vault', i }; } return null; }
  private jump(p: Runner | Seeker, i: number, low: boolean, slow: number) { const q = low ? LOWS[i] : FOLDS[i], ax = q.ax, s = ax ? Math.sign(q.z - p.z) || 1 : Math.sign(q.x - p.x) || 1; p.over = slow; p.ox = (ax ? 0 : s * 2.3) / slow; p.oz = (ax ? s * 2.3 : 0) / slow; p.yaw = Math.atan2(p.ox, p.oz); this.emit('vault', p.x, p.z); }

  tick(dt: number, ins: HIn[]) {
    if (this.ended) return; this.t += dt; const S = this.seek; for (const r of this.run) this.runner(r, ins[r.id] ?? HREST, dt); this.seeker(ins[4] ?? HREST, dt); this.steps = this.steps.filter((q) => (q.t -= dt) > 0); this.pings = this.pings.filter((q) => (q.t -= dt) > 0);
    if (!this.awake && this.lit >= NEED) { this.awake = true; this.emit('awake', 0, 0); for (const r of this.run) if (r.act?.k === 'lamp') r.act = null; }
    if (!this.well && this.left === 1 && this.run.some((r) => alive(r) && (up(r) || r.life === 'down')) && this.lit >= 2) { this.well = true; this.emit('well', WELL.x, WELL.z); }
    for (const r of this.run) { if (!up(r) && r.life !== 'down') continue; for (const [i, q] of GATES.entries()) if (this.gates[i].open && Math.abs(r.x - q.x) < 1.6 && Math.abs(r.z - q.z) < 2.6) this.free(r); if (this.well && D(r, WELL) < 2.5 && r.life !== 'free') this.free(r); }
    if (this.t >= RULE.dawn) { this.emit('dawn', 0, 0); for (const r of this.run) if (alive(r) && r.life !== 'hung' && r.life !== 'held') this.free(r); else if (alive(r)) r.life = 'out'; }
    if (!this.left) this.finish(); void S;
  }
  private free(r: Runner) { r.life = 'free'; r.act = null; this.emit('free', r.x, r.z, r.id, r.name); }
  private finish() { const n = this.freed; this.ended = true; this.won = n >= 2 ? 'run' : 'seek'; this.why = `${n}명 탈출`; this.emit('end', 0, 0, n, this.won); }
  private move(p: { x: number; z: number; vx: number; vz: number }, ix: number, iz: number, v: number, dt: number, rad: number, over: boolean) { const l = Math.hypot(ix, iz), k = Math.min(1, dt * 13); p.vx += ((l > 1 ? ix / l : ix) * v - p.vx) * k; p.vz += ((l > 1 ? iz / l : iz) * v - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; for (let i = 0; i < 2; i++) shove(p, rad, this.down.map((d, i) => d && !this.gone[i]), over); const open = GATES.some((q, i) => this.gates[i].open && Math.abs(p.z - q.z) < 2.4); if (!open || Math.abs(p.x) > HALF + 2) p.x = Math.max(-HALF + rad, Math.min(HALF - rad, p.x)); p.z = Math.max(-HALF + rad, Math.min(HALF - rad, p.z)); }

  // ── 도망자
  private runner(r: Runner, i: HIn, dt: number) {
    r.cd = [Math.max(0, r.cd[0] - dt), Math.max(0, r.cd[1] - dt)]; r.boost = Math.max(0, r.boost - dt); r.hit = Math.max(0, r.hit - dt); r.dash = Math.max(0, r.dash - dt); if (!alive(r)) return;
    if (r.life === 'held') { const S = this.seek; r.x = S.x - Math.sin(S.yaw) * 0.3; r.z = S.z - Math.cos(S.yaw) * 0.3; r.struggle += (Math.hypot(i.x, i.z) > 0.3 ? 1 : 0.35) * dt; if (r.struggle > 15) { r.life = 'torn'; S.carry = -1; S.stun = 2.2; r.boost = 2; this.emit('slip', r.x, r.z, r.id, r.name); } return; }
    if (r.life === 'hung') { const near = this.run.some((o) => o.act?.k === 'rescue' && o.act.i === r.id); if (!near) r.hang -= dt * (D(this.seek, r) < 6 ? 0.45 : 1); if (r.hang <= 0) { r.life = 'out'; this.emit('out', r.x, r.z, r.id, r.name); } return; }
    if (r.life === 'down') { r.bleed -= dt; this.move(r, i.x, i.z, RULE.crawl, dt, 0.4, false); if (Math.hypot(i.x, i.z) > 0.1) r.yaw = Math.atan2(i.x, i.z); if (r.bleed <= 0) { r.life = 'out'; this.emit('out', r.x, r.z, r.id, r.name); } return; }
    if (r.over > 0) { r.over -= dt; r.x += r.ox * dt; r.z += r.oz * dt; r.vx = r.ox; r.vz = r.oz; if (r.over <= 0) { r.over = 0; shove(r, 0.4, this.down, false); } return; }
    const l = Math.hypot(i.x, i.z); if (r.flat > 0) { r.flat -= dt; if (l > 0.3 || i.attack) r.flat = 0; if (r.flat <= 0) { r.flat = 0; this.emit('unflat', r.x, r.z); } r.vx = r.vz = 0; return; }
    if (r.dash > 0) { this.move(r, Math.sin(r.yaw), Math.cos(r.yaw), 13, dt, 0.4, true); return; }
    // 기술
    if (i.skill && !r.cd[0]) { if (r.who === 'maru') { r.dash = 0.42; r.cd[0] = 26; r.act = null; r.yaw = l > 0.1 ? Math.atan2(i.x, i.z) : r.yaw; this.emit('dash', r.x, r.z, r.id); } else { r.cd[0] = 32; this.emit('flash', r.x, r.z, r.id); if (D(r, this.seek) < 9.5 && sight(r.x, r.z, this.seek.x, this.seek.z)) { this.seek.blind = 3; this.seek.wind = 0; } } return; }
    if (i.skill2 && !r.cd[1] && !r.act) { r.flat = 7; r.cd[1] = 30; r.act = null; this.emit('flat', r.x, r.z, r.id); return; }
    if (i.tap && !r.act) { const q = this.leap(r); if (q) { if (q.k === 'fold') { this.down[q.i] = true; const f = FOLDS[q.i]; this.emit('fold', f.x, f.z, q.i); if (D(f, this.seek) < 1.9 && this.seek.shade <= 0) { this.seek.stun = 2.8; if (this.seek.carry >= 0) this.drop(1); this.emit('stun', this.seek.x, this.seek.z); } const s = f.ax ? Math.sign(r.z - f.z) || 1 : Math.sign(r.x - f.x) || 1; if (f.ax) r.z = f.z + s * 0.95; else r.x = f.x + s * 0.95; } else this.jump(r, q.i, q.k === 'vault', q.k === 'vault' ? 0.45 : 0.6); return; } }
    // 붙잡고 하는 일
    const want = i.use && l < 0.3 ? r.act ?? this.can(r) : null, c = want && this.can(r); if (want && c && c.k === want.k && c.i === want.i) { if (!r.act) { r.act = c; r.prog = 0; r.nextQ = 3 + this.r() * 3; } r.vx = r.vz = 0; this.work(r, i, dt); } else { if (r.act) { r.act = null; r.qte = null; } this.move(r, i.x, i.z, (i.walk ? RULE.walk : r.life === 'torn' ? RULE.torn : RULE.run) * (r.boost > 0 ? 1.45 : 1), dt, 0.4, false); if (l > 0.1) r.yaw += wrap(Math.atan2(i.x, i.z) - r.yaw) * Math.min(1, dt * 14); const sp = Math.hypot(r.vx, r.vz); if (sp > 3 && ((this.t * 3) | 0) !== (((this.t - dt) * 3) | 0)) this.steps.push({ x: r.x, z: r.z, t: 7, id: r.id }); }
  }
  private work(r: Runner, i: HIn, dt: number) {
    const a = r.act!; if (a.k === 'lamp') { const n = this.run.filter((o) => o.act?.k === 'lamp' && o.act.i === a.i).length; r.yaw = Math.atan2(LAMPS[a.i][0] - r.x, LAMPS[a.i][1] - r.z); this.lamps[a.i] = Math.min(1, this.lamps[a.i] + (dt / RULE.lamp) * (n > 1 ? 0.78 : 1)); r.lit += dt; if (r.qte) { const q = r.qte; q.t += dt; if (i.tap) { const ok = Math.abs(q.t - q.at) < q.w; r.qte = null; this.lamps[a.i] = Math.max(0, Math.min(1, this.lamps[a.i] + (ok ? 0.05 : -0.09))); this.emit(ok ? 'good' : 'bad', LAMPS[a.i][0], LAMPS[a.i][1], r.id); if (!ok) this.pings.push({ x: LAMPS[a.i][0], z: LAMPS[a.i][1], t: 4 }); } else if (q.t > q.at + q.w) { r.qte = null; this.lamps[a.i] = Math.max(0, this.lamps[a.i] - 0.09); this.emit('bad', LAMPS[a.i][0], LAMPS[a.i][1], r.id); this.pings.push({ x: LAMPS[a.i][0], z: LAMPS[a.i][1], t: 4 }); } } else if ((r.nextQ -= dt) <= 0 && this.lamps[a.i] < 0.9) { r.qte = { t: 0, at: 1.05 + this.r() * 0.5, w: 0.17 }; r.nextQ = 5 + this.r() * 5; this.emit('qte', r.x, r.z, r.id); } if (this.lamps[a.i] >= 1) { this.emit('lit', LAMPS[a.i][0], LAMPS[a.i][1], a.i); this.run.forEach((o) => { if (o.act?.k === 'lamp' && o.act.i === a.i) { o.act = null; o.qte = null; } }); } return; }
    r.prog += dt; if (a.k === 'gate') { const g = this.gates[a.i]; g.p += dt / RULE.gate; if (g.p >= 1) { g.open = true; this.emit('gate', GATES[a.i].x, GATES[a.i].z, a.i); r.act = null; } return; } const o = this.run[a.i]; r.yaw = Math.atan2(o.x - r.x, o.z - r.z); if (a.k === 'patch' && r.prog >= RULE.patch * (o.life === 'down' ? 0.8 : 1)) { o.life = o.life === 'down' ? 'torn' : 'ok'; o.bleed = Math.max(o.bleed, 40); r.patches++; r.act = null; this.emit('patch', o.x, o.z, o.id, o.name); } if (a.k === 'rescue' && r.prog >= RULE.rescue) { o.life = 'torn'; o.boost = 2.5; o.hit = 2; r.boost = 1.5; r.saves++; r.act = null; o.line = -1; o.x += Math.sin(r.yaw + 1.6) * 0.8; o.z += Math.cos(r.yaw + 1.6) * 0.8; this.emit('rescue', o.x, o.z, o.id, o.name); }
  }

  // ── 술래
  /** 술래가 E로 할 수 있는 일 */
  task(): { k: 'grab' | 'hang' | 'break' | 'vault'; i: number } | null { const S = this.seek; if (S.stun || S.over) return null; if (S.carry >= 0) { for (const [i, p] of LINES.entries()) if (Math.hypot(p[0] - S.x, p[1] - S.z) < 2.5 && !this.run.some((r) => r.life === 'hung' && r.line === i)) return { k: 'hang', i }; } else { const d = this.run.find((r) => r.life === 'down' && D(r, S) < 2); if (d) return { k: 'grab', i: d.id }; } for (const [i, f] of FOLDS.entries()) if (this.down[i] && !this.gone[i] && D(f, S) < 2) return { k: 'break', i }; const q = this.leap(S); return q?.k === 'vault' ? { k: 'vault', i: q.i } : null; }
  private drop(b: number) { const S = this.seek, r = this.run[S.carry]; S.carry = -1; r.life = 'torn'; r.boost = 1.5 + b; r.hit = 1.5; }
  /** 때리면 한 번에 찢기고, 두 번에 쓰러진다 */
  strike(r: Runner) { if (r.hit > 0 || !up(r)) return; r.flat = 0; r.act = null; r.qte = null; r.dash = 0; if (r.life === 'ok') { r.life = 'torn'; r.boost = 2; r.hit = 1.6; } else { r.life = 'down'; r.hit = 0.5; r.over = 0; } this.seek.hits++; this.emit('hit', r.x, r.z, r.id, r.life); }
  private seeker(i: HIn, dt: number) {
    const S = this.seek; for (const k of ['cd', 'cdA', 'slow', 'blind', 'swing'] as const) S[k] = Math.max(0, S[k] - dt); if (S.shade > 0 && (S.shade -= dt) <= 0) { S.shade = 0; S.cdA = 0.35; this.emit('unshade', S.x, S.z); }
    if (S.hook) { const h = S.hook; h.t -= dt; h.x += h.vx * dt; h.z += h.vz * dt; const r = this.run.find((q) => up(q) && !q.over && D(q, h) < 1); if (r && !(r.flat > 0 && D(r, S) > 3)) { r.act = null; r.qte = null; r.flat = 0; r.dash = 0; const a = Math.atan2(r.x - S.x, r.z - S.z); r.x = S.x + Math.sin(a) * 1.7; r.z = S.z + Math.cos(a) * 1.7; shove(r, 0.4, this.down, false); this.emit('snare', r.x, r.z, r.id); this.strike(r); r.boost = 1.2; S.slow = 1.4; S.hook = null; } else if (h.t <= 0 || BOXES.some((b) => b.h > 1.5 && Math.abs(b.x - h.x) < b.hx && Math.abs(b.z - h.z) < b.hz)) S.hook = null; }
    if (S.stun > 0) { S.stun = Math.max(0, S.stun - dt); S.vx = S.vz = 0; S.act = null; return; } if (S.over > 0) { S.over -= dt; S.x += S.ox * dt; S.z += S.oz * dt; if (S.over <= 0) { S.over = 0; shove(S, 0.5, this.down, false); } return; }
    if (S.wind > 0) { S.wind -= dt; S.yaw += wrap(i.aim - S.yaw) * Math.min(1, dt * 5); /* 코앞에서는 멈춰 선다. 지나쳐서 헛치지 않게 */ this.move(S, Math.sin(S.yaw), Math.cos(S.yaw), this.run.some((r) => up(r) && D(r, S) < 1.25) ? 0 : 6.6, dt, 0.5, false); if (S.wind <= 0) { S.wind = 0; S.swing = 0.4; const v = this.run.filter((r) => up(r) && D(r, S) < RULE.reach + 0.35 && Math.abs(wrap(Math.atan2(r.x - S.x, r.z - S.z) - S.yaw)) < 0.95 && sight(S.x, S.z, r.x, r.z)).sort((a, b) => D(a, S) - D(b, S))[0]; if (v && v.hit <= 0) { this.strike(v); S.slow = 2.6; S.cdA = 2.7; } else { S.slow = 1.2; S.cdA = 1.5; } this.emit('swing', S.x, S.z, v ? 1 : 0); } return; }
    const t = this.task(); if (i.use && t && (t.k === 'break' || t.k === 'hang')) { if (!S.act || S.act.k !== t.k || S.act.i !== t.i) { S.act = { k: t.k as 'break', i: t.i }; S.prog = 0; } S.prog += dt; S.vx = S.vz = 0; if (S.prog >= (t.k === 'break' ? 1.7 : 1.1)) { S.act = null; if (t.k === 'break') { this.gone[t.i] = true; this.emit('crack', FOLDS[t.i].x, FOLDS[t.i].z, t.i); } else { const r = this.run[S.carry]; S.carry = -1; r.life = 'hung'; r.line = t.i; r.hangs++; r.hang = r.hangs === 1 ? RULE.hang : r.hangs === 2 ? RULE.hang * 0.5 : 0.1; r.x = LINES[t.i][0]; r.z = LINES[t.i][1]; this.emit('hang', r.x, r.z, r.id, r.name); } } return; } S.act = null;
    if (i.tap && t?.k === 'grab') { const r = this.run[t.i]; r.life = 'held'; r.struggle = 0; r.act = null; S.carry = r.id; S.slow = 0.8; this.emit('grab', r.x, r.z, r.id, r.name); return; } if (i.tap && t?.k === 'vault') { this.jump(S, t.i, true, S.shade > 0 ? 0.4 : 1.15); return; }
    if (i.skill && !S.cd && S.carry < 0) { if (S.kind === 'sack') { S.cd = 17; S.yaw = i.aim; S.hook = { x: S.x, z: S.z, vx: Math.sin(i.aim) * 21, vz: Math.cos(i.aim) * 21, t: RULE.hook / 21 }; S.slow = 0.7; this.emit('hook', S.x, S.z); } else { S.cd = 19; S.shade = 6; this.emit('shade', S.x, S.z); } return; }
    if (i.attack && !S.cdA && S.carry < 0) { const veil = S.shade > 0; if (veil) { S.shade = 0; this.emit('unshade', S.x, S.z); } S.wind = veil ? 0.24 : 0.32; S.yaw = i.aim; this.emit('wind', S.x, S.z); return; }
    const l = Math.hypot(i.x, i.z); this.move(S, i.x, i.z, (S.carry >= 0 ? RULE.carry : RULE.seek) * (S.shade > 0 ? 1.55 : 1) * (S.slow > 0 ? 0.35 : 1) * (this.awake ? 1.04 : 1), dt, 0.5, S.shade > 0); if (l > 0.1) S.yaw += wrap(Math.atan2(i.x, i.z) - S.yaw) * Math.min(1, dt * 12);
  }
}
