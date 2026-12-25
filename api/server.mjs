import { Sandbox } from '@vercel/sandbox';
import { code, version } from './_bundle.mjs';

// 판정 서버 하나를 25분 단위로 돌려 쓴다. 같은 시간대의 방은 모두 같은 서버로 모이고,
// 방 코드 첫 글자가 시간대를 가리켜 나중에 온 친구도 그 서버를 찾아간다. (Hobby 세션 상한 45분)
const WINDOW = 25 * 60_000, FIRST = 12 * 60_000, EXTEND = 6 * 60_000, PORT = 8787, AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nameOf = (w) => `gb-${version}-${w}`;


async function open(w) {
  const name = nameOf(w), boot = async (s) => {
    await s.writeFiles([{ path: 'server.cjs', content: Buffer.from(code) }]);
    await s.runCommand({ cmd: 'node', args: ['server.cjs'], env: { PORT: String(PORT), ROOM_PREFIX: AB[w % 32] }, detached: true });
  };
  const make = () => Sandbox.getOrCreate({ name, persistent: false, resources: { vcpus: 1 }, ports: [PORT], timeout: FIRST, region: 'icn1', networkPolicy: 'deny-all', onCreate: boot });
  let box; try { box = await make(); } catch (e) { await new Promise((r) => setTimeout(r, 1500)); box = await make().catch(() => { throw e; }); } // 두 명이 동시에 만들면 한쪽은 다시 찾는다
  if (box.status && !['running', 'pending'].includes(box.status)) { await box.delete().catch(() => {}); box = await make(); } // 시간이 다 된 옛 서버면 새로 켠다
  const url = box.domain(PORT);
  for (let i = 0; i < 40; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(2500) }); if (r.ok && (await r.json()).ok) return url; } catch { /* 아직 켜지는 중 */ } await new Promise((r) => setTimeout(r, 350)); }
  throw new Error('health');
}

/** 켜져 있는 서버의 공개 방만 모은다. 보기만 하는 사람 때문에 서버를 새로 켜지는 않는다 */
async function list(res) {
  const now = Math.floor(Date.now() / WINDOW), got = await Promise.all([now, now - 1].map(async (w) => {
    try { const s = await Sandbox.get({ name: nameOf(w), resume: false }); if (s.status !== 'running') return []; const r = await fetch(s.domain(PORT), { signal: AbortSignal.timeout(2500) }); return r.ok ? (await r.json()).list ?? [] : []; } catch { return []; }
  }));
  res.setHeader('cache-control', 'public, max-age=0, s-maxage=3'); return res.status(200).json({ list: got.flat().slice(0, 30) });
}

export default async function handler(req, res) {
  if (req.method === 'GET') return list(res);
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ why: 'POST만 받아요' });
  const now = Math.floor(Date.now() / WINDOW), q = String(req.query.code ?? '').toUpperCase(); let w = now;
  if (q) { const i = AB.indexOf(q[0]); if (!/^[A-Z2-9]{5}$/.test(q) || i < 0) return res.status(400).json({ why: '방 코드를 확인해 주세요' }); w = now - ((((now - i) % 32) + 32) % 32); if (now - w > 1) return res.status(404).json({ why: '이미 닫힌 방이에요. 새로 만들어 주세요' }); }
  try {
    if (req.query.keep) { const s = await Sandbox.get({ name: nameOf(w), resume: false }); await s.extendTimeout(EXTEND); return res.status(200).json({ ok: true }); }
    const url = await open(w); return res.status(200).json({ url: url.replace(/^http/, 'ws') });
  } catch (e) { console.error('server', req.query.keep ? 'keep' : 'open', e?.message, e?.json ? JSON.stringify(e.json) : ''); return res.status(503).json({ why: '온라인 서버를 켜지 못했어요. 잠시 뒤에 다시 해 주세요' }); }
}
export const config = { maxDuration: 60 };
