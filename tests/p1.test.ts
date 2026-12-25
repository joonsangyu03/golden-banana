import { describe, expect, test } from 'vitest';
import { Rig } from './helpers';
import { Match } from '../src/bots/match';
import { BotBrain, BotController } from '../src/bots/bot';
import { T } from '../src/sim/config';
import { IDLE, type SimEvent } from '../src/sim/types';

const N = Math.PI, use = { use: true };
const handle = (r: Rig, slot: number, rope: number, k: number) => r.put(slot, [-9, 0, 9][rope] + (k ? 1.5 : -1.5), 26.7, N);

describe('P1 · 협력 구간', () => {
  test('카운트다운 3초 동안 입력이 잠긴다', () => { const r = new Rig(); r.set(0, { mz: -1 }).run(179); expect(r.sim.tick).toBe(0); expect(r.p[0].z).toBeGreaterThan(33); });

  test('한 명이 두 손잡이를 왕복하면 고정되지 않고, 두 명이 2초 유지하면 한 번만 고정', () => {
    const r = new Rig().start();
    for (let i = 0; i < 12; i++) { handle(r, 0, 0, i % 2).set(0, use).run(110).set(0, { use: false }).run(2); }
    expect(r.sim.ropes[0].locked).toBe(false);
    handle(r, 0, 0, 0); handle(r, 1, 0, 1); r.set(0, use).set(1, use).run(119); expect(r.sim.ropes[0].locked).toBe(false); r.run(200); expect(r.sim.ropes[0].locked).toBe(true); expect(r.n('rope.lock')).toBe(1);
  });

  test('세 줄 완료 → 다리, 도르래는 양쪽 동시 시간만 12초 누적', () => {
    const r = new Rig().start();
    for (let k = 0; k < 6; k++) handle(r, k, k >> 1, k & 1).set(k, use);
    r.run(125); expect(r.sim.bridgeOpen).toBe(true); expect(r.n('bridge.open')).toBe(1);
    r.c.forEach((c) => (c.use = false)); r.run(1);
    r.put(0, -10, 5, N).put(1, 10, 5, N).set(0, use).run(300); expect(r.sim.pulley.ticks).toBe(0);
    r.set(1, use).run(400); const t = r.sim.pulley.ticks; expect(t).toBeGreaterThan(395); r.set(1, { use: false }).run(100); expect(r.sim.pulley.ticks).toBe(t);
    r.set(1, use).run(330); expect(r.sim.pulley.done).toBe(true); expect(r.b.state).toBe('LOCKED');
    r.c.forEach((c) => (c.use = false)); r.until(() => r.b.state === 'FREE', 12000); expect(r.sim.tick).toBe(r.sim.cliffTick + T.bananaWait); expect(r.n('banana.spawn')).toBe(1);
  });

  test('광장이 늦게 열리면 기다리지 않고 바로 나온다', () => { const r = new Rig().start(); r.sim.ropes.forEach((q) => (q.locked = true)); r.sim.bridgeOpen = true; r.sim.tick = 200 * 60; r.sim.pulley.ticks = 719; r.put(0, -10, 5, N).put(1, 10, 5, N).set(0, use).set(1, use).run(4); expect(r.sim.pulley.done).toBe(true); expect(r.b.state).toBe('FREE'); });
  test('다리를 실제로 걸어 올라간다', () => {
    const r = new Rig().start(); r.sim.ropes.forEach((q) => (q.locked = true)); r.sim.bridgeOpen = true; r.sim.world.setActive('ramp', true); r.sim.world.setActive('gateBridge', false);
    r.put(0, 0, 25).set(0, { mz: -1 }).run(230); expect(r.p[0].y).toBeCloseTo(2, 5); expect(r.p[0].z).toBeLessThan(8);
  });

  test('바나나 전에는 밀기·잡기가 잠긴다', () => { const r = new Rig().start(); r.put(0, 0, 32).put(1, 0, 31).set(0, { attack: true, aim: N }).run(20).set(0, { attack: false, grab: true }).run(20); expect(r.n('body.hit') + r.n('grab.start')).toBe(0); });

  test('지름길 문: 두 명이 발판 두 곳을 2초', () => {
    const r = new Rig().start(); r.put(0, -1.5, -7).put(1, 1.5, -7).run(119); expect(r.sim.doors[1].open).toBe(false); r.run(3); expect(r.sim.doors[1].open).toBe(true); expect(r.sim.world.byId.get('doorC')!.active).toBe(false);
  });
});

describe('P1 · 구조, 잡기, 추락', () => {
  test('가장자리를 3초 붙잡고, 동료가 0.6초 E를 유지하면 구조된다', () => {
    const r = new Rig({ scenario: 'p0' }).clear(0, 1); r.put(0, 0, -49.2).put(1, 0, -47.6).set(0, { mz: -1 }); r.until(() => r.p[0].hang > 0); r.set(0, { mz: 0 });
    r.sim.world.setActive('basket', false); r.put(1, 0, -49, N).set(1, use).run(37); expect(r.n('rescue.ok')).toBe(1); r.run(60); expect(r.p[0].y).toBeCloseTo(2); expect(r.p[0].hang).toBe(0); expect(r.sim.stats.falls).toBe(0);
    const q = new Rig({ scenario: 'p0' }).clear(0); q.put(0, 5, -49.2).set(0, { mz: -1 }); q.until(() => q.p[0].hang > 0); q.set(0, { mz: 0 }); const t = q.until(() => q.p[0].hang === 0); expect(t).toBe(180);
    q.until(() => q.n('fall') === 1); const d = q.until(() => q.n('respawn') === 1); expect(d).toBe(120); expect(q.p[0].protect).toBeGreaterThan(80); expect(q.p[0].y).toBe(2);
  });

  test('잡기: 최대 1.2초, 0.9m로 당기고, 소유권은 그대로', () => {
    const r = new Rig({ scenario: 'p0' }).clear(0, 1); r.put(0, 0, -36, N).put(1, 0, -37.15).give(1).set(0, { grab: true, aim: N }).run(20);
    expect(r.p[1].grabbedBy).toBe(0); expect(Math.hypot(r.p[0].x - r.p[1].x, r.p[0].z - r.p[1].z)).toBeLessThan(0.95); expect(r.b.owner).toBe(1);
    r.run(55); expect(r.p[1].grabbedBy).toBe(-1); expect(r.p[0].grabCd).toBeGreaterThan(100); expect(r.b.owner).toBe(1);
  });
  test('잡힌 쪽은 점프 1회로 0.4초 뒤 풀려난다', () => { const r = new Rig({ scenario: 'p0' }).clear(0, 1); r.put(0, 0, -36, N).put(1, 0, -37.1).set(0, { grab: true, aim: N }).run(5).set(1, { jump: true }); const t = r.until(() => r.p[1].grabbedBy < 0); expect(t).toBeGreaterThanOrEqual(23); expect(t).toBeLessThanOrEqual(26); });
  test('잡아 던지면 약 3m 날아가며 바나나를 놓친다', () => {
    const r = new Rig({ scenario: 'p0' }).clear(0, 1); r.put(0, 0, -36, N).put(1, 0, -37).give(1).set(0, { grab: true, aim: N }).run(5); const z = r.p[1].z; r.set(0, { attack: true }).run(40);
    expect(z - r.p[1].z).toBeGreaterThan(2.7); expect(z - r.p[1].z).toBeLessThan(3.2); expect(r.n('banana.drop')).toBe(1);
  });
  test('잡히면 탑승은 취소되지만 바나나는 유지', () => { const r = new Rig({ scenario: 'p0' }).clear(0, 1); r.until(() => r.sim.balloonReady); r.put(0, 0, -43).give(0).put(1, 0, -42, N).set(0, use).run(30).set(1, { grab: true, aim: N }).run(2); expect(r.b.state).toBe('HELD'); expect(r.b.owner).toBe(0); expect(r.n('board.cancel')).toBe(1); });
  test('피격 뒤 1.25초 면역', () => { const r = new Rig({ scenario: 'p0' }).clear(0, 1, 2); r.put(0, 0, -36, N).put(1, 0, -37).set(0, { attack: true, aim: N }).run(12); expect(r.p[1].immune).toBeGreaterThan(90); r.put(2, r.p[1].x, r.p[1].z + 1, N).set(2, { attack: true, aim: N }).run(12); expect(r.n('body.hit')).toBe(1); });
  test('밀려도 벽을 뚫지 않는다', () => { const r = new Rig({ scenario: 'p0' }).clear(0, 1); r.put(1, -6, -28, 0).put(0, -6, -29.1, 0).set(0, { attack: true, aim: 0 }).run(60); expect(r.p[1].z).toBeLessThan(-27.5 - 0.31); });
});

describe('P1 · 바나나 복귀와 붕괴', () => {
  test('소지자와 발판이 함께 추락: 예고 후 유효 지점에 바나나 한 개, 소지자는 빈손', () => {
    const r = new Rig({ scenario: 'p0' }).clear(0); r.put(0, 16.5, -20).give(0); r.sim.tick = 330 * 60 - 330; r.sim.balloonReady = true;
    r.until(() => r.n('floor.collapse') === 1); expect(r.n('floor.warn')).toBe(1); r.until(() => r.n('banana.return') === 1); expect(r.sim.canPick(r.p[0])).toBe(false);
    const t = r.until(() => r.n('banana.returned') === 1); expect(t).toBe(60); expect(r.b.state).toBe('FREE'); expect(r.sim.world.validGround(r.b)).toBe(true); r.until(() => r.n('respawn') === 1); expect(r.b.owner).toBeNull();
  });
  test('바나나가 바다에 빠지면 돌아온다', () => { const r = new Rig({ scenario: 'p0' }).clear(0); r.put(0, 10.5, -46, Math.PI / 2).give(0).set(0, { attack: true, aim: Math.PI / 2 }); r.until(() => r.n('banana.returned') === 1); expect(r.b.state).toBe('FREE'); });
  test('360초 이후에도 안전 지점은 남는다', () => { const r = new Rig({ scenario: 'p0' }).clear(); r.run(66 * 60); const w = r.sim.world; expect(w.gone.has('south') && w.gone.has('outer')).toBe(true); for (const q of [{ x: 0, z: -43 }, { x: 0, z: -18 }, { x: -11, z: -13.5 }]) expect(w.validGround(q)).toBe(true); });

  test('모두 가만히 있어도 길이 열리고 시간 초과로 끝난다', () => {
    const r = new Rig().start(); r.until(() => r.sim.ended, 24000); const at = (t: string) => r.ev.find((e) => e.type === t)!.tick / 60;
    expect(at('bridge.open')).toBeGreaterThan(270); expect(at('cliff.open')).toBeLessThanOrEqual(295); expect(r.sim.stats.npcRescues).toBe(4); expect(r.sim.winner).toBeNull(); expect(r.n('round.fail')).toBe(1); expect(r.p.every((p) => p.y >= 1.9 || p.dead > 0 || p.hang > 0)).toBe(true);
  });
});

describe('P1 · 봇', () => {
  test('가만히 있는 사람 1 + 봇 5도 끝까지 진행', () => { const m = new Match({ seed: 3 }, new Map([[0, { kind: 'human', cmd: () => IDLE }]])); const ev: SimEvent[] = []; while (!m.sim.ended) ev.push(...m.step()); expect(ev.find((e) => e.type === 'banana.spawn')!.tick).toBe(m.sim.cliffTick + T.bananaWait); expect(m.sim.stats.npcRescues).toBe(0); });
  test('사람이 줄을 잡으면 맞은편을 먼저 채운다', () => {
    const m = new Match({ seed: 3 }, new Map([[0, { kind: 'human', cmd: () => ({ ...IDLE, use: m.sim.tick > 5 }) }]])); for (let i = 0; i < 181; i++) m.step();
    Object.assign(m.sim.players[0], { x: 7.5, z: 26.7, y: 0, yaw: N }); let t = 0; while (!m.sim.ropes[2].locked && t++ < 900) m.step(); expect(t).toBeLessThan(480);
  });
  test('첫 핑 후 1초 안에 봇 한 명이 응답', () => {
    const m = new Match({ seed: 4 }, new Map([[0, { kind: 'human', cmd: () => ({ ...IDLE, ping: m.sim.tick === 30 }) }]])); while (m.sim.tick < 92) m.step();
    expect(m.brain.acks.length).toBe(1); const bot = m.controllers[m.brain.acks[0].slot] as unknown as { goal: { tag: string } }; expect(bot.goal.tag).toBe('ping');
  });
  test('연결이 끊긴 슬롯은 봇이 이어받고 소유권은 그대로', () => { const m = new Match({ seed: 4, scenario: 'p0' }, new Map([[0, { kind: 'human', cmd: () => IDLE }]])); m.sim.banana.state = 'HELD'; m.sim.banana.owner = 0; m.replace(0); expect(m.controllers[0]).toBeInstanceOf(BotController); expect(m.brain).toBeInstanceOf(BotBrain); m.step(); expect(m.sim.banana.owner).toBe(0); });
});
