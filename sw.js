/* © 2026 Rzgar Saeed — Rawen Group */
const V="bp-74d6ea35";
const FILES=["./", "index.html", "exam.html", "manifest.webmanifest", "s.afeb0f3e.css", "k.4881bfc9.js", "d.8a9af10f.js", "a.19729ac7.js", "e.83303820.css", "x.5586eb9a.js", "i.b5a2bf66.js", "j.d1490108.js", "h.b987dc0c.js", "p.5aaf5dee.js", "t.8f01a054.js", "icons/apple-touch-icon.png", "icons/favicon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-192.png", "icons/maskable-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("bp-")&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request; if(r.method!=="GET")return;
  const u=new URL(r.url); if(u.origin!==location.origin)return;
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).then(res=>{
    if(res&&res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}
    return res;
  }).catch(()=>r.mode==="navigate"?caches.match("./"):Response.error())));
});
