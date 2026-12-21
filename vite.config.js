import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

// 개발 서버는 characters 폴더를 바로 읽으므로 Worker 가 필요 없다. 배포용 빌드에만 붙인다
export default defineConfig(({ command }) => ({ plugins: command === 'build' ? [cloudflare()] : [] }));
