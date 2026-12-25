import { Simulation } from '../sim/sim';
import type { GameMode } from '../sim/config';
import { IDLE, type Cmd, type SimEvent } from '../sim/types';
import type { Controller } from '../bots/bot';
import type { RoomCard } from './room';
import { quantize, Reader, syncCmd, syncSim, Writer } from './codec';

export interface RoomInfo { code: string; open: boolean; mode: GameMode; phase: 'wait' | 'play' | 'done'; round: number; seats: { slot: number; name: string; host: boolean; on: boolean }[]; you: number; token: string }
const KEY = 'golden-banana.seat';
const seatMemo = { get(code: string) { try { const j = JSON.parse(sessionStorage.getItem(KEY) ?? '{}'); return j.code === code ? (j.token as string) : ''; } catch { return ''; } }, set(code: string, token: string) { try { sessionStorage.setItem(KEY, JSON.stringify({ code, token })); } catch { /* 저장이 막히면 재접속만 새 자리로 */ } } };

/** 온라인 경기. 내 입력은 바로 예측하고, 서버 스냅샷이 오면 되감아 다시 맞춘다. 이벤트는 서버 것만 쓴다 */
export class OnlineMatch {
  sim: Simulation; controllers: Controller[] = []; frame = 0; err: { x: number; y: number; z: number }[] = Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0 })); snaps = 0; replayed = 0;
  private seq = 0; private pending: { seq: number; cmd: Cmd }[] = []; private box: ArrayBuffer | null = null; private events: SimEvent[] = []; private out: Cmd[] = [];
  constructor(readonly seed: number, readonly round: number, readonly slot: number, private human: Controller, private send: (b: Uint8Array) => void, readonly mode: GameMode = 'solo') { this.sim = new Simulation({ seed, roundId: round, mode }); }
  snapshot(b: ArrayBuffer) { this.box = b; this.snaps++; }
  remote(e: SimEvent[]) { this.events.push(...e); }
  private advance(cmd: Cmd) { const c = this.sim.prev.map((p) => ({ ...p })); c[this.slot] = cmd; this.sim.step(c); this.sim.events.length = 0; }
  private reconcile() {
    if (!this.box) return; const b = this.box; this.box = null; const s = this.sim, was = s.players.map((p) => ({ x: p.x, y: p.y, z: p.z, dead: p.dead > 0 })), r = new Reader(b), ack = r.u(); r.u(); syncSim(r, s);
    this.pending = this.pending.filter((p) => p.seq > ack).slice(-45); this.replayed = this.pending.length; for (const p of this.pending) this.advance(p.cmd);
    s.players.forEach((p, i) => { const e = this.err[i], w = was[i], d = Math.hypot(w.x - p.x, w.y - p.y, w.z - p.z); if (d > 3 || w.dead !== p.dead > 0) { e.x = e.y = e.z = 0; } else { e.x += w.x - p.x; e.y += w.y - p.y; e.z += w.z - p.z; } });
  }
  step(): SimEvent[] {
    this.reconcile(); const cmd = quantize(this.human.cmd(this.sim, this.slot)); this.seq++; this.pending.push({ seq: this.seq, cmd }); this.advance(cmd); this.frame++; this.out.push(cmd);
    if (this.out.length >= 2) { const w = new Writer(); w.i(this.out.length); w.u(this.seq - this.out.length + 1); this.out.forEach((c) => syncCmd(w, { ...c })); this.send(w.bytes()); this.out = []; }
    const e = this.events; this.events = []; return e;
  }
}

export type NetState = 'off' | 'finding' | 'joining' | 'in' | 'retry';
export class NetClient {
  ws: WebSocket | null = null; room: RoomInfo | null = null; state: NetState = 'off'; match: OnlineMatch | null = null; name = '';
  onRoom = () => {}; onBegin = (_seed: number, _round: number, _mode: GameMode) => {}; onState = (_s: NetState, _why?: string) => {};
  private want: { t: string; code?: string; slot: number; open?: boolean; mode?: GameMode } | null = null; private tries = 0; private keep = 0; private gen = 0;
  /** 아티팩트처럼 외부 연결이 막힌 곳에서는 온라인을 숨긴다 */
  static available() { return import.meta.env.DEV || /(^|\.)vercel\.app$|^localhost$/.test(location.hostname) || document.documentElement.dataset.online === '1'; }
  private set(s: NetState, why?: string) { this.state = s; this.onState(s, why); }

  /** 지금 열려 있는 공개 방 */
  static async rooms(): Promise<RoomCard[]> { const r = await fetch(import.meta.env.DEV ? `http://${location.hostname}:8787/` : '/api/server'); if (!r.ok) throw new Error(); return (await r.json()).list ?? []; }
  private async find(code: string): Promise<string> {
    if (import.meta.env.DEV) return `ws://${location.hostname}:8787`;
    const r = await fetch('/api/server' + (code ? '?code=' + encodeURIComponent(code) : ''), { method: 'POST' }), j = await r.json().catch(() => ({})); if (!r.ok || !j.url) throw new Error(j.why ?? '온라인 서버를 켜지 못했어요'); return j.url;
  }
  async go(t: 'create' | 'quick' | 'join', name: string, slot: number, code = '', open = true, mode: GameMode = 'solo') { this.leave(); this.name = name; this.want = { t, code: code.toUpperCase(), slot, open, mode }; this.tries = 0; await this.connect(); }
  private async connect() {
    const w = this.want; if (!w) return; const gen = ++this.gen; this.set(this.tries ? 'retry' : 'finding'); let url: string;
    try { url = await this.find(w.code ?? ''); } catch (e) { if (gen !== this.gen) return; if (this.tries && ++this.tries < 6) { setTimeout(() => { if (gen === this.gen) void this.connect(); }, 2000); return; } this.want = null; return this.set('off', (e as Error).message); }
    if (gen !== this.gen) return; if (!this.tries) this.set('joining'); const ws = new WebSocket(url); ws.binaryType = 'arraybuffer'; this.ws = ws; const to = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => { clearTimeout(to); ws.send(JSON.stringify({ t: w.t, code: w.code, name: this.name, slot: w.slot, open: w.open, mode: w.mode, token: w.code ? seatMemo.get(w.code) : '' })); };
    ws.onmessage = (e) => {
      if (gen !== this.gen) return; if (typeof e.data !== 'string') { this.match?.snapshot(e.data); return; } const m = JSON.parse(e.data);
      if (m.t === 'room') { this.room = m; this.tries = 0; this.want = { t: 'join', code: m.code, slot: m.you }; seatMemo.set(m.code, m.token); if (this.state !== 'in') this.set('in'); this.onRoom(); }
      else if (m.t === 'begin') this.onBegin(m.seed, m.round, m.mode ?? 'solo'); else if (m.t === 'ev') this.match?.remote(m.e); else if (m.t === 'no') { this.want = null; this.gen++; ws.close(); this.set('off', m.why); }
    };
    ws.onclose = () => { clearTimeout(to); if (gen !== this.gen || !this.want) return; if (++this.tries > 6) { this.want = null; this.match = null; this.room = null; return this.set('off', '연결이 끊겼어요. 방이 닫혔을 수 있어요'); } setTimeout(() => { if (gen === this.gen) void this.connect(); }, 400 * this.tries); };
    clearInterval(this.keep); if (!import.meta.env.DEV) this.keep = window.setInterval(() => { if (this.room) void fetch('/api/server?keep=1&code=' + this.room.code, { method: 'POST' }).catch(() => {}); }, 150000);
  }
  say(o: object) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  bin(b: Uint8Array) { if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 20000) this.ws.send(b as Uint8Array<ArrayBuffer>); }
  leave() { this.gen++; clearInterval(this.keep); if (this.ws) { this.say({ t: 'leave' }); this.ws.close(); } this.ws = null; this.want = null; this.room = null; this.match = null; this.state = 'off'; }
  get host() { return !!this.room?.seats.find((s) => s.slot === this.room!.you)?.host; }
}
export const IDLE_CMD = IDLE;
