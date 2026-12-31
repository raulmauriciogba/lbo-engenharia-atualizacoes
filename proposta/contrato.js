/* V29.9.0 — Contrato a partir da proposta aprovada: preenche o modelo do escritório com cliente, escopo, prazo, valor e parcelas da
   proposta. O texto pode ser ajustado para cada contrato (fica guardado na proposta), sai em PDF ou Word e pode ir para o Assinar PDF.
   O modelo que vem com o LBO é um ponto de partida: o escritório deve revisar com um advogado. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.LBOContrato=api;api.tela(root);}})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
 const VAZIO='____________';
 const MODELO=`CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE PROJETO

CONTRATANTE: {cliente}{cliente_qualificacao}, inscrito(a) no CPF/CNPJ sob o nº {cliente_documento}, com endereço em {cliente_endereco}, telefone {cliente_telefone}, e-mail {cliente_email}.

CONTRATADA: {escritorio}, inscrita no CPF/CNPJ sob o nº {escritorio_documento}, com endereço em {escritorio_endereco}, neste ato representada por {responsavel}.

As partes acima firmam este contrato, com base na proposta {numero_proposta}, de {data_proposta}, aceita pela CONTRATANTE.

CLÁUSULA 1 – OBJETO
A CONTRATADA elaborará os projetos de {disciplinas} para {projeto}.

CLÁUSULA 2 – SERVIÇOS INCLUÍDOS
{escopo}

CLÁUSULA 3 – O QUE SERÁ ENTREGUE
{entregas}

CLÁUSULA 4 – NÃO INCLUÍDO
{nao_incluido}

CLÁUSULA 5 – PRAZO
{prazo}
O prazo conta a partir da assinatura deste contrato e do recebimento das informações e documentos que dependem da CONTRATANTE. Atrasos nessas informações, nas aprovações da CONTRATANTE ou em órgãos públicos prorrogam o prazo pelo mesmo período.

CLÁUSULA 6 – VALOR E FORMA DE PAGAMENTO
Pelos serviços, a CONTRATANTE pagará {valor} ({valor_extenso}), da seguinte forma:
{parcelas}
{condicao_pagamento}
O atraso no pagamento gera multa de 2% e juros de 1% ao mês, e permite à CONTRATADA suspender os serviços até a regularização.

CLÁUSULA 7 – OBRIGAÇÕES DA CONTRATADA
a) executar os projetos conforme as normas técnicas aplicáveis;
b) emitir a ART ou o RRT dos projetos contratados;
c) corrigir, sem custo, erros dos próprios projetos.

CLÁUSULA 8 – OBRIGAÇÕES DA CONTRATANTE
a) fornecer as informações, os documentos e o acesso ao local necessários aos serviços;
b) analisar e aprovar as etapas apresentadas em até 10 dias;
c) pagar as parcelas nas datas combinadas.

CLÁUSULA 9 – ALTERAÇÕES
Mudanças pedidas depois da aprovação de uma etapa, ou serviços fora do que está neste contrato, serão orçados à parte e formalizados em termo aditivo.

CLÁUSULA 10 – DIREITOS AUTORAIS
Os projetos destinam-se somente à obra descrita na Cláusula 1. O uso em outro local ou a alteração por terceiros depende de autorização escrita da CONTRATADA.

CLÁUSULA 11 – RESCISÃO
Qualquer das partes pode encerrar este contrato com aviso escrito de 15 dias. Serão devidos os serviços já executados, na proporção das etapas concluídas.

CLÁUSULA 12 – PROTEÇÃO DE DADOS
Os dados pessoais informados serão usados somente para a execução deste contrato e para as obrigações legais, conforme a Lei nº 13.709/2018.

CLÁUSULA 13 – FORO
Fica eleito o foro da comarca de {cidade} para resolver questões deste contrato.

E, por estarem de acordo, as partes assinam este contrato.

{cidade}, {data_extenso}.`;
 const CAMPOS=[['cliente','Nome do cliente'],['cliente_qualificacao','Estado civil, profissão e RG, ou quem assina pela empresa'],['cliente_documento','CPF/CNPJ do cliente'],['cliente_endereco','Endereço do cliente'],['cliente_telefone','Telefone do cliente'],['cliente_email','E-mail do cliente'],['escritorio','Nome do escritório'],['escritorio_documento','CPF/CNPJ do escritório'],['escritorio_endereco','Endereço do escritório'],['responsavel','Responsável do escritório'],['cidade','Cidade do escritório'],['projeto','Projeto'],['disciplinas','Disciplinas'],['escopo','Escopo'],['entregas','Entregas'],['nao_incluido','Não incluído'],['prazo','Prazo'],['valor','Valor'],['valor_extenso','Valor por extenso'],['parcelas','Parcelas'],['condicao_pagamento','Condições de pagamento'],['numero_proposta','Número da proposta'],['data_proposta','Data da proposta'],['data_extenso','Data de hoje por extenso']];
 const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
 function dados(d,x,C){const h=x.hoje||new Date(),cl=x.cliente||{},es=x.escritorio||{},prj=x.projeto||{},ds=(prj.disciplines||d.newProject?.disciplines||(d.priceItems||[]).map(i=>i.label)||[]).filter(Boolean),lista=v=>String(v||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>/^[-•a-z]\)?\s/.test(l)?l:'- '+l).join('\n');
  const itens=d.schedule?.itens||[],prazo=itens.length?C.cronograma(itens).map(l=>'- '+l.d+': '+l.dias+' dias (do '+l.de+'º ao '+l.ate+'º dia)').join('\n')+'\nPrazo total: '+C.prazoTotal(itens)+' dias corridos.':d.deadline||(d.deadlineDays?d.deadlineDays+' dias corridos.':'');
  const fi=cl.ficha||d.newClient?.ficha||{},quali=fi.rep?'neste ato representado(a) por '+fi.rep+(fi.repDoc?', CPF nº '+fi.repDoc:''):[fi.civil&&fi.civil.toLowerCase(),fi.prof&&fi.prof.toLowerCase(),fi.rg&&'RG nº '+fi.rg].filter(Boolean).join(', ');
  return {cliente_qualificacao:quali?', '+quali:'',cliente:cl.name||d.newClient?.name,cliente_documento:cl.document||d.newClient?.document,cliente_endereco:cl.address||d.newClient?.address,cliente_telefone:cl.phone||d.newClient?.phone,cliente_email:cl.email||d.newClient?.email,escritorio:es.nome,escritorio_documento:es.documento,escritorio_endereco:es.endereco,responsavel:es.responsavel,cidade:es.cidade,projeto:prj.name||d.newProject?.name||d.title,disciplinas:ds.length>1?ds.slice(0,-1).join(', ')+' e '+ds.at(-1):ds[0]||'',
   escopo:lista(d.scope),entregas:lista(d.deliverables),nao_incluido:lista(d.excluded),prazo,valor:C.money(d.priceCents),valor_extenso:x.extenso?x.extenso(d.priceCents/100):'',parcelas:d.installments?.length?C.parcelas(d).map(p=>'- '+p.label+': '+C.money(p.cents)+', '+(p.days?p.days+' dias após a aprovação':'na aprovação')).join('\n'):'- Valor total: '+C.money(d.priceCents),condicao_pagamento:d.payment||'',numero_proposta:d.number?'nº '+d.number:'"'+(d.title||'')+'"',data_proposta:d.date?C.date(d.date):'',data_extenso:h.getDate()+' de '+MESES[h.getMonth()]+' de '+h.getFullYear()};}
 // cláusulas de lista sem conteúdo saem do contrato; os outros campos vazios viram uma linha para completar
 const SOME=['entregas','nao_incluido','condicao_pagamento'];
 function preencher(modelo,v){const faltam=[];let t=String(modelo||MODELO).replace(/\r/g,'');
  for(const k of SOME)if(!String(v[k]||'').trim()){const re=new RegExp('(^|\\n)CLÁUSULA[^\\n]*\\n\\{'+k+'\\}\\n*(?=\\n|$)','g');t=t.replace(re,'$1').replace(new RegExp('\\n\\{'+k+'\\}(?=\\n)','g'),'');}
  t=t.replace(/\{([a-z_]+)\}/g,(m,k)=>{const c=CAMPOS.find(x=>x[0]===k);if(!c)return m;const s=String(v[k]??'').trim();if(s)return s;if(k==='cliente_qualificacao')return '';if(!faltam.includes(c[1]))faltam.push(c[1]);return VAZIO;});
  let n=0;t=t.replace(/^CLÁUSULA \d+/gm,()=>'CLÁUSULA '+(++n)).replace(/\n{3,}/g,'\n\n').trim();return {texto:t,faltam};}
 const titulo=l=>l.length>3&&l===l.toLocaleUpperCase('pt-BR')&&/[A-ZÀ-Ú]{3}/.test(l)&&!/^[-_]/.test(l);
 // o mesmo corpo serve para o PDF do escritório e para a página em que o cliente lê e aceita ("base" isola os estilos dentro da página)
 const css=(b='')=>b+'.t{display:flex;align-items:center;gap:14px;padding-bottom:10px;border-bottom:2px solid #ff7a1a}'+b+'.t img{max-height:52px;max-width:150px;object-fit:contain}'+b+'.t b{font-size:14pt;color:#0f1f33}'+b+'h1{font-size:14pt;text-align:center;margin:20px 0 16px;color:#0f1f33}'+b+'h2{font-size:11pt;margin:16px 0 4px;color:#0f1f33;break-after:avoid}'+b+'p{margin:0 0 7px;text-align:justify;overflow-wrap:anywhere}'+b+'.it{margin:0 0 3px;padding-left:16px;position:relative;text-align:left}'+b+'.it:before{content:"";position:absolute;left:3px;top:8px;width:5px;height:5px;background:#ff7a1a;border-radius:1px}'+b+'.as{display:grid;grid-template-columns:1fr 1fr;gap:46px 40px;margin-top:64px;break-inside:avoid}'+b+'.as div{border-top:1px solid #14202e;padding-top:5px;text-align:center;font-size:10.5pt}'+b+'.as small{display:block;color:#5b6b80}'
  +b+'.ac{margin-top:26px;padding:14px 18px;border:1.5px solid #16a34a;border-radius:10px;break-inside:avoid;font-size:10pt}'+b+'.ac b.tt{display:block;margin-bottom:8px;font-size:11.5pt;color:#166534}'+b+'.ac dl{display:grid;grid-template-columns:130px 1fr;gap:3px 12px;margin:0}'+b+'.ac dt{color:#5b6b80}'+b+'.ac dd{margin:0;font-weight:600;overflow-wrap:anywhere}'+b+'.ac p{margin:9px 0 0;font-size:8.5pt;color:#5b6b80;text-align:left}';
 const cpfTxt=v=>String(v||'').replace(/\D/g,'').replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/,'$1.$2.$3-$4');
 function cpfOk(v){const d=String(v||'').replace(/\D/g,'');if(!/^\d{11}$/.test(d)||/^(\d)\1+$/.test(d))return false;for(const n of [9,10]){let s=0;for(let i=0;i<n;i++)s+=Number(d[i])*(n+1-i);if((s*10)%11%10!==Number(d[n]))return false;}return true;}
 // impressão digital do texto: diz se o que o cliente aceitou é exatamente este contrato
 async function codigo(texto){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(texto||'').replace(/\r/g,'').trim()));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');}
 const textoAceite=(hash,cpf,obs)=>'Contrato aceito [ct:'+hash+'|'+String(cpf).replace(/\D/g,'')+']'+(obs?'\n'+obs:'');
 function lerAceite(t){const m=/\[ct:([0-9a-f]{64})\|(\d{11})\]/.exec(String(t||''));return m?{hash:m[1],cpf:m[2],obs:String(t).split('\n').slice(1).join('\n').trim()}:null;}
 function comprovante(a,e){const q=new Date(a.em),dt=Number.isNaN(q.getTime())?'':q.toLocaleDateString('pt-BR')+' às '+q.toLocaleTimeString('pt-BR');
  return '<div class="ac"><b class="tt">✓ Comprovante de aceite eletrônico</b><dl><dt>Aceito por</dt><dd>'+e(a.nome)+'</dd><dt>CPF</dt><dd>'+e(cpfTxt(a.cpf))+'</dd><dt>Data e hora</dt><dd>'+e(dt)+(a.local?' (hora deste aparelho)':'')+'</dd>'+(a.disp?'<dt>Aparelho</dt><dd>'+e(a.disp)+'</dd>':'')+'<dt>Código do texto</dt><dd>'+e(a.hash)+'</dd></dl><p>O contratante leu o contrato em link próprio, enviado pelo escritório, declarou concordar com todas as cláusulas e admitiu este aceite eletrônico como válido. O código (SHA-256) identifica o texto exato que foi aceito. Este aceite não usa certificado digital ICP-Brasil.</p></div>';}
 function corpo(texto,x,C){const e=C.esc,L=String(texto||'').split(/\n/),logo=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.logo||'')?x.logo:'';let h='',i=0;
  for(const l0 of L){const l=l0.trim();if(!l)continue;if(i++===0&&titulo(l)){h+='<h1>'+e(l)+'</h1>';continue;}h+=titulo(l)?'<h2>'+e(l)+'</h2>':/^- /.test(l)?'<p class="it">'+e(l.slice(2))+'</p>':'<p>'+e(l)+'</p>';}
  return '<div class="t">'+(logo?'<img src="'+logo+'" alt="">':'')+'<b>'+e(x.escritorio||'')+'</b></div>'+h
   +(x.aceite?comprovante(x.aceite,e):x.semAssinatura?'':'<div class="as"><div>'+e(x.cliente||'Contratante')+'<small>Contratante</small></div><div>'+e(x.escritorio||'Contratada')+'<small>Contratada'+(x.responsavel?' · '+e(x.responsavel):'')+'</small></div><div>&nbsp;<small>Testemunha · CPF</small></div><div>&nbsp;<small>Testemunha · CPF</small></div></div>');}
 const html=(texto,x,C)=>'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contrato — '+C.esc(x.titulo||'')+'</title><style>@page{size:A4;margin:18mm 18mm 16mm}body{margin:0;font:11.5pt/1.55 "Segoe UI",Arial,sans-serif;color:#14202e}'+css()+'</style></head><body>'+corpo(texto,x,C)+'</body></html>';
 function tela(root){const C=()=>root.LBOOfficeDocuments;
  function contexto(rec,ctx){const I=root.__ESC_INTERNO,O=I?.OFFICE,R=O?.company?.recibo||{},co=ctx.company?.contato||{},cl=(O?.clients||[]).find(c=>String(c.id)===String(rec.clientId))||(ctx.clients||[]).find(c=>c.id===rec.clientId)||{};
   return {cliente:cl,projeto:(ctx.projects||[]).find(p=>p.id===rec.projectId),escritorio:{nome:ctx.company?.name,documento:co.documento||'',endereco:[co.endereco,co.cidade].filter(Boolean).join(', '),cidade:co.cidade||'',responsavel:R.responsavel||''},extenso:root.lboFinRel?.extenso};}
  function abrir(rec,ctx,opts={}){if(!rec?.id)return alert('Salve a proposta antes.');if(rec.status!=='Aprovada')return alert('O contrato é feito a partir da proposta aprovada.');if(ctx.gerencia===false)return alert('Só o Proprietário ou o Gestor gera o contrato.');
   const e=C().esc,x=contexto(rec,ctx),base=()=>preencher(ctx.contractTemplate||MODELO,dados(rec,x,C())),d=document.createElement('dialog');d.className='lbo-ui-modal rc-dlg ct-dlg';document.body.append(d);let ini=rec.contract?.texto?{texto:rec.contract.texto,faltam:[]}:base(),sujo=!rec.contract?.texto,modo='contrato',mudou=false,modelo='';
   const meta=()=>({titulo:rec.title,logo:ctx.company?.logoData,escritorio:x.escritorio.nome,responsavel:x.escritorio.responsavel,cliente:x.cliente.name||rec.newClient?.name}),aceito=t=>rec.contract?.aceite&&rec.contract.texto===t?rec.contract.aceite:null,T=()=>d.querySelector('textarea'),aviso=(t,erro)=>{const m=d.querySelector('[data-m]');m.textContent=t||'';m.classList.toggle('erro',!!erro);};
   const nome=ext=>('Contrato '+(meta().cliente||rec.title||'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w .-]+/g,' ').replace(/\s+/g,' ').trim().slice(0,90)+ext;
   function salvar(texto,mais){const c=rec.contract||{},igual=c.texto===texto;if(!igual&&c.aceite&&!confirm('Este contrato já foi aceito por '+c.aceite.nome+' em '+new Date(c.aceite.em).toLocaleDateString('pt-BR')+'.\n\nSe o texto mudar, o aceite deixa de valer e o cliente precisa aceitar de novo. Salvar o texto novo?'))throw Error('Nada foi alterado: o contrato aceito continua guardado.');
    rec=root.projDocumentsStore({action:'save',scope:ctx.scope,id:rec.id,revision:rec.revision,document:{...rec,contract:texto?{texto,em:igual&&c.em||new Date().toISOString(),...(c.online?{online:true}:{}),...(igual&&c.aceite?{aceite:c.aceite}:{}),...mais}:undefined}});mudou=true;sujo=false;}
   function falta(t){const n=(t.match(/_{6,}/g)||[]).length;return n?n+' campo(s) para completar (linhas ____). '+(ini.faltam.length?'Falta: '+ini.faltam.join(', ')+'. Complete no cadastro do cliente e em Financeiro › Dados financeiros do escritório, ou escreva direto no texto.':''):'';}
   function desenhar(){const m=modo==='modelo';d.innerHTML='<div class="rc-cab"><div><h2>'+(m?'Modelo de contrato do escritório':'Contrato')+'</h2><p>'+(m?'Vale para os próximos contratos. Os campos entre chaves são preenchidos sozinhos com os dados da proposta.':e(rec.title)+' · '+C().money(rec.priceCents)+(rec.contract?.em?' · salvo em '+new Date(rec.contract.em).toLocaleDateString('pt-BR'):' · preenchido com os dados da proposta')+(rec.contract?.aceite?' · ✓ aceito por '+e(rec.contract.aceite.nome):rec.contract?.online?' · aguardando o aceite do cliente':''))+'</p></div><button type="button" class="rc-x" data-x aria-label="Fechar">×</button></div>'
     +(m?'<div class="ct-campos">'+CAMPOS.map(c=>'<button type="button" data-campo="{'+c[0]+'}" title="Colocar no texto">'+e(c[1])+'</button>').join('')+'</div>':'<p class="ct-nota" data-falta></p>')
     +'<div class="ct-corpo"><textarea data-lbo-ui-only spellcheck="true" maxlength="40000" aria-label="Texto"></textarea>'+(m?'':'<iframe title="Prévia do contrato" sandbox="allow-same-origin"></iframe>')+'</div><p class="ct-msg" data-m></p>'
     +'<p class="ct-legal">'+(m||!ctx.contractTemplate?'O modelo que vem com o LBO é um ponto de partida. Peça a um advogado para revisar antes de usar.':'Confira os dados antes de assinar.')+'</p><div class="rc-pe">'
     +(m?'<button type="button" data-padrao>Voltar ao modelo do LBO</button><i></i><button type="button" data-volta>Cancelar</button><button type="button" class="rc-pri" data-salva-modelo>Salvar modelo</button>'
      :'<button type="button" data-modelo>Editar modelo</button><button type="button" data-refaz>Preencher de novo</button><i></i><button type="button" data-word>Word</button><button type="button" data-assinar>Assinar PDF</button><button type="button" data-pdf>Gerar PDF</button><button type="button" data-online>Aceite pelo celular</button><button type="button" class="rc-pri" data-salva>Salvar</button>')+'</div>';
    T().value=m?modelo:ini.texto;if(!m){previa();T().oninput=()=>{sujo=true;clearTimeout(previa.t);previa.t=setTimeout(previa,250);};}}
   function previa(){const f=d.querySelector('iframe');if(!f)return;f.srcdoc=html(T().value,{...meta(),aceite:aceito(T().value.trim())},C()).replace('</head>','<style>html{background:#dfe5ec}body{background:#fff;max-width:720px;margin:14px auto!important;padding:34px 40px}</style></head>');const p=d.querySelector('[data-falta]');p.textContent=falta(T().value);p.hidden=!p.textContent;}
   d.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const tem=k=>b.hasAttribute(k);try{
     if(tem('data-x')){if(modo==='contrato'&&sujo&&rec.contract?.texto&&!confirm('Fechar sem salvar as alterações do contrato?'))return;return d.close();}
     if(tem('data-campo')){const t=T(),i=t.selectionStart;t.setRangeText(b.dataset.campo,i,t.selectionEnd,'end');return t.focus();}
     if(tem('data-modelo')){ini={...ini,texto:T().value};modelo=ctx.contractTemplate||MODELO;modo='modelo';return desenhar();}
     if(tem('data-padrao')){if(confirm('Trocar o texto pelo modelo que vem com o LBO?'))T().value=MODELO;return;}
     if(tem('data-volta')){modo='contrato';return desenhar();}
     if(tem('data-salva-modelo')){const t=T().value.trim();ctx={...ctx,contractTemplate:root.projDocumentsStore({action:'saveContractTemplate',scope:ctx.scope,text:t===MODELO.trim()?'':t})||null};modo='contrato';if(!rec.contract?.texto||confirm('Modelo salvo. Preencher este contrato de novo com o modelo novo?\n\nAs mudanças feitas à mão neste contrato serão trocadas.')){ini=base();sujo=true;}desenhar();return aviso('Modelo do escritório salvo.');}
     if(tem('data-refaz')){if(!confirm('Preencher de novo com o modelo e os dados atuais da proposta?\n\nAs mudanças feitas à mão neste contrato serão trocadas.'))return;ini=base();sujo=true;return desenhar();}
     const t=T().value.trim();if(!t)throw Error('O contrato está vazio.');
     if(tem('data-salva')){salvar(t);ini={...ini,texto:t};return aviso('Contrato salvo na proposta.');}
     if(tem('data-word')){if(typeof root.zipStored!=='function')throw Error('Gerador de arquivos do LBO indisponível. Abra pelo aplicativo.');const bytes=root.zipStored(C().docx({kind:'contrato',title:t.split('\n')[0],contrato:t.split('\n').slice(1).join('\n'),cliente:meta().cliente||'',responsavel:meta().responsavel||''},ctx)),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})),a=document.createElement('a');a.href=url;a.download=nome('.docx');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);return aviso('Word gerado: '+a.download);}
     if(/_{6,}/.test(t)&&!confirm('Ainda há campos para completar (linhas ____). Continuar assim mesmo?'))return;
     if(tem('data-pdf')){if(sujo)salvar(t);ini={...ini,texto:t};await root.lboImprimir(html(t,{...meta(),aceite:aceito(t)},C()),{titulo:'Contrato · '+(meta().cliente||rec.title),fileName:nome('.pdf').replace(/ /g,'_')});return;}
     if(tem('data-online')){if(!root.lboContratoOnline)throw Error('O aceite pelo celular ainda está carregando. Tente de novo.');if(sujo||rec.contract?.texto!==t)salvar(t);ini={...ini,texto:t};desenhar();
      return root.lboContratoOnline({rec,meta:meta(),texto:t,fone:x.cliente.phone||rec.newClient?.phone||'',email:x.cliente.email||rec.newClient?.email||'',guardar:mais=>{salvar(t,mais);desenhar();return rec;}});}
     if(tem('data-assinar')){if(!confirm('O Assinar PDF usa um arquivo do computador.\n\nSe ainda não salvou o PDF: cancele, clique em Gerar PDF e depois em Salvar PDF.\n\nAbrir o Assinar PDF agora?'))return;d.close();root.lboOpenDigitalIdentity?.();}
    }catch(er){aviso(er.message||String(er),true);}});
   d.addEventListener('cancel',ev=>{if(modo==='modelo'){ev.preventDefault();modo='contrato';desenhar();}else if(sujo&&rec.contract?.texto&&!confirm('Fechar sem salvar as alterações do contrato?'))ev.preventDefault();});
   d.addEventListener('close',()=>{d.remove();if(mudou)opts.onSaved?.(rec);});desenhar();d.showModal();}
  root.lboContratoAbrir=abrir;}
 return {MODELO,CAMPOS,dados,preencher,html,corpo,css,titulo,cpfOk,cpfTxt,codigo,textoAceite,lerAceite,tela};
});
