import { describe, expect, test } from 'vitest';
import { Match } from '../src/bots/match';
import { Simulation } from '../src/sim/sim';
import { encodeSim, Reader, syncSim } from '../src/net/codec';
import { Room, cleanName, type Seat, type Sock } from '../src/net/room';
import { IDLE } from '../src/sim/types';

const sock = () => { const out: (string | Uint8Array)[] = []; return { out, send: (d: string | Uint8Array) => void out.push(d), close: () => {}, buffered: () => 0 } as Sock & { out: (string | Uint8Array)[] }; };
describe('P3 · 온라인', () => {
  test('스냅샷을 다른 시뮬레이션에 옮기면 상태가 같고, 이후 진행도 같다', () => {
    const m = new Match({ seed: 12 }), c = new Simulation({ seed: 12, roundId: 1 }); let size = 0;
    for (let k = 0; !m.sim.ended; k++) {
      m.step(); if (k % 900 !== 500) continue; const buf = encodeSim(m.sim, 0, 0); size = Math.max(size, buf.length); const r = new Reader(buf); r.u(); r.u(); syncSim(r, c);
      expect(c.world.solids.map((s) => s.active)).toEqual(m.sim.world.solids.map((s) => s.active)); expect(c.banana.state).toBe(m.sim.banana.state); expect(c.tick).toBe(m.sim.tick);
      // 같은 스냅샷에서 출발한 둘은 같은 입력에 같은 결과를 낸다
      const d = new Simulation({ seed: 12, roundId: 1 }), r2 = new Reader(buf); r2.u(); r2.u(); syncSim(r2, d); for (let i = 0; i < 60; i++) { if (!i) c.events.length = d.events.length = 0; const cmds = m.sim.prev.map((q) => ({ ...q, jump: i % 20 === 0 })); c.step(cmds); d.step(cmds); } expect(c.hash()).toBe(d.hash()); expect(c.events.length).toBe(d.events.length);
      for (const p of c.players) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    }
    expect(size).toBeLessThan(1700);
  });
  test('서로 다른 두 클라이언트가 같은 승자와 아이템 상태를 본다', () => {
    const r = new Room('ABCDE', false), a = sock(), b = sock(); const sa = r.join(a, '하나', '', 0) as Seat, sb = r.join(b, '둘', '', 4) as Seat; expect(sa.host).toBe(true); expect(sb.host).toBe(false); expect(sb.slot).toBe(4);
    r.onText(sb, { t: 'start' }); expect(r.phase).toBe('wait'); r.onText(sa, { t: 'start' }); expect(r.phase).toBe('play'); const end = { a: null as Simulation | null, b: null as Simulation | null };
    while (r.phase === 'play') r.tick(); for (const [k, s] of [['a', a], ['b', b]] as const) { const last = s.out.filter((x) => typeof x !== 'string').at(-1) as Uint8Array, c = new Simulation({ seed: 1 }), rd = new Reader(last); rd.u(); rd.u(); syncSim(rd, c); end[k] = c; const ev = s.out.filter((x) => typeof x === 'string').map((x) => JSON.parse(x as string)).filter((x) => x.t === 'ev').flatMap((x) => x.e); expect(ev.filter((e) => e.type === 'round.win' || e.type === 'round.fail').length).toBe(1); }
    expect(end.a!.ended).toBe(true); expect(end.a!.winner).toBe(end.b!.winner); expect(end.a!.hash()).toBe(end.b!.hash());
  });
  test('끊기면 봇이 맡고, 같은 토큰으로 돌아오면 같은 슬롯. 소유권은 그대로', () => {
    const r = new Room('ABCDE', false), a = sock(); const s = r.join(a, '하나', '', 2) as Seat; r.start(3); for (let i = 0; i < 300; i++) r.tick(); r.match!.sim.banana.owner = 2; r.match!.sim.banana.state = 'HELD';
    r.leave(s, false); expect(r.match!.controllers[2].kind).toBe('bot'); r.tick(); expect(r.match!.sim.banana.owner).toBe(2); const b = sock(), t = r.join(b, '하나', s.token, 5) as Seat; expect(t.slot).toBe(2); expect(r.match!.controllers[2].kind).toBe('human'); expect(r.match!.sim.banana.owner).toBe(2);
  });
  test('중복·지난 입력은 무시하고, 방장은 넘어간다', () => {
    const r = new Room('ABCDE', false), s = r.join(sock(), 'a', '', 0) as Seat, t = r.join(sock(), 'b', '', 0) as Seat; expect(t.slot).toBe(1); s.net.push(1, { ...IDLE, mx: 1 }); s.net.push(1, { ...IDLE, mx: -1 }); expect(s.net.queue.length).toBe(1); s.net.cmd(); s.net.push(1, { ...IDLE }); expect(s.net.queue.length).toBe(0); r.leave(s, true); expect(t.host).toBe(true);
  });
  test('이름에서 태그 문자를 지운다', () => { expect(cleanName('<b>안녕</b>')).toBe('b안녕/b'); expect(cleanName('   ')).toBe('원숭이'); expect(cleanName(3)).toBe('원숭이'); });
});
describe('방 목록과 이름', () => {
  test('팀전 방은 네 자리, 다섯째는 못 들어온다. 방장만 경기 방식을 바꾼다', () => {
    const mk = () => ({ send() {}, close() {}, buffered: () => 0 }), r = new Room('ABCDE', true, 'duo'), s = [0, 1, 2, 3].map((i) => r.join(mk(), 'p' + i, '', 5) as Seat); expect(s.map((q) => q.slot)).toEqual([0, 1, 2, 3]); expect(typeof r.join(mk(), 'x', '', 0)).toBe('string');
    r.onText(s[1], { t: 'mode', mode: 'solo' }); expect(r.mode).toBe('duo'); r.onText(s[0], { t: 'mode', mode: 'solo' }); expect(r.mode).toBe('solo'); const e = r.join(mk(), 'e', '', 5) as Seat; expect(e.slot).toBe(5); r.onText(s[0], { t: 'mode', mode: 'duo' }); expect(r.mode).toBe('solo'); r.leave(s[3], true); r.onText(s[0], { t: 'mode', mode: 'duo' }); expect(r.mode).toBe('duo'); expect(e.slot).toBe(3); r.start(5); expect(r.match!.sim.teams).toBe(true);
  });
  test('목록 한 줄에는 방장, 인원, 상태만 담고 토큰은 새지 않는다', () => { const mk = () => ({ send() {}, close() {}, buffered: () => 0 }); const r = new Room('ABCDE', true), s = r.join(mk(), '감독', '', 0) as Seat; r.join(mk(), '친구', '', 1); expect(r.card()).toEqual({ code: 'ABCDE', host: '감독', n: 2, cap: 6, mode: 'solo', full: false, play: false }); expect(JSON.stringify(r.card())).not.toContain(s.token); r.start(1); expect(r.card().play).toBe(true); });
  test('방 안에서 이름을 바꾸고, 빈 이름과 태그는 막는다', () => { const r = new Room('ABCDE', true), s = r.join({ send() {}, close() {}, buffered: () => 0 }, 'a', '', 0) as Seat; r.onText(s, { t: 'name', name: '<b>새이름' }); expect(s.name).toBe('b새이름'); r.onText(s, { t: 'name', name: '  ' }); expect(s.name).toBe('b새이름'); });
  test('경기 중에 새로 들어오면 자리 정보가 경기 시작보다 먼저 간다', () => { const got: string[] = []; const r = new Room('ABCDE', true); r.join({ send() {}, close() {}, buffered: () => 0 }, 'a', '', 0); r.start(1); r.join({ send: (d) => { if (typeof d === 'string') got.push(JSON.parse(d).t); }, close() {}, buffered: () => 0 }, 'b', '', 1); expect(got.slice(0, 2)).toEqual(['room', 'begin']); });
});
