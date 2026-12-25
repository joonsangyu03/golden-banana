// 판정 서버를 한 파일로 묶어 api/_bundle.mjs에 문자열로 담는다. --run이면 로컬에서 바로 띄운다
import { build } from 'esbuild'; import { writeFileSync, mkdirSync } from 'fs'; import { createHash } from 'crypto'; import { spawn } from 'child_process';
const r = await build({ entryPoints: ['server/index.ts'], bundle: true, platform: 'node', target: 'node22', format: 'cjs', minify: true, write: false, external: ['bufferutil', 'utf-8-validate'] }), code = r.outputFiles[0].text, ver = createHash('sha1').update(code).digest('hex').slice(0, 8);
writeFileSync('api/_bundle.mjs', `// 자동 생성: npm run bundle\nexport const version = ${JSON.stringify(ver)};\nexport const code = ${JSON.stringify(code)};\n`); console.log('서버 묶음', ver, code.length);
if (process.argv.includes('--run')) { mkdirSync('node_modules/.cache', { recursive: true }); writeFileSync('node_modules/.cache/server.cjs', code); spawn('node', ['node_modules/.cache/server.cjs'], { stdio: 'inherit' }); }
