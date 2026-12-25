import http from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { isMode } from '../src/sim/config';
import { Room, type Seat, type Sock } from '../src/net/room';

// 판정 서버. Vercel Sandbox 안에서 돌고, 로컬에서는 npm run server로 띄운다
const PORT = +(process.env.PORT ?? 8787), PREFIX = (process.env.ROOM_PREFIX ?? 'A').slice(0, 1), rooms = new Map<string, Room>(), AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', MAX_ROOMS = 24;
const code = () => { for (;;) { let c = PREFIX; for (let i = 0; i < 4; i++) c += AB[Math.floor(Math.random() * AB.length)]; if (!rooms.has(c)) return c; } };
const http_ = http.createServer((q, r) => { r.setHeader('access-control-allow-origin', '*'); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ ok: true, list: [...rooms.values()].filter((x) => x.open && x.live > 0).sort((a, z) => (a.phase === 'play' ? 1 : 0) - (z.phase === 'play' ? 1 : 0) || z.touched - a.touched).map((x) => x.card()), rooms: rooms.size, players: [...rooms.values()].reduce((a, x) => a + x.live, 0), up: Math.round(process.uptime()) })); });
const wss = new WebSocketServer({ server: http_, maxPayload: 4096 });
wss.on('connection', (ws: WebSocket) => {
  let room: Room | null = null, seat: Seat | null = null, budget = 200; const refill = setInterval(() => (budget = 200), 1000); let alive = true;
  const sock: Sock = { send: (d) => { if (ws.readyState === 1) ws.send(d); }, close: () => ws.close(4000, 'replaced'), buffered: () => ws.bufferedAmount };
  const say = (o: unknown) => sock.send(JSON.stringify(o)), beat = setInterval(() => { if (!alive) return ws.terminate(); alive = false; ws.ping(); }, 10000); ws.on('pong', () => (alive = true));
  const out = (forget: boolean) => { if (room && seat && seat.sock === sock) room.leave(seat, forget); room = null; seat = null; };
  ws.on('message', (d, bin) => {
    if (--budget < 0) return; const b = d as Buffer;
    if (bin) { if (room && seat) room.onBinary(seat, b); return; }
    let m: { t?: string; name?: string; code?: string; token?: string; slot?: number; open?: boolean; mode?: string }; try { m = JSON.parse(b.toString()); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'time') return say({ t: 'time' });
    if (m.t === 'leave') return out(true);
    if (m.t === 'create' || m.t === 'quick' || m.t === 'join') {
      out(true); let r: Room | undefined;
      if (m.t === 'join') { r = rooms.get(String(m.code ?? '').toUpperCase()); if (!r) return say({ t: 'no', why: '그런 방이 없어요. 코드를 확인해 주세요' }); }
      if (m.t === 'quick') r = [...rooms.values()].filter((x) => x.open && x.seats.length < x.cap && x.live > 0).sort((a, z) => (a.phase === 'play' ? 1 : 0) - (z.phase === 'play' ? 1 : 0) || z.live - a.live)[0];
      if (!r) { if (rooms.size >= MAX_ROOMS) return say({ t: 'no', why: '지금은 방이 가득해요. 잠시 뒤에 다시 해 주세요' }); r = new Room(code(), m.t === 'quick' || m.open !== false, isMode(m.mode) ? m.mode : 'solo'); rooms.set(r.code, r); }
      const s = r.join(sock, m.name ?? '', String(m.token ?? ''), Number.isInteger(m.slot) ? m.slot! : -1); if (typeof s === 'string') return say({ t: 'no', why: s }); room = r; seat = s; return;
    }
    if (room && seat) room.onText(seat, m);
  });
  ws.on('close', () => { clearInterval(refill); clearInterval(beat); out(false); }); ws.on('error', () => ws.terminate());
});
// 고정 60Hz. 타이머가 늦어도 밀린 틱을 따라잡는다
let last = performance.now(), acc = 0;
setInterval(() => { const now = performance.now(); acc = Math.min(acc + now - last, 250); last = now; while (acc >= 1000 / 60) { acc -= 1000 / 60; for (const r of rooms.values()) r.tick(); } }, 8);
setInterval(() => { for (const [c, r] of rooms) if (!r.live && Date.now() - r.touched > 45000 && r.seats.every((s) => Date.now() - s.lastSeen > 45000)) rooms.delete(c); }, 5000);
http_.listen(PORT, '0.0.0.0', () => console.log('판정 서버 준비', PORT));
