/** 땅. 좌표는 m, 북쪽이 -Z. 그리기와 판정이 같은 자료를 쓴다 */
export const EDEN = { x: 0, z: 40, r: 42 };
export interface Zone { id: string; name: string; sub: string; x: number; z: number; r: number; tower?: [number, number]; cost?: number; heal: number }
export const ZONES: Zone[] = [
  { id: 'city', name: '녹슨 시장', sub: '아무도 값을 부르지 않는 거리', x: 80, z: -18, r: 36, tower: [86, -26], cost: 5, heal: 40 },
  { id: 'sea', name: '마른 바다', sub: '온이 파도를 멈춘 자리', x: -84, z: -14, r: 38, tower: [-94, -24], cost: 10, heal: 42 },
  { id: 'tomb', name: '데이터 무덤', sub: '이름들이 묻힌 서버의 숲', x: 50, z: -100, r: 34, tower: [58, -110], cost: 15, heal: 40 },
];
export const CORE = { x: -24, z: -138, r: 26 };
export const WORLD = { x: 0, z: -46, r: 158 };
export const POND = { x: -20, z: 50, r: 8.5 };
export const TREE = { x: 0, z: 26 };
export const DOCK = { x: 27, z: 54 };
export interface Npc { id: string; name: string; x: number; z: number; yaw: number }
export const NPCS: Npc[] = [
  { id: 'halme', name: '달래 할매', x: 4.6, z: 32.5, yaw: 0.2 }, { id: 'botta', name: '보따리 상인', x: 17, z: 37, yaw: -0.5 }, { id: 'duri', name: '사공 두리', x: 22.5, z: 51, yaw: -0.9 }, { id: 'dol', name: '문지기 돌쇠', x: 5, z: 2.6, yaw: 0.3 },
  { id: 'kan', name: '고물 로봇 깡통', x: 66, z: -4, yaw: -0.8 }, { id: 'yun', name: '윤슬의 기록', x: 44, z: -100, yaw: 0.2 },
  { id: 'master', name: '허수아비 스승', x: -14, z: 25, yaw: 0.7 }, { id: 'chal', name: '사진사 찰칵', x: -7, z: 40, yaw: 0.5 },
];
export const PARTS: [number, number][] = [[-70, 6], [-104, -2], [-78, -36]], SWITCHES: [number, number][] = [[38, -88], [66, -92], [46, -116]], KIDS: [number, number][] = [[97, -4], [-62, -34], [22, -76]];
/** 지워진 사진의 필름과 이름 없는 무덤 */
export const FILMS: [number, number][] = [[93, -30], [-98, -6], [29, -81], [-31, -55]], GRAVE = { x: 29, z: -106 };
/** 에덴의 초가집, 녹슨 시장의 포장마차 */
export const HUTS: [number, number, number][] = [[-11.5, 34, 1.35], [12.5, 15.5, -1.2], [13.5, 48, -1.75], [-31, 37, 1.5], [30.5, 45, -1.9]], BOOTHS: [number, number, number][] = [[75.4, -44, 1.571], [80.6, -38, -1.571], [75.6, -23, 1.571], [80.8, -14, -1.571], [75.4, -8, 1.571], [80.4, 2, -1.571]];
export const LOGS: [number, number][] = [[2, -14], [74, -34], [-88, 12], [34, -108], [-14, -78], [-24, -116]];

const h2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
export const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 9) * 0.17;
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const near = (o: { x: number; z: number }, x: number, z: number) => Math.hypot(x - o.x, z - o.z);
/** 땅 높이 */
export function height(x: number, z: number) {
  const de = near(EDEN, x, z), wild = (fbm(x * 0.028 + 7, z * 0.028) - 0.45) * 9, eden = 1.3 + fbm(x * 0.05, z * 0.05 + 3) * 2.2; let y = wild + (eden - wild) * (1 - sm(36, 60, de));
  const city = ZONES[0], sea = ZONES[1], tomb = ZONES[2], mix = (o: Zone, h: number, a: number, b: number) => { const k = 1 - sm(a, b, near(o, x, z)); y += (h - y) * k; };
  mix(city, 0.3 + noise(x * 0.12, z * 0.12) * 0.35, 26, 44); mix(sea, -5.5 + fbm(x * 0.07, z * 0.07) * 3.4, 20, 46); mix(tomb, 0.6 + noise(x * 0.1, z * 0.1) * 0.7, 24, 42);
  { const d = near(CORE, x, z), k = 1 - sm(18, 40, d); y += (5 - y) * k; }
  { const k = 1 - sm(3, 7, near(TREE, x, z)); y += (3.4 - y) * k * 0.7; }
  { const d = near(POND, x, z); y += (0.2 - y) * (1 - sm(POND.r - 1, POND.r + 4, d)); if (d < POND.r) y -= (1 - (d / POND.r) ** 2) * 1.5; }
  { const d = near(WORLD, x, z); const k = Math.max(0, Math.min(1, (d - WORLD.r + 4) / 22)); y += k * k * (5 + 12 * fbm(x * 0.045, z * 0.045)); } return y;
}
export const WATER = 0.05;
export interface Solid { x: number; z: number; hx: number; hz: number; round: boolean; h: number; kind: string; seed: number; yaw: number }
export const rng = (s: number) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
/** 부딪히는 것들. 씨앗이 같으면 늘 같다 */
export const SOLIDS: Solid[] = (() => {
  const o: Solid[] = [], r = rng(77), keep: [number, number, number][] = [...NPCS.slice(0, 6).map((n) => [n.x, n.z, 3] as [number, number, number]), ...ZONES.map((q) => [...q.tower!, 7] as [number, number, number]), ...PARTS.map((q) => [...q, 3] as [number, number, number]), ...SWITCHES.map((q) => [...q, 3] as [number, number, number]), ...KIDS.map((q) => [...q, 3] as [number, number, number]), ...LOGS.map((q) => [...q, 2.5] as [number, number, number]), [0, 46, 4], [DOCK.x, DOCK.z, 6]];
  const put = (kind: string, x: number, z: number, hx: number, hz: number, h: number, round = false, yaw = 0) => { const R = Math.max(hx, hz); if (keep.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + R) || o.some((s) => Math.hypot(s.x - x, s.z - z) < R + Math.max(s.hx, s.hz) + 1.3)) return false; o.push({ kind, x, z, hx, hz, h, round, seed: (r() * 1e6) | 0, yaw }); return true; };
  o.push({ kind: 'great', x: TREE.x, z: TREE.z, hx: 2.3, hz: 2.3, h: 14, round: true, seed: 1, yaw: 0 }); ZONES.forEach((q) => o.push({ kind: 'tower', x: q.tower![0], z: q.tower![1], hx: 1.7, hz: 1.7, h: 9, round: true, seed: 2, yaw: 0 })); o.push({ kind: 'stall', x: 18.6, z: 35, hx: 1.6, hz: 1.2, h: 2.6, round: true, seed: 3, yaw: -0.5 });
  const c = ZONES[0]; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = c.x + i * 11 + (r() - 0.5) * 2, z = c.z + j * 11 + (r() - 0.5) * 2; if (Math.hypot(x - c.x, z - c.z) > 37 || (Math.abs(i) < 1 && r() < 0.8) || r() < 0.16) continue; put('tower-block', x, z, 2.4 + r() * 1.5, 2.4 + r() * 1.5, 6 + r() * r() * 26 + Math.max(0, i) * 3); }
  for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = 6 + r() * 30; put('car', c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, 1.1, 1.1, 1.3, true, r() * 6.28); }
  const s = ZONES[1]; for (const [x, z, yaw, k] of [[-72, -18, 0.7, 'ship'], [-98, 10, 2.2, 'ship'], [-104, -34, -0.5, 'ship'], [-84, -4, 0.2, 'whale']] as [number, number, number, string][]) for (const t of [-1, 0, 1]) o.push({ kind: t ? 'part' : k, x: x + Math.sin(yaw) * t * 4.4, z: z + Math.cos(yaw) * t * 4.4, hx: 2.3, hz: 2.3, h: k === 'whale' ? 0 : 5, round: true, seed: 5, yaw });
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = 5 + r() * 34; put('coral', s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, 0.8, 0.8, 1.5 + r() * 2.4, true); }
  const t = ZONES[2]; for (let i = 0; i < 95; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 34; put('server', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 0.8 + r() * 0.5, 0.55 + r() * 0.3, 2.4 + r() * 6); }
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = 9 + Math.sqrt(r()) * 29, x = EDEN.x + Math.cos(a) * d, z = EDEN.z + Math.sin(a) * d; if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 2 || (Math.abs(x) < 3.4 && z < 24)) continue; put('tree', x, z, 0.55, 0.55, 4 + r() * 3.4, true); }
  for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 150, x = WORLD.x + Math.cos(a) * d, z = WORLD.z + Math.sin(a) * d; if (near(EDEN, x, z) < 46 || near(CORE, x, z) < 24 || ZONES.some((q) => near(q, x, z) < q.r - 2)) continue; if (r() < 0.55) put('dead', x, z, 0.35, 0.35, 3 + r() * 3, true); else put('rock', x, z, 0.8 + r() * 1.7, 0.8 + r() * 1.7, 1 + r() * 2, true); }
  for (const [x, z] of [[24, -22], [36, -50], [16, -56], [-28, -26], [-46, -50], [-34, -84], [4, -104]]) put('pylon', x, z, 0.9, 0.9, 17, true);
  // 마을의 집과 거리의 포장마차. 뒤에 붙여야 앞의 자리 뽑기가 그대로다
  for (const [x, z, yaw] of HUTS) o.push({ kind: 'hut', x, z, hx: 2.7, hz: 2.7, h: 4, round: true, seed: (r() * 1e6) | 0, yaw }); for (const [x, z, yaw] of BOOTHS) if (!o.some((s) => Math.hypot(s.x - x, s.z - z) < 1 + Math.min(s.hx, s.hz))) o.push({ kind: 'booth', x, z, hx: 0.95, hz: 0.95, h: 2.4, round: true, seed: (r() * 1e6) | 0, yaw }); return o;
})();
const CELL = 12, hash = new Map<string, Solid[]>(); for (const s of SOLIDS) for (let i = Math.floor((s.x - s.hx - 1) / CELL); i <= Math.floor((s.x + s.hx + 1) / CELL); i++) for (let j = Math.floor((s.z - s.hz - 1) / CELL); j <= Math.floor((s.z + s.hz + 1) / CELL); j++) { const k = i + ',' + j; hash.set(k, [...(hash.get(k) ?? []), s]); }
/** 가까운 장애물 밖으로 밀어낸다 */
export function push(p: { x: number; y: number; z: number }, r: number) {
  let hit = false; for (const s of hash.get(Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL)) ?? []) { if (!s.h || p.y > height(s.x, s.z) + s.h) continue; const dx = p.x - s.x, dz = p.z - s.z;
    if (s.round) { const d = Math.hypot(dx, dz), m = s.hx + r; if (d < m) { const k = d > 1e-4 ? m / d : 1; p.x = s.x + (d > 1e-4 ? dx * k : m); p.z = s.z + dz * k; hit = true; } }
    else { const ox = s.hx + r - Math.abs(dx), oz = s.hz + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; hit = true; } } }
  { const d = near(WORLD, p.x, p.z); if (d > WORLD.r) { p.x = WORLD.x + ((p.x - WORLD.x) / d) * WORLD.r; p.z = WORLD.z + ((p.z - WORLD.z) / d) * WORLD.r; hit = true; } } { const d = near(POND, p.x, p.z), m = POND.r - 0.6; if (d < m && d > 0.01) { p.x = POND.x + ((p.x - POND.x) / d) * m; p.z = POND.z + ((p.z - POND.z) / d) * m; hit = true; } } return hit;
}
/** 지금 있는 곳의 이름 */
export function placeOf(x: number, z: number): { id: string; name: string; sub: string } {
  if (near(EDEN, x, z) < EDEN.r) return { id: 'eden', name: '에덴', sub: '온의 눈이 닿지 않는 마지막 정원' }; for (const q of ZONES) if (near(q, x, z) < q.r) return q; if (near(CORE, x, z) < CORE.r) return { id: 'core', name: '검은 첨탑', sub: '온이 잠들지 못하는 곳' }; return { id: 'waste', name: '바깥', sub: '조용해진 세계' };
}
