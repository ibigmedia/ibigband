// 연주 모드(/setlist/play) 전용 오프라인 저장소.
// 이 화면에만 걸리며(scope '/setlist/play'), 사이트의 다른 화면에는 손대지 않는다.
// - 화면을 열면 화면이 'save' 메시지로 필요한 파일 목록을 보내고, 여기서 모두 받아 저장한다.
// - 인터넷이 되면 늘 새로 받고, 끊겼을 때만 저장해 둔 것을 쓴다.

const CACHE = 'ibigband-play-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('ibigband-play-') && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

const keyOf = (url) => {
  const u = new URL(url);
  // 화면 주소는 물음표 뒤를 빼고 하나로 저장한다
  return u.origin === self.location.origin && !u.pathname.startsWith('/_next/') ? u.origin + u.pathname : u.href;
};

// 화면 주소와 악보 파일은 꼭 있어야 한다. 스크립트 조각은 옛 배포 것이 섞여 있을 수 있어 빠져도 넘어간다
const essential = (url) => !new URL(url).pathname.startsWith('/_next/');

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type !== 'save' || !Array.isArray(data.urls)) return;
  const port = event.ports && event.ports[0];
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const wanted = new Set(data.urls.map(keyOf));
      let ok = true;
      await Promise.all(
        [...wanted].map(async (url) => {
          try {
            const sameOrigin = new URL(url).origin === self.location.origin;
            const res = await fetch(url, { mode: sameOrigin ? 'same-origin' : 'cors', credentials: 'omit', cache: 'no-cache' });
            if (res.ok) await cache.put(url, res);
            else if (essential(url) && !(await cache.match(url))) ok = false;
          } catch {
            if (essential(url) && !(await cache.match(url))) ok = false;
          }
        })
      );
      // 지금 셋리스트에 없는 옛 파일은 지운다
      for (const req of await cache.keys()) {
        if (!wanted.has(req.url)) await cache.delete(req);
      }
      if (port) port.postMessage({ ok });
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isStatic = url.origin === self.location.origin && url.pathname.startsWith('/_next/static/');

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // 이름에 지문이 붙은 파일은 바뀌지 않으므로 저장본을 먼저 쓴다
      if (isStatic) {
        const hit = await cache.match(req.url);
        if (hit) return hit;
        return fetch(req);
      }
      try {
        return await fetch(req);
      } catch (err) {
        const hit = await cache.match(keyOf(req.url));
        if (hit) return hit;
        throw err;
      }
    })()
  );
});
