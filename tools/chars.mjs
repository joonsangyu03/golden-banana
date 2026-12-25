import { open } from './pw.mjs';
const { b, p } = await open('http://localhost:5173/viewer.html', 1500, 760); await p.waitForFunction('window.ready', null, { timeout: 60000 });
const jobs = JSON.parse(process.argv[2]); for (const [name, pose, yaw, ids, d] of jobs) { const t = Date.now(); const n = await p.evaluate(([a, y, i, d]) => window.shot(a, y, i ?? undefined, d ?? undefined), [pose, yaw, ids, d]); await p.screenshot({ path: `shots/${name}.png`, timeout: 120000 }); console.log(name, n, Date.now() - t, 'ms'); } await b.close();
