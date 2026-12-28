/* V29.9.0 — Horas pelo celular: cronômetro, lançamento e lista do dia dentro do Escritório Digital (Minha Mesa e projeto).
   Usa o mesmo registro do programa (horas_projeto.js): um por pessoa e mês em lbo_escritorio_registros, tipo 'horas',
   {id:'<uid>_<AAAA-MM>',u,t,n,ym,itens:[{id,p,d,m,o}]}. Cada lançamento do celular é um item próprio (sigla do aparelho), então soma com os
   do computador. Sem internet, fica na fila deste celular e vai sozinho depois. O cronômetro continua com o app fechado (só guarda a hora em
   que começou). */
(function(){'use strict';
 const C=window.lboEscCelular;if(!C||window.lboHorasCel)return;const st=C.st,z=n=>String(n).padStart(2,'0');
 const dia=d=>d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate()),hoje=()=>dia(new Date()),hm=m=>{m=Math.round(Number(m)||0);return Math.floor(m/60)+'h'+z(m%60);};
 const br=d=>d.slice(8,10)+'/'+d.slice(5,7),uid=()=>S?.user?.id||'',K=n=>'lboHoras_'+uid()+'_'+(st.esc?.e||'')+'_'+n;
 const LONGO=10*60;// cronômetro com mais de 10 h: provavelmente ficou ligado sem querer → confere o tempo antes de lançar
 const fila=()=>{const l=ls.get(K('fila'),[]);return Array.isArray(l)?l:[];},regs=()=>ls.get(K('regs'),{})||{},cron=()=>ls.get(K('cron'),null);
 const fechado=p=>/conclu|cancel|entregue|arquiv/i.test(p?.status||''),projetos=()=>(st.dados?.projetos||[]).filter(p=>!p.vazio),proj=id=>projetos().find(p=>p.id===String(id));
 function sigla(){let s=ls.get('lboHorasPc','');if(!s){s='c'+Math.random().toString(36).slice(2,6);ls.set('lboHorasPc',s);}return s;}
 function lerTempo(v){const t=String(v||'').trim().toLowerCase().replace(/\s+/g,'');let m;if((m=/^(\d{1,2})[h:](\d{1,2})?(?:m|min)?$/.exec(t)))return (m[2]?+m[2]<60:true)?+m[1]*60+(+m[2]||0):0;if((m=/^(\d{1,4})(?:m|min)$/.exec(t)))return +m[1];if((m=/^(\d{1,2}(?:[.,]\d{1,2})?)$/.exec(t)))return Math.round(Number(m[1].replace(',','.'))*60);return 0;}
 // ---------- o que vale: o que está online + o que ainda está na fila ----------
 function aplica(itens,ops){let l=itens.slice();for(const op of ops){if(op.k==='del')l=l.filter(i=>i.id!==op.id);else if(!l.some(i=>i.id===op.i.id))l.push(op.i);}return l;}
 function itens(){const R=regs(),F=fila(),yms=new Set([...Object.keys(R),...F.map(o=>o.ym)]),out=[];for(const ym of yms)for(const i of aplica(R[ym]||[],F.filter(o=>o.ym===ym)))if(i&&Number(i.m)>0)out.push(i);return out;}
 const soma=l=>l.reduce((a,x)=>a+(Number(x.m)||0),0),naFila=()=>new Set(fila().filter(o=>o.k==='add').map(o=>o.i.id));
 // ---------- fila e envio ----------
 function por(ops){ls.set(K('fila'),[...fila(),...ops]);C.desenhar();enviar();}
 function add(p,d,m,o){m=Math.round(m);if(!(m>0))return [];o=String(o||'').trim().slice(0,160);return [{k:'add',ym:d.slice(0,7),i:{id:sigla()+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),p:String(p),d,m:Math.min(1440,m),...(o?{o}:{})}}];}
 const doc_=ym=>'lbo_escritorio_registros/'+st.esc.e+'_horas_'+C.chaveDe(idReg(ym)),idReg=ym=>uid().replace(/[^\w-]/g,'_')+'_'+ym;
 // só as minhas (a regra do Firebase deixa ler o próprio registro)
 const online=async()=>{const m=new Map();for(const r of await C.consultaN('lbo_escritorio_registros',[['escritorio_id',st.esc.e],['tipo','horas'],['autor_id',uid()]]))m.set(r.reg_id||r.chave,r);return m;};
 let enviando=null,denovo=false,erro='';
 // pediram para enviar no meio de outro envio (que pode falhar sem internet): tenta mais uma vez no fim
 function enviar(){if(enviando){denovo=true;return enviando;}return enviando=enviar1().finally(()=>{enviando=null;if(denovo){denovo=false;if(fila().length)enviar();}});}
 async function enviar1(){if(!st.esc||!S||!navigator.onLine)return;const e=st.esc.e,chaveFila=K('fila'),chaveRegs=K('regs');
  try{for(let volta=0;volta<6;volta++){const F=ls.get(chaveFila,[]);if(!F.length)break;const ym=F[0].ym,ops=F.filter(o=>o.ym===ym),id=idReg(ym),path=doc_(ym),atual=(await online()).get(id);
    let o=null;try{o=atual&&!atual.apagado&&atual.dados?JSON.parse(atual.dados):null;}catch(x){throw Error('O registro de horas deste mês está ilegível. Abra o programa no computador.');}
    const eu=st.dados?.eu||{},n=String(eu.nome||S.user.email).slice(0,120),r={id,u:uid(),t:'',n,ym,...(o||{})};if(eu.id)r.t=eu.id;r.n=n;r.itens=aplica(Array.isArray(o?.itens)?o.itens:[],ops);
    const agora=new Date().toISOString();
    const w=[{update:{name:C.nomeDoc(path),fields:fv({escritorio_id:e,tipo:'horas',chave:C.chaveDe(id),reg_id:id,autor_id:uid(),dados:JSON.stringify(r),versao:(Number(atual?.versao)||0)+1,atualizado_em:agora,dia:agora.slice(0,10),por_id:uid(),por_nome:n,apagado:false}).mapValue.fields},currentDocument:atual?{updateTime:atual.__ut}:{exists:false}},C.metaVersao(e,n,agora)];
    try{await C.commit(w);}catch(x){if(volta<4&&(x.status===400||x.status===409||/FAILED_PRECONDITION|ALREADY_EXISTS/.test(x.code||x.message)))continue;throw x;}
    // tira da fila só o que foi (o que entrou enquanto enviava fica)
    const feitos=new Set(ops.map(x=>JSON.stringify(x)));ls.set(chaveFila,ls.get(chaveFila,[]).filter(x=>!feitos.has(JSON.stringify(x))));const R=ls.get(chaveRegs,{});R[ym]=r.itens;ls.set(chaveRegs,R);}
   erro='';}
  catch(x){erro=x.status===403?'Sua conta não tem permissão para lançar horas neste escritório.':/conex|fetch/i.test(x.message)?'':x.message;}
  if(st.tela==='esc'&&st.esc?.e===e)C.desenhar();}
 async function carregar(){if(!st.esc||!navigator.onLine)return;const e=st.esc.e,chave=K('regs');try{if(fila().length)await enviar();const m=await online(),R={};for(const r of m.values()){if(r.apagado)continue;try{const o=JSON.parse(r.dados);R[o.ym]=(o.itens||[]).filter(i=>i&&i.id);}catch(x){}}ls.set(chave,R);if(st.esc?.e===e&&st.tela==='esc')C.desenhar();}catch(x){}}
 // ---------- cronômetro ----------
 function opsAte(c,fim){let a=c.ini;const ops=[];while(a<fim){const d=new Date(a),v=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime(),b=Math.min(fim,v),m=Math.round((b-a)/60000);ops.push(...add(c.p,dia(d),m,c.o));a=b;}return ops;}
 function iniciar(p,o){if(!proj(p))return;const c=cron();if(c){if(c.p===String(p)&&(c.o||'')===String(o||'').trim())return;if(!parar())return;}aberto=false;ls.set(K('cron'),{p:String(p),o:String(o||'').trim().slice(0,160),ini:Date.now()});rasc.o='';C.aviso('Cronômetro iniciado: '+proj(p).nome+'. Pode fechar o app.');C.desenhar();}
 // devolve false quando precisa conferir o tempo antes
 function parar(){const c=cron();if(!c)return true;const m=(Date.now()-c.ini)/60000;if(m>LONGO){editar(null,{p:c.p,d:dia(new Date(c.ini)),m:0,o:c.o},'O cronômetro ficou ligado '+hm(m)+' (desde '+new Date(c.ini).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'). Quanto tempo você trabalhou de verdade?');return false;}
  ls.set(K('cron'),null);const ops=opsAte(c,Date.now());C.aviso(ops.length?hm(soma(ops.map(x=>x.i)))+' lançado(s) em '+(proj(c.p)?.nome||'projeto')+'.':'Menos de 1 minuto: nada foi lançado.');if(ops.length)por(ops);else C.desenhar();return true;}
 function descartar(){if(cron()&&confirm('Descartar o tempo contado agora, sem lançar?')){ls.set(K('cron'),null);C.desenhar();}}
 // ---------- lançar e editar ----------
 function editar(item,ini,recado){const e=item||ini||{p:cron()?.p||'',d:hoje(),m:0,o:''},doCron=!!recado,ps=projetos().filter(p=>!fechado(p)||p.id===e.p),d=document.createElement('div');d.className='esc-dlg hr-dlg';
  d.innerHTML='<div role="dialog" aria-label="Lançar horas"><h3>'+(item?'Editar horas':doCron?'Conferir o tempo':'Lançar horas')+'</h3>'+(recado?'<p class="m">'+esc(recado)+'</p>':'')+'<label>Projeto</label><select data-p><option value="">Escolha…</option>'+ps.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===e.p?' selected':'')+'>'+esc((p.codigo?p.codigo+' · ':'')+p.nome)+'</option>').join('')+'</select><div class="hr-2"><div><label>Dia</label><input type="date" data-d max="'+hoje()+'" value="'+esc(e.d)+'"></div><div><label>Tempo</label><input data-m placeholder="1h30, 45min ou 1,5" autocapitalize="off" value="'+(e.m?hm(e.m):'')+'"></div></div><label>Atividade (opcional)</label><input data-o maxlength="160" placeholder="Ex.: planta baixa" value="'+esc(e.o||'')+'"><div class="esc-msg"></div><button class="p" data-ok>Salvar</button>'+(item?'<button class="p sec" data-del>Excluir</button>':doCron?'<button class="p sec" data-desc>Não lançar nada</button>':'')+'<button class="p sec" data-x>Cancelar</button></div>';
  document.body.appendChild(d);const q=s=>d.querySelector(s),erroD=t=>{q('.esc-msg').innerHTML=msg('e',t);},fim=()=>{d.remove();if(doCron)ls.set(K('cron'),null);};
  d.onclick=ev=>{if(ev.target===d||ev.target.closest('[data-x]'))return d.remove();if(ev.target.closest('[data-desc]')){fim();return C.desenhar();}
   const tira=item?[{k:'del',ym:item.d.slice(0,7),id:item.id}]:[];
   if(ev.target.closest('[data-del]')){if(!confirm('Excluir este lançamento de '+hm(item.m)+'?'))return;d.remove();return por(tira);}
   if(!ev.target.closest('[data-ok]'))return;const p=q('[data-p]').value,dd=q('[data-d]').value,m=lerTempo(q('[data-m]').value);if(!p)return erroD('Escolha o projeto.');if(!/^\d{4}-\d{2}-\d{2}$/.test(dd)||dd>hoje())return erroD('Confira o dia.');if(!(m>0)||m>1440)return erroD('Escreva o tempo como 1h30, 45min ou 1,5.');
   const outro=soma(itens().filter(i=>i.d===dd&&i.id!==item?.id));if(outro+m>1440)return erroD('O dia ficaria com mais de 24 horas ('+hm(outro)+' já lançadas).');fim();C.aviso('Horas salvas.');por([...tira,...add(p,dd,m,q('[data-o]').value)]);};}
 // ---------- telas ----------
 const rasc={p:'',o:''};// o que está escolhido/escrito continua quando a tela se atualiza sozinha
 app.addEventListener('input',e=>{if(e.target.matches('[data-hr-o]'))rasc.o=e.target.value;});app.addEventListener('change',e=>{if(e.target.matches('[data-hr-p]'))rasc.p=e.target.value;});
 const linha=(i,F)=>'<button type="button" class="hr-l" data-hr-ed="'+esc(i.id)+'"><b>'+hm(i.m)+'</b><span>'+esc(proj(i.p)?.nome||'Projeto')+'<small>'+esc([br(i.d),i.o,F.has(i.id)?'na fila':''].filter(Boolean).join(' · '))+'</small></span><em>✎</em></button>';
 const ligado=c=>'<div class="hr-on"><i></i><span><b>'+esc(proj(c.p)?.nome||'Projeto')+'</b><small>'+esc((c.o?c.o+' · ':'')+'desde '+new Date(c.ini).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))+'</small></span><strong data-hr-conta>'+hm((Date.now()-c.ini)/60000)+'</strong><button type="button" class="p" data-hr="parar">■ Parar</button><button type="button" class="hr-lk" data-hr="descartar">Descartar</button></div>';
 let aberto=false;// formulário do cronômetro: só abre quando a pessoa toca em Iniciar
 function painel(){const c=cron(),I=itens(),h=hoje(),s=new Date();s.setDate(s.getDate()-(s.getDay()+6)%7);const seg=dia(s),dh=I.filter(i=>i.d===h),F=naFila(),ps=projetos().filter(p=>!fechado(p)),ult=rasc.p||[...I].sort((a,b)=>b.d.localeCompare(a.d))[0]?.p;
  return '<section class="card hr-c"><div class="hr-h"><div><b>⏱ Horas nos projetos</b><small>Hoje '+hm(soma(dh))+' · semana '+hm(soma(I.filter(i=>i.d>=seg&&i.d<=h)))+'</small></div>'+(c||!ps.length?'':'<button type="button" class="hr-lk" data-hr="abrir" aria-expanded="'+aberto+'">'+(aberto?'Fechar':'▶ Iniciar')+'</button>')+'<button type="button" class="hr-lk" data-hr="lancar">+ Lançar</button></div>'
   +(c?ligado(c):!aberto&&ps.length?'':ps.length?'<div class="hr-ini"><select data-hr-p aria-label="Projeto">'+ps.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===ult?' selected':'')+'>'+esc((p.codigo?p.codigo+' · ':'')+p.nome)+'</option>').join('')+'</select><input data-hr-o maxlength="160" placeholder="O que vai fazer? (opcional)" aria-label="Atividade" value="'+esc(rasc.o)+'"><button type="button" class="p" data-hr="iniciar">▶ Iniciar</button></div>':'<p class="m">Nenhum projeto em andamento para lançar horas.</p>')
   +(dh.length&&(aberto||c)?dh.map(i=>linha(i,F)).join(''):'')+(erro?msg('w',erro):F.size?'<p class="m">'+F.size+' lançamento(s) na fila: vão sozinhos quando houver internet.</p>':'')+'</section>';}
 function painelProjeto(p){const c=cron(),l=itens().filter(i=>i.p===p.id).sort((a,b)=>b.d.localeCompare(a.d)),F=naFila();return '<section class="card hr-c"><div class="hr-h"><div><b>⏱ Suas horas neste projeto</b><small>Total '+hm(soma(l))+'</small></div>'+(c?.p===p.id?'':fechado(p)?'':'<button type="button" class="hr-lk" data-hr="iniciar" data-id="'+esc(p.id)+'">▶ Iniciar</button>')+'<button type="button" class="hr-lk" data-hr="lancar" data-id="'+esc(p.id)+'">+ Lançar</button></div>'+(c?.p===p.id?ligado(c):'')+l.slice(0,5).map(i=>linha(i,F)).join('')+'</section>';}
 app.addEventListener('click',e=>{if(st.tela!=='esc')return;const ed=e.target.closest('[data-hr-ed]');if(ed){const i=itens().find(x=>x.id===ed.dataset.hrEd);if(i)editar(i);return;}
  const b=e.target.closest('[data-hr]');if(!b)return;const a=b.dataset.hr;if(a==='abrir'){aberto=!aberto;C.desenhar();}else if(a==='parar')parar();else if(a==='descartar')descartar();else if(a==='lancar')editar(null,b.dataset.id?{p:b.dataset.id,d:hoje(),m:0,o:''}:null);else if(a==='iniciar'){const s=b.closest('section');iniciar(b.dataset.id||s.querySelector('[data-hr-p]').value,s.querySelector('[data-hr-o]')?.value);}});
 setInterval(()=>{const c=st.esc&&st.tela==='esc'?cron():null;if(c)document.querySelectorAll('[data-hr-conta]').forEach(e=>{e.textContent=hm((Date.now()-c.ini)/60000);});},15000);
 window.addEventListener('online',()=>{if(st.esc&&fila().length)enviar();});setInterval(()=>{if(st.esc&&navigator.onLine&&fila().length)enviar();},60000);
 const s=document.createElement('style');s.textContent=`.hr-c{padding:10px 14px;margin:0 0 12px}.hr-h{display:flex;gap:14px;align-items:center}.hr-h+*{margin-top:10px}.hr-h>div{flex:1;min-width:0}.hr-h b{display:block;font-size:16px}.hr-h small{color:var(--mut);font-size:13px}.hr-lk{background:none;border:0;color:#fb923c;font:inherit;font-size:14px;font-weight:600;padding:8px 0;white-space:nowrap}
.hr-ini{display:grid;grid-template-columns:1fr 1fr auto;gap:8px}.hr-ini .p,.hr-on .p{width:auto;margin:0;padding:0 18px;min-height:46px}.hr-ini select,.hr-ini input{margin:0;min-width:0}
.hr-on{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;padding:12px;border-radius:12px;background:#f9731614;border:1px solid #f9731655}.hr-on>i{width:10px;height:10px;border-radius:50%;background:#ef4444}.hr-on>span{flex:1 1 130px;min-width:0}.hr-on b,.hr-on small{display:block}.hr-on small{color:var(--mut);font-size:12.5px}.hr-on strong{font-size:24px;font-variant-numeric:tabular-nums}
.hr-l{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:10px 2px;background:none;border:0;border-top:1px solid var(--bd);color:var(--fg);font:inherit;font-size:14.5px}.hr-l:first-of-type{margin-top:12px}.hr-l b{min-width:52px;font-variant-numeric:tabular-nums}.hr-l span{flex:1;min-width:0}.hr-l small{display:block;color:var(--mut);font-size:12.5px}.hr-l em{font-style:normal;color:var(--mut)}
.hr-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.hr-2 input{min-width:0;width:100%}@media(max-width:560px){.hr-ini{grid-template-columns:1fr}.hr-ini .p{width:100%}}`;document.head.appendChild(s);
 window.lboHorasCel={painel,painelProjeto,carregar,enviar,itens,fila,cron,iniciar,parar};
 if(st.esc&&st.tela==='esc'){C.desenhar();carregar();}
})();
