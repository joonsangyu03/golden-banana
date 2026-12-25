import { Match } from '../bots/match';
import type { Controller } from '../bots/bot';
import { IDLE, type Cmd } from '../sim/types';
import { MODES, isMode, type GameMode } from '../sim/config';
import { encodeSim, Reader, syncCmd } from './codec';

export interface Sock { send(d: string | Uint8Array): void; close(): void; buffered(): number }
export interface Seat { token: string; name: string; sock: Sock | null; slot: number; lastSeen: number; net: NetController; host: boolean }
export interface RoomCard { code: string; host: string; n: number; cap: number; mode: GameMode; full: boolean; play: boolean }
export const cleanName = (s: unknown) => (typeof s === 'string' ? s : '').replace(/[<>&"'`\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8) || '원숭이';
const SNAP = 4; // 60Hz 중 4틱마다 → 초당 15번

/** 원격 입력 대기열. 틱마다 하나씩 꺼내고, 비면 직전 입력을 유지한다 */
export class NetController implements Controller {
  readonly kind = 'human' as const; queue: { seq: number; cmd: Cmd }[] = []; ack = 0; private last: Cmd = { ...IDLE }; private starve = 0;
  push(seq: number, cmd: Cmd) { if (seq <= this.ack || this.queue.some((q) => q.seq === seq) || seq > this.ack + 600) return; this.queue.push({ seq, cmd }); this.queue.sort((a, b) => a.seq - b.seq); if (this.queue.length > 40) this.queue.splice(0, this.queue.length - 40); }
  reset() { this.queue = []; this.ack = 0; this.last = { ...IDLE }; }
  cmd(): Cmd {
    const q = this.queue.shift();
    if (!q) { if (++this.starve > 30) return { ...IDLE, aim: this.last.aim }; return this.last; } // 0.5초 끊기면 멈춰 선다
    this.starve = 0; this.ack = q.seq; let c = q.cmd;
    if (this.queue.length > 6) { const n = this.queue.shift()!; this.ack = n.seq; c = { ...n.cmd, jump: c.jump || n.cmd.jump, attack: c.attack || n.cmd.attack, item: c.item || n.cmd.item, emote: n.cmd.emote || c.emote }; } // 밀리면 두 개씩 소화
    return (this.last = c);
  }
}

/** 방 하나. 시계, 규칙, 봇을 모두 여기서만 돌린다 */
export class Room {
  seats: Seat[] = []; match: Match | null = null; phase: 'wait' | 'play' | 'done' = 'wait'; round = 0; doneAt = 0; touched = Date.now(); private events: unknown[] = []; private count = 0;
  constructor(readonly code: string, readonly open: boolean, public mode: GameMode = 'solo') {}
  get cap() { return MODES[this.mode].size; }
  /** 경기 중 나가서 30초 넘게 돌아오지 않은 자리는 비운다. 그 자리는 이미 봇이 맡고 있다 */
  private prune() { this.seats = this.seats.filter((s) => s.sock || Date.now() - s.lastSeen < 30000); }
  get live() { return this.seats.filter((s) => s.sock).length; }
  private freeSlot(want: number) { const used = new Set(this.seats.map((s) => s.slot)); if (want >= 0 && want < this.cap && !used.has(want)) return want; for (let i = 0; i < this.cap; i++) if (!used.has(i)) return i; return -1; }

  join(sock: Sock, name: string, token: string, want: number): Seat | string {
    this.touched = Date.now(); const back = this.seats.find((s) => s.token === token && token.length > 8);
    if (back) { // 같은 슬롯으로 복귀. 봇 입력을 먼저 끊는다
      if (back.sock && back.sock !== sock) back.sock.close(); back.sock = sock; back.lastSeen = Date.now(); back.net.reset(); if (this.match && this.phase === 'play') this.match.replace(back.slot, back.net); this.sync(); if (this.phase === 'play') this.begin(back); return back; // 자리 정보를 먼저 보내야 화면이 내 슬롯을 안다
    }
    this.prune(); if (this.seats.length >= this.cap) return '방이 가득 찼어요';
    const seat: Seat = { token: crypto.randomUUID(), name: cleanName(name), sock, slot: this.freeSlot(want), lastSeen: Date.now(), net: new NetController(), host: !this.seats.some((s) => s.host && s.sock) }; this.seats.push(seat);
    if (this.phase === 'play' && this.match) this.match.replace(seat.slot, seat.net); // 진행 중이면 봇 자리를 이어받는다
    this.sync(); if (this.phase === 'play' && this.match) this.begin(seat); return seat;
  }
  leave(seat: Seat, forget: boolean) {
    seat.sock = null; seat.lastSeen = Date.now(); if (this.match && this.phase === 'play') this.match.replace(seat.slot); // 봇이 이어받고 소유권은 그대로
    if (forget || this.phase !== 'play') this.seats = this.seats.filter((s) => s !== seat);
    if (seat.host) { seat.host = false; const n = this.seats.find((s) => s.sock); if (n) n.host = true; }
    this.sync();
  }
  private tell(s: Seat, o: unknown) { s.sock?.send(JSON.stringify(o)); }
  cast(o: unknown) { const d = JSON.stringify(o); for (const s of this.seats) s.sock?.send(d); }
  info() { return { code: this.code, open: this.open, mode: this.mode, phase: this.phase, round: this.round, seats: this.seats.map((s) => ({ slot: s.slot, name: s.name, host: s.host, on: !!s.sock })) }; }
  /** 방 목록 한 줄. 토큰이나 접속 정보는 넣지 않는다 */
  card(): RoomCard { this.prune(); return { code: this.code, host: this.seats.find((s) => s.host)?.name ?? this.seats[0]?.name ?? '', n: this.live, cap: this.cap, mode: this.mode, full: this.seats.length >= this.cap, play: this.phase === 'play' }; }
  sync() { for (const s of this.seats) this.tell(s, { t: 'room', ...this.info(), you: s.slot, token: s.token }); }
  private begin(s: Seat) { this.tell(s, { t: 'begin', seed: this.match!.sim.seed, round: this.round, mode: this.mode }); s.sock?.send(encodeSim(this.match!.sim, s.net.ack, this.count)); }

  onText(seat: Seat, m: { t?: string; slot?: number; name?: string; mode?: string }) {
    this.touched = Date.now();
    if (m.t === 'start' && seat.host && this.phase !== 'play') this.start();
    else if (m.t === 'mode' && seat.host && this.phase !== 'play' && isMode(m.mode)) { if (this.seats.length > MODES[m.mode].size) return; this.mode = m.mode; for (const s of this.seats) if (s.slot >= this.cap) s.slot = this.freeSlot(-1); this.sync(); }
    else if (m.t === 'name' && typeof m.name === 'string' && m.name.trim()) { seat.name = cleanName(m.name); this.sync(); }
    else if (m.t === 'slot' && this.phase !== 'play' && Number.isInteger(m.slot) && m.slot! >= 0 && m.slot! < this.cap && !this.seats.some((s) => s.slot === m.slot)) { seat.slot = m.slot!; this.sync(); }
  }
  onBinary(seat: Seat, d: Uint8Array) { // [개수, 첫 seq, 입력...]
    if (this.phase !== 'play' || d.length < 6 || d.length > 400) return; const r = new Reader(d), n = r.i(), first = r.u(); if (n < 1 || n > 12) return;
    for (let i = 0; i < n; i++) { const c = { ...IDLE }; syncCmd(r, c); if (!Number.isFinite(c.aim)) return; const l = Math.hypot(c.mx, c.mz); if (l > 1) { c.mx /= l; c.mz /= l; } seat.net.push(first + i, c); }
    seat.lastSeen = Date.now();
  }
  start(seed = (Math.random() * 1e9) | 0) {
    this.seats = this.seats.filter((s) => s.sock); this.round++; this.phase = 'play'; this.count = 0; this.events = []; for (const s of this.seats) s.net.reset();
    this.match = new Match({ seed, roundId: this.round, mode: this.mode }, new Map(this.seats.map((s) => [s.slot, s.net]))); this.sync(); for (const s of this.seats) this.begin(s);
  }
  /** 60Hz마다 한 번 */
  tick() {
    if (this.phase !== 'play' || !this.match) return; const ev = this.match.step(); this.count++; if (ev.length) this.events.push(...ev);
    const end = this.match.sim.ended;
    if (this.count % SNAP === 0 || end) { if (this.events.length) { this.cast({ t: 'ev', e: this.events }); this.events = []; } for (const s of this.seats) if (s.sock && s.sock.buffered() < 60000) s.sock.send(encodeSim(this.match.sim, s.net.ack, this.count)); }
    if (end) { this.phase = 'done'; this.doneAt = Date.now(); for (const s of this.seats.filter((q) => !q.sock)) this.seats.splice(this.seats.indexOf(s), 1); this.sync(); }
  }
}
