// 링크를 공유했을 때 뜨는 대표 이미지(1200x630)를 게임 모델로 그려 public/og.jpg 로 저장한다. 개발 서버가 켜져 있어야 한다
import { launch } from './pw.mjs'; import { execFileSync } from 'child_process';
const b = await launch(), c = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 }), p = await c.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto('http://localhost:5173/'); await p.waitForFunction('window.game && game.match', null, { timeout: 90000 }); await p.waitForTimeout(500);
await p.addStyleTag({ content: '#title .low,#title .promise{display:none!important}#title{padding:0!important;align-content:start!important}#title h1{position:absolute;left:52px;top:46px;font-size:150px!important;line-height:.86!important;-webkit-text-stroke-width:24px!important}' });
await p.evaluate(() => {
  game.manual = true; game.start('normal', 7); document.querySelector('#hud').style.display = 'none'; game.ratio = 2; game.layers = 18; game.resize(); for (let i = 0; i < 40; i++) game.advance(1 / 60);
  const base = { speed: 0, grounded: true, vy: 0, airTime: 0, roll: 0, hang: 0, grabbed: false, grabbing: false, carry: false, boarding: 0, windup: false, throwing: 0, work: '', coconut: false, dead: false, result: '', lookSide: 0 };
  // slot: 0 분홍 1 민트 2 아쿠아 / 3 분홍 4 민트 5 아쿠아.  [x, y, z, 방향, 포즈]
const S = { 0: [1.75, 0, 37.6, -0.2, { carry: true, speed: 2.2 }], 1: [2.98, 0, 36.9, -0.6, { result: 'wave' }], 2: [0.6, 0, 36.9, 0.55, { grabbing: true }], 3: [1.2, 0, 34.4, -0.1, { result: 'wave' }], 4: [-0.42, 0, 36.0, 0.4, {}], 5: [-1.5, 0, 35.2, 0.45, { result: 'win' }] };
  for (let f = 0; f < 50; f++) game.actors.forEach((a, i) => { const [x, y, z, yaw, q] = S[i]; a.m.root.position.set(x, y, z); a.m.root.rotation.y = yaw; a.m.root.visible = true; a.m.setLayers(18); a.m.blink = 9; a.m.update(1 / 60, { ...base, ...q }); a.banana.visible = i === 0; a.banana.position.set(0, -0.13, 0.05); a.banana.scale.setScalar(1.3); a.banana.rotation.x = -0.12; });
  const cam = game.orbit.cam; cam.fov = 28; cam.position.set(0.35, 0.95, 43.4); cam.lookAt(0.62, 1.5, 36); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); game.island.balloon.position.set(9.2, 5.6, -22); game.island.tether.visible = false; game.render();
});
await p.screenshot({ path: 'shots/og.png', timeout: 180000 }); await b.close();
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'shots/og.png', '-q:v', '2', 'public/og.jpg']);
