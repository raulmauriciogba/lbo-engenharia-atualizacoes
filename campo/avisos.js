/* V29.9.0 — Avisos com o app fechado (planta nova e comentário). Servidor: cloudflare/avisos.js.
   iPhone e navegador: Web Push (sw.js), chega na hora. App do Android: o próprio app olha a caixa deste celular a cada ~15 minutos.
   O servidor confere no Firebase, com o login da pessoa, a quais obras ela tem acesso; só o nome da planta e o texto do comentário passam. */
(function(){'use strict';
 if(window.lboAvisosCel)return;const API='https://app.lbo-engenharia.workers.dev/api/avisos/';
 const nativo=()=>window.LboNativo&&typeof window.LboNativo.avisosFechado==='function',android=()=>!!notif();
 const web=()=>!android()&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&window.isSecureContext;
 const iphone=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 function disp(){let d=ls.get('lboAvDisp','');if(!/^[a-f0-9]{32}$/.test(d)){d=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');ls.set('lboAvDisp',d);}return d;}
 async function post(op,b,login){if(login&&Date.now()>(S.expires_at||0)-60000)await refresh();
  const r=await fetch(API+op,{method:'POST',headers:{'Content-Type':'application/json',...(login?{Authorization:'Bearer '+S.access_token}:{})},body:JSON.stringify(b)}),j=await r.json().catch(()=>({}));if(!r.ok){const e=Error(j.erro||'O servidor de avisos não respondeu.');e.status=r.status;throw e;}return j;}
 const bytes=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 async function assinatura(){const reg=await navigator.serviceWorker.register('sw.js',{scope:'./'});await navigator.serviceWorker.ready;const {chave}=await (await fetch(API+'chave')).json();if(!chave)throw Error('O servidor de avisos não respondeu.');
  let s=await reg.pushManager.getSubscription();const k=s?.options?.applicationServerKey;if(s&&k&&String(new Uint8Array(k))!==String(bytes(chave))){await s.unsubscribe();s=null;}
  if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(chave)});const j=s.toJSON();return {endpoint:j.endpoint,keys:{p256dh:j.keys.p256dh,auth:j.keys.auth}};}
 let indo=null;
 // inscreve este celular nas obras da pessoa: quando liga, quando as obras mudam e uma vez por dia (a inscrição vence em 14 dias sem abrir o app)
 function registrar(forcar){return indo||(indo=registrar1(forcar).finally(()=>{indo=null;}));}
 async function registrar1(forcar){if(!S||!navigator.onLine||!avLigado()||!(web()||nativo()))return false;const obras=(ls.get('lboCampoObras',[])||[]).map(r=>r.obra_id).filter(Boolean).slice(0,12),escs=(ls.get('lboEsc_'+S.user.id+'_escs',[])||[]).map(x=>x.e).filter(Boolean).slice(0,5),m=S.user.id+'|'+obras.join(',')+'|'+escs.join(','),u=ls.get('lboAvReg',null);
  if(!obras.length&&!escs.length||(!forcar&&u&&u.m===m&&Date.now()-u.em<20*36e5))return !!u;await post('registrar',{disp:disp(),obras,escs,...(web()?{sub:await assinatura()}:{})},true);ls.set('lboAvReg',{m,em:Date.now()});if(nativo())window.LboNativo.avisosFechado(disp(),true);return true;}
 async function sair(){const tinha=ls.get('lboAvReg',null);ls.set('lboAvReg',null);try{if(nativo())window.LboNativo.avisosFechado(disp(),false);}catch(e){}if(!tinha)return;try{await post('sair',{disp:disp()});}catch(e){/* sem conexão: vence sozinho */}
  if(web())try{const r=await navigator.serviceWorker.getRegistration('./');await (await r?.pushManager.getSubscription())?.unsubscribe();}catch(e){}}
 async function ligarWeb(){const p=await Notification.requestPermission();if(p!=='granted'){alert('Os avisos não foram liberados. Libere nas configurações do navegador (no iPhone: Ajustes › Notificações › LBO Campo).');return;}ls.set('lboAvisosCel',true);try{await registrar(true);}catch(e){ls.set('lboAvisosCel',false);throw e;}}
 // V29.20.0: escritório — quem manda a mensagem ou a tarefa só diz qual foi; o servidor lê no Firebase e avisa quem deve receber
 const avisa=b=>{if(S&&navigator.onLine)post('../avisar',b,true).catch(()=>{});};
 // prazos do escritório: agendados no próprio celular (app do Android), às 7h, junto com os da obra
 function agendarEsc(){try{const C=window.lboEscCelular,d=C?.st.dados,e=C?.st.esc;if(!d||!e)return;const h=C.hojeISO(),ag=ls.get(avK('agenda'),{});ag['esc_'+e.e]={nome:e.nome,conf:{},pend:C.itensMesa().filter(x=>x.prazo>=h&&x.prazo<=C.maisD(h,15)).map(x=>({p:x.prazo,t:x.t+' ('+x.proj+')'}))};ls.set(avK('agenda'),ag);agendar();}catch(x){}}
 window.lboAvisosEsc={mensagem:(e,id)=>avisa({escritorio:e,msg:id}),tarefa:(e,id)=>avisa({escritorio:e,tarefa:id}),agendar:()=>setTimeout(agendarEsc,300)};
 // texto e botão no alto da janela de avisos
 function quadro(){const on=avLigado(),bt=on?'<button type="button" data-av-off style="background:#ffffff14">Desligar os avisos do celular</button>':'<button type="button" data-av-on>Ligar os avisos neste celular</button>';
  if(android())return '<div class="av-c">'+(on?'Este celular avisa às 7h os prazos e as conferências do dia'+(nativo()?' e, em até uns 15 minutos, planta nova, comentário, mensagem da equipe e tarefa para você':'')+', mesmo com o app fechado.':'Receba às 7h os prazos e as conferências do dia'+(nativo()?' e, durante o dia, planta nova, comentário, mensagem da equipe e tarefa para você':'')+', mesmo com o app fechado.')+(nativo()?'':'<br><small>Baixe a versão nova do app para receber também planta nova e comentário com ele fechado.</small>')+bt+'</div>';
  if(web())return '<div class="av-c">'+(on?'Este celular avisa na hora quando chegar planta nova, comentário, mensagem da equipe ou tarefa para você, mesmo com o LBO fechado.':'Receba na hora planta nova, comentário, mensagem da equipe e tarefa para você, mesmo com o LBO fechado.')+bt+'</div>';
  if(iphone())return '<div class="av-c">No iPhone, para receber avisos com o LBO fechado: toque em Compartilhar › <b>Adicionar à Tela de Início</b>, abra o LBO pelo ícone novo e volte aqui para ligar.</div>';return '';}
 // toque no aviso → abre a obra no lugar certo
 function abrir(d){if(d&&/^[\w-]{1,128}$/.test(d.obra||'')&&S&&(['pl','sem','pend',''].includes(d.ir||'')||/^esc_/.test(d.obra)&&/^(mesa|c_[\w-]{1,200})$/.test(d.ir)))irAviso(d.obra,d.ir||undefined);}
 function pendente(){try{const t=window.LboNativo?.avisoTocado?.();if(t)abrir(JSON.parse(t));}catch(e){}}
 if(web())navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.lboAviso)abrir(e.data.lboAviso);});
 {const q=new URLSearchParams(location.search).get('aviso');if(q){try{history.replaceState(null,'',location.pathname);}catch(e){}const [obra,ir]=q.split('|');setTimeout(()=>abrir({obra,ir}),300);}}
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){setTimeout(pendente,200);registrar().catch(()=>{});}});setTimeout(pendente,600);setTimeout(()=>registrar().catch(()=>{}),9000);
 window.lboAvisosCel={registrar,sair,ligarWeb,quadro,web,nativo,abrir,disp};
})();
