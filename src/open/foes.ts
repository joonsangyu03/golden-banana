/** 온의 기계들. 옛 마을을 지키던 것들의 모습을 빌려 만들었다는 설정이다. 판정만 다루고 화면은 모른다 */
import { EDEN, height, push } from './land';
import type { Foe, Trek } from './trek';
export type Kind = 'drone' | 'crab' | 'guard' | 'moth' | 'mantis' | 'shark' | 'jelly' | 'spider' | 'lantern' | 'totem' | 'haetae' | 'hermit' | 'crow' | 'eraser';
export interface Info { name: string; hp: number; loot: number; fly: number; r: number; speed: number; want: number; sight: number; wind: number; tall: number; where: string; desc: string; tip: string; elite?: boolean }
const I = (name: string, hp: number, loot: number, fly: number, r: number, speed: number, want: number, sight: number, wind: number, tall: number, where: string, desc: string, tip: string, elite = false): Info => ({ name, hp, loot, fly, r, speed, want, sight, wind, tall, where, desc, tip, elite });
/** 이름, 단단함, 고철, 떠 있는 높이, 몸 반지름, 걸음, 싸우는 거리, 눈길, 예비 동작, 키 */
export const KIND: Record<Kind, Info> = {
  drone: I('외눈 초롱', 3, 1, 1.7, 0.6, 3.7, 6.5, 11, 0.6, 0.95, '바깥 어디나', '밤길을 비추던 초롱. 이제는 깨어 있는 것을 비춘다.', '빛의 뒤쪽에서 다가가면 모른다'),
  crab: I('쓸이', 5, 2, 0, 0.6, 3.4, 5, 11, 0.6, 1.35, '녹슨 시장, 마른 바다', '골목을 쓸던 빗자루 게. 발소리도 먼지로 친다.', '몸을 낮추면 곧장 달려온다. 옆으로 구르기'),
  guard: I('돌하르 파수', 14, 5, 0, 1.1, 2.5, 2.6, 11, 0.95, 3.6, '기억탑 둘레', '마을 어귀에 서 있던 돌 할아버지. 두 주먹이 땅을 울린다.', '땅의 고리는 뛰어넘기'),
  moth: I('톱니나방', 1, 0, 1.5, 0.4, 5, 2.6, 13, 0.3, 0.7, '시장, 갈라진 들', '등불에 모이던 나방 떼. 부딪히면 스스로 부서진다.', '모였을 때 한 번에'),
  mantis: I('낫 사마귀', 7, 3, 0, 0.7, 4.5, 3.4, 12, 0.42, 2.5, '녹슨 시장', '벼를 베던 낫. 벨 것이 없어진 뒤로 그림자를 벤다.', '두 번 벤 다음이 빈틈'),
  shark: I('모래 상어', 8, 3, 0, 0.9, 6, 0, 15, 0.75, 1.6, '마른 바다', '바다가 멈춘 줄 모르고 아직 헤엄친다.', '지느러미가 멈추면 뛰기. 솟구친 뒤 2초가 빈틈'),
  jelly: I('해파리 등', 5, 2, 2.7, 0.7, 2.6, 0, 12, 0.9, 1.3, '마른 바다', '어부들이 물 위에 띄우던 등. 머리 위에서 번개를 떨군다.', '바로 밑에 서 있지 않기'),
  spider: I('전선 거미', 6, 2, 0, 0.7, 4.2, 7, 13, 0.5, 1.5, '데이터 무덤', '끊어진 전선을 잇던 거미. 이제는 걸음을 잇댄다.', '거미줄에 맞으면 느려진다. 구르면 풀린다'),
  lantern: I('상여 등지기', 7, 3, 0.35, 0.6, 2.4, 9, 15, 0.7, 2.6, '데이터 무덤', '이름들의 마지막 길을 비추던 등. 꺼지지 않는 불을 보낸다.', '불은 느리게 오래 쫓는다. 쳐서 끄거나 기둥 뒤로'),
  totem: I('기계 장승', 10, 3, 0, 0.7, 0, 18, 19, 1, 4, '갈라진 들', '길을 알려 주던 장승. 지금은 길을 막는다.', '줄이 굳으면 바로 옆으로'),
  haetae: I('고철 해태', 60, 12, 0, 1.3, 4.2, 3.4, 20, 0.8, 3, '녹슨 시장 동쪽', '불을 먹던 짐승. 시장의 불을 다 먹고도 배가 고프다.', '들이받다 벽에 박으면 멈춘다', true),
  hermit: I('등대 소라게', 66, 12, 0, 1.5, 2.2, 9, 22, 0.8, 4.6, '마른 바다 남쪽', '무너진 등대를 집으로 삼았다. 등불 대신 포탄을 쏜다.', '땅의 붉은 원에서 나오기', true),
  crow: I('서버 삼족오', 56, 12, 3.4, 1.1, 4.6, 8, 24, 0.9, 2.2, '데이터 무덤 북쪽', '해를 나르던 세 발 까마귀. 이름을 물어다 묻는다.', '내리꽂을 때 구르고, 앉은 틈에 치기', true),
  eraser: I('지우개', 8, 0, 0.3, 0.7, 3, 1.9, 30, 0.6, 2.7, '이름 없는 무덤', '얼굴이 없다. 얼굴을 지운 것이 저라서.', '팔을 크게 벌리면 물러서기'),
};
export const KINDS = Object.keys(KIND) as Kind[];
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** 모래 속이라 칠 수 없는가 */
export const hidden = (f: Foe) => f.kind === 'shark' && f.up <= 0 && f.st !== 'dead';

export function think(k: Trek, f: Foe, dt: number) {
  const I = KIND[f.kind], g = height(f.x, f.z); f.t += dt;
  if (f.st === 'dead') { if (!I.elite && f.zone < 4 && f.t > 70 && !k.calm(f) && dist(f, k) > 30) Object.assign(f, { st: 'idle', hp: f.max, x: f.hx, z: f.hz, t: 0, up: 0 }); return; }
  f.x += f.kx * dt; f.z += f.kz * dt; f.kx *= 1 - Math.min(1, dt * 6); f.kz *= 1 - Math.min(1, dt * 6); f.cd -= dt; f.up = Math.max(0, f.up - dt); f.slow = Math.max(0, f.slow - dt);
  const dive = f.kind === 'crow' && (f.st === 'dash' || f.up > 0 || f.stun > 0) ? 0.4 : I.fly, y = g + dive + (I.fly ? Math.sin(k.t * 1.7 + f.id) * 0.22 : 0); f.y += (y - f.y) * (I.fly ? Math.min(1, dt * (f.kind === 'crow' ? 5 : 9)) : 1);
  if (f.stun > 0) { f.stun -= dt; if (f.st === 'wind' || f.st === 'dash') f.st = 'chase'; return; }
  const q = k.lure ?? k, d = dist(f, q), to = Math.atan2(q.x - f.x, q.z - f.z), sl = f.slow > 0 ? 0.4 : 1, me = q === k, home = Math.hypot(f.hx - f.x, f.hz - f.z);
  const go = (a: number, v: number, turn = 5) => { f.yaw += wrap(a - f.yaw) * Math.min(1, dt * turn); f.x += Math.sin(f.yaw) * v * sl * dt; f.z += Math.cos(f.yaw) * v * sl * dt; }, face = (s = 7) => { f.yaw += wrap(to - f.yaw) * Math.min(1, dt * s); };
  if (k.calm(f)) { if (k.s.end !== 2 && f.kind !== 'totem') go(f.yaw + Math.sin(k.t * 0.3 + f.id) * 0.4 + (home > 8 ? wrap(Math.atan2(f.hx - f.x, f.hz - f.z) - f.yaw) : 0), 0.9, 1); push(f, 0.5); return; }
  const safe = k.dead > 0 || (I.elite ? Math.hypot(k.x - EDEN.x, k.z - EDEN.z) < EDEN.r : k.eden > 0.6), sees = !safe && (k.monkey ? d < 22 : d < 2.6 || (f.kind === 'shark' || f.zone === 5 ? d < I.sight : d < I.sight && Math.abs(wrap(to - f.yaw)) < 0.85));
  if (f.st === 'idle') {
    if (f.kind === 'totem') f.yaw = f.id * 1.7 + Math.sin(f.t * 0.4) * 1.5; else go(home > 7 ? Math.atan2(f.hx - f.x, f.hz - f.z) : f.yaw + Math.sin(f.t * 0.45 + f.id * 2) * 0.9, I.elite || f.kind === 'guard' ? 0.7 : f.kind === 'shark' ? 2.4 : 1.5, 1.4);
    if (sees) { f.st = 'alert'; f.t = 0; k.emit('spot', f.x, f.y + 1, f.z, I.elite ? 1 : 0, f.kind); }
  } else if (f.st === 'alert') { face(8); if (f.t > (I.elite ? 1 : 0.7)) { f.st = 'chase'; f.t = 0; f.cd = 0.4; } }
  else if (f.st === 'chase') {
    if (safe || d > (I.elite ? 36 : 27) || (home > (I.elite ? 32 : 46) && (!I.elite || d > 14))) { f.st = 'idle'; f.t = 0; f.up = 0; if (I.elite) f.hp = Math.min(f.max, f.hp + f.max * 0.3); return; }
    if (f.kind === 'shark') { if (f.up > 0) return; if (d > 1.5) go(to, I.speed, 6); if (f.cd <= 0 && d < 1.8) { f.st = 'wind'; f.t = 0; k.emit('wind', f.x, g, f.z, 0, f.kind); } }
    else if (f.kind === 'jelly') { if (d > 0.7) go(to, I.speed, 3); if (f.cd <= 0 && d < 1.7) wind(k, f); }
    else if (f.kind === 'totem') { const o = wrap(to - f.yaw); f.yaw += Math.sign(o) * Math.min(Math.abs(o), dt * 1.7 * sl); if (f.cd <= 0 && Math.abs(o) < 0.12 && d < I.want + 2) wind(k, f); }
    else {
      const w = I.want; if (d > w) go(to, I.speed); else if (I.fly && d < w - 2.5 && f.kind !== 'eraser' && (!I.elite || home < 13)) { f.x -= Math.sin(to) * 2.2 * sl * dt; f.z -= Math.cos(to) * 2.2 * sl * dt; face(8); } else { if (f.kind === 'mantis' || f.kind === 'moth') { const s = f.id % 2 ? 1 : -1; f.x += Math.cos(to) * s * 1.9 * dt; f.z -= Math.sin(to) * s * 1.9 * dt; } face(); }
      if (f.kind === 'lantern' && d < 3.2 && f.up <= 0) { f.up = 5; k.emit('poof', f.x, f.y + 1, f.z); const a = to + Math.PI + ((f.id % 3) - 1) * 0.8; f.x += Math.sin(a) * 7; f.z += Math.cos(a) * 7; push(f, 0.8); k.emit('poof', f.x, f.y + 1, f.z); }
      if (f.cd <= 0 && d < w + 2.5) wind(k, f);
    }
  } else if (f.st === 'wind') windup(k, f, dt, d, to, me);
  else if (f.st === 'dash') dash(k, f, dt, d, to, me);
  if (f.kind !== 'jelly' && f.kind !== 'crow') { const x = f.x, z = f.z; if (push(f, I.r) && f.kind === 'haetae' && f.st === 'dash' && Math.hypot(f.x - x, f.z - z) > 0.03) { f.st = 'chase'; f.stun = 1.9; f.cd = 0.6; k.emit('slam', f.x, f.y, f.z, 0); } }
}
function wind(k: Trek, f: Foe) { f.st = 'wind'; f.t = 0; f.hot = false; if (KIND[f.kind].elite) f.a = (f.a + 1) % 3; else f.a = 0; k.emit('wind', f.x, f.y + 0.8, f.z, KIND[f.kind].elite ? 1 : 0, f.kind); }
const back = (f: Foe, cd: number) => { f.st = 'chase'; f.t = 0; f.cd = cd; };
function windup(k: Trek, f: Foe, dt: number, d: number, to: number, me: boolean) {
  const I = KIND[f.kind], q = k.lure ?? k, lock = f.kind === 'totem' ? 0.55 : 9; if (f.kind !== 'shark' && f.t < lock) f.yaw += wrap(to - f.yaw) * Math.min(1, dt * (f.kind === 'totem' ? 9 : 4)); if (f.t < I.wind) return; f.t = 0;
  const lift = Math.max(-3, Math.min(3, ((q.y + 0.8 - f.y) / Math.max(1, d)) * 8.5));
  switch (f.kind) {
    case 'drone': k.shoot(f.x, f.y, f.z, f.yaw, 8.5, lift); back(f, 1.9); k.emit('zap', f.x, f.y, f.z); break;
    case 'crab': case 'moth': case 'mantis': f.st = 'dash'; break;
    case 'guard': k.rings.push({ x: f.x, z: f.z, r: 1, max: 9, hit: false }); k.emit('slam', f.x, f.y, f.z); back(f, 2.6); break;
    case 'shark': f.up = 2.5; back(f, 3.4); k.emit('burst', f.x, f.y, f.z); if (d < 2.1 && q.y < height(q.x, q.z) + 1.1) k.harm(me); break;
    case 'jelly': k.emit('volt', f.x, f.y, f.z); if (d < 2.3) k.harm(me); back(f, 2.6); break;
    case 'spider': if (f.a === 0) { k.shoot(f.x, f.y + 0.7, f.z, f.yaw, 11, 0.4, { web: true }); k.emit('web', f.x, f.y + 0.7, f.z); back(f, k.slow > 0 ? 0.5 : 1.7); if (k.slow > 0) f.st = 'dash'; } break;
    case 'lantern': for (let i = -1; i <= 1; i++) k.shoot(f.x + Math.cos(f.yaw) * i * 0.6, f.y + 1.5, f.z - Math.sin(f.yaw) * i * 0.6, f.yaw + i * 0.7, 4.6, 0.6, { home: true, t: 5 }); k.emit('wisp', f.x, f.y + 1.5, f.z); back(f, 3.8); break;
    case 'totem': f.st = 'dash'; k.emit('ray', f.x, f.y + 2.6, f.z, 0); break;
    case 'eraser': k.emit('erase', f.x + Math.sin(f.yaw) * 1.4, f.y + 1, f.z + Math.cos(f.yaw) * 1.4); if (d < 2.9 && Math.abs(wrap(to - f.yaw)) < 1.3 && k.harm(me)) k.veil = Math.max(0, k.veil - 22); back(f, 1.5); break;
    case 'haetae': if (f.a === 0) f.st = 'dash'; else if (f.a === 1) { k.rings.push({ x: f.x, z: f.z, r: 1, max: 13, hit: false }, { x: f.x, z: f.z, r: -4.5, max: 13, hit: false }); k.emit('slam', f.x, f.y, f.z, 1); back(f, 1.8); } else { for (let i = -3; i <= 3; i++) k.shoot(f.x + Math.sin(f.yaw) * 1.6, f.y + 1.6, f.z + Math.cos(f.yaw) * 1.6, f.yaw + i * 0.17, 9 - Math.abs(i) * 0.4, -1.1, { t: 1.8 }); k.emit('roar', f.x, f.y + 1.6, f.z); back(f, 1.6); } break;
    case 'hermit': if (f.a === 0) { for (let i = 0; i < 6; i++) { const a = i * 2.4 + f.id, r = i ? 1.6 + i * 0.75 : 0; k.things.push({ k: 'mortar', x: q.x + Math.cos(a) * r + (me ? k.vx * 0.5 : 0), y: 0, z: q.z + Math.sin(a) * r + (me ? k.vz * 0.5 : 0), t: -i * 0.16, d: 1.25, a: 0, r: 1.9, dmg: 1, mine: false, sx: f.x, sz: f.z }); } k.emit('mortar', f.x, f.y + 4, f.z); back(f, 2.4); } else if (f.a === 1) f.st = 'dash'; else { k.rings.push({ x: f.x, z: f.z, r: 1, max: 15, hit: false }); k.emit('slam', f.x, f.y, f.z, 1); back(f, 1.6); } break;
    case 'crow': if (f.a === 0) { f.st = 'dash'; f.tx = q.x; f.tz = q.z; } else if (f.a === 1) { for (let i = -4; i <= 4; i++) k.shoot(f.x, f.y, f.z, f.yaw + i * 0.15, 9.5, lift, {}); k.emit('caw', f.x, f.y, f.z); back(f, 1.5); } else { for (const o of k.foes.filter((m) => m.kind === 'moth' && m.zone === f.zone && m.st === 'dead').slice(0, 3)) Object.assign(o, { st: 'chase', hp: 1, x: f.x + Math.sin(o.id) * 2, z: f.z + Math.cos(o.id) * 2, y: f.y, t: 0, cd: 0.8, loot: false }); k.emit('caw', f.x, f.y, f.z); for (let i = 0; i < 3; i++) k.shoot(f.x, f.y, f.z, to + (i - 1) * 0.35, 6, lift * 0.7, { home: true, t: 3 }); back(f, 1.9); } break;
  }
}
function dash(k: Trek, f: Foe, dt: number, d: number, to: number, me: boolean) {
  const mv = (v: number) => { f.x += Math.sin(f.yaw) * v * dt; f.z += Math.cos(f.yaw) * v * dt; }, steer = (v: number) => { f.yaw += wrap(to - f.yaw) * Math.min(1, dt * v); };
  switch (f.kind) {
    case 'crab': mv(12.5); if (d < 1.2) k.harm(me); if (f.t > 0.62) back(f, 1.5); break;
    case 'moth': steer(3); mv(12); if (d < 0.95) { k.harm(me); k.kill(f, false); } else if (f.t > 0.55) back(f, 1.6); break;
    case 'mantis': mv(f.t < 0.24 && d > 1.4 ? 15 : 1); if (f.t > 0.26 && !f.hot) { f.hot = true; k.emit('slash', f.x + Math.sin(f.yaw), f.y + 1, f.z + Math.cos(f.yaw), f.a); if (d < 2.2 && Math.abs(wrap(to - f.yaw)) < 1.2) k.harm(me); } if (f.t > 0.42) { if (f.a < 1) { f.a++; f.t = -0.12; f.hot = false; f.yaw = to; } else { back(f, 1.8); f.hot = false; } } break;
    case 'spider': steer(5); mv(11); if (d < 1.2) { k.harm(me); back(f, 1.8); } else if (f.t > 0.6) back(f, 1.6); break;
    case 'totem': { const q = k.lure ?? k, dx = q.x - f.x, dz = q.z - f.z, al = dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw), off = Math.abs(dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw)); if (al > 0 && al < 21 && off < 0.6) k.harm(me); if (f.t > 0.38) back(f, 2.8); break; }
    case 'haetae': steer(0.9); mv(13.5); if (d < 1.9) k.harm(me); if (f.t > 1.05) back(f, 1.3); break;
    case 'hermit': steer(1.6); mv(7.6); if (d < 2.2) k.harm(me); if (f.t > 1.7) { back(f, 1.8); f.stun = 0.9; } break;
    case 'crow': { const a = Math.atan2(f.tx - f.x, f.tz - f.z), l = Math.hypot(f.tx - f.x, f.tz - f.z); f.yaw = l > 0.6 ? a : f.yaw; mv(17); if (d < 1.8) k.harm(me); if (l < 1 || f.t > 0.95) { back(f, 2.2); f.up = 1.9; k.emit('slam', f.x, f.y, f.z, 0); } break; }
    default: back(f, 1);
  }
}
