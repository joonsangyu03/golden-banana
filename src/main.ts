import './assets/fonts.css';
import * as THREE from 'three';
import { Match } from './bots/match';
import { GameAudio } from './audio/audio';
import { OrbitCam } from './render/camera';
import { Fx } from './render/fx';
import { furShared } from './render/fur';
import { Island } from './render/island';
import { IDLE_POSE, Monkey, type PoseInput } from './render/monkey';
import { Parlor } from './render/parlor';
import { Vista } from './render/vista';
import { bananaMesh } from './render/props';
import { Post } from './render/post';
import { Hand } from './render/arms';
import { bubbleMat } from './render/toys';
import { ICON, NAME, Open, purse, sprite } from './open/open';
import { END } from './open/story';
import { PRIZE, fresh, saveTrek, worn, type Who } from './open/eco';
import { NetClient, OnlineMatch } from './net/client';
import { logo, under } from './ui/marker';
import { Closet } from './ui/closet';
import { Chase } from './hunt/play';
import * as huntMap from './hunt/map';
import { TouchPad, isTouch } from './ui/touch';
import { Intro } from './ui/intro';
import { CHARS } from './sim/sim';
import { ARMS, DT, HIT, MODES, T, WEAPON, teamOf, type GameMode } from './sim/config';
import type { Cmd, SimEvent } from './sim/types';
import { BALLOON, PULLEYS, ROPES } from './sim/world';
import { EMOTE_SVG, Hud, NAMES, SNACK_SVG, TEAMS, WEAPON_SVG, awards, badge, teamIcon, type HudCtx } from './ui/hud';
import { HumanController } from './ui/input';
import { loadSettings, saveRound, saveSettings } from './ui/settings';

const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as E;
const V = THREE.Vector3, set = loadSettings();
type Mode = 'lobby' | 'play' | 'result' | 'world' | 'hunt';
const TOUCH = isTouch(), net = new NetClient(); if (TOUCH) document.body.classList.add('touch');
const tier = () => set.quality === 'low' || (set.quality === 'auto' && TOUCH) ? 'low' : 'high';
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }, esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

class Actor { // 원숭이 하나와 머리 위 배지, 발밑 면역 표시
  m: Monkey; badge: THREE.Sprite; immune: THREE.Mesh; banana: THREE.Group; coco: THREE.Mesh; mark: THREE.Sprite; px = 0; py = 0; pz = 0; pyaw = 0; x = 0; y = 0; z = 0; yaw = 0; spd = 0; splash = false; bub: THREE.Mesh; emo: THREE.Sprite; hand: Hand; foot: THREE.Mesh | null = null; ex = 0; ey = 0; ez = 0;
  constructor(scene: THREE.Scene, slot: number, me: boolean, team = -1) {
    this.m = new Monkey(CHARS[slot]); scene.add(this.m.root); this.badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex(slot, me, team), depthTest: true, transparent: true, toneMapped: false })); this.badge.scale.setScalar(0.36); scene.add(this.badge);
    const ig = new THREE.BufferGeometry(), v: number[] = []; for (let i = 0; i < 14; i++) { const r = new THREE.RingGeometry(0.46, 0.53, 3, 1, (i / 14) * 6.283, 0.26).rotateX(-Math.PI / 2).toNonIndexed(); v.push(...(r.attributes.position.array as Float32Array)); } ig.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); this.immune = new THREE.Mesh(ig, new THREE.MeshBasicMaterial({ color: '#ffffff', depthWrite: false, transparent: true, side: THREE.DoubleSide })); scene.add(this.immune);
    this.banana = bananaMesh(); this.banana.visible = false; this.banana.position.set(0, -0.16, 0.03); this.m.carry.add(this.banana); this.coco = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), new THREE.MeshStandardMaterial({ color: '#7b5a40', roughness: 0.95 })); this.coco.position.set(-0.16, 0.12, 0.06); this.coco.visible = false; this.m.carry.add(this.coco);
    this.bub = new THREE.Mesh(new THREE.SphereGeometry(0.88, 32, 24), bubbleMat); this.bub.visible = false; scene.add(this.bub); this.emo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); this.emo.visible = false; scene.add(this.emo);
    this.hand = new Hand(this.m.carry); if (team >= 0) { const c = TEAMS[team].color; this.m.scarf(c); this.foot = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); scene.add(this.foot); }
    this.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: bananaTex(), transparent: true, depthTest: false, toneMapped: false })); this.mark.scale.setScalar(0.34); this.mark.visible = false; scene.add(this.mark);
  }
  dispose(scene: THREE.Scene) { scene.remove(this.m.root, this.badge, this.immune, this.mark, this.bub, this.emo); if (this.foot) scene.remove(this.foot); }
}
const svgTex = (svg: string, size = 128) => { const c = document.createElement('canvas'); c.width = c.height = size; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const i = new Image(); i.onload = () => { c.getContext('2d')!.drawImage(i, 0, 0, size, size); t.needsUpdate = true; }; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); return t; };
const tcache = new Map<string, THREE.Texture>(); const memo = (k: string, f: () => THREE.Texture) => { if (!tcache.has(k)) tcache.set(k, f()); return tcache.get(k)!; };
const badgeTex = (s: number, me: boolean, team = -1) => memo('b' + s + me + team, () => svgTex(badge(s, CHARS[s]).replace('<svg viewBox="0 0 40 40"', `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-4 -4 48 48"`).replace('</svg>', (team >= 0 ? `<circle cx="20" cy="20" r="21.5" fill="none" stroke="${TEAMS[team].color}" stroke-width="4.5"/>` : '') + (me ? `<circle cx="20" cy="20" r="${team >= 0 ? 17.6 : 22}" fill="none" stroke="#fff" stroke-width="${team >= 0 ? 1.6 : 3}"/></svg>` : '</svg>'))));
const emoTex = (n: number) => memo('e' + n, () => svgTex(EMOTE_SVG[n]));
const bananaTex = () => memo('ban', () => svgTex('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 44 44"><path d="M9 9c0 17 9 27 24 28 3 .2 5-3 2-5C23 29 18 21 17 8c-.3-4-8-3-8 1Z" fill="none" stroke="#FFBE28" stroke-width="4" stroke-linejoin="round"/></svg>'));

class Game {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); orbit = new OrbitCam(); audio = new GameAudio(set.vol); hud = new Hud(set); fx!: Fx; match!: Match | OnlineMatch; online: OnlineMatch | null = null; post: Post | null = null; pad: TouchPad | null = null; names: string[] = CHARS.map((c) => NAMES[c]); island!: Island; actors: Actor[] = []; human!: HumanController; npcs: Monkey[] = []; pings: { m: THREE.Group; t: number }[] = [];
  mode: Mode = 'lobby'; paused = false; synced = true; round = 0; acc = 0; last = 0; me = set.slot; prevBan = new V(); resultT = 0; lobbyT = 0; shown = false; autoplay = false; slow = 0; good = 0; ratio = 1; layers = 18; frames = 0; manual = false; cine = false; statsSaved = false; prevCount = 4; gm: GameMode = set.mode;
  constructor() {
    // 털의 alpha-to-coverage 값이 페이지 배경과 섞이지 않도록 불투명 캔버스를 쓴다
    const cv = $<HTMLCanvasElement>('#c'), gl = cv.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('WebGL2');
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: cv, context: gl, antialias: true })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; this.scene.fog = new THREE.Fog('#c9e2de', 60, 260); this.tune();
    this.fx = new Fx(this.scene); this.env(); this.resize(); addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { if (this.cine) return; if (document.hidden) { if (this.mode === 'play' && !this.online) this.pause(); this.audio.suspend(); } else if (!this.paused) this.audio.resume(this.match.sim.banana.state === 'BOARDING'); else if (this.audio.ctx) this.audio.resume(false); });
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('#load').textContent = '그래픽이 멈췄어요. 새로고침해 주세요.'; $('#load').classList.remove('hide'); });
  }
  /** 대기 화면의 응접실. 처음 쓸 때 만든다 */
  private room_: Parlor | null = null;
  get parlor() { return (this.room_ ??= new Parlor(this.orbit.cam, CHARS, this.scene.environment, this.renderer, tier() === 'low')); }
  private view_: Vista | null = null;
  /** 첫 화면의 풍경 */
  get vista() { return (this.view_ ??= new Vista(this.orbit.cam, CHARS, this.scene.environment, this.renderer, tier() === 'low')); }
  /** 오픈월드 */
  open: Open | null = null; front = true; private scn: 'normal' | 'p0' = 'normal';
  world(peel = false) {
    this.audio.unlock(); this.audio.resume(false); this.flash(); this.human?.dispose(); this.pad?.dispose(); this.pad = null; this.mode = 'world'; this.paused = false; this.online = null; net.match = null; this.audio.resetRound(); const h = (this.human = new HumanController(this.renderer.domElement, this.orbit, set)); h.onPause = () => this.pause(); if (TOUCH) { this.pad = new TouchPad(this.orbit, set); h.touch = this.pad; h.device = 'touch'; } for (const q of ['#hud', '#title', '#front', '#result', '#pause', '#net']) $(q).classList.add('hide'); $('#touch').classList.toggle('hide', !this.pad); $('#menu').classList.remove('hide'); document.body.classList.remove('lobby'); document.body.classList.add('world'); this.resize();
    this.open = new Open({ gl: this.renderer, orbit: this.orbit, audio: this.audio, env: this.scene.environment, low: tier() === 'low', set, human: h, pad: this.pad }); this.open.onMatch = () => { this.shut(); this.front = false; this.lobby(); }; h.enabled = true; h.lock(); this.renderer.domElement.focus(); if (peel) this.open.show('bag');
  }
  /** 술래잡기. 고르는 화면부터 시작한다 */
  chase: Chase | null = null;
  hunt() {
    this.audio.unlock(); this.audio.resume(false); this.flash(); if (this.open) this.shut(); this.human?.dispose(); this.pad?.dispose(); this.pad = null; this.mode = 'hunt'; this.paused = false; this.online = null; net.match = null; this.audio.resetRound(); const h = (this.human = new HumanController(this.renderer.domElement, this.orbit, set)); h.onPause = () => this.pause(); if (TOUCH) { this.pad = new TouchPad(this.orbit, set); h.touch = this.pad; h.device = 'touch'; } for (const q of ['#hud', '#title', '#front', '#result', '#pause', '#net', '#touch', '#menu']) $(q).classList.add('hide'); document.body.classList.remove('lobby'); document.body.classList.add('hunt'); this.resize();
    this.chase = new Chase({ gl: this.renderer, orbit: this.orbit, audio: this.audio, env: this.scene.environment, low: tier() === 'low', set, human: h, pad: this.pad }); this.chase.onHome = () => { this.unhunt(); this.front = true; this.lobby(); }; this.chase.onState = (s) => $('#menu').classList.toggle('hide', s !== 'play'); this.audio.setMusic('dark');
  }
  unhunt() { this.chase?.dispose(); this.chase?.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); this.chase = null; document.body.classList.remove('hunt', 'run'); }
  /** 오픈월드를 접는다. 기록은 남는다 */
  shut() { this.open?.dispose(); this.open?.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh) { m.geometry.dispose(); } }); this.open = null; document.body.classList.remove('world'); }
  /** 온라인 방 상태를 응접실에 옮긴다 */
  seat() { if (!net.room) { this.vista.trek = this.front && $('#net').classList.contains('hide'); this.vista.who = purse.s.who ?? 'maru'; this.vista.wear = purse.s.wear; this.vista.mode = set.mode; this.vista.me = set.slot % MODES[set.mode].size; return; } const p = this.parlor, r = net.room; p.view = r ? 'room' : 'home'; p.mode = r ? r.mode : set.mode; p.me = r ? r.you : set.slot % MODES[set.mode].size; p.on = CHARS.map((_, i) => !r || r.seats.some((s) => s.slot === i)); }
  /** 이름표를 원숭이 발치에 맞춘다 */
  plates() { if (!net.room) return; const v = new V(), cam = this.orbit.cam; document.querySelectorAll<HTMLElement>('#seats [data-s]').forEach((e) => { v.copy(this.parlor.foot(+e.dataset.s!)).project(cam); e.style.left = (v.x * 0.5 + 0.5) * 100 + '%'; e.style.top = (-v.y * 0.5 + 0.5) * 100 + '%'; }); }
  /** 화질 단계. 휴대폰은 가벼운 쪽에서 시작한다 */
  tune() { const low = tier() === 'low'; document.body.classList.toggle('low', low); this.layers = low ? 8 : 18; this.ratio = Math.min(devicePixelRatio || 1, low ? (TOUCH ? 1.35 : 1) : 1.5); if (low) this.post = null; else this.post ??= new Post(this.renderer, 4); this.slow = this.good = this.frames = 0; this.base = null; this.locked = false; }
  private env() { const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), c: number[] = [], p = g.attributes.position, a = new THREE.Color('#e4d6bd'), h = new THREE.Color('#dfeeea'), z = new THREE.Color('#7fb2c4'); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, k = y < 0 ? h.clone().lerp(a, Math.min(1, -y * 3)) : h.clone().lerp(z, Math.sqrt(y)); c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const sun = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 12, 9) })); sun.position.set(-5, 6, 4); s.add(sun); const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 0.5; pm.dispose(); }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); this.post?.size(Math.round(w * this.ratio), Math.round(h * this.ratio)); const asp = (this.orbit.cam.aspect = w / h); this.orbit.cam.fov = Math.max(52, Math.min(78, (2 * Math.atan(Math.tan(0.35) / asp) * 180) / Math.PI)); /* 세로 화면은 좌우 시야 40°를 지키도록 위아래를 넓힌다 */ this.orbit.cam.updateProjectionMatrix(); }

  /** 새 경기. 이전 경기의 입력 리스너, 메시, 루프는 모두 정리한다 */
  build(mode: Mode, scenario: 'normal' | 'p0' = 'normal', seed = (Math.random() * 1e9) | 0, netRound = 0, gm: GameMode = scenario === 'p0' ? 'solo' : set.mode) {
    if (this.open) this.shut(); if (this.chase) this.unhunt(); this.scn = scenario; this.human?.dispose(); this.island?.dispose(this.scene); this.actors.forEach((a) => a.dispose(this.scene)); this.npcs.forEach((n) => this.scene.remove(n.root)); this.npcs = []; this.pings.forEach((p) => this.scene.remove(p.m)); this.pings = []; this.audio.resetRound(); this.hud.reset(); this.pad?.dispose(); this.pad = null; this.flash();
    this.gm = gm; this.me = netRound ? net.room!.you : set.slot % MODES[gm].size; this.round++; this.human = new HumanController(this.renderer.domElement, this.orbit, set); this.human.onPause = () => this.pause(); if (TOUCH && mode === 'play') { this.pad = new TouchPad(this.orbit, set); this.human.touch = this.pad; this.human.device = 'touch'; } $('#touch').classList.toggle('hide', !this.pad);
    this.online = netRound ? new OnlineMatch(seed, netRound, this.me, this.human, (b) => net.bin(b), gm) : null; net.match = this.online; this.names = CHARS.map((c, i) => (netRound ? net.room!.seats.find((q) => q.slot === i)?.name ?? NAMES[c] + ' 봇' : NAMES[c]));
    this.match = this.online ?? new Match({ seed, roundId: this.round, scenario, mode: gm }, mode === 'lobby' || this.autoplay ? new Map() : new Map([[this.me, this.human]])); this.island = new Island(this.match.sim, this.scene, tier() === 'low'); this.island.keyMode = mode === 'lobby' ? 'lobby' : 'play'; this.island.puff = (x, y, z) => this.fx.burst(x, y, z, 1, '#fff1dc', { sp: 0.3, up: 0.3, s: 0.12, life: 0.5 }); if (scenario === 'p0') this.island.sync();
    this.actors = this.match.sim.players.map((p) => { const a = new Actor(this.scene, p.slot, p.slot === this.me && mode !== 'lobby', gm === 'solo' ? -1 : teamOf(p.slot, gm)); a.px = a.x = p.x; a.py = a.y = p.y; a.pz = a.z = p.z; a.pyaw = a.yaw = p.yaw; return a; });
    this.orbit.yaw = Math.PI; this.orbit.pitch = (18 * Math.PI) / 180; this.orbit.shakeOn = set.shake; this.orbit.snap(); this.acc = 0; this.resultT = 0; this.shown = false; this.statsSaved = false; this.prevCount = 4; this.paused = false; this.mode = mode; const b = this.match.sim.banana; this.prevBan.set(b.x, b.y, b.z);
    $('#hud').classList.toggle('hide', mode === 'lobby'); $('#title').classList.toggle('hide', mode !== 'lobby' || this.front); $('#front').classList.toggle('hide', mode !== 'lobby' || !this.front); if (mode === 'lobby') frontUi(); $('#result').classList.add('hide'); $('#pause').classList.add('hide'); if (mode !== 'lobby') $('#net').classList.add('hide'); $('#menu').classList.toggle('hide', mode !== 'play'); document.body.classList.toggle('hc', set.contrast); document.body.classList.toggle('lobby', mode === 'lobby'); furShared.uWind.value = 1; if (mode !== 'lobby') this.resize();
  }
  flash() { const f = $('#fade'); f.classList.add('on'); void f.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); }
  /** 온라인 경기 시작(또는 진행 중인 방에 합류) */
  begin(seed: number, round: number, gm: GameMode = 'solo') { this.synced = false; this.audio.unlock(); this.audio.resume(false); this.build('play', 'normal', seed, round, gm); this.human.enabled = true; this.human.lock(); this.audio.setMusic('coop'); }
  lobby() { this.lobbyT = 0; this.build('lobby', 'normal', 7); this.audio.setMusic('coop'); }
  start(scenario: 'normal' | 'p0' = 'normal', seed?: number) { this.audio.unlock(); this.audio.resume(false); this.build('play', scenario, seed); this.human.enabled = true; this.human.lock(); this.renderer.domElement.focus(); this.audio.setMusic(scenario === 'p0' ? 'contest' : 'coop'); }
  pause() { if (this.mode === 'hunt') { if (this.paused || this.chase?.state !== 'play') return; this.paused = true; this.human.enabled = false; this.human.clear(); this.human.unlock(); this.audio.suspend(); $('#ptitle').textContent = '잠깐 멈춤'; $('#resume').textContent = '계속하기'; $('#quit').classList.remove('hide'); keysUi(HUNT_KEYS); $('#pause').classList.remove('hide'); $('#resume').focus({ preventScroll: true }); return; } if (this.mode === 'world') { const o = this.open!; if (this.paused || o.panel || o.k.talk?.choice) return; this.paused = true; this.human.enabled = false; this.human.clear(); this.human.unlock(); o.k.save(); this.audio.suspend(); $('#ptitle').textContent = '잠깐 멈춤'; $('#resume').textContent = '계속하기'; $('#quit').classList.remove('hide'); keysUi(TREK_KEYS); $('#pause').classList.remove('hide'); $('#resume').focus({ preventScroll: true }); return; } keysUi(KEYS); if (this.mode !== 'play' || this.paused || this.match.sim.ended) return; this.paused = true; this.human.enabled = false; this.human.clear(); this.human.unlock(); if (!this.online) this.audio.suspend(); $('#ptitle').textContent = this.online ? '메뉴 (경기는 계속돼요)' : '잠깐 멈춤'; $('#resume').textContent = '계속하기'; $('#quit').classList.remove('hide'); $('#pause').classList.remove('hide'); $('#resume').focus({ preventScroll: true }); }
  resume() { saveSettings(set); this.audio.apply(); this.orbit.shakeOn = set.shake; document.body.classList.toggle('hc', set.contrast); $('#pause').classList.add('hide'); if ((this.mode === 'world' || this.mode === 'hunt') && this.paused) { this.paused = false; this.human.enabled = true; this.human.lock(); this.renderer.domElement.focus(); this.audio.resume(false); } if (this.mode === 'play' && this.paused) { this.paused = false; this.human.enabled = true; this.human.lock(); this.renderer.domElement.focus(); this.audio.resume(this.match.sim.banana.state === 'BOARDING'); } }

  private step() {
    for (const [i, p] of this.match.sim.players.entries()) { const a = this.actors[i]; a.px = p.x; a.py = p.y; a.pz = p.z; a.pyaw = p.yaw; } const b = this.match.sim.banana; this.prevBan.set(b.x, b.y, b.z);
    for (const e of this.match.step()) this.event(e);
    if (this.online && !this.synced && this.online.snaps > 0) { this.synced = true; this.island.sync(); if (this.match.sim.contest) this.audio.setMusic('contest'); }
    if (this.online) this.online.err.forEach((e, i) => { const a = this.actors[i]; a.ex += e.x; a.ey += e.y; a.ez += e.z; e.x = e.y = e.z = 0; });
    const s = this.match.sim, n = Math.ceil(s.countdown / 60); if (n !== this.prevCount && this.mode === 'play') { if (n > 0 && n < 4) { this.hud.toast(String(n), 0.95); this.audio.count(false); } else if (n === 0) this.audio.count(true); this.prevCount = n; }
  }
  private event(e: SimEvent) {
    this.island.onEvent(e); if (this.mode === 'lobby') return; this.audio.onEvent(e, CHARS); this.hud.onEvent(e, this.ctx()); const fx = this.fx, x = e.x ?? 0, y = e.y ?? 0, z = e.z ?? 0;
    switch (e.type) {
      case 'foot.land': fx.burst(x, y + 0.05, z, 7, e.info === 'sand' ? '#efe0c2' : '#e6e2cf', { sp: 1.6, up: 0.6 }); break;
      case 'foot.jump': fx.burst(x, y + 0.05, z, 4, '#efe6d2', { sp: 1, up: 0.4 }); break;
      case 'body.hit': fx.burst(x, y + 0.7, z, 12, '#fffaf0', { sp: 2.8, up: 2, s: 0.08 }); if (e.slot === this.me) this.orbit.kick(0.5); break;
      case 'rescue.ok': fx.burst(x, y + 0.6, z, 10, '#f1a9a0', { sp: 1.8, up: 2.2, s: 0.07 }); break;
      case 'rope.lock': fx.burst(x, 1.4, z, 14, '#8fd0c4', { sp: 2, up: 2 }); break;
      case 'banana.pick': this.actors[e.slot!].m.steal(); break;
      case 'banana.spawn': fx.burst(x, y + 0.7, z, 26, '#FFBE28', { sp: 3, up: 4, s: 0.07, g: 6, life: 1 }); this.audio.setMusic('contest'); break;
      case 'banana.land': fx.burst(x, y + 0.1, z, 8, '#FFBE28', { sp: 1.8, up: 1.4, s: 0.05 }); break;
      case 'board.start': this.audio.setMusic('board'); break; case 'board.cancel': if (e.info !== 'timeout') this.audio.setMusic('contest'); break;
      case 'target.hit': fx.burst(x, y, z, 14, '#ea7a63', { sp: 2, up: 2 }); break;
      case 'floor.collapse': this.orbit.kick(0.9); break;
      case 'pad.bounce': this.island.toys.bounce(x, z); fx.burst(x, y + 0.3, z, 9, '#fff1dc', { sp: 2, up: 2.4 }); break;
      case 'snack.pick': fx.burst(x, y + 0.8, z, 9, '#8fe0d2', { sp: 1.6, up: 2, s: 0.06 }); break;
      case 'snack.use': if (e.n === 1) fx.burst(x, y + 0.6, z, 12, '#ff8a4a', { sp: 2.2, up: 1.5, s: 0.08 }); break;
      case 'weapon.pick': fx.burst(x, y + 0.9, z, 10, '#ff9b83', { sp: 1.6, up: 2, s: 0.06 }); break;
      case 'weapon.fire': if (e.n === WEAPON.sword) { const a = this.actors[e.slot!]; this.island.arms.slash(a.x, a.y + 0.75, a.z, this.match.sim.players[e.slot!].yaw); } else if (e.n !== WEAPON.bomb) fx.burst(x, y, z, e.n === WEAPON.bazooka ? 12 : 4, '#fff1dc', { sp: e.n === WEAPON.bazooka ? 2 : 0.9, up: 0.5, s: e.n === WEAPON.bazooka ? 0.12 : 0.06, life: 0.3 }); if (e.slot === this.me && e.n === WEAPON.bazooka) this.orbit.kick(0.3); break;
      case 'weapon.hit': fx.burst(x, y + 0.8, z, 8, e.n === WEAPON.gun ? '#ff8a66' : '#fffaf0', { sp: 2.2, up: 1.6, s: 0.06 }); if (e.slot === this.me) this.orbit.kick(0.2); break;
      case 'boom': { this.island.arms.boom(x, y, z, ARMS[e.n!].radius); fx.burst(x, y, z, 22, '#fff1dc', { sp: 4.6, up: 3.4, s: 0.16, life: 0.7 }); fx.burst(x, y, z, 14, e.n === WEAPON.bomb ? '#ef6b63' : '#7b5a40', { sp: 5, up: 4, s: 0.08, g: 9, life: 0.9 }); const m = this.match.sim.players[this.me], d = Math.hypot(m.x - x, m.z - z); if (d < 11) this.orbit.kick(0.75 * (1 - d / 11)); break; }
      case 'pass': fx.burst(x, y + 0.9, z, 12, '#FFBE28', { sp: 1.8, up: 2, s: 0.05 }); this.actors[e.slot!].m.steal(); break;
      case 'slip': fx.burst(x, y + 0.1, z, 10, '#a9c464', { sp: 2.4, up: 1.6, s: 0.06 }); break;
      case 'nut.hit': fx.burst(x, y + 0.9, z, 12, '#fff6e5', { sp: 2.6, up: 1.8, s: 0.06 }); break;
      case 'bubble.pop': fx.burst(x, y + 0.7, z, 16, '#cdeffa', { sp: 2.8, up: 2, s: 0.05 }); break;
      case 'ping': { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false }), r = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 36).rotateX(-Math.PI / 2), m), c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 4), m); c.rotation.x = Math.PI; c.position.y = 1.5; g.add(r, c); g.position.set(x, y + 0.06, z); this.scene.add(g); this.pings.push({ m: g, t: 3 }); break; }
      case 'round.win': case 'round.fail': if (this.online) { const s = this.match.sim; s.ended = true; s.winner = e.type === 'round.win' ? e.slot! : null; } $('#touch').classList.add('hide'); $('#menu').classList.add('hide'); $('#pause').classList.add('hide'); this.paused = false; this.mode = 'result'; this.resultT = 0; this.human.enabled = false; this.human.unlock(); $('#hud').classList.add('hide'); break;
    }
  }
  private ctx(): HudCtx {
    const cam = this.orbit.cam, v = new V(); return { sim: this.match.sim, me: this.me, aim: this.orbit.yaw, device: this.human.device, names: this.names.map(esc),
      project: (x, y, z) => { v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const behind = v.z > -0.1; v.applyMatrix4(cam.projectionMatrix); const sx = v.x * 0.5 + 0.5, sy = -v.y * 0.5 + 0.5; return { x: sx, y: sy, behind, on: !behind && sx > 0.03 && sx < 0.97 && sy > 0.04 && sy < 0.97 }; },
      relDir: (x, z) => { const p = this.match.sim.players[this.me], a = Math.atan2(x - p.x, z - p.z); return this.orbit.yaw - a; } };
  }

  frame(now: number) {
    const raw = Math.min(0.1, (now - this.last) / 1000 || 0.016); this.last = now; this.adapt(raw); this.advance(this.paused && !this.online ? 0 : raw); this.render();
  }
  /** 60fps를 못 내면 털 층과 해상도를 단계적으로 줄인다 */
  private ema = 0.016; private base: { dt: number; layers: number; ratio: number } | null = null; private locked = false;
  /** 느리면 털 층과 해상도를 한 단계씩 낮춘다. 낮춰도 빨라지지 않으면(화면 주사율이나 절전 제한) 원래 화질로 되돌리고 멈춘다 */
  private adapt(dt: number) { this.ema += (dt - this.ema) * 0.04; if (set.quality !== 'auto' || this.locked || document.hidden || ++this.frames < 90) return; if (dt > 0.0215) { this.slow++; this.good = 0; } else { this.good++; if (this.good > 20) this.slow = Math.max(0, this.slow - 1); } if (this.slow > 45) { this.slow = 0; const o = this.base; if (!o) this.base = { dt: this.ema, layers: this.layers, ratio: this.ratio }; else if (this.ratio <= 1 && this.layers <= 12 && this.ema > o.dt * 0.9) { this.locked = true; this.layers = o.layers; this.ratio = o.ratio; this.resize(); return; } if (this.layers > 12) this.layers = 12; else if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.resize(); } else if (this.layers > 7) this.layers -= 2; else if (this.ratio > 0.7) { this.ratio -= 0.15; this.resize(); } } }

  advance(dt: number) {
    if (this.mode === 'world') { furShared.uTime.value += dt; furShared.uWind.value = 0.6; if (dt) this.open?.frame(dt); return; }
    if (this.mode === 'hunt') { if (dt) this.chase?.frame(dt); return; }
    if (this.mode === 'lobby') { furShared.uTime.value += dt; furShared.uWind.value = 0.35; this.lobbyT += dt; this.seat(); if (net.room) { this.parlor.update(dt); this.plates(); } else this.vista.update(dt); if (!this.paused) this.audio.tick(); return; }
    this.human.frame(dt); const s = this.match.sim;
    this.acc += dt; let n = 0; while (this.acc >= DT && n++ < 6) { this.step(); this.acc -= DT; } if (n >= 6) this.acc = 0;
    const k = Math.min(1, this.acc / DT), L = THREE.MathUtils.lerp; furShared.uTime.value += dt; this.lobbyT += dt; if (this.mode === 'result') this.resultT += dt;
    const camP = this.orbit.cam.position, npcRope = s.npc.active;
    s.players.forEach((p, i) => {
      const a = this.actors[i], jump = Math.hypot(p.x - a.px, p.z - a.pz) > 1.5 ? 1 : k; a.x = L(a.px, p.x, jump); a.y = L(a.py, p.y, jump); a.z = L(a.pz, p.z, jump); if (this.online) { const q = Math.exp(-11 * dt); a.ex *= q; a.ey *= q; a.ez *= q; a.x += a.ex; a.y += a.ey; a.z += a.ez; } let dy = (p.yaw - a.pyaw) % 6.28319; if (dy > Math.PI) dy -= 6.28319; if (dy < -Math.PI) dy += 6.28319; a.yaw = a.pyaw + dy * k;
      const v = Math.hypot(p.vx, p.vz) * (p.grounded || !p.dead ? 1 : 0), u = p.use?.kind; a.spd = v;
      const pose: PoseInput = { ...IDLE_POSE, speed: p.windup ? 0 : v, grounded: p.grounded, vy: p.vy, roll: p.roll / HIT.roll, hang: p.hang, grabbed: p.grabbedBy >= 0, grabbing: p.grabbing >= 0, carry: s.holding(p), boarding: s.banana.state === 'BOARDING' && s.holding(p) ? s.banana.boardTicks / s.boardHold : 0, windup: p.windup > 0, throwing: p.throwAnim / 18, work: u === 'handle' ? 'rope' : u === 'pulley' ? 'pulley' : u === 'rescue' ? 'rescue' : '', coconut: p.coconut >= 0 }; const armed = p.weapon && !s.holding(p) && p.coconut < 0 && !p.roll && !p.hang && !u && p.grabbing < 0 && this.mode === 'play' ? p.weapon : 0; if (armed) { const cd = ARMS[armed].cd, w = armed === WEAPON.sword ? 20 : 12, t = p.wcd - (cd - w); pose.weapon = armed; pose.fire = p.wcd > 0 && t > 0 && t <= w ? t / w : 0; } a.hand.set(armed, pose.fire);
      let yaw = a.yaw, y = a.y; if (p.pushCd > 72 && p.windup === 0 && p.pushCd <= 81) pose.throwing = 0.5;
      if (this.mode === 'result') this.resultPose(i, pose, a, (yy) => (yaw = yy), (yy) => (y = yy));
      a.m.root.position.set(a.x, y, a.z); a.m.root.rotation.y = yaw; a.m.root.visible = !(p.dead > 0 && (this.mode !== 'result' || s.out(p))) && y > -1.9 && !(this.mode === 'play' && i === this.me && this.orbit.dist < 1.25); if (!p.grounded && y < -0.5 && !a.splash && !p.dead) { a.splash = true; this.fx.burst(a.x, -0.5, a.z, 26, '#f4fbf8', { sp: 2.4, up: 5, s: 0.12, g: 11, life: 0.9 }); } if (y > 0) a.splash = false;
      const d = Math.hypot(camP.x - a.x, camP.z - a.z); a.m.setLayers(Math.round(this.layers * (d < 7 ? 1 : d < 13 ? 0.67 : d < 24 ? 0.45 : 0.28))); a.m.update(dt, pose);
      const bn = s.holding(p) || (this.mode === 'result' && s.winner === i); a.banana.visible = bn; a.coco.visible = p.coconut >= 0 && !bn; a.banana.position.set(0, -0.13, 0.05); a.banana.scale.setScalar(1.28); a.banana.rotation.x = -0.12;
      const ring = p.immune > 0 || p.protect > 0; if (a.foot) { a.foot.visible = a.m.root.visible && this.mode !== 'result' && !p.hang; a.foot.position.set(a.x, (s.world.ground(a.x, a.z, y + 0.3)?.y ?? y) + 0.035, a.z); } a.immune.visible = ring && this.mode === 'play' && !p.dead; a.immune.position.set(a.x, y + 0.04, a.z); a.immune.rotation.y += dt * 1.6; a.badge.visible = a.m.root.visible && this.mode === 'play'; a.badge.position.set(a.x, y + a.m.height + 0.24, a.z); const bs = THREE.MathUtils.clamp(d * 0.045, 0.24, 0.8); a.badge.scale.setScalar(bs);
      a.bub.visible = p.bubble > 0 && this.mode === 'play' && a.m.root.visible; if (a.bub.visible) { a.bub.position.set(a.x, y + 0.75, a.z); a.bub.scale.setScalar((1 + Math.sin(this.lobbyT * 5) * 0.03) * (p.bubble < 60 && (p.bubble >> 3) % 2 ? 0.92 : 1)); }
      if (p.boost > 0 && !this.paused && this.mode === 'play' && Math.random() < 0.5) this.fx.burst(a.x, y + 0.2, a.z, 1, '#ff9a5a', { sp: 0.6, up: 0.9, s: 0.1 });
      a.emo.visible = p.emoteT > 0 && p.emote > 0 && this.mode === 'play' && a.m.root.visible; if (a.emo.visible) { const m = a.emo.material as THREE.SpriteMaterial; m.map = emoTex(p.emote); const u = 1 - p.emoteT / 132, k = Math.min(1, u * 9) * bs * 2.3; a.emo.scale.set(k, k, 1); a.emo.position.set(a.x, y + a.m.height + 0.3 + bs * 1.55 + Math.sin(this.lobbyT * 6) * 0.03, a.z); a.badge.visible = a.badge.visible && true; }
      a.mark.visible = s.holding(p) && this.mode === 'play' && i !== this.me; a.mark.position.set(a.x - Math.sin(yaw) * 0.45, y + a.m.height + 0.24 + bs * 0.95, a.z - Math.cos(yaw) * 0.45); a.mark.scale.setScalar(bs * 1.05);
    });
    this.updateNpc(dt, npcRope);
    this.pings = this.pings.filter((p) => { p.t -= dt; p.m.children[1].position.y = 1.4 + Math.sin(p.t * 8) * 0.15; p.m.children[0].scale.setScalar(1 + ((3 - p.t) % 1) * 0.5); if (p.t <= 0) this.scene.remove(p.m); return p.t > 0; });
    this.fx.update(dt); const me = this.actors[this.me], b = s.banana, focus = new V(me.x, me.y, me.z);
    if (this.mode === 'play') this.orbit.update(dt || 0.0001, focus, s.world); else this.resultCam(dt);
    this.island.update(dt, focus, b.returning ? null : new V(L(this.prevBan.x, b.x, k), L(this.prevBan.y, b.y, k), L(this.prevBan.z, b.z, k)), 0, b.owner !== null);
    for (const o of this.island.palms) { const cr = o.userData.crown as THREE.Mesh, m = cr.material as THREE.MeshStandardMaterial, near = Math.hypot(o.position.x - camP.x, o.position.z - camP.z) < 3.6; m.transparent = near; m.opacity = near ? 0.22 : 1; m.depthWrite = !near; }
    this.audio.ear = { x: me.x, z: me.z, yaw: this.orbit.yaw }; if (!this.paused) this.audio.tick(); if (this.mode === 'play') { this.orbit.cam.updateMatrixWorld(); this.hud.update(dt, this.ctx()); if (this.pad) { const p = s.players[this.me]; this.pad.face({ use: !!s.findUse(p, this.orbit.yaw), hold: s.holding(p) || p.coconut >= 0 || p.grabbing >= 0, item: p.item && !s.holding(p) ? SNACK_SVG[p.item] : '', fight: s.contest, cd: 0, arm: p.weapon ? WEAPON_SVG[p.weapon] : '', ammo: p.ammo }); } }
  }

  /** 구조용 원숭이 두 마리: 튜브를 두르고 헤엄쳐 온다 */
  private updateNpc(dt: number, on: boolean) {
    if (on && !this.npcs.length) for (const id of ['AQUA', 'MINT'] as const) { const m = new Monkey(id, 10), r = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 12, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ea7a63', roughness: 0.6 })); r.position.y = 0.48; m.root.add(r); m.root.position.set(id === 'AQUA' ? -15 : 15, 0, 27); this.scene.add(m.root); this.npcs.push(m); }
    const n = this.match.sim.npc; this.npcs.forEach((m, k) => { m.root.visible = on; if (!on) return; const t = n.kind === 'rope' ? { x: ROPES[n.index].handles[k].x, z: 26.75, y: 0 } : { x: PULLEYS[k].x, z: 5.1, y: 2 }, q = m.root.position, d = Math.hypot(t.x - q.x, t.z - q.z), r = n.travel > 0 ? Math.min(1, dt * 60 / n.travel) : 1; q.x += (t.x - q.x) * r; q.z += (t.z - q.z) * r; q.y = this.match.sim.world.ground(q.x, q.z, 3)?.y ?? t.y; m.root.rotation.y = d > 0.3 ? Math.atan2(t.x - q.x, t.z - q.z) : Math.PI; m.update(dt, { ...IDLE_POSE, speed: d > 0.3 ? 6 : 0, work: n.working ? (n.kind === 'rope' ? 'rope' : 'pulley') : '' }); });
  }

  againUi() { const b = $<HTMLButtonElement>('#again'), wait = !!this.online && !net.host; b.disabled = wait; b.style.opacity = wait ? '.55' : ''; b.textContent = wait ? '방장을 기다려요' : '다시 하기'; $('#lobby').textContent = this.online ? '방으로' : '로비로'; }
  // 결과 연출 8초: 바구니 안 표정 2초 → 아래에서 손 흔드는 다섯 3초 → 결과 3초
  private losers() { const s = this.match.sim, w = s.winner; return this.actors.map((_, i) => i).filter((i) => !s.out(s.players[i]) && i !== w && !(w !== null && s.ally(i, w))); }
  private resultPose(i: number, pose: PoseInput, a: Actor, yaw: (v: number) => void, y: (v: number) => void) {
    const w = this.match.sim.winner, t = this.resultT; Object.assign(pose, IDLE_POSE);
    const s = this.match.sim; if (s.out(s.players[i])) return;
    if (i === w || (w !== null && s.ally(i, w))) { pose.result = 'win'; const crew = [w!, ...s.mates(s.players[w!]).map((q) => q.slot)].sort(), k = crew.indexOf(i) - (crew.length - 1) / 2; a.x = BALLOON.x + k * (crew.length > 2 ? 0.52 : 0.72); a.z = BALLOON.z + 0.22 - (crew.length > 2 && k ? 0.2 : 0); y(2.2 + this.island.rise + (this.island.balloon.position.y - 2 - this.island.rise)); yaw(-k * 0.35); return; }
    const L = this.losers(), n = L.indexOf(i), off = (n - (L.length - 1) / 2) * (this.orbit.cam.aspect < 0.8 ? 0.76 : 1.05); a.x = off; a.z = -42.1 + Math.abs(off) * 0.22; y(2); yaw(w === null ? 0 : Math.PI); pose.result = w === null ? 'lose' : t < 0.4 ? '' : 'wave';
  }
  private resultCam(dt: number) {
    const t = this.resultT, w = this.match.sim.winner, k = dt ? 1 - Math.exp(-dt * 4.5) : 0, bal = this.island.balloon.position;
    this.island.rise = t < 0.35 ? 0 : (t - 0.35) ** 2 * (w === null ? 0.22 : 0.17); if (this.island.rise > 26) this.island.rise = 26;
    if (w !== null && t < 2.2) { const f = new V(BALLOON.x, bal.y + 1.18, BALLOON.z); this.orbit.ease(f.clone().add(new V(0.35, 0.16, 1.75)), f, Math.max(k * 1.9, 0.05)); }
    else if (w === null && t < 2.2) { this.orbit.ease(new V(1.5, 3.6, -38.2), new V(0, bal.y + 0.8, BALLOON.z), k * 1.6); }
    else if (w !== null && t < 5.2) this.orbit.ease(new V(0.5, bal.y + 1.75, BALLOON.z + 1.25), new V(0, 2.55, -41.4), k * 1.7);
    else if (w !== null) this.orbit.ease(new V(3.2, 2.7, -31), new V(0, 4.4 + this.island.rise * 0.8, BALLOON.z), k * 1.3); else this.orbit.ease(new V(0.6, 3.25, -37.4), new V(0, 2.75, -43), k);
    if (t > 5 && !this.shown) { this.shown = true; const s = this.match.sim; $('#result h1').textContent = w === null ? '아무도 못 탔다!' : s.teams ? (s.ally(w, this.me) || w === this.me ? '우리 팀 탈출 성공!' : `${TEAMS[s.team(w)].name} 탈출!`) : w === this.me && !this.autoplay ? '혼자 탈출 성공!' : `${this.names[w]} 탈출!`; $('#result p').textContent = (s.endReason === 'judge' ? '시간 끝! 가장 많이 탄 쪽이 이겼어요 · ' : '') + `바나나 주인 ${s.stats.ownerChanges}번 바뀜 · 탑승 취소 ${s.stats.boardCancels}번 · 구조 ${s.stats.rescues}번`; $('#awards').innerHTML = awards(s, this.names).map((a) => `<div>${badge(a.slot, CHARS[a.slot])}<b>${a.title}</b><span>${esc(a.slot === this.me ? '나' : this.names[a.slot])}, ${a.why}</span></div>`).join(''); const won = w !== null && !this.autoplay && (w === this.me || (s.teams && s.ally(w, this.me))); $('#prize').innerHTML = this.scn === 'normal' && !this.autoplay ? `${ICON.gold}황금 바나나 ${won ? PRIZE.win : PRIZE.play}개를 얻었어요` : ''; this.againUi(); $('#result').classList.remove('hide'); $('#again').focus({ preventScroll: true }); }
    if (!this.statsSaved) { this.statsSaved = true; const s = this.match.sim; if (this.scn === 'normal' && !this.autoplay) { const p = purse.s; p.golden += w !== null && (w === this.me || (s.teams && s.ally(w, this.me))) ? PRIZE.win : PRIZE.play; p.matches++; saveTrek(p); } saveRound({ seed: s.seed, winner: s.winner, reason: s.endReason, seconds: +s.time.toFixed(2), me: this.me, ...s.stats }); }
  }
  render() { const c = this.orbit.cam, L = this.island, o = this.mode === 'world' ? this.open : this.mode === 'hunt' ? this.chase : null; if (o) { if (!this.post) { this.renderer.toneMappingExposure = o.exposure; this.renderer.render(o.scene, c); return; } const p = this.post; p.shafts = 0; p.warmth = 0.45; p.bloom = 0.46; p.render(o.scene, c, performance.now() / 1000, o.exposure, o.warm); return; } if (this.mode === 'lobby') { const r = net.room ? this.parlor : this.vista; if (!this.post) { this.renderer.toneMappingExposure = r.exposure * 1.05; this.renderer.render(r.scene, c); return; } const p = this.post; p.shafts = 0; p.warmth = net.room ? 0.85 : 0.55; p.bloom = net.room ? 0.42 : 0.5; p.render(r.scene, c, performance.now() / 1000, r.exposure, r.warm); return; } if (!this.post) { this.renderer.toneMappingExposure = L.exposure; this.renderer.render(this.scene, c); return; }
    const p = this.post, v = L.sunDir.clone().multiplyScalar(400).add(c.position).project(c), f = new V(); c.getWorldDirection(f); const face = f.dot(L.sunDir), out = Math.max(Math.abs(v.x), Math.abs(v.y)); p.sunScreen.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); p.shafts = face > 0 ? THREE.MathUtils.smoothstep(face, 0.25, 0.75) * (1 - THREE.MathUtils.smoothstep(out, 1.05, 1.7)) * (0.75 + L.dusk * 0.35) : 0; p.warmth = 0.4 + L.dusk * 0.6; p.bloom = 0.34 + L.dusk * 0.2; p.render(this.scene, c, performance.now() / 1000, L.exposure, L.sun.color); }
}

// ───────────── 메뉴
let game: Game; try { game = new Game(); } catch (e) { $('#load').textContent = '이 브라우저에서는 3D를 켤 수 없어요. 하드웨어 가속을 확인해 주세요.'; throw e; }
const KEYS: [string, string][] = TOUCH ? [['왼쪽 아래', '끌어서 이동'], ['그 밖의 빈 곳', '끌어서 시점'], ['큰 화살표', '점프, 잡혔을 때 탈출'], ['동그라미', '빨개지면 누르기: 줄·줍기'], ['열기구', '바나나를 들고 원 안에 서 있기'], ['밀기', '무기를 주우면 발사, 바나나는 던지기'], ['손바닥', '꾹 눌러 잡기, 이어서 던지기'], ['간식 칸', '주운 간식 쓰기'], ['핀', '여기로 와! 핑']] : [['W A S D', '이동'], ['마우스', '시점 (방향키도 가능)'], ['Space', '점프'], ['E', '줄·도르래·구조·줍기'], ['열기구', '바나나를 들고 원 안에 서 있기'], ['좌클릭', '밀기 / 무기 쏘기 / 바나나 던지기'], ['우클릭', '잡아당기기, 이어서 좌클릭으로 던지기'], ['R', '간식 쓰기'], ['1 2 3 4', '감정 표현'], ['Q', '여기로 와! 핑'], ['Esc · P', '멈춤']];
const TREK_KEYS: [string, string][] = TOUCH ? [['왼쪽 아래', '끌어서 이동'], ['그 밖의 빈 곳', '끌어서 시점'], ['큰 화살표', '점프'], ['동그라미', '빨개지면 누르기: 말하기·줍기·바치기'], ['밀기', '공격, 누르고 있으면 이어서'], ['둥근 그림 칸', '기술 둘과 궁극기. 가득 차면 빛나요'], ['핀', '구르기, 구르는 동안 다치지 않아요'], ['바나나', '먹고 둔갑 되살리기']] : [['W A S D', '이동'], ['마우스', '시점 (방향키도 가능)'], ['좌클릭', '공격, 누르고 있으면 이어서'], ['Q · R', '일반 기술 둘 (우클릭도 첫째 기술)'], ['T', '궁극기. 기운이 가득 차면'], ['Shift', '구르기, 구르는 동안 다치지 않아요'], ['Space', '점프, 바닥 고리는 뛰어넘기'], ['E', '말하기·줍기·바치기·낚시'], ['F', '바나나 먹고 둔갑 되살리기'], ['1 · 2', '주먹밥 · 번개 병'], ['B · K · L · M', '가방 · 기술 · 할 일 · 지도'], ['Esc · P', '멈춤']];
const HUNT_KEYS: [string, string][] = TOUCH ? [['왼쪽 아래', '끌어서 이동'], ['그 밖의 빈 곳', '끌어서 시점'], ['동그라미', '한 번 누르면 하던 일을 이어서: 초롱·구조·문'], ['큰 화살표', '담 넘기, 병풍 넘기기, 바늘 맞추기'], ['밀기', '술래의 후려치기'], ['둥근 그림 칸', '기술'], ['핀', '누르는 동안 살금살금, 발자국이 안 남아요']] : [['W A S D', '이동'], ['마우스', '시점 (방향키도 가능)'], ['E', '누르고 있기: 초롱·구조·문고리·망태'], ['Space', '담 넘기, 병풍 넘기기, 바늘 맞추기'], ['Shift', '살금살금 걷기, 발자국이 안 남아요'], ['좌클릭', '술래의 후려치기'], ['Q · R', '기술'], ['Esc · P', '멈춤']];
function keysUi(l: [string, string][]) { $('#keys').innerHTML = l.map(([k, v]) => `<div><span class="key">${k}</span><span>${v}</span></div>`).join(''); }
$('#keys').innerHTML = KEYS.map(([k, v]) => `<div><span class="key">${k}</span><span>${v}</span></div>`).join('') + (TOUCH ? '' : '<div><span class="key">패드</span><span>A 점프, X 행동, RT/LT 밀기·잡기, B 간식, Y 핑</span></div>');
function settingsUi() {
  const row = (l: string, c: string) => `<label><span>${l}</span>${c}</label>`, rng = (id: string, v: number, max = 1, min = 0) => `<input type="range" id="${id}" min="${min}" max="${max}" step="0.05" value="${v}">`, chk = (id: string, v: boolean) => `<input type="checkbox" id="${id}" ${v ? 'checked' : ''}>`;
  $('#set').innerHTML = row('시점 감도', rng('s-sens', set.sens, 2.5, 0.2)) + row('수직 반전', chk('s-inv', set.invertY)) + row('화면 흔들림', chk('s-shake', set.shake)) + row('고대비', chk('s-hc', set.contrast)) + row('방향 자막', chk('s-cap', set.captions)) + row('화질', `<select id="s-q"><option value="auto">자동</option><option value="high">높음</option><option value="low">가볍게</option></select>`) + row('전체 음소거', chk('s-mute', set.vol.mute)) + (['Master', 'Music', 'Ambience', 'SFX', 'Voice', 'UI'] as const).map((b) => row({ Master: '전체 음량', Music: '음악', Ambience: '배경음', SFX: '효과음', Voice: '목소리', UI: '안내음' }[b], rng('v-' + b, set.vol[b]))).join('');
  $<HTMLSelectElement>('#s-q').value = set.quality;
  $('#set').oninput = (e) => { const t = e.target as HTMLInputElement, n = +t.value; if (t.id === 's-sens') set.sens = n; else if (t.id === 's-inv') set.invertY = t.checked; else if (t.id === 's-shake') set.shake = t.checked; else if (t.id === 's-hc') set.contrast = t.checked; else if (t.id === 's-cap') set.captions = t.checked; else if (t.id === 's-mute') set.vol.mute = t.checked; else if (t.id === 's-q') { set.quality = t.value as typeof set.quality; game.tune(); game.resize(); } else if (t.id.startsWith('v-')) (set.vol as unknown as Record<string, number>)[t.id.slice(2)] = n; game.audio.apply(); saveSettings(set); };
}
const PROMISE = { solo: '길은 함께, 열기구는 한 자리', duo: '둘이 한 팀, 먼저 떠나는 팀이 이겨요', trio: '셋이 한 팀, 먼저 떠나는 팀이 이겨요' }, MODE_NAME = { solo: '개인전', duo: '2대2 팀전', trio: '3대3 팀전' };
function modeUi() { document.querySelectorAll<HTMLButtonElement>('.mode button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === (b.closest('#n2') && net.room ? net.room.mode : set.mode)))); $('#title .promise').textContent = PROMISE[set.mode]; }
const setMode = (m: GameMode) => { if (set.mode === m) return; set.mode = m; set.slot %= MODES[m].size; saveSettings(set); modeUi(); pickUi(); if (game.mode === 'lobby') { const on = !$('#net').classList.contains('hide'); game.lobby(); if (on) netUi(); } };
document.querySelectorAll<HTMLElement>('.mode').forEach((el) => (el.onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; game.audio.unlock(); game.audio.ui(); if (el.closest('#n2')) net.say({ t: 'mode', mode: b.dataset.m }); else setMode(b.dataset.m as GameMode); }));
function pickUi() { const { size, half } = MODES[set.mode]; $('#pick').className = set.mode; const th = game.parlor.thumbs; $('#pick').innerHTML = CHARS.slice(0, size).map((c, i) => `<button data-s="${i}" aria-pressed="${i === set.slot}" aria-label="${i + 1}번 ${NAMES[c]}${half ? ', ' + TEAMS[teamOf(i, set.mode)].name : ''}" style="--t:${half ? TEAMS[teamOf(i, set.mode)].color : '#8a6240'}"><img src="${th[i % 3]}" alt="">${badge(i, c)}</button>`).join(''); const t = half ? teamOf(set.slot, set.mode) : -1, c = CHARS[set.slot]; $('#me').innerHTML = `<img src="${th[set.slot % 3]}" alt=""><b>${esc(set.name || '이름 없는 원숭이')}</b><small>${t < 0 ? '개인전' : teamIcon(t) + TEAMS[t].name} · ${set.slot + 1}번 ${NAMES[c]}</small>`; }
/** 원숭이와 이름을 고르는 서랍 */
function drawer(on: boolean) { $('#drawer').classList.toggle('hide', !on); $<HTMLInputElement>('#hname').value = set.name; document.querySelectorAll<HTMLElement>('.tabs [data-t]').forEach((b) => b.setAttribute('aria-current', String((b.dataset.t === 'pick') === on))); }
$('.tabs').addEventListener('click', (e) => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-t]')?.dataset.t; if (!t) return; game.audio.unlock(); game.audio.ui(); drawer(t === 'pick' && $('#drawer').classList.contains('hide')); });
$('#me').onclick = () => { game.audio.unlock(); game.audio.ui(); drawer($('#drawer').classList.contains('hide')); };
$('#hname').onchange = () => { set.name = $<HTMLInputElement>('#hname').value.trim(); saveSettings(set); pickUi(); }; $('#hname').onkeydown = (e) => { if (e.key === 'Enter') { (e.target as HTMLElement).blur(); drawer(false); } };
function muteUi() { $('#mute').innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h5l7-6v20l-7-6H5Z"/>${set.vol.mute ? '<path d="M22 12l7 8M29 12l-7 8"/>' : '<path d="M21 12c2 2 2 6 0 8M25 9c4 4 4 10 0 14"/>'}</svg>`; $('#mute').setAttribute('aria-pressed', String(set.vol.mute)); }
$('#mute').onclick = () => { set.vol.mute = !set.vol.mute; saveSettings(set); game.audio.unlock(); game.audio.apply(); muteUi(); settingsUi(); };
$('#pick').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; set.slot = +b.dataset.s!; saveSettings(set); game.audio.unlock(); game.audio.ui(); pickUi(); if (game.mode === 'lobby') { game.me = set.slot; game.vista.wave(); } };
/** 휴대폰: 전체 화면을 시도한다. 방향은 고정하지 않아 세로와 가로 모두 된다 */
const wide = () => { if (!TOUCH) return; try { void document.documentElement.requestFullscreen?.().catch(() => {}); } catch { /* 지원하지 않는 기기 */ } };
const intro = new Intro(TOUCH);
/** 영상이 도는 동안 게임 소리와 3D 그리기를 멈춘다 */
const film = async () => { game.cine = true; game.audio.suspend(); await intro.play(set.vol.mute ? 0 : Math.min(1, set.vol.Master * 1.15)); game.cine = false; };
$('#start').onclick = async () => { wide(); game.audio.unlock(); if (!intro.seen) await film(); game.start(); };
$('#film').onclick = async () => { wide(); game.audio.unlock(); await film(); game.audio.resume(false); }; $('#mbtn').onclick = () => game.pause();
$('#again').onclick = () => { if (game.online) { if (net.host) net.say({ t: 'start' }); } else game.start(); }; $('#lobby').onclick = () => { game.front = false; const on = !!game.online; game.lobby(); if (on && net.room) roomUi(); };
$('#emo').innerHTML = EMOTE_SVG.slice(1).map((v, i) => `<button data-e="${i + 1}" aria-label="감정 표현 ${i + 1}">${v}</button>`).join(''); $('#emo').onpointerdown = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { e.preventDefault(); e.stopPropagation(); game.human.emoteTap = +b.dataset.e!; } };

// ───────────── 온라인
const nn = $<HTMLInputElement>('#nname'), nc = $<HTMLInputElement>('#ncode'), why = (t: string) => ($('#nwhy').textContent = t);
const invite = () => location.origin + location.pathname + '?room=' + net.room!.code;
const nick = () => ['졸린', '배고픈', '신난', '느긋한', '용감한', '수상한', '날쌘'][Math.floor(Math.random() * 7)] + '원숭이';
/** 주소에 방 코드를 남겨 새로고침해도 같은 자리로 돌아온다 */
const mark = (code: string | null) => { try { const u = new URL(location.href); if (code) u.searchParams.set('room', code); else u.searchParams.delete('room'); if (u.href !== location.href) history.replaceState(null, '', u); } catch { /* 주소를 못 바꾸는 곳 */ } };
let listT = 0, listKey = '';
/** 방 목록. 화면에 보이는 동안만 5초마다 새로 받는다 */
async function rooms() {
  clearTimeout(listT); if ($('#net').classList.contains('hide') || $('#n1').classList.contains('hide') || document.hidden) return;
  let l: Awaited<ReturnType<typeof NetClient.rooms>> | null = null; try { l = await NetClient.rooms(); } catch { /* 아래에서 안내 */ }
  const h = !l ? '<p>목록을 불러오지 못했어요. 곧 다시 해 볼게요</p>' : l.length ? l.map((r) => { const full = r.full; return `<button data-c="${esc(r.code)}" ${full ? 'disabled' : ''}><b>${esc(r.host)}의 방</b><small>${MODE_NAME[r.mode]}, ${r.play ? '경기 중' : '기다리는 중'}</small><i>${r.n}/${r.cap}</i><em>${full ? '가득 참' : '들어가기'}</em></button>`; }).join('') : '<p>아직 열린 방이 없어요. 먼저 만들어 보세요</p>';
  if (h !== listKey) $('#rooms').innerHTML = listKey = h; clearTimeout(listT); listT = window.setTimeout(rooms, 5000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) void rooms(); });
function netUi(on = true) { if (on) { game.front = false; $('#front').classList.add('hide'); } $('#net').classList.toggle('hide', !on); $('#title').classList.toggle('hide', on || game.mode !== 'lobby'); $('#n1').classList.toggle('hide', !!net.room); $('#n2').classList.toggle('hide', !net.room); $('#net').classList.toggle('room', !!net.room); drawer(false); if (on && !net.room) void rooms(); }
function roomUi() {
  const r = net.room; if (!r) return; mark(r.code); $('#net').classList.remove('auto'); const mine = r.seats.find((s) => s.slot === r.you)?.name ?? ''; if (document.activeElement !== $('#rname')) $<HTMLInputElement>('#rname').value = mine; if (game.mode === 'result') game.againUi(); if (game.mode !== 'lobby') { game.names = CHARS.map((c, i) => r.seats.find((q) => q.slot === i)?.name ?? NAMES[c] + ' 봇'); return; }
  netUi(); $('#code').textContent = r.code; const { size, half } = MODES[r.mode]; game.seat(); modeUi(); $('#n2 .mode').classList.toggle('lock', !net.host); document.querySelectorAll<HTMLButtonElement>('#n2 .mode button').forEach((b) => (b.disabled = !net.host || r.seats.length > MODES[b.dataset.m as GameMode].size)); $('#seats').innerHTML = CHARS.slice(0, size).map((c, i) => { const head = half && i % half === 0 ? `<h4 class="tm${i / half}" style="--t:${TEAMS[i / half].color}">${teamIcon(i / half)}${TEAMS[i / half].name}</h4>` : ''; const s = r.seats.find((q) => q.slot === i); return head + `<button data-s="${i}" class="${s ? (i === r.you ? 'me' : '') : 'bot'}">${badge(i, c)}<span>${s ? esc(s.name) : '빈자리'}<small>${s ? (s.host ? '방장' : '준비됨') : '봇이 채워요'}</small></span></button>`; }).join('');
  const h = net.host; $('#ngo').classList.toggle('hide', !h); $('#nnote').textContent = h ? (r.seats.length > 1 ? `${r.seats.length}명 모였어요` : '친구를 기다리거나 바로 시작해요') : r.phase === 'play' ? '경기 중이에요' : '방장이 시작하면 열려요'; game.parlor.update(0); game.plates(); if (set.slot !== r.you) { set.slot = r.you; saveSettings(set); pickUi(); }
}
$('#online').onclick = async () => { drawer(false); game.audio.unlock(); if (!intro.seen) { await film(); game.audio.resume(false); } why(''); nn.value = set.name || nick(); netUi(); };
$('#nback').onclick = () => { net.leave(); mark(null); netUi(false); }; $('#nleave').onclick = () => { net.leave(); mark(null); why(''); nn.value = set.name || nick(); netUi(); };
$('#rname').onchange = () => { const i = $<HTMLInputElement>('#rname'), v = i.value.trim(); if (!v) return; set.name = net.name = v; saveSettings(set); net.say({ t: 'name', name: v }); }; $('#rname').onkeydown = (e) => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); };
$('#rooms').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) enter('join', b.dataset.c!); };
const enter = (t: 'create' | 'quick' | 'join', code = nc.value.trim()) => { const name = nn.value.trim() || nick(); nn.value = name; if (t === 'join' && code.length < 5) { why('방 코드 5자리를 적어 주세요'); nc.focus(); return; } set.name = name; saveSettings(set); game.audio.unlock(); void net.go(t, name, set.slot, t === 'join' ? code : '', $<HTMLInputElement>('#nopen').checked, set.mode); };
$('#nmake').onclick = () => enter('create'); $('#nquick').onclick = () => enter('quick'); $('#njoin').onclick = () => enter('join'); nc.onkeydown = (e) => { if (e.key === 'Enter') enter('join'); };
$('#ngo').onclick = () => { wide(); net.say({ t: 'start' }); }; $('#seats').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) net.say({ t: 'slot', slot: +b.dataset.s! }); };
$('#nlink').textContent = TOUCH && 'share' in navigator ? '친구 초대하기' : '초대 링크 복사';
$('#nlink').onclick = () => { const b = $('#nlink'), old = '초대 링크 복사'; if (TOUCH && 'share' in navigator) { void navigator.share({ title: 'GOLDEN BANANA', text: `${net.name || '친구'}의 방으로 초대해요. 누르면 바로 들어와요!`, url: invite() }).catch(() => {}); return; } const done = (t: string) => { b.textContent = t; setTimeout(() => (b.textContent = old), 1800); }; navigator.clipboard?.writeText(invite()).then(() => done('복사했어요')).catch(() => done(net.room!.code)); };
net.onState = (s, m) => { document.querySelectorAll<HTMLButtonElement>('#nmake,#nquick,#njoin,#rooms button').forEach((b) => (b.disabled = s === 'finding' || s === 'joining')); if (s === 'finding') why('서버를 깨우는 중… 처음엔 10초쯤 걸려요'); else if (s === 'joining') why('들어가는 중…'); else if (s === 'retry') { why('다시 연결하는 중…'); if (game.mode === 'play') game.hud.toast('다시 연결하는 중…', 2); } else if (s === 'off') { $('#net').classList.remove('auto'); mark(null); why(m ?? ''); if (game.online) game.lobby(); netUi(); } else why(''); };
net.onRoom = roomUi; net.onBegin = (seed, round, mode) => game.begin(seed, round, mode);
if (!NetClient.available()) $('#online').classList.add('hide');
document.querySelectorAll('.mk').forEach((e) => e.append(logo())); document.documentElement.style.setProperty('--u', `url(${under('#f27a4e')})`);
// ───────────── 첫 화면과 둔갑
function frontUi() { const s = purse.s, w = s.who ?? 'maru'; $('#fme').innerHTML = `<span class="cut">${sprite(worn(s, w), 0.62)}</span><span><b>${s.who ? NAME[w] : '아직 둔갑 전'}</b><small><span>${ICON.ban}${s.bananas}</span><span>${ICON.gold}${s.golden}</span><span>${ICON.scrap}${s.scrap}</span></small></span>`; $('#fgold').textContent = `${s.golden}개`; $('#fgon').textContent = s.main >= END ? '다 읽음' : s.main ? `${Math.round((s.main / END) * 100)}%` : ''; $('#fstart').textContent = s.who ? '이어서 여행하기' : '여행 시작'; $('#fmute').innerHTML = $('#mute').innerHTML; }
let after: (() => void) | null = null;
const WHO: Record<Who, string> = { maru: '시바 탈을 쓴 떠돌이. 낚싯대를 크게 휘둘러 가까이서 싸워요. 기술은 둘레를 끌어당기는 회오리', miho: '여우 탈을 쓴 점쟁이. 구슬 빛을 쏘아 멀리서 싸워요. 기술은 스스로 쫓아가는 여우불 여섯' };
function whoUi(then: (() => void) | null = null) { after = then; $('#dress .pickw').innerHTML = (['maru', 'miho'] as Who[]).map((w) => `<button data-w="${w}" aria-pressed="${purse.s.who === w}">${sprite(worn(purse.s, w), 1.25)}<b>${NAME[w]}</b><span>${WHO[w]}</span></button>`).join(''); $('#wnew').classList.toggle('hide', !purse.s.main); $('#wnew').textContent = '이야기 처음부터'; $('#dress').classList.remove('hide'); }
$('#dress .pickw').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; game.audio.unlock(); game.audio.ui(); purse.s.who = b.dataset.w as Who; saveTrek(purse.s); $('#dress').classList.add('hide'); frontUi(); after?.(); };
$('#wback').onclick = () => $('#dress').classList.add('hide'); $('#wnew').onclick = () => { const b = $('#wnew'); if (b.textContent !== '정말 처음부터? 한 번 더 누르기') { b.textContent = '정말 처음부터? 한 번 더 누르기'; return; } const w = purse.s.who; Object.assign(purse.s, fresh()); purse.s.who = w; saveTrek(purse.s); $('#dress').classList.add('hide'); frontUi(); };
const go = async (peel = false) => { wide(); game.audio.unlock(); if (!purse.s.who) { whoUi(() => void go(peel)); return; } if (!intro.seen) await film(); game.world(peel); };
$('#fstart').onclick = $('#fgo').onclick = () => void go(); $('#fpeel').onclick = () => void go(true); $('#fwho').onclick = $('#fme').onclick = () => { game.audio.unlock(); game.audio.ui(); whoUi(); }; $('#fmatch').onclick = () => { game.audio.unlock(); game.audio.ui(); game.front = false; $('#front').classList.add('hide'); $('#title').classList.remove('hide'); }; $('#tfront').onclick = () => { game.audio.ui(); drawer(false); game.front = true; $('#title').classList.add('hide'); $('#front').classList.remove('hide'); frontUi(); };
let closet: Closet | null = null; const closetUi = (on: boolean) => { $('#closet').classList.toggle('hide', !on); closet?.dispose(); closet = null; if (on) closet = new Closet($('#chost'), purse.s, { click: () => game.audio.ui(), buy: (ok, why) => { if (why) { const b = document.querySelector<HTMLElement>('#chost .cb .go'); if (b) { b.textContent = why; setTimeout(() => closetUi(true), 1300); } } else game.audio.trek(ok ? 'quest' : 'veil', 0, 0, 1); }, change: () => frontUi() }); };
$('#fhunt').onclick = () => { game.audio.unlock(); game.audio.ui(); wide(); if (!purse.s.who) { whoUi(() => game.hunt()); return; } game.hunt(); };
$('#fcloset').onclick = () => { game.audio.unlock(); game.audio.ui(); closetUi(true); }; $('#cclose').onclick = () => { game.audio.ui(); closetUi(false); frontUi(); };
$('#ffilm').onclick = () => $('#film').click(); $('#fhelp').onclick = () => { $('#help').click(); keysUi(TREK_KEYS); }; $('#fmute').onclick = () => { $('#mute').click(); frontUi(); }; $('#totrek').onclick = () => { if (game.online) { net.leave(); mark(null); } void go(); };
addEventListener('keydown', (e) => { const o = game.open; if (!o || game.paused || e.repeat) return; const tab = ({ KeyB: 'bag', KeyM: 'map', KeyK: 'skill', KeyL: 'list' } as const)[e.code as 'KeyB']; if (o.panel && (tab || e.code === 'Escape')) { e.preventDefault(); o.show(tab && tab !== o.panel ? tab : null); } else if (!o.k.talk && tab) o.show(tab); });
$('#help').onclick = () => { keysUi(KEYS); game.audio.unlock(); $('#ptitle').textContent = '조작과 설정'; $('#resume').textContent = '닫기'; $('#quit').classList.add('hide'); $('#pause').classList.remove('hide'); $('#resume').focus({ preventScroll: true }); };
$('#resume').onclick = () => { game.resume(); muteUi(); }; $('#quit').onclick = () => { if (game.mode === 'world' || game.mode === 'hunt') { game.paused = false; game.audio.resume(false); game.front = true; game.lobby(); return; } game.front = false; game.paused = false; game.audio.resume(false); net.leave(); mark(null); game.lobby(); };
pickUi(); settingsUi(); modeUi(); muteUi();

const q = new URLSearchParams(location.search);
// 초대 링크: 묻지 않고 바로 방으로 들어간다. 이름은 방 안에서 바꿀 수 있다
if (q.get('room') && NetClient.available()) setTimeout(() => { nn.value = set.name || nick(); addEventListener('pointerdown', () => game.audio.unlock(), { once: true }); $('#net').classList.add('auto'); netUi(); set.name = nn.value; saveSettings(set); void net.go('join', nn.value, set.slot, q.get('room')!.slice(0, 5)); }, 400);
setTimeout(() => {
  game.lobby(); $('#load').classList.add('hide'); setTimeout(() => intro.warm(), 600);
  // 개발용 입구. 빌드에는 들어가지 않는다: ?dev=p0, &auto=1, &seed=3
  if (import.meta.env.DEV) { Object.assign(window, { game, set, T, net, intro, purse, HUNT: huntMap }); if (q.has('auto')) game.autoplay = true; if (q.get('dev') === 'p0') game.start('p0', +(q.get('seed') ?? 1)); else if (q.get('dev') === 'play') game.start('normal', +(q.get('seed') ?? 1)); }
  const loop = (t: number) => { requestAnimationFrame(loop); if (!game.manual && !game.cine) game.frame(t); }; requestAnimationFrame(loop);
}, 30);
export type { Cmd };
