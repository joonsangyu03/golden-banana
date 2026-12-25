import * as THREE from 'three';
import type { CharId } from '../sim/types';
import { furMaterial, shellGeometry, type FurLook } from './fur';
import { RigidBuilder, sculpt, type Prim } from './sculpt';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// 뼈 번호
export const B = { pelvis: 0, spine: 1, head: 2, armL: 3, foreL: 4, handL: 5, armR: 6, foreR: 7, handR: 8, legL: 9, shinL: 10, footL: 11, legR: 12, shinR: 13, footR: 14, tail: 15 };
const TAILS = 8, NB = 15 + TAILS;

interface Shape {
  look: FurLook; ear: string; earIn: string; hand: string; foot: string; muzzle: string; nose: string; lid: string; iris: string | null; mouth: string;
  pelvis: [number, number]; chest: [number, number]; neck: [number, number]; head: [number, number]; squash: [number, number, number];
  hair: { p: [number, number, number]; r: number; s: [number, number, number]; len: number }; bodyFur: number; limbFur: number;
  shoulder: [number, number]; elbow: [number, number, number]; wrist: [number, number, number]; armR: [number, number]; handS: number;
  hip: [number, number]; knee: number; ankle: number; legR: [number, number]; footS: number;
  tailR: [number, number]; tailSize: number; tailTurn: number;
  eye: { x: number; y: number; r: number; lid: number }; mz: { y: number; s: [number, number, number]; z: number }; earP: [number, number, number]; earR: number; smile: number;
  strands: { n: number; len: number; curl: number; color: string; up: number };
}
const SHAPES: Record<CharId, Shape> = {
  PINK: {
    look: { root: '#ec9fb2', tip: '#ffe0e5', belly: '#fbe8d0', skin: '#fbe9d6', belly0: [0, 0.66, 0.02], bellyR: [0.075, 0.17, 1], eye: [0.066, 1.075, 0.08], eyeR: [0.078, 0.082], freq: 165, tipPow: 0.9 },
    ear: '#f7bfa4', earIn: '#ef9f86', hand: '#f6c9b4', foot: '#f6c9b4', muzzle: '#fbe6d2', nose: '#ec8793', lid: '#fbdccb', iris: '#b0604c', mouth: '#a9545a',
    pelvis: [0.43, 0.13], chest: [0.68, 0.105], neck: [0.82, 0.045], head: [1.06, 0.2], squash: [1.08, 0.95, 0.98],
    hair: { p: [0, 1.17, -0.03], r: 0.2, s: [1.15, 0.9, 1], len: 0.17 }, bodyFur: 0.034, limbFur: 0.028,
    shoulder: [0.1, 0.74], elbow: [0.21, 0.56, 0], wrist: [0.27, 0.37, 0.03], armR: [0.036, 0.028], handS: 1, hip: [0.075, 0.38], knee: 0.23, ankle: 0.07, legR: [0.068, 0.034], footS: 1,
    tailR: [0.042, 0.03], tailSize: 0.27, tailTurn: 1.55, eye: { x: 0.071, y: 1.078, r: 0.057, lid: 0.08 }, mz: { y: 0.985, s: [0.095, 0.062, 0.062], z: 0.165 }, earP: [0.215, 1.0, -0.02], earR: 0.088, smile: 1,
    strands: { n: 170, len: 0.2, curl: 1.5, color: '#ffe9ec', up: 0.7 },
  },
  MINT: {
    look: { root: '#74c8a8', tip: '#dcf8e8', belly: '#e4ebcf', skin: '#f3e3d0', belly0: [0, 0.36, 0.02], bellyR: [0.17, 0.17, 1], eye: [0.058, 0.985, 0.08], eyeR: [0.063, 0.062], freq: 150, tipPow: 1.25 },
    ear: '#efc9b0', earIn: '#dba88f', hand: '#cfe3c4', foot: '#a9d8b8', muzzle: '#f5dcca', nose: '#e2a598', lid: '#efe1cd', iris: '#3f9a4e', mouth: '#a05b52',
    pelvis: [0.4, 0.232], chest: [0.66, 0.125], neck: [0.78, 0.085], head: [0.965, 0.185], squash: [1.1, 0.94, 1],
    hair: { p: [0, 1.13, -0.03], r: 0.2, s: [1.32, 0.86, 1.15], len: 0.21 }, bodyFur: 0.06, limbFur: 0.03,
    shoulder: [0.115, 0.68], elbow: [0.245, 0.53, 0.02], wrist: [0.3, 0.37, 0.05], armR: [0.045, 0.034], handS: 0.95, hip: [0.1, 0.25], knee: 0.16, ankle: 0.07, legR: [0.075, 0.045], footS: 1.15,
    tailR: [0.056, 0.042], tailSize: 0.31, tailTurn: 1.45, eye: { x: 0.06, y: 0.985, r: 0.045, lid: 0.62 }, mz: { y: 0.89, s: [0.105, 0.075, 0.075], z: 0.16 }, earP: [0.2, 0.9, -0.02], earR: 0.075, smile: -1,
    strands: { n: 230, len: 0.24, curl: 0.35, color: '#e4fbef', up: 1 },
  },
  AQUA: {
    look: { root: '#3b9f9c', tip: '#8cdad0', belly: '#dcefe8', skin: '#f6e5ca', belly0: [0, 0.47, 0.02], bellyR: [0.115, 0.2, 1], eye: [0.052, 1.055, 0.08], eyeR: [0.07, 0.075], freq: 170, tipPow: 1.1 },
    ear: '#f2ddc2', earIn: '#dcbd9d', hand: '#d9d2b4', foot: '#7fb5a3', muzzle: '#f8e8d2', nose: '#c98d7a', lid: '#f6e5ca', iris: null, mouth: '#9c463d',
    pelvis: [0.42, 0.19], chest: [0.7, 0.115], neck: [0.82, 0.08], head: [1.035, 0.21], squash: [1.02, 0.98, 0.98],
    hair: { p: [0, 1.17, -0.06], r: 0.17, s: [0.98, 1.05, 1.1], len: 0.17 }, bodyFur: 0.03, limbFur: 0.024,
    shoulder: [0.11, 0.74], elbow: [0.225, 0.56, 0.0], wrist: [0.28, 0.37, 0.04], armR: [0.055, 0.045], handS: 1.05, hip: [0.085, 0.27], knee: 0.17, ankle: 0.065, legR: [0.07, 0.032], footS: 1.15,
    tailR: [0.04, 0.03], tailSize: 0.3, tailTurn: 1.65, eye: { x: 0.05, y: 1.05, r: 0.019, lid: 0 }, mz: { y: 0.945, s: [0.105, 0.085, 0.085], z: 0.165 }, earP: [0.232, 0.99, -0.02], earR: 0.078, smile: 0.8,
    strands: { n: 150, len: 0.17, curl: 0.3, color: '#a2e6dc', up: 0.8 },
  },
};

interface Template { body: THREE.BufferGeometry; skin: THREE.BufferGeometry; hair: THREE.BufferGeometry; joints: THREE.Vector3[]; parents: number[]; furBase: THREE.Material; furShell: THREE.Material; skinMat: THREE.Material; hairMat: THREE.Material; s: Shape }
const cache = new Map<CharId, Template>();
const ell = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

function template(id: CharId): Template {
  const hit = cache.get(id); if (hit) return hit;
  const s = SHAPES[id], P: Prim[] = [], J: THREE.Vector3[] = new Array(NB), par: number[] = new Array(NB).fill(-1);
  const down: [number, number, number] = [0, -0.75, 0];
  const add = (bone: number, a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, k: number, fur: number, comb = down, sc?: [number, number, number]) => P.push({ bone, a, b, ra, rb, k, fur, comb, s: sc });
  J[B.pelvis] = V(0, s.pelvis[0], 0); J[B.spine] = V(0, (s.pelvis[0] + s.chest[0]) / 2, 0); J[B.head] = V(0, s.neck[0] + 0.02, 0); par[B.spine] = B.pelvis; par[B.head] = B.spine;
  const mid = V(0, (s.pelvis[0] * 0.45 + s.chest[0] * 0.55), 0), midR = s.pelvis[1] * 0.42 + s.chest[1] * 0.58;
  add(B.pelvis, J[B.pelvis], mid, s.pelvis[1], midR, 0.05, s.bodyFur); add(B.spine, mid, V(0, s.chest[0], 0), midR, s.chest[1], 0.05, s.bodyFur);
  add(B.spine, V(0, s.chest[0], 0), V(0, s.neck[0] + 0.05, 0.005), s.chest[1] * 0.8, s.neck[1], 0.05, s.bodyFur);
  add(B.head, V(0, s.head[0], 0), V(0, s.head[0], 0), s.head[1], s.head[1], 0.03, s.bodyFur * 1.1, [0, -0.35, -0.1], s.squash);
  const hp = V(...s.hair.p); add(B.head, hp, hp, s.hair.r, s.hair.r, 0.05, s.hair.len, [0, 0.75, id === 'AQUA' ? -0.7 : -0.2], s.hair.s);
  for (const [sg, arm, leg] of [[1, B.armL, B.legL], [-1, B.armR, B.legR]] as const) {
    const m = (p: [number, number, number]) => V(p[0] * sg, p[1], p[2]);
    J[arm] = V(s.shoulder[0] * sg, s.shoulder[1], 0); J[arm + 1] = m(s.elbow); J[arm + 2] = m(s.wrist); par[arm] = B.spine; par[arm + 1] = arm; par[arm + 2] = arm + 1;
    add(arm, J[arm], J[arm + 1], s.armR[0] * 1.1, s.armR[0], 0.02, s.limbFur); add(arm + 1, J[arm + 1], J[arm + 2], s.armR[0], s.armR[1], 0.03, s.limbFur);
    J[leg] = V(s.hip[0] * sg, s.hip[1], 0); J[leg + 1] = V(s.hip[0] * 1.08 * sg, s.knee, 0.015); J[leg + 2] = V(s.hip[0] * 1.08 * sg, s.ankle, 0); par[leg] = B.pelvis; par[leg + 1] = leg; par[leg + 2] = leg + 1;
    add(leg, J[leg], J[leg + 1], s.legR[0], s.legR[1] * 1.15, 0.05, s.limbFur); add(leg + 1, J[leg + 1], J[leg + 2], s.legR[1] * 1.15, s.legR[1] * 0.85, 0.03, s.limbFur * 0.6);
  }
  // 꼬리: 뒤로 나갔다가 위로 말리는 나선. 뒤와 앞에서 모두 보이게 비스듬히 튼다
  const ta = 1.12, dir = V(Math.sin(ta), 0, -Math.cos(ta)), R = s.tailSize, root = V(0.02, Math.max(0.34, s.pelvis[0] - 0.05), -s.pelvis[1] * 0.75), c0 = root.clone().addScaledVector(dir, R);
  const tp = (t: number) => { const th = Math.PI + t * s.tailTurn * Math.PI * 2, r = R * (1 - 0.74 * Math.pow(t, 0.85)); return c0.clone().addScaledVector(dir, Math.cos(th) * r).add(V(0, Math.sin(th) * r * 0.95, 0)); };
  const SUB = 4;
  for (let i = 0; i < TAILS; i++) {
    J[B.tail + i] = tp(i / TAILS); par[B.tail + i] = i ? B.tail + i - 1 : B.pelvis;
    for (let k = 0; k < SUB; k++) { const a = (i + k / SUB) / TAILS, b = (i + (k + 1) / SUB) / TAILS, r = (t: number) => s.tailR[0] + (s.tailR[1] - s.tailR[0]) * t; add(B.tail + i, tp(a), tp(b), r(a), r(b), 0.012, s.limbFur * (id === 'MINT' ? 1.3 : 1), [0, 0, 0]); }
  }
  const body = sculpt(P, 0.0245);

  // 피부 부품
  const rb = new RigidBuilder(), sph = () => new THREE.SphereGeometry(1, 20, 14), hz = s.head[1] * s.squash[2];
  rb.add(sph(), B.head, s.muzzle, ell(0, s.mz.y, s.mz.z, ...s.mz.s));
  if (id === 'PINK') for (const g of [1, -1]) rb.add(sph(), B.head, '#f8aeb0', ell(0.125 * g, 1.0, 0.142, 0.035, 0.026, 0.012, 0.75 * g));
  rb.add(sph(), B.head, s.nose, ell(0, s.mz.y + s.mz.s[1] * 0.78, s.mz.z + s.mz.s[2] * 0.62, 0.022, 0.012, 0.014));
  for (const g of [1, -1]) rb.add(sph(), B.head, new THREE.Color(s.nose).multiplyScalar(0.5), ell(0.009 * g, s.mz.y + s.mz.s[1] * 0.78, s.mz.z + s.mz.s[2] * 0.62 + 0.011, 0.004, 0.005, 0.004));
  const cup = [[0, -0.05], [0.45, -0.02], [0.72, 0.12], [0.86, 0.26], [0.97, 0.27], [1, 0.16], [0.9, -0.08], [0.55, -0.3], [0, -0.38]].map(([x, y]) => new THREE.Vector2(x + 1e-4, y));
  for (const g of [1, -1]) {
    const m = ell(s.earP[0] * g, s.earP[1], s.earP[2], s.earR, s.earR, s.earR * 1.12, 0.55 * g, 0.05, -0.1 * g).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    rb.add(new THREE.LatheGeometry(cup.slice(3).reverse(), 26), B.head, s.ear, m); rb.add(new THREE.LatheGeometry(cup.slice(0, 5).reverse(), 26), B.head, s.earIn, m);
  }
  for (const [g, h, f] of [[1, B.handL, B.footL], [-1, B.handR, B.footR]] as const) {
    const w = J[h], q = s.handS;
    rb.add(sph(), h, s.hand, ell(w.x + 0.006 * g, w.y - 0.03 * q, w.z + 0.005, 0.034 * q, 0.044 * q, 0.026 * q));
    for (let i = 0; i < 3; i++) rb.add(new THREE.CapsuleGeometry(0.0115 * q, 0.04 * q, 3, 8), h, s.hand, ell(w.x + (0.006 + 0.004 * i) * g, w.y - 0.082 * q, w.z + (-0.018 + i * 0.02) * q, 1, 1, 1, 0, 0.12 - i * 0.12, 0.08 * g));
    rb.add(new THREE.CapsuleGeometry(0.012 * q, 0.028 * q, 3, 8), h, s.hand, ell(w.x - 0.018 * g, w.y - 0.045 * q, w.z + 0.032 * q, 1, 1, 1, 0, -0.6, -0.5 * g));
    const a = J[f], z = s.footS;
    rb.add(sph(), f, s.foot, ell(a.x + 0.006 * g, 0.03, 0.04 * z, 0.044 * z, 0.03, 0.078 * z, 0.18 * g));
    for (let i = 0; i < 4; i++) rb.add(sph(), f, id === 'PINK' ? s.foot : new THREE.Color(s.foot).lerp(new THREE.Color('#f2e6cc'), 0.6), ell(a.x + (0.02 + (i - 1.5) * 0.023 * z) * g, 0.02, 0.112 * z - Math.abs(i - 1) * 0.006, 0.0135 * z, 0.016, 0.022 * z));
  }
  const skin = rb.build();

  // 외곽 잔털 카드
  const rnd = seeded(id.charCodeAt(0) * 977), hv: number[] = [], hn: number[] = [], hc: number[] = [], st = s.strands, col = new THREE.Color(st.color), SEG = 6;
  for (let i = 0; i < st.n; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(1 - rnd() * 1.15), n = V(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
    if (n.z > 0.55 && n.y < 0.5) continue;
    const o = V(n.x * s.hair.r * s.hair.s[0], n.y * s.hair.r * s.hair.s[1], n.z * s.hair.r * s.hair.s[2]).multiplyScalar(0.95).add(hp), L = st.len * (0.75 + rnd() * 0.75);
    const d = n.clone().add(V((rnd() - 0.5) * 0.7, st.up * 0.5 + (rnd() - 0.5) * 0.5, id === 'AQUA' ? -0.6 : (rnd() - 0.5) * 0.6)).normalize(), side = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(d).normalize(), up2 = d.clone().cross(side);
    const cr = st.curl * (0.5 + rnd()), sg = rnd() > 0.5 ? 1 : -1, pts: THREE.Vector3[] = [];
    let p = o.clone(), dd = d.clone(); for (let k = 0; k <= SEG; k++) { pts.push(p.clone()); dd.applyAxisAngle(up2, (sg * cr * 1.4 * k) / SEG / 2).add(V(0, -0.05, 0)).normalize(); p.addScaledVector(dd, L / SEG); }
    for (let k = 0; k < SEG; k++) { const w0 = 0.0032 * (1 - k / SEG), w1 = 0.0032 * (1 - (k + 1) / SEG); for (const ax of [side, up2]) { const a0 = pts[k].clone().addScaledVector(ax, w0), a1 = pts[k].clone().addScaledVector(ax, -w0), b0 = pts[k + 1].clone().addScaledVector(ax, w1), b1 = pts[k + 1].clone().addScaledVector(ax, -w1); for (const q of [a0, a1, b0, a1, b1, b0]) { hv.push(q.x, q.y, q.z); hn.push(n.x, n.y, n.z); hc.push(col.r, col.g, col.b); } } }
  }
  const hair = new THREE.BufferGeometry(); hair.setAttribute('position', new THREE.Float32BufferAttribute(hv, 3)); hair.setAttribute('normal', new THREE.Float32BufferAttribute(hn, 3)); hair.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3));
  void hz;
  const t: Template = { body, skin, hair, joints: J, parents: par, s, furBase: furMaterial(s.look, false), furShell: furMaterial(s.look, true), skinMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.6 }), hairMat: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: new THREE.Color(s.strands.color).multiplyScalar(0.2), roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.7 }) };
  cache.set(id, t); return t;
}

const irisTex = (hex: string) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, col = new THREE.Color(hex), css = (m: number) => '#' + col.clone().multiplyScalar(m).getHexString(); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#0d0808'); r.addColorStop(0.42, '#120b0a'); r.addColorStop(0.5, css(0.6)); r.addColorStop(0.8, css(1.25)); r.addColorStop(1, css(0.42)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.globalAlpha = 0.22; g.strokeStyle = '#fff'; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 32, 64 + Math.sin(a) * 32); g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const disc = (r: number, ang: number) => { // 눈동자: 구면 조각에 평면 투영 UV
  const g = new THREE.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, ang); g.rotateX(Math.PI / 2); const p = g.attributes.position, u = g.attributes.uv, m = r * Math.sin(ang); for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + (p.getX(i) / m) * 0.5, 0.5 + (p.getY(i) / m) * 0.5); return g;
};

export type Mood = 'calm' | 'smug' | 'shock' | 'strain' | 'joy' | 'sad';
export interface PoseInput {
  speed: number; grounded: boolean; vy: number; airTime: number; roll: number; hang: number; grabbed: boolean; grabbing: boolean; carry: boolean; boarding: number; windup: boolean; throwing: number;
  work: '' | 'rope' | 'pulley' | 'rescue'; coconut: boolean; weapon: number; fire: number; dead: boolean; result: '' | 'win' | 'lose' | 'wave' | 'sit' | 'sitwave'; lookSide: number;
}
export const IDLE_POSE: PoseInput = { speed: 0, grounded: true, vy: 0, airTime: 0, roll: 0, hang: 0, grabbed: false, grabbing: false, carry: false, boarding: 0, windup: false, throwing: 0, work: '', coconut: false, weapon: 0, fire: 0, dead: false, result: '', lookSide: 0 };

export class Monkey {
  root = new THREE.Group(); private tilt = new THREE.Group(); bones: THREE.Bone[] = []; private shells: THREE.InstancedBufferGeometry; private maxLayers: number;
  private q: { x: number; y: number; z: number }[] = Array.from({ length: NB }, () => ({ x: 0, y: 0, z: 0 })); private phase = Math.random() * 6; private t = Math.random() * 10; private bob = 0; private squash = 0; private squashV = 0; private wasGround = true;
  private eyes: { pivot: THREE.Group; lid: THREE.Mesh | null; ball: THREE.Object3D }[] = []; private mouths: Record<string, THREE.Mesh> = {}; private blink = 2; private gx = 0; private gy = 0; private spin = 0; carry = new THREE.Group(); mood: Mood = 'calm'; private tpl: Template; private smugT = 0; private hairMesh: THREE.SkinnedMesh;

  constructor(readonly id: CharId, layers = 18) {
    const t = (this.tpl = template(id)), s = t.s; this.maxLayers = layers;
    for (let i = 0; i < NB; i++) { const b = new THREE.Bone(); this.bones.push(b); }
    for (let i = 0; i < NB; i++) { const p = t.parents[i]; this.bones[i].position.copy(t.joints[i]); if (p >= 0) { this.bones[i].position.sub(t.joints[p]); this.bones[p].add(this.bones[i]); } }
    const holder = new THREE.Group(); holder.add(this.bones[0]); this.root.add(this.tilt); this.tilt.add(holder); holder.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(this.bones); this.shells = shellGeometry(t.body, layers);
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { const k = new THREE.SkinnedMesh(g, m); k.bind(skel, new THREE.Matrix4()); k.frustumCulled = false; k.castShadow = cast; k.receiveShadow = true; holder.add(k); return k; };
    mk(t.body, t.furBase, true); mk(t.skin, t.skinMat, true); const sh = mk(this.shells, t.furShell, false); sh.renderOrder = 1;
    // 잔털은 머리뼈에 통째로 붙인다
    const h = new THREE.Mesh(t.hair, t.hairMat) as unknown as THREE.SkinnedMesh; h.position.copy(t.joints[B.head]).negate(); h.frustumCulled = false; this.bones[B.head].add(h); this.hairMesh = h;

    const H = this.bones[B.head], jh = t.joints[B.head], loc = (x: number, y: number, z: number) => V(x, y, z).sub(jh);
    const white = new THREE.MeshPhysicalMaterial({ color: '#fffaf5', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.7 }), black = new THREE.MeshPhysicalMaterial({ color: '#0d0b0c', roughness: 0.08, clearcoat: 1, envMapIntensity: 0.8 }), glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const iris = s.iris ? new THREE.MeshPhysicalMaterial({ map: irisTex(s.iris), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6 }) : null, lidM = new THREE.MeshStandardMaterial({ color: s.lid, roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.6 });
    const surf = (x: number, y: number) => { const hx = x / (s.head[1] * s.squash[0]), hy = (y - s.head[0]) / (s.head[1] * s.squash[1]); return Math.sqrt(Math.max(0, 1 - hx * hx - hy * hy)) * s.head[1] * s.squash[2]; };
    for (const g of [1, -1]) {
      const piv = new THREE.Group(), ball = new THREE.Group(), r = s.eye.r, z = surf(s.eye.x, s.eye.y);
      piv.position.copy(loc(s.eye.x * g, s.eye.y, iris ? z - r * 0.52 : z + 0.002)); piv.rotation.y = iris ? 0.16 * g : 0.1 * g; H.add(piv); piv.add(ball);
      if (iris) { ball.add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), white), new THREE.Mesh(disc(r * 1.012, 0.66), iris)); const gl = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 10, 8), glint); gl.position.set(r * 0.3, r * 0.36, r * 0.9); piv.add(gl); }
      else { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), black); e.scale.set(0.95, 1.12, 0.6); ball.add(e); const gl = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 8, 8), glint); gl.position.set(r * 0.32, r * 0.42, r * 0.52); piv.add(gl); }
      const lid = new THREE.Mesh(new THREE.SphereGeometry(iris ? r * 1.07 : r * 1.25, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidM); if (!iris) lid.scale.z = 0.7; piv.add(lid);
      this.eyes.push({ pivot: piv, lid, ball });
    }
    const mm = new THREE.MeshStandardMaterial({ color: s.mouth, roughness: 0.6 }), M = s.mz, on = (x: number, y: number) => loc(x, M.y + y, M.z + Math.sqrt(Math.max(0, 1 - (x / M.s[0]) ** 2 - (y / M.s[1]) ** 2)) * M.s[2] + 0.0005);
    const curve = (bend: number, w: number, y0: number) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return on(u * w * M.s[0], y0 * M.s[1] + bend * (u * u - 0.35) * M.s[1]); })), 20, 0.0032, 6), mm);
    this.mouths.smile = curve(0.42 * Math.abs(s.smile), 0.68, -0.3); this.mouths.frown = curve(-0.42, 0.56, -0.18); this.mouths.flat = curve(-0.08, 0.5, -0.25);
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshStandardMaterial({ color: '#7a2f33', roughness: 0.7 })); o.scale.set(0.026, 0.03, 0.012); o.position.copy(on(0, -0.35 * M.s[1])); this.mouths.open = o;
    const w = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), (o.material as THREE.Material)); w.scale.set(M.s[0] * 0.5, 0.026, 0.02); w.position.copy(on(0, -0.32 * M.s[1])).add(V(0, 0, -0.006)); this.mouths.grin = w;
    for (const k in this.mouths) H.add(this.mouths[k]);
    this.carry.position.copy(V(0, s.chest[0] - 0.02, s.chest[1] + 0.13)).sub(t.joints[B.spine]); this.bones[B.spine].add(this.carry);
  }
  /** 팀 색 목도리. 몸통에 붙어 함께 움직인다 */
  private neck: { g: THREE.Group; m: THREE.MeshStandardMaterial } | null = null;
  scarf(color: string | null) { if (this.neck) { this.neck.g.visible = !!color; if (color) this.neck.m.color.set(color); return; } if (!color) return; const s = this.tpl.s, m = new THREE.MeshStandardMaterial({ color, roughness: 0.75 }), r = s.neck[1] + 0.062, t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.034, 10, 26).rotateX(Math.PI / 2), m), g = new THREE.Group(); t.scale.y = 1.35; g.add(t); for (const [x, a, l] of [[-0.02, 0.3, 0.17], [0.045, -0.25, 0.13]]) { const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, l, 4, 8), m); e.scale.z = 0.5; e.position.set(x, -0.1, r + 0.015); e.rotation.set(-0.25, 0, a * 0.6); g.add(e); } g.traverse((o) => { o.castShadow = true; }); g.position.copy(V(0, s.neck[0] - 0.005, 0.005)).sub(this.tpl.joints[B.spine]); this.bones[B.spine].add(g); this.neck = { g, m }; }
  setLayers(n: number) { this.shells.instanceCount = Math.max(1, Math.min(this.maxLayers, n)); this.hairMesh.visible = n > 5; }
  get height() { return this.tpl.s.hair.p[1] + this.tpl.s.hair.r + 0.18; }
  steal() { this.smugT = 1.6; }

  update(dt: number, p: PoseInput) {
    this.t += dt; const T = this.t, id = this.id, q = Array.from({ length: NB }, () => [0, 0, 0]), slow = id === 'MINT';
    const run = Math.min(1, p.speed / 4.5), moving = p.grounded && p.speed > 0.4 && !p.roll && !p.hang; this.phase += dt * (slow ? 13.5 : 12.5) * Math.max(0.35, run) * (moving ? 1 : 0);
    const s = Math.sin(this.phase), c = Math.cos(this.phase); let bob = 0, tiltX = 0, k = 16;
    const both = (b: number, x: number, z: number) => { q[b][0] = x; q[b][2] = z; q[b + 3][0] = x; q[b + 3][2] = -z; }; // 왼팔 기준, 오른팔은 거울
    // 대기
    const br = Math.sin(T * (slow ? 1.5 : 2.3)); q[B.spine][0] = br * 0.025; both(B.armL, br * 0.03, 0); q[B.head][0] = -br * 0.02;
    if (id === 'PINK') q[B.head][2] = Math.sin(T * 0.7) > 0.1 ? 0.2 : -0.08; else if (id === 'AQUA') q[B.head][1] = Math.sin(T * 0.8) * 0.25; else q[B.head][0] += 0.05;
    if (moving) {
      const a = 0.95 * run; q[B.legL] = [s * a, 0, 0]; q[B.legR] = [-s * a, 0, 0]; q[B.shinL] = [Math.max(0, -c) * 1.1 * run + 0.1, 0, 0]; q[B.shinR] = [Math.max(0, c) * 1.1 * run + 0.1, 0, 0];
      q[B.armL] = [-s * 0.95 * run, 0, 0.1]; q[B.armR] = [s * 0.95 * run, 0, -0.1]; q[B.foreL] = [-0.7 * run, 0, 0]; q[B.foreR] = [-0.7 * run, 0, 0];
      q[B.spine] = [0.2 * run, -s * 0.14 * run, 0]; q[B.pelvis] = [0, s * 0.12 * run, (slow ? 0.13 : 0.05) * s * run]; q[B.head] = [-0.16 * run, s * 0.06, -(slow ? 0.1 : 0.03) * s]; bob = Math.abs(c) * 0.05 * run; k = 30;
    }
    if (!p.grounded && !p.hang && !p.roll) { const up = p.vy > 0; both(B.armL, up ? -2.5 : -1.1, up ? 0.25 : 1.05); q[B.legL] = [up ? 0.3 : -0.7, 0, 0]; q[B.legR] = [up ? 0.7 : -0.4, 0, 0]; q[B.shinL] = [up ? 0.5 : 0.8, 0, 0]; q[B.shinR] = [up ? 0.9 : 0.5, 0, 0]; }
    if (p.carry) { both(B.armL, -1.02, 0.34); q[B.foreL] = [-1.0, 0, -0.5]; q[B.foreR] = [-1.0, 0, 0.5]; if (moving) { q[B.spine][0] = -0.1; q[B.pelvis][2] = 0.13 * s; } }
    else if (p.weapon === 3) { const f = p.fire; q[B.armR] = f > 0 ? [-1.5, 1.3 - 2.4 * (1 - f), 0] : [-0.85, 0, -0.15]; q[B.foreR] = [f > 0 ? -0.25 : -0.75, 0, 0]; if (f > 0) { q[B.spine] = [0.12, 0.7 - 1.5 * (1 - f), 0]; k = 44; } }
    else if (p.weapon === 4) { q[B.armR] = [-1.2, 0, 0]; q[B.foreR] = [-1.1, 0, 0.2]; }
    else if (p.weapon) { const r = p.fire * p.fire * 0.4; q[B.armR] = [-1.25 - r, 0, 0.12]; q[B.foreR] = [-0.35, 0, 0]; q[B.armL] = p.weapon === 1 ? q[B.armL] : [-1.2 - r, 0, -0.35]; if (p.weapon !== 1) q[B.foreL] = [-0.55, 0, -0.3]; if (r > 0.02) q[B.spine] = [-r * 0.6, 0, 0]; }
    else if (p.coconut) { q[B.armR] = [-1.2, 0, 0]; q[B.foreR] = [-1.2, 0, 0]; }
    if (p.work === 'rope') { const y = Math.sin(T * 9) * 0.12; both(B.armL, -1.35 + y, -0.2); both(B.foreL, -0.35 - y, -0.1); q[B.spine] = [-0.35 + y * 0.6, 0, 0]; q[B.pelvis] = [-0.15, 0, 0]; q[B.legL] = [-0.55, 0, 0]; q[B.legR] = [0.25, 0, 0]; q[B.shinL] = [0.4, 0, 0]; q[B.shinR] = [0.3, 0, 0]; }
    if (p.work === 'pulley') { const a = T * 5; both(B.armL, -1.4 + Math.sin(a) * 0.45, -0.1); both(B.foreL, -0.5 + Math.cos(a) * 0.35, 0); q[B.spine] = [0.18 + Math.sin(a) * 0.16, 0, Math.cos(a) * 0.08]; q[B.legL] = [-0.3, 0, 0]; q[B.legR] = [0.3, 0, 0]; }
    if (p.work === 'rescue') { both(B.armL, -1.05, 0.05); q[B.spine] = [0.75, 0, 0]; q[B.head] = [-0.4, 0, 0]; q[B.legL] = [-0.9, 0, 0]; q[B.shinL] = [1.0, 0, 0]; q[B.legR] = [0.1, 0, 0]; q[B.shinR] = [0.5, 0, 0]; bob -= 0.05; }
    if (p.windup) { both(B.armL, -0.7, 0.1); both(B.foreL, -1.7, 0); q[B.spine] = [-0.3, 0, 0]; k = 40; }
    if (p.throwing > 0) { const o = p.throwing > 0.6 ? -2.4 : -1.45; both(B.armL, o, 0.05); both(B.foreL, -0.1, 0); q[B.spine] = [p.throwing > 0.6 ? -0.25 : 0.4, 0, 0]; k = 34; }
    if (p.grabbing) { both(B.armL, -1.5, -0.12); both(B.foreL, -0.2, 0); q[B.spine][0] = -0.2; }
    if (p.grabbed) { both(B.armL, -2.4 + Math.sin(T * 24) * 0.4, 0.6); q[B.head][2] = Math.sin(T * 20) * 0.2; q[B.legL] = [Math.sin(T * 22) * 0.5, 0, 0]; q[B.legR] = [-Math.sin(T * 22) * 0.5, 0, 0]; k = 30; }
    if (p.hang) { both(B.armL, -2.95, 0.1); both(B.foreL, -0.12, 0); q[B.legL] = [Math.sin(T * 9) * 0.55, 0, 0]; q[B.legR] = [-Math.sin(T * 9) * 0.55, 0, 0]; q[B.head] = [-0.5, 0, Math.sin(T * 5) * 0.15]; }
    if (p.roll > 0) { both(B.armL, -1.5, 0.25); both(B.foreL, -1.4, 0); q[B.legL] = [-1.8, 0, 0.1]; q[B.legR] = [-1.7, 0, -0.1]; q[B.shinL] = [1.9, 0, 0]; q[B.shinR] = [1.8, 0, 0]; q[B.spine] = [0.6, 0, 0]; q[B.head] = [0.5, 0, 0]; this.spin = -(1 - p.roll) * Math.PI * 2; k = 26; } else this.spin = 0;
    if (p.boarding > 0) { const y = Math.sin(T * 16) * 0.06; both(B.armL, -1.15 + y, 0.3); q[B.spine][0] = 0.1; q[B.head][0] = -0.35; bob += Math.abs(Math.sin(T * 7)) * 0.035; }
    if (p.result === 'win') { const y = Math.sin(T * 7); q[B.armL] = [-0.95, 0, 0.2]; q[B.foreL] = [-1, 0, -0.4]; q[B.armR] = [-2.7, 0, -0.35 + y * 0.35]; q[B.foreR] = [-0.2, 0, y * 0.3]; q[B.head] = [-0.1, 0, y * 0.1]; bob += Math.abs(y) * 0.03; }
    if (p.result === 'sit' || p.result === 'sitwave') { // 걸상에 걸터앉아 다리를 달랑거린다
      const w = Math.sin(T * (slow ? 1.6 : 2.6) + this.phase) * 0.22, y = Math.sin(T * 8); q[B.legL] = [-1.42, 0, 0.12]; q[B.legR] = [-1.42, 0, -0.12]; q[B.shinL] = [1.25 + w, 0, 0]; q[B.shinR] = [1.25 - w, 0, 0]; q[B.spine] = [0.06 + br * 0.03, 0, 0]; both(B.armL, -0.55, 0.12); both(B.foreL, -0.5, -0.25);
      if (p.result === 'sitwave') { q[B.armR] = [-2.7, 0, -0.3 + y * 0.4]; q[B.foreR] = [-0.15, 0, y * 0.3]; bob += Math.abs(y) * 0.02; }
    }
    if (p.result === 'wave') { const y = Math.sin(T * 8 + this.phase); q[B.armR] = [-2.8, 0, -0.3 + y * 0.45]; q[B.foreR] = [-0.1, 0, y * 0.35]; q[B.head] = [-0.45, 0, y * 0.08]; if (id === 'PINK') { q[B.armL] = [-2.8, 0, 0.3 - y * 0.45]; bob += Math.abs(y) * 0.07; } }
    if (p.result === 'lose') { both(B.armL, 0.15, -0.05); q[B.spine] = [0.32, 0, 0]; q[B.head] = [0.38, 0, 0]; }
    if (this.smugT > 0) { this.smugT -= dt; if (id === 'PINK') q[B.head][2] = 0.18; }
    // 꼬리: 몸보다 늦게 따라온다
    for (let i = 0; i < TAILS; i++) { const w = Math.sin(T * (moving ? 7 : 2.1) - i * 0.55), curl = !p.grounded ? -0.16 : p.roll ? 0.2 : id === 'AQUA' && this.squash < -0.02 ? 0.1 : 0; q[B.tail + i] = [curl * 0.55 + w * 0.03, w * (moving ? 0.05 : 0.04), curl * 0.8 + w * 0.04]; }

    // 착지 눌림: MINT는 한 박자 늦게 멈춘다
    if (p.grounded && !this.wasGround) this.squashV = -(slow ? 3.4 : 2.4); this.wasGround = p.grounded;
    this.squashV += (-this.squash * (slow ? 150 : 260) - this.squashV * (slow ? 9 : 18)) * dt; this.squash += this.squashV * dt; this.squash = Math.max(-0.22, Math.min(0.22, this.squash));
    const a = 1 - Math.exp(-k * dt), at = 1 - Math.exp(-7 * dt);
    for (let i = 0; i < NB; i++) { const e = this.q[i], f = i >= B.tail ? at : a; e.x += (q[i][0] - e.x) * f; e.y += (q[i][1] - e.y) * f; e.z += (q[i][2] - e.z) * f; this.bones[i].rotation.set(e.x, e.y, e.z); }
    this.bob += (bob - this.bob) * Math.min(1, dt * 24);
    const pel = this.bones[0], base = this.tpl.joints[0]; pel.position.set(base.x, base.y + this.bob, base.z); pel.scale.set(1 - this.squash * 0.5, 1 + this.squash * 0.9, 1 - this.squash * 0.5);
    if (p.roll > 0) { const h = 0.45; tiltX = this.spin; this.tilt.position.set(0, h - Math.cos(tiltX) * h * 0.9, -Math.sin(tiltX) * h * 0.9 * 0.3); this.tilt.rotation.x = tiltX; } else { this.tilt.position.set(0, 0, 0); this.tilt.rotation.x = 0; }
    this.face(dt, p);
  }

  private face(dt: number, p: PoseInput) {
    const s = this.tpl.s; let m: Mood = 'calm';
    if (p.roll > 0 || p.hang || p.grabbed || (!p.grounded && p.vy < -9)) m = 'shock'; else if (p.result === 'win' || p.result === 'wave' || p.result === 'sitwave') m = 'joy'; else if (p.result === 'lose') m = 'sad'; else if (p.work || p.windup || p.boarding > 0) m = 'strain'; else if (this.smugT > 0 || p.carry) m = 'smug'; this.mood = m;
    this.blink -= dt; if (this.blink < -0.14) this.blink = 1.8 + Math.random() * 3; if (p.throwing > 0.8 && this.id === 'AQUA') this.blink = Math.min(this.blink, 0);
    const shut = this.blink < 0 ? 1 : 0, lid = shut ? 1 : m === 'shock' ? (this.id === 'MINT' ? 0.12 : -0.1) : m === 'strain' ? s.eye.lid + 0.28 : m === 'joy' ? Math.max(s.eye.lid, 0.3) : m === 'sad' ? s.eye.lid + 0.2 : m === 'smug' ? Math.max(s.eye.lid, 0.42) : s.eye.lid;
    let gx = Math.sin(this.t * 0.6) * 0.12 + p.lookSide * 0.45, gy = 0; if (m === 'smug') gx = Math.sin(this.t * 1.4) > 0 ? 0.55 : -0.55; if (p.hang || p.result === 'wave') gy = 0.35;
    this.gx += (gx - this.gx) * Math.min(1, dt * 12); this.gy += (gy - this.gy) * Math.min(1, dt * 10);
    for (const e of this.eyes) { if (s.iris) { e.ball.rotation.set(-this.gy, this.gx, 0); e.lid!.rotation.x = -Math.PI / 2 + 0.35 + Math.min(1, Math.max(-0.1, lid)) * 1.75; e.lid!.visible = true; const wide = m === 'shock' ? 1.13 : 1; e.pivot.scale.setScalar(wide); } else { e.lid!.visible = lid > 0.3; e.lid!.rotation.x = lid > 0.9 ? 1.2 : 0.1; e.pivot.scale.setScalar(m === 'shock' ? 1.3 : 1); } }
    const mo = m === 'shock' ? 'open' : m === 'joy' ? (this.id === 'MINT' ? 'flat' : 'grin') : m === 'sad' ? 'frown' : m === 'strain' ? (this.id === 'AQUA' ? 'smile' : 'flat') : s.smile < 0 ? 'frown' : 'smile';
    for (const k in this.mouths) this.mouths[k].visible = k === mo;
  }
}
