/* Keeps the last good copy of the site on the phone, so it still opens with a weak or missing connection.
   The network always comes first, so visitors never get stuck on an old version. */
const C='campus-compass-1',FIXED=/^https:\/\/(cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet|cdn\.jsdelivr\.net\/npm\/three@)/;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['./','fonts/anek-latin.woff2','campuses/list.json'])).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
const save=async(k,r)=>{if(r.ok||r.type==='opaque'){const c=await caches.open(C);await c.put(k,r)}};
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  const own=u.origin===location.origin&&u.href.startsWith(registration.scope),still=FIXED.test(q.url)||own&&(u.pathname.includes('/fonts/')||u.searchParams.has('v'));
  if(!own&&!still)return;
  const page=q.mode==='navigate',home=page&&(u.pathname.endsWith('/')||u.pathname.endsWith('/index.html')),key=home?registration.scope:q.url;
  if(still){e.respondWith(caches.match(key).then(hit=>hit||fetch(q).then(r=>{const copy=r.clone();
    e.waitUntil((async()=>{if(u.searchParams.has('v')){const c=await caches.open(C);for(const k of await c.keys())if(new URL(k.url).pathname===u.pathname)await c.delete(k)}await save(key,copy)})());return r})));return}
  e.respondWith((async()=>{const hit=await caches.match(key),net=fetch(q).then(r=>{e.waitUntil(save(key,r.clone()));return r});
    if(!hit)return net;net.catch(()=>{});
    return Promise.race([net.catch(()=>hit),new Promise(r=>setTimeout(()=>r(hit),6000))])})())});
