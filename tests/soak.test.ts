import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Match } from '../src/bots/match';
import type { SimEvent } from '../src/sim/types';

// 합격 기준: 시드 20개 봇 경기에서 정지·중복 승리·아이템 소실 없음
for (const mode of ['solo', 'duo', 'trio'] as const) test(`시드 20개 봇 경기: ${mode}`, () => {
  const rows: Record<string, unknown>[] = [];
  for (let seed = 1; seed <= 20; seed++) {
    const m = new Match({ seed, mode }), sim = m.sim, all: SimEvent[] = []; let lostFor = 0, worst = 0, stillMax = 0; const still = Array(6).fill(0), last = sim.players.map((p) => ({ x: p.x, z: p.z }));
    while (!sim.ended && m.frame < 24000) {
      all.push(...m.step());
      const b = sim.banana;
      if (sim.contest && !sim.ended) { const ok = b.owner !== null || b.state === 'FREE' || b.returning > 0 || b.state === 'AIRBORNE'; expect(ok).toBe(true); lostFor = b.state === 'AIRBORNE' ? lostFor + 1 : 0; worst = Math.max(worst, lostFor); }
      expect(Number.isFinite(b.x + b.y + b.z)).toBe(true);
      sim.players.forEach((p, i) => { const goal = (m.controllers[i] as any).goal?.tag; if (Math.hypot(p.x - last[i].x, p.z - last[i].z) > 0.5 || p.dead || ['idle', 'post', 'handle', 'pulley', 'plate', 'fetch', 'board'].includes(goal)) { still[i] = 0; last[i] = { x: p.x, z: p.z }; } else stillMax = Math.max(stillMax, ++still[i]); });
    }
    expect(sim.ended).toBe(true);
    expect(all.filter((e) => e.type === 'round.win' || e.type === 'round.fail').length).toBe(1);
    expect(all.filter((e) => e.type === 'banana.spawn').length).toBe(1);
    expect(worst).toBeLessThanOrEqual(250);
    const at = (t: string) => { const e = all.find((q) => q.type === t); return e ? +(e.tick / 60).toFixed(1) : null; };
    rows.push({ seed, bridge: at('bridge.open'), cliff: at('cliff.open'), spawn: at('banana.spawn'), ready: at('balloon.ready'), end: +sim.time.toFixed(1), win: sim.winner === null ? '-' : sim.winner + 1, owner: sim.stats.ownerChanges, hits: sim.stats.hits, fire: all.filter((e) => e.type === 'weapon.fire').length, wpn: [1, 2, 3, 4, 5].map((k) => all.filter((e) => e.type === 'weapon.hit' && e.n === k).length).join('/'), pass: all.filter((e) => e.type === 'pass').length, cancel: sim.stats.boardCancels, falls: sim.stats.falls, npc: sim.stats.npcRescues, resc: sim.stats.rescues, still: +(stillMax / 60).toFixed(1) });
  }
  console.table(rows); writeFileSync(`/tmp/soak-${mode}.json`, JSON.stringify(rows));
  console.log(mode, '시간 초과', rows.filter((r) => r.win === '-').length, '/ 20');
});
