/* V29.7.25 — LBO Campo: Escritório Digital no celular. V29.7.48: visual novo (Minha Mesa com resumo, filtros e lista em colunas).
   Projetos e etapas, Minha Mesa (etapas e tarefas da pessoa), Conversa do projeto (com novas mensagens) e Ponto eletrônico.
   Usa o mesmo login e o mesmo Firebase do programa (as mesmas coleções e regras):
   - Proprietário/Gestor: lê o cadastro compartilhado do escritório (lbo_escritorio_registros) e grava a situação das etapas e
     tarefas do mesmo jeito que o programa (registro com a versão-base e o contador do escritório). O programa junta sozinho.
   - Colaborador: lê os projetos liberados para ele (lbo_projetos_conteudo) e registra o andamento das etapas — o responsável
     recebe no programa, como já acontece hoje.
   - Conversa: lbo_projeto_msgs (a mesma do programa). Ponto: lbo_escritorio_ponto (entrada e saída pela hora do servidor).
   Horas nos projetos (V29.9.0): campo/horas.js.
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
 const maisD=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+z(x.getMonth()+1)+'-'+z(x.getDate());};
 const FECHADO=/conclu|entregue|cancel|arquiv/i,VDADOS=3;// VDADOS: muda quando o celular passa a guardar campos novos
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
 // V29.14.0: último acesso deste celular (no máximo 1 gravação por hora; aparece no perfil da pessoa, no programa)
 function aparelhoVisto(e){try{let id=ls.get('lboAparelhoId','');if(!/^a[a-f0-9]{16}$/.test(id||'')){id='a'+[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('');ls.set('lboAparelhoId',id);}const k=K('visto_ap_'+e),p=Number(ls.get(k,0))||0;if(Date.now()>=p&&Date.now()-p<36e5)return;ls.set(k,Date.now());
   const a=navigator.userAgent,m=/Android[^;)]*;\s*([^;)]+?)(?:\s+Build|[;)])/.exec(a)?.[1]||'',n=/iPhone/.test(a)?'iPhone':/iPad/.test(a)?'iPad':/Android/.test(a)?'Celular Android'+(m&&m!=='K'&&m!=='wv'?' ('+m.slice(0,30)+')':''):'Celular (navegador)',v=(document.querySelector('meta[name="lbo-app"]')?.content||'').split(' ')[1]||'';
   commit([{update:{name:nomeDoc('lbo_escritorio_membros/'+e+'_'+S.user.id),fields:fv({aparelhos:{[id]:{n,v,em:new Date().toISOString()}}}).mapValue.fields},updateMask:{fieldPaths:['aparelhos.'+id]},currentDocument:{exists:true}}]).catch(()=>{});}catch(x){}}
 async function carregar(forcar){const e=st.esc.e,uid=S.user.id;aparelhoVisto(e);st.carregando=true;desenhar();
  try{// V29.13.0: 1 leitura (o contador do escritório) diz se o cadastro mudou; sem mudança, vale o que está guardado no celular (por até 1 dia)
   let seq=null;if(gere()){try{const m=await lerDoc('lbo_escritorio_registros/'+e+'_meta_versao');seq=m?.seq!=null?Number(m.seq):null;}catch(x){}const c=ls.get(K('dados_'+e),null);if(forcar!==true&&seq!=null&&c&&c.v===VDADOS&&c.seq===seq&&Date.now()>=c.em&&Date.now()-c.em<864e5){st.dados=c;window.lboFilaCel?.reaplicar(c);st.erro='';st.aviso='';recentes().catch(()=>{});window.lboHorasCel?.carregar();return;}}
   const d={v:VDADOS,projetos:[],tarefasSoltas:[],clientes:[],equipe:[],eu:{id:'',nome:''},em:Date.now(),seq};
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
    d.equipe=equipe.filter(m=>m.active!==false).map(m=>({id:String(m.id),nome:m.name||'',uid:String(m.authUserId||'')}));
    d.clientes=R.cliente.map(({o:c})=>({id:String(c.id),nome:c.name||'Cliente',fone:c.phone||'',email:c.email||'',end:c.address||''})).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
    const resp=o=>{const l=[];for(const v of [o?.responsibleId,...(Array.isArray(o?.coResponsibleIds)?o.coResponsibleIds:[])]){const s=String(v||'');if(s&&!l.includes(s))l.push(s);}return l;};
    for(const {o:p,meta} of R.projeto){if(p.remoteReference)continue;
     const etapas=(p.stages||[]).map(s=>{const ids=resp(s).length?resp(s):resp(p);return {id:String(s.id),nome:s.name||'Etapa',disciplina:s.discipline||p.discipline||'',inicio:s.startDate||'',fim:s.endDate||'',status:s.status||'Não iniciado',responsavel:ids.map(nomeDe).filter(Boolean).join(', '),rids:ids,obs:String(s.notes||''),meu:!!d.eu.id&&ids.includes(d.eu.id)};});
     d.projetos.push({id:String(p.id),nome:p.name||'Projeto',codigo:p.code||'',cliente:cli[p.clientId]||'',cid:String(p.clientId||''),status:p.status||'',fim:p.endDate||'',rids:resp(p),etapas,tarefas:[],arqs:(Array.isArray(p.celular)?p.celular:[]).map(a=>({id:a.id,nome:a.nome,em:a.em})),
      parcelas:(p.receivables||[]).filter(r=>r&&r.id).map(r=>({id:String(r.id),desc:r.description||'Parcela',venc:r.dueDate||'',valor:Number(r.amount)||0,pago:r.status==='Pago',rec:Number(r.paidAmount)||0,em:r.paidAt||'',cobr:(r.cobr||[]).at(-1)?.em||''})),bf:window.lboBriefingCel?.resumo(p)||null,est:window.lboEstacasCel?.resumo(p)||null,fonte:'registro'});}
    for(const {o:t,meta} of R.tarefa){const x={id:String(t.id),titulo:t.title||'Tarefa',responsavel:nomeDe(t.assigneeId),rid:String(t.assigneeId||''),obs:String(t.description||''),prazo:t.dueDate||'',status:t.status||'Pendente',meu:!!d.eu.id&&String(t.assigneeId)===d.eu.id,meta,editavel:true};
     const p=d.projetos.find(y=>y.id===String(t.projectId||''));if(p){x.projeto=p.id;p.tarefas.push(x);}else d.tarefasSoltas.push(x);}
   }else{
    // colaborador: projetos liberados para ele (etapas e tarefas publicadas pelo responsável)
    const grants=await consultaN('lbo_projetos_permissoes',[['escritorio_id',e],['usuario_id',uid]]);
    const meuNome=norm(d.eu.nome),eMeu=t=>!!meuNome&&String(t||'').split(',').map(norm).includes(meuNome);
    for(const g of grants){const pid=String(g.projeto_id||'').replace(/\//g,'_');if(!pid)continue;let c=null;try{c=await lerDoc('lbo_projetos_conteudo/'+e+'_'+pid);}catch(x){}
     if(!c){d.projetos.push({id:pid,nome:'(projeto ainda não publicado)',codigo:'',cliente:'',status:'',etapas:[],tarefas:[],fonte:'conteudo',vazio:true});continue;}
     const ok=Array.isArray(g.etapas)?new Set(g.etapas):null,and=c.andamento||{},vale=(x,k=x.id)=>String(and[k]?.em||'')>String(x.sync||'');// o que o programa já recebeu vale pelo que ele publicou
     const etapas=(c.etapas||[]).filter(s=>!ok||ok.has(s.id)).map(s=>({id:String(s.id),nome:s.nome||'Etapa',disciplina:s.disciplina||'',inicio:s.inicio||'',fim:s.fim||'',status:(vale(s)?and[s.id]?.status:'')||s.status||'Não iniciado',nota:and[s.id]?.nota||'',responsavel:s.responsavel||'',meu:eMeu(s.responsavel)||!!ok}));
     d.projetos.push({id:String(c.projeto_id||pid),nome:c.nome||'Projeto',codigo:c.codigo||'',cliente:c.cliente||'',contato:c.cliente_contato||null,status:c.status||'',etapas,arqs:(Array.isArray(c.arquivos)?c.arquivos:[]).map(a=>({id:a.id,nome:a.nome,em:a.em})),
      tarefas:(c.tarefas||[]).map(t=>({id:String(t.id),titulo:t.titulo||'Tarefa',responsavel:t.responsavel||'',prazo:t.prazo||'',status:(vale(t,'t:'+t.id)?and['t:'+t.id]?.status:'')||t.status||'Pendente',meu:eMeu(t.responsavel),projeto:String(c.projeto_id||pid),editavel:eMeu(t.responsavel)})),fonte:'conteudo',doc:'lbo_projetos_conteudo/'+e+'_'+pid});}
    st.aviso=grants.length?'':'Nenhum projeto liberado para você ainda. O Proprietário ou o Gestor libera em Equipe › Projetos permitidos.';}
   d.projetos.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
   window.lboFilaCel?.reaplicar(d);st.dados=d;st.erro='';ls.set(K('dados_'+e),d);window.lboAvisosEsc?.agendar();
   recentes().catch(()=>{});window.lboHorasCel?.carregar();}
  catch(x){st.erro=x.message;const c=ls.get(K('dados_'+e),null);if(c){window.lboFilaCel?.reaplicar(c);st.dados=c;st.erro='Sem conexão: mostrando os dados salvos em '+new Date(c.em).toLocaleString('pt-BR')+'.';}}
  finally{st.carregando=false;desenhar();}}
 // ---------- conversas: mensagens dos últimos dias (para o número de novas) ----------
 st.recentes=[];
 async function recentes(){const e=st.esc.e,ids=new Set((st.dados?.projetos||[]).map(p=>p.id)),out=[],G=ls.get(K('msgs_'+e),{}),N={},hj=diaUTC(0);// os dias que já passaram ficam guardados: só o de hoje é buscado de novo
  for(const dia of [diaUTC(0),diaUTC(1),diaUTC(2),diaUTC(3),diaUTC(4),diaUTC(5),diaUTC(6)]){try{const l=dia<hj&&Array.isArray(G[dia])?G[dia]:(await consultaN('lbo_projeto_msgs',[['escritorio_id',e],['dia',dia]])).map(({__ut,...m})=>m);if(dia<hj)N[dia]=l;for(const m of l)if(ids.has(String(m.projeto_id))&&!m.apagada)out.push(m);}catch(x){break;}}
  ls.set(K('msgs_'+e),N);if(st.esc?.e!==e)return;st.recentes=out;desenhar();}
 function novas(pid){const v=visto()[pid]||'';return st.recentes.filter(m=>String(m.projeto_id)===pid&&m.autor_id!==S.user.id&&String(m.criado_em)>v).length;}
 const totalNovas=()=>(st.dados?.projetos||[]).reduce((n,p)=>n+novas(p.id),0);
 // ---------- gravações ----------
 const chaveDe=id=>{id=String(id||'');if(/^[\w-]{1,200}$/.test(id))return id;let h=0;for(const c of id)h=(Math.imul(h,31)+c.charCodeAt(0))|0;return 'h'+(h>>>0).toString(36)+'-'+id.replace(/[^\w-]/g,'').slice(0,60);};
 // contador do escritório: avisa os computadores que há novidade
 const metaVersao=(e,nome,agora)=>({update:{name:nomeDoc('lbo_escritorio_registros/'+e+'_meta_versao'),fields:fv({escritorio_id:e,tipo:'meta',chave:'versao',reg_id:'versao',dados:'',por_id:S.user.id,por_nome:nome,dia:'',atualizado_em:agora}).mapValue.fields},updateMask:{fieldPaths:['escritorio_id','tipo','chave','reg_id','dados','por_id','por_nome','dia','atualizado_em']},updateTransforms:[{fieldPath:'seq',increment:{integerValue:'1'}}]});
 // Proprietário/Gestor: grava o registro como o programa (versão-base + contador do escritório); se alguém gravou antes, relê e aplica de novo
 async function gravarRegistro(tipo,regId,alterar,e=st.esc.e){const uid=S.user.id,chave=chaveDe(regId),path='lbo_escritorio_registros/'+e+'_'+tipo+'_'+chave;
  for(let tent=0;tent<2;tent++){const atual=await lerDoc(path);if(!atual||atual.apagado)throw Error('Este registro não existe mais no escritório. Atualize a tela.');
   const o=JSON.parse(atual.dados);alterar(o);const agora=new Date().toISOString(),nome=st.dados?.eu?.nome||S.user.email;
   const w=[{update:{name:nomeDoc(path),fields:fv({escritorio_id:e,tipo,chave,reg_id:String(atual.reg_id||regId).slice(0,250),dados:JSON.stringify(o),versao:(Number(atual.versao)||0)+1,atualizado_em:agora,dia:agora.slice(0,10),por_id:uid,por_nome:nome,apagado:false}).mapValue.fields},currentDocument:{updateTime:atual.__ut}},
    metaVersao(e,nome,agora)];
   try{await commit(w);return o;}catch(x){if(tent===0&&(x.status===400||x.status===409||/FAILED_PRECONDITION/.test(x.code||x.message)))continue;throw x;}}}
 function aplicaEtapa(s,status){if(s.status!==status)s.statusHistory=[...(Array.isArray(s.statusHistory)?s.statusHistory:[]),{at:new Date().toISOString(),previousStatus:s.status||'Não iniciado',status,previousResponsibleId:s.responsibleId||'',previousEndDate:s.endDate||'',userId:st.dados?.eu?.id||''}];if(status==='Concluído'&&s.status!=='Concluído'){if(!s.plannedEndDate)s.plannedEndDate=s.endDate||'';s.endDate=hojeISO();s.completedAt=hojeISO();}
  else if(status!=='Concluído'&&s.status==='Concluído'){s.endDate=s.plannedEndDate||s.endDate;s.completedAt='';}s.status=status;}
 // V29.20.0: tudo o que o celular grava passa pela fila (fila.js): vai na hora; sem internet, espera e vai depois
 const TIPOS={
  // mud: {status,endDate,responsibleId,notes}; colaborador: {status,nota} em doc (lbo_projetos_conteudo)
  etapa:{local(d,o){const e=d.projetos.find(p=>p.id===o.pid)?.etapas.find(x=>x.id===o.eid);if(!e)return;const m=o.mud;if(m.status)e.status=m.status;if(m.endDate!==undefined)e.fim=m.endDate;if(m.status==='Concluído'&&m.endDate===undefined&&!o.doc)e.fim=o.dia;if(m.notes!==undefined)e.obs=m.notes;if(o.nota!==undefined)e.nota=o.nota;if(m.responsibleId!==undefined){const p=d.projetos.find(x=>x.id===o.pid);e.rids=m.responsibleId?[m.responsibleId]:(p.rids||[]);e.responsavel=e.rids.map(i=>d.equipe?.find(x=>x.id===i)?.nome).filter(Boolean).join(', ');e.meu=!!d.eu.id&&e.rids.includes(d.eu.id);}},
   async envia(o){if(o.doc)return andamento(o.doc,o.eid,o.mud.status,o.nota,o.em);
    await gravarRegistro('projeto',o.pid,p=>{const s=(p.stages||[]).find(x=>String(x.id)===o.eid),m=o.mud;if(!s)throw Error('Etapa não encontrada no projeto.');if(m.status)aplicaEtapa(s,m.status);if(m.endDate!==undefined){s.endDate=m.endDate;if(s.status==='Concluído')s.completedAt=m.endDate||hojeISO();}else if(m.status==='Concluído'&&o.dia)s.endDate=s.completedAt=o.dia;if(m.notes!==undefined)s.notes=m.notes;if(m.responsibleId!==undefined){s.responsibleId=m.responsibleId;delete s.coResponsibleIds;}s.updatedAt=p.updatedAt=new Date().toISOString();},o.e);}},
  tarefa:{local(d,o){const t=[...d.projetos.flatMap(p=>p.tarefas),...d.tarefasSoltas].find(x=>x.id===o.tid),m=o.mud;if(!t)return;if(m.status)t.status=m.status;if(m.dueDate!==undefined)t.prazo=m.dueDate;if(m.description!==undefined)t.obs=m.description;if(m.assigneeId!==undefined){t.rid=m.assigneeId;t.responsavel=d.equipe?.find(x=>x.id===m.assigneeId)?.nome||'';t.meu=!!d.eu.id&&t.rid===d.eu.id;}},
   async envia(o){if(o.doc)return andamento(o.doc,'t:'+o.tid,o.mud.status,'',o.em);
    await gravarRegistro('tarefa',o.tid,t=>{const m=o.mud;if(m.status&&t.status!==m.status){t.completedAt=m.status==='Concluída'?o.dia||hojeISO():'';t.status=m.status;}if(m.dueDate!==undefined&&(t.dueDate||'')!==m.dueDate){if(!t.originalDueDate)t.originalDueDate=t.dueDate||m.dueDate;t.deadlineHistory=[...(Array.isArray(t.deadlineHistory)?t.deadlineHistory:[]),{at:new Date().toISOString(),previous:t.dueDate||'',next:m.dueDate,reason:'Alterado pelo celular',userId:st.dados?.eu?.id||''}];t.dueDate=m.dueDate;}if(m.assigneeId!==undefined)t.assigneeId=m.assigneeId;if(m.description!==undefined)t.description=m.description;t.updatedAt=new Date().toISOString();},o.e);if(o.mud.assigneeId)window.lboAvisosEsc?.tarefa(o.e,o.tid);}},
  msg:{local(d,o){if(st.chat===o.m.projeto_id&&st.msgs&&!st.msgs.some(x=>x.__name===o.mid))st.msgs.push({...o.m,__name:o.mid,espera:true});},
   async envia(o){try{await commit([{update:{name:nomeDoc('lbo_projeto_msgs/'+o.mid),fields:fv(o.m).mapValue.fields},currentDocument:{exists:false}}]);}catch(x){if(!(x.status===409||/ALREADY_EXISTS/.test(x.code||x.message)))throw x;}const m=(st.msgs||[]).find(x=>x.__name===o.mid);if(m)delete m.espera;window.lboAvisosEsc?.mensagem(o.e,o.mid);}}
 };
 // colaborador: andamento de uma etapa (ou da tarefa dele, "t:<id>") no conteúdo do projeto; o responsável recebe no programa
 async function andamento(doc,chave,status,nota,em){for(let tent=0;tent<2;tent++){const c=await lerDoc(doc);if(!c)throw Error('Conteúdo do projeto não encontrado.');const and={...(c.andamento||{})},agora=new Date().toISOString();
   and[chave]={status,nota:String(nota||'').slice(0,1000),em:em||agora,por:S.user.id,por_nome:st.dados?.eu?.nome||S.user.email};
   try{await commit([{update:{name:nomeDoc(doc),fields:fv({andamento:and,andamento_em:agora,andamento_por:S.user.id}).mapValue.fields},updateMask:{fieldPaths:['andamento','andamento_em','andamento_por']},currentDocument:{updateTime:c.__ut}}]);return;}
   catch(x){if(tent===0&&(x.status===400||x.status===409||/FAILED_PRECONDITION/.test(x.code||x.message)))continue;throw x;}}}
 const por=o=>window.lboFilaCel.por({e:st.esc.e,em:new Date().toISOString(),dia:hojeISO(),...o});
 const mudarEtapa=(p,et,mud,nota)=>por({t:'etapa',pid:p.id,eid:et.id,mud,...(p.fonte==='registro'?{}:{doc:p.doc,nota:nota||''})});
 const mudarTarefa=(t,mud)=>{const p=st.dados.projetos.find(x=>x.id===t.projeto);return por({t:'tarefa',tid:t.id,mud,...(p?.fonte==='conteudo'?{doc:p.doc}:{})});};
 // ---------- conversa do projeto ----------
 async function mensagens(pid){const l=await consultaN('lbo_projeto_msgs',[['escritorio_id',st.esc.e],['projeto_id',pid]]);return l.sort((a,b)=>String(a.criado_em).localeCompare(String(b.criado_em)));}
 async function enviarMsg(pid,texto,extra){const t=String(texto||'').trim();if(!t)return;if(t.length>4000)throw Error('Mensagem longa demais (até 4000 caracteres).');const agora=new Date().toISOString(),id=crypto.randomUUID();
  const m={escritorio_id:st.esc.e,projeto_id:pid,autor_id:S.user.id,autor_nome:(st.dados?.eu?.nome||S.user.email).slice(0,120),texto:t,criado_em:agora,dia:agora.slice(0,10),...(extra||{})};
  await por({t:'msg',mid:id,m});return {...m,__name:id};}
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
.esc-prog{height:6px;border-radius:4px;background:var(--bd);overflow:hidden;margin-top:6px}.esc-prog i{display:block;height:100%;background:#f97316}
/* V29.7.48 — visual novo do Escritório Digital */
.esc-cab{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:4px 0 16px}.esc-cab h1{margin:2px 0 4px;font-size:30px;line-height:1.1}.esc-cab p{margin:0;color:#b6c3d4;font-size:14.5px}
.esc-cab .vol{background:none;border:0;color:#60a5fa;font:inherit;font-size:14px;padding:2px 0;display:inline-flex;gap:6px;align-items:center}.esc-cab .dir{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.esc-cab .dir button{display:inline-flex;align-items:center;gap:8px;background:#ffffff08;border:1px solid #ffffff26;color:#fff;border-radius:11px;padding:10px 16px;font:inherit;font-size:14px;font-weight:600}
.esc-ico{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
body .esc-tabs{grid-template-columns:repeat(var(--n,4),1fr);gap:12px;margin:0 0 18px}
body .esc-tabs button{display:flex;align-items:center;justify-content:center;gap:10px;padding:13px 8px;border-radius:10px;font-size:15px;font-weight:600;background:#0f1d33;border-color:#ffffff1f;color:#dbe5f1}
body .esc-tabs button.on{background:linear-gradient(180deg,#fb8a2e,#f97316);border-color:#f97316;color:#fff;box-shadow:0 8px 22px #f9731633}
body .esc-tabs i{top:-9px;right:14%;min-width:22px;height:22px;border-radius:11px;line-height:22px}
.esc-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:0 0 16px}
.esc-kpi{display:flex;align-items:center;gap:16px;text-align:left;padding:18px 20px;border-radius:12px;border:1px solid #ffffff1c;background:linear-gradient(180deg,#12223a,#0d1a2e);color:#fff;font:inherit}
.esc-kpi .bo{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;flex:none;background:#ffffff0d;color:#f59e0b}.esc-kpi .bo .esc-ico{width:26px;height:26px}
.esc-kpi small{display:block;font-size:14px;color:#dbe5f1}.esc-kpi b{display:block;font-size:30px;line-height:1.1;margin-top:2px}
.esc-kpi.atr{border-color:#ef444499;background:linear-gradient(180deg,#3a1620,#1d1424);box-shadow:inset 0 -2px 0 #ef4444}.esc-kpi.atr .bo{background:#ef444422;color:#f87171}
.esc-kpi small{white-space:nowrap}.esc-kpi.sem .bo{color:#cbd5e1}.esc-kpi.con .bo{color:#60a5fa}.esc-kpi.on{outline:2px solid #f9731688}
.esc-chips{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 20px}.esc-chips button{display:inline-flex;align-items:center;gap:8px;padding:9px 18px;border-radius:999px;border:1px solid #ffffff2e;background:#ffffff06;color:#dbe5f1;font:inherit;font-size:14px}
.esc-chips button .esc-ico{width:17px;height:17px}.esc-chips button.on{border-color:#f97316;color:#fdba74;background:#f9731614}
body .esc-sec{display:block;text-transform:none;letter-spacing:0;color:#fff;font-size:22px;font-weight:700;margin:22px 0 12px;padding-left:14px;border-left:4px solid #f97316}body .esc-sec small{display:block;font-size:13.5px;font-weight:400;color:#9fb0c5;margin-top:2px}
body .esc-it{display:grid;grid-template-columns:auto minmax(0,2fr) minmax(0,1.7fr) minmax(0,1.15fr) 136px 132px;gap:0;align-items:center;padding:10px 14px 10px 18px;margin:0 0 9px;border-radius:10px;background:#0f1d33;border:1px solid #ffffff1c;position:relative;overflow:hidden}
body .esc-it:before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:#334155}body .esc-it.atr:before{background:#ef4444}body .esc-it.hoj:before{background:#f97316}body .esc-it.ok:before{background:#22c55e}
.esc-it .ic{width:46px;height:46px;border-radius:10px;background:#1b2b44;display:grid;place-items:center;color:#cbd5e1;margin-right:16px}.esc-it .ic .esc-ico{width:24px;height:24px}
body .esc-it .tx{padding-right:14px}body .esc-it b{font-size:17px;white-space:normal}
.esc-it .cel{display:flex;align-items:center;gap:10px;padding:0 14px;border-left:1px solid #ffffff1a;color:#dbe5f1;font-size:13.5px;min-width:0;height:40px}.esc-it .cel span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.esc-it .cel .esc-ico{color:#cbd5e1}
.esc-it .ven small{font-size:11px;color:#9fb0c5}.esc-it .ven b{font-size:15px}.esc-it .ven>span{display:flex;flex-direction:column;line-height:1.2}
body .esc-it .esc-st{margin-left:10px;padding:6px 12px;font-size:13px;justify-self:end}body .esc-st.atr{background:#7f1d1d99;color:#fca5a5}
.esc-vaz{padding:26px;text-align:center;border:1px dashed #ffffff26;border-radius:12px;color:#9fb0c5}
/* V29.20.0 */
.esc-bus{display:flex;gap:8px;margin:0 0 12px}.esc-bus input{flex:1;min-width:0;margin:0}.esc-fx{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px;padding:10px 12px;border-radius:11px;border:1px solid #f59e0b66;background:#f59e0b14;font-size:13.5px}.esc-fx span{flex:1;min-width:160px}.esc-fx button{border:0;background:none;color:#fb923c;font:inherit;font-weight:700;padding:4px 6px}.esc-fx.err{border-color:#ef444488;background:#ef444414}
.esc-dlg label{display:block;margin:12px 0 4px;font-size:13px;color:var(--mut)}.esc-dlg :is(input,select,textarea){width:100%;margin:0}.esc-dlg details{margin-top:14px;border-top:1px solid var(--bd);padding-top:10px}.esc-dlg summary{font-weight:700;color:#fb923c;padding:6px 0}.esc-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.esc-2>*{min-width:0}
.esc-ac{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.esc-ac a,.esc-ac button{flex:1 1 90px;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:8px 10px;border-radius:11px;border:1px solid var(--bd);background:#ffffff08;color:var(--fg);text-decoration:none;white-space:nowrap;font:inherit;font-size:13.5px;font-weight:600}.esc-m.espera{opacity:.6}
@media(max-width:820px){body .esc-kpis,.esc-cab p{display:none}body .esc-chips{margin-bottom:12px}body .esc-sec{font-size:18px;margin:16px 0 9px}.esc-cab{margin-bottom:10px}body .esc-tabs{margin-bottom:12px}
 .esc-cab h1{font-size:25px}.esc-cab{align-items:flex-start}.esc-cab .dir button{padding:8px 11px;font-size:13px}
 body .esc-tabs{gap:6px}body .esc-tabs button{flex-direction:column;gap:4px;font-size:12.5px;padding:10px 2px}body .esc-tabs i{right:6px}
 .esc-kpis{grid-template-columns:1fr 1fr;gap:8px}.esc-kpi{padding:12px;gap:10px}.esc-kpi .bo{width:40px;height:40px}.esc-kpi b{font-size:24px}.esc-kpi small{font-size:12.5px}.esc-kpi small{white-space:normal}
 .esc-chips{flex-wrap:nowrap;overflow-x:auto;margin-left:-2px;padding-bottom:4px}.esc-chips button{flex:none;padding:8px 13px;font-size:13px}
 body .esc-it{grid-template-columns:auto minmax(0,1fr) auto;row-gap:6px;padding:10px 12px 10px 16px}.esc-it .ic{width:40px;height:40px;margin-right:12px}body .esc-it b{font-size:15px}
 .esc-it .cel{grid-column:2/4;border-left:0;padding:0;height:auto;font-size:12.5px}.esc-it .cel.ven{grid-column:2/4}.esc-it .cel.ven span,body .esc-it .ven b{overflow:visible;white-space:nowrap}.esc-it .ven>span{flex-direction:row;gap:6px;align-items:baseline}body .esc-it .esc-st{grid-column:3;grid-row:1;align-self:start}}`;
 function estilo(){if(document.getElementById('escCss'))return;const s=document.createElement('style');s.id='escCss';s.textContent=CSS;document.head.appendChild(s);}
 const clsSt=s=>({'Em andamento':'and','Aguardando':'agu','Concluído':'ok','Concluída':'ok'})[s]||'';
 const atrasado=(fim,stt)=>fim&&fim<hojeISO()&&!/Conclu/.test(stt||'');
 const pill=(stt,fim)=>'<span class="esc-st '+(atrasado(fim,stt)?'atr':clsSt(stt))+'">'+esc(atrasado(fim,stt)?'Atrasada':stt||'—')+'</span>';
 const IC={camadas:'<path d="M12 3 2 8l10 5 10-5-10-5Z"/><path d="m2 13 10 5 10-5"/>',pasta:'<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z"/>',
  balao:'<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 20.5l1.5-5A8.5 8.5 0 1 1 21 11.5Z"/>',cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  calg:'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01M16 17h.01"/>',alerta:'<path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  ok:'<path d="m4.5 12.5 5 5 10-11"/>',predio:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10.5 21v-3h3v3"/>',
  prancheta:'<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h4"/>',cano:'<path d="M5 3v9a5 5 0 0 0 5 5h9"/><path d="M9 3v9a1 1 0 0 0 1 1h9"/><path d="M3.5 3h7M19 15.5v3"/>',
  torneira:'<path d="M3 9h10a3 3 0 0 1 3 3v2"/><path d="M3 6v6M8 9V5h-3M8 5h3"/><path d="M16 17.5c0 1-.7 1.8-1.5 1.8S13 18.5 13 17.5c0-.8 1.5-2.5 1.5-2.5s1.5 1.7 1.5 2.5Z"/>',
  relogio:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',girar:'<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4"/>',seta:'<path d="M19 12H5M11 6l-6 6 6 6"/>'};
 const ico=k=>'<svg class="esc-ico" viewBox="0 0 24 24" aria-hidden="true">'+(IC[k]||'')+'</svg>';
 const TIT={mesa:['Minha Mesa','Suas etapas, tarefas e prazos.'],projetos:['Projetos','Projetos do escritório e as etapas de cada um.'],conversas:['Conversas','Conversa de cada projeto com a equipe.'],ponto:['Ponto','Registre a entrada e a saída do dia.'],gestao:['Gestão','Equipe, clientes, parcelas e propostas.']};
 function topo(){const [h,p]=TIT[st.aba]||TIT.mesa;return '<div class="esc-top esc-cab"><div><button type="button" class="vol" data-esc="inicio">← Início</button><h1>'+h+'</h1><p>'+p+'</p></div><div class="dir">'+(st.escs&&st.escs.length>1?'<button type="button" data-esc="trocar">'+ico('predio')+'Trocar escritório</button>':'')+(gere()&&st.aba==='mesa'&&window.lboGestaoCel?'<button type="button" data-nova-tarefa="">+ Tarefa</button>':'')+'<button type="button" data-esc="atualizar">'+ico('girar')+'Atualizar</button></div></div>';}
 function abas(){const n=totalNovas(),it=[['mesa',gere()&&window.lboGestaoCel?'Mesa':'Minha Mesa','camadas'],['projetos','Projetos','pasta'],['conversas','Conversas','balao'],['ponto','Ponto','cal'],...(gere()&&window.lboGestaoCel?[['gestao','Gestão','predio']]:[])];
  return '<div class="esc-tabs" style="--n:'+it.length+'">'+it.map(([k,r,ic])=>'<button type="button" data-aba="'+k+'" class="'+(st.aba===k?'on':'')+'">'+ico(ic)+r+(k==='conversas'&&n?'<i>'+n+'</i>':'')+'</button>').join('')+'</div>';}
 function desenhar(){if(!st.esc||st.tela!=='esc')return;$('#t').textContent=st.esc.nome;
  let corpo='';const d=st.dados;
  if(!d&&st.carregando)corpo='<p class="m">Carregando o escritório…</p>';
  else if(!d)corpo=msg('e',st.erro||'Não foi possível carregar.')+'<button class="p" data-esc="atualizar">Tentar de novo</button>';
  else corpo=(st.erro?msg('w',st.erro):'')+(st.aviso?msg('w',st.aviso):'')+(st.carregando?'<p class="m">Atualizando…</p>':'')+(window.lboFilaCel?.faixa()||'')+({mesa:telaMesa,projetos:telaProjetos,conversas:telaConversas,ponto:telaPonto,gestao:()=>window.lboGestaoCel?.tela()||''}[st.aba]||telaMesa)();
  const digitando=document.activeElement?.hasAttribute?.('data-hr-o'),msgF=document.activeElement?.closest?.('#escEnv')&&document.activeElement.selectionStart;app.innerHTML=topo()+abas()+corpo;if(typeof msgF==='number'){const i=$('#escEnv textarea');if(i){i.focus();i.setSelectionRange(msgF,msgF);}}if(digitando){const i=$('[data-hr-o]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}}try{window.contaTopo?.();}catch(x){}if(st.aba==='ponto'&&d)carregarPonto();}
 function itensMesa(todas){const d=st.dados,out=[];
  for(const p of d.projetos){if(!todas&&FECHADO.test(p.status))continue;for(const e of p.etapas)if(e.meu&&(todas||e.status!=='Concluído'))out.push({k:'Etapa',t:e.nome,sub:p.nome+(e.disciplina?' · '+e.disciplina:''),proj:p.nome,disc:e.disciplina||'',prazo:e.fim,st:e.status,pid:p.id,eid:e.id});
   for(const t of p.tarefas)if(t.meu&&(todas||t.status!=='Concluída'))out.push({k:'Tarefa',t:t.titulo,sub:p.nome,proj:p.nome,disc:'',prazo:t.prazo,st:t.status,pid:p.id,tid:t.id});}
  for(const t of d.tarefasSoltas)if(t.meu&&(todas||t.status!=='Concluída'))out.push({k:'Tarefa',t:t.titulo,sub:'Sem projeto',proj:'Sem projeto',disc:'',prazo:t.prazo,st:t.status,tid:t.id,solta:true});
  return out.sort((a,b)=>String(a.prazo||'9999').localeCompare(String(b.prazo||'9999')));}
 function icoItem(x){const t=norm(x.disc+' '+x.t);if(x.k==='Tarefa')return 'prancheta';if(/lancamento|tubul|esgot|sanitar/.test(t))return 'cano';if(/hidr|agua/.test(t))return 'torneira';if(/levant|vistori/.test(t))return 'prancheta';return 'camadas';}
 function linhaItem(x){const h=hojeISO(),conc=/Conclu/.test(x.st||''),cls=conc?'ok':atrasado(x.prazo,x.st)?'atr':x.prazo===h?'hoj':'';
  return '<button type="button" class="esc-it '+cls+'" data-item="'+esc(JSON.stringify({pid:x.pid||'',eid:x.eid||'',tid:x.tid||'',solta:!!x.solta}))+'"><span class="ic">'+ico(icoItem(x))+'</span><span class="tx"><span class="esc-kind">'+x.k+'</span><b>'+esc(x.t)+'</b></span>'
  +'<span class="cel" title="'+esc(x.proj||x.sub)+'">'+ico('predio')+'<span>'+esc(x.proj||x.sub)+'</span></span><span class="cel" title="'+esc(x.disc||'')+'">'+ico('camadas')+'<span>'+esc(x.disc||(x.k==='Tarefa'?'Tarefa':'—'))+'</span></span>'
  +'<span class="cel ven">'+ico('cal')+'<span><small>Vencimento</small><b>'+(x.prazo?br(x.prazo):'—')+'</b></span></span>'+pill(x.st,x.prazo)+'</button>';}
 const FIL={todas:['Todas','camadas'],atrasadas:['Atrasadas','alerta'],hoje:['Hoje','cal'],semana:['Esta semana','calg'],concluidas:['Concluídas','ok']};
 function telaMesa(){const it=itensMesa(),todos=itensMesa(true),h=hojeISO(),sem=maisD(h,7),conv=totalNovas();
  const f={atrasadas:x=>x.prazo&&x.prazo<h,hoje:x=>x.prazo===h,semana:x=>x.prazo&&x.prazo>=h&&x.prazo<=sem};
  const n={todas:it.length,atrasadas:it.filter(f.atrasadas).length,hoje:it.filter(f.hoje).length,semana:it.filter(f.semana).length,concluidas:todos.filter(x=>/Conclu/.test(x.st||'')).length};
  let fl=st.filtro||ls.get(K('filtro'),'todas');if(!FIL[fl])fl='todas';st.filtro=fl;
  const kp=(k,cls,ic,r,v,fil)=>'<button type="button" class="esc-kpi '+cls+(fil&&fl===fil?' on':'')+'" '+(fil?'data-filtro="'+fil+'"':'data-aba="conversas"')+'><span class="bo">'+ico(ic)+'</span><span><small>'+r+'</small><b>'+v+'</b></span></button>';
  let html=(window.lboHorasCel?.painel()||'')+'<div class="esc-kpis">'+kp('a',n.atrasadas?'atr':'','alerta','Atrasadas',n.atrasadas,'atrasadas')+kp('h','','cal','Hoje',n.hoje,'hoje')+kp('s','sem','calg','Esta semana',n.semana,'semana')+kp('c','con','balao','Conversas pendentes',conv,'')+'</div>'
   +'<div class="esc-chips">'+Object.entries(FIL).map(([k,[r,ic]])=>'<button type="button" data-filtro="'+k+'" class="'+(fl===k?'on':'')+'">'+ico(ic)+r+(k==='concluidas'&&!n[k]?'':' ('+n[k]+')')+'</button>').join('')+'</div>';
  const sec=(r,sub,l)=>l.length?'<div class="esc-sec">'+r+' ('+l.length+')<small>'+sub+'</small></div>'+l.map(linhaItem).join(''):'';
  if(fl==='concluidas'){const l=todos.filter(x=>/Conclu/.test(x.st||''));return html+(l.length?sec('Concluídas','Etapas e tarefas já entregues.',l):'<div class="esc-vaz">Nada concluído ainda.</div>');}
  if(!it.length)return html+'<div class="esc-vaz">Nada pendente com você'+(gere()&&!st.dados.eu.id?' (sua conta ainda não está ligada a um membro da Equipe no programa)':'')+'. 🎉</div>';
  if(fl==='atrasadas')return html+(sec('Atrasadas','Etapas com prazo vencido que precisam de atenção.',it.filter(f.atrasadas))||'<div class="esc-vaz">Nada atrasado. 👍</div>');
  if(fl==='hoje')return html+(sec('Hoje','O que vence hoje.',it.filter(f.hoje))||'<div class="esc-vaz">Nada vence hoje.</div>');
  if(fl==='semana')return html+(sec('Esta semana','O que vence nos próximos 7 dias.',it.filter(f.semana))||'<div class="esc-vaz">Nada vence nos próximos 7 dias.</div>');
  const g=[['Atrasadas','Etapas com prazo vencido que precisam de atenção.',f.atrasadas],['Hoje e próximos 7 dias','O que vence logo.',f.semana],['Depois','Prazos mais adiante.',x=>x.prazo&&x.prazo>sem],['Sem prazo','Sem data definida.',x=>!x.prazo]];
  return html+g.map(([r,sub,fn])=>sec(r,sub,it.filter(fn))).join('');}
 function telaProjetos(){if(st.vis&&window.lboFotosCel)return window.lboFotosCel.telaVisita();const ps=st.dados.projetos;if(st.projeto){const p=ps.find(x=>x.id===st.projeto);if(p)return telaProjeto(p);st.projeto=null;}
  if(!ps.length)return '<div class="card"><p class="m">Nenhum projeto.</p></div>';
  const F=FPROJ[st.fproj]?st.fproj:'and',n=k=>ps.filter(FPROJ[k][1]).length;
  return '<div class="esc-bus"><input type="search" data-bproj placeholder="Buscar por nome, código ou cliente" aria-label="Buscar projeto" value="'+esc(st.bproj||'')+'"></div><div class="esc-chips">'+Object.entries(FPROJ).map(([k,[r]])=>'<button type="button" data-fproj="'+k+'" class="'+(F===k?'on':'')+'">'+r+' ('+n(k)+')</button>').join('')+'</div><div id="escLista">'+listaProjetos()+'</div>';}
 const FPROJ={and:['Em andamento',p=>!FECHADO.test(p.status)&&p.status!=='Proposta'],prop:['Propostas',p=>p.status==='Proposta'],fim:['Encerrados',p=>FECHADO.test(p.status)],todos:['Todos',()=>true]};
 function listaProjetos(){const q=norm(st.bproj),h=hojeISO(),ps=st.dados.projetos.filter(p=>q?norm([p.nome,p.codigo,p.cliente].join(' ')).includes(q):FPROJ[FPROJ[st.fproj]?st.fproj:'and'][1](p));
  if(!ps.length)return '<div class="esc-vaz">'+(q?'Nenhum projeto com “'+esc(st.bproj)+'”.':'Nenhum projeto aqui.')+'</div>';
  const atr=p=>FECHADO.test(p.status)?0:p.etapas.filter(e=>atrasado(e.fim,e.status)).length;
  return ps.map(p=>{const at=atr(p),tot=p.etapas.length,ok=p.etapas.filter(e=>e.status==='Concluído').length,pc=tot?Math.round(ok*100/tot):0,n=novas(p.id);
   return '<button type="button" class="esc-it" data-proj="'+esc(p.id)+'"><span class="tx"><b>'+esc(p.nome)+'</b><small>'+esc([p.codigo,p.cliente,p.status].filter(Boolean).join(' · '))+(tot?' · '+ok+'/'+tot+' etapas':'')+(n?' · 💬 '+n+' nova(s)':'')+'</small>'+(at?'<small style="color:var(--bad)">'+at+' etapa'+(at>1?'s':'')+' atrasada'+(at>1?'s':'')+'</small>':'')+(tot?'<div class="esc-prog"><i style="width:'+pc+'%"></i></div>':'')+'</span>›</button>';}).join('');}
 function telaProjeto(p){const grupos=new Map();for(const e of p.etapas){const k=e.disciplina||'Etapas';if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(e);}
  const n=novas(p.id);
  return '<button class="back" data-proj="">‹ Projetos</button><div class="card"><h2>'+esc(p.nome)+'</h2><p class="m">'+esc([p.codigo,p.cliente,p.status].filter(Boolean).join(' · '))+'</p><button class="p sec" data-chat="'+esc(p.id)+'">💬 Conversa do projeto'+(n?' ('+n+' nova'+(n>1?'s':'')+')':'')+'</button>'+(window.lboGestaoCel?.contato(window.lboGestaoCel.cliente(p))||'')+(gere()?'<div class="esc-ac"><button type="button" data-nova-tarefa="'+esc(p.id)+'">+ Tarefa</button></div>':'')+(p.vazio?'':window.lboFotosCel?.painel(p)||'')+'</div>'+(window.lboBriefingCel?.painel(p)||'')+(window.lboEstacasCel?.painel(p)||'')+(p.vazio?'':window.lboHorasCel?.painelProjeto(p)||'')
   +[...grupos].map(([g,l])=>'<div class="esc-sec">'+esc(g)+'</div>'+l.map(e=>'<button type="button" class="esc-it" data-item="'+esc(JSON.stringify({pid:p.id,eid:e.id}))+'"><span class="tx"><b>'+esc(e.nome)+'</b><small>'+esc([e.inicio||e.fim?br(e.inicio)+' → '+br(e.fim):'',e.responsavel].filter(Boolean).join(' · '))+(e.nota?' · “'+esc(e.nota)+'”':'')+'</small></span>'+pill(e.status,e.fim)+'</button>').join('')).join('')
   +(window.lboFotosCel?.arquivos(p)||'')+(p.tarefas.length?'<div class="esc-sec">Tarefas</div>'+p.tarefas.map(t=>'<button type="button" class="esc-it" data-item="'+esc(JSON.stringify({pid:p.id,tid:t.id}))+'"><span class="tx"><b>'+esc(t.titulo)+'</b><small>'+esc([t.responsavel||'Sem responsável',t.prazo?'até '+br(t.prazo):''].filter(Boolean).join(' · '))+'</small></span>'+pill(t.status,t.prazo)+'</button>').join(''):'')
   +(p.vazio?'<p class="m">O responsável ainda não publicou as etapas deste projeto. Elas aparecem quando ele abrir o projeto no LBO dele.</p>':'');}
 function telaConversas(){if(st.chat)return telaChat();const ps=st.dados.projetos;if(!ps.length)return '<div class="card"><p class="m">Nenhum projeto para conversar.</p></div>';
  const ult=pid=>st.recentes.filter(m=>String(m.projeto_id)===pid).sort((a,b)=>String(b.criado_em).localeCompare(String(a.criado_em)))[0];
  const ord=[...ps].sort((a,b)=>String(ult(b.id)?.criado_em||'').localeCompare(String(ult(a.id)?.criado_em||''))||a.nome.localeCompare(b.nome,'pt-BR'));
  return '<p class="m">Conversa da equipe de cada projeto (a mesma do programa).</p>'+ord.map(p=>{const u=ult(p.id),n=novas(p.id);
   return '<button type="button" class="esc-it" data-chat="'+esc(p.id)+'"><span class="tx"><b>'+esc(p.nome)+'</b><small>'+(u?esc((u.autor_nome||'')+': '+String(u.texto||'').slice(0,60)):'Sem mensagens nos últimos dias')+'</small></span>'+(n?'<span class="esc-st atr">'+n+' nova'+(n>1?'s':'')+'</span>':'›')+'</button>';}).join('');}
 function telaChat(){const p=st.dados.projetos.find(x=>x.id===st.chat)||{nome:'Projeto'},l=st.msgs||[];let dia='';
  const corpo=l.map(m=>{const d=String(m.criado_em).slice(0,10),sep=d!==dia?'<div class="esc-dia">'+new Date(m.criado_em).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'})+'</div>':'';dia=d;
   return sep+'<div class="esc-m'+(m.autor_id===S.user.id?' eu':'')+(m.espera?' espera':'')+'"><small>'+esc(m.autor_id===S.user.id?'Você':m.autor_nome||'')+' · '+hora(m.criado_em)+(m.espera?' · esperando internet':'')+'</small>'+(!m.apagada&&m.foto?window.lboFotosCel?.balao(m)||'':'')+'<p>'+(m.apagada?'<i>mensagem apagada</i>':esc(m.texto))+'</p></div>';}).join('');
  return '<button class="back" data-chat="">‹ Conversas</button><h2>'+esc(p.nome)+'</h2>'+(st.msgs?'':'<p class="m">Carregando mensagens…</p>')+'<div class="esc-chat">'+(st.msgs&&!l.length?'<p class="m">Nenhuma mensagem ainda. Escreva a primeira.</p>':'')+corpo+'</div>'
   +'<form class="esc-env" id="escEnv"><textarea name="t" rows="1" maxlength="4000" placeholder="Mensagem para a equipe do projeto">'+esc((st.rasc||{})[st.chat]||'')+'</textarea>'+(window.lboFotosCel?'<button type="button" data-cam-chat aria-label="Enviar foto">📷</button>':'')+'<button type="submit">Enviar</button></form>';}
 // o registro nasce com a saída igual à entrada (regra do ponto): enquanto forem iguais, a pessoa ainda não saiu
 const saiu=r=>!!r&&Date.parse(r.saida)-Date.parse(r.entrada)>=1000;
 function telaPonto(){const pt=st.pontoHoje;
  return '<div class="card esc-pt"><h2>Ponto de hoje</h2><p class="m">'+new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'})+' · o horário é o do servidor (o mesmo do programa).</p>'
   +'<div class="hr"><div><small>Entrada</small><b>'+(pt?hora(pt.entrada):'—')+'</b></div><div><small>Saída</small><b>'+(saiu(pt)?hora(pt.saida):'—')+'</b></div></div>'
   +'<button class="p" data-esc="ponto">'+(saiu(pt)?'Atualizar a saída para agora':pt?'Registrar saída agora':'Registrar entrada')+'</button>'+(pt?'<p class="m" style="margin-top:8px">'+(saiu(pt)?'Se voltou a trabalhar, registre de novo ao sair; vale o último horário.':'Entrada registrada. Ao terminar, registre a saída.')+'</p>':'')+'</div>'
   +'<div class="card"><h2>Este mês</h2>'+(st.pontoMes?(st.pontoMes.length?'<table class="esc-tab"><tr><th>Dia</th><th>Entrada</th><th>Saída</th><th>Horas</th></tr>'+st.pontoMes.map(r=>{const h=(Date.parse(r.saida)-Date.parse(r.entrada))/36e5;return '<tr><td>'+br(r.data)+'</td><td>'+hora(r.entrada)+'</td><td>'+(saiu(r)?hora(r.saida):r.data===diaBR()?'em aberto':'sem saída')+'</td><td>'+(h>0?Math.floor(h)+'h'+z(Math.round((h%1)*60)):'—')+'</td></tr>';}).join('')
    +'</table><p class="m" style="margin-top:8px">Total: <b>'+(()=>{const t=st.pontoMes.reduce((n,r)=>n+Math.max(0,(Date.parse(r.saida)-Date.parse(r.entrada))/36e5||0),0);return Math.floor(t)+'h'+z(Math.round((t%1)*60));})()+'</b></p>':'<p class="m">Nenhum registro neste mês.</p>'):'<p class="m">Carregando…</p>')+'</div>';}
 let pontoCarregado=0;
 async function carregarPonto(forcar){if(!forcar&&Date.now()-pontoCarregado<60000)return;pontoCarregado=Date.now();
  try{const l=await pontoMes(diaBR().slice(0,7));st.pontoMes=l.sort((a,b)=>String(b.data).localeCompare(String(a.data)));st.pontoHoje=l.find(r=>r.data===diaBR())||null;}catch(x){st.pontoMes=st.pontoMes||[];st.erro=x.message;}
  if(st.aba==='ponto')desenhar();}
 // ---------- janela de situação ----------
 function folha(html){const d=document.createElement('div');d.className='esc-dlg';d.innerHTML='<div role="dialog">'+html+'<div class="esc-msg"></div><button type="button" class="p sec" data-fechar>Fechar</button></div>';document.body.appendChild(d);d.fechar=()=>d.remove();d.onclick=e=>{if(e.target===d||e.target.closest('[data-fechar]'))d.remove();};
  // roda uma gravação com os botões travados e o erro na própria janela
  d.grava=async(f,ok)=>{const bs=[...d.querySelectorAll('button')];bs.forEach(x=>x.disabled=true);d.querySelector('.esc-msg').innerHTML='<p class="m">Gravando…</p>';try{const r=await f();if(st.esc&&st.dados)ls.set(K('dados_'+st.esc.e),st.dados);d.remove();desenhar();aviso(r==='fila'?'Guardado neste celular. Vai sozinho quando houver internet.':ok);return true;}catch(x){d.querySelector('.esc-msg').innerHTML=msg('e',x.message);bs.forEach(y=>y.disabled=false);return false;}};return d;}
 const opEquipe=(sel,vazio)=>'<option value="">'+vazio+'</option>'+(st.dados.equipe||[]).map(m=>'<option value="'+esc(m.id)+'"'+(m.id===sel?' selected':'')+'>'+esc(m.nome)+'</option>').join('');
 function abrirItem(ref){const d=st.dados,p=d.projetos.find(x=>x.id===ref.pid),et=p&&ref.eid?p.etapas.find(x=>x.id===ref.eid):null,t=ref.tid?(ref.solta?d.tarefasSoltas:(p?.tarefas||[])).find(x=>x.id===ref.tid):null;
  if(!et&&!t)return;const it=et||t,ops=et?ETAPA:TAREFA,atual=it.status,pode=et?true:!!t.editavel,colab=p?.fonte==='conteudo',fim=et?et.fim:t.prazo,proprio=et&&it.rids?.join()!==(p.rids||[]).join()?it.rids?.[0]||'':'';
  const dlg=folha('<span class="esc-kind">'+(et?'Etapa':'Tarefa')+'</span><h3>'+esc(et?.nome||t.titulo)+'</h3><p class="m">'+esc(p?.nome||'Sem projeto')+(fim?' · até '+br(fim):'')+(it.responsavel?' · '+esc(it.responsavel):'')+'</p>'+(it.obs?'<p class="m" style="white-space:pre-line">'+esc(it.obs.slice(0,600))+'</p>':'')
   +(pode?'<div class="esc-ops">'+ops.map(o=>'<button type="button" data-st="'+esc(o)+'" class="'+(o===atual?'on':'')+'">'+esc(o)+'</button>').join('')+'</div>'+(colab&&et?'<label>Observação para o responsável (opcional)</label><textarea data-nota rows="2" maxlength="1000">'+esc(et.nota||'')+'</textarea>':''):'<p class="m">Situação: <b>'+esc(atual)+'</b>. Só quem é responsável pela tarefa, o Proprietário ou o Gestor muda a situação.</p>')
   +(pode&&!colab&&gere()?'<details><summary>Mudar prazo, responsável ou observação</summary><div class="esc-2"><div><label>Prazo</label><input type="date" data-pz value="'+esc(fim||'')+'"></div><div><label>Responsável</label><select data-rs>'+opEquipe(et?proprio:t.rid,et?'O do projeto':'Sem responsável')+'</select></div></div><label>'+(et?'Observação':'Descrição')+'</label><textarea data-ob rows="3" maxlength="3000">'+esc(it.obs||'')+'</textarea><button type="button" class="p" data-salvar>Salvar</button></details>':''));
  const manda=mud=>et?mudarEtapa(p,et,mud,dlg.querySelector('[data-nota]')?.value||''):mudarTarefa(t,mud),okTxt=colab?'Atualizado. O responsável recebe no programa.':'Gravado. O programa recebe na próxima atualização do escritório.';
  dlg.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{const novo=b.dataset.st;if(novo===atual&&!(colab&&et))return dlg.fechar();dlg.grava(()=>manda({status:novo}),okTxt);});
  const sv=dlg.querySelector('[data-salvar]');if(sv)sv.onclick=()=>{const q=s=>dlg.querySelector(s).value,mud={};if(q('[data-pz]')!==(fim||''))mud[et?'endDate':'dueDate']=q('[data-pz]');if(q('[data-rs]')!==(et?proprio:t.rid||''))mud[et?'responsibleId':'assigneeId']=q('[data-rs]');if(q('[data-ob]').trim()!==(it.obs||'').trim())mud[et?'notes':'description']=q('[data-ob]').trim();
   if(!Object.keys(mud).length)return dlg.fechar();if(et&&mud.endDate&&et.inicio&&mud.endDate<et.inicio){dlg.querySelector('.esc-msg').innerHTML=msg('e','O prazo ficaria antes do início ('+br(et.inicio)+').');return;}dlg.grava(()=>manda(mud),okTxt);};}
 let tAviso=0;function aviso(t){let a=document.getElementById('escAviso');if(!a){a=document.createElement('div');a.id='escAviso';a.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:40;padding:11px 13px;border-radius:12px;background:var(--card);color:var(--fg);border:1px solid var(--ok);border-left:5px solid var(--ok);box-shadow:0 8px 24px #0004;font-size:14px';document.body.appendChild(a);}
  a.textContent='✓ '+t;a.hidden=false;clearTimeout(tAviso);tAviso=setTimeout(()=>{a.hidden=true;},3500);}
 // ---------- navegação ----------
 async function abrirChat(pid){st.chat=pid;st.msgs=null;st.aba='conversas';desenhar();
  try{st.msgs=await mensagens(pid);window.lboFilaCel?.msgs(st);const u=st.msgs.at(-1);if(u)marcarVisto(pid,String(u.criado_em));}catch(x){st.msgs=[];window.lboFilaCel?.msgs(st);st.erro=x.message;}desenhar();
  const f=$('#escEnv');if(f){window.scrollTo(0,document.body.scrollHeight);}}
 app.addEventListener('click',async e=>{if(st.tela!=='esc')return;const b=e.target.closest('button');if(!b)return;
  if(b.dataset.aba){st.aba=b.dataset.aba;st.chat=null;st.projeto=null;desenhar();window.scrollTo(0,0);return;}
  if(b.hasAttribute('data-proj')){st.aba='projetos';st.projeto=b.dataset.proj||null;st.chat=null;desenhar();window.scrollTo(0,0);return;}
  if(b.hasAttribute('data-chat')){if(b.dataset.chat)abrirChat(b.dataset.chat);else{st.chat=null;desenhar();}return;}
  if(b.dataset.item){try{abrirItem(JSON.parse(b.dataset.item));}catch(x){}return;}
  if(b.dataset.fproj){st.fproj=b.dataset.fproj;st.bproj='';desenhar();return;}
  if(b.dataset.filtro){st.filtro=b.dataset.filtro;ls.set(K('filtro'),st.filtro);desenhar();return;}
  const a=b.dataset.esc;if(!a)return;
  if(a==='inicio'){st.tela='';obras();return;}
  if(a==='trocar'){listaEscritorios();return;}
  if(a==='atualizar'){ls.set(K('msgs_'+st.esc.e),{});carregar(true);pontoCarregado=0;return;}
  if(a==='ponto'){b.disabled=true;try{const r=await ponto();aviso(r==='entrada'?'Entrada registrada.':'Saída registrada.');await carregarPonto(true);}catch(x){st.erro=/permiss/i.test(x.message)?'Não foi possível registrar: confira se a data e a hora do celular estão automáticas.':x.message;desenhar();}}});
 app.addEventListener('input',e=>{if(st.tela==='esc'&&st.chat&&e.target.closest('#escEnv'))(st.rasc=st.rasc||{})[st.chat]=e.target.value;if(st.tela==='esc'&&e.target.matches('[data-bproj]')){st.bproj=e.target.value;const l=$('#escLista');if(l)l.innerHTML=listaProjetos();}});
 // sair da conta: os dados do escritório (clientes e parcelas) não ficam no celular; o que está na fila continua
 document.getElementById('sair')?.addEventListener('click',()=>{if(S)return;for(const k of Object.keys(localStorage))if(/^lboEsc_.*_(dados|msgs|docs|emp)_/.test(k))localStorage.removeItem(k);st.dados=null;st.escs=null;st.esc=null;st.tela='';});
 app.addEventListener('submit',async e=>{if(e.target.id!=='escEnv')return;e.preventDefault();const f=e.target,t=f.t.value;if(!t.trim())return;f.querySelector('[type=submit]').disabled=true;if(st.rasc)delete st.rasc[st.chat];
  try{st.msgs=st.msgs||[];const m=await enviarMsg(st.chat,t);if(!st.msgs.some(x=>x.__name===m.__name))st.msgs.push(m);marcarVisto(st.chat,m.criado_em);desenhar();window.scrollTo(0,document.body.scrollHeight);}
  catch(x){(st.rasc=st.rasc||{})[st.chat]=t;desenhar();alert(x.message);}});
 function abrir(esc){st.esc=esc;st.tela='esc';st.aba=ls.get(K('aba'),'mesa');st.dados=ls.get(K('dados_'+esc.e),null);st.chat=null;st.projeto=null;st.msgs=null;st.pontoMes=null;st.pontoHoje=null;pontoCarregado=0;st.recentes=[];
  ls.set(K('ultimo'),esc.e);try{pararCamera();}catch(x){}estilo();desenhar();carregar();}
 // toque num aviso: abre o escritório na conversa ou na Minha Mesa
 async function irPara(e,ir){await garantirEscs();const x=(st.escs||[]).find(y=>y.e===e);if(!x)return;const pid=/^c_(.+)$/.exec(ir||'')?.[1];if(st.tela!=='esc'||st.esc?.e!==e){st.vis=null;abrir(x);}for(let i=0;i<60&&(!st.dados||st.carregando);i++)await new Promise(r=>setTimeout(r,250));const p=pid&&st.dados?.projetos.find(y=>y.id===pid||y.id.replace(/\//g,'_')===pid);if(p)return abrirChat(p.id);st.aba='mesa';st.chat=null;st.projeto=null;desenhar();}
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
 if(typeof orig==='function'){window.mostrarObras=function(){/* a lista de obras terminou de carregar com o escritório já aberto: fica onde a pessoa está */if(S&&st.tela==='esc'&&app.querySelector('.esc-tabs'))return;st.tela='';const r=orig.apply(this,arguments);injetar();if(S&&!st.escs)garantirEscs().then(injetar);return r;};}
 new MutationObserver(()=>{if(st.tela==='esc'&&st.esc)ls.set(K('aba'),st.aba);}).observe(app,{childList:true});
 if(S)garantirEscs().then(injetar);
 window.lboEscCelular={st,irPara,K,TIPOS,por,folha,gere,norm,br,hora,hojeISO,maisD,diaUTC,FECHADO,atrasado,linhaItem,opEquipe,lerDoc,abrirChat,carregar,abrir,escritorios,gravarRegistro,mudarEtapa,mudarTarefa,enviarMsg,mensagens,ponto,itensMesa,chaveDe,consultaN,commit,nomeDoc,metaVersao,desenhar,aviso};
})();
