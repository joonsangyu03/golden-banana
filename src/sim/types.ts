export interface Cmd {
  mx: number; mz: number;   // 월드 기준 이동 벡터(길이 ≤ 1)
  aim: number;              // 바라보는 방향(yaw). forward = (sin, cos)
  jump: boolean; use: boolean; attack: boolean; grab: boolean; ping: boolean;
  item: boolean;            // 간식 쓰기
  emote: number;            // 0 없음, 1~4
}
export const IDLE: Cmd = { mx: 0, mz: 0, aim: Math.PI, jump: false, use: false, attack: false, grab: false, ping: false, item: false, emote: 0 };

export type UseKind = 'board' | 'rescue' | 'handle' | 'pulley' | 'pickup' | 'coconut' | 'weapon';
export interface UseTarget { kind: UseKind; a: number; b: number }

export type BananaState = 'LOCKED' | 'FREE' | 'HELD' | 'AIRBORNE' | 'BOARDING' | 'ENDED';
export type CharId = 'PINK' | 'MINT' | 'AQUA';
export type Zone = 'beach' | 'cliff' | 'plaza';

export interface Player {
  slot: number; char: CharId;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number;
  grounded: boolean; airTicks: number; coyote: number; jumpBuf: number;
  roll: number; kx: number; kz: number; knock: number; knock0: number; // 구르기와 밀림
  immune: number;
  pushCd: number; windup: number;
  grabCd: number; grabbing: number; grabTicks: number;                 // grabbing = 대상 슬롯 또는 -1
  grabbedBy: number; escape: number;
  hang: number; hangUsed: boolean; hx: number; hz: number; hnx: number; hnz: number; hy: number;
  dead: number; protect: number;
  use: UseTarget | null; useTicks: number; pickBuf: number;
  zone: Zone; coconut: number;
  pingCd: number; throwAnim: number;
  weapon: number; ammo: number; wcd: number; swing: number; daze: number; dazeT: number;
  item: number; boost: number; bubble: number; emote: number; emoteT: number;
}

export interface Banana {
  state: BananaState; owner: number | null;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  boardTicks: number; air: number; returning: number; rx: number; rz: number;
  lastOwner: number | null; lock: number; pass: boolean;
}
export interface Coconut { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: number; air: boolean; gone: boolean }

export interface Snack { spot: number; kind: number; cd: number }         // cd>0이면 아직 비어 있다
export interface Peel { x: number; y: number; z: number; owner: number; age: number }
export interface Nut { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: number; life: number }
export interface Crate { spot: number; kind: number; cd: number }
export interface Shot { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: number; kind: number; life: number }
export type MoodType = '' | 'float' | 'slip' | 'gust';
/** 결과 화면 칭호용 개인 기록 */
export interface Tally { hits: number; falls: number; saves: number; picks: number; hold: number; slips: number; snacks: number; hurt: number }

export type EventType =
  | 'round.start' | 'rope.wait' | 'rope.lock' | 'bridge.open' | 'pulley.turn' | 'cliff.open' | 'door.open'
  | 'rescue.ok' | 'npc.arrive' | 'foot.jump' | 'foot.land' | 'body.hit' | 'push.miss' | 'push.start' | 'grab.start' | 'grab.end' | 'grab.throw'
  | 'hang.start' | 'fall' | 'respawn'
  | 'banana.spawn' | 'banana.pick' | 'banana.drop' | 'banana.throw' | 'banana.land' | 'banana.return' | 'banana.returned'
  | 'floor.warn' | 'floor.collapse' | 'balloon.ready' | 'board.start' | 'board.cancel' | 'round.win' | 'round.fail'
  | 'ping' | 'coconut.pick' | 'coconut.throw' | 'coconut.land' | 'target.hit'
  | 'snack.pick' | 'snack.use' | 'slip' | 'bubble.pop' | 'nut.hit' | 'pad.bounce' | 'weapon.pick' | 'weapon.fire' | 'weapon.empty' | 'weapon.hit' | 'boom' | 'pass' | 'mood.start' | 'mood.end' | 'emote';
export interface SimEvent {
  id: number; roundId: number; tick: number; type: EventType;
  slot?: number; other?: number; x?: number; y?: number; z?: number; info?: string; n?: number;
}

export interface Stats {
  firstCoopTick: number | null; rescues: number; npcRescues: number; ownerChanges: number;
  boardCancels: number; pushes: number; hits: number; falls: number; targets: number;
}
