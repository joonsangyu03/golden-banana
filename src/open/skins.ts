import type { Who } from './eco';
/** 스킨. 감독이 준 그림을 그대로 도트로 옮긴 옷이다. 모습과 빛의 색만 바뀌고 세기는 같다 */
export interface Skin { id: string; who: Who; name: string; desc: string; cost: number; tone: string; tone2: string }
export const SKINS: Skin[] = [
  { id: 'maru', who: 'maru', name: '떠돌이 깃털옷', desc: '처음 둔갑한 날부터 입던 옷', cost: 0, tone: '#ffd9a0', tone2: '#e4533c' },
  { id: 'maru_varsity', who: 'maru', name: '바나나 야구점퍼', desc: '등에 커다란 바나나를 수놓았어요', cost: 20, tone: '#ffc23a', tone2: '#7d8a4a' },
  { id: 'maru_aloha', who: 'maru', name: '한여름 알로하', desc: '밀짚모자에 꽃 한 송이', cost: 25, tone: '#5fe0c0', tone2: '#ff6a4a' },
  { id: 'maru_pumpkin', who: 'maru', name: '호박 백작', desc: '박쥐 망토와 호박 브로치', cost: 40, tone: '#ff9a3a', tone2: '#7a5aa0' },
  { id: 'maru_winter', who: 'maru', name: '눈 오는 날 더플코트', desc: '편지 가방을 멘 겨울 배달부', cost: 40, tone: '#ff6a6a', tone2: '#8fd0a0' },
  { id: 'maru_cyber', who: 'maru', name: '네온 낚시꾼', desc: '낚은 물고기가 홀로그램으로 떠요', cost: 60, tone: '#3af0ff', tone2: '#8fb8ff' },
  { id: 'miho', who: 'miho', name: '점쟁이 누더기', desc: '부적 한 장 한 장 직접 달았어요', cost: 0, tone: '#d8c8ff', tone2: '#7fb8ff' },
  { id: 'miho_street', who: 'miho', name: '체커 블루종', desc: '풍선껌처럼 분홍빛 구슬', cost: 20, tone: '#ff8fc0', tone2: '#ff5a5a' },
  { id: 'miho_sea', who: 'miho', name: '파도 세일러', desc: '구슬 안에서 파도가 쳐요', cost: 25, tone: '#6fd8ff', tone2: '#ff9a7a' },
  { id: 'miho_witch', who: 'miho', name: '달밤의 마녀', desc: '모자 끝에 별이 매달렸어요', cost: 40, tone: '#ffb04a', tone2: '#b07ae0' },
  { id: 'miho_tree', who: 'miho', name: '트리 요정', desc: '걸을 때마다 방울이 반짝여요', cost: 40, tone: '#9af08a', tone2: '#ff6a5a' },
  { id: 'miho_neon', who: 'miho', name: '자줏빛 신호', desc: '치마가 전파를 따라 흔들려요', cost: 60, tone: '#ff6af0', tone2: '#a070ff' },
];
export const skin = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[0];
