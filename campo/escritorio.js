/* V29.7.25 — LBO Campo: Escritório Digital no celular.
   Projetos e etapas, Minha Mesa (etapas e tarefas da pessoa), Conversa do projeto (com novas mensagens) e Ponto eletrônico.
   Usa o mesmo login e o mesmo Firebase do programa (as mesmas coleções e regras):
   - Proprietário/Gestor: lê o cadastro compartilhado do escritório (lbo_escritorio_registros) e grava a situação das etapas e
     tarefas do mesmo jeito que o programa (registro com a versão-base e o contador do escritório). O programa junta sozinho.
   - Colaborador: lê os projetos liberados para ele (lbo_projetos_conteudo) e registra o andamento das etapas — o responsável
     recebe no programa, como já acontece hoje.
   - Conversa: lbo_projeto_msgs (a mesma do programa). Ponto: lbo_escritorio_ponto (entrada e saída pela hora do servidor).
   Sem financeiro no celular. */
(function(){'use strict';
 if(window.__lboEscCelular)return;window.__lboEscCelular=true;
 const DOCS='projects/'+FB_PROJ+'/databases/(default)/documents';
 const z=n=>String(n).padStart(2,'0');
 const hojeISO=()=>{const d=new Date();return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());};
 const diaUTC=(n=0)=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
 const diaBR=()=>new Date(Date.now()-3*3600e3).toISOString().slice(0,10);
 const br=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(d||''));return m?m[3]+'/'+m[2]+(m[1]!==String(new Date().getFullYear())?'/'+m[1].slice(2):''):'';};
 const hora=iso=>{const d=new Date(iso||'');return Number.isFinite(d.getTime())?d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'—';};
 const ETAPA=['Não iniciado','Em andamento','Aguardando','Concluído'],TAREFA=['Pendente','Em andamento','Concluída'];
 const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
 // ---------- Firebase (mesmo acesso do LBO Campo) ----------
 async function req(url,body,method){try{return await fsReq(url,body,method);}catch(e){if(e.status===403)e.message='Sua conta não tem permissão para isto neste escritório.';throw e;}}
 async function consultaN(col,filtros,mask){const f=filtros.map(([k,v])=>({fieldFilter:{field:{fieldPath:k},op:'EQUAL',value:fv(v)}}));
  const sq={from:[{collectionId:col}],where:f.length===1?f[0]:{compositeFilter:{op:'AND',filters:f}}};if(mask)sq.select={fields:mask.map(fieldPath=>({fieldPath}))};
  const res=await req(FS+':runQuery',{structuredQuery:sq});return (res||[]).filter(x=>x.document).map(x=>({...ff(x.document.fields),__name:x.document.name,__ut:x.document.updateTime}));}
 async function lerDoc(path){try{const d=await req(FS+'/'+path);return {...ff(d.fields),__name:d.name,__ut:d.updateTime};}catch(e){if(e.status===404)return null;throw e;}}
 const commit=writes=>req(FS+':commit',{writes});
 const nomeDoc=p=>DOCS+'/'+p;
 // ---------- estado ----------
 const st={escs:null,esc:null,aba:'mesa',dados:null,carregando:false,erro:'',aviso:''};
 const K=(k)=>'lboEsc_'+(S?.user?.id||'')+'_'+k;
 const visto=()=>ls.get(K('visto_'+st.esc?.e),{});
 function marcarVisto(pid,em){const v=visto();if(!v[pid]||v[pid]<em){v[pid]=em;ls.set(K('visto_'+st.esc.e),v);}}
 // ---------- escritórios da pessoa ----------
 async function escritorios(){const uid=S.user.id,out=new Map();
  try{const a=await lerDoc('lbo_authorizations/'+uid);if(a?.payload){const p=JSON.parse(a.payload);for(const c of p.contexts||[])if(c&&c.active!==false&&c.tipo_contexto==='office'&&c.contexto_id)out.set(c.contexto_id,{e:c.contexto_id,nome:c.nome||c.office?.name||'Escritório',perm:c.permissao});}}catch(e){}
  try{for(const m of await consultaN('lbo_escritorio_membros',[['usuario_id',uid],['ativo',true]]))if(m.escritorio_id&&!out.has(m.escritorio_id))out.set(m.escritorio_id,{e:m.escritorio_id,nome:m.escritorio_nome||'',perm:m.permissao,membro:m});}catch(e){}
  for(const x of out.values()){x.perm=x.perm==='member'?'collaborator':(['owner','manager','collaborator','system_owner'].includes(x.perm)?x.perm:'collaborator');if(x.perm==='system_owner')x.perm='owner';
   if(!x.nome){try{const d=await lerDoc('lbo_escritorios/'+x.e);x.nome=d?.nome||'Escritório';}catch(e){x.nome='Escritório';}}}
  return [...out.values()].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));}
 const gere=()=>['owner','manager'].includes(st.esc?.perm);
 // ---------- carregar os dados do escritório ----------
 async function carregar(){const e=st.esc.e,uid=S.user.id;st.carregando=true;desenhar();
  try{const d={projetos:[],tarefasSoltas:[],eu:{id:'',nome:''},em:Date.now()};
   let membro=st.esc.membro;if(!membro){try{membro=await lerDoc('lbo_escritorio_membros/'+e+'_'+uid);}catch(x){}}
   d.eu.nome=membro?.nome||S.user.email.split('@')[0];
   if(gere()){
    // cadastro compartilhado: projetos, tarefas, equipe e clientes (texto JSON por registro)
    const tipos=['projeto','tarefa','equipe','cliente'],res=await Promise.all(tipos.map(t=>consultaN('lbo_escritorio_registros',[['escritorio_id',e],['tipo',t]]))),R={};
    tipos.forEach((t,i)=>R[t]=res[i].filter(r=>!r.apagado&&r.dados).map(r=>{let o=null;try{o=JSON.parse(r.dados);}catch(x){}return o?{o,meta:{ut:r.__ut,v:Number(r.versao)||0,chave:r.chave,reg_id:r.reg_id||r.chave}}:null;}).filter(Boolean));
    if(!R.projeto.length&&!R.tarefa.length)st.aviso='O cadastro do escritório ainda não foi compartilhado online. No programa, abra o escritório (Configurações › Atualizar agora) e volte aqui.';else st.aviso='';
    const equipe=R.equipe.map(x=>x.o),eu=equipe.find(m=>String(m.authUserId||'')===uid)||equipe.find(m=>norm(m.email)&&norm(m.email)===norm(S.user.email));
    d.eu={id:eu?String(eu.id):'',nome:eu?.name||d.eu.nome};const nomeDe=id=>equipe.find(m=>String(m.id)===String(id))?.name||'';
    const cli=Object.fromEntries(R.cliente.map(x=>[x.o.id,x.o.name]));
    const resp=o=>{const l=[];for(const v of [o?.responsibleId,...(Array.isArray(o?.coResponsibleIds)?o.coResponsibleIds:[])]){const s=String(v||'');if(s&&!l.includes(s))l.push(s);}return l;};
    for(const {o:p,meta} of R.projeto){if(p.remoteReference)continue;
     const etapas=(p.stages||[]).map(s=>{const ids=resp(s).length?resp(s):resp(p);return {id:String(s.id),nome:s.name||'Etapa',disciplina:s.discipline||p.discipline||'',inicio:s.startDate||'',fim:s.endDate||'',status:s.status||'Não iniciado',responsavel:ids.map(nomeDe).filter(Boolean).join(', '),meu:!!d.eu.id&&ids.includes(d.eu.id)};});
     d.projetos.push({id:String(p.id),nome:p.name||'Projeto',codigo:p.code||'',cliente:cli[p.clientId]||'',status:p.status||'',fim:p.endDate||'',etapas,tarefas:[],meta,fonte:'registro'});}
    for(const {o:t,meta} of R.tarefa){const x={id:String(t.id),titulo:t.title||'Tarefa',responsavel:nomeDe(t.assigneeId),prazo:t.dueDate||'',status:t.status||'Pendente',meu:!!d.eu.id&&String(t.assigneeId)===d.eu.id,meta,editavel:true};
     const p=d.projetos.find(y=>y.id===String(t.projectId||''));if(p){x.projeto=p.id;p.tarefas.push(x);}else d.tarefasSoltas.push(x);}
   }else{
    // colaborador: projetos liberados para ele (etapas e tarefas publicadas pelo responsável)
    const grants=await consultaN('lbo_projetos_permissoes',[['escritorio_id',e],['usuario_id',uid]]);
    const meuNome=norm(d.eu.nome),eMeu=t=>!!meuNome&&String(t||'').split(',').map(norm).includes(meuNome);
    for(const g of grants){const pid=String(g.projeto_id||'').replace(/\//g,'_');if(!pid)continue;let c=null;try{c=await lerDoc('lbo_projetos_conteudo/'+e+'_'+pid);}catch(x){}
     if(!c){d.projetos.push({id:pid,nome:'(projeto ainda não publicado)',codigo:'',cliente:'',status:'',etapas:[],tarefas:[],fonte:'conteudo',vazio:true});continue;}
     const ok=Array.isArray(g.etapas)?new Set(g.etapas):null,and=c.andamento||{};
     const etapas=(c.etapas||[]).filter(s=>!ok||ok.has(s.id)).map(s=>({id:String(s.id),nome:s.nome||'Etapa',disciplina:s.disciplina||'',inicio:s.inicio||'',fim:s.fim||'',status:and[s.id]?.status||s.status||'Não iniciado',nota:and[s.id]?.nota||'',responsavel:s.responsavel||'',meu:eMeu(s.responsavel)||!!ok}));
     d.projetos.push({id:String(c.projeto_id||pid),nome:c.nome||'Projeto',codigo:c.codigo||'',cliente:c.cliente||'',status:c.status||'',etapas,
      tarefas:(c.tarefas||[]).map(t=>({id:String(t.id),titulo:t.titulo||'Tarefa',responsavel:t.responsavel||'',prazo:t.prazo||'',status:t.status||'Pendente',meu:eMeu(t.responsavel),projeto:String(c.projeto_id||pid),editavel:false})),fonte:'conteudo',doc:'lbo_projetos_conteudo/'+e+'_'+pid});}
    st.aviso=grants.length?'':'Nenhum projeto liberado para você ainda. O Proprietário ou o Gestor libera em Equipe › Projetos permitidos.';}
   d.projetos.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
   st.dados=d;st.erro='';ls.set(K('dados_'+e),d);
   recentes().catch(()=>{});}
  catch(x){st.erro=x.message;const c=ls.get(K('dados_'+e),null);if(c){st.dados=c;st.erro='Sem conexão: mostrando os dados salvos em '+new Date(c.em).toLocaleString('pt-BR')+'.';}}
  finally{st.carregando=false;desenhar();}}
 // ---------- conversas: mensagens dos últimos dias (para o número de novas) ----------
 st.recentes=[];
 async function recentes(){const e=st.esc.e,ids=new Set((st.dados?.projetos||[]).map(p=>p.id)),out=[];
  for(const dia of [diaUTC(0),diaUTC(1),diaUTC(2),diaUTC(3),diaUTC(4),diaUTC(5),diaUTC(6)]){try{for(const m of await consultaN('lbo_projeto_msgs',[['escritorio_id',e],['dia',dia]]))if(ids.has(String(m.projeto_id))&&!m.apagada)out.push(m);}catch(x){break;}}
  st.recentes=out;desenhar();}
 function novas(pid){const v=visto()[pid]||'';return st.recentes.filter(m=>String(m.projeto_id)===pid&&m.autor_id!==S.user.id&&String(m.criado_em)>v).length;}
 const totalNovas=()=>(st.dados?.projetos||[]).reduce((n,p)=>n+novas(p.id),0);
 // ---------- gravações ----------
 const chaveDe=id=>{id=String(id||'');if(/^[\w-]{1,200}$/.test(id))return id;let h=0;for(const c of id)h=(Math.imul(h,31)+c.charCodeAt(0))|0;return 'h'+(h>>>0).toString(36)+'-'+id.replace(/[^\w-]/g,'').slice(0,60);};
 // Proprietário/Gestor: grava o registro como o programa (versão-base + contador do escritório); se alguém gravou antes, relê e aplica de novo
 async function gravarRegistro(tipo,regId,alterar){const e=st.esc.e,uid=S.user.id,chave=chaveDe(regId),path='lbo_escritorio_registros/'+e+'_'+tipo+'_'+chave;
  for(let tent=0;tent<2;tent++){const atual=await lerDoc(path);if(!atual||atual.apagado)throw Error('Este registro não existe mais no escritório. Atualize a tela.');
   const o=JSON.parse(atual.dados);alterar(o);const agora=new Date().toISOString(),nome=st.dados?.eu?.nome||S.user.email;
   const w=[{update:{name:nomeDoc(path),fields:fv({escritorio_id:e,tipo,chave,reg_id:String(atual.reg_id||regId).slice(0,250),dados:JSON.stringify(o),versao:(Number(atual.versao)||0)+1,atualizado_em:agora,dia:agora.slice(0,10),por_id:uid,por_nome:nome,apagado:false}).mapValue.fields},currentDocument:{updateTime:atual.__ut}},
    {update:{name:nomeDoc('lbo_escritorio_registros/'+e+'_meta_versao'),fields:fv({escritorio_id:e,tipo:'meta',chave:'versao',reg_id:'versao',dados:'',por_id:uid,por_nome:nome,dia:'',atualizado_em:agora}).mapValue.fields},updateMask:{fieldPaths:['escritorio_id','tipo','chave','reg_id','dados','por_id','por_nome','dia','atualizado_em']},updateTransforms:[{fieldPath:'seq',increment:{integerValue:'1'}}]}];
   try{await commit(w);return o;}catch(x){if(tent===0&&(x.status===400||x.status===409||/FAILED_PRECONDITION/.test(x.code||x.message)))continue;throw x;}}}
 function aplicaEtapa(s,status){if(status==='Concluído'&&s.status!=='Concluído'){if(!s.plannedEndDate)s.plannedEndDate=s.endDate||'';s.endDate=hojeISO();s.completedAt=hojeISO();}
  else if(status!=='Concluído'&&s.status==='Concluído'){s.endDate=s.plannedEndDate||s.endDate;s.completedAt='';}s.status=status;}
 async function mudarEtapa(p,et,status,nota){
  if(p.fonte==='registro'){await gravarRegistro('projeto',p.id,o=>{const s=(o.stages||[]).find(x=>String(x.id)===et.id);if(!s)throw Error('Etapa não encontrada no projeto.');aplicaEtapa(s,status);o.updatedAt=new Date().toISOString();});}
  else{// colaborador: andamento da etapa no conteúdo do projeto (o responsável recebe no programa)
   for(let tent=0;tent<2;tent++){const c=await lerDoc(p.doc);if(!c)throw Error('Conteúdo do projeto não encontrado.');const and={...(c.andamento||{})},agora=new Date().toISOString();
    and[et.id]={status,nota:String(nota||'').slice(0,1000),em:agora,por:S.user.id,por_nome:st.dados?.eu?.nome||S.user.email};
    try{await commit([{update:{name:nomeDoc(p.doc),fields:fv({andamento:and,andamento_em:agora,andamento_por:S.user.id}).mapValue.fields},updateMask:{fieldPaths:['andamento','andamento_em','andamento_por']},currentDocument:{updateTime:c.__ut}}]);break;}
    catch(x){if(tent===0&&(x.status===400||x.status===409||/FAILED_PRECONDITION/.test(x.code||x.message)))continue;throw x;}}
   et.nota=nota||'';}
  et.status=status;}
 async function mudarTarefa(t,status){await gravarRegistro('tarefa',t.id,o=>{if(o.status!==status)o.completedAt=status==='Concluída'?hojeISO():'';o.status=status;o.updatedAt=new Date().toISOString();});t.status=status;}
 // ---------- conversa do projeto ----------
 async function mensagens(pid){const l=await consultaN('lbo_projeto_msgs',[['escritorio_id',st.esc.e],['projeto_id',pid]]);return l.sort((a,b)=>String(a.criado_em).localeCompare(String(b.criado_em)));}
 async function enviarMsg(pid,texto){const t=String(texto||'').trim();if(!t)return;if(t.length>4000)throw Error('Mensagem longa demais (até 4000 caracteres).');const agora=new Date().toISOString(),id=crypto.randomUUID();
  const m={escritorio_id:st.esc.e,projeto_id:pid,autor_id:S.user.id,autor_nome:(st.dados?.eu?.nome||S.user.email).slice(0,120),texto:t,criado_em:agora,dia:agora.slice(0,10)};
  await commit([{update:{name:nomeDoc('lbo_projeto_msgs/'+id),fields:fv(m).mapValue.fields},currentDocument:{exists:false}}]);return {...m,__name:id};}
 // ---------- ponto eletrônico ----------
 async function ponto(){const e=st.esc.e,uid=S.user.id,data=diaBR(),path='lbo_escritorio_ponto/'+e+'_'+uid+'_'+data,ex=await lerDoc(path);
  if(!ex){await commit([{update:{name:nomeDoc(path),fields:fv({escritorio_id:e,usuario_id:uid,email:String(S.user.email||'').toLowerCase(),nome:(st.dados?.eu?.nome||'').slice(0,120),data,mes:data.slice(0,7)}).mapValue.fields},
    updateTransforms:[{fieldPath:'entrada',setToServerValue:'REQUEST_TIME'},{fieldPath:'saida',setToServerValue:'REQUEST_TIME'}],currentDocument:{exists:false}}]);return 'entrada';}
  await commit([{transform:{document:nomeDoc(path),fieldTransforms:[{fieldPath:'saida',setToServerValue:'REQUEST_TIME'}]},currentDocument:{exists:true}}]);return 'saida';}
 const pontoMes=mes=>consultaN('lbo_escritorio_ponto',[['escritorio_id',st.esc.e],['mes',mes],['usuario_id',S.user.id]]);
 // ---------- telas ----------
 const CSS=`.esc-tabs{position:sticky;top:calc(52px + env(safe-area-inset-top));z-index:4;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:var(--bg);padding:6px 0 10px;margin:-4px 0 6px}
.esc-tabs button{border:1px solid var(--bd);background:var(--card);color:var(--mut);border-radius:11px;padding:8px 2px;font:inherit;font-size:12.5px;font-weight:600;position:relative}
.esc-tabs button.on{background:#f97316;border-color:#f97316;color:#fff}.esc-tabs i{position:absolute;top:-6px;right:-2px;min-width:18px;height:18px;border-radius:9px;background:var(--bad);color:#fff;font-style:normal;font-size:11px;line-height:18px;padding:0 5px}
.esc-ent{display:flex;gap:12px;align-items:center;width:100%;text-align:left;padding:14px;margin:0 0 14px;border-radius:14px;border:1px solid #f9731666;background:linear-gradient(135deg,#f9731618,#f9731608);color:var(--fg);font:inherit}
.esc-ent b{display:block;font-size:16px}.esc-ent small{color:var(--mut);font-size:12.5px}.esc-ent .ic{font-size:26px}.esc-ent i{margin-left:auto;font-style:normal;background:var(--bad);color:#fff;border-radius:10px;padding:1px 8px;font-size:12px}
.esc-sec{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--mut);margin:16px 2px 8px}
.esc-it{display:flex;gap:10px;align-items:center;width:100%;text-align:left;padding:12px;margin:0 0 8px;background:var(--card);border:1px solid var(--bd);border-radius:12px;color:var(--fg);font:inherit}
.esc-it .tx{flex:1;min-width:0}.esc-it b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.esc-it small{display:block;color:var(--mut);font-size:12.5px}
.esc-st{flex:none;font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--bd);color:var(--mut);white-space:nowrap}
.esc-st.and{background:#2563eb22;color:var(--ac)}.esc-st.agu{background:#b4530922;color:var(--warn)}.esc-st.ok{background:#15803d22;color:var(--ok)}.esc-st.atr{background:#c6282822;color:var(--bad)}
.esc-kind{font-size:10.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#f97316}
.esc-dlg{position:fixed;inset:0;z-index:30;background:#0008;display:flex;align-items:flex-end}.esc-dlg>div{background:var(--card);width:100%;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));max-height:85vh;overflow:auto}
.esc-dlg h3{margin:0 0 4px;font-size:17px}.esc-ops{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.esc-ops button{padding:13px 6px;border-radius:12px;border:1px solid var(--bd);background:var(--card);color:var(--fg);font:inherit;font-weight:600}
.esc-ops button.on{background:#f97316;border-color:#f97316;color:#fff}
.esc-chat{display:flex;flex-direction:column;gap:8px;margin-bottom:84px}.esc-m{max-width:84%;padding:8px 11px;border-radius:14px;background:var(--card);border:1px solid var(--bd)}.esc-m.eu{align-self:flex-end;background:#f9731618;border-color:#f9731655}
.esc-m small{display:block;color:var(--mut);font-size:11.5px;margin-bottom:2px}.esc-m p{margin:0;white-space:pre-wrap;word-wrap:break-word}.esc-dia{align-self:center;font-size:11.5px;color:var(--mut);margin:6px 0}
.esc-env{position:fixed;left:0;right:0;bottom:0;z-index:6;display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:var(--card);border-top:1px solid var(--bd)}.esc-env textarea{flex:1;min-height:44px;max-height:120px;padding:10px;resize:none}.esc-env button{flex:none;border:0;border-radius:12px;background:#f97316;color:#fff;font-weight:700;padding:0 16px}
.esc-pt{text-align:center}.esc-pt .hr{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}.esc-pt .hr div{border:1px solid var(--bd);border-radius:12px;padding:10px}.esc-pt .hr b{display:block;font-size:24px}.esc-pt .hr small{color:var(--mut)}
.esc-tab{width:100%;border-collapse:collapse;font-size:13.5px}.esc-tab td,.esc-tab th{padding:7px 4px;border-bottom:1px solid var(--bd);text-align:left}.esc-tab th{color:var(--mut);font-size:12px}
.esc-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}.esc-top button{background:none;border:0;color:var(--ac);font:inherit;font-size:14px;padding:4px 0}
.esc-prog{height:6px;border-radius:4px;background:var(--bd);overflow:hidden;margin-top:6px}.esc-prog i{display:block;height:100%;background:#f97316}`;
 function estilo(){if(document.getElementById('escCss'))return;const s=document.createElement('style');s.id='escCss';s.textContent=CSS;document.head.appendChild(s);}
 const clsSt=s=>({'Em andamento':'and','Aguardando':'agu','Concluído':'ok','Concluída':'ok'})[s]||'';
 const atrasado=(fim,stt)=>fim&&fim<hojeISO()&&!/Conclu/.test(stt||'');
 const pill=(stt,fim)=>'<span class="esc-st '+(atrasado(fim,stt)?'atr':clsSt(stt))+'">'+esc(atrasado(fim,stt)?'Atrasada':stt||'—')+'</span>';
 function topo(){return '<div class="esc-top"><button type="button" data-esc="inicio">‹ Início</button>'+(st.escs&&st.escs.length>1?'<button type="button" data-esc="trocar">Trocar escritório</button>':'')+'<button type="button" data-esc="atualizar">↻ Atualizar</button></div>';}
 function abas(){const n=totalNovas(),it=[['mesa','Minha Mesa'],['projetos','Projetos'],['conversas','Conversas'],['ponto','Ponto']];
  return '<div class="esc-tabs">'+it.map(([k,r])=>'<button type="button" data-aba="'+k+'" class="'+(st.aba===k?'on':'')+'">'+r+(k==='conversas'&&n?'<i>'+n+'</i>':'')+'</button>').join('')+'</div>';}
 function desenhar(){if(!st.esc||st.tela!=='esc')return;$('#t').textContent=st.esc.nome;
  let corpo='';const d=st.dados;
  if(!d&&st.carregando)corpo='<p class="m">Carregando o escritório…</p>';
  else if(!d)corpo=msg('e',st.erro||'Não foi possível carregar.')+'<button class="p" data-esc="atualizar">Tentar de novo</button>';
  else corpo=(st.erro?msg('w',st.erro):'')+(st.aviso?msg('w',st.aviso):'')+(st.carregando?'<p class="m">Atualizando…</p>':'')+({mesa:telaMesa,projetos:telaProjetos,conversas:telaConversas,ponto:telaPonto}[st.aba]||telaMesa)();
  app.innerHTML=topo()+abas()+corpo;if(st.aba==='ponto'&&d)carregarPonto();}
 function itensMesa(){const d=st.dados,out=[];
  for(const p of d.projetos){for(const e of p.etapas)if(e.meu&&e.status!=='Concluído')out.push({k:'Etapa',t:e.nome,sub:p.nome+(e.disciplina?' · '+e.disciplina:''),prazo:e.fim,st:e.status,pid:p.id,eid:e.id});
   for(const t of p.tarefas)if(t.meu&&t.status!=='Concluída')out.push({k:'Tarefa',t:t.titulo,sub:p.nome,prazo:t.prazo,st:t.status,pid:p.id,tid:t.id});}
  for(const t of d.tarefasSoltas)if(t.meu&&t.status!=='Concluída')out.push({k:'Tarefa',t:t.titulo,sub:'Sem projeto',prazo:t.prazo,st:t.status,tid:t.id,solta:true});
  return out.sort((a,b)=>String(a.prazo||'9999').localeCompare(String(b.prazo||'9999')));}
 function linhaItem(x){return '<button type="button" class="esc-it" data-item="'+esc(JSON.stringify({pid:x.pid||'',eid:x.eid||'',tid:x.tid||'',solta:!!x.solta}))+'"><span class="tx"><span class="esc-kind">'+x.k+'</span><b>'+esc(x.t)+'</b><small>'+esc(x.sub)+(x.prazo?' · até '+br(x.prazo):'')+'</small></span>'+pill(x.st,x.prazo)+'</button>';}
 function telaMesa(){const it=itensMesa(),h=hojeISO(),sem=new Date(Date.now()+7*864e5).toISOString().slice(0,10);
  if(!it.length)return '<div class="card"><h2>Minha Mesa</h2><p class="m">Nada pendente com você'+(gere()&&!st.dados.eu.id?' (sua conta ainda não está ligada a um membro da Equipe no programa)':'')+'. 🎉</p></div>';
  const g=[['Atrasadas',x=>x.prazo&&x.prazo<h],['Hoje e próximos 7 dias',x=>x.prazo&&x.prazo>=h&&x.prazo<=sem],['Depois',x=>x.prazo&&x.prazo>sem],['Sem prazo',x=>!x.prazo]];
  return g.map(([r,f])=>{const l=it.filter(f);return l.length?'<div class="esc-sec">'+r+' ('+l.length+')</div>'+l.map(linhaItem).join(''):'';}).join('');}
 function telaProjetos(){const ps=st.dados.projetos;if(st.projeto){const p=ps.find(x=>x.id===st.projeto);if(p)return telaProjeto(p);st.projeto=null;}
  if(!ps.length)return '<div class="card"><p class="m">Nenhum projeto.</p></div>';
  return ps.map(p=>{const tot=p.etapas.length,ok=p.etapas.filter(e=>e.status==='Concluído').length,pc=tot?Math.round(ok*100/tot):0,n=novas(p.id);
   return '<button type="button" class="esc-it" data-proj="'+esc(p.id)+'"><span class="tx"><b>'+esc(p.nome)+'</b><small>'+esc([p.codigo,p.cliente,p.status].filter(Boolean).join(' · '))+(tot?' · '+ok+'/'+tot+' etapas':'')+(n?' · 💬 '+n+' nova(s)':'')+'</small>'+(tot?'<div class="esc-prog"><i style="width:'+pc+'%"></i></div>':'')+'</span>›</button>';}).join('');}
 function telaProjeto(p){const grupos=new Map();for(const e of p.etapas){const k=e.disciplina||'Etapas';if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(e);}
  const n=novas(p.id);
  return '<button class="back" data-proj="">‹ Projetos</button><div class="card"><h2>'+esc(p.nome)+'</h2><p class="m">'+esc([p.codigo,p.cliente,p.status].filter(Boolean).join(' · '))+'</p><button class="p sec" data-chat="'+esc(p.id)+'">💬 Conversa do projeto'+(n?' ('+n+' nova'+(n>1?'s':'')+')':'')+'</button></div>'
   +[...grupos].map(([g,l])=>'<div class="esc-sec">'+esc(g)+'</div>'+l.map(e=>'<button type="button" class="esc-it" data-item="'+esc(JSON.stringify({pid:p.id,eid:e.id}))+'"><span class="tx"><b>'+esc(e.nome)+'</b><small>'+esc([e.inicio||e.fim?br(e.inicio)+' → '+br(e.fim):'',e.responsavel].filter(Boolean).join(' · '))+(e.nota?' · “'+esc(e.nota)+'”':'')+'</small></span>'+pill(e.status,e.fim)+'</button>').join('')).join('')
   +(p.tarefas.length?'<div class="esc-sec">Tarefas</div>'+p.tarefas.map(t=>'<button type="button" class="esc-it" data-item="'+esc(JSON.stringify({pid:p.id,tid:t.id}))+'"><span class="tx"><b>'+esc(t.titulo)+'</b><small>'+esc([t.responsavel||'Sem responsável',t.prazo?'até '+br(t.prazo):''].filter(Boolean).join(' · '))+'</small></span>'+pill(t.status,t.prazo)+'</button>').join(''):'')
   +(p.vazio?'<p class="m">O responsável ainda não publicou as etapas deste projeto. Elas aparecem quando ele abrir o projeto no LBO dele.</p>':'');}
 function telaConversas(){if(st.chat)return telaChat();const ps=st.dados.projetos;if(!ps.length)return '<div class="card"><p class="m">Nenhum projeto para conversar.</p></div>';
  const ult=pid=>st.recentes.filter(m=>String(m.projeto_id)===pid).sort((a,b)=>String(b.criado_em).localeCompare(String(a.criado_em)))[0];
  const ord=[...ps].sort((a,b)=>String(ult(b.id)?.criado_em||'').localeCompare(String(ult(a.id)?.criado_em||''))||a.nome.localeCompare(b.nome,'pt-BR'));
  return '<p class="m">Conversa da equipe de cada projeto (a mesma do programa).</p>'+ord.map(p=>{const u=ult(p.id),n=novas(p.id);
   return '<button type="button" class="esc-it" data-chat="'+esc(p.id)+'"><span class="tx"><b>'+esc(p.nome)+'</b><small>'+(u?esc((u.autor_nome||'')+': '+String(u.texto||'').slice(0,60)):'Sem mensagens nos últimos dias')+'</small></span>'+(n?'<span class="esc-st atr">'+n+' nova'+(n>1?'s':'')+'</span>':'›')+'</button>';}).join('');}
 function telaChat(){const p=st.dados.projetos.find(x=>x.id===st.chat)||{nome:'Projeto'},l=st.msgs||[];let dia='';
  const corpo=l.map(m=>{const d=String(m.criado_em).slice(0,10),sep=d!==dia?'<div class="esc-dia">'+new Date(m.criado_em).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'})+'</div>':'';dia=d;
   return sep+'<div class="esc-m'+(m.autor_id===S.user.id?' eu':'')+'"><small>'+esc(m.autor_id===S.user.id?'Você':m.autor_nome||'')+' · '+hora(m.criado_em)+'</small><p>'+(m.apagada?'<i>mensagem apagada</i>':esc(m.texto))+'</p></div>';}).join('');
  return '<button class="back" data-chat="">‹ Conversas</button><h2>'+esc(p.nome)+'</h2>'+(st.msgs?'':'<p class="m">Carregando mensagens…</p>')+'<div class="esc-chat">'+(st.msgs&&!l.length?'<p class="m">Nenhuma mensagem ainda. Escreva a primeira.</p>':'')+corpo+'</div>'
   +'<form class="esc-env" id="escEnv"><textarea name="t" rows="1" maxlength="4000" placeholder="Mensagem para a equipe do projeto"></textarea><button>Enviar</button></form>';}
 function telaPonto(){const pt=st.pontoHoje;
  return '<div class="card esc-pt"><h2>Ponto de hoje</h2><p class="m">'+new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'})+' · o horário é o do servidor (o mesmo do programa).</p>'
   +'<div class="hr"><div><small>Entrada</small><b>'+(pt?hora(pt.entrada):'—')+'</b></div><div><small>Última saída</small><b>'+(pt?hora(pt.saida):'—')+'</b></div></div>'
   +'<button class="p" data-esc="ponto">'+(pt?'Registrar saída agora':'Registrar entrada')+'</button>'+(pt?'<p class="m" style="margin-top:8px">Pode registrar de novo ao sair; vale o último horário.</p>':'')+'</div>'
   +'<div class="card"><h2>Este mês</h2>'+(st.pontoMes?(st.pontoMes.length?'<table class="esc-tab"><tr><th>Dia</th><th>Entrada</th><th>Saída</th><th>Horas</th></tr>'+st.pontoMes.map(r=>{const h=(Date.parse(r.saida)-Date.parse(r.entrada))/36e5;return '<tr><td>'+br(r.data)+'</td><td>'+hora(r.entrada)+'</td><td>'+hora(r.saida)+'</td><td>'+(h>0?Math.floor(h)+'h'+z(Math.round((h%1)*60)):'—')+'</td></tr>';}).join('')
    +'</table><p class="m" style="margin-top:8px">Total: <b>'+(()=>{const t=st.pontoMes.reduce((n,r)=>n+Math.max(0,(Date.parse(r.saida)-Date.parse(r.entrada))/36e5||0),0);return Math.floor(t)+'h'+z(Math.round((t%1)*60));})()+'</b></p>':'<p class="m">Nenhum registro neste mês.</p>'):'<p class="m">Carregando…</p>')+'</div>';}
 let pontoCarregado=0;
 async function carregarPonto(forcar){if(!forcar&&Date.now()-pontoCarregado<60000)return;pontoCarregado=Date.now();
  try{const l=await pontoMes(diaBR().slice(0,7));st.pontoMes=l.sort((a,b)=>String(b.data).localeCompare(String(a.data)));st.pontoHoje=l.find(r=>r.data===diaBR())||null;}catch(x){st.pontoMes=st.pontoMes||[];st.erro=x.message;}
  if(st.aba==='ponto')desenhar();}
 // ---------- janela de situação ----------
 function abrirItem(ref){const d=st.dados,p=d.projetos.find(x=>x.id===ref.pid),et=p&&ref.eid?p.etapas.find(x=>x.id===ref.eid):null,t=ref.tid?(ref.solta?d.tarefasSoltas:(p?.tarefas||[])).find(x=>x.id===ref.tid):null;
  if(!et&&!t)return;const ops=et?ETAPA:TAREFA,atual=(et||t).status,pode=et?true:!!t.editavel,colab=et&&p.fonte==='conteudo';
  const dlg=document.createElement('div');dlg.className='esc-dlg';
  dlg.innerHTML='<div><span class="esc-kind">'+(et?'Etapa':'Tarefa')+'</span><h3>'+esc(et?.nome||t.titulo)+'</h3><p class="m">'+esc(p?.nome||'Sem projeto')+((et?.fim||t?.prazo)?' · até '+br(et?.fim||t?.prazo):'')+((et||t).responsavel?' · '+esc((et||t).responsavel):'')+'</p>'
   +(pode?'<div class="esc-ops">'+ops.map(o=>'<button type="button" data-st="'+esc(o)+'" class="'+(o===atual?'on':'')+'">'+esc(o)+'</button>').join('')+'</div>'+(colab?'<label>Observação para o responsável (opcional)</label><textarea data-nota rows="2" maxlength="1000">'+esc(et.nota||'')+'</textarea>':''):'<p class="m">Situação: <b>'+esc(atual)+'</b>. As tarefas do projeto são atualizadas pelo Proprietário ou pelo Gestor.</p>')
   +'<div class="esc-msg"></div><button class="p sec" data-fechar>Fechar</button></div>';
  document.body.appendChild(dlg);const fechar=()=>dlg.remove();dlg.onclick=e=>{if(e.target===dlg||e.target.closest('[data-fechar]'))fechar();};
  dlg.querySelectorAll('[data-st]').forEach(b=>b.onclick=async()=>{const novo=b.dataset.st,nota=dlg.querySelector('[data-nota]')?.value||'';if(novo===atual&&!colab){fechar();return;}
   dlg.querySelectorAll('button').forEach(x=>x.disabled=true);dlg.querySelector('.esc-msg').innerHTML='<p class="m">Gravando…</p>';
   try{if(et)await mudarEtapa(p,et,novo,nota);else await mudarTarefa(t,novo);ls.set(K('dados_'+st.esc.e),st.dados);fechar();desenhar();
    aviso(colab?'Etapa atualizada. O responsável recebe o andamento no programa.':'Gravado. O programa recebe na próxima atualização do escritório.');}
   catch(x){dlg.querySelector('.esc-msg').innerHTML=msg('e',x.message);dlg.querySelectorAll('button').forEach(y=>y.disabled=false);}});}
 let tAviso=0;function aviso(t){let a=document.getElementById('escAviso');if(!a){a=document.createElement('div');a.id='escAviso';a.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:40;padding:11px 13px;border-radius:12px;background:var(--card);color:var(--fg);border:1px solid var(--ok);border-left:5px solid var(--ok);box-shadow:0 8px 24px #0004;font-size:14px';document.body.appendChild(a);}
  a.textContent='✓ '+t;a.hidden=false;clearTimeout(tAviso);tAviso=setTimeout(()=>{a.hidden=true;},3500);}
 // ---------- navegação ----------
 async function abrirChat(pid){st.chat=pid;st.msgs=null;st.aba='conversas';desenhar();
  try{st.msgs=await mensagens(pid);const u=st.msgs.at(-1);if(u)marcarVisto(pid,String(u.criado_em));}catch(x){st.msgs=[];st.erro=x.message;}desenhar();
  const f=$('#escEnv');if(f){window.scrollTo(0,document.body.scrollHeight);}}
 app.addEventListener('click',async e=>{if(st.tela!=='esc')return;const b=e.target.closest('button');if(!b)return;
  if(b.dataset.aba){st.aba=b.dataset.aba;st.chat=null;st.projeto=null;desenhar();window.scrollTo(0,0);return;}
  if(b.hasAttribute('data-proj')){st.aba='projetos';st.projeto=b.dataset.proj||null;st.chat=null;desenhar();window.scrollTo(0,0);return;}
  if(b.hasAttribute('data-chat')){if(b.dataset.chat)abrirChat(b.dataset.chat);else{st.chat=null;desenhar();}return;}
  if(b.dataset.item){try{abrirItem(JSON.parse(b.dataset.item));}catch(x){}return;}
  const a=b.dataset.esc;if(!a)return;
  if(a==='inicio'){st.tela='';obras();return;}
  if(a==='trocar'){listaEscritorios();return;}
  if(a==='atualizar'){carregar();pontoCarregado=0;return;}
  if(a==='ponto'){b.disabled=true;try{const r=await ponto();aviso(r==='entrada'?'Entrada registrada.':'Saída registrada.');await carregarPonto(true);}catch(x){st.erro=/permiss/i.test(x.message)?'Não foi possível registrar: confira se a data e a hora do celular estão automáticas.':x.message;desenhar();}}});
 app.addEventListener('submit',async e=>{if(e.target.id!=='escEnv')return;e.preventDefault();const f=e.target,t=f.t.value;if(!t.trim())return;f.querySelector('button').disabled=true;
  try{const m=await enviarMsg(st.chat,t);(st.msgs=st.msgs||[]).push(m);marcarVisto(st.chat,m.criado_em);desenhar();window.scrollTo(0,document.body.scrollHeight);}
  catch(x){f.querySelector('button').disabled=false;alert(x.message);}});
 function abrir(esc){st.esc=esc;st.tela='esc';st.aba=ls.get(K('aba'),'mesa');st.dados=ls.get(K('dados_'+esc.e),null);st.chat=null;st.projeto=null;st.msgs=null;st.pontoMes=null;st.pontoHoje=null;pontoCarregado=0;st.recentes=[];
  ls.set(K('ultimo'),esc.e);try{pararCamera();}catch(x){}estilo();desenhar();carregar();}
 function listaEscritorios(){st.tela='lista';$('#t').textContent='Escritório Digital';
  app.innerHTML='<button class="back" data-escl="voltar">‹ Início</button><h2>Escritórios</h2><div class="list">'+st.escs.map(x=>'<button data-escl="'+esc(x.e)+'"><span><b>'+esc(x.nome)+'</b><small>'+({owner:'Proprietário',manager:'Gestor',collaborator:'Colaborador'}[x.perm]||'')+'</small></span>›</button>').join('')+'</div>';
  app.querySelectorAll('[data-escl]').forEach(b=>b.onclick=()=>{if(b.dataset.escl==='voltar'){st.tela='';obras();}else abrir(st.escs.find(x=>x.e===b.dataset.escl));});}
 function entrar(){if(!st.escs?.length)return;if(st.escs.length===1)return abrir(st.escs[0]);listaEscritorios();}
 // ---------- entrada na tela inicial (lista de obras) ----------
 async function garantirEscs(){if(st.escsUid!==S?.user?.id){st.escs=null;st.dados=null;st.esc=null;}if(st.escs)return st.escs;st.escsUid=S?.user?.id;st.escs=ls.get(K('escs'),null);try{const l=await escritorios();st.escs=l;ls.set(K('escs'),l);}catch(x){st.escs=st.escs||[];}return st.escs;}
 function cartao(){if(!st.escs?.length)return null;const b=document.createElement('button');b.type='button';b.className='esc-ent';b.id='escEntrada';
  b.innerHTML='<span class="ic">🏢</span><span><b>Escritório Digital</b><small>'+esc(st.escs.length===1?st.escs[0].nome:st.escs.length+' escritórios')+' · Minha Mesa, projetos, conversas e ponto</small></span><span class="esc-ent-seta">→</span>';
  b.onclick=entrar;return b;}
 function injetar(){if(st.tela==='esc'||st.tela==='lista')return;if(st.escsUid!==S?.user?.id){garantirEscs().then(injetar);return;}if(document.getElementById('escEntrada'))return;const h=[...app.querySelectorAll('h2')].find(x=>x.textContent==='Obras');if(!h)return;const c=cartao();if(c){estilo();const ref=h.closest('.obras-h')||h;ref.parentNode.insertBefore(c,ref);}try{window.contaTopo?.();}catch(x){}}
 const orig=window.mostrarObras;
 if(typeof orig==='function'){window.mostrarObras=function(){st.tela='';const r=orig.apply(this,arguments);injetar();if(S&&!st.escs)garantirEscs().then(injetar);return r;};}
 new MutationObserver(()=>{if(st.tela==='esc'&&st.esc)ls.set(K('aba'),st.aba);}).observe(app,{childList:true});
 if(S)garantirEscs().then(injetar);
 window.lboEscCelular={st,carregar,abrir,escritorios,gravarRegistro,mudarEtapa,mudarTarefa,enviarMsg,mensagens,ponto,itensMesa,chaveDe};
})();
