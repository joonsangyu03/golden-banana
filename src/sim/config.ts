// CLAUDE.md §2~§5의 수치를 한 곳에 모은다. 단위는 m, 초. 시간은 틱(60Hz)으로 환산해 쓴다.
export const HZ = 60;
export const DT = 1 / HZ;
export const sec = (s: number) => Math.round(s * HZ);

export const T = {
  countdown: sec(3),
  highlightRopes: sec(90),
  botPriority: sec(150),
  bananaWait: sec(30),    // 광장이 열린 뒤 바나나가 나오기까지
  bananaLatest: sec(110), // 광장이 늦게 열려도 이 시각이 지났으면 바로 나온다
  rescueNpc: sec(270),
  balloonWait: sec(30),   // 바나나가 나온 뒤 열기구에 탈 수 있기까지
  boardingP0: sec(300),   // 결말 검증용 시작점(P0)만 고정 시각을 쓴다
  collapseOuter: sec(330),
  collapseSouth: sec(360),
  limit: sec(390),
  collapseBeachAfterSpawn: sec(10),
  collapseCliffAfterSpawn: sec(20),
  floorWarn: sec(5),
};

export const MOVE = {
  speed: 5.6, carrySpeed: 4.2, accel: 70, airAccel: 32,
  gravity: 30, jumpHeight: 1.2, coyote: sec(0.10), jumpBuffer: sec(0.12),
  height: 1.35, radius: 0.32, step: 0.15, snap: 0.3,
};

export const HIT = {
  pushRange: 1.5, pushWindup: sec(0.15), pushDistance: 2, pushCooldown: sec(1.5),
  arcCos: Math.cos((50 * Math.PI) / 180),
  grabRange: 1.2, grabMax: sec(1.2), grabGap: 0.9, grabCooldown: sec(2), grabEscape: sec(0.4), throwDistance: 3,
  roll: sec(0.45), immune: sec(1.25),
};

export const COOP = {
  ropeHold: sec(2), pulleyTotal: sec(12), handleRange: 1.35, plateHold: sec(2), plateRadius: 0.75,
  hang: sec(3), rescueRange: 1.6, rescueHold: sec(0.6),
  npcMove: sec(1),
};

export const BANANA = {
  pickRange: 1.25, throwDistance: 6, dropDistance: 1.5, gravity: 20,
  selfLock: sec(0.5), airStall: sec(3), returnDelay: sec(1), pickBuffer: sec(0.12),
};

/** 탑승 원. 바나나를 들고 원 안에 서 있으면 저절로 타고, 놓치거나 나가도 탄 만큼은 남는다. 마지막 1분에는 두 배로 빨리 탄다 */
export const BOARD = { x: 0, z: -43, radius: 3, hold: sec(4), rush: sec(60) };

export const LIFE = { respawn: sec(2), protect: sec(1.5), killY: -3 };
/** 재미 요소. 간식은 한 번에 하나만 들고, 바나나 소지자는 쓰지 못한다 */
export const ITEM = { none: 0, chili: 1, peel: 2, nut: 3, bubble: 4 } as const;
export const SNACK = {
  range: 0.85, respawn: sec(11), boost: sec(3.5), boostSpeed: 1.42, bubble: sec(6), peelLife: sec(22), peelArm: sec(0.6), peelRange: 0.55, slipDistance: 2.4,
  nutSpeed: 15, nutGravity: 7, nutLife: sec(1.4), nutRange: 0.6, nutKnock: 1.8,
};
/** 무기. 상자에서 줍고, 탄을 다 쓰면 사라진다. 체력은 없고 맞으면 구르며 바나나를 놓친다 */
export const WEAPON = { none: 0, gun: 1, bazooka: 2, sword: 3, bomb: 4, sling: 5 } as const;
export interface WeaponSpec { ammo: number; cd: number; auto: boolean; speed: number; gravity: number; up: number; life: number; knock: number; radius: number; reach: number }
export const ARMS: WeaponSpec[] = [
  { ammo: 0, cd: 0, auto: false, speed: 0, gravity: 0, up: 0, life: 0, knock: 0, radius: 0, reach: 0 },
  { ammo: 12, cd: sec(0.22), auto: true, speed: 26, gravity: 0, up: 0, life: sec(0.75), knock: 1.6, radius: 0.5, reach: 17 },   // 딱총: 3발 맞으면 넘어진다
  { ammo: 2, cd: sec(1.1), auto: false, speed: 14, gravity: 1.2, up: 0.5, life: sec(1.6), knock: 3.4, radius: 2.5, reach: 16 },  // 코코넛 바주카: 폭발
  { ammo: 6, cd: sec(0.55), auto: false, speed: 0, gravity: 0, up: 0, life: 0, knock: 2.6, radius: 2.2, reach: 2.2 },           // 해적 칼: 앞쪽을 넓게 벤다
  { ammo: 2, cd: sec(0.9), auto: false, speed: 8.5, gravity: 16, up: 6, life: sec(1.35), knock: 3.2, radius: 2.8, reach: 9 },    // 수박 폭탄: 튕기다가 터진다
  { ammo: 3, cd: sec(1.2), auto: false, speed: 44, gravity: 0, up: 0, life: sec(0.75), knock: 2.2, radius: 0.42, reach: 30 },    // 저격 새총: 멀리서 한 방
];
export const FIGHT = { pick: 0.95, respawn: sec(13), daze: 3, dazeLife: sec(2.5), dazeSlow: 0.1, windup: sec(0.1), swordCos: Math.cos((70 * Math.PI) / 180), blastJump: 10.5, height: 0.9 };
/** 경기 방식. half는 한 팀 인원이고, 앞 번호 절반이 노을팀 나머지가 파도팀이다 */
export const MODES = { solo: { size: 6, half: 0 }, duo: { size: 4, half: 2 }, trio: { size: 6, half: 3 } } as const;
export type GameMode = keyof typeof MODES;
export const isMode = (m: unknown): m is GameMode => typeof m === 'string' && Object.hasOwn(MODES, m);
export const teamOf = (slot: number, mode: GameMode) => (slot < MODES[mode].half ? 0 : 1);
/** 팀전 탑승 시간. 팀이 함께 쌓고, 우리 편이 원에 함께 있으면 두 배로 빠르다(2대2 7초, 3대3 6초). 봇 60판에서 승자 없는 판 0, 문이 열린 뒤 평균 10~20초에 끝나도록 맞췄다 */
export const TEAM = { catchRange: 0.95, boardHold: { solo: sec(4), duo: sec(14), trio: sec(12) } };
export const PAD = { radius: 0.8, height: 3.3 };
/** 섬의 변덕: 바나나가 나온 뒤 정해진 때에 10초씩 */
export const MOOD = { at: [sec(35), sec(85), sec(140), sec(190)], life: sec(10), floatGravity: 0.42, slipAccel: 0.1, gust: 1.9 };
export const EMOTE = { life: sec(2.2), cooldown: sec(0.8), count: 4 };
export const PING = { life: sec(3), cooldown: sec(2) };
export const RESULT_SECONDS = 8;
