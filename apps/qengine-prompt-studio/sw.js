const CACHE_NAME="qengine-prompt-studio-v6";
const APP_SHELL=["./","./index.html","./offline.html","./styles.css","./app.js","./manifest.webmanifest","./icon.svg","./icon-maskable.svg","./icon-192.png","./icon-512.png","./icon-maskable-512.png"];
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)));
  self.skipWaiting();
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith("qengine-prompt-studio-")&&key!==CACHE_NAME).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET") return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin) return;
  if(request.mode==="navigate"){
    event.respondWith((async()=>{
      try{
        const response=await fetch(request);
        if(response.ok&&(url.pathname.endsWith("/")||url.pathname.endsWith("/index.html"))){
          const cache=await caches.open(CACHE_NAME);
          await cache.put("./index.html",response.clone());
        }
        return response;
      }catch(error){
        const cache=await caches.open(CACHE_NAME);
        if(url.pathname.endsWith("/")||url.pathname.endsWith("/index.html"))return (await cache.match("./index.html"))||(await cache.match("./offline.html"))||Response.error();
        return (await cache.match("./offline.html"))||Response.error();
      }
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    const cached=await cache.match(request);
    if(cached) return cached;
    try{
      const response=await fetch(request);
      if(response.ok&&response.type==="basic")await cache.put(request,response.clone());
      return response;
    }catch(error){return Response.error();}
  })());
});
