import * as THREE from 'three';
import { BOARD, COOP, T } from '../sim/config';
import type { Simulation } from '../sim/sim';
import type { SimEvent } from '../sim/types';
import { BALLOON, DOORS, PULLEYS, ROPES, TARGETS, type Region, type Solid } from '../sim/world';
import { groundMat, hatchMat, seaMesh, shared, skyMesh, tod } from './materials';
import { Arsenal } from './arms';
import { Toys } from './toys';
import { balloon, bananaMesh, crateBox, hedge, islandGeo, palm, rand, rock, ropeMat, smoothBall, wickerBasket, woods } from './props';

/** 시간대 열쇠: 아침 금빛 → 늦은 오후 → 골든아워 → 노을 → 매직아워 */
const KEY = [
  { t: 0, el: 0.52, sun: '#ffd9a2', si: 3.7, zen: '#4691b4', hor: '#f6dcb6', hs: '#c4def0', hg: '#b8976a', hi: 0.95, fog: '#eedcc0', ex: 0.93, env: 0.5 },
  { t: 120, el: 0.6, sun: '#ffdca6', si: 3.9, zen: '#3a86b3', hor: '#f4d8ae', hs: '#c0def2', hg: '#b8976a', hi: 0.95, fog: '#ecd9ba', ex: 0.93, env: 0.5 },
  { t: 245, el: 0.38, sun: '#ffb870', si: 4.2, zen: '#4774a4', hor: '#ffc68c', hs: '#b7cbea', hg: '#c0895a', hi: 1.0, fog: '#f6c795', ex: 0.95, env: 0.46 },
  { t: 325, el: 0.235, sun: '#ff9250', si: 4.1, zen: '#43568c', hor: '#ffa06a', hs: '#a8b2e2', hg: '#b87358', hi: 1.15, fog: '#f0a27a', ex: 1.0, env: 0.42 },
  { t: 390, el: 0.13, sun: '#ff7450', si: 3.0, zen: '#2c3468', hor: '#ee7a6c', hs: '#99a2e4', hg: '#96627c', hi: 1.3, fog: '#c87884', ex: 1.08, env: 0.4 },
].map((k) => ({ ...k, sun: new THREE.Color(k.sun), zen: new THREE.Color(k.zen), hor: new THREE.Color(k.hor), hs: new THREE.Color(k.hs), hg: new THREE.Color(k.hg), fog: new THREE.Color(k.fog) }));
const SAFE: Record<string, [number, number]> = { beach: [0, -1], bridge: [0, -1], cliff: [0, -1], south: [0, -1], outerL: [1, 0], outerR: [-1, 0] };
const box = (w: number, h: number, d: number, m: THREE.Material) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.castShadow = k.receiveShadow = true; return k; };
const line = (r = 0.03) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 7), ropeMat); k.castShadow = true; return k; };
const span = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };

/** 섬 전체. 규칙의 World를 읽어 그릴 뿐, 판정에는 관여하지 않는다 */
export class Island {
  group = new THREE.Group(); sky = skyMesh(); sea: THREE.Mesh; sun = new THREE.DirectionalLight('#ffedcf', 3.3); hemi = new THREE.HemisphereLight('#cfe6f2', '#b89f78', 0.72);
  private regions = new Map<Region, THREE.Group>(); private falling: { g: THREE.Object3D; t: number; seed: number }[] = []; private doors = new Map<string, THREE.Object3D>(); private hatch: { m: THREE.Mesh; r: Region }[] = [];
  private foam: THREE.DataTexture; private planks: THREE.Group[] = []; private ropeV: { post: THREE.Object3D[]; rope: THREE.Mesh; ropes: THREE.Mesh[]; tick: THREE.Mesh }[] = []; private wheels: THREE.Object3D[] = []; private lift: THREE.Group; private liftRopes: THREE.Mesh[] = [];
  balloon = balloon(); banana = bananaMesh(); private rings = new THREE.Group(); private boardRing: THREE.Mesh; private boardFill: THREE.Mesh; private cloth: THREE.Object3D[] = []; private plaza = wickerBasket(0.62, 0.42); private retRing: THREE.Mesh; private coco: THREE.Mesh[] = []; private targets: THREE.Group[] = []; private plates: { m: THREE.Mesh; i: number; k: number }[] = []; palms: THREE.Object3D[] = [];
  private balloonY = 17; rise = 0; private clock = 0; private gateB: THREE.Group; private gateBy = 0; private spin = 0; private tether = line(0.035); dusk = 0;

  toys: Toys; arms: Arsenal; puff = (_x: number, _y: number, _z: number) => {}; exposure = 0.93; sunDir = new THREE.Vector3(); night = 0; private burner: THREE.PointLight | null = null; private glow: THREE.PointLight | null = null; private lamps = new THREE.MeshStandardMaterial({ color: '#ffe2b0', emissive: '#ff9a3c', emissiveIntensity: 0, roughness: 0.6 }); private flies: THREE.Points; private tNow = -1; keyMode: 'play' | 'lobby' = 'play';
  constructor(private sim: Simulation, private scene: THREE.Scene, low = false) {
    scene.add(this.group); const G = this.group;
    this.foam = new THREE.DataTexture(new Uint8Array(96 * 144 * 4), 96, 144); this.foam.minFilter = this.foam.magFilter = THREE.LinearFilter; this.sea = seaMesh(this.foam, low ? 40 : 120); G.add(this.sky, this.sea, this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); const c = this.sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 1; c.far = 90; this.sun.shadow.bias = -0.0009; this.sun.shadow.normalBias = 0.045; this.sun.shadow.radius = 2.5;
    const grass = groundMat('grass'), sand = groundMat('sand'), cliffM = groundMat('rock');
    for (const s of sim.world.solids) for (const o of this.solid(s, grass, sand, cliffM)) this.region(s.region).add(o);
    this.bake();

    // 다리: 세 칸이 하나씩 펼쳐진다
    const rampG = this.region('bridge'); for (let i = 0; i < 3; i++) { const g = new THREE.Group(), n = 7; for (let k = 0; k < n; k++) { const p = box(7.9, 0.12, 0.5, woods.wood), t = (k + 0.5) / n; p.position.set((k % 2) * 0.06, 0, -t * 4); p.rotation.y = Math.sin(k * 7 + i) * 0.012; g.add(p); } for (const x of [-3.95, 3.95]) { const r = box(0.16, 0.16, 4.05, woods.dark); r.position.set(x, 0.02, -2); g.add(r); const po = box(0.16, 0.9, 0.16, woods.dark); po.position.set(x, 0.35, -2); g.add(po); } g.position.set(0, (i * 4) / 6 - 0.06, 22 - i * 4); g.rotation.x = Math.atan2(2, 12); g.scale.z = 0.02; g.visible = false; rampG.add(g); this.planks.push(g); }
    // 다리 앞 밧줄문
    this.gateB = new THREE.Group(); for (const x of [-4, 4]) { const p = box(0.24, 1.5, 0.24, woods.dark); p.position.set(x, 0.75, 22); this.region('beach').add(p); } for (const y of [0.5, 0.95, 1.3]) { const r = line(0.04); span(r, new THREE.Vector3(-4, y, 22), new THREE.Vector3(4, y, 22)); this.gateB.add(r); } this.region('beach').add(this.gateB);
    // 줄 세 쌍
    ROPES.forEach((r) => {
      const g = this.region('beach'), post = r.handles.map((h) => { const o = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.05, 12), woods.dark), ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 8, 20), new THREE.MeshStandardMaterial({ color: '#ea7a63', roughness: 0.6 })); p.position.y = 0.52; p.castShadow = true; ring.position.set(0, 0.78, 0.18); ring.castShadow = true; o.add(p, ring); o.position.set(h.x, 0, h.z); o.userData.ring = ring; g.add(o); return o; });
      const rope = line(0.045); span(rope, new THREE.Vector3(r.handles[0].x, 0.78, 26), new THREE.Vector3(r.handles[1].x, 0.78, 26)); g.add(rope);
      const ropes = [line(0.04)]; span(ropes[0], new THREE.Vector3(r.x, 0.78, 26), new THREE.Vector3(r.x * 0.4, 0.75, 22)); g.add(ropes[0]);
      const tick = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 40), new THREE.MeshStandardMaterial({ color: '#4f9c98', emissive: '#1d5a56', roughness: 0.5 })); tick.position.set(r.x, 1.5, 26); tick.visible = false; g.add(tick); this.ropeV.push({ post, rope, ropes, tick });
    });
    // 도르래와 바구니
    PULLEYS.forEach((p) => { const o = new THREE.Group(), w = new THREE.Group(); for (const x of [-0.32, 0.32]) { const l = box(0.14, 1.5, 0.3, woods.dark); l.position.set(x, 0.75, 0); o.add(l); } const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 32), woods.dark); rim.rotation.y = Math.PI / 2; w.add(rim); for (let i = 0; i < 6; i++) { const s = box(0.07, 1.36, 0.07, woods.wood); s.rotation.x = (i / 6) * Math.PI; w.add(s); const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, 8), woods.wood); kn.rotation.z = Math.PI / 2; const a = (i / 6) * 6.283; kn.position.set(0, Math.cos(a) * 0.62, Math.sin(a) * 0.62); w.add(kn); } const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 14), ropeMat); drum.rotation.z = Math.PI / 2; w.add(drum); w.position.y = 1.25; o.add(w); o.position.set(p.x, 2, p.z); o.traverse((k) => (k.castShadow = true)); this.region('cliff').add(o); this.wheels.push(w); });
    const cl = this.region('cliff'); for (const x of [-3.2, 3.2]) { const p = box(0.36, 6, 0.36, woods.dark); p.position.set(x, 5, -1.7); cl.add(p); } const bm = box(7.2, 0.34, 0.4, woods.dark); bm.position.set(0, 8, -1.7); cl.add(bm);
    this.lift = new THREE.Group(); const lb = wickerBasket(0.62, 0.55); this.lift.add(lb); const lbna = bananaMesh(); lbna.position.set(0, 0.25, 0); this.lift.add(lbna); cl.add(this.lift); this.liftRopes = [line(), line(), line(), line()]; cl.add(...this.liftRopes);
    PULLEYS.forEach((p, i) => { const sg = Math.sign(p.x); span(this.liftRopes[i], new THREE.Vector3(p.x, 3.3, p.z), new THREE.Vector3(3.2 * sg, 7.9, -1.7)); span(this.liftRopes[2 + i], new THREE.Vector3(3.2 * sg, 7.9, -1.7), new THREE.Vector3(0.1 * sg, 7.75, -1.7)); });
    this.liftRope = line(); cl.add(this.liftRope);
    // 지름길 발판
    DOORS.forEach((d, i) => d.plates.forEach((q, k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.09, 28), new THREE.MeshStandardMaterial({ color: '#e7d9bd', roughness: 0.9 })); m.position.set(q.x, 2.04, q.z); m.receiveShadow = true; const s = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.035, 6, 30).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7f9d68', roughness: 0.8 })); s.position.y = 0.05; m.add(s); this.region(i === 1 ? 'south' : 'core').add(m); this.plates.push({ m, i, k }); }));
    // 코코넛과 과녁
    sim.coconuts.forEach(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), new THREE.MeshStandardMaterial({ color: '#7b5a40', roughness: 0.95 })); m.castShadow = true; G.add(m); this.coco.push(m); });
    TARGETS.forEach((t) => { const o = new THREE.Group(); [['#f7e7cf', 0.62], ['#4f9c98', 0.45], ['#f7e7cf', 0.28], ['#ea7a63', 0.13]].forEach(([c, r], i) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(r as number, r as number, 0.06 + i * 0.015, 30).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: c as string, roughness: 0.8 })); d.castShadow = i === 0; o.add(d); }); const p = box(0.1, t.y - 1.9, 0.1, woods.dark); p.position.set(0, -(t.y - 1.9) / 2, -0.1); o.add(p); o.position.set(t.x, t.y, t.z); this.region('core').add(o); this.targets.push(o); });
    // 광장 중앙 바구니
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.1, 40), new THREE.MeshStandardMaterial({ color: '#efe3ca', roughness: 0.9 })); ped.position.set(0, 2.03, -18); ped.receiveShadow = true; G.add(ped); this.plaza.position.set(0, 2.08, -18); G.add(this.plaza);
    const cm = new THREE.MeshStandardMaterial({ color: '#ea7a63', roughness: 0.95, side: THREE.DoubleSide }); for (let i = 0; i < 4; i++) { const p = new THREE.Group(), q = new THREE.Mesh(new THREE.SphereGeometry(0.66, 10, 10, (i * Math.PI) / 2, Math.PI / 2, 0, Math.PI / 2), cm); q.castShadow = true; p.add(q); p.position.y = 0.42; this.plaza.add(p); this.cloth.push(p); }
    // 바나나 표시: 금색 이중 링
    const rm = new THREE.MeshBasicMaterial({ color: '#FFBE28', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }); for (const [a, b] of [[0.62, 0.7], [0.88, 0.93]]) { const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 48).rotateX(-Math.PI / 2), rm); this.rings.add(r); } G.add(this.rings, this.banana);
    this.retRing = new THREE.Mesh(new THREE.BufferGeometry(), rm.clone()); G.add(this.retRing);
    // 탑승 원
    const br = new THREE.Mesh(new THREE.RingGeometry(BOARD.radius - 0.13, BOARD.radius, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff7e8', transparent: true, opacity: 0.9, depthWrite: false })); br.position.set(0, 2.025, -43); this.boardRing = br; this.boardFill = new THREE.Mesh(new THREE.CircleGeometry(BOARD.radius - 0.13, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ea7a63', transparent: true, opacity: 0.16, depthWrite: false })); this.boardFill.position.set(0, 2.02, -43); G.add(br, this.boardFill);
    this.balloon.position.set(BALLOON.x, 19, BALLOON.z); G.add(this.balloon, this.tether);
    this.scatter(); this.toys = new Toys(sim, G); this.arms = new Arsenal(sim, G, low);
    if (!low) { this.burner = new THREE.PointLight('#ff9340', 0, 17, 1.6); this.burner.position.y = 3.1; this.balloon.add(this.burner); this.glow = new THREE.PointLight('#ffc247', 0, 5.5, 1.8); G.add(this.glow); }
    // 선착장 등불과 반딧불이
    for (const [x, z] of [[-11.6, -35], [11.6, -35], [-11.6, -42], [11.6, -42], [-11.6, -49.5], [11.6, -49.5], [-4, -49.6], [4, -49.6]]) { const p = box(0.13, 1.9, 0.13, woods.dark); p.position.set(x, 2.95, z); const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), this.lamps); l.scale.y = 1.25; l.position.set(x, 4.05, z); this.region('dock').add(p, l); }
    const fr = rand(77), fp: number[] = []; for (let i = 0; i < 90; i++) fp.push((fr() * 2 - 1) * 17, 2.4 + fr() * 2.2, -48 + fr() * 44); const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    this.flies = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uK: { value: 0 } }, vertexShader: 'uniform float uTime; varying float vA; void main(){ vec3 p=position; float s=p.x*7.+p.z*3.; p+=vec3(sin(uTime*.6+s),sin(uTime*.9+s*1.7)*.6,cos(uTime*.5+s))*.8; vA=pow(.5+.5*sin(uTime*1.8+s*2.3),3.); vec4 v=viewMatrix*vec4(p,1.); gl_PointSize=46./-v.z; gl_Position=projectionMatrix*v; }', fragmentShader: 'varying float vA; uniform float uK; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.7,1.35,.55)*(1.-smoothstep(.1,1.,d))*vA*uK,1.); }' })); this.flies.frustumCulled = false; G.add(this.flies);
    // 먼 섬
    const far = (n: number) => { const g = smoothBall(12), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = 1 + 0.17 * Math.sin(x * 3.1 + n * 2) * Math.cos(z * 2.7 + n) + 0.09 * Math.sin(x * 7 + z * 5 + n); p.setXYZ(k, x * f, y * f * (0.75 + 0.35 * Math.sin(x * 2 + n * 3)), z * f); } g.computeVertexNormals(); return g; }, r = rand(9), fm = new THREE.MeshStandardMaterial({ color: '#8fb3ab', roughness: 1 }); for (let i = 0; i < 9; i++) { const a = -2.7 + i * 0.62 + r() * 0.3, d = 130 + r() * 70, m = new THREE.Mesh(far(i), fm), s = 9 + r() * 13; m.scale.set(s * 1.7, s * (0.5 + r() * 0.6), s); m.position.set(Math.sin(a) * d, -1, -Math.cos(a) * d); G.add(m); }
  }
  private liftRope: THREE.Mesh;
  private region(r: Region) { let g = this.regions.get(r); if (!g) { g = new THREE.Group(); this.regions.set(r, g); this.group.add(g); } return g; }

  private solid(s: Solid, grass: THREE.Material, sand: THREE.Material, cliffM: THREE.Material): THREE.Object3D[] {
    const h = s.y1 - s.y0, seed = Math.abs(s.x * 13 + s.z * 7) + 1, put = <T extends THREE.Object3D>(o: T, y = s.y0) => { o.position.set(s.x, y, s.z); return [o]; };
    switch (s.look) {
      case 'sand': case 'ground': case 'rock': if (s.floor) { const m = new THREE.Mesh(islandGeo(s.hx, s.hz, s.look === 'sand' ? 2.6 : 5, seed), s.look === 'sand' ? sand : s.look === 'rock' ? cliffM : grass); m.receiveShadow = true; m.castShadow = s.look !== 'sand'; return put(m, s.y1); } { const m = rock(s.hx, h, seed); return put(m); }
      case 'plank': case 'dock': { const g = new THREE.Group(), n = Math.round((s.hz * 2) / 0.53), d = (s.hz * 2) / n; for (let i = 0; i < n; i++) { const b = box(s.hx * 2 - 0.02, 0.16, d - 0.03, woods.wood); b.position.set(0, -0.08, -s.hz + (i + 0.5) * d); g.add(b); } const nx = Math.max(2, Math.round(s.hx / 2.4)); for (let i = 0; i < nx; i++) for (const z of s.look === 'dock' ? [-1, -0.33, 0.33, 1] : [-0.8, 0.8]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 5, 10), woods.dark); p.position.set(-s.hx + 0.35 + ((s.hx * 2 - 0.7) * i) / (nx - 1), -2.6, z * (s.hz - 0.35)); p.castShadow = true; g.add(p); } for (const x of [-1, 1]) { const b = box(0.2, 0.26, s.hz * 2, woods.dark); b.position.set(x * (s.hx - 0.1), -0.27, 0); g.add(b); } return put(g, s.y1); }
      case 'hedge': return put(hedge(s.hx, h, s.hz, seed));
      case 'vine': { const o = hedge(s.hx, h, s.hz, seed, true); this.doors.set(s.id, o); return put(o); }
      case 'gate': { const o = new THREE.Group(); for (let i = 0; i < 13; i++) { const b = box(0.36, 2 + (i % 2) * 0.12, 0.12, woods.wood); b.position.set(-2.8 + i * 0.467, 1, 0); o.add(b); } for (const y of [0.5, 1.5]) { const b = box(5.9, 0.16, 0.2, woods.dark); b.position.set(0, y, 0); o.add(b); } this.doors.set(s.id, o); return put(o); }
      case 'crate': return put(crateBox(s.hx * 2, h));
      case 'palm': { const o = palm(s.hx, seed); this.palms.push(o); return put(o); }
      default: return [];
    }
  }
  /** 풀, 꽃, 조개 */
  private scatter() {
    const r = rand(321), tuft = new THREE.ConeGeometry(0.035, 0.26, 3), tm = new THREE.MeshStandardMaterial({ color: '#8fae6a', roughness: 1 }), D = new THREE.Object3D();
    const free = (x: number, z: number) => { const g = this.sim.world.ground(x, z, 2.1); return g?.solid.floor && g.solid.look !== 'dock' && g.solid.look !== 'plank' ? g : null; };
    const field = (reg: Region, x0: number, x1: number, z0: number, z1: number, n: number) => { const im = new THREE.InstancedMesh(tuft, tm, n * 4), fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 7, 5), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), n); let c = 0, f = 0; for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), g = free(x, z); if (!g || g.solid.region !== reg || Math.abs(x) < 2.6 || Math.hypot(x, z + 18) < 4.2) continue; for (let k = 0; k < 4; k++) { D.position.set(x + (r() - 0.5) * 0.2, g.y + 0.1, z + (r() - 0.5) * 0.2); D.rotation.set((r() - 0.5) * 0.7, r() * 6, (r() - 0.5) * 0.7); D.scale.setScalar(0.7 + r() * 0.7); D.updateMatrix(); im.setMatrixAt(c++, D.matrix); } if (r() < 0.3) { D.position.set(x + 0.1, g.y + 0.2, z); D.scale.set(1, 0.7, 1); D.updateMatrix(); fl.setMatrixAt(f, D.matrix); fl.setColorAt(f++, new THREE.Color(['#fbf3e2', '#f1a9a0', '#e9e2f2'][Math.floor(r() * 3)])); } } im.count = c; fl.count = f; im.receiveShadow = true; this.region(reg).add(im, fl); };
    field('core', -14, 14, -34, -12, 420); field('south', -14, 14, -12, -2, 200); field('outer', -18, 18, -34, -2, 260); field('cliff', -15, 15, -1, 10, 260);
    const shell = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 6, 0, 6.283, 0, 1.4), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), 90); for (let i = 0; i < 90; i++) { D.position.set((r() * 2 - 1) * 15, 0.0, 23 + r() * 18); D.rotation.set((r() - 0.5) * 0.6, r() * 6, 0); const s = 0.5 + r() * 1.1; D.scale.set(s, s * 0.6, s * 0.8); D.updateMatrix(); shell.setMatrixAt(i, D.matrix); shell.setColorAt(i, new THREE.Color(['#fbeadb', '#f2c4b3', '#e6d8ea', '#f7f1e4'][i % 4])); } shell.castShadow = shell.receiveShadow = true; this.region('beach').add(shell);
    for (const [x, z, s] of [[-13.5, 38, 3], [13.6, 35, 5], [12.5, 40, 8]]) { const p = palm(0.45, s); p.position.set(x, 0, z); this.region('beach').add(p); }
  }
  private bake() {
    const d = this.foam.image.data as Uint8Array, F = this.sim.world.solids.filter((s) => s.active && s.floor && s.look !== 'plank'); for (let j = 0; j < 144; j++) for (let i = 0; i < 96; i++) { const x = -48 + i + 0.5, z = -76 + j + 0.5; let m = 12; for (const s of F) { if (s.look === 'dock') continue; m = Math.min(m, Math.hypot(Math.max(0, Math.abs(x - s.x) - s.hx), Math.max(0, Math.abs(z - s.z) - s.hz))); } const k = (j * 96 + i) * 4; d[k] = (m / 12) * 255; d[k + 3] = 255; } this.foam.needsUpdate = true;
  }

  onEvent(e: SimEvent) {
    if (e.type === 'floor.warn') {
      const parts = this.sim.world.solids.filter((s) => s.region === e.info && s.floor); for (const s of parts) { const dir = SAFE[s.id] ?? SAFE[s.region] ?? [0, -1], m = new THREE.Mesh(new THREE.PlaneGeometry(s.hx * 2, s.kind === 'ramp' ? 12.15 : s.hz * 2).rotateX(-Math.PI / 2), hatchMat(dir)); m.position.set(s.x, s.kind === 'ramp' ? 1.06 : s.y1 + 0.03, s.z); if (s.kind === 'ramp') m.rotation.x = Math.atan2(2, 12); this.group.add(m); this.hatch.push({ m, r: s.region }); }
    }
    if (e.type === 'floor.collapse') { const g = this.regions.get(e.info as Region); if (g) this.falling.push({ g, t: 0, seed: this.falling.length }); this.hatch = this.hatch.filter((h) => { if (h.r === e.info) { this.group.remove(h.m); return false; } return true; }); this.bake(); }
  }
  /** 이미 진행된 상태에서 시작할 때 맞춰 준다 */
  sync() { for (const r of this.sim.world.gone) { const g = this.regions.get(r); if (g) g.visible = false; } this.hatch.forEach((h) => this.group.remove(h.m)); this.hatch = []; for (const r of this.sim.world.warned) this.onEvent({ id: 0, roundId: 0, tick: 0, type: 'floor.warn', info: r }); this.bake(); if (this.sim.tick > this.sim.balloonAt - 6 * 60) this.balloonY = 12; }

  update(dt: number, focus: THREE.Vector3, bananaPos: THREE.Vector3 | null, bananaYaw: number, carried: boolean) {
    const s = this.sim; this.clock += dt; shared.uTime.value = this.clock; const t = this.clock;
    // 시간대 보간. 해는 앞쪽 왼편에 낮게 걸려 털 가장자리와 긴 그림자를 만든다
    const want = this.keyMode === 'lobby' ? 262 : s.time; this.tNow = this.tNow < 0 || Math.abs(want - this.tNow) > 30 ? want : this.tNow + (want - this.tNow) * Math.min(1, dt * 1.5);
    let i0 = 0; while (i0 < KEY.length - 2 && KEY[i0 + 1].t <= this.tNow) i0++; const A = KEY[i0], Z = KEY[i0 + 1], q = THREE.MathUtils.smoothstep(this.tNow, A.t, Z.t), mix = (a: number, b: number) => a + (b - a) * q;
    this.dusk = THREE.MathUtils.smoothstep(this.tNow, 230, 380); this.night = THREE.MathUtils.smoothstep(this.tNow, 330, 390); const el = mix(A.el, Z.el), az = this.keyMode === 'lobby' ? -2.25 : -2.42 + this.dusk * 0.22;
    const dir = this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); if (this.keyMode === 'lobby') dir.set(-0.86, 0.42, 0.12).normalize();
    const shadowDir = dir.clone(); shadowDir.y = Math.max(shadowDir.y, 0.3); shadowDir.normalize(); this.sun.position.copy(focus).addScaledVector(shadowDir, 42); this.sun.target.position.copy(focus); this.sun.color.copy(A.sun).lerp(Z.sun, q); this.sun.intensity = mix(A.si, Z.si);
    this.hemi.color.copy(A.hs).lerp(Z.hs, q); this.hemi.groundColor.copy(A.hg).lerp(Z.hg, q); this.hemi.intensity = mix(A.hi, Z.hi); this.exposure = mix(A.ex, Z.ex); this.scene.environmentIntensity = mix(A.env, Z.env); (this.scene.fog as THREE.Fog).color.copy(A.fog).lerp(Z.fog, q);
    tod.uSun.value.copy(dir); tod.uZen.value.copy(A.zen).lerp(Z.zen, q); tod.uHor.value.copy(A.hor).lerp(Z.hor, q); tod.uSunC.value.copy(this.sun.color); tod.uNight.value = this.night; this.lamps.emissiveIntensity = this.dusk * 4.5; (this.flies.material as THREE.ShaderMaterial).uniforms.uK.value = this.dusk;
    this.toys.update(dt, t); this.arms.update(dt, t, this.puff);
    for (const f of this.falling) { f.t += dt; f.g.position.y = -f.t * f.t * 1.6; f.g.rotation.z = Math.sin(f.seed + 1) * f.t * 0.02; if (f.t > 4) f.g.visible = false; }
    this.falling = this.falling.filter((f) => f.t < 4.2);
    for (const h of this.hatch) (h.m.material as THREE.ShaderMaterial).uniforms.uK.value = 0.5 + 0.5 * Math.sin(t * 6);
    for (const [id, o] of this.doors) { const open = !s.world.byId.get(id)!.active; if (open && o.visible) { o.position.y -= dt * 1.5; o.scale.y = Math.max(0.05, o.scale.y - dt * 0.4); if (o.position.y < 0) o.visible = false; } }
    const done = s.ropes.filter((r) => r.locked).length; this.planks.forEach((p, i) => { p.visible = i < done; const k = i < done ? 1 : 0.02; p.scale.z += (k - p.scale.z) * Math.min(1, dt * 5); }); if (s.bridgeOpen && this.gateB.visible) { this.gateBy += dt; this.gateB.position.y = -this.gateBy * 1.4; if (this.gateBy > 1) this.gateB.visible = false; }
    this.ropeV.forEach((v, i) => { const r = s.ropes[i]; r.holders.forEach((h, k) => { const ring = v.post[k].userData.ring as THREE.Mesh; ring.position.z = 0.18 + (h >= 0 || (s.npc.working && s.npc.kind === 'rope' && s.npc.index === i) ? 0.16 + Math.sin(t * 22) * 0.02 : 0); const need = !r.locked && h < 0 && (s.tick > T.highlightRopes || r.holders.some((x) => x >= 0)); ring.scale.setScalar(need ? 1.25 + Math.sin(t * 6) * 0.2 : 1); (ring.material as THREE.MeshStandardMaterial).emissive.set(need ? '#b03a20' : '#000000'); }); v.tick.visible = r.locked || r.ticks > 0; v.tick.scale.setScalar(r.locked ? 1 : 0.3 + (0.7 * r.ticks) / COOP.ropeHold); v.tick.rotation.y = t; v.rope.position.y = 0.78 + (r.locked ? 0 : r.ticks > 0 ? Math.sin(t * 30) * 0.012 : -0.03); });
    if (s.pulley.holders[0] && s.pulley.holders[1] && !s.pulley.done || (s.npc.working && s.npc.kind === 'pulley')) this.spin += dt * 4; this.wheels.forEach((w) => (w.rotation.x = -this.spin));
    const lp = s.pulley.ticks / COOP.pulleyTotal, ly = 2.3 + lp * 4.4; this.lift.position.set(0, this.lift.position.y + (ly - this.lift.position.y) * Math.min(1, dt * 6), -0.9); this.lift.rotation.y = Math.sin(t) * 0.12; span(this.liftRope, new THREE.Vector3(0, 7.8, -0.95), new THREE.Vector3(0, this.lift.position.y + 0.55, -0.9)); this.lift.visible = !s.contest;
    this.plates.forEach((p) => { const d = s.doors[p.i]; p.m.position.y = d.on[p.k] || d.open ? 1.985 : 2.04; });
    s.coconuts.forEach((c, i) => { const m = this.coco[i]; m.visible = !c.gone && c.owner < 0; m.position.set(c.x, c.y + 0.19, c.z); m.rotation.x += c.air ? dt * 9 : 0; });
    this.targets.forEach((o, i) => { o.visible = !s.contest; o.rotation.y = s.targets[i].hit > 0 ? (s.targets[i].hit / 60) * Math.PI * 4 : Math.sin(t + i) * 0.12; });
    this.cloth.forEach((c, i) => { const a = s.contest ? 1 : 0, k = c.userData.k ?? 0, n = k + (a - k) * Math.min(1, dt * 4); c.userData.k = n; const q = (i + 0.5) * (Math.PI / 2); c.rotation.set(Math.cos(q + 1.57) * -1.9 * n * 0, 0, 0); c.position.set(-Math.cos(q) * n * 0.55, 0.42 - n * 0.42, Math.sin(q) * n * 0.55); c.scale.setScalar(1 - n * 0.35); c.scale.y = 1 - n * 0.8; });
    if (s.contest) { const k = Math.max(0.001, this.plaza.scale.y - dt * 0.7); this.plaza.scale.set(1, k, 1); this.plaza.visible = k > 0.02; }
    // 바나나
    const b = s.banana, vis = s.contest && !carried && b.returning === 0 && !s.ended; this.banana.visible = !!bananaPos && vis; this.rings.visible = this.banana.visible && b.state === 'FREE';
    if (bananaPos && vis) { this.banana.position.copy(bananaPos); if (b.state === 'FREE') { this.banana.position.y += 0.16 + Math.sin(t * 2.6) * 0.05; this.banana.rotation.set(0, t * 1.1, 0); } else this.banana.rotation.set(t * 9, bananaYaw, 0); this.rings.position.set(bananaPos.x, bananaPos.y + 0.05, bananaPos.z); this.rings.children[1].scale.setScalar(1 + 0.12 * Math.sin(t * 4)); }
    this.retRing.visible = b.returning > 0; if (b.returning > 0) { this.retRing.geometry.dispose(); this.retRing.geometry = new THREE.RingGeometry(0.5, 0.95, 40, 1, 0, Math.max(0.01, 6.283 * (1 - b.returning / 60))).rotateX(-Math.PI / 2); this.retRing.position.set(b.rx, 2.13, b.rz); }
    // 열기구: 292초부터 내려온다
    const down = THREE.MathUtils.smoothstep(s.tick, s.balloonAt - 9 * 60, s.balloonAt), target = THREE.MathUtils.lerp(17, 2, down) + (down < 1 ? Math.sin(t * 0.7) * 0.35 * (1 - down) : 0); this.balloonY += (target - this.balloonY) * Math.min(1, dt * 3); this.balloon.position.set(BALLOON.x + Math.sin(t * 0.4) * 1.2 * (1 - down), this.balloonY + this.rise, BALLOON.z); this.balloon.rotation.z = Math.sin(t * 0.8) * 0.02; const env = this.balloon.userData.env as THREE.Object3D; env.rotation.z = Math.sin(t * 0.9) * 0.025;
    const fl = this.balloon.userData.flame as THREE.Mesh, power = b.state === 'BOARDING' ? 0.5 + b.boardTicks / 100 : this.rise > 0 ? 1.4 : s.tick > s.balloonAt - 600 ? 0.5 + 0.2 * Math.sin(t * 3) : Math.max(0, Math.sin(t * 0.9)) * 0.5; fl.scale.set(0.6 + power * 0.7, Math.max(0.01, power * (1 + 0.15 * Math.sin(t * 41))), 0.6 + power * 0.7); fl.position.y = 2.75 + 0.45 * fl.scale.y; if (this.burner) this.burner.intensity = power * (14 + 5 * Math.sin(t * 23)) * (0.4 + this.dusk); if (this.glow) { this.glow.intensity = s.contest && !s.ended ? 0.9 + 0.35 * Math.sin(t * 3) : 0; if (bananaPos) this.glow.position.set(bananaPos.x, bananaPos.y + 0.5, bananaPos.z); }
    this.tether.visible = this.rise === 0 && down < 0.98; if (this.tether.visible) span(this.tether, new THREE.Vector3(0, 2, -46.6), this.balloon.position.clone());
    const ready = s.balloonReady && !s.ended; this.boardRing.visible = this.boardFill.visible = !s.ended; (this.boardRing.material as THREE.MeshBasicMaterial).opacity = ready ? 0.95 : 0.35; const bf = this.boardFill; bf.scale.setScalar(b.state === 'BOARDING' ? Math.max(0.02, b.boardTicks / s.boardHold) : 1); (bf.material as THREE.MeshBasicMaterial).opacity = b.state === 'BOARDING' ? 0.75 : ready ? 0.16 + 0.08 * Math.sin(t * 4) : 0.04;
  }
  dispose(scene: THREE.Scene) { scene.remove(this.group); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }); this.foam.dispose(); this.sun.shadow.map?.dispose(); }
}
