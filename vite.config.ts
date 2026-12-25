import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 빌드 결과는 index.html 한 파일. 서버 없이 더블클릭으로도 열린다.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 4000 },
  test: { include: ['tests/*.test.ts'], exclude: ['tests/soak.test.ts'], testTimeout: 60000 },
});
