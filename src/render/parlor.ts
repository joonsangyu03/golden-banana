import * as THREE from 'three';
import { MODES, teamOf, type GameMode } from '../sim/config';
import type { CharId } from '../sim/types';
import { weaponMesh } from './arms';
import { IDLE_POSE, Monkey } from './monkey';
import { bananaMesh, palm } from './props';

// 대기 화면: 액자 속에 들어앉은 섬 응접실. 경기 장면과 따로 그린다
const M = (c: string, r = 0.75, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 0.4, ...o });
const put = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const b = put(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z); b.castShadow = b.receiveShadow = true; return b; };
function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep?: [number, number]) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
const rnd = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const TEAM_C = ['#d9604a', '#2f7f82'], SOLO_C = '#a9774a';
export type View = 'home' | 'room';
type Seat = [x: number, y: number, z: number, yaw: number];

const wallpaper = () => paint(256, 256, (g) => { g.fillStyle = '#1f4a4c'; g.fillRect(0, 0, 256, 256); const leaf = (x: number, y: number, a: number, s: number) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(13, -24, 0, -54); g.quadraticCurveTo(-13, -24, 0, 0); g.fill(); g.restore(); }; for (const [x, y] of [[64, 74], [192, 202]]) { g.fillStyle = '#2c6263'; for (const a of [-1.15, -0.58, 0, 0.58, 1.15]) leaf(x, y, a, 1); g.fillStyle = '#397476'; for (const a of [-0.86, -0.29, 0.29, 0.86]) leaf(x, y, a, 0.62); g.beginPath(); g.arc(x, y + 5, 7, 0, 7); g.fill(); } g.fillStyle = '#2c6263'; for (const [x, y] of [[192, 58], [64, 186]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } }, [7, 5]);
const planks = () => paint(512, 512, (g) => { const r = rnd(5); for (let y = 0; y < 8; y++) { let x = -r() * 160; while (x < 512) { const w = 150 + r() * 130, v = r(); g.fillStyle = `rgb(${104 + v * 34},${66 + v * 24},${42 + v * 16})`; g.fillRect(x, y * 64, w, 64); g.strokeStyle = 'rgba(40,20,12,.16)'; g.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const q = y * 64 + 6 + r() * 52; g.beginPath(); g.moveTo(x, q); g.bezierCurveTo(x + w * 0.3, q + r() * 8 - 4, x + w * 0.6, q + r() * 8 - 4, x + w, q); g.stroke(); } g.fillStyle = 'rgba(28,14,9,.8)'; g.fillRect(x, y * 64, 3, 64); x += w; } g.fillStyle = 'rgba(28,14,9,.8)'; g.fillRect(0, y * 64, 512, 3); } }, [3, 3]);
/** 둥근 깔개. 반은 노을, 반은 파도 */
const rug = () => paint(768, 768, (g) => { g.translate(384, 384); const ring = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }; ring(384, '#e7d3ae'); ring(362, '#5c3524'); ring(346, '#e7d3ae'); for (const s of [0, 1]) { g.fillStyle = s ? '#2b6b6e' : '#b9523f'; g.beginPath(); g.arc(0, 0, 326, s ? -Math.PI / 2 : Math.PI / 2, s ? Math.PI / 2 : Math.PI * 1.5); g.fill(); } g.strokeStyle = 'rgba(255,241,220,.55)'; g.lineWidth = 7; for (let i = 0; i < 24; i++) { g.save(); g.rotate((i / 24) * 6.2832); g.beginPath(); g.moveTo(0, -300); g.quadraticCurveTo(17, -262, 0, -226); g.quadraticCurveTo(-17, -262, 0, -300); g.stroke(); g.restore(); } ring(196, '#e7d3ae'); ring(182, '#234a4c'); g.fillStyle = '#e7d3ae'; g.beginPath(); g.moveTo(-104, -64); g.quadraticCurveTo(-86, 92, 92, 84); g.quadraticCurveTo(112, 80, 100, 62); g.quadraticCurveTo(-34, 58, -70, -72); g.quadraticCurveTo(-90, -94, -104, -64); g.fill(); });
/** 창밖: 노을 진 바다와 묶여 있는 열기구 */
const view = () => paint(640, 800, (g) => { const s = g.createLinearGradient(0, 0, 0, 540); s.addColorStop(0, '#3c3f6e'); s.addColorStop(0.45, '#a8668a'); s.addColorStop(0.78, '#f0966a'); s.addColorStop(1, '#ffd9a0'); g.fillStyle = s; g.fillRect(0, 0, 640, 540); const u = g.createRadialGradient(210, 505, 10, 210, 505, 210); u.addColorStop(0, '#fff6d8'); u.addColorStop(0.2, 'rgba(255,226,160,.9)'); u.addColorStop(1, 'rgba(255,180,110,0)'); g.fillStyle = u; g.fillRect(0, 250, 640, 300); g.fillStyle = 'rgba(255,206,176,.5)'; for (const [x, y, w] of [[70, 210, 230], [330, 300, 260], [150, 380, 190]]) for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + (w * i) / 5, y + Math.sin(i * 2) * 7, w / 5, 11 + (i % 3) * 5, 0, 0, 7); g.fill(); } const e = g.createLinearGradient(0, 538, 0, 800); e.addColorStop(0, '#d99a7c'); e.addColorStop(0.35, '#4c7587'); e.addColorStop(1, '#1f4557'); g.fillStyle = e; g.fillRect(0, 538, 640, 262); g.fillStyle = 'rgba(255,232,190,.75)'; const r = rnd(9); for (let i = 0; i < 70; i++) { const y = 546 + r() * r() * 240, w = 8 + (y - 538) * 0.2; g.fillRect(210 + (r() - 0.5) * (50 + (y - 538) * 0.9) - w / 2, y, w, 2.5); } g.fillStyle = '#33596a'; g.beginPath(); g.moveTo(400, 540); g.quadraticCurveTo(520, 470, 640, 512); g.lineTo(640, 540); g.fill(); const X = 440, Y = 230; g.save(); g.beginPath(); g.moveTo(X, Y + 128); g.bezierCurveTo(X - 40, Y + 92, X - 86, Y + 40, X - 84, Y - 8); g.arc(X, Y - 8, 84, Math.PI, 0); g.bezierCurveTo(X + 86, Y + 40, X + 40, Y + 92, X, Y + 128); g.clip(); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#fff1dc' : '#e4674f'; g.fillRect(X - 84 + i * 24, Y - 100, 24, 240); } g.fillStyle = 'rgba(40,30,70,.28)'; g.fillRect(X + 14, Y - 100, 90, 240); g.restore(); g.strokeStyle = '#4a2c1d'; g.lineWidth = 2.5; for (const d of [-14, 14]) { g.beginPath(); g.moveTo(X + d * 0.7, Y + 118); g.lineTo(X + d, Y + 158); g.stroke(); } g.fillStyle = '#7a4b30'; g.fillRect(X - 18, Y + 156, 36, 26); });

function frame(w: number, h: number, pic: THREE.Texture | THREE.Material, t = 0.1) {
  const g = new THREE.Group(), out = M('#5b3826', 0.5), inn = M('#b98a5a', 0.38, { metalness: 0.45 }); for (const [m, a, d] of [[out, t, 0.09], [inn, t * 0.32, 0.12]] as [THREE.Material, number, number][]) { const W = m === out ? w + t : w, H = m === out ? h + t : h; g.add(box(W + a, a, d, m, 0, H / 2), box(W + a, a, d, m, 0, -H / 2), box(a, H - a, d, m, W / 2), box(a, H - a, d, m, -W / 2)); }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pic instanceof THREE.Material ? pic : new THREE.MeshStandardMaterial({ map: pic, roughness: 0.7, envMapIntensity: 0.3 })); p.position.z = 0.012; p.receiveShadow = true; g.add(p); return g;
}
function lantern() { const g = new THREE.Group(), br = M('#8a6240', 0.35, { metalness: 0.7 }), gl = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.27, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.45, 0.62) })); g.add(gl, put(new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.14, 8), br), 0, 0.21), put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 8), br), 0, -0.16), put(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), br), 0, 0.31)); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.39; g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.29, 5), br), Math.cos(a) * 0.132, 0, Math.sin(a) * 0.132)); } return g; }

export class Parlor {
  scene = new THREE.Scene(); cam: THREE.PerspectiveCamera; monkeys: Monkey[]; thumbs: string[] = []; exposure = 1.0; warm = new THREE.Color('#ffcf9a');
  private seats: Seat[] = []; private stools: { g: THREE.Group; cush: THREE.MeshStandardMaterial }[] = []; private steps = new THREE.Group(); private prize = new THREE.Group(); private lights: { l: THREE.PointLight; b: number; s: number }[] = []; private dust: THREE.Points; private t = 0; private hello: number[] = Array(6).fill(0); private was: boolean[] = Array(6).fill(false); private key = ''; private px = 0; private py = 0; private tx = 0; private ty = 0; private hang: THREE.Group;
  view: View = 'home'; mode: GameMode = 'trio'; me = 0; on: boolean[] = Array(6).fill(true); shift = 0;
  constructor(cam: THREE.PerspectiveCamera, chars: CharId[], env: THREE.Texture | null, renderer: THREE.WebGLRenderer, private low: boolean) {
    this.cam = cam; const S = this.scene; S.background = new THREE.Color('#0d1a1e'); S.environment = env; S.environmentIntensity = 0.22; S.fog = new THREE.Fog('#10222a', 9, 24);
    this.monkeys = chars.map((c) => new Monkey(c, low ? 9 : 18)); this.monkeys.forEach((m) => S.add(m.root));
    const pics = this.portraits(renderer, chars);
    // 방
    const walnut = M('#4d2f20', 0.55), trim = M('#6b432c', 0.5), wp = new THREE.MeshStandardMaterial({ map: wallpaper(), roughness: 0.92, envMapIntensity: 0.25 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: planks(), roughness: 0.5, envMapIntensity: 0.55 })); floor.receiveShadow = true; S.add(floor);
    const wall = (w: number, x: number, z: number, r: number) => { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(w, 8), wp); p.position.y = 4; p.receiveShadow = true; g.add(p, box(w, 1.12, 0.1, walnut, 0, 0.56, 0.03), box(w, 0.09, 0.2, trim, 0, 1.15, 0.07), box(w, 0.16, 0.16, trim, 0, 0.08, 0.09)); const n = Math.round(w / 1.05); for (let i = 0; i < n; i++) g.add(box(0.74, 0.68, 0.04, trim, (i - (n - 1) / 2) * 1.05, 0.61, 0.08)); g.position.set(x, 0, z); g.rotation.y = r; S.add(g); };
    wall(13, 0, -3.6, 0); wall(12, -5.4, 0, Math.PI / 2); wall(12, 5.4, 0, -Math.PI / 2);
    const rg = new THREE.Mesh(new THREE.CircleGeometry(2.75, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rug(), roughness: 1, envMapIntensity: 0.2 })); rg.position.set(0, 0.012, 0.5); rg.receiveShadow = true; S.add(rg);
    // 창과 커튼
    const vm = new THREE.MeshBasicMaterial({ map: view() }); vm.color.setScalar(1.12); const win = frame(1.7, 2.1, vm, 0.16); win.add(box(0.05, 2.1, 0.07, trim), box(1.7, 0.05, 0.07, trim, 0, 0.35)); put(win, 0, 2.62, -3.5); S.add(win);
    const cloth = M('#a8483a', 0.95, { side: THREE.DoubleSide }); for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.72, 2.9, 40, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / 2.9 + 0.5, k = 1 - 0.46 * Math.exp(-((y - 0.36) ** 2) / 0.03); p.setXYZ(i, s * 0.36 + (x - s * 0.36) * k, p.getY(i), Math.sin(x * 46) * 0.045 * k + 0.05); } g.computeVertexNormals(); const c = new THREE.Mesh(g, cloth); c.position.set(s * 1.24, 2.62, -3.38); c.castShadow = c.receiveShadow = true; S.add(c); } S.add(box(3.6, 0.09, 0.09, M('#b98a5a', 0.35, { metalness: 0.5 }), 0, 4.12, -3.34));
    // 벽의 초상화와 무기 걸이
    ([[-2.55, 2.75, 0, 0.92, 1.15], [2.55, 2.75, 1, 0.92, 1.15], [-3.95, 2.5, 2, 0.78, 0.98], [3.95, 2.5, 0, 0.78, 0.98]] as const).forEach(([x, y, k, w, h]) => S.add(put(frame(w, h, pics[k], 0.12), x, y, -3.5)));
    const rack = new THREE.Group(); rack.add(box(0.1, 1.5, 1.9, walnut)); const hangW = (k: number, y: number, z: number, r: number, s: number) => { const w = weaponMesh(k); w.scale.setScalar(s); w.position.set(0.16, y, z); w.rotation.set(0, 0, 0); w.rotation.x = r; rack.add(w); }; hangW(2, 0.42, 0, 0, 1.15); hangW(3, -0.05, -0.35, 0.2, 1.25); hangW(1, -0.3, 0.45, 0, 1.5); hangW(5, -0.55, -0.5, 0, 1.3); put(rack, -5.28, 2.4, -0.7); S.add(rack); const r2 = frame(1.25, 1.6, pics[1], 0.14); r2.rotation.y = -Math.PI / 2; put(r2, 5.3, 2.6, -0.7); S.add(r2);
    // 등불
    this.hang = new THREE.Group(); const L0 = lantern(); L0.scale.setScalar(1.25); this.hang.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3, 5), walnut), 0, 1.9), L0); put(this.hang, 0, 3.55, -1.6); S.add(this.hang);
    for (const s of [-1, 1]) { const l = lantern(); l.scale.setScalar(0.85); S.add(put(l, s * 1.72, 2.55, -3.3), box(0.05, 0.05, 0.3, trim, s * 1.72, 2.85, -3.42)); }
    const lamp = (x: number, y: number, z: number, b: number, d: number) => { const l = new THREE.PointLight('#ffa55c', b, d, 1.8); l.position.set(x, y, z); S.add(l); this.lights.push({ l, b, s: x * 3 + z }); }; lamp(0, 3.3, -1.3, 15, 11); if (!low) { lamp(-1.72, 2.55, -2.95, 5, 6); lamp(1.72, 2.55, -2.95, 5, 6); }
    S.add(new THREE.HemisphereLight('#7fa6b8', '#5a3522', low ? 0.95 : 0.7)); const k = new THREE.SpotLight('#ffe0b8', 105, 18, 0.62, 0.75, 2); k.position.set(-3.1, 5.4, 6.2); k.target.position.set(0, 0.6, 0); k.castShadow = true; k.shadow.mapSize.setScalar(low ? 1024 : 2048); k.shadow.bias = -0.0005; k.shadow.normalBias = 0.03; k.shadow.radius = 5; S.add(k, k.target);
    const rim = new THREE.DirectionalLight('#ff9d78', 1.15); rim.position.set(1.4, 3.2, -5); S.add(rim);
    // 상금 받침대
    this.prize.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.86, 8), walnut), 0, 0.43), put(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 28), trim), 0, 0.88)); const bn = bananaMesh(); bn.scale.setScalar(1.05); put(bn, 0, 1.13, 0); this.prize.add(bn, put(new THREE.Mesh(new THREE.SphereGeometry(0.4, 36, 20, 0, 6.2832, 0, 1.75), new THREE.MeshPhysicalMaterial({ color: '#eaf7f5', transparent: true, opacity: 0.13, roughness: 0.03, clearcoat: 1, depthWrite: false, envMapIntensity: 2.4 })), 0, 0.98)); this.prize.traverse((o) => { if (!(o as THREE.Mesh).material || ((o as THREE.Mesh).material as THREE.Material).transparent) return; o.castShadow = true; }); S.add(this.prize);
    // 화분과 상자
    for (const [x, z, sc] of [[-4.5, -2.6, 0.62], [4.5, -2.6, 0.55]]) { const p = palm(0.16, x > 0 ? 5 : 9); p.scale.setScalar(sc); S.add(put(p, x, 0.3, z), put(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.6, 18), M('#b9523f', 0.8)), x, 0.3, z)); }
    for (const [x, y, z, s] of [[3.6, 0.3, -2.7, 0.6], [3.05, 0.22, -2.9, 0.44], [3.55, 0.8, -2.75, 0.4]]) S.add(box(s, s, s, M('#8a5a3a', 0.8), x, y, z));
    // 걸상과 계단식 단
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(), cush = M(SOLO_C, 0.9), c = put(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.11, 28), cush), 0, 0.3); g.add(c, put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.05, 24), walnut), 0, 0.23)); for (let q = 0; q < 4; q++) { const a = q * 1.571 + 0.785, l = put(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.24, 8), walnut), Math.cos(a) * 0.2, 0.11, Math.sin(a) * 0.2); g.add(l); } g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); S.add(g); this.stools.push({ g, cush }); }
    for (const [h, z] of [[1.14, -0.95], [2.28, -2.2]]) this.steps.add(box(3.6, h, 1.3, walnut, 0, h / 2, z), box(3.64, 0.06, 1.34, trim, 0, h, z)); S.add(this.steps);
    const n = low ? 40 : 90, pos = new Float32Array(n * 3), r = rnd(3); for (let i = 0; i < n; i++) pos.set([(r() - 0.5) * 8, r() * 4, (r() - 0.6) * 6], i * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#ffd9a8', size: 0.022, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); S.add(this.dust);
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.tx = e.clientX / innerWidth - 0.5; this.ty = e.clientY / innerHeight - 0.5; } });
  }

  /** 종마다 얼굴을 한 번 그려 벽의 초상화와 고르기 버튼에 함께 쓴다 */
  private portraits(r: THREE.WebGLRenderer, chars: CharId[]): THREE.Texture[] {
    const W = 240, H = 300, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, W / H, 0.1, 20); s.environment = this.scene.environment; s.environmentIntensity = 0.5;
    const k = new THREE.DirectionalLight('#ffe6c4', 2.6), f = new THREE.DirectionalLight('#ff9d78', 1.4); k.position.set(-2, 2.4, 3); f.position.set(2.5, 1.5, -2); s.add(k, f, new THREE.HemisphereLight('#a8c6cc', '#6a4030', 1)); const bg = ['#5a3140', '#35504a', '#7a4a34'];
    return [0, 1, 2].map((i) => {
      const m = new Monkey(chars[i], 14); m.root.rotation.y = [0.28, -0.22, 0.2][i]; for (let q = 0; q < 24; q++) m.update(1 / 60, IDLE_POSE); s.add(m.root); s.background = new THREE.Color(bg[i]); const y = m.height - 0.36; c.position.set(0, y + 0.05, 2.35); c.lookAt(0, y - 0.03, 0); r.setRenderTarget(rt); r.render(s, c); const b = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, b); r.setRenderTarget(null); s.remove(m.root);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!, d = g.createImageData(W, H); for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) { const a = ((H - 1 - yy) * W + x) * 4, o = (yy * W + x) * 4, v = 1 - Math.min(0.55, Math.hypot(x / W - 0.5, yy / H - 0.48) ** 2 * 1.5); for (let n = 0; n < 3; n++) d.data[o + n] = 255 * Math.pow(b[a + n] / 255, 1 / 2.2) * v; d.data[o + 3] = 255; } g.putImageData(d, 0, 0); this.thumbs[i] = cv.toDataURL('image/jpeg', 0.86); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
    });
  }

  /** 화면 비율과 상황에 따라 자리를 정한다 */
  private arrange(asp: number) {
    const tall = asp < 0.8, { size, half } = MODES[this.mode], face = (x: number, z: number) => Math.atan2(-x * 0.5, 7 - z);
    if (this.view === 'home') {
      const back: [number, number][] = tall ? [[-0.86, -0.9], [0.86, -0.9], [-0.34, -2.1], [0.5, -2.2], [1.35, -2]] : [[-1.3, -0.7], [1.35, -0.8], [-2.25, -1.5], [2.35, -1.6], [0.55, -2.1]]; let n = 0;
      this.seats = this.monkeys.map((_, i) => { if (i === this.me) return [0, 0, 1.15, 0]; const [x, z] = back[n++]; return [x, 0, z, face(x, z)]; });
      put(this.prize, tall ? -1.35 : -0.55, 0, tall ? -2.3 : -2.35);
    } else if (tall) {
      const rows = size === 4 ? 2 : 3; this.seats = this.monkeys.map((_, i) => { const col = half ? teamOf(i, this.mode) : i % 2, row = half ? i % half : i >> 1, x = (col ? 1 : -1) * [0.6, 0.7, 0.8][row], z = [0.35, -0.85, -2.1][row]; return [x, [0, 1.17, 2.31][row], z, face(x, z) * 0.6]; }); put(this.prize, 0, rows === 3 ? 1.17 : 0, rows === 3 ? -1.15 : 0.1);
    } else {
      const xs = this.mode === 'duo' ? [-2.35, -1.2, 1.2, 2.35] : this.mode === 'trio' ? [-3.05, -2.08, -1.1, 1.1, 2.08, 3.05] : [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75]; this.seats = this.monkeys.map((_, i) => { const x = xs[i] ?? 0, z = half ? Math.abs(x) * 0.22 - 0.35 : Math.abs(x) * 0.12 - 0.2; return [x, 0, z, face(x, z)]; }); put(this.prize, 0, 0, half ? -0.75 : -2.1);
    }
    this.steps.visible = this.view === 'room' && tall; this.steps.children.forEach((o, i) => { o.visible = i < 2 || size > 4; });
    this.monkeys.forEach((m, i) => m.scarf(half && (this.view === 'home' || i < size) ? TEAM_C[teamOf(i, this.mode)] : null));
    this.stools.forEach((s, i) => { const q = this.seats[i]; put(s.g, q[0], q[1], q[2]); s.g.scale.setScalar(this.view === 'room' && tall ? 0.86 : 1); s.g.visible = this.view === 'room' ? i < size : i !== this.me; s.cush.color.set(half && i < size ? TEAM_C[teamOf(i, this.mode)] : SOLO_C); });
  }
  /** 발 앞쪽 한 점. 이름표를 놓을 때 쓴다 */
  foot(i: number) { const s = this.seats[i] ?? [0, 0, 0, 0]; return new THREE.Vector3(s[0], s[1] + 0.02, s[2] + 0.42); }
  wave(i: number) { this.hello[i] = 2.2; }

  update(dt: number) {
    const asp = this.cam.aspect, tall = asp < 0.8, key = [this.view, this.mode, this.me, tall].join(); if (key !== this.key) { this.key = key; this.arrange(asp); } this.t += dt; const t = this.t, size = MODES[this.mode].size;
    this.monkeys.forEach((m, i) => { const [x, y, z, yaw] = this.seats[i], home = this.view === 'home', on = home || (i < size && this.on[i]); if (on && !this.was[i] && !home) this.hello[i] = 2.2; this.was[i] = on; m.root.visible = on; if (!on) return; this.hello[i] = Math.max(0, this.hello[i] - dt); const stand = home && i === this.me; m.root.scale.setScalar(!home && tall ? 0.86 : 1); m.root.position.set(x, y, z); m.root.rotation.y = yaw; m.setLayers(this.low ? (stand ? 9 : 6) : stand ? 18 : 13); m.update(dt, { ...IDLE_POSE, result: stand ? (this.hello[i] > 0 ? 'wave' : '') : this.hello[i] > 0 ? 'sitwave' : 'sit' }); });
    for (const { l, b, s } of this.lights) l.intensity = b * (0.93 + 0.05 * Math.sin(t * 7.3 + s) + 0.04 * Math.sin(t * 13.1 + s * 2)); this.hang.rotation.z = Math.sin(t * 0.8) * 0.025;
    const p = this.dust.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { p.setY(i, (p.getY(i) + dt * 0.05) % 4); p.setX(i, p.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.03); } p.needsUpdate = true;
    this.look(dt);
  }
  look(dt: number) {
    const c = this.cam, asp = c.aspect, tall = asp < 0.8, k = 1 - Math.exp(-dt * 3); this.px += (this.tx - this.px) * k; this.py += (this.ty - this.py) * k; const sw = Math.sin(this.t * 0.25) * 0.08 + this.px * 0.5, sy = Math.sin(this.t * 0.31) * 0.03 - this.py * 0.2;
    if (this.view === 'home') { c.fov = tall ? 42 : 36; if (tall) { c.position.set(sw * 0.6, 1.5 + sy, 6.7); c.lookAt(0, 0.62, 0); } else { c.position.set(sw, 1.5 + sy, 6.9); c.lookAt(sw * 0.2, 1.12, 0); } }
    else if (tall) { c.fov = 42; const d = Math.max(8.2, 0.72 / asp * 5.6); c.position.set(sw * 0.5, 3.7 + sy, d - 0.8); c.lookAt(0, this.mode === 'duo' ? 0.7 : 1.3, -0.8); }
    else { c.fov = 34; const d = Math.max((this.mode === 'duo' ? 3.6 : 4.35) / (Math.tan(0.2967) * asp), 6.6); c.position.set(sw, 1.95 + sy, d); c.lookAt(sw * 0.2, innerHeight < 500 ? 0.5 : 0.78, -0.2); }
    c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
