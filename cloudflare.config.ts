import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'web-travel',
    entrypoint: './worker/index.js',
    compatibilityDate: '2026-12-01',
    // 정적 파일은 Worker 를 거치지 않고 바로 나가고, 캐릭터 요청만 코드를 실행한다
    assets: { runWorkerFirst: ['/characters/*'] },
    env: { CHARACTERS: bindings.r2({ name: 'web-travel-characters' }) },
    domains: ['travel.ouor.me'],
    workersDev: false,
    previewUrls: false,
  },
});
