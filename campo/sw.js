/* V29.9.0 — LBO no Celular (navegador e iPhone): só recebe os avisos com o site fechado. Não guarda páginas nem dados (nada de cache). */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let a={};try{a=e.data.json();}catch(x){}
 e.waitUntil(self.registration.showNotification((a.nome?a.nome+' — ':'')+(a.t||'Novidade na obra'),{body:a.x||'',tag:a.id||undefined,data:{obra:a.obra||'',ir:a.ir||''},lang:'pt-BR'}));});
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{};
 e.waitUntil((async()=>{const l=await self.clients.matchAll({type:'window',includeUncontrolled:true}),c=l.find(x=>x.url.startsWith(self.registration.scope));
  if(c){try{await c.focus();}catch(x){}c.postMessage({lboAviso:d});return;}
  await self.clients.openWindow(self.registration.scope+(d.obra?'?aviso='+encodeURIComponent(d.obra+'|'+d.ir):''));})());});
