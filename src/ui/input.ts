import type { Controller } from '../bots/bot';
import type { Simulation } from '../sim/sim';
import { IDLE, type Cmd } from '../sim/types';
import type { OrbitCam } from '../render/camera';
import type { Settings } from './settings';
import type { Btn, TouchPad } from './touch';
import { REST, type In } from '../open/trek';
import { ARMS, HIT, ITEM, WEAPON } from '../sim/config';

/** 키보드·마우스와 패드를 Cmd로 바꾼다. 틱 사이에 눌렀다 뗀 입력도 한 번은 전달한다 */
export class HumanController implements Controller {
  readonly kind = 'human' as const; enabled = false; device: 'key' | 'pad' | 'touch' = 'key'; touch: TouchPad | null = null; emoteTap = 0; locked = false; onPause = () => {}; forced: Partial<Cmd> | null = null;
  private keys = new Set<string>(); private latch = new Set<string>(); private ac = new AbortController(); private padPrev: boolean[] = [];
  constructor(private el: HTMLElement, private cam: OrbitCam, private set: Settings) {
    const o = { signal: this.ac.signal };
    addEventListener('keydown', (e) => { if (!this.enabled) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'KeyP' || (e.code === 'Escape' && !this.locked)) return this.onPause(); this.device = 'key'; this.down(e.code); }, o);
    addEventListener('keyup', (e) => this.keys.delete(e.code), o); addEventListener('blur', () => this.clear(), o);
    el.addEventListener('mousedown', (e) => { if (!this.enabled) return; this.device = 'key'; if (!this.locked) this.lock(); this.down('M' + e.button); }, o);
    addEventListener('mouseup', (e) => this.keys.delete('M' + e.button), o); el.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    addEventListener('mousemove', (e) => { if (!this.enabled || Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return; /* 포인터 잠금 중 간혹 튀는 값은 버린다 */ const k = 0.0024 * this.set.sens; cam.look(e.movementX * k, e.movementY * k * (this.set.invertY ? -1 : 1)); }, o);
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked && this.enabled) this.onPause(); }, o);
    document.addEventListener('pointerlockerror', () => { this.locked = false; }, o);
  }
  lock() { if (this.touch) return; try { const r = this.el.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } catch { /* 잠금이 막힌 환경에서는 마우스 이동량과 방향키로 돌린다 */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  private down(c: string) { this.keys.add(c); this.latch.add(c); }
  clear() { this.keys.clear(); this.latch.clear(); this.touch?.clear(); }
  dispose() { this.ac.abort(); this.unlock(); }

  /** 화면 주기마다: 방향키 시점과 패드 */
  frame(dt: number) {
    if (!this.enabled) return; const k = this.keys, s = 2.4 * dt; if (k.has('ArrowLeft')) this.cam.look(-s, 0); if (k.has('ArrowRight')) this.cam.look(s, 0); if (k.has('ArrowUp')) this.cam.look(0, -s * 0.6); if (k.has('ArrowDown')) this.cam.look(0, s * 0.6);
    const p = this.pad(); if (!p) return; const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v), rx = dz(p.axes[2] ?? 0), ry = dz(p.axes[3] ?? 0); if (rx || ry) { this.device = 'pad'; this.cam.look(rx * 3 * dt * this.set.sens, ry * 1.8 * dt * this.set.sens * (this.set.invertY ? -1 : 1)); }
    p.buttons.forEach((b, i) => { if (b.pressed && !this.padPrev[i]) { this.device = 'pad'; this.latch.add('P' + i); if (i === 9) this.onPause(); } this.padPrev[i] = b.pressed; });
  }
  private pad() { try { return [...(navigator.getGamepads?.() ?? [])].find((g) => g && g.connected && g.mapping === 'standard') ?? null; } catch { return null; } }
  /** 화면 단추를 키처럼 누른다 */
  press(c: string) { this.latch.add(c); }
  /** 술래잡기 입력. use는 누르고 있는 동안, useTap은 누른 순간 */
  hunt() {
    const k = this.keys, L = this.latch, p = this.pad(), t = this.touch, aim = this.cam.yaw; if (!this.enabled) { L.clear(); t?.latch.clear(); return { x: 0, z: 0, aim, walk: false, use: false, useTap: false, tap: false, attack: false, skill: false, skill2: false }; }
    const once = (...c: string[]) => c.some((x) => L.has(x)), tb = (b: Btn) => !!t && t.latch.has(b); let x = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), y = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0); if (p && Math.hypot(p.axes[0], p.axes[1]) > 0.18) { x = p.axes[0]; y = -p.axes[1]; this.device = 'pad'; } if (t && (t.x || t.y)) { x = t.x; y = t.y; } const s = Math.sin(aim), c = Math.cos(aim);
    const o = { x: -x * c + y * s, z: x * s + y * c, aim, walk: k.has('ShiftLeft') || k.has('ShiftRight') || !!p?.buttons[1]?.pressed || !!t?.held.has('ping'), use: k.has('KeyE') || !!p?.buttons[2]?.pressed, useTap: once('KeyE', 'P2') || tb('use'), tap: once('Space', 'P0') || tb('jump'), attack: once('M0', 'KeyJ', 'P7') || tb('attack'), skill: once('KeyQ', 'M2', 'P6') || tb('grab'), skill2: once('KeyR', 'P5') || tb('two') }; L.clear(); t?.latch.clear(); return o;
  }
  /** 이번 프레임에 쓰지 못한 누름을 다음 프레임으로 넘긴다 */
  keep(i: { tap: boolean; useTap: boolean; attack: boolean; skill: boolean; skill2: boolean }) { for (const [a, c] of [['tap', 'Space'], ['useTap', 'KeyE'], ['attack', 'M0'], ['skill', 'KeyQ'], ['skill2', 'KeyR']] as const) if (i[a]) this.latch.add(c); }
  /** 오픈월드 입력 */
  trek(): In {
    const k = this.keys, L = this.latch, p = this.pad(), aim = this.cam.yaw; if (!this.enabled) { L.clear(); this.touch?.latch.clear(); return { ...REST, aim }; }
    const on = (...c: string[]) => c.some((x) => k.has(x) || L.has(x)), once = (...c: string[]) => c.some((x) => L.has(x)), t = this.touch, tb = (b: Btn, hold = false) => !!t && (t.latch.has(b) || (hold && t.held.has(b))); let x = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0), y = (on('KeyW') ? 1 : 0) - (on('KeyS') ? 1 : 0); if (p && Math.hypot(p.axes[0], p.axes[1]) > 0.18) { x = p.axes[0]; y = -p.axes[1]; this.device = 'pad'; } if (t && (t.x || t.y)) { x = t.x; y = t.y; }
    const s = Math.sin(aim), c = Math.cos(aim), o: In = { x: -x * c + y * s, z: x * s + y * c, aim, jump: once('Space', 'P0') || tb('jump'), attack: on('M0', 'KeyJ', 'P7') || !!p?.buttons[7]?.pressed || tb('attack', true), skill: once('M2', 'KeyQ', 'P6') || tb('grab'), skill2: once('KeyR', 'P5') || tb('two'), ult: once('KeyT', 'KeyX', 'P4') || tb('ult'), roll: once('ShiftLeft', 'ShiftRight', 'P1') || tb('ping'), use: once('KeyE', 'P2') || tb('use'), eat: once('KeyF', 'P3') || tb('item'), rice: once('Digit1', 'P14'), shock: once('Digit2', 'P15') }; L.clear(); t?.latch.clear(); return o;
  }
  cmd(s: Simulation, slot: number): Cmd {
    if (!this.enabled) { this.latch.clear(); this.touch?.latch.clear(); return { ...IDLE, aim: this.cam.yaw, ...this.forced }; }
    const k = this.keys, L = this.latch, p = this.pad(), on = (...c: string[]) => c.some((x) => k.has(x) || L.has(x)), pb = (i: number) => !!p?.buttons[i]?.pressed || L.has('P' + i);
    let x = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0), y = (on('KeyW') ? 1 : 0) - (on('KeyS') ? 1 : 0); if (p) { const ax = p.axes[0], ay = p.axes[1]; if (Math.hypot(ax, ay) > 0.18) { x = ax; y = -ay; this.device = 'pad'; } }
    const t = this.touch, tb = (b: 'jump' | 'use' | 'attack' | 'grab' | 'item' | 'ping') => !!t && (t.held.has(b) || t.latch.has(b)); if (t && (t.x || t.y)) { x = t.x; y = t.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const a = this.cam.yaw, fx = Math.sin(a), fz = Math.cos(a);
    const c: Cmd = { mx: fx * y - fz * x, mz: fz * y + fx * x, aim: a, jump: on('Space') || pb(0), use: on('KeyE') || pb(2), attack: on('M0') || pb(7), grab: on('M2') || pb(6), ping: on('KeyQ') || pb(3), item: on('KeyR') || pb(1), emote: on('Digit1') || pb(12) ? 1 : on('Digit2') || pb(15) ? 2 : on('Digit3') || pb(13) ? 3 : on('Digit4') || pb(14) ? 4 : 0 };
    const em = this.emoteTap; this.emoteTap = 0; if (em) c.emote = em;
    if (t) { // 터치는 조준이 어려워 가까운 상대 쪽으로 돌려 준다
      this.device = 'touch'; c.jump ||= tb('jump'); c.use ||= tb('use'); c.attack ||= tb('attack'); c.grab ||= tb('grab'); c.item ||= tb('item'); c.ping ||= tb('ping'); t.latch.clear(); const p = s.players[slot];
      if (c.attack || c.grab || c.item) { const armed = c.attack && p.weapon > 0, reach = armed ? Math.min(16, ARMS[p.weapon].reach * 0.9 + (p.weapon === WEAPON.sword ? 0.8 : 0)) : c.item && p.item === ITEM.nut ? 9 : HIT.pushRange + 1.1; let best = 1e9; c.aim = l > 0.2 ? Math.atan2(c.mx, c.mz) : p.yaw; if (armed && l < 0.2) c.aim = a; if (!s.holding(p)) for (const o of s.players) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (o === p || d > reach || !s.vulnerable(o) || s.ally(o.slot, slot)) continue; const off = Math.abs(((Math.atan2(o.x - p.x, o.z - p.z) - a + 9.4248) % 6.2832) - 3.1416); if (armed && (off > 0.9 || !s.world.sight(p.x, p.z, o.x, o.z, p.y))) continue; const w = d + (armed ? off * 8 : 0) - (s.banana.owner === o.slot ? 4 : 0); if (w < best) { best = w; c.aim = Math.atan2(o.x - p.x, o.z - p.z); } } else if (l < 0.2) c.aim = a; }
    }
    else { // 마우스와 패드는 조준선 근처의 상대에게만 살짝 붙여 준다
      const p = s.players[slot]; if (c.attack && p.weapon && p.weapon !== WEAPON.bomb && p.weapon !== WEAPON.sword) { let best = this.device === 'pad' ? 0.15 : 0.07; const r = Math.min(20, ARMS[p.weapon].reach); for (const o of s.players) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (o === p || d > r || d < 1 || !s.vulnerable(o) || s.ally(o.slot, slot)) continue; const y = Math.atan2(o.x - p.x, o.z - p.z), off = Math.abs(((y - a + 9.4248) % 6.2832) - 3.1416); if (off < best && s.world.sight(p.x, p.z, o.x, o.z, p.y)) { best = off; c.aim = y; } } }
    }
    L.clear(); return { ...c, ...this.forced };
  }
}
