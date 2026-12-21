const CACHE_NAME="ub-shell-v28";
const APP_FILES=["./","./index.html","./core/backup-engine.js","./styles.css","./app.js","./manifest.webmanifest","./icon.svg","./core/retrieval-engine.js","./core/platform-adapter.js","./core/cognitive-core.js","./core/benchmark-engine.js","./core/learning-engine.js","./core/world-model.js","./core/experience-loop.js","./core/metacognition-engine.js","./core/planning-engine.js","./core/prediction-engine.js","./core/memory-consolidation.js","./core/knowledge-distillation.js","./core/assessment-engine.js","./core/knowledge-graph.js","./core/evidence-engine.js","./core/cognitive-cycle.js","./core/cycle-audit.js","./core/universal-brain-runtime.js","./knowledge/seed-foundations-v1.json"];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(APP_FILES);await self.skipWaiting();})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith("ub-shell-")&&k!==CACHE_NAME).map(k=>caches.delete(k)));await self.clients.claim();})());
});
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET")return;
 const url=new URL(req.url);if(url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 if(req.mode==="navigate"){
  event.respondWith((async()=>{try{const fresh=await fetch(req);const cache=await caches.open(CACHE_NAME);cache.put("./index.html",fresh.clone());return fresh;}catch(_){return (await caches.match("./index.html"))||Response.error();}})());
  return;
 }
 event.respondWith((async()=>{const cached=await caches.match(req);const network=fetch(req).then(response=>{if(response&&response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(req,copy));}return response;}).catch(()=>null);return cached||await network||Response.error();})());
});
