import type { Who } from './eco';
/** 기술. 일반 기술은 두 칸에, 궁극기는 한 칸에 낀다. 기술서를 사거나 퀘스트로 배우고, 세 단계까지 다듬는다 */
export interface Skill { id: string; name: string; who: Who | 'both'; ult?: boolean; cd: number; desc: string; how: 'start' | 'book' | 'quest'; cost?: number; from?: string }
export const SKILLS: Skill[] = [
  { id: 'whirl', name: '회오리 낚시', who: 'maru', cd: 6, desc: '둘레의 기계를 끌어당기며 크게 휘둘러요', how: 'start' },
  { id: 'bomb', name: '생선 폭탄', who: 'maru', cd: 8, desc: '붕어를 던져 4.5m를 터뜨려요', how: 'book', cost: 12 },
  { id: 'hook', name: '낚아채기', who: 'maru', cd: 9, desc: '멀리 있는 하나를 코앞으로 낚아 2초 묶어요', how: 'book', cost: 18 },
  { id: 'foxfire', name: '여우불', who: 'miho', cd: 6, desc: '스스로 쫓아가는 불꽃 여섯', how: 'start' },
  { id: 'frost', name: '서리꽃', who: 'miho', cd: 9, desc: '7m 안의 모두를 3초 얼려요', how: 'book', cost: 12 },
  { id: 'star', name: '별비', who: 'miho', cd: 11, desc: '보는 쪽에 별 아홉 개가 쏟아져요', how: 'book', cost: 18 },
  { id: 'peel', name: '바나나 껍질', who: 'both', cd: 7, desc: '껍질 셋을 깔아요. 밟은 기계는 미끄러져요', how: 'book', cost: 8 },
  { id: 'decoy', name: '종이 분신', who: 'both', cd: 14, desc: '나 대신 쫓기는 종이. 6초 뒤 터져요', how: 'book', cost: 14 },
  { id: 'shield', name: '종이 병풍', who: 'both', cd: 16, desc: '8초 동안 두 번 막아요', how: 'quest', from: '허수아비 스승의 첫 시험' },
  { id: 'blink', name: '그림자 걸음', who: 'both', cd: 8, desc: '7m를 건너뛰고 다음 한 방이 두 배', how: 'quest', from: '허수아비 스승의 둘째 시험' },
  { id: 'koi', name: '만선', who: 'maru', ult: true, cd: 0, desc: '거대한 잉어 떼가 앞을 쓸고 가요', how: 'start' },
  { id: 'nine', name: '아홉 꼬리', who: 'miho', ult: true, cd: 0, desc: '6초 동안 꼬리마다 여우불이 쏟아져요', how: 'start' },
  { id: 'tree', name: '황금나무 부르기', who: 'both', ult: true, cd: 0, desc: '8초 동안 작은 에덴. 나는 낫고 기계는 느려져요', how: 'quest', from: '허수아비 스승의 마지막 시험' },
  { id: 'stop', name: '멈춘 시간', who: 'both', ult: true, cd: 0, desc: '6초 동안 세상이 사진처럼 멈추고 공격이 세져요', how: 'quest', from: '곁가지 「지워진 사진」' },
];
export const skill = (id: string) => SKILLS.find((s) => s.id === id)!;
export const MAXLV = 3;
/** 다듬는 값. 1→2, 2→3 단계 */
export const HONE = { bananas: [10, 20], scrap: [6, 12] };
export const cool = (id: string, lv: number) => skill(id).cd * (1 - 0.12 * (Math.max(1, lv) - 1));
