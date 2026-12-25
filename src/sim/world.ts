import { MOVE } from './config';

export type Region = 'beach' | 'bridge' | 'cliff' | 'core' | 'outer' | 'south' | 'dock';
export interface Solid {
  id: string;
  kind: 'box' | 'cyl' | 'ramp';
  x: number; z: number; hx: number; hz: number; // cyl은 hx=반지름
  y0: number; y1: number;
  region: Region;
  floor: boolean;   // 걸을 수 있는 발판
  tall: boolean;    // 뛰어넘을 수 없음. 바나나도 위에 얹히지 않는다
  look: string;     // 표현 계층용 힌트
  active: boolean;
}
export interface V2 { x: number; z: number }

const S = (id: string, look: string, region: Region, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, o: Partial<Solid> = {}): Solid => ({
  id, look, region, kind: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y0, y1,
  floor: false, tall: y1 - y0 > 1.3, active: true, ...o,
});
const floor = (id: string, region: Region, x0: number, x1: number, z0: number, z1: number, y: number, look = 'ground') =>
  S(id, look, region, x0, x1, z0, z1, y - 1.6, y, { floor: true, tall: false });
const cyl = (id: string, look: string, region: Region, x: number, z: number, r: number, y0: number, h: number): Solid => ({
  id, look, region, kind: 'cyl', x, z, hx: r, hz: r, y0, y1: y0 + h, floor: false, tall: h > 1.3, active: true,
});

export const ROPES = [-9, 0, 9].map((x) => ({ z: 26, x, handles: [{ x: x - 1.5, z: 26 }, { x: x + 1.5, z: 26 }] }));
export const PULLEYS: V2[] = [{ x: -10, z: 4 }, { x: 10, z: 4 }];
export const DOORS = [
  { id: 'doorL', plates: [{ x: -12.6, z: -25 }, { x: -9.4, z: -25 }] },
  { id: 'doorC', plates: [{ x: -1.5, z: -7 }, { x: 1.5, z: -7 }] },
  { id: 'doorR', plates: [{ x: 9.0, z: -25.7 }, { x: 13.0, z: -25.7 }] },
];
export const COCONUTS: V2[] = [{ x: -5, z: -12.6 }, { x: 5.4, z: -15 }, { x: 0, z: -22.5 }];
export const TARGETS = [{ x: -13.6, z: -31, y: 3.6 }, { x: 0, z: -31.5, y: 4.2 }, { x: 13.6, z: -31, y: 3.6 }];
/** 간식 상자 자리와 버섯 점프대 */
export const SNACKS: V2[] = [{ x: -7, z: -14 }, { x: 7, z: -13.4 }, { x: -11.2, z: -19.6 }, { x: 11, z: -18.4 }, { x: 0, z: -24.6 }, { x: -11, z: -32 }, { x: 11, z: -32 }, { x: -8.5, z: -44 }, { x: 8.5, z: -44 }];
/** 무기 상자. 광장 어귀 둘, 가운데 둘, 북쪽 하나, 선착장 둘 */
export const CRATES: V2[] = [{ x: -3.4, z: -10.6 }, { x: 3.4, z: -10.6 }, { x: -6.2, z: -21.6 }, { x: 6.2, z: -21.8 }, { x: 0, z: -33 }, { x: -9.4, z: -38.2 }, { x: 9.4, z: -38.2 }];
export const PADS: V2[] = [{ x: -6, z: -25.2 }, { x: 6, z: -25.2 }, { x: 4.8, z: -37 }];
export const PEDESTAL_CENTER: V2 = { x: 0, z: -18 };
export const PEDESTALS: V2[] = [PEDESTAL_CENTER, { x: -7.5, z: -18.5 }, { x: 5.5, z: -19 }, { x: 0, z: -30.5 }, { x: 0, z: -37.5 }];
export const BALLOON: V2 = { x: 0, z: -46.6 };
export const SPAWNS: V2[] = Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI * (i + 0.5)) / 6; // 바다를 등진 반원
  return { x: Math.cos(a) * 6, z: 33 + Math.sin(a) * 4.5 };
});
export const RESPAWNS: Record<'beach' | 'cliff' | 'plaza' | 'plazaSouth', V2[]> = {
  beach: [{ x: -11, z: 36 }, { x: -4, z: 38 }, { x: 4, z: 38 }, { x: 11, z: 36 }, { x: 0, z: 31 }],
  cliff: [{ x: -11, z: 7 }, { x: 11, z: 7 }, { x: -5, z: 1 }, { x: 5, z: 1 }, { x: 0, z: 7 }],
  plaza: [{ x: -11.5, z: -13.2 }, { x: 11, z: -13.5 }, { x: -6, z: -30 }, { x: 6, z: -30 }, { x: -9, z: -46 }, { x: 9, z: -46 }, { x: -9, z: -37 }, { x: 9, z: -37 }],
  plazaSouth: [{ x: -11, z: -5 }, { x: -5, z: -4.5 }, { x: 5, z: -4.5 }, { x: 11, z: -5 }, { x: 0, z: -4 }],
};

export class World {
  solids: Solid[] = [];
  byId = new Map<string, Solid>();
  version = 1;               // 길찾기 캐시 무효화용
  warned = new Set<Region>(); // 붕괴 예고 중
  gone = new Set<Region>();

  constructor() {
    const a = this.solids;
    a.push(floor('beach', 'beach', -16, 16, 22, 42, 0, 'sand'));
    a.push(S('ramp', 'bridge', 'bridge', -4, 4, 10, 22, -0.6, 2, { kind: 'ramp', floor: true, tall: false, active: false }));
    a.push(floor('cliff', 'cliff', -15, 15, -2, 10, 2, 'rock'));
    a.push(floor('coreA', 'core', -14, 8, -34, -12, 2));
    a.push(floor('coreB', 'core', 8, 14, -34, -24.8, 2));
    a.push(floor('coreC', 'core', 8, 14, -16, -12, 2));
    a.push(floor('plank1', 'core', 9.5, 12.5, -20, -16.8, 2, 'plank'));
    a.push(floor('plank2', 'core', 9.5, 12.5, -24, -20.8, 2, 'plank'));
    a.push(floor('outerL', 'outer', -18, -14, -34, -2, 2));
    a.push(floor('outerR', 'outer', 14, 18, -34, -2, 2));
    a.push(floor('south', 'south', -14, 14, -12, -2, 2));
    a.push(floor('dock', 'dock', -12, 12, -50, -34, 2, 'dock'));

    // 관문
    a.push(S('gateBridge', 'ropegate', 'beach', -4, 4, 21.85, 22.15, 0, 2.4));
    a.push(S('wallL', 'hedge', 'cliff', -15, -3, -2.0, -1.4, 2, 4));
    a.push(S('wallR', 'hedge', 'cliff', 3, 15, -2.0, -1.4, 2, 4));
    a.push(S('gateCliff', 'gate', 'cliff', -3, 3, -1.9, -1.5, 2, 4));

    // 남쪽 울타리와 가운데 덩굴문
    a.push(S('hedgeS1', 'hedge', 'south', -8, -2, -9.5, -8.7, 2, 3.9));
    a.push(S('hedgeS2', 'hedge', 'south', 2, 8, -9.5, -8.7, 2, 3.9));
    a.push(S('doorC', 'vine', 'south', -2, 2, -9.3, -8.9, 2, 3.9));
    // 북쪽 울타리. 중앙 5m는 항상 열려 있다
    a.push(S('hedgeN1', 'hedge', 'core', -14, -12.5, -27.5, -26.7, 2, 3.9));
    a.push(S('doorL', 'vine', 'core', -12.5, -9.5, -27.3, -26.9, 2, 3.9));
    a.push(S('hedgeN2', 'hedge', 'core', -9.5, -2.5, -27.5, -26.7, 2, 3.9));
    a.push(S('hedgeN3', 'hedge', 'core', 2.5, 9.5, -27.5, -26.7, 2, 3.9));
    a.push(S('doorR', 'vine', 'core', 9.5, 12.5, -27.3, -26.9, 2, 3.9));
    a.push(S('hedgeN4', 'hedge', 'core', 12.5, 14, -27.5, -26.7, 2, 3.9));

    // 낮은 엄폐물
    a.push(cyl('rock1', 'rock', 'core', -4, -14.6, 0.75, 2, 0.8));
    a.push(cyl('rock2', 'rock', 'core', 4.2, -22.6, 0.8, 2, 0.8));
    a.push(S('crate1', 'crate', 'core', 4.4, 5.6, -13.4, -12.4, 2, 2.85));
    a.push(S('crate2', 'crate', 'core', -4.6, -3.4, -23.6, -22.4, 2, 2.85));
    // 왼쪽 야자 뿌리 숲
    const palms: [number, number, number][] = [[-9.2, -15.6, 0.55], [-12.2, -17.6, 0.5], [-9.6, -20.6, 0.6], [-12.4, -22.6, 0.5], [-7.2, -23.4, 0.5]];
    palms.forEach(([x, z, r], i) => a.push(cyl('palm' + i, 'palm', 'core', x, z, r, 2, 4)));
    // 선착장
    a.push(S('crate3', 'crate', 'dock', -7.6, -6.4, -41.6, -40.4, 2, 2.85));
    a.push(S('crate4', 'crate', 'dock', 6.4, 7.6, -41.6, -40.4, 2, 2.85));
    a.push(cyl('basket', 'basket', 'dock', BALLOON.x, BALLOON.z, 1.05, 2, 1.0));
    for (const s of a) this.byId.set(s.id, s);
    this.byId.get('basket')!.active = false; // 300초에 내려온다
  }

  setActive(id: string, on: boolean) {
    const s = this.byId.get(id)!;
    if (s.active !== on) { s.active = on; this.version++; }
  }
  warn(r: Region) { if (!this.warned.has(r)) { this.warned.add(r); this.version++; } }
  collapse(r: Region) {
    this.warned.delete(r); this.gone.add(r);
    for (const s of this.solids) if (s.region === r) s.active = false;
    this.version++;
  }

  /** (x,z)에서 maxY 이하로 가장 높은 면. 없으면 null */
  ground(x: number, z: number, maxY: number): { y: number; solid: Solid } | null {
    let best: Solid | null = null, by = -Infinity;
    for (const s of this.solids) {
      if (!s.active || !inside(s, x, z, 0)) continue;
      const y = s.kind === 'ramp' ? rampY(z) : s.y1;
      if (y <= maxY + 1e-6 && y > by) { by = y; best = s; }
    }
    return best ? { y: by, solid: best } : null;
  }

  /** 캡슐을 고체 밖으로 민다. pos를 직접 고친다. */
  pushOut(p: { x: number; y: number; z: number }, r = MOVE.radius, h = MOVE.height): boolean {
    let hit = false;
    for (let it = 0; it < 2; it++) for (const s of this.solids) {
      if (!s.active || s.kind === 'ramp') continue;
      if (p.y >= s.y1 - MOVE.step || p.y + h <= s.y0) continue;
      if (s.kind === 'cyl') {
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), R = s.hx + r;
        if (d >= R) continue;
        hit = true;
        if (d < 1e-5) p.x = s.x + R; else { p.x = s.x + (dx / d) * R; p.z = s.z + (dz / d) * R; }
      } else {
        const dx = p.x - s.x, dz = p.z - s.z;
        const cx = Math.max(-s.hx, Math.min(s.hx, dx)), cz = Math.max(-s.hz, Math.min(s.hz, dz));
        const ex = dx - cx, ez = dz - cz, d = Math.hypot(ex, ez);
        if (d >= r) continue;
        hit = true;
        if (d > 1e-5) { p.x = s.x + cx + (ex / d) * r; p.z = s.z + cz + (ez / d) * r; }
        else { // 중심이 상자 안: 얕은 축으로
          const px = s.hx - Math.abs(dx), pz = s.hz - Math.abs(dz);
          if (px < pz) p.x = s.x + Math.sign(dx || 1) * (s.hx + r); else p.z = s.z + Math.sign(dz || 1) * (s.hz + r);
        }
      }
    }
    return hit;
  }

  /** 두 점 사이를 키 큰 고체가 막는가 */
  sight(ax: number, az: number, bx: number, bz: number, y: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.15));
    for (let i = 1; i < n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      for (const s of this.solids) if (s.active && s.tall && !s.floor && s.y0 < y + 1 && s.y1 > y + 1 && inside(s, x, z, 0)) return false;
    }
    return true;
  }

  validGround(p: V2): boolean {
    const g = this.ground(p.x, p.z, 2.3);
    return !!g && g.solid.floor && !this.warned.has(g.solid.region);
  }

  /** 붙잡을 수 있는 가장 가까운 발판 가장자리 */
  edge(p: { x: number; y: number; z: number }, reach: number): { x: number; z: number; nx: number; nz: number; y: number; id: string } | null {
    let best = null as ReturnType<World['edge']>, bd = reach;
    for (const s of this.solids) {
      if (!s.active || !s.floor || s.kind !== 'box') continue;
      const dx = p.x - s.x, dz = p.z - s.z;
      const cx = Math.max(-s.hx, Math.min(s.hx, dx)), cz = Math.max(-s.hz, Math.min(s.hz, dz));
      const ex = dx - cx, ez = dz - cz, d = Math.hypot(ex, ez);
      if (d < 1e-4 || d > bd || p.y > s.y1 - 0.25 || p.y < s.y1 - 1.1) continue;
      bd = d; best = { x: s.x + cx, z: s.z + cz, nx: ex / d, nz: ez / d, y: s.y1, id: s.id };
    }
    return best;
  }
}

export const rampY = (z: number) => Math.max(0, Math.min(2, ((22 - z) / 12) * 2));
export function inside(s: Solid, x: number, z: number, m: number) {
  if (s.kind === 'cyl') { const dx = x - s.x, dz = z - s.z, r = s.hx + m; return dx * dx + dz * dz <= r * r; }
  return Math.abs(x - s.x) <= s.hx + m && Math.abs(z - s.z) <= s.hz + m;
}
