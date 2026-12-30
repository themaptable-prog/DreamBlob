'use strict';
importScripts('./js/version.js');
const prefix='dream-blob.'+self.registration.scope+'.';
const current=prefix+self.DREAM_VERSION;
const files=[
  "./relics.png",
  "./js/wildlife.js",
  "./deck.png",
  "./icon-192.png",
  "./icon-512.png",
  "./index.html",
  "./js/app.js",
  "./js/atlas.js",
  "./js/carry.js",
  "./js/catalog.js",
  "./js/course.js",
  "./js/dev-menu.js",
  "./js/diagnostics.js",
  "./js/editor.js",
  "./js/enclosure.js",
  "./js/combat.js",
  "./js/brush.js",
  "./js/guide.js",
  "./js/expedition.js",
  "./js/geometry.js",
  "./js/grounds.js",
  "./js/input.js",
  "./js/levels.js",
  "./js/mechanics.js",
  "./js/motion.js",
  "./js/painting.js",
  "./js/preferences.js",
  "./js/project.js",
  "./js/render.js",
  "./js/surface-control.js",
  "./js/surface-paths.js",
  "./js/version.js",
  "./js/world.js",
  "./js/wreck.js",
  "./manifest.webmanifest",
  "./ruins.png",
  "./style.css",
  "./world.png"
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(current);
  await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()) if(name.startsWith(prefix)&&name!==current)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
  event.respondWith((async()=>{
    const cache=await caches.open(current);
    const key=req.mode==='navigate'?'./index.html':req;
    return await cache.match(key,{ignoreSearch:true})||fetch(req);
  })());
});
