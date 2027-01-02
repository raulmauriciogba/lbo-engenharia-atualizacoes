/* V29.20.0 — Fila do Escritório no celular: etapa, tarefa, mensagem, parcela, visita e foto. Cada gravação aparece na tela na hora e vai logo para o
   Firebase; sem internet, fica guardada neste celular e vai sozinha depois, na mesma ordem. O que o servidor recusar fica à vista, com o motivo. */
(function(){'use strict';
 const C=window.lboEscCelular;if(!C||window.lboFilaCel)return;const st=C.st,T=C.TIPOS,KF=()=>'lboEscFila_'+(S?.user?.id||''),ler=()=>{const l=ls.get(KF(),[]);return Array.isArray(l)?l:[];},grava=l=>ls.set(KF(),l);
 const NOME={etapa:'Etapa',tarefa:'Tarefa',tarefaNova:'Tarefa nova',msg:'Mensagem',parcela:'Parcela',cobranca:'Cobrança',foto:'Foto',visita:'Visita técnica',briefing:'Briefing',estaca:'Estaca'};
 // sem sinal, servidor fora ou cota do dia: espera. O resto (sem permissão, registro apagado…) é erro de verdade
 const espera=x=>!navigator.onLine||!S||/^Sem conexão|Entre novamente/.test(x.message||'')||x.status===429||x.status>=500;
 let indo=null;const erros=new Map();
 function processa(){return indo||(indo=roda().finally(()=>{indo=null;}));}
 async function roda(){let mudou=false;const pulou=new Set();for(;;){if(!S||!navigator.onLine)break;const o=ler().find(x=>!x.erro&&!pulou.has(x.id));if(!o)break;
   try{if(!T[o.t])throw Error('Atualize o app para enviar isto.');await T[o.t].envia(o);grava(ler().filter(x=>x.id!==o.id));T[o.t].fim?.(o);mudou=true;}
   catch(x){if(espera(x))break;pulou.add(o.id);erros.set(o.id,x);grava(ler().map(y=>y.id===o.id?{...y,erro:String(x.message||x).slice(0,200)}:y));mudou=true;}}
  if(mudou&&st.tela==='esc'&&!document.querySelector('.esc-dlg'))C.desenhar();}
 // → 'ok' (gravado) ou 'fila' (vai depois). Recusado pelo servidor: sai da fila e devolve o erro para a tela
 async function por(o){o.id=Date.now().toString(36)+Math.random().toString(36).slice(2,7);const antes=st.dados?JSON.stringify(st.dados):null,dono=st.dados;grava([...ler(),o]);if(!ler().some(x=>x.id===o.id))throw Error('A memória do celular está cheia. Libere espaço e tente de novo.');
  if(st.dados&&st.esc?.e===o.e)T[o.t].local?.(st.dados,o);if(indo)await indo;await processa();const x=ler().find(y=>y.id===o.id);if(!x)return 'ok';if(!x.erro)return 'fila';
  grava(ler().filter(y=>y.id!==o.id));T[o.t].fim?.(o,true);if(antes&&st.dados===dono)st.dados=JSON.parse(antes);if(o.t==='msg'&&st.msgs)st.msgs=st.msgs.filter(m=>m.__name!==o.mid);throw erros.get(o.id)||Error(x.erro);}
 function reaplicar(d){for(const o of ler())if(o.e===st.esc?.e&&!o.erro&&o.t!=='msg')try{T[o.t]?.local?.(d,o);}catch(e){}}
 function msgs(s){for(const o of ler())if(o.t==='msg'&&!o.erro)T.msg.local(null,o);s.msgs?.sort((a,b)=>String(a.criado_em).localeCompare(String(b.criado_em)));}
 function faixa(){const l=ler();if(!l.length)return '';const er=l.filter(x=>x.erro),n=l.length-er.length;return (n?'<div class="esc-fx"><span>'+n+(n>1?' alterações esperam':' alteração espera')+' a internet neste celular.</span><button type="button" data-fila="ir">Enviar agora</button></div>':'')+er.map(x=>'<div class="esc-fx err"><span><b>'+(NOME[x.t]||'Alteração')+' não enviada.</b> '+esc(x.erro)+'</span><button type="button" data-fila="de-novo" data-id="'+x.id+'">Tentar</button><button type="button" data-fila="tira" data-id="'+x.id+'">Descartar</button></div>').join('');}
 app.addEventListener('click',e=>{const b=e.target.closest('[data-fila]');if(!b)return;const a=b.dataset.fila,id=b.dataset.id;if(a==='tira'){if(!confirm('Descartar esta alteração? Ela não foi gravada no escritório.'))return;const o=ler().find(x=>x.id===id);grava(ler().filter(x=>x.id!==id));if(o)T[o.t]?.fim?.(o,true);return C.carregar(true);}if(a==='de-novo')grava(ler().map(x=>{if(x.id!==id)return x;const {erro,...r}=x;return r;}));processa().then(()=>C.desenhar());});
 window.addEventListener('online',()=>{if(ler().length)processa();});setInterval(()=>{if(navigator.onLine&&S&&ler().some(x=>!x.erro))processa();},60000);setTimeout(()=>{if(S&&ler().length)processa();},5000);
 window.lboFilaCel={por,processa,reaplicar,msgs,faixa,ler};
})();
