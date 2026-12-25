import { ARMS, COOP, WEAPON } from '../sim/config';
import type { Simulation } from '../sim/sim';
import type { CharId, SimEvent } from '../sim/types';
import type { Settings } from './settings';

export const NAMES: Record<CharId, string> = { PINK: '핑크', MINT: '민트', AQUA: '아쿠아' };
export const COLORS: Record<CharId, string> = { PINK: '#F4C5CE', MINT: '#9CDCC2', AQUA: '#65B8B6' };
/** 번호마다 다른 도형. 색 없이도 구별된다 */
const SHAPE = ['<circle cx="20" cy="20" r="16"/>', '<path d="M20 2 38 36H2Z"/>', '<rect x="5" y="5" width="30" height="30" rx="4"/>', '<path d="M20 1 39 20 20 39 1 20Z"/>', '<path d="M20 1l5.6 12.2 13.3 1.6-9.8 9.2 2.6 13.2L20 30.6 8.3 37.2l2.6-13.2L1.1 14.8l13.3-1.6Z"/>', '<path d="M11 4h18l10 16-10 16H11L1 20Z"/>'];
export const badge = (slot: number, ch: CharId) => `<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="${COLORS[ch]}" stroke="#173b40" stroke-width="3" stroke-linejoin="round">${SHAPE[slot]}</g><text x="20" y="${slot === 1 ? 30 : 26.5}" font-family="Gothic A1,sans-serif" font-weight="800" font-size="18" text-anchor="middle" fill="#173b40">${slot + 1}</text></svg>`;
export const TEAMS = [{ name: '노을팀', color: '#e4674f' }, { name: '파도팀', color: '#2f7f82' }];
/** 팀은 색과 함께 해·물결 무늬로도 구별한다 */
export const teamIcon = (t: number) => `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${TEAMS[t].color}"/>${t ? '<path d="M4 10q4-4 8 0t8 0M4 15q4-4 8 0t8 0" fill="none" stroke="#fff6e5" stroke-width="2.4" stroke-linecap="round"/>' : '<circle cx="12" cy="12" r="3.8" fill="#fff6e5"/><path d="M12 4v2.4M12 17.6V20M4 12h2.4M17.6 12H20M6.4 6.4l1.6 1.6M16 16l1.6 1.6M17.6 6.4 16 8M8 16l-1.6 1.6" stroke="#fff6e5" stroke-width="2" stroke-linecap="round"/>'}</svg>`;
export const WP = ['', '딱총', '코코넛 바주카', '해적 칼', '수박 폭탄', '저격 새총'], WPH = ['', '누르고 있으면 연사, 세 발에 넘어져요', '맞으면 주변까지 날아가요', '앞쪽을 넓게 베어요', '던지면 튕기다 터져요', '멀리서 한 방에 맞혀요'];
const w = (d: string) => `<svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="#173b40" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${d}</g></svg>`;
export const WEAPON_SVG = ['', w('<path d="M5 13h24v8H17l-2 11H8l2-11H5Z" fill="#e4674f"/><path d="M29 14h7v5h-7Z" fill="#fff1dc"/>'), w('<path d="M4 23 28 9l5 8L9 31Z" fill="#9dbb6b"/><circle cx="31" cy="12" r="6.5" fill="#7b5a40"/><path d="m16 27 3 8" fill="none"/>'), w('<path d="M12 27C16 15 24 7 35 5c0 10-7 19-17 27Z" fill="#dfe8ea"/><path d="m9 23 10 10M12 29l-7 6" stroke-width="4.5"/>'), w('<circle cx="19" cy="23" r="13" fill="#7dbb6a"/><path d="M12 13q-4 10 1 21M20 10q-3 12 1 26M27 13q3 10 0 20" fill="none" stroke="#2f6b45" stroke-width="3"/><path d="M22 10q2-6 9-5" fill="none"/>'), w('<path d="M20 36V23M20 23 10 9M20 23 30 9" fill="none" stroke-width="5.5"/><path d="M10 9q10 14 20 0" fill="none" stroke="#d8392b" stroke-width="3"/><circle cx="20" cy="17" r="3.4" fill="#173b40"/>')];
const BANANA = '<path d="M9 9c0 17 9 27 24 28 3 .2 5-3 2-5C23 29 18 21 17 8c-.3-4-8-3-8 1Z" fill="#FFBE28" stroke="#173b40" stroke-width="3" stroke-linejoin="round"/>';
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const html = (el: HTMLElement, h: string) => { if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } };
const show = (el: HTMLElement, on: boolean) => el.classList.toggle('hide', !on);

export interface HudCtx { sim: Simulation; me: number; aim: number; device: 'key' | 'pad' | 'touch'; names: string[]; project: (x: number, y: number, z: number) => { x: number; y: number; behind: boolean; on: boolean }; relDir: (x: number, z: number) => number }
const KEYS = { key: { use: 'E', atk: '좌클릭', grab: '우클릭', jump: 'Space', item: 'R' }, pad: { use: 'X', atk: 'RT', grab: 'LT', jump: 'A', item: 'B' }, touch: { use: '행동', atk: '밀기', grab: '잡기', jump: '점프', item: '간식' } };
const SN = ['', '매운 고추', '풋바나나 껍질', '코코넛', '거품 방울'], SNH = ['', '잠깐 빨라져요', '뒤에 떨궈 미끄러뜨려요', '던져서 맞혀요', '한 번 대신 맞아요'];
/** 간식 아이콘(직접 그린 도형) */
export const SNACK_SVG = ['', '<svg viewBox="0 0 40 40"><path d="M27 9c3 9-1 21-17 25 5-5 7-10 7-18 0-6 7-11 10-7Z" fill="#d8392b" stroke="#173b40" stroke-width="2.5" stroke-linejoin="round"/><path d="M25 10c0-4 2-6 6-6" stroke="#5d8a5c" stroke-width="4" fill="none" stroke-linecap="round"/></svg>', '<svg viewBox="0 0 40 40"><path d="M18 8h5l2 9 11 12-13-5-2 11-3-11-13 5 10-12Z" fill="#a9c464" stroke="#173b40" stroke-width="2.5" stroke-linejoin="round"/></svg>', '<svg viewBox="0 0 40 40"><circle cx="20" cy="21" r="14" fill="#7b5a40" stroke="#173b40" stroke-width="2.5"/><g fill="#2a1c13"><circle cx="15" cy="15" r="2.3"/><circle cx="23" cy="14" r="2.3"/><circle cx="20" cy="21" r="2.3"/></g></svg>', '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14.5" fill="#cdeffa" stroke="#173b40" stroke-width="2.5"/><path d="M12 17c1-4 4-6 7-6" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>'];
export const EMOTE_SVG = ['', '<path d="M12 17q3-4 6 0M22 17q3-4 6 0" /><path d="M11 23q9 11 18 0Z" fill="#e4674f"/>', '<path d="M20 31C8 22 9 12 15 12c3 0 5 3 5 4 0-1 2-4 5-4 6 0 7 10-5 19Z" fill="#e4674f"/>', '<path d="M12 15l5 3M28 15l-5 3"/><path d="M13 29q7-6 14 0"/><path d="M29 8l2 3 3-1-1 3" stroke="#e4674f"/>', '<circle cx="15" cy="17" r="3"/><circle cx="25" cy="17" r="3"/><path d="M14 25h12v3a6 5 0 0 1-12 0Z" fill="#e4674f"/>'].map((d) => d && `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 40 44"><path d="M20 2c11 0 18 7 18 17s-7 16-15 17l-4 6-3-6C8 35 2 29 2 19S9 2 20 2Z" fill="#fff6e5" stroke="#173b40" stroke-width="2.5"/><g fill="none" stroke="#173b40" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`);
const MOODS: Record<string, [string, string]> = { float: ['둥실둥실!', '10초 동안 몸이 가벼워요'], slip: ['미끌미끌!', '10초 동안 바닥이 미끄러워요'], gust: ['돌풍이다!', '10초 동안 바람이 밀어요'] };
const ZONE: Record<string, string> = { beach: '해변이 가라앉아요', bridge: '다리가 가라앉아요', cliff: '절벽이 가라앉아요', outer: '광장 양옆이 무너져요', south: '광장 남쪽이 무너져요' };

export class Hud {
  private toastT = 0; private caps: { t: number; h: string }[] = [];
  constructor(private set: Settings) {}
  toast(s: string, t = 1.8) { const e = $('#toast'); e.textContent = s; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); this.toastT = t; }
  caption(text: string, dir: number | null) { if (!this.set.captions) return; const a = dir === null ? '' : arrow(dir) + ' '; this.caps = this.caps.filter((c) => c.h !== a + text).slice(-1); this.caps.push({ t: 1.8, h: a + text }); }
  private rushed = false;
  reset() { this.rushed = false; this.toastT = 0; $('#toast').textContent = ''; this.caps = []; }

  onEvent(e: SimEvent, c: HudCtx) {
    const me = c.me, dir = e.x !== undefined ? c.relDir(e.x, e.z!) : null;
    switch (e.type) {
      case 'round.start': this.toast(c.sim.teams ? `${TEAMS[c.sim.team(me)].name}! 먼저 다리부터 펼쳐요` : '줄을 당겨 다리를 펼쳐요!'); break;
      case 'bridge.open': this.toast('다리가 열렸다!'); this.caption('나무 걸쇠 찰칵', null); break;
      case 'cliff.open': this.toast('광장으로!'); break;
      case 'door.open': if (!c.sim.contest) this.caption('덩굴문이 열린다', dir); break;
      case 'banana.spawn': this.toast('황금 바나나가 나왔다!', 2.4); this.caption('묵직한 금속 울림', dir); break;
      case 'banana.pick': if (e.slot === me) this.toast('바나나를 들면 느려져요', 1.5); this.caption(`${e.slot! + 1}번이 바나나를 집었다`, e.slot === me ? null : dir); break;
      case 'banana.drop': case 'banana.throw': this.caption('바나나가 튄다', dir); break;
      case 'banana.return': this.caption('바나나가 돌아온다', dir); break;
      case 'floor.warn': if (e.info !== 'bridge') this.caption('밧줄 끊어지는 소리', null); break;
      case 'balloon.ready': this.toast('지금 탑승 가능', 2.2); this.caption('버너가 켜진다', dir); break;
      case 'board.start': this.caption(`${e.slot! + 1}번 탑승 시작`, e.slot === me ? null : dir); break;
      case 'board.cancel': if (e.info !== 'timeout' && e.info !== 'judge') this.caption('탑승이 끊겼다, 탄 만큼은 남는다', null); break;
      case 'rescue.ok': if (e.other === me || e.slot === me) this.toast(e.other === me ? `${e.slot! + 1}번이 구해 줬다!` : '구했다!', 1.4); break;
      case 'npc.arrive': this.caption('구조 원숭이가 돕는 중', null); break;
      case 'rope.wait': if (e.n! < 3 && dir !== null) this.caption('팽팽한 줄, 한 명 더!', dir); break;
      case 'mood.start': this.toast(MOODS[e.info!][0], 2.2); this.caption('섬이 변덕을 부린다', null); break;
      case 'snack.pick': if (e.slot === me) this.toast(SN[e.n!], 1.2); break;
      case 'weapon.pick': if (e.slot === me) this.toast(WP[e.n!] + '!', 1.2); break;
      case 'weapon.fire': if (e.slot !== me && e.n! > 1) this.caption(['', '', '바주카 발사음', '칼 휘두르는 소리', '폭탄 던지는 소리', '새총 당기는 소리'][e.n!], dir); break;
      case 'weapon.empty': if (e.slot === me) this.caption(e.n === WEAPON.sword ? '칼이 부러졌다' : '다 썼다', null); break;
      case 'boom': this.caption('펑!', dir); break;
      case 'pass': this.toast(e.slot === me ? '나이스 패스!' : `${e.other! + 1}번에서 ${e.slot! + 1}번으로 패스`, 1.4); break;
      case 'slip': if (e.slot === me) this.toast('미끄덩!', 1.2); this.caption('미끄러지는 소리', dir); break;
      case 'nut.hit': this.caption('코코넛이 통!', dir); break;
      case 'bubble.pop': this.caption('거품이 퐁', dir); break;
      case 'pad.bounce': if (e.slot === me) this.caption('버섯이 튕긴다', null); break;
      case 'target.hit': this.caption('과녁 명중!', dir); break;
      case 'ping': this.caption(`${e.slot! + 1}번: 여기로 와!${e.n ? ` (${e.n}명)` : ''}`, dir); break;
      case 'grab.start': if (e.other === me) this.caption(`잡혔다! ${KEYS[c.device].jump}로 빠져나와요`, null); break;
    }
  }

  update(dt: number, c: HudCtx) {
    const s = c.sim, me = s.players[c.me], b = s.banana, K = KEYS[c.device];
    if ((this.toastT -= dt) <= 0) $('#toast').textContent = '';
    this.caps.forEach((x) => (x.t -= dt)); this.caps = this.caps.filter((x) => x.t > 0); html($('#cap'), this.caps.map((x) => `<span>${x.h}</span>`).join(''));
    const left = Math.max(0, Math.ceil(390 - s.time)), te = $('#time'); te.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; te.classList.toggle('low', left <= 30); if (left <= 60 && left > 57 && s.contest && !this.rushed) { this.rushed = true; this.toast('마지막 1분! 두 배로 빨리 타요', 2.6); }

    // 목표
    let h = '', p = '', pips = '';
    if (s.countdown > 0) { h = '준비!'; p = s.teams ? `${[me, ...s.mates(me)].map((q) => q.slot + 1).sort().join('·')}번이 한 팀이에요` : '길은 함께, 열기구는 한 자리'; }
    else if (!s.bridgeOpen) { h = '두 명씩 줄을 당겨요'; p = me.use?.kind === 'handle' && !both(s, me.use.a) ? '반대편 줄을 잡아 줘!' : '양쪽 손잡이를 함께 2초'; pips = s.ropes.map((r) => (r.locked ? '<div class="r ok">완료</div>' : `<div class="r"><span class="d ${r.holders[0] >= 0 ? 'on' : ''}"></span><span class="d ${r.holders[1] >= 0 ? 'on' : ''}"></span></div>`)).join(''); }
    else if (!s.pulley.done) { h = '좌우 도르래를 돌려요'; p = s.pulley.holders[0] && s.pulley.holders[1] ? '좋아, 계속!' : '양쪽에 한 명씩 필요해요'; pips = `<div class="r"><span class="d ${s.pulley.holders[0] ? 'on' : ''}"></span><span class="d ${s.pulley.holders[1] ? 'on' : ''}"></span></div><div class="bar" style="align-self:center"><b style="width:${((s.pulley.ticks / COOP.pulleyTotal) * 100).toFixed(1)}%"></b></div>`; }
    else if (!s.contest) { const n = Math.max(0, Math.ceil((s.bananaAt - s.tick) / 60)); h = `바나나까지 ${n}초`; p = '발판을 둘이 밟아 지름길을 열고, 코코넛으로 던지기를 연습해요'; pips = s.doors.map((d) => (d.open ? '<div class="r ok">열림</div>' : `<div class="r"><span class="d ${d.on[0] ? 'on' : ''}"></span><span class="d ${d.on[1] ? 'on' : ''}"></span></div>`)).join(''); }
    else if (s.holding(me)) { if (s.balloonReady) { h = '열기구로!'; p = s.teams ? '원 안에 서 있으면 타져요. 우리 편과 함께면 두 배' : '원 안에 서 있으면 타져요. 놓쳐도 탄 만큼 남아요'; } else { h = `${Math.ceil((s.balloonAt - s.tick) / 60)}초만 지켜요`; p = '열기구가 내려오면 탈 수 있어요'; } }
    else if (b.owner !== null && s.ally(b.owner, c.me)) { h = '우리 편이 들고 있어요'; p = s.balloonReady ? '열기구에 함께 서서 지켜요' : '상대를 막아 주세요'; }
    else if (b.owner !== null) { h = `${b.owner + 1}번이 들고 있다`; p = s.balloonReady ? '원 밖으로 밀어내요!' : '밀어서 떨어뜨려요'; }
    else { h = '바나나를 잡아요'; p = s.balloonReady ? (s.teams ? '먼저 타는 팀이 이겨요' : '열기구는 한 자리예요') : `열기구까지 ${Math.max(0, Math.ceil((s.balloonAt - s.tick) / 60))}초`; }
    html($('#goal h2'), h); html($('#goal p'), p); html($('#pips'), pips);

    const pc = (slot: number) => (s.balloonReady ? `style="--p:${Math.round(s.ride(slot) * 100)}%"` : ''), row = (q: (typeof s.players)[0]) => `<div ${s.teams ? '' : pc(q.slot)} class="${q.slot === c.me ? 'me ' : ''}${b.owner === q.slot ? 'has ' : ''}${q.dead ? 'out' : ''}">${badge(q.slot, q.char)}<span>${q.slot === c.me ? '나' : c.names[q.slot]}${b.owner === q.slot ? (b.state === 'BOARDING' ? ' 탑승 중' : ' 바나나') : q.hang ? ' 매달림' : ''}</span></div>`;
    html($('#who'), s.teams ? [0, 1].map((t) => `<section class="team" style="--t:${TEAMS[t].color}"><h4 ${pc(t * 5)}>${teamIcon(t)}<span>${TEAMS[t].name}</span></h4>${s.players.filter((q) => !s.out(q) && s.team(q.slot) === t).map(row).join('')}</section>`).join('') : s.players.map(row).join('')); $('#who').classList.toggle('duo', s.teams); $('#who').classList.toggle('trio', s.mode === 'trio');

    // 탑승 진행과 붕괴 예고
    const bd = b.state === 'BOARDING'; show($('#board'), bd); if (bd) { $('#board span').textContent = b.owner === c.me ? '타는 중! 버텨요' : `${b.owner! + 1}번 탑승 중`; $('#board b').style.width = (b.boardTicks / s.boardHold) * 100 + '%'; }
    const wr = [...s.world.warned].filter((r) => r !== 'bridge')[0]; show($('#warn'), !!wr); if (wr) { const n = Math.ceil((s.collapseTick(wr) - s.tick) / 60), ax = wr === 'outer' ? (me.x < 0 ? 1 : -1) : 0, az = wr === 'outer' ? 0 : -1; $('#warn .arr').textContent = arrow(c.relDir(me.x + ax * 10, me.z + az * 10)); $('#warn .t').textContent = ZONE[wr]; $('#warn .n').textContent = String(n); }

    // 가능한 행동 하나
    let a = '', prog = 0; const key = (k: string) => `<span class="key"><i class="ring"></i>${k}</span>`;
    if (!s.ended && s.countdown === 0) {
      if (me.dead) a = `다시 올라오는 중 ${Math.ceil(me.dead / 60)}`;
      else if (me.hang) { a = `${key(K.jump)}놓기 <small>동료를 기다려요 ${(me.hang / 60).toFixed(1)}</small>`; }
      else if (me.grabbedBy >= 0) a = key(K.jump) + (me.escape ? '빠져나가는 중' : '빠져나오기');
      else if (me.grabbing >= 0) a = key(K.atk) + '던지기';
      else {
        const u = me.use ?? s.findUse(me, c.aim); if (s.canBoard(me)) { a = '<b>타는 중! 원 안에서 버텨요</b>'; prog = s.ride(c.me); }
        if (u) {
          const label = { board: '꾹 눌러 탑승', rescue: '꾹 눌러 끌어올리기', handle: '꾹 눌러 줄 당기기', pulley: '꾹 눌러 돌리기', pickup: '바나나 줍기', coconut: '코코넛 줍기', weapon: '무기 바꾸기' }[u.kind]; a = key(K.use) + label;
          if (me.use) prog = u.kind === 'rescue' ? me.useTicks / COOP.rescueHold : u.kind === 'handle' ? s.ropes[u.a].ticks / COOP.ropeHold : u.kind === 'pulley' ? s.pulley.ticks / COOP.pulleyTotal : u.kind === 'board' ? b.boardTicks / s.boardHold : 0;
        } else if (me.coconut >= 0) a = key(K.atk) + '코코넛 던지기';
      }
    }
    show($('#act'), !!a); html($('#act'), a); $('#act').style.setProperty('--p', String(Math.round(prog * 100)));
    const hold = s.holding(me), hd = $('#hand'); show(hd, (s.contest || me.weapon > 0) && !s.ended && !me.dead); const arm = !hold && me.weapon; if (arm) html(hd, `${WEAPON_SVG[me.weapon]}<span><b>${WP[me.weapon]}</b><i class="ammo">${'<u></u>'.repeat(me.ammo)}${'<u class="x"></u>'.repeat(Math.max(0, ARMS[me.weapon].ammo - me.ammo))}</i></span><span class="key">${K.atk}</span>`); else html(hd, hold ? `<span class="key">${K.atk}</span>바나나 던지기` : `<span class="key">${K.atk}</span>밀기 <span class="key">${K.grab}</span>잡기`); hd.classList.toggle('cd', !hold && !arm && me.pushCd > 0); hd.classList.toggle('arm', !!arm);
    const am = $('#aim'), far = Math.min(ARMS[me.weapon].reach, 11), sh = !!arm && me.weapon !== WEAPON.sword && !s.ended && !me.dead && c.device !== 'touch'; show(am, sh); if (sh) { const q = c.project(me.x + Math.sin(c.aim) * far, me.y + 0.9, me.z + Math.cos(c.aim) * far); am.style.left = q.x * 100 + 'vw'; am.style.top = q.y * 100 + 'vh'; am.classList.toggle('cd', me.wcd > 0); }

    // 간식 칸과 섬의 변덕
    const it = $('#item'); show(it, !!me.item && !s.ended && c.device !== 'touch'); if (me.item) html(it, `${SNACK_SVG[me.item]}<span><b>${SN[me.item]}</b>${hold ? '들고 있을 땐 못 써요' : SNH[me.item]}</span><span class="key">${K.item}</span>`);
    const mo = $('#mood'); show(mo, !!s.mood.type); if (s.mood.type) { const [a1, b1] = MOODS[s.mood.type]; html(mo, `<b>${a1}</b> ${b1.replace('10', String(Math.ceil(s.mood.left / 60)))}${s.mood.type === 'gust' ? ' ' + arrow(c.relDir(me.x + s.mood.dir * 9, me.z)) : ''}`); }
    // 화면 밖 바나나
    const pt = $('#ptr'); let vis = s.contest && !hold && !s.ended && b.state !== 'ENDED'; if (vis) { const bx = b.returning ? b.rx : b.x, bz = b.returning ? b.rz : b.z, q = c.project(bx, b.returning ? 2 : b.y + 0.4, bz); vis = !q.on; if (vis) { const W = innerWidth * 0.9, H = innerHeight * 0.9; let dx = q.x - 0.5, dy = q.y - 0.5; if (q.behind) { dx = -dx; dy = Math.abs(dy) + 0.4; } const m = Math.max(Math.abs(dx) / 0.42, Math.abs(dy) / 0.34); dx /= m; dy /= m; pt.style.left = W * (0.5 + dx) + 'px'; pt.style.top = (innerHeight > innerWidth ? Math.max(0.3, Math.min(0.6, 0.5 + dy)) : 0.5 + dy) * H + 'px'; const d = Math.hypot(bx - me.x, bz - me.z), rot = (Math.atan2(dy * H, dx * W) * 180) / Math.PI; html(pt, `<svg viewBox="-8 -8 56 56"><g transform="rotate(${Math.round(rot / 5) * 5} 20 20)"><path d="M46 20l-10-8v16Z" fill="#173b40"/></g>${BANANA}</svg><span>${Math.round(d)}m</span>`); } } show(pt, vis);
  }
}
const both = (s: Simulation, i: number) => s.ropes[i].holders[0] >= 0 && s.ropes[i].holders[1] >= 0;
/** 카메라 기준 방향(0=앞, 시계방향 양수) → 화살표 */
/** 경기 기록으로 뽑는 칭호. 한 사람에 하나씩 */
export function awards(s: Simulation, names: string[]): { slot: number; title: string; why: string }[] {
  const T = s.tally, out: { slot: number; title: string; why: string }[] = [], used = new Set<number>(), add = (k: keyof (typeof T)[0], min: number, title: string, why: (n: number) => string) => { const r = T.map((t, i) => ({ i, n: t[k] })).filter((q) => !used.has(q.i) && q.n >= min).sort((a, b) => b.n - a.n)[0]; if (r) { used.add(r.i); out.push({ slot: r.i, title, why: why(r.n) }); } };
  add('saves', 1, '섬의 천사', (n) => `${n}명 구조`); add('slips', 2, '껍질 감별사', (n) => `${n}번 미끄덩`); add('hold', 900, '바나나 집착', (n) => `${Math.round(n / 60)}초 소지`); add('hits', 3, '한 방 대장', (n) => `${n}번 명중`); add('falls', 2, '바다 산책러', (n) => `${n}번 풍덩`); add('hurt', 3, '동네북', (n) => `${n}번 맞음`); add('snacks', 2, '간식 도둑', (n) => `${n}개 먹음`); void names; return out.slice(0, 4);
}
export const arrow = (a: number) => ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
