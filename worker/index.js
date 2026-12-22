// 캐릭터(VRM)를 R2 버킷에서 꺼내 준다. 버킷에 파일을 올리면 사이트 목록에 바로 나타난다.
//   GET /characters/            목록 [{ file, etag }]
//   GET /characters/<파일>      .vrm 또는 얼굴 사진 .webp

const FILES = /\.(vrm|webp)$/i; // 캐릭터와 얼굴 사진
const text = (body, status) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export default {
  async fetch(request, env) {
    const path = decodeURIComponent(new URL(request.url).pathname);
    if (!path.startsWith('/characters/')) return text('Not found', 404);
    if (request.method !== 'GET' && request.method !== 'HEAD') return text('Method not allowed', 405);
    // 이 사이트의 화면에서 부른 요청만 받는다. 다른 사이트가 파일을 끌어다 쓰는 것을 막는 정도의 장치다
    if (request.headers.get('sec-fetch-site') !== 'same-origin') return text('Forbidden', 403);

    const key = path.slice('/characters/'.length);
    if (!key) {
      const { objects } = await env.CHARACTERS.list({ limit: 200 });
      return Response.json(objects.filter((o) => FILES.test(o.key)).map((o) => ({ file: o.key, etag: o.etag })), { headers: { 'cache-control': 'no-cache' } });
    }
    if (!FILES.test(key)) return text('Not found', 404);
    const object = request.method === 'HEAD' ? await env.CHARACTERS.head(key) : await env.CHARACTERS.get(key, { onlyIf: request.headers });
    if (!object) return text('Not found', 404);
    const headers = new Headers({ 'content-type': /\.webp$/i.test(key) ? 'image/webp' : 'model/gltf-binary', etag: object.httpEtag, 'cache-control': 'private, max-age=86400', 'cross-origin-resource-policy': 'same-origin' });
    if (request.method === 'GET' && !object.body) return new Response(null, { status: 304, headers });
    headers.set('content-length', String(object.size));
    return new Response(object.body ?? null, { headers });
  },
};
