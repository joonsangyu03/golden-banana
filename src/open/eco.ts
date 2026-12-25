import { HONE, MAXLV, skill } from './skills'; import { skin } from './skins';
/** 재화. 황금 바나나는 원숭이 시합에서만 나온다. 까면 바나나 3~100개. 진짜 돈과는 이어지지 않는다 */
export type Who = 'maru' | 'miho';
/** [바나나 개수, 10만 번 중 나오는 횟수]. 합은 정확히 100,000 */
export const ODDS: [number, number][] = [[3, 30000], [4, 22000], [5, 16000], [6, 10000], [7, 7000], [8, 5000], [9, 3000], [10, 3000], [15, 2000], [20, 1200], [30, 600], [50, 170], [77, 29], [100, 1]];
export const ODDS_TOTAL = 100000;
/** 한 개를 깠을 때 평균 */
export const EXPECT = ODDS.reduce((a, [n, w]) => a + n * w, 0) / ODDS_TOTAL;
export const pct = (w: number) => (w / 1000).toFixed(3).replace(/\.?0+$/, '') + '%';
/** 0 이상 100,000 미만의 정수를 개수로 바꾼다 */
export function peel(u: number) { for (const [n, w] of ODDS) { if (u < w) return n; u -= w; } throw new Error('범위를 벗어난 난수'); }
/** 고르게 뽑기. 나머지 연산의 치우침을 버린다 */
export function draw(rnd: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0]) { const lim = Math.floor(2 ** 32 / ODDS_TOTAL) * ODDS_TOTAL; let v = rnd(); while (v >= lim) v = rnd(); return v % ODDS_TOTAL; }
/** 시합 한 판이 주는 황금 바나나 */
export const PRIZE = { win: 3, play: 1 };

export type Item = 'rice' | 'charm' | 'shock'; export type Gear = 'lamp' | 'shoes' | 'rod' | 'heart' | 'firefly' | 'trail' | 'crown';
export interface Ware { id: Item | Gear; name: string; desc: string; cost: number[]; scrap?: number[]; kind: 'item' | 'gear' | 'look' }
/** 상점. cost가 여러 칸이면 단계별 강화 */
export const WARES: Ware[] = [
  { id: 'rice', kind: 'item', name: '주먹밥', desc: '마음을 세 칸 채워요', cost: [2] },
  { id: 'charm', kind: 'item', name: '둔갑 부적', desc: '둔갑이 풀리는 순간 저절로 한 번 되살려요', cost: [3] },
  { id: 'shock', kind: 'item', name: '번개 병', desc: '둘레의 기계를 6초 동안 멈춰요', cost: [4] },
  { id: 'lamp', kind: 'gear', name: '별빛 등불', desc: '바깥에서 둔갑이 절반만 닳아요', cost: [3] },
  { id: 'shoes', kind: 'gear', name: '바람 짚신', desc: '걸음이 15% 빨라져요', cost: [10] },
  { id: 'rod', kind: 'gear', name: '낚싯대 벼리기', desc: '한 단계마다 공격이 1씩 세져요', cost: [8, 18, 35], scrap: [5, 12, 24] },
  { id: 'heart', kind: 'gear', name: '마음 열매', desc: '한 알마다 마음이 한 칸 늘어요', cost: [12, 24, 40] },
  { id: 'firefly', kind: 'look', name: '반딧불 길동무', desc: '작은 빛이 곁을 따라다녀요', cost: [15] },
  { id: 'trail', kind: 'look', name: '무지개 잔상', desc: '구를 때 색이 남아요', cost: [30] },
  { id: 'crown', kind: 'look', name: '황금 후광', desc: '탈 뒤에 금빛 고리가 떠요. 자랑용', cost: [100] },
];
export const ware = (id: string) => WARES.find((w) => w.id === id)!;

export interface Save { v: 1; who: Who | null; main: number; count: number; bananas: number; golden: number; scrap: number; items: Record<Item, number>; gear: Record<Gear, number>; towers: boolean[]; end: 0 | 1 | 2; parts: number[]; switches: number[]; kids: number[]; logs: number[]; side: Record<string, number>; fish: number; peeled: number; best: number; matches: number; x: number; z: number;
  /** 산 스킨과 입은 스킨 */ skins: string[]; wear: Record<Who, string>; /** 기술 단계, 낀 칸, 궁극기와 기운 */ skills: Record<string, number>; slots: Record<Who, [string, string]>; ult: Record<Who, string>; gauge: number; tally: Record<string, number>; /** 물리친 기계 수와 우두머리 */ dex: Record<string, number>; elite: number[]; /** 지워진 사진 */ twist: number; films: number[]; truth: 0 | 1 | 2; track: 'main' | 'twist'; /** 술래잡기 */ hunt: { n: number; win: number } }
export const fresh = (): Save => ({ v: 1, who: null, main: 0, count: 0, bananas: 0, golden: 0, scrap: 0, items: { rice: 1, charm: 0, shock: 0 }, gear: { lamp: 0, shoes: 0, rod: 0, heart: 0, firefly: 0, trail: 0, crown: 0 }, towers: [false, false, false], end: 0, parts: [], switches: [], kids: [], logs: [], side: {}, fish: 0, peeled: 0, best: 0, matches: 0, x: 0, z: 46, skins: ['maru', 'miho'], wear: { maru: 'maru', miho: 'miho' }, skills: { whirl: 1, foxfire: 1, koi: 1, nine: 1 }, slots: { maru: ['whirl', ''], miho: ['foxfire', ''] }, ult: { maru: 'koi', miho: 'nine' }, gauge: 0, tally: {}, dex: {}, elite: [], twist: 0, films: [], truth: 0, track: 'main', hunt: { n: 0, win: 0 } });
const KEY = 'golden-banana.trek.v1';
export function loadTrek(): Save { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'), f = fresh(); return s?.v === 1 ? { ...f, ...s, items: { ...f.items, ...s.items }, gear: { ...f.gear, ...s.gear }, wear: { ...f.wear, ...s.wear }, skills: { ...f.skills, ...s.skills }, slots: { ...f.slots, ...s.slots }, ult: { ...f.ult, ...s.ult } } : f; } catch { return fresh(); } }
export function saveTrek(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장이 막혀도 계속한다 */ } }
/** 황금 바나나 하나를 깐다 */
export function crack(s: Save, u = draw()) { if (s.golden < 1) return 0; const n = peel(u); s.golden--; s.bananas += n; s.peeled++; s.best = Math.max(s.best, n); return n; }
/** 산다. 못 사면 까닭을 돌려준다 */
export function buy(s: Save, id: Item | Gear): string { const w = ware(id), item = w.kind === 'item', lv = item ? 0 : s.gear[id as Gear]; if (lv >= w.cost.length) return '이미 다 갖췄어요'; if (s.bananas < w.cost[lv]) return `바나나가 ${w.cost[lv] - s.bananas}개 모자라요`; const sc = w.scrap?.[lv] ?? 0; if (s.scrap < sc) return `고철이 ${sc - s.scrap}개 모자라요`; if (item && s.items[id as Item] >= 9) return '아홉 개까지만 들 수 있어요'; s.bananas -= w.cost[lv]; s.scrap -= sc; if (item) s.items[id as Item]++; else s.gear[id as Gear]++; return ''; }
export const SWAP = 4; // 고철 몇 개를 바나나 하나로 바꾸는가

/** 스킨을 산다. 사면 바로 입는다 */
export function buySkin(s: Save, id: string): string { const k = skin(id); if (!s.skins.includes(id)) { if (s.bananas < k.cost) return `바나나가 ${k.cost - s.bananas}개 모자라요`; s.bananas -= k.cost; s.skins.push(id); } s.wear[k.who] = id; return ''; }
/** 기술을 낀다. 이미 다른 칸에 있으면 자리를 바꾼다 */
export function equip(s: Save, who: Who, id: string, slot: 0 | 1) { const k = skill(id); if (!s.skills[id] || (k.who !== 'both' && k.who !== who)) return false; if (k.ult) { s.ult[who] = id; return true; } const q = s.slots[who], o = q.indexOf(id); if (o === slot) return true; if (o >= 0) q[o] = q[slot]; q[slot] = id; return true; }
/** 배운다. 빈칸이 있으면 바로 낀다 */
export function learn(s: Save, id: string) { if (s.skills[id]) return; s.skills[id] = 1; const k = skill(id); if (!k.ult) for (const w of ['maru', 'miho'] as Who[]) if ((k.who === 'both' || k.who === w) && !s.slots[w][1]) s.slots[w][1] = id; }
/** 기술서를 사거나 배운 기술을 한 단계 다듬는다 */
export function study(s: Save, id: string): string { const k = skill(id), lv = s.skills[id] ?? 0; if (!lv) { if (k.how !== 'book') return `${k.from}에서 배워요`; if (s.bananas < k.cost!) return `바나나가 ${k.cost! - s.bananas}개 모자라요`; s.bananas -= k.cost!; learn(s, id); return ''; } if (lv >= MAXLV) return '더 다듬을 데가 없어요'; const b = HONE.bananas[lv - 1], c = HONE.scrap[lv - 1]; if (s.bananas < b) return `바나나가 ${b - s.bananas}개 모자라요`; if (s.scrap < c) return `고철이 ${c - s.scrap}개 모자라요`; s.bananas -= b; s.scrap -= c; s.skills[id]++; return ''; }
/** 지금 입은 옷 */
export const worn = (s: Save, w: Who = s.who ?? 'maru') => s.wear[w];
