/* © 2026 Rzgar Saeed — Rawen Group */
const V="bp-e1851539";
const FILES=["./", "index.html", "exam.html", "manifest.webmanifest", "s.3a36b214.css", "k.4881bfc9.js", "d.fcfa4004.js", "a.29ace0da.js", "e.83303820.css", "x.60c0ec74.js", "i.c0b07298.js", "j.e54f65ff.js", "f.750cab98.js", "h.b987dc0c.js", "p.5aaf5dee.js", "t.8f01a054.js", "icons/apple-touch-icon.1cbdf7a2.png", "icons/favicon-32.9feeb460.png", "icons/icon-192.803bdcce.png", "icons/icon-512.8d3094c1.png", "icons/maskable-192.11ddd286.png", "icons/maskable-512.75c2c5d0.png"];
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
