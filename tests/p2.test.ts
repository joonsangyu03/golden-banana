import { describe, expect, test } from 'vitest';
import { GameAudio } from '../src/audio/audio';
import { Match } from '../src/bots/match';
import { CHARS } from '../src/sim/sim';
import type { SimEvent } from '../src/sim/types';
import { badge, arrow } from '../src/ui/hud';

const vol = { Master: 1, Music: 1, Ambience: 1, SFX: 1, Voice: 1, UI: 1, mute: false };
describe('P2 · 사운드 이벤트(무음 어댑터)와 가독성', () => {
  test('한 판의 이벤트가 모두 이어지고, 같은 이벤트는 한 번만 기록되며, 끝나면 버너가 꺼진다', () => {
    for (const seed of [2, 9, 10]) {
      const m = new Match({ seed }), a = new GameAudio(vol), ids = new Map<string, number>(), all: SimEvent[] = []; let pick = 0, last = 0;
      while (!m.sim.ended) { const ev = m.step(); all.push(...ev); for (const e of ev) { a.onEvent(e, CHARS); a.onEvent(e, CHARS); } for (const l of a.log.splice(0)) ids.set(l.id, (ids.get(l.id) ?? 0) + 1); expect(a.burnerOn).toBe(m.sim.banana.state === 'BOARDING'); }
      last = all.filter((e) => e.type.startsWith('round.') && e.type !== 'round.start').length; pick = all.filter((e) => e.type === 'banana.pick').length;
      expect(last).toBe(1); expect(ids.get('banana.pick')).toBe(pick); expect(ids.get('banana.spawn')).toBe(1); expect(a.burnerOn).toBe(false);
      for (const id of ['rope.lock', 'banana.pick', 'banana.drop', 'floor.warn', 'balloon.ready', 'board.start']) expect(ids.has(id), id).toBe(true);
    }
  });
  test('이벤트 id는 경기 안에서 겹치지 않는다', () => { const m = new Match({ seed: 5, roundId: 4 }), s = new Set<string>(); let n = 0; while (!m.sim.ended) for (const e of m.step()) { s.add(e.roundId + ':' + e.id); n++; } expect(s.size).toBe(n); });
  test('번호 1~6은 서로 다른 도형 배지', () => { const shapes = [0, 1, 2, 3, 4, 5].map((i) => badge(i, 'PINK').replace(/<text.*<\/text>/, '')); expect(new Set(shapes).size).toBe(6); });
  test('방향 자막 화살표', () => { expect([0, Math.PI / 2, Math.PI, -Math.PI / 2].map(arrow)).toEqual(['↑', '→', '↓', '←']); });
});
