import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leafMat, stripeMat, woodMat } from './materials';

export const smoothBall = (d: number) => { const g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); };
export const rand = (s: number) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
const sh = <T extends THREE.Object3D>(o: T, cast = true) => { o.traverse((k) => { if ((k as THREE.Mesh).isMesh) { k.castShadow = cast; k.receiveShadow = true; } }); return o; };
const wood = woodMat('dock'), dark = woodMat('dark'), crate = woodMat('crate');
export const ropeMat = new THREE.MeshStandardMaterial({ color: '#d9c199', roughness: 1 });
const vnoise = (x: number, y: number, z: number) => Math.sin(x * 1.7 + y * 2.3) * 0.5 + Math.sin(y * 3.1 - z * 1.9) * 0.3 + Math.sin(z * 2.7 + x * 4.1) * 0.2;

/** 윗면은 규칙과 정확히 같은 사각형, 아래는 좁아지는 바위섬 */
export function islandGeo(hx: number, hz: number, depth: number, seed: number) {
  const seg = 1, nx = Math.max(1, Math.round((hx * 2) / seg)), nz = Math.max(1, Math.round((hz * 2) / seg)), ring: [number, number][] = [];
  for (let i = 0; i < nx; i++) ring.push([-hx + (2 * hx * i) / nx, -hz]); for (let i = 0; i < nz; i++) ring.push([hx, -hz + (2 * hz * i) / nz]);
  for (let i = 0; i < nx; i++) ring.push([hx - (2 * hx * i) / nx, hz]); for (let i = 0; i < nz; i++) ring.push([-hx, hz - (2 * hz * i) / nz]);
  const pos: number[] = [], idx: number[] = [], n = ring.length;
  const lv: [number, number][] = [[0, 0], [-0.07, 0.05], [-0.3, 0.1], [-0.8, -0.02], [-1.6, -0.25], [-depth, -1.1]];
  lv.forEach(([y, out], l) => ring.forEach(([x, z]) => { const nn = l > 1 ? vnoise(x + seed, y * 2 + l, z) * 0.14 * l * 0.6 : 0, lx = Math.sign(x) * (Math.abs(x) > hx - 1e-3 ? 1 : 0), lz = Math.sign(z) * (Math.abs(z) > hz - 1e-3 ? 1 : 0), o = out + Math.min(0, nn - 0.05); pos.push(x + lx * o, y + (l > 1 ? nn * 0.3 : 0), z + lz * o); }));
  for (let l = 0; l < lv.length - 1; l++) for (let i = 0; i < n; i++) { const a = l * n + i, b = l * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const side = g.toNonIndexed(); side.computeVertexNormals(); const top = new THREE.PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2).toNonIndexed(); side.deleteAttribute('uv'); top.deleteAttribute('uv');
  return mergeGeometries([side, top]);
}

const leafGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.09, 0.1, 0, 0.26); s.quadraticCurveTo(-0.09, 0.1, 0, 0); const g = new THREE.ShapeGeometry(s, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getY(i) * 2.2) ** 2) * 0.25 + Math.abs(p.getX(i)) * 0.35); g.computeVertexNormals(); return g; })();
const hedgeM = leafMat('#4f7a56', '#93b572', 'hedge'), vineM = leafMat('#5d8a5c', '#b9cf82', 'vine'), innerM = new THREE.MeshStandardMaterial({ color: '#456b4c', roughness: 1 });
const flowerM = new THREE.MeshStandardMaterial({ color: '#f1a9a0', roughness: 0.8, side: THREE.DoubleSide }), heartM = new THREE.MeshStandardMaterial({ color: '#fbeecf', roughness: 0.8 });
export function hedge(hx: number, h: number, hz: number, seed: number, vine = false) {
  const g = new THREE.Group(), r = rand(seed + 3), core = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 - 0.1, h - 0.1, hz * 2 * (vine ? 0.4 : 0.9)), vine ? dark : innerM); core.position.y = h / 2; g.add(core);
  const area = (hx + hz) * 4 * h + hx * hz * 4, n = Math.round(area * (vine ? 34 : 46)), im = new THREE.InstancedMesh(leafGeo, vine ? vineM : hedgeM, n), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), o = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = r() * area; let x, y, z; const a1 = hx * 4 * h, a2 = hz * 4 * h;
    if (t < a1) { x = (r() * 2 - 1) * hx; y = r() * h; z = r() < 0.5 ? hz : -hz; o.set(0, 0.25, Math.sign(z)); } else if (t < a1 + a2) { z = (r() * 2 - 1) * hz; y = r() * h; x = r() < 0.5 ? hx : -hx; o.set(Math.sign(x), 0.25, 0); } else { x = (r() * 2 - 1) * hx; z = (r() * 2 - 1) * hz; y = h; o.set(0, 1, 0); }
    o.add(new THREE.Vector3(r() - 0.5, r() * 0.5 - 0.1, r() - 0.5).multiplyScalar(1.3)).normalize(); q.setFromUnitVectors(up, o);
    im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z).addScaledVector(o, -0.08), q, new THREE.Vector3().setScalar(0.75 + r() * 0.75)));
  }
  g.add(im);
  if (vine) for (let i = 0; i < hx * 9; i++) { const f = new THREE.Group(), s = r() < 0.5 ? 1 : -1; for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.06, 8), flowerM); const a = (k / 5) * 6.283; p.position.set(Math.cos(a) * 0.065, Math.sin(a) * 0.065, 0); f.add(p); } f.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), heartM)); f.position.set((r() * 2 - 1) * hx * 0.92, 0.3 + r() * (h - 0.4), s * (hz + 0.13)); f.rotation.y = s < 0 ? Math.PI : 0; f.scale.setScalar(0.9 + r() * 0.6); g.add(f); }
  sh(g); return g;
}

const trunkM = new THREE.MeshStandardMaterial({ color: '#b39477', roughness: 1 }), frondM = leafMat('#5f9068', '#b4cd84', 'frond');
export function palm(r0: number, seed: number) {
  const g = new THREE.Group(), r = rand(seed * 71 + 5), lean = r() * 6.28, H = 4.6 + r() * 1.3, pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new THREE.Vector3(Math.cos(lean) * t * t * 0.9, t * H, Math.sin(lean) * t * t * 0.9); });
  const cv = new THREE.CatmullRomCurve3(pts), tg = new THREE.TubeGeometry(cv, 40, 0.17, 10), p = tg.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= 40; i++) { const c = cv.getPoint(i / 40), k = (1 - (i / 40) * 0.35) * (1 + (i % 4 < 2 ? 0.07 : 0)) * (1 + Math.max(0, 1 - i / 6) * 0.7); for (let j = 0; j <= 10; j++) { const n = i * 11 + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); } } tg.computeVertexNormals(); g.add(new THREE.Mesh(tg, trunkM));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + r(), c2 = new THREE.CatmullRomCurve3([new THREE.Vector3(Math.cos(a) * 0.1, 0.55, Math.sin(a) * 0.1), new THREE.Vector3(Math.cos(a) * r0 * 0.7, 0.32, Math.sin(a) * r0 * 0.7), new THREE.Vector3(Math.cos(a + 0.2) * r0 * 1.05, -0.05, Math.sin(a + 0.2) * r0 * 1.05)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c2, 8, 0.1, 7), trunkM)); }
  const top = pts[8], fr: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283 + r() * 0.25, L = 2.2 + r() * 0.6, dr = 0.9 + r() * 0.9;
    const F = (t: number) => new THREE.Vector3(t * L, 0.75 * Math.sin(t * 1.9) - dr * t * t * 0.95, 0);
    for (let k = 0; k < 13; k++) for (const sd of [1, -1]) { const t0 = 0.04 + k / 13.5, t1 = t0 + 0.07, p0 = F(t0), p1 = F(t1), w = 0.62 * Math.pow(Math.sin(Math.PI * (0.1 + t0 * 0.86)), 0.7), e = F(t0 + 0.13).add(new THREE.Vector3(0.05, -0.26 * w - 0.06, sd * w)), g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute([...p0.toArray(), ...p1.toArray(), ...e.toArray()], 3)); g3.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, sd * 0.35, 0, 1, sd * 0.35, 0, 0.8, sd * 0.7], 3)); g3.applyMatrix4(new THREE.Matrix4().makeRotationY(-a)); fr.push(g3); }
  }
  const crown = new THREE.Mesh(mergeGeometries(fr), frondM.clone()); crown.material.onBeforeCompile = frondM.onBeforeCompile; crown.material.customProgramCacheKey = frondM.customProgramCacheKey; crown.position.copy(top); g.add(crown);
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), dark); c.position.copy(top).add(new THREE.Vector3(Math.cos(i * 2.1) * 0.2, -0.16, Math.sin(i * 2.1) * 0.2)); g.add(c); }
  sh(g); g.userData.crown = crown; return g;
}
export function rock(r: number, h: number, seed: number) {
  const g0 = new THREE.IcosahedronGeometry(1, 5); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); const g = mergeVertices(g0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + vnoise(x * 1.6 + seed, y * 1.6, z * 1.6) * 0.09; p.setXYZ(i, x * r * n * 1.02, Math.min(1, (y * 0.5 + 0.55) * n) * h, z * r * n * 1.02); } g.computeVertexNormals();
  return sh(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#cbbda9', roughness: 0.95 })));
}
export function crateBox(s: number, h: number) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(s, h, s), crate); b.position.y = h / 2; g.add(b); for (const x of [-1, 1]) for (const z of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, h + 0.03, 0.12), dark); p.position.set((x * (s - 0.08)) / 2, h / 2, (z * (s - 0.08)) / 2); g.add(p); } return sh(g); }

export function wickerBasket(r = 1, h = 1) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#c79a66', roughness: 0.9 }), m2 = new THREE.MeshStandardMaterial({ color: '#a87a4c', roughness: 0.9 }), rows = 10;
  for (let i = 0; i < rows; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * (0.82 + 0.16 * (i / rows)), (h / rows) * 0.56, 6, 32), i % 2 ? m : m2); t.rotation.x = Math.PI / 2; t.position.y = ((i + 0.5) * h) / rows; g.add(t); }
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.84, r * 0.8, 0.06, 28), m2); fl.position.y = 0.04; g.add(fl); const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.075, 8, 36), dark); rim.rotation.x = Math.PI / 2; rim.position.y = h; g.add(rim);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, s = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, h, 5), m); s.position.set(Math.cos(a) * r * 0.95, h / 2, Math.sin(a) * r * 0.95); g.add(s); } return sh(g);
}
/** 산호색 열기구. 바구니 바닥이 y=0 */
export function balloon() {
  const g = new THREE.Group(); g.add(wickerBasket(1, 1));
  const prof = [[0.55, 0], [0.8, 0.35], [1.6, 1.4], [2.5, 2.7], [3.0, 4.0], [2.95, 5.1], [2.4, 6.2], [1.4, 7.0], [0.5, 7.35], [0.01, 7.42]].map(([x, y]) => new THREE.Vector2(x, y)), sp = new THREE.SplineCurve(prof).getPoints(40).map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y));
  const lg = new THREE.LatheGeometry(sp, 72), p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.028 * Math.abs(Math.sin(a * 6)); p.setX(i, x * k); p.setZ(i, z * k); } lg.computeVertexNormals();
  const env = new THREE.Mesh(lg, stripeMat()); env.position.y = 3.1; g.add(env); g.userData.env = env;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, A = new THREE.Vector3(Math.cos(a) * 0.98, 1, Math.sin(a) * 0.98), Bv = new THREE.Vector3(Math.cos(a) * 0.72, 3.3, Math.sin(a) * 0.72), c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, A.distanceTo(Bv), 5), ropeMat); c.position.copy(A).lerp(Bv, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); g.add(c); }
  const br = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 14), new THREE.MeshStandardMaterial({ color: '#8d8a86', metalness: 0.7, roughness: 0.4 })); br.position.y = 2.62; g.add(br);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.9, 14, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.7, 0.35), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); fl.position.y = 3.2; g.add(fl); g.userData.flame = fl;
  const bunt = ['#4f9c98', '#f7e7cf', '#ea7a63']; for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283, t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 3), new THREE.MeshStandardMaterial({ color: bunt[i % 3], roughness: 0.9 })); t.scale.z = 0.15; t.position.set(Math.cos(a) * 1.08, 0.86, Math.sin(a) * 1.08); t.rotation.set(Math.PI, -a + Math.PI / 2, 0); g.add(t); }
  return sh(g);
}
/** 몸통보다 넓은 초승달. 금색은 목표물 전용 */
export function bananaMesh() {
  const R = 0.36, A = 1.4, N = 36, K = 5, S = 25, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = -Math.PI / 2 + (t * 2 - 1) * A, u = Math.abs(t * 2 - 1), r = 0.098 * Math.pow(Math.max(0, 1 - Math.pow(u, 3.4)), 0.62) + (u > 0.93 ? 0.022 : 0.012); for (let j = 0; j < S; j++) { const b = (j / S) * 6.283, ed = 1 + 0.07 * Math.cos(b * K); const rr = R + Math.cos(b) * r * ed; pos.push(Math.cos(a) * rr, Math.sin(a) * rr + R, Math.sin(b) * r * ed); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + ((j + 1) % S); idx.push(a, a + S, b, b, a + S, b + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const gold = new THREE.MeshPhysicalMaterial({ color: '#FFBE28', metalness: 0.72, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: '#8a4a00', emissiveIntensity: 0.32, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const o = new THREE.Group(); o.add(new THREE.Mesh(g, gold)); const tip = new THREE.MeshStandardMaterial({ color: '#7d5320', roughness: 0.6, metalness: 0.3 });
  for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * A, c = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, s > 0 ? 0.11 : 0.05, 8), tip); c.position.set(Math.cos(a) * R, Math.sin(a) * R + R, 0).add(new THREE.Vector3(-Math.sin(a) * s, Math.cos(a) * s, 0).multiplyScalar(0.03)); c.rotation.z = a + (s > 0 ? 0 : Math.PI); o.add(c); }
  return sh(o);
}
export const woods = { wood, dark, crate };
