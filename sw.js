var CACHE='kongkong-v2';
self.addEventListener('install',function(e){ self.skipWaiting(); });
self.addEventListener('activate',function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET') return;
  e.respondWith(
    fetch(e.request).then(function(r){
      var cp=r.clone();
      caches.open(CACHE).then(function(c){ c.put(e.request,cp); }).catch(function(){});
      return r;
    }).catch(function(){ return caches.match(e.request); })
  );
});
