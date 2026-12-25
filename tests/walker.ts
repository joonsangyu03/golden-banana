import { fresh, type Who } from '../src/open/eco';
import { ZONES, rng } from '../src/open/land';
import { END } from '../src/open/story';
import { REST, Trek, type In } from '../src/open/trek';
/** 봇이 이야기를 처음부터 끝까지 걷는다 */
export function play(who: Who, seed: number, limit = 60 * 60 * 40) {
  const s = fresh(); s.who = who; const k = new Trek(s), r = rng(seed); let stuck = 0, side = 0, lx = 0, lz = 0, matches = 0, deaths = 0, n = 0, monk = 0; const seen = new Set<string>();
  for (; n < limit && s.main < END; n++) {
    if (k.talk) { k.say(k.talk.choice ? seed % 2 : 0); continue; } const st = k.step!; if (st.on === 'peel') { if (k.peel() < 3) throw new Error('까기'); continue; } if (st.on === 'buy:lamp' && k.prompt()?.id === 'npc:botta') { if (k.purchase('lamp')) throw new Error('등불'); continue; }
    const need = st.on.startsWith('offer') ? ZONES[+st.on[6]].cost! + 2 : 3; if (s.main > 4 && s.bananas < need) { k.prize(true); matches++; while (s.golden) k.peel(); } if (s.main > 4 && s.items.rice < 5 && s.bananas > need + 2) k.purchase('rice');
    const i: In = { ...REST }; const goal = k.target(); let t = goal ?? [k.x, k.z]; const foe = k.foes.filter((f) => f.st !== 'dead' && !(f.zone < 3 && s.towers[f.zone])).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0], fd = foe ? Math.hypot(foe.x - k.x, foe.z - k.z) : 99; if ((st.on === 'kill' || fd < 9) && foe && k.eden < 0.5) t = [foe.x, foe.z]; if (k.boss.on) t = [k.boss.x, k.boss.z];
    const d = Math.hypot(t[0] - k.x, t[1] - k.z); let a = Math.atan2(t[0] - k.x, t[1] - k.z); i.aim = a; if (Math.hypot(k.x - lx, k.z - lz) < 0.04 && d > 3) { if (++stuck > 12) { side = r() < 0.5 ? 1 : -1; stuck = -50; } } else if (stuck > 0) stuck = 0; if (stuck < 0) { stuck++; a += side * 1.3; } lx = k.x; lz = k.z; const stop = k.boss.on ? 3 : t === goal ? 1 : who === 'miho' ? 6 : 1.8; if (d > stop) { i.x = Math.sin(a); i.z = Math.cos(a); } i.attack = fd < 12 || k.boss.on; i.skill = fd < 5 || k.boss.on; i.skill2 = fd < 7 || k.boss.on; i.ult = fd < 9 || k.boss.on; i.roll = (k.shots.some((q) => !q.mine && Math.hypot(q.x - k.x, q.z - k.z) < 2) || foe?.st === 'dash') && r() < 0.5; i.jump = k.rings.some((q) => Math.abs(q.r - Math.hypot(q.x - k.x, q.z - k.z)) < 1.6) || k.boss.beam > 0 && n % 30 === 0;
    i.eat = k.veil < 25 && s.bananas > 0; i.rice = k.hp <= 3 && s.items.rice > 0; i.shock = false; const p = k.prompt(); if (p && p.id !== 'cast' && p.id !== 'rest' && (p.id.startsWith('npc') ? st.on === 'talk:' + p.id.slice(4) : true) && n % 20 === 0) i.use = true; k.tick(1 / 60, i); if (k.monkey) monk++; for (const e of k.ev) { seen.add(e.t); if (e.t === 'down') deaths++; } k.ev = []; if (!Number.isFinite(k.x + k.y + k.z)) throw new Error('자리가 깨짐');
  }
  return { s, k, matches, deaths, min: +(n / 3600).toFixed(1), monk, seen };
}
