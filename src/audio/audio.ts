import type { SimEvent } from '../sim/types';
export type Bus = 'Music' | 'Ambience' | 'SFX' | 'Voice' | 'UI';
export interface Volumes { Master: number; Music: number; Ambience: number; SFX: number; Voice: number; UI: number; mute: boolean }
interface Voice { stop: () => void; prio: number; dist: number; end: number }
type Pos = { x: number; y?: number; z: number } | null;
const PENTA = [0, 2, 4, 7, 9];

/**
 * 외부 음원을 쓰지 않는 합성 임시음. 이벤트를 구독만 하며 규칙에 영향을 주지 않는다.
 * AudioContext가 없거나 막히면 그대로 무음 어댑터가 되고 log에는 이벤트가 남는다.
 */
export class GameAudio {
  ctx: AudioContext | null = null; log: { t: number; id: string; prio: number }[] = [];
  private bus = {} as Record<Bus, GainNode>; private master!: GainNode; private duck!: GainNode; private noise!: AudioBuffer; private voices: Voice[] = []; private seen = new Set<string>(); private lastHit = -1; private lastVar = new Map<string, number>();
  private burner: { g: GainNode; f: BiquadFilterNode; src: AudioBufferSourceNode } | null = null; private sea: { src: AudioBufferSourceNode; g: GainNode } | null = null; private musicOn = false; private mode: 'coop' | 'contest' | 'board' | 'eden' | 'dark' | 'off' = 'off'; private beat = 0; private next = 0; private boarding = false; private silentUntil = 0;
  ear = { x: 0, z: 0, yaw: 0 };
  constructor(public vol: Volumes) {}

  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const c = (this.ctx = new AudioContext()); this.master = c.createGain(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; lim.knee.value = 0; const trim = c.createGain(); trim.gain.value = 0.8; this.master.connect(lim).connect(trim).connect(c.destination);
      this.duck = c.createGain(); this.duck.connect(this.master); for (const b of ['Music', 'Ambience', 'SFX', 'Voice', 'UI'] as Bus[]) { this.bus[b] = c.createGain(); this.bus[b].connect(b === 'Music' || b === 'Ambience' ? this.duck : this.master); }
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.apply();
    } catch { this.ctx = null; }
  }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.mute ? 0 : this.vol.Master, t, 0.02); for (const b of ['Music', 'Ambience', 'SFX', 'Voice', 'UI'] as Bus[]) this.bus[b].gain.setTargetAtTime(this.vol[b], t, 0.02); }
  private duckNow(hold: number) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.5, t, 0.02); g.setTargetAtTime(1, t + hold, 0.4 / 3); }

  /** 거리 2~24m 감쇠, 카메라 기준 좌우. 동시 24개 중 4개는 경고용 */
  private out(pos: Pos, bus: Bus, prio: number, dur: number): { node: AudioNode; t: number } | null {
    const c = this.ctx; if (!c || c.state !== 'running') return null; const t = c.currentTime; this.voices = this.voices.filter((v) => v.end > t); let dist = 0, pan = 0, vol = 1;
    if (pos) { const dx = pos.x - this.ear.x, dz = pos.z - this.ear.z; dist = Math.hypot(dx, dz); if (dist > 24 && prio < 3) return null; vol = Math.pow(1 - Math.max(0, Math.min(1, (dist - 2) / 22)), 1.6) * 0.92 + (prio >= 3 ? 0.25 : 0); const rx = -Math.cos(this.ear.yaw), rz = Math.sin(this.ear.yaw); pan = dist > 0.5 ? ((dx * rx + dz * rz) / dist) * Math.min(1, dist / 5) * 0.85 : 0; }
    const cap = prio >= 3 ? 24 : 20; if (this.voices.length >= cap) { const v = this.voices.slice().sort((a, b) => a.prio - b.prio || b.dist - a.dist)[0]; if (v.prio > prio || (v.prio === prio && v.dist <= dist)) return null; v.stop(); this.voices.splice(this.voices.indexOf(v), 1); }
    const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = Math.min(1, vol); p.pan.value = pan; g.connect(p).connect(this.bus[bus]); this.voices.push({ prio, dist, end: t + dur, stop: () => { g.gain.setTargetAtTime(0, c.currentTime, 0.01); } }); setTimeout(() => { g.disconnect(); p.disconnect(); }, dur * 1000 + 400); return { node: g, t };
  }
  private tone(o: { node: AudioNode; t: number }, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', at = 0, atk = 0.004) { const c = this.ctx!, s = c.createOscillator(), g = c.createGain(), t = o.t + at; s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(g).connect(o.node); s.start(t); s.stop(t + dur + 0.02); }
  private hiss(o: { node: AudioNode; t: number }, f0: number, f1: number, q: number, dur: number, vol: number, at = 0, type: BiquadFilterType = 'bandpass', atk = 0.004) { const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = o.t + at; s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(f).connect(g).connect(o.node); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  private metal(o: { node: AudioNode; t: number }, f: number, dur: number, vol: number, at = 0) { [1, 2.32, 3.87, 5.21].forEach((k, i) => this.tone(o, f * k, f * k * 0.995, dur / (1 + i * 0.7), vol / (1 + i * 1.3), 'sine', at)); }
  private vary(id: string, n = 4) { let v = Math.floor(Math.random() * n); if (v === this.lastVar.get(id)) v = (v + 1) % n; this.lastVar.set(id, v); return v; }
  private rec(id: string, prio: number) { this.log.push({ t: performance.now(), id, prio }); if (this.log.length > 400) this.log.shift(); }

  onEvent(e: SimEvent, chars: string[]) {
    const key = e.roundId + ':' + e.id; if (this.seen.has(key)) return; this.seen.add(key); if (this.seen.size > 4000) this.seen.clear();
    const at: Pos = e.x !== undefined ? { x: e.x, y: e.y, z: e.z! } : null; let o: ReturnType<GameAudio['out']>;
    switch (e.type) {
      case 'rope.wait': this.rec('rope.wait', 1); if ((o = this.out(at, 'SFX', 1, 0.9))) { this.hiss(o, 420, 760, 7, 0.8, 0.5, 0, 'bandpass', 0.25); this.tone(o, 92, 118, 0.7, 0.12, 'sawtooth', 0, 0.2); } break;
      case 'pulley.turn': if ((o = this.out(null, 'SFX', 1, 0.4))) { this.hiss(o, 900, 500, 6, 0.09, 0.35); this.tone(o, 210, 160, 0.12, 0.16, 'triangle'); } break;
      case 'rope.lock': case 'cliff.open': case 'door.open': case 'bridge.open': this.rec('rope.lock', 1); if ((o = this.out(e.type === 'bridge.open' || e.type === 'cliff.open' ? null : at, 'SFX', 1, 1))) { this.hiss(o, 1900, 900, 3, 0.05, 0.8); this.tone(o, 320, 170, 0.13, 0.5, 'triangle', 0.02); this.hiss(o, 1300, 700, 4, 0.07, 0.6, 0.09); if (e.type !== 'rope.lock') [0, 4, 7, 12].forEach((n, i) => this.tone(o!, 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.5, 0.12, 'triangle', 0.15 + i * 0.09)); } break;
      case 'rescue.ok': this.rec('rescue.ok', 1); if ((o = this.out(at, 'SFX', 1, 0.7))) { this.hiss(o, 900, 2200, 2, 0.16, 0.25, 0, 'bandpass', 0.1); this.tone(o, 130, 62, 0.22, 0.7, 'sine', 0.17); this.hiss(o, 500, 240, 1, 0.18, 0.4, 0.17, 'lowpass'); } break;
      case 'foot.jump': if ((o = this.out(at, 'SFX', 0, 0.2))) this.hiss(o, 700, 1400, 1.5, 0.1, 0.12); break;
      case 'foot.land': this.rec('foot.land', 0); if ((o = this.out(at, 'SFX', 0, 0.3))) { if (e.info === 'sand') this.hiss(o, 1500, 500, 0.8, 0.13, 0.35); else if (e.info === 'dock' || e.info === 'plank' || e.info === 'bridge') { this.tone(o, 235, 150, 0.12, 0.45, 'triangle'); this.hiss(o, 800, 400, 3, 0.06, 0.2); } else { this.tone(o, 120, 72, 0.11, 0.4); this.hiss(o, 700, 300, 1, 0.09, 0.2); } } break;
      case 'push.start': case 'coconut.throw': if ((o = this.out(at, 'SFX', 0, 0.3))) this.hiss(o, 500, 1700, 1.4, 0.17, 0.28, 0, 'bandpass', 0.06); break;
      case 'grab.start': if ((o = this.out(at, 'SFX', 1, 0.3))) { this.tone(o, 170, 95, 0.12, 0.5); this.hiss(o, 1100, 600, 2, 0.09, 0.3); } break;
      case 'body.hit': { this.rec('body.hit', 0); const now = performance.now(); if (now - this.lastHit < 80) break; this.lastHit = now; if ((o = this.out(at, 'SFX', 1, 0.5))) { const v = this.vary('hit'); this.tone(o, 150 + v * 14, 54, 0.24, 0.85); this.hiss(o, 420, 160, 0.8, 0.16, 0.6, 0, 'lowpass'); } this.voice(chars[e.slot!], 'hit', at); break; }
      case 'hang.start': this.voice(chars[e.slot!], 'gasp', at); break;
      case 'fall': if ((o = this.out(at, 'SFX', 1, 1))) { this.hiss(o, 1600, 380, 0.7, 0.55, 0.7, 0, 'bandpass', 0.02); this.tone(o, 95, 45, 0.3, 0.5); } break;
      case 'banana.spawn': this.rec('banana.spawn', 2); this.duckNow(1.2); if ((o = this.out(null, 'SFX', 2, 3))) { this.hiss(o, 700, 2600, 0.8, 0.35, 0.35, 0, 'bandpass', 0.2); this.metal(o, 196, 2.6, 0.6, 0.38); } break;
      case 'banana.pick': this.rec('banana.pick', 2); if ((o = this.out(at, 'SFX', 2, 0.5))) { this.metal(o, 392, 0.22, 0.6); this.hiss(o, 1500, 700, 2, 0.05, 0.4); } if (Math.random() < 0.7) this.voice(chars[e.slot!], 'glad', at, 0.12); break;
      case 'banana.throw': if ((o = this.out(at, 'SFX', 2, 0.6))) { this.hiss(o, 400, 1500, 1.2, 0.26, 0.4, 0, 'bandpass', 0.08); this.metal(o, 330, 0.3, 0.16); } break;
      case 'banana.land': this.rec('banana.drop', 2); if ((o = this.out(at, 'SFX', 2, 1.2))) { this.metal(o, 262, 0.35, 0.6); this.hiss(o, 2600, 1300, 3, 0.22, 0.22); this.metal(o, 294, 0.3, 0.38, 0.2); this.metal(o, 311, 0.24, 0.2, 0.34); } break;
      case 'banana.return': this.rec('banana.return', 2); if ((o = this.out(at, 'SFX', 2, 1.4))) this.hiss(o, 300, 2400, 1.6, 0.95, 0.5, 0, 'bandpass', 0.8); break;
      case 'banana.returned': if ((o = this.out(at, 'SFX', 2, 0.5))) this.metal(o, 262, 0.3, 0.5); break;
      case 'floor.warn': if (e.info === 'bridge') break; this.rec('floor.warn', 3); this.duckNow(2.2); if ((o = this.out(null, 'SFX', 3, 5.4))) { this.hiss(o, 2600, 700, 5, 0.12, 0.9); this.hiss(o, 1700, 500, 6, 0.1, 0.8, 0.17); for (let i = 0; i < 6; i++) this.hiss(o, 500 + Math.random() * 700, 220, 5, 0.09, 0.55, 0.5 + i * 0.55 + Math.random() * 0.2); this.tone(o, 46, 38, 2.2, 0.8, 'sine', 3.1, 1.2); } break;
      case 'floor.collapse': if (e.info === 'bridge') break; this.duckNow(1.4); if ((o = this.out(null, 'SFX', 3, 2.4))) { this.hiss(o, 340, 70, 0.6, 2.0, 1, 0, 'lowpass'); this.tone(o, 62, 28, 1.6, 0.7); } break;
      case 'balloon.ready': this.rec('balloon.ready', 2); this.duckNow(1.8); if ((o = this.out(null, 'SFX', 2, 2.6))) { this.hiss(o, 500, 900, 0.6, 2.1, 0.75, 0, 'lowpass', 0.25);[523, 659, 784].forEach((f, i) => this.tone(o!, f, f, 0.8, 0.16, 'triangle', 0.3 + i * 0.13)); } break;
      case 'board.start': this.rec('board.start', 3); this.startBurner(); break;
      case 'board.cancel': this.rec('board.cancel', 3); this.stopBurner(true); break;
      case 'round.win': this.rec('round.win', 3); this.stopBurner(false); this.ending(true); break;
      case 'round.fail': this.rec('round.fail', 3); this.stopBurner(false); this.ending(false); break;
      case 'ping': if ((o = this.out(at, 'UI', 1, 0.5))) { this.tone(o, 740, 760, 0.12, 0.28, 'triangle'); this.tone(o, 990, 1000, 0.2, 0.26, 'triangle', 0.1); } break;
      case 'target.hit': if ((o = this.out(at, 'SFX', 1, 1))) { this.tone(o, 520, 510, 0.5, 0.4, 'triangle'); this.tone(o, 780, 775, 0.6, 0.25, 'triangle', 0.06); } break;
      case 'snack.pick': if ((o = this.out(at, 'SFX', 1, 0.4))) { this.tone(o, 520, 880, 0.12, 0.26, 'triangle'); this.tone(o, 780, 1180, 0.14, 0.2, 'triangle', 0.07); } break;
      case 'snack.use': if ((o = this.out(at, 'SFX', 1, 0.5))) { if (e.n === 1) { this.hiss(o, 900, 2600, 1.2, 0.35, 0.4, 0, 'bandpass', 0.05); this.tone(o, 180, 420, 0.3, 0.2, 'sawtooth'); } else if (e.n === 4) this.tone(o, 300, 900, 0.22, 0.3, 'sine'); else this.hiss(o, 500, 1700, 1.4, 0.17, 0.32, 0, 'bandpass', 0.05); } break;
      case 'weapon.pick': if ((o = this.out(at, 'SFX', 1, 0.5))) { this.hiss(o, 1900, 900, 3, 0.05, 0.5); this.tone(o, 330, 660, 0.12, 0.3, 'triangle', 0.05); this.tone(o, 495, 990, 0.14, 0.22, 'triangle', 0.12); } break;
      case 'weapon.fire': if ((o = this.out(at, 'SFX', e.n === 1 ? 0 : 1, 0.6))) { const v = this.vary('fire' + e.n) * 12; if (e.n === 1) { this.tone(o, 760 + v, 210, 0.07, 0.42, 'triangle'); this.hiss(o, 2600, 900, 1.4, 0.05, 0.4); } else if (e.n === 2) { this.tone(o, 170, 48, 0.32, 0.8); this.hiss(o, 380, 1500, 0.8, 0.5, 0.5, 0.02, 'bandpass', 0.03); } else if (e.n === 3) { this.hiss(o, 900, 4200, 2.2, 0.16, 0.5, 0, 'bandpass', 0.05); } else if (e.n === 4) { this.hiss(o, 500, 1700, 1.4, 0.2, 0.32, 0, 'bandpass', 0.06); } else { this.tone(o, 190, 720 + v, 0.08, 0.4, 'triangle'); this.hiss(o, 5200, 1400, 2, 0.18, 0.4, 0.05); } } break;
      case 'weapon.hit': if ((o = this.out(at, 'SFX', 1, 0.3))) { if (e.n === 3) { this.tone(o, 1500, 1100, 0.12, 0.2, 'triangle'); this.hiss(o, 3200, 1200, 2, 0.09, 0.5); } else this.tone(o, 620, 260, 0.08, 0.5, 'triangle'); } break;
      case 'weapon.empty': if ((o = this.out(at, 'SFX', 0, 0.3))) { this.tone(o, 240, 170, 0.06, 0.3, 'triangle'); this.tone(o, 200, 130, 0.07, 0.25, 'triangle', 0.09); } break;
      case 'boom': if ((o = this.out(at, 'SFX', 2, 1.1))) { this.tone(o, 120, 32, 0.55, 1); this.hiss(o, 900, 120, 0.6, 0.6, 0.95, 0, 'lowpass'); this.hiss(o, 2600, 600, 1, 0.16, 0.5); } break;
      case 'pass': if ((o = this.out(at, 'SFX', 2, 0.5))) { this.tone(o, 523, 523, 0.1, 0.3, 'triangle'); this.tone(o, 784, 784, 0.16, 0.3, 'triangle', 0.09); } break;
      case 'slip': if ((o = this.out(at, 'SFX', 1, 0.5))) { this.tone(o, 380, 1250, 0.2, 0.32, 'sine'); this.tone(o, 1250, 500, 0.14, 0.2, 'sine', 0.2); } break;
      case 'bubble.pop': if ((o = this.out(at, 'SFX', 1, 0.3))) { this.tone(o, 900, 1700, 0.05, 0.4); this.hiss(o, 3000, 5000, 1, 0.06, 0.3); } break;
      case 'nut.hit': if ((o = this.out(at, 'SFX', 1, 0.4))) { this.tone(o, 520, 300, 0.1, 0.6, 'triangle'); this.tone(o, 780, 420, 0.08, 0.3, 'triangle', 0.03); } break;
      case 'pad.bounce': if ((o = this.out(at, 'SFX', 1, 0.6))) { this.tone(o, 130, 520, 0.26, 0.55, 'sine'); this.tone(o, 260, 760, 0.2, 0.18, 'triangle', 0.02); } break;
      case 'emote': if (at) this.voice(chars[e.slot!], e.n === 3 ? 'gasp' : 'glad', at); break;
      case 'mood.start': this.duckNow(1); if ((o = this.out(null, 'SFX', 2, 2))) { if (e.info === 'gust') this.hiss(o, 300, 1200, 0.7, 1.8, 0.6, 0, 'bandpass', 0.6); else [0, 3, 7, 10].forEach((n, i) => this.tone(o!, 440 * 2 ** (n / 12), 440 * 2 ** (n / 12) * (e.info === 'float' ? 1.06 : 0.94), 0.5, 0.18, 'sine', i * 0.12)); } break;
      case 'coconut.land': if ((o = this.out(at, 'SFX', 0, 0.3))) this.tone(o, 340, 210, 0.09, 0.4, 'triangle'); break;
    }
  }
  /** 대사 없는 호흡. PINK 들숨, MINT 코 한숨, AQUA 짧은 두 번의 웃음 */
  private voice(ch: string, kind: string, at: Pos, delay = 0) {
    const o = this.out(at, 'Voice', 1, 0.8); if (!o) return; const v = this.vary(ch + kind), p = 1 + (v - 1.5) * 0.06; o.t += delay;
    if (ch === 'PINK') { this.hiss(o, 1300 * p, 2700 * p, 3, 0.2, 0.42, 0, 'bandpass', 0.12); this.tone(o, 520 * p, 860 * p, 0.17, 0.13, 'triangle', 0.02, 0.05); }
    else if (ch === 'MINT') { this.hiss(o, 620 * p, 300 * p, 2.4, 0.45, 0.6, 0, 'bandpass', 0.07); this.tone(o, 165 * p, 112 * p, 0.38, 0.2, 'triangle', 0, 0.05); }
    else for (let i = 0; i < 2; i++) { this.tone(o, 430 * p * (1 + i * 0.12), 330 * p, 0.1, 0.2, 'triangle', i * 0.14, 0.015); this.hiss(o, 1500, 1000, 3, 0.09, 0.22, i * 0.14); }
  }
  /** 오픈월드 소리 */
  trek(t: string, x: number, z: number, n = 0) {
    this.rec('trek.' + t, 1); const P = { x, z }, big = ['tower', 'quest', 'bossdown', 'dawn', 'veil', 'down', 'boss', 'place', 'stop', 'gloom', 'elite', 'learn', 'turn', 'ready'].includes(t), o = this.out(big || t === 'peel' ? null : P, 'SFX', big ? 3 : 2, big ? 3 : 0.9); if (!o) return; const v = this.vary(t), chord = (b: number, ns: number[], d: number, vol: number, gap: number, ty: OscillatorType = 'triangle') => ns.forEach((k, i) => { const f = b * 2 ** (k / 12); this.tone(o, f, f, d, vol, ty, i * gap); });
    switch (t) {
      case 'swing': case 'whirl': this.hiss(o, 700 + v * 90, 2600, 1.6, t === 'whirl' ? 0.45 : 0.17, 0.5); break; case 'orb': this.tone(o, 880 + v * 60, 1500, 0.14, 0.16, 'sine'); this.tone(o, 1760, 2400, 0.1, 0.06); break; case 'foxfire': [0, 1, 2, 3, 4].forEach((i) => this.hiss(o, 500, 1900, 2, 0.22, 0.25, i * 0.06)); break;
      case 'hit': this.metal(o, 300 + v * 40, 0.18, 0.2); this.hiss(o, 1800, 600, 1, 0.08, 0.4); break; case 'kill': this.hiss(o, 2600, 200, 0.8, 0.4, 0.7); this.metal(o, 210, 0.5, 0.26); this.tone(o, 420, 60, 0.35, 0.3, 'square'); break; case 'zap': this.tone(o, 1300, 380, 0.16, 0.16, 'sawtooth'); break; case 'wind': this.tone(o, 420, 900, 0.45, 0.12, 'sawtooth', 0, 0.1); break; case 'spot': this.tone(o, 980, 980, 0.07, 0.2, 'square'); this.tone(o, 1300, 1300, 0.09, 0.2, 'square', 0.1); break;
      case 'slam': this.tone(o, 120, 34, 0.5, 0.9); this.hiss(o, 400, 90, 0.8, 0.5, 0.7); break; case 'beam': this.tone(o, 90, 190, 3.6, 0.22, 'sawtooth', 0, 0.8); break; case 'hurt': this.tone(o, 330, 130, 0.25, 0.4, 'triangle'); this.hiss(o, 900, 300, 1, 0.16, 0.5); break; case 'down': chord(262, [7, 4, 0, -5], 0.7, 0.22, 0.24); break;
      case 'roll': this.hiss(o, 420, 1300, 1.2, 0.2, 0.36); break; case 'jump': this.tone(o, 260, 420, 0.1, 0.12); break; case 'land': this.hiss(o, 420, 160, 0.9, 0.12, 0.36); break; case 'step': this.hiss(o, 380 + v * 60, 180, 0.9, 0.06, 0.13); break; case 'eat': case 'heal': case 'rest': chord(523, [0, 4, 7], 0.3, 0.16, 0.07); break; case 'charm': case 'shock': this.hiss(o, 3000, 900, 3, 0.4, 0.6); chord(700, [0, 7], 0.3, 0.15, 0.05, 'square'); break;
      case 'back': this.metal(o, 700, 0.3, 0.3); this.tone(o, 1200, 1800, 0.14, 0.2, 'triangle'); break; case 'ready': chord(659, [0, 4, 7, 12], 0.5, 0.16, 0.06); break; case 'cast': if (n) { this.tone(o, 70, 300, 0.7, 0.5, 'sawtooth'); this.hiss(o, 300, 3400, 1, 0.7, 0.6); chord(330, [0, 7, 12, 19], 0.9, 0.14, 0.05); } else this.hiss(o, 700, 2400, 2, 0.18, 0.4); break; case 'block': this.hiss(o, 1500, 500, 1.2, 0.14, 0.6); this.tone(o, 520, 380, 0.12, 0.3, 'triangle'); break; case 'snag': this.hiss(o, 500, 180, 2, 0.4, 0.5); break; case 'web': this.hiss(o, 2600, 900, 3, 0.2, 0.3); break;
      case 'burst': this.tone(o, 90, 40, 0.5, 0.8); this.hiss(o, 900, 200, 0.8, 0.6, 0.8); break; case 'volt': case 'ray': this.hiss(o, 3200, 700, 2, 0.35, 0.7); this.tone(o, 1500, 120, 0.3, 0.3, 'sawtooth'); break; case 'wisp': case 'photo': this.tone(o, t === 'photo' ? 1800 : 700, t === 'photo' ? 900 : 1300, 0.3, 0.14, 'sine'); if (t === 'photo') { this.hiss(o, 3600, 2400, 2, 0.06, 0.8); this.hiss(o, 2400, 1200, 2, 0.12, 0.6, 0.09); } break; case 'boom': this.tone(o, 110, 36, 0.4, n ? 0.85 : 0.3); this.hiss(o, 700, 120, 0.8, 0.45, n ? 0.8 : 0.35); break; case 'claw': this.tone(o, 80, 50, 0.5, 0.6, 'sawtooth', 0, 0.05); this.hiss(o, 300, 90, 0.8, 0.5, 0.6); break;
      case 'mortar': this.tone(o, 150, 60, 0.3, 0.6); this.tone(o, 1100, 420, 1.1, 0.12, 'sine', 0.15); break; case 'roar': this.tone(o, 170, 70, 0.7, 0.6, 'sawtooth', 0, 0.06); this.hiss(o, 500, 200, 1.2, 0.7, 0.5); break; case 'caw': this.tone(o, 900, 480, 0.28, 0.3, 'sawtooth'); this.tone(o, 860, 430, 0.3, 0.3, 'sawtooth', 0.34); break; case 'poof': case 'erase': case 'slash': this.hiss(o, t === 'slash' ? 1400 : 500, t === 'slash' ? 3400 : 1200, 1.5, 0.2, 0.45); break; case 'hook': this.hiss(o, 900, 3000, 2, 0.16, 0.4); this.tone(o, 400, 900, 0.16, 0.2, 'triangle', 0.1); break; case 'frost': chord(1175, [0, 3, 7, 10], 0.6, 0.12, 0.04); this.hiss(o, 4000, 1600, 2, 0.5, 0.4); break; case 'slip': this.tone(o, 500, 1300, 0.22, 0.25, 'sine'); break; case 'grow': chord(262, [0, 4, 7, 12, 16, 19], 1, 0.13, 0.08); break;
      case 'stop': if (n) { this.tone(o, 900, 60, 0.9, 0.4, 'sine'); for (let i = 0; i < 6; i++) this.hiss(o, 3000, 2600, 6, 0.03, 0.4, 0.3 + i * 0.5); } else this.tone(o, 60, 700, 0.4, 0.3, 'sine'); break; case 'gloom': this.tone(o, n ? 300 : 80, n ? 50 : 400, 1.6, 0.5, 'sawtooth', 0, 0.3); this.hiss(o, 2000, 200, 1, 1.4, 0.4); break; case 'elite': case 'learn': chord(262, [0, 4, 7, 12, 16, 19, 24], 1.1, 0.15, 0.09); break; case 'film': case 'turn': chord(494, [0, 3, 7, 10], 0.7, 0.14, 0.12); break;
      case 'heart': this.tone(o, 62, 44, 0.13, 0.25 + n * 0.06); this.tone(o, 54, 40, 0.16, 0.18 + n * 0.05, 'sine', 0.19); break; case 'chime': chord(880, [0, 3, 6], 0.7, 0.1, 0.1); break;
      case 'scrap': this.metal(o, 900 + v * 90, 0.2, 0.12); break; case 'part': case 'switch': case 'log': case 'kid': case 'catch': case 'sidedone': chord(587, [0, 5, 9, 12], 0.4, 0.17, 0.08); break; case 'cast': this.hiss(o, 600, 2200, 2, 0.22, 0.25); this.hiss(o, 900, 300, 1, 0.2, 0.3, 0.42); break; case 'bite': this.hiss(o, 500, 900, 1, 0.2, 0.6); this.tone(o, 900, 900, 0.1, 0.3, 'square'); break; case 'no': case 'miss': this.tone(o, 240, 190, 0.18, 0.2, 'triangle'); break;
      case 'quest': chord(392, [0, 4, 7, 12, 16], 0.8, 0.15, 0.09); break; case 'veil': if (n) chord(523, [0, 7, 12], 0.5, 0.18, 0.06); else { this.tone(o, 600, 90, 0.6, 0.35, 'sawtooth'); this.hiss(o, 2000, 200, 1, 0.5, 0.5); } break; case 'place': chord(n ? 196 : 262, n ? [0, 7, 14] : [0, 3, 6], 1.6, 0.11, 0.16); break; case 'boss': chord(65, [0, 1, 6], 2.4, 0.5, 0.3, 'sawtooth'); break;
      case 'tower': case 'dawn': case 'bossdown': chord(196, [0, 7, 12, 16, 19, 24, 28], 2.2, 0.16, 0.13); this.hiss(o, 300, 3000, 0.8, 1.6, 0.4, 0, 'bandpass', 0.8); break; case 'peel': this.hiss(o, 700, 2400, 3, 0.3, 0.5); chord(523, n >= 50 ? [0, 4, 7, 12, 16, 19, 24, 28] : n >= 15 ? [0, 4, 7, 12, 16] : n >= 8 ? [0, 4, 7, 12] : [0, 7], 0.6, 0.18, 0.08); break;
    }
  }
  ui() { const o = this.out(null, 'UI', 1, 0.2); if (o) this.tone(o, 620, 700, 0.08, 0.22, 'triangle'); }
  count(last: boolean) { const o = this.out(null, 'UI', 2, 0.6); if (o) this.tone(o, last ? 784 : 523, last ? 784 : 523, last ? 0.5 : 0.18, 0.35, 'triangle'); }

  private startBurner() { this.boarding = true; const c = this.ctx; if (!c || this.burner) return; const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = this.noise; src.loop = true; f.type = 'lowpass'; f.frequency.value = 260; f.frequency.linearRampToValueAtTime(1500, c.currentTime + 2); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.3, c.currentTime + 0.12); g.gain.linearRampToValueAtTime(0.85, c.currentTime + 2); src.connect(f).connect(g).connect(this.bus.SFX); src.start(); this.burner = { g, f, src }; }
  private stopBurner(sad: boolean) { this.boarding = false; const c = this.ctx, b = this.burner; if (!c || !b) return; this.burner = null; const t = c.currentTime; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, 0.015); b.src.stop(t + 0.08); if (sad) { const o = this.out(null, 'SFX', 3, 0.6); if (o) this.hiss(o, 1100, 260, 1.4, 0.42, 0.4, 0.05); } }
  get burnerOn() { return this.boarding; }
  private ending(win: boolean) {
    this.setMusic('off'); this.silentUntil = (this.ctx?.currentTime ?? 0) + 0.35; const o = this.out(null, 'SFX', 3, 4.5); if (!o) return; o.t += 0.02;
    if (win) { this.hiss(o, 700, 1900, 5, 0.25, 0.7, 0, 'bandpass', 0.15); this.tone(o, 160, 70, 0.2, 0.6, 'sine', 0.22);[0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { const f = 262 * 2 ** (n / 12); this.tone(o, f, f, 0.9, 0.2, 'triangle', 0.5 + i * 0.12); });[0, 4, 7, 12].forEach((n) => { const f = 523 * 2 ** (n / 12); this.tone(o, f, f, 2, 0.1, 'triangle', 1.5); }); }
    else { this.tone(o, 310, 210, 0.35, 0.2, 'sawtooth', 0.4, 0.1); this.tone(o, 250, 330, 0.3, 0.15, 'sawtooth', 0.85, 0.1); this.hiss(o, 900, 300, 1.2, 1.1, 0.5, 1.3, 'bandpass', 0.2);[7, 4, 2, 0].forEach((n, i) => { const f = 262 * 2 ** (n / 12); this.tone(o, f, f * 0.98, 0.7, 0.18, 'triangle', 1.6 + i * 0.32); }); }
  }
  setMusic(m: GameAudio['mode']) { if (m !== this.mode) { this.mode = m; this.beat = 0; } this.musicOn = m !== 'off'; }
  startSea() { const c = this.ctx; if (!c || this.sea) return; const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); src.buffer = this.noise; src.loop = true; f.type = 'lowpass'; f.frequency.value = 480; g.gain.value = 0.11; l.frequency.value = 0.12; lg.gain.value = 0.05; l.connect(lg).connect(g.gain); src.connect(f).connect(g).connect(this.bus.Ambience); src.start(); l.start(); this.sea = { src, g }; }
  /** 매 프레임. 마림바풍 짧은 음형을 0.2초 앞서 예약 */
  tick() {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; if (!this.musicOn) { this.next = t + 0.1; return; } if (this.next < t || this.next < this.silentUntil) this.next = Math.max(t + 0.05, this.silentUntil);
    while (this.next < t + 0.2) {
      const sp = this.mode === 'coop' ? 0.27 : 0.2, b = this.beat++, bar = Math.floor(b / 16) % 4, root = [0, -3, 5, 7][bar], g = c.createGain(); g.connect(this.bus.Music); g.gain.value = this.mode === 'board' ? 0.12 : 1; setTimeout(() => g.disconnect(), 1600); const o = { node: g as AudioNode, t: this.next }, k = b % 16;
      const nt = (s: number, d: number, v: number, ty: OscillatorType = 'sine') => { const f = 261.6 * 2 ** (s / 12); this.tone(o, f, f, d, v, ty); if (ty === 'sine') this.tone(o, f * 4, f * 4, d * 0.25, v * 0.22); };
      if (this.mode === 'eden') { this.next += 0.09; const pat = [0, -1, -1, 2, -1, 4, -1, -1, 3, -1, 1, -1, -1, 2, -1, -1]; if (pat[k] >= 0) nt(root + PENTA[(pat[k] + bar * 2) % 5] + 12, 1.1, 0.13); if (k === 0) { nt(root - 12, 2.6, 0.16, 'triangle'); nt(root - 5, 2.6, 0.08, 'triangle'); } if (k === 11 && bar % 2) nt(root + 24, 1.4, 0.06); }
      else if (this.mode === 'dark') { this.next += 0.16; if (k === 0) { const f = 55 * 2 ** ([0, 1, -2, 0][bar] / 12); this.tone(o, f, f, 5.4, 0.3, 'triangle', 0, 1.2); this.tone(o, f * 1.498, f * 1.49, 5.4, 0.12, 'sine', 0, 1.6); } if (k === 6 && bar % 2 === 0) nt([15, 10, 13, 8][bar] ?? 12, 2.4, 0.07); if (k === 13) this.hiss(o, 260, 120, 1, 0.9, 0.1, 0, 'bandpass', 0.4); }
      else if (this.mode === 'coop') { const pat = [0, -1, 2, -1, 4, -1, 2, 3, -1, 1, -1, 3, 2, -1, -1, -1]; if (pat[k] >= 0) nt(root + PENTA[(pat[k] + bar) % 5] + 12, 0.45, 0.2); if (k % 8 === 0) nt(root - 12, 0.7, 0.26, 'triangle'); if (k % 8 === 4) this.hiss(o, 5200, 4200, 2, 0.05, 0.07); if (k === 14 && bar === 3) nt(root + 19, 0.5, 0.13); }
      else { if (k === 0 || k === 6 || k === 10) nt(root - 12, 0.26, 0.24, 'triangle'); if (k === 4 || k === 12) this.hiss(o, 2500, 1500, 2, 0.05, 0.13); if ([3, 8, 11].includes(k) && bar % 2 === 1) nt(root + PENTA[(k + bar) % 5] + 12, 0.2, 0.11); }
      this.next += sp;
    }
  }
  /** 탭 비활성, 일시정지: 루프를 풀고, 돌아오면 지금 상태에 맞는 것만 되살린다 */
  suspend() { if (this.burner) { this.burner.src.stop(); this.burner = null; } if (this.sea) { this.sea.src.stop(); this.sea = null; } void this.ctx?.suspend(); }
  resume(boarding: boolean) { if (!this.ctx) return; void this.ctx.resume().then(() => { this.startSea(); if (boarding) this.startBurner(); }); }
  resetRound() { this.stopBurner(false); this.setMusic('off'); this.lastHit = -1; }
}
