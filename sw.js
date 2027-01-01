/* © 2026 Rzgar Saeed — Rawen Group */
const V="bp-cbaa1763";
const FILES=["./", "index.html", "exam.html", "manifest.webmanifest", "s.41cfa4ff.css", "k.4881bfc9.js", "d.764f48a4.js", "a.0fc9c043.js", "e.0f05a866.css", "x.9eb5a6ee.js", "i.bc0d4b04.js", "j.3ae212b1.js", "f.001a6242.js", "h.b987dc0c.js", "p.5aaf5dee.js", "t.8f01a054.js", "l.f4e1b7d9.js", "m.b3c8a37b.js", "icons/apple-touch-icon.1cbdf7a2.png", "icons/favicon-32.9feeb460.png", "icons/icon-192.803bdcce.png", "icons/icon-512.8d3094c1.png", "icons/maskable-192.11ddd286.png", "icons/maskable-512.75c2c5d0.png"];
// Cloudflare Pages redirects x.html to x, and a redirected response cannot answer a page load: store a plain copy
const plain=res=>res.redirected?new Response(res.body,{status:res.status,statusText:res.statusText,headers:res.headers}):res;
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(FILES.map(f=>fetch(f).then(res=>{if(!res.ok)throw new Error(f);return c.put(f,plain(res))})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("bp-")&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request; if(r.method!=="GET")return;
  const u=new URL(r.url); if(u.origin!==location.origin)return;
  if(u.pathname.indexOf("/m/")===0)return; // v47: animation / video files are never cached here (they are checked per request and kept sealed by the app)
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).then(res=>{
    if(res&&res.ok){const cp=plain(res.clone());caches.open(V).then(c=>c.put(r,cp))}
    return res;
  }).catch(()=>r.mode==="navigate"?caches.match("./"):Response.error())));
});
