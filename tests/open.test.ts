import { describe, expect, it } from 'vitest';
import { EXPECT, ODDS, ODDS_TOTAL, buy, crack, draw, fresh, peel, pct, type Who } from '../src/open/eco';
import { CORE, EDEN, KIDS, LOGS, NPCS, PARTS, SOLIDS, SWITCHES, WORLD, ZONES, height } from '../src/open/land';
import { REST, Trek, type In } from '../src/open/trek';
import { END } from '../src/open/story';
import { rng } from '../src/open/land';

describe('황금 바나나 확률', () => {
  it('합은 100%, 3개부터 100개까지, 100개는 0.001%', () => { expect(ODDS.reduce((a, [, w]) => a + w, 0)).toBe(ODDS_TOTAL); expect(ODDS[0][0]).toBe(3); expect(ODDS.at(-1)).toEqual([100, 1]); expect(pct(1)).toBe('0.001%'); expect(EXPECT).toBeGreaterThan(5); for (let i = 1; i < ODDS.length; i++) { expect(ODDS[i][0]).toBeGreaterThan(ODDS[i - 1][0]); expect(ODDS[i][1]).toBeLessThanOrEqual(ODDS[i - 1][1]); } });
  it('10만 가지 난수를 모두 넣으면 표와 정확히 같다', () => { const c = new Map<number, number>(); for (let u = 0; u < ODDS_TOTAL; u++) { const n = peel(u); c.set(n, (c.get(n) ?? 0) + 1); } expect([...c]).toEqual(ODDS); expect(() => peel(ODDS_TOTAL)).toThrow(); });
  it('치우치는 난수는 버린다', () => { const q = [2 ** 32 - 1, 100001]; expect(draw(() => q.shift()!)).toBe(1); });
  it('황금 바나나가 없으면 깔 수 없고, 모자라면 살 수 없다', () => { const s = fresh(); expect(crack(s)).toBe(0); s.golden = 1; expect(crack(s, ODDS_TOTAL - 1)).toBe(100); expect([s.golden, s.bananas, s.best]).toEqual([0, 100, 100]); s.bananas = 2; expect(buy(s, 'lamp')).toMatch(/모자라요/); s.bananas = 3; expect(buy(s, 'lamp')).toBe(''); expect(s.bananas).toBe(0); s.bananas = 99; expect(buy(s, 'lamp')).toMatch(/이미/); expect(buy(s, 'rod')).toMatch(/고철/); });
});
describe('땅', () => {
  it('해야 할 일의 자리는 장애물에 묻히지 않는다', () => { for (const [x, z] of [...NPCS.map((n) => [n.x, n.z]), ...PARTS, ...SWITCHES, ...KIDS, ...LOGS]) { expect(Math.hypot(x - WORLD.x, z - WORLD.z)).toBeLessThan(WORLD.r - 3); for (const s of SOLIDS) if (s.h) expect(Math.hypot(s.x - x, s.z - z), `${s.kind} ${x},${z}`).toBeGreaterThan(Math.max(s.hx, s.hz) + 0.5); } });
  it('높이는 끊기지 않는다', () => { for (let i = 0; i < 4000; i++) { const x = WORLD.x + ((i * 37) % 300) - 150, z = WORLD.z + ((i * 53) % 300) - 150; expect(Math.abs(height(x, z) - height(x + 0.1, z))).toBeLessThan(0.4); } });
});
/** 봇이 이야기를 처음부터 끝까지 걷는다 */
function play(who: Who, seed: number, limit = 60 * 60 * 40) {
  const s = fresh(); s.who = who; const k = new Trek(s), r = rng(seed); let stuck = 0, side = 0, lx = 0, lz = 0, matches = 0, deaths = 0, n = 0, monk = 0; const seen = new Set<string>();
  for (; n < limit && s.main < END; n++) {
    if (k.talk) { k.say(k.talk.choice ? seed % 2 : 0); continue; } const st = k.step!; if (st.on === 'peel') { expect(k.peel()).toBeGreaterThanOrEqual(3); continue; } if (st.on === 'buy:lamp' && k.prompt()?.id === 'npc:botta') { expect(k.purchase('lamp')).toBe(''); continue; }
    const need = st.on.startsWith('offer') ? ZONES[+st.on[6]].cost! + 2 : 3; if (s.main > 4 && s.bananas < need) { k.prize(true); matches++; while (s.golden) k.peel(); } if (s.main > 4 && s.items.rice < 5 && s.bananas > need + 2) k.purchase('rice');
    const i: In = { ...REST }; const goal = k.target(); let t = goal ?? [k.x, k.z]; const foe = k.foes.filter((f) => f.st !== 'dead' && !(f.zone < 3 && s.towers[f.zone])).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0], fd = foe ? Math.hypot(foe.x - k.x, foe.z - k.z) : 99; if ((st.on === 'kill' || fd < 9) && foe && k.eden < 0.5) t = [foe.x, foe.z]; if (k.boss.on) t = [k.boss.x, k.boss.z];
    const d = Math.hypot(t[0] - k.x, t[1] - k.z); let a = Math.atan2(t[0] - k.x, t[1] - k.z); i.aim = a; if (Math.hypot(k.x - lx, k.z - lz) < 0.04 && d > 3) { if (++stuck > 12) { side = r() < 0.5 ? 1 : -1; stuck = -50; } } else if (stuck > 0) stuck = 0; if (stuck < 0) { stuck++; a += side * 1.3; } lx = k.x; lz = k.z; const stop = k.boss.on ? 3 : t === goal ? 1 : who === 'miho' ? 6 : 1.8; if (d > stop) { i.x = Math.sin(a); i.z = Math.cos(a); } i.attack = fd < 12 || k.boss.on; i.skill = fd < 5 || k.boss.on; i.roll = (k.shots.some((q) => !q.mine && Math.hypot(q.x - k.x, q.z - k.z) < 2) || foe?.st === 'dash') && r() < 0.5; i.jump = k.rings.some((q) => Math.abs(q.r - Math.hypot(q.x - k.x, q.z - k.z)) < 1.6) || k.boss.beam > 0 && n % 30 === 0;
    i.eat = k.veil < 25 && s.bananas > 0; i.rice = k.hp <= 3 && s.items.rice > 0; i.shock = false; const p = k.prompt(); if (p && p.id !== 'cast' && p.id !== 'rest' && (p.id.startsWith('npc') ? st.on === 'talk:' + p.id.slice(4) : true) && n % 20 === 0) i.use = true; k.tick(1 / 60, i); if (k.monkey) monk++; for (const e of k.ev) { seen.add(e.t); if (e.t === 'down') deaths++; } k.ev = []; expect(Number.isFinite(k.x + k.y + k.z)).toBe(true);
  }
  return { s, k, matches, deaths, min: +(n / 3600).toFixed(1), monk, seen };
}
describe('이야기', () => {
  for (const [who, seed] of [['maru', 1], ['miho', 2], ['maru', 4], ['miho', 7]] as [Who, number][]) it(`${who}(${seed})로 끝까지 간다`, () => { const o = play(who, seed); console.log(who, seed, { main: o.s.main, min: o.min, matches: o.matches, deaths: o.deaths, monkeySec: Math.round(o.monk / 60), at: [Math.round(o.k.x), Math.round(o.k.z)] }); expect(o.s.main).toBe(END); expect(o.s.towers).toEqual([true, true, true]); expect(o.s.end).toBe((seed % 2) + 1); expect(o.seen.has('bossdown')).toBe(true); }, 60000);
  it('바깥에서 둔갑이 다 닳으면 원숭이가 되고, 바나나로 돌아온다', () => { const s = fresh(); s.who = 'maru'; s.main = 6; const k = new Trek(s); k.x = 4; k.z = -40; k.foes = []; for (let i = 0; i < 60 * 125; i++) k.tick(1 / 60, REST); expect(k.monkey).toBe(true); s.bananas = 1; k.tick(1 / 60, { ...REST, eat: true }); expect(k.monkey).toBe(false); expect(s.bananas).toBe(0); });
  it('에덴에서는 다치지 않고 둔갑이 돌아온다', () => { const k = new Trek(fresh()); k.veil = 10; k.tick(1 / 60, REST); expect(k.hurt()).toBe(false); for (let i = 0; i < 300; i++) k.tick(1 / 60, REST); expect(k.veil).toBe(100); });
  it('낚시, 꼬마, 일기 곁가지를 끝낸다', () => { const s = fresh(); s.main = 9; const k = new Trek(s); const say = () => { while (k.talk) k.say(); }; for (let i = 0; i < 3; i++) { k.x = -20; k.z = 41; k.y = height(-20, 41); k.use(); expect(k.fishing).not.toBeNull(); for (let n = 0; n < 60 * 8 && k.fishing?.st !== 'bite'; n++) k.tick(1 / 60, REST); k.use(); } expect(s.fish).toBe(3); [k.x, k.z] = [5, 3.6]; k.use(); say(); expect(s.side.fish).toBe(2); expect(k.max).toBe(7); for (const p of KIDS) { [k.x, k.z] = p; k.use(); } expect(s.kids.length).toBe(3); [k.x, k.z] = [22.5, 52]; const b = s.bananas; k.use(); say(); expect(s.bananas).toBe(b + 10); for (const p of LOGS) { [k.x, k.z] = p; k.use(); say(); } expect(s.logs.length).toBe(6); });
  it('시합 상은 이기면 3, 아니면 1', () => { const k = new Trek(fresh()); expect(k.prize(true)).toBe(3); expect(k.prize(false)).toBe(1); expect(k.s.golden).toBe(4); });
  it('에덴과 바깥의 경계', () => { const k = new Trek(fresh()); expect(k.green(EDEN.x, EDEN.z)).toBe(1); expect(k.green(0, -20)).toBe(0); expect(k.green(CORE.x, CORE.z)).toBe(0); });
});
