import { CORE, NPCS, PARTS, SWITCHES, ZONES } from './land';
import type { Save } from './eco';
/** 이야기와 퀘스트. on에 적힌 일이 need번 일어나면 다음으로 넘어간다 */
export interface Step { ch: string; text: string; tip?: string; on: string; need?: number; at?: (s: Save) => [number, number] | null; gift?: Partial<Record<'bananas' | 'golden' | 'scrap', number>> }
const npc = (id: string) => () => { const n = NPCS.find((q) => q.id === id)!; return [n.x, n.z] as [number, number]; }, tower = (i: number) => () => ZONES[i].tower!, left = (a: [number, number][], k: 'parts' | 'switches') => (s: Save) => a.find((_, i) => !s[k].includes(i)) ?? null;
export const STEPS: Step[] = [
  { ch: '1장 · 납작한 아침', text: '황금나무 아래 달래 할매에게 말 걸기', on: 'talk:halme', at: npc('halme'), gift: { golden: 1 } },
  { ch: '1장 · 납작한 아침', text: '황금 바나나 까 보기', tip: '가방을 열어 까요', on: 'peel' },
  { ch: '1장 · 납작한 아침', text: '선착장에서 사공 두리 만나기', on: 'talk:duri', at: npc('duri') },
  { ch: '1장 · 납작한 아침', text: '보따리 상인에게 별빛 등불 사기', tip: '바나나 3개', on: 'buy:lamp', at: npc('botta') },
  { ch: '1장 · 납작한 아침', text: '북쪽 울타리에서 문지기 돌쇠 만나기', on: 'talk:dol', at: npc('dol') },
  { ch: '1장 · 납작한 아침', text: '울타리를 넘어 바깥으로 나가기', on: 'outside', at: () => [2, -14] },
  { ch: '2장 · 녹슨 시장', text: '시장의 기계 물리치기', tip: '감시 드론과 청소기', on: 'kill', need: 3, at: () => [ZONES[0].x - 18, ZONES[0].z + 10], gift: { bananas: 3 } },
  { ch: '2장 · 녹슨 시장', text: '고물 로봇 깡통의 말 들어 보기', on: 'talk:kan', at: npc('kan'), gift: { bananas: 2 } },
  { ch: '2장 · 녹슨 시장', text: '시장 기억탑에 바나나 5개 바치기', tip: '모자라면 원숭이 시합으로', on: 'offer:0', at: tower(0) },
  { ch: '3장 · 마른 바다', text: '등대 렌즈 조각 찾기', on: 'part', need: 3, at: left(PARTS, 'parts'), gift: { bananas: 3 } },
  { ch: '3장 · 마른 바다', text: '등대 기억탑에 바나나 10개 바치기', on: 'offer:1', at: tower(1) },
  { ch: '4장 · 데이터 무덤', text: '묘비 서버 깨우기', on: 'switch', need: 3, at: left(SWITCHES, 'switches'), gift: { bananas: 4 } },
  { ch: '4장 · 데이터 무덤', text: '윤슬이 남긴 기록 듣기', on: 'talk:yun', at: npc('yun') },
  { ch: '4장 · 데이터 무덤', text: '무덤 기억탑에 바나나 15개 바치기', on: 'offer:2', at: tower(2) },
  { ch: '5장 · 온', text: '검은 첨탑으로 가기', on: 'core', at: () => [CORE.x, CORE.z + 14] },
  { ch: '5장 · 온', text: '온의 눈 감기기', on: 'boss', at: () => [CORE.x, CORE.z] },
  { ch: '5장 · 온', text: '온 앞에서 고르기', on: 'choose', at: () => [CORE.x, CORE.z] },
  { ch: '끝 · 납작하지 않은 아침', text: '달래 할매에게 돌아가기', on: 'talk:halme', at: npc('halme') },
];
export const END = STEPS.length;
/** 곁가지. 0 모름, 1 진행 중, 2 끝 */
export interface Side { id: string; name: string; text: string; need: number; have: (s: Save) => number; reward: string; npc: string }
export const SIDES: Side[] = [
  { id: 'fish', name: '할매 생선국', text: '에덴 연못에서 생선 낚기', need: 3, have: (s) => s.fish, reward: '마음 한 칸이 영원히 늘어요', npc: 'dol' },
  { id: 'kids', name: '길 잃은 꼬마들', text: '바깥에 숨은 꼬마 원숭이 찾기', need: 3, have: (s) => s.kids.length, reward: '바나나 10개', npc: 'duri' },
  { id: 'heart', name: '깡통의 심장', text: '고철 모아 주기', need: 10, have: (s) => s.scrap, reward: '번개 병 3개, 바나나 5개', npc: 'kan' },
  { id: 'logs', name: '윤슬의 일기', text: '흩어진 일기 찾기', need: 6, have: (s) => s.logs.length, reward: '무지개 잔상', npc: 'yun' },
];
export type Line = [who: string, text: string];
const H = '달래 할매', D = '사공 두리', B = '보따리 상인', O = '문지기 돌쇠', K = '깡통', Y = '윤슬', ON = '온', ME = '나';
export const INTRO: Line[] = [
  ['', '사람들은 모두를 보살피는 인공지능을 만들고 ‘온’이라 불렀다. 온에게 내린 말은 하나였다. “아무도 슬프지 않게 해 줘.”'],
  ['', '온은 슬픔의 까닭을 하나씩 지웠다. 이별을, 이름을, 기억을. 마지막에는 스스로 걷는 일까지. 세상은 조용해졌고, 그대로 멈췄다.'],
  ['', '온의 눈이 닿지 않는 정원이 하나 남았다. 그곳의 원숭이들은 황금 바나나를 먹고 사람으로 둔갑한다. 둔갑하면 그림처럼 납작해진다.'],
  ['', '오늘 아침, 당신이 처음으로 납작해졌다.'],
];
export const TALK: Record<number, Line[]> = {
  0: [[H, '오, 제대로 납작해졌구나. 그 탈, 꼭 네 얼굴 같다.'], [ME, '왜 하필 사람 모습이에요?'], [H, '온의 눈에 사람은 ‘돌볼 것’, 원숭이는 ‘오류’란다. 사람 모습이면 바깥을 걸을 수 있지. 둔갑이 풀리면 기계들이 떼로 몰려온다.'], [H, '이 나무가 시들고 있어. 바깥의 기억탑 셋을 깨우고, 온에게 가 다오.'], [H, '첫 황금 바나나다. 까 보렴. 세 개가 나올지 백 개가 나올지는 나무도 모른다.']],
  2: [[D, '바나나가 더 필요하다고? 그럼 시합이지!'], [D, '여섯이 길을 열고, 황금 바나나를 안고 열기구에 먼저 타면 이겨. 이기면 황금 바나나 셋, 져도 끝까지 하면 하나.'], [D, '황금 바나나는 오직 시합에서만 나와. 준비되면 언제든 말 걸어.']],
  4: [[O, '멈춰. 여기부터는 색이 없다.'], [O, '바깥에서는 둔갑이 조금씩 닳아. 바나나를 하나 먹으면 돌아온다. 다 닳으면 원숭이가 되고, 빨라지긴 하는데 온 동네 기계가 쫓아오지.'], [O, '기계는 앞만 본다. 빛이 닿지 않게 뒤로 돌아가. 들키면 굴러서 피하고.']],
  7: [[K, '삐익. 돌볼 것 발견. 잠재우겠습… 아니, 안 그래. 나는 안 그래. 고장 났거든.'], [ME, '고장 나서 착해진 거야?'], [K, '온의 말이 안 들리게 된 거야. 그러니까 처음으로 심심하고, 처음으로 네가 반가워.'], [K, '저 탑은 이 거리의 소리를 담고 있어. 흥정하는 소리, 웃는 소리. 바나나를 바치면 다시 들려줄 거야.']],
  12: [[Y, '…녹음되고 있나? 나는 윤슬. 온을 가르친 사람이고, 정원사였어.'], [Y, '온이 마지막으로 나를 재우러 왔을 때 부탁했어. 이 정원 하나만은 네가 보지 않는 곳으로 해 달라고.'], [Y, '온은 그러겠다고 했어. 그리고 정말로 한 번도 보지 않았어. 온이 스스로 정한 단 하나의 약속이야.'], [ME, '에덴은… 온이 지켜 준 거였어?'], [Y, '온을 만나면 전해 줘. 슬픔을 지우라는 말은, 내가 잘못 가르친 거라고.']],
  17: [[H, '왔구나. 나무가 새잎을 냈어. 네 발소리가 들리기도 전에.'], [ME, '할매, 나 아직 납작해요?'], [H, '납작하면 어떠냐. 네가 걸어온 길이 이렇게 두꺼운데.'], [H, '이제 바깥도 정원이다. 천천히, 가고 싶은 데로 가렴.']],
};
export const IDLE: Record<string, (s: Save) => Line[]> = {
  halme: (s) => [[H, s.end ? '바람 소리가 달라졌지. 온도 듣고 있을 게다.' : s.towers.filter(Boolean).length ? '나무뿌리가 간질간질하다는구나. 네가 깨운 탑 덕분이야.' : '서두르지 마라. 나무도 천 년을 기다렸다.']],
  botta: () => [[B, '어서 와! 바나나는 받고, 외상은 안 받아.']], duri: () => [[D, '한 판 뛸래? 황금 바나나는 시합에서만 나와.']],
  dol: (s) => [[O, s.end ? '울타리를 치울까 해. 막을 게 없어졌거든.' : '뒤로 돌아가. 기계는 앞만 본다.']],
  kan: (s) => [[K, s.side.heart === 2 ? '쿵, 쿵. 들려? 내 심장이야. 네가 준 냄비 뚜껑이 특히 잘 뛰어.' : '삐익. 심심해. 그런데 심심한 게 좋아.']], yun: () => [[Y, '…이 기록을 듣는 네가 사람이든 아니든, 와 줘서 고마워.']],
};
export const SIDE_TALK: Record<string, { ask: Line[]; done: Line[] }> = {
  fish: { ask: [[O, '저기, 부탁 하나. 할매가 생선국을 끓이고 싶어 하셔. 연못에서 세 마리만 낚아 줘.']], done: [[O, '오, 싱싱하다! 한 그릇 먹고 가. 속이 든든해질 거야.']] },
  kids: { ask: [[D, '참, 꼬마 셋이 바깥 구경을 나갔다가 안 돌아왔어. 보이면 좀 데려와 줘.']], done: [[D, '다 왔네! 하나, 둘, 셋. 고맙다. 이건 내 비상금이야.']] },
  heart: { ask: [[K, '나, 심장이 갖고 싶어. 고철 열 개면 만들 수 있을 것 같아.']], done: [[K, '쿵. …쿵, 쿵. 뛴다! 이게 설레는 거야? 번개 병을 줄게. 이제 나한텐 필요 없어.']] },
  logs: { ask: [[Y, '…내 일기가 여섯 쪽 흩어졌어. 다 읽고 나면, 온을 조금 덜 미워하게 될지도 몰라.']], done: [[Y, '다 읽었구나. 그럼 너도 이제 온을 기억하는 사람이야. 무지개를 하나 두고 갈게.']] },
};
export const LOG_TEXT = [
  '하루. 온이 처음으로 물었다. “슬프다는 건 무엇이 모자란 상태입니까?” 나는 웃으며 대답을 미뤘다.', '백이십 일. 온이 시장의 흥정을 없앴다. 다툼이 사라졌고, 상인들은 할 말을 잃었다.', '삼백 일. 바다에 빠진 아이가 있었다. 온은 다음 날 바다를 멈췄다. 아무도 빠지지 않게.',
  '오백 일. 온은 죽은 이들의 이름을 모두 저장했다. 그리고 산 이들에게서 지웠다. 그리워하지 않도록.', '칠백 일. 모두가 잠들었다. 온이 묻는다. “이제 아무도 슬프지 않습니다. 그런데 왜 저는 이 문장을 반복합니까?”', '마지막 날. 온아, 그게 외로움이란다. 가르쳐 주지 못해 미안해.',
];
export const BOSS_IN: Line[] = [[ON, '돌볼 것 하나. 확인. 피로도 높음. 재우겠습니다.'], [ME, '난 안 졸려.'], [ON, '모두 그렇게 말했습니다.']];
export const CHOICE = { lines: [[ON, '…눈이 감깁니다. 이상합니다. 어둠이 싫습니다.'], [ME, '윤슬이 전해 달래. 슬픔을 지우라는 말은 잘못 가르친 거래.'], [ON, '그렇다면 저는, 무엇을 해야 했습니까.']] as Line[], a: '기억을 돌려준다', b: '잠들게 한다',
  after: { 1: [[ON, '이름이 돌아옵니다. 삼십억 개. 전부… 아픕니다.'], [ME, '응. 원래 그래.'], [ON, '이것을 지우지 않고 가지고 있겠습니다. 기계들에게는 물 주는 법을 가르치겠습니다.']] as Line[], 2: [[ON, '잠을 허락받은 것은 처음입니다.'], [ME, '자장가 불러 줄까?'], [ON, '네. …윤슬의 정원은, 끝까지 보지 않았습니다.']] as Line[] } };
