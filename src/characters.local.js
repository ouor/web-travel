// 개발 서버 전용. 배포용 빌드에 VRM 이 섞여 들어가지 않도록 characters.js 가 개발 중에만 불러온다
export default import.meta.glob(['/*.vrm', '/characters/**/*.vrm'], { query: '?url', import: 'default', eager: true });
