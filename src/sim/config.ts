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
  boardingOpen: sec(300),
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

export const BOARD = { x: 0, z: -43, radius: 2.2, hold: sec(2) };

export const LIFE = { respawn: sec(2), protect: sec(1.5), killY: -3 };
/** 재미 요소. 간식은 한 번에 하나만 들고, 바나나 소지자는 쓰지 못한다 */
export const ITEM = { none: 0, chili: 1, peel: 2, nut: 3, bubble: 4 } as const;
export const SNACK = {
  range: 0.85, respawn: sec(11), boost: sec(3.5), boostSpeed: 1.42, bubble: sec(6), peelLife: sec(22), peelArm: sec(0.6), peelRange: 0.55, slipDistance: 2.4,
  nutSpeed: 15, nutGravity: 7, nutLife: sec(1.4), nutRange: 0.6, nutKnock: 1.8,
};
export const PAD = { radius: 0.8, height: 3.3 };
/** 섬의 변덕: 바나나가 나온 뒤 정해진 때에 10초씩 */
export const MOOD = { at: [sec(35), sec(85), sec(140), sec(190)], life: sec(10), floatGravity: 0.42, slipAccel: 0.1, gust: 1.9 };
export const EMOTE = { life: sec(2.2), cooldown: sec(0.8), count: 4 };
export const PING = { life: sec(3), cooldown: sec(2) };
export const RESULT_SECONDS = 8;
