import { Simulation, type SimOptions } from '../sim/sim';
import { IDLE, type Cmd, type SimEvent } from '../sim/types';
import { BotBrain, BotController, type Controller } from './bot';

/** 슬롯마다 컨트롤러 하나. 사람과 봇은 같은 Cmd를 낸다 */
export class Match {
  sim: Simulation; brain: BotBrain; controllers: Controller[]; frame = 0; inputTimeline: Cmd[] = [];
  constructor(opt: SimOptions, humans: Map<number, Controller> = new Map(), idle: number[] = []) {
    this.sim = new Simulation(opt); this.brain = new BotBrain(this.sim, new Set(humans.keys()));
    this.controllers = Array.from({ length: 6 }, (_, i) => humans.get(i) ?? (idle.includes(i) ? { kind: 'bot' as const, cmd: () => IDLE } : new BotController(this.brain, i)));
  }
  /** 연결이 끊기면 그 자리에 봇을 앉힌다 */
  replace(slot: number, c?: Controller) { if (c?.kind === 'human') this.brain.humans.add(slot); else this.brain.humans.delete(slot); this.controllers[slot] = c ?? new BotController(this.brain, slot); }
  step(): SimEvent[] { this.sim.step(this.controllers.map((c, i) => c.cmd(this.sim, i))); this.frame++; const e = this.sim.drain(); if (e.length) this.brain.onEvents(e); return e; }
}
