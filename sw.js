/* ترجمو — service worker: offline shell, always-fresh HTML */
var CACHE="targemo-v12";
var SHELL=["./","./index.html", './install-app.js?v=1',"./phrases.js?v=1","./targemo-plus.js?v=1","./manifest.webmanifest","./about.html","./faq.html","./contact.html","./privacy.html","./guides.html","./guide-translation-study.html","./guide-literal-translation.html","./pages.css","./icon-192.png","./icon-512.png","./apple-touch-icon.png","./cairo-arabic.woff2","./cairo-latin.woff2"];
/* نخزّن نسخة نضيفة من كل ملف — ردود التحويل (308) متتخزّنش */
function cleanFetch(u){
  return fetch(new Request(u,{cache:"reload"})).then(function(r){
    if(!r||r.status!==200)return null;
    return r.arrayBuffer().then(function(b){return new Response(b,{status:200,statusText:"OK",headers:r.headers});});
  });
}
self.addEventListener("install",function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(SHELL.map(function(u){
      return cleanFetch(u).then(function(clean){ if(clean) return c.put(u,clean); }).catch(function(){});
    }));
  }));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.map(function(k){if(k!==CACHE)return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
self.addEventListener("fetch",function(e){
  var req=e.request;
  if(req.method!=="GET")return;
  var url=new URL(req.url);
  if(url.origin!==location.origin)return; /* translation APIs always hit the network */
  var isDoc=(req.mode==="navigate")||((req.headers.get("accept")||"").indexOf("text/html")>-1);
  if(isDoc){
    e.respondWith(
      fetch(req).then(function(res){
        var cp=res.clone();
        caches.open(CACHE).then(function(c){c.put("./index.html",cp)});
        return res;
      }).catch(function(){return caches.match("./index.html")})
    );
    return;
  }
  e.respondWith(
    caches.match(req,{ignoreSearch:true}).then(function(hit){
      return hit||fetch(req).then(function(res){
        if(res&&res.status===200&&res.type==="basic"){
          var cp=res.clone();caches.open(CACHE).then(function(c){c.put(req,cp)});
        }
        return res;
      });
    })
  );
});
