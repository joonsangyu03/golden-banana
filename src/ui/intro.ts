/** 게임 시작 전 시네마틱. 10초를 본 뒤부터 건너뛸 수 있다 */
export const SKIP_AFTER = 10;
const $ = (s: string) => document.querySelector(s) as HTMLElement;
export class Intro {
  seen = false; playing = false; private v = $('#cinev') as HTMLVideoElement; private done: (() => void) | null = null; private timer = 0; private best = 0; private stall = 0;
  constructor(private small: boolean) {
    $('#cskip').onclick = () => this.finish(); this.v.onended = () => this.finish(); this.v.onerror = () => { if (this.playing) this.finish(); };
    addEventListener('keydown', (e) => { if (!this.playing) return; if (['Enter', 'Space', 'Escape'].includes(e.code)) { e.preventDefault(); if (this.canSkip) this.finish(); } }, true);
    document.addEventListener('visibilitychange', () => { if (!this.playing) return; if (document.hidden) this.v.pause(); else void this.v.play().catch(() => {}); });
  }
  /** 로비가 뜬 뒤 미리 받아 둔다. 휴대폰은 앞부분만 */
  warm() { if (this.v.getAttribute('src')) return; this.v.preload = this.small ? 'metadata' : 'auto'; this.v.src = this.small ? './intro-720.mp4' : './intro.mp4'; }
  private get canSkip() { return this.best >= SKIP_AFTER || this.stall > 6; }
  /** 누른 순간 불러야 소리가 난다. 끝나거나 건너뛰면 resolve */
  play(volume: number): Promise<void> {
    if (this.v.error) { this.v.removeAttribute('src'); this.v.load(); } // 미리 받기가 실패했으면 한 번 더
    this.warm(); this.seen = true; this.playing = true; this.best = this.stall = 0; const box = $('#cine'), skip = $('#cskip'); skip.classList.remove('on'); (skip as HTMLButtonElement).tabIndex = -1; box.classList.remove('hide', 'roll'); void box.offsetWidth; box.classList.add('roll');
    this.v.currentTime = 0; this.v.volume = Math.max(0, Math.min(1, volume)); this.v.muted = volume <= 0; this.v.play().catch(() => { this.v.muted = true; this.v.play().catch(() => this.finish()); }); // 소리 재생이 막히면 무음으로라도
    let last = 0; clearInterval(this.timer); this.timer = window.setInterval(() => {
      const t = this.v.currentTime; if (t > last + 0.01) this.stall = 0; else if (!document.hidden) this.stall += 0.2; last = t; this.best = Math.max(this.best, t);
      $('#cbar').style.transform = `scaleX(${this.v.duration ? t / this.v.duration : 0})`; if (this.canSkip && !skip.classList.contains('on')) { skip.classList.add('on'); (skip as HTMLButtonElement).tabIndex = 0; skip.focus({ preventScroll: true }); } if (this.v.error || this.stall > 15) this.finish();
    }, 200);
    return new Promise((r) => { this.done = r; });
  }
  private finish() {
    if (!this.playing) return; this.playing = false; clearInterval(this.timer); const box = $('#cine'), from = this.v.volume; box.classList.remove('roll'); let k = 1;
    const f = window.setInterval(() => { k -= 0.1; if (k <= 0) { clearInterval(f); this.v.pause(); this.v.volume = from; const d = this.done; this.done = null; d?.(); setTimeout(() => box.classList.add('hide'), 60); } else this.v.volume = from * k; }, 45);
  }
}
