import { describe, expect, test } from 'vitest';
import { Rig } from './helpers';
import { Match } from '../src/bots/match';
import { replay } from '../src/sim/sim';

const N = Math.PI; // 북쪽(-Z)
const p0 = () => new Rig({ scenario: 'p0' });

describe('P0 · 결말 검증', () => {
  test('시작 상태: t=295, 장치 완료, 바나나 FREE, 6슬롯', () => {
    const r = p0(); expect(r.sim.time).toBeCloseTo(295); expect(r.b.state).toBe('FREE'); expect(r.p.length).toBe(6); expect(r.sim.pulley.done && r.sim.bridgeOpen).toBe(true);
  });

  test('이동 → 줍기 → 밀어 떨어뜨리기 → 재획득 → 탑승 취소 → 단독 승리', () => {
    const r = p0().clear(0, 1); r.put(0, 0, -14).put(1, 0, -10);
    r.set(0, { mz: -1, aim: N }); r.until(() => r.sim.canPick(r.p[0])); r.set(0, { mz: 0, use: true }).run(1);
    expect(r.b.owner).toBe(0); r.set(0, { use: false });
    r.put(1, r.p[0].x, r.p[0].z + 1.1, N).set(1, { attack: true, aim: N }).run(12); r.set(1, { attack: false });
    expect(r.b.state).toBe('AIRBORNE'); expect(r.p[0].roll).toBeGreaterThan(0); expect(r.n('banana.drop')).toBe(1);
    r.until(() => r.b.state === 'FREE'); r.put(1, r.b.x, r.b.z + 0.8).set(1, { use: true }).run(1); expect(r.b.owner).toBe(1); r.set(1, { use: false });
    r.put(1, 0, -43).until(() => r.sim.balloonReady); r.set(1, { use: true }).run(60); expect(r.b.state).toBe('BOARDING'); expect(r.b.boardTicks).toBeGreaterThan(55);
    r.set(1, { use: false }).run(1); expect(r.b.state).toBe('HELD'); expect(r.b.boardTicks).toBe(0); expect(r.n('board.cancel')).toBe(1);
    r.set(1, { use: true }).run(119); expect(r.sim.ended).toBe(false); r.run(2);
    expect(r.sim.ended).toBe(true); expect(r.sim.winner).toBe(1); expect(r.b.state).toBe('ENDED'); expect(r.n('round.win')).toBe(1);
    const h = r.sim.hash(); r.set(1, { mz: -1 }).run(60); expect(r.sim.hash()).toBe(h); expect(r.n('round.win')).toBe(1); // 종료 후 잠금
  });

  test('t<300에는 탑승할 수 없다', () => { const r = p0().clear(0); r.put(0, 0, -43).give(0).set(0, { use: true }).run(200); expect(r.b.state).toBe('HELD'); expect(r.sim.ended).toBe(false); });

  test('탑승 1.99초에 밀림 / 완료 틱에 피격: 승리하지 않고 드롭 한 번, 취소 한 번', () => {
    for (const hitAt of [119, 120]) {
      const r = p0().clear(0, 1); r.until(() => r.sim.balloonReady);
      r.put(0, 0, -43).give(0).put(1, 0, -41.9, N);
      r.set(0, { use: true });
      for (let k = 1; k <= hitAt; k++) { if (k === hitAt - 8) r.set(1, { attack: true, aim: N }); r.run(1); }
      expect(r.n('body.hit')).toBe(1); expect(r.sim.ended).toBe(false); expect(r.n('banana.drop')).toBe(1); expect(r.n('board.cancel')).toBe(1); expect(r.b.boardTicks).toBe(0);
    }
  });

  test('탑승 중 390초 도달: 승자 없음, 결과 이벤트 하나', () => {
    const r = p0().clear(0); r.put(0, 0, -43).give(0); r.sim.tick = 390 * 60 - 120; r.sim.balloonReady = true;
    r.set(0, { use: true }).run(119); expect(r.b.state).toBe('BOARDING'); r.run(5);
    expect(r.sim.ended).toBe(true); expect(r.sim.winner).toBeNull(); expect(r.n('round.fail')).toBe(1); expect(r.n('round.win')).toBe(0);
  });

  test('두 명이 같은 틱에 줍기: 소유자 1명, 획득음 1회, 재현 가능', () => {
    const go = (seed: number) => { const r = new Rig({ scenario: 'p0', seed }).clear(2, 4); r.put(2, -1, -18, Math.PI / 2).put(4, 1, -18, -Math.PI / 2); r.set(2, { use: true }).set(4, { use: true }).run(3); expect(r.n('banana.pick')).toBe(1); return r.b.owner; };
    const a = [1, 2, 3, 4, 5, 6, 7, 8].map(go); expect([1, 2, 3, 4, 5, 6, 7, 8].map(go)).toEqual(a); expect(new Set(a).size).toBe(2);
  });

  test('평지 10초 직진: 일반 56m, 소지 42m', () => {
    for (const [hold, want] of [[false, 56], [true, 42]] as const) {
      const r = p0().clear(0); let sum = 0; r.put(0, 0, -30); if (hold) r.give(0);
      r.set(0, { mx: 1 }); // 짧은 구간을 이어 붙여 10초를 잰다
      for (let i = 0; i < 600; i++) { const x = r.p[0].x; r.run(1); sum += r.p[0].x - x; if (r.p[0].x > 5) r.p[0].x = -5; }
      expect(Math.abs(sum - want)).toBeLessThan(0.6);
    }
  });

  test('점프 높이 1.2m, 밀림 약 2m, 투척 6m, 피격 낙하 1.5m', () => {
    const r = p0().clear(0, 1); r.put(0, 0, -36).set(0, { jump: true }); let top = 0; for (let i = 0; i < 40; i++) { r.run(1); top = Math.max(top, r.p[0].y - 2); }
    expect(top).toBeCloseTo(1.2, 1); r.set(0, { jump: false });
    r.put(0, 0, -36, N).give(0).set(0, { attack: true, aim: N }).run(1); const z0 = r.p[0].z; r.until(() => r.b.state === 'FREE'); expect(z0 - r.b.z).toBeGreaterThan(5.7); expect(z0 - r.b.z).toBeLessThan(6.3);
    const q = p0().clear(0, 1); q.put(0, 0, -37).give(0).put(1, 0, -35.8, N).set(1, { attack: true, aim: N }); q.until(() => q.b.state === 'FREE'); q.run(20);
    expect(Math.abs(q.p[0].z + 39)).toBeLessThan(0.15); expect(-37 - q.b.z).toBeGreaterThan(1.3); expect(-37 - q.b.z).toBeLessThan(1.7);
  });

  test('직전 소지자는 착지 후 0.5초간 다시 줍지 못한다', () => {
    const r = p0().clear(0); r.put(0, 0, -36, N).give(0).set(0, { attack: true, aim: N }); r.until(() => r.b.state === 'FREE'); r.put(0, r.b.x, r.b.z); expect(r.sim.canPick(r.p[0])).toBe(false); r.run(31); expect(r.sim.canPick(r.p[0])).toBe(true);
  });

  test('재시작 10회: 상태가 완전히 초기화된다', () => {
    let first = ''; for (let i = 0; i < 10; i++) { const m = new Match({ seed: 5, scenario: 'p0' }); expect(m.sim.world.gone.has('outer')).toBe(false); expect(m.sim.banana.owner).toBeNull(); for (let k = 0; k < 2600; k++) m.step(); first ||= m.sim.hash(); expect(m.sim.hash()).toBe(first); }
  });

  test('기록한 입력을 재생하면 같은 결과', () => {
    const m = new Match({ seed: 11, scenario: 'p0', record: true }); while (!m.sim.ended) m.step();
    const s = replay(m.sim.opt, m.sim.log, m.frame); expect(s.hash()).toBe(m.sim.hash()); expect(s.winner).toBe(m.sim.winner);
  });
});
