import type { OrbitCam } from '../render/camera';
import type { Settings } from './settings';
export const isTouch = () => matchMedia('(hover: none) and (pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches);
export type Btn = 'jump' | 'use' | 'attack' | 'grab' | 'item' | 'ping' | 'two' | 'ult';
const ICON: Record<string, string> = {
  jump: '<path d="M20 34V9M9 19 20 8l11 11" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
  push: '<path d="M12 20h13M20 12l8 8-8 8" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10v20" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>',
  throw: '<path d="M8 30C10 16 20 9 31 12M24 7l8 5-5 8" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>',
  grab: '<path d="M11 20v-6a3 3 0 0 1 6 0V11a3 3 0 0 1 6 0v3a3 3 0 0 1 6 0v9c0 7-4 10-9 10s-9-4-11-9c-2-4 1-6 2-4Z" fill="currentColor"/>',
  use: '<circle cx="20" cy="20" r="9" fill="none" stroke="currentColor" stroke-width="4.5"/><circle cx="20" cy="20" r="3.5" fill="currentColor"/>',
  ping: '<path d="M20 5a11 11 0 0 1 11 11c0 8-11 19-11 19S9 24 9 16A11 11 0 0 1 20 5Z" fill="currentColor"/>',
};
/** 휴대폰 조작. 세로와 가로 모두. 왼쪽 어디든 스틱(세로는 아래 절반), 오른쪽 빈 곳은 시점, 버튼은 엄지 부채꼴 */
export class TouchPad {
  x = 0; y = 0; held = new Set<Btn>(); latch = new Set<Btn>(); used = false; private root: HTMLElement; private stick: HTMLElement; private nub: HTMLElement; private ac = new AbortController(); private sid = -1; private lid = -1; private ox = 0; private oy = 0; private lx = 0; private ly = 0; private hold = '';
  constructor(private cam: OrbitCam, private set: Settings) {
    const r = (this.root = document.querySelector('#touch') as HTMLElement), o = { signal: this.ac.signal, passive: false } as const;
    r.innerHTML = `<div id="stick"><i></i></div>` + (['jump', 'attack', 'use', 'grab', 'item', 'ping', 'two', 'ult'] as Btn[]).map((b) => `<button data-b="${b}" aria-label="${{ jump: '점프', attack: '밀기 또는 던지기', use: '행동', grab: '잡기', item: '간식 쓰기', ping: '핑', two: '두 번째 기술', ult: '궁극기' }[b]}"><svg viewBox="0 0 40 40">${ICON[b === 'attack' ? 'push' : b] ?? ''}</svg></button>`).join('');
    this.stick = r.querySelector('#stick')!; this.nub = this.stick.querySelector('i')!;
    r.addEventListener('pointerdown', (e) => { e.preventDefault(); this.used = true; const b = (e.target as HTMLElement).closest('button')?.dataset.b as Btn | undefined; try { r.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ }
      if (b) { this.held.add(b); this.latch.add(b); this.ids.set(e.pointerId, b); r.querySelector(`[data-b=${b}]`)!.classList.add('on'); if (b === 'attack' || b === 'jump') { this.lid = this.lid < 0 ? e.pointerId : this.lid; this.lx = e.clientX; this.ly = e.clientY; } return; }
      if (e.clientX < innerWidth * 0.45 && (innerWidth > innerHeight || e.clientY > innerHeight * 0.5) && this.sid < 0) { this.sid = e.pointerId; this.ox = e.clientX; this.oy = e.clientY; this.stick.style.cssText = `left:${this.ox}px;top:${this.oy}px`; this.stick.classList.add('on'); } else if (this.lid < 0) { this.lid = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; } }, o);
    r.addEventListener('pointermove', (e) => { if (e.pointerId === this.sid) { const R = 52; let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const d = Math.hypot(dx, dy); if (d > R) { this.ox += dx * (1 - R / d) * 0.6; this.oy += dy * (1 - R / d) * 0.6; dx *= R / d; dy *= R / d; } this.nub.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.min(1, Math.hypot(dx, dy) / R), k = m < 0.16 ? 0 : Math.min(1, (m - 0.1) / 0.7) / (m || 1); this.x = (dx / R) * k; this.y = (-dy / R) * k; } else if (e.pointerId === this.lid) { const k = 0.0058 * this.set.sens; this.cam.look((e.clientX - this.lx) * k, (e.clientY - this.ly) * k * 0.7 * (this.set.invertY ? -1 : 1)); this.lx = e.clientX; this.ly = e.clientY; } }, o);
    const up = (e: PointerEvent) => { const b = this.ids.get(e.pointerId); if (b) { this.held.delete(b); this.ids.delete(e.pointerId); r.querySelector(`[data-b=${b}]`)!.classList.remove('on'); } if (e.pointerId === this.sid) { this.sid = -1; this.x = this.y = 0; this.nub.style.transform = ''; this.stick.classList.remove('on'); this.stick.style.cssText = ''; } if (e.pointerId === this.lid) this.lid = -1; };
    r.addEventListener('pointerup', up, o); r.addEventListener('pointercancel', up, o); r.addEventListener('contextmenu', (e) => e.preventDefault(), o);
  }
  private ids = new Map<number, Btn>();
  /** 손에 든 것과 상황에 맞춰 버튼 모양을 바꾼다 */
  face(o: { use: boolean; hold: boolean; item: string; fight: boolean; cd: number; arm: string; ammo: number }) { const k = JSON.stringify(o); if (k === this.hold) return; this.hold = k; const q = (b: string) => this.root.querySelector(`[data-b=${b}]`) as HTMLElement; q('use').classList.toggle('hot', o.use); const at = q('attack'), arm = !o.hold && !!o.arm; at.innerHTML = arm ? `${o.arm}<em>${o.ammo}</em>` : `<svg viewBox="0 0 40 40">${ICON[o.hold ? 'throw' : 'push']}</svg>`; at.classList.toggle('arm', arm); at.classList.toggle('dim', !o.fight && !o.hold && !arm); q('grab').classList.toggle('dim', !o.fight || o.hold); q('item').innerHTML = o.item; q('item').classList.toggle('dim', !o.item); q('attack').style.setProperty('--cd', String(o.cd)); }
  /** 기술 칸 세 개의 그림과 남은 시간. 오픈월드와 술래잡기에서 쓴다 */
  skills(l: { b: Btn; icon: string; cd: number; on: boolean }[]) { for (const s of l) { const e = this.root.querySelector(`[data-b=${s.b}]`) as HTMLElement; if (e.dataset.k !== s.icon) { e.dataset.k = s.icon; e.innerHTML = s.icon; } e.style.setProperty('--cd', String(s.cd)); e.classList.toggle('dim', !s.on); e.classList.toggle('full', s.b === 'ult' && s.on && s.cd <= 0); } }
  clear() { this.held.clear(); this.latch.clear(); this.x = this.y = 0; this.sid = this.lid = -1; this.ids.clear(); this.stick.classList.remove('on'); this.root.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); }
  dispose() { this.ac.abort(); this.root.innerHTML = ''; }
}
