/* V29.9.0 — Diário por voz: a pessoa fala e o texto vai para os campos do Diário do dia. Um microfone em cada campo e o "Falar o diário", que troca de
   campo quando ouve "serviços", "ocorrências", "segurança"… no começo de uma frase ou "campo …" em qualquer ponto, e marca o tempo ("tempo nublado").
   Quem transforma a voz em texto é o próprio celular (Google no Android, Apple no iPhone); o LBO não grava nem guarda o áudio. */
(function(){'use strict';
 if(window.lboVoz)return;const SR=window.SpeechRecognition||window.webkitSpeechRecognition,nativo=()=>typeof window.LboNativo?.ditar==='function';
 const N=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 // N() mantém o tamanho do texto (só tira acentos já compostos), então as posições valem no texto original
 const CAMPOS=[['services','servicos?(?: executados?| do dia)?'],['occurrences','ocorrencias?'],['safety','seguranca(?: do trabalho)?'],['materials','materia(?:l|is)(?: recebidos?)?'],['equipment','equipamentos?'],['visitors','visitas?|visitantes?'],['observations','observacao|observacoes']],TODOS=CAMPOS.map(x=>'(?:'+x[1]+')').join('|');
 const campoDe=t=>CAMPOS.find(([,r])=>new RegExp('^(?:'+r+')$').test(t))?.[0];
 const TEMPO=[['Chuva intensa',/chuva (?:forte|intensa)|tempestade|temporal/],['Chuvoso',/chuv/],['Parcialmente nublado',/parcialmente nublado|sol (?:com|entre) nuvens/],['Nublado',/nublado|encoberto/],['Ensolarado',/sol\b|ensolarado|bom|limpo|aberto/]];
 const arruma=t=>{t=t.replace(/\s+/g,' ').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g,'').replace(/\s+([,.;:])/g,'$1');return t?t[0].toUpperCase()+t.slice(1):'';};
 // frases: o que veio entre pausas. Devolve {campos:{k:texto},tempo,cond,ultimo}
 function separar(frases,ini){const out={},r={campos:out,tempo:'',cond:'',ultimo:ini||'services'};let k=r.ultimo;const poe=t=>{t=arruma(t);if(t)out[k]=(out[k]?out[k].replace(/[.\s]*$/,'. '):'')+t;};
  for(let f of (Array.isArray(frases)?frases:[frases])){f=String(f||'').normalize('NFC').trim();if(!f)continue;let n=N(f);
   // "tempo nublado", "o tempo está chuvoso"
   const tm=/(?:^|[\s,.;])(?:o )?(?:tempo|clima|dia) (?:esta |estava |ficou |foi |amanheceu |com |de )?((?:parcialmente )?(?:ensolarado|nublado|encoberto|chuvoso|limpo|aberto|bom|sol(?: (?:com|entre) nuvens)?|chuva(?: (?:forte|intensa|fraca))?|tempestade|temporal))(?=$|[\s,.;])/.exec(n);
   if(tm){r.tempo=TEMPO.find(([,x])=>x.test(tm[1]))?.[0]||'';f=f.slice(0,tm.index)+' '+f.slice(tm.index+tm[0].length);n=N(f);}
   const im=/(?:^|\s)(?:dia |tempo )?(impraticavel|praticavel)(?=$|[\s,.;])/.exec(n);if(im){r.cond=im[1];f=f.slice(0,im.index)+' '+f.slice(im.index+im[0].length);n=N(f);}
   // mudança de campo: "campo ocorrências" em qualquer lugar; a palavra sozinha só no começo da frase (ou depois de ponto) — "o serviço de pintura" não muda
   const re=new RegExp('(?:(?:^|[.;]\\s*)(?:(?:em|nos?|nas?|os?|as?|agora|proximo|proxima) )?(?:campo (?:de |das? |dos? )?)?|\\s(?:campo|item|topico) (?:de |das? |dos? )?)('+TODOS+')(?=$|[\\s,.;:])','g');let p=0,m;
   while((m=re.exec(n))){poe(f.slice(p,m.index));k=campoDe(m[1])||k;p=m.index+m[0].length;}poe(f.slice(p));}
  r.ultimo=k;return r;}
 // ---------- colocar no diário ----------
 let volta=null;
 function aplicar(r){const T=[...app.querySelectorAll('.rdo-c [data-k]')];if(!T.length)return;volta={t:Object.fromEntries(T.map(t=>[t.dataset.k,t.value])),tempo:app.querySelector('[data-t].on')?.dataset.t||'',cond:app.querySelector('[data-c].on')?.dataset.c||''};
  for(const t of T){const x=r.campos[t.dataset.k];if(!x)continue;t.value=(t.value.trim()?t.value.trim().replace(/[.\s]*$/,'. '):'')+x;t.value=t.value.slice(0,3000);t.classList.add('vz-n');setTimeout(()=>t.classList.remove('vz-n'),2500);}
  if(r.tempo){const b=[...app.querySelectorAll('[data-t]')].find(x=>x.dataset.t===r.tempo);if(b&&!b.classList.contains('on'))b.click();}if(r.cond)[...app.querySelectorAll('[data-c]')].find(x=>x.dataset.c===r.cond)?.click();T[0].dispatchEvent(new Event('input',{bubbles:true}));}
 function desfazer(){if(!volta)return;for(const t of app.querySelectorAll('.rdo-c [data-k]'))t.value=volta.t[t.dataset.k]??t.value;const at=app.querySelector('[data-t].on')?.dataset.t||'';if(at!==volta.tempo)[...app.querySelectorAll('[data-t]')].find(x=>x.dataset.t===(volta.tempo||at))?.click();if(volta.cond)[...app.querySelectorAll('[data-c]')].find(x=>x.dataset.c===volta.cond)?.click();volta=null;app.querySelector('.rdo-c [data-k]').dispatchEvent(new Event('input',{bubbles:true}));}
 // ---------- ouvir ----------
 let on=null;
 const ERRO={'not-allowed':'O celular não liberou o microfone. Libere nas configurações do navegador e tente de novo.','service-not-allowed':'O celular não liberou o reconhecimento de voz. No iPhone, ligue Ajustes › Geral › Teclado › Ditado.','network':'Sem internet para transformar a voz em texto.','audio-capture':'Microfone não encontrado.','language-not-supported':'O reconhecimento de voz em português não está instalado neste celular.'};
 // aoOuvir(frasesProntas, parcial); aoFim(frases, erro)
 function ouvir(aoOuvir,aoFim){parar();const eu={fr:[],vivo:true,erro:''};on=eu;const fim=()=>{if(on===eu)on=null;eu.vivo=false;clearTimeout(eu.t);aoFim(eu.fr,eu.erro);};eu.fim=fim;
  if(nativo()){window.lboDitado=(t,erro)=>{if(on!==eu)return;if(t)eu.fr.push(t);if(erro)eu.erro=erro;fim();};try{window.LboNativo.ditar();}catch(e){eu.erro='Não foi possível abrir o ditado.';fim();}return;}
  let vazias=0;const roda=()=>{const r=new SR();eu.r=r;r.lang='pt-BR';r.continuous=true;r.interimResults=true;let ate=0;r.onresult=e=>{let par='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript.trim();if(e.results[i].isFinal){if(i>=ate){ate=i+1;
        // o Chrome do Android repete a frase inteira a cada pausa: troca a anterior em vez de somar
        const a=eu.fr.at(-1);if(a&&t.toLowerCase().startsWith(a.toLowerCase()))eu.fr[eu.fr.length-1]=t;else if(t&&a!==t)eu.fr.push(t);vazias=0;}}else par+=(par?' ':'')+t;}aoOuvir(eu.fr,par);};
    r.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;eu.erro=ERRO[e.error]||'O reconhecimento de voz falhou ('+e.error+').';eu.parou=true;};
    // o navegador encerra sozinho depois de um silêncio: continua até a pessoa tocar em Parar (no máximo 5 minutos)
    r.onend=()=>{if(!eu.vivo)return;if(eu.parou||++vazias>4||document.hidden)return fim();try{roda();}catch(e){fim();}};r.start();};
  try{roda();}catch(e){eu.erro='Não foi possível ligar o microfone.';fim();}eu.t=setTimeout(parar,5*60000);}
 function parar(){const eu=on;if(!eu)return;eu.parou=true;if(eu.r){try{eu.r.stop();}catch(e){}setTimeout(()=>{if(eu.vivo)eu.fim();},1500);}else eu.fim?.();}
 // ---------- tela ----------
 const MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
 function ligar(){const c=app.querySelector('.rdo-c');if(!c||c.querySelector('.vz'))return;const tem=nativo()||SR,app_=!!document.querySelector('meta[name="lbo-app"]');const b=document.createElement('div');b.className='vz';
  if(!tem){b.innerHTML='<p>'+(app_?'🎤 Baixe a versão nova do app para falar o diário.':'🎤 Para ditar, toque no campo e use o microfone do teclado.')+'</p>';c.querySelector('h2').after(b);return;}
  const INI='<button type="button" class="vz-b">'+MIC+'<span><b>Falar o diário</b><small>Ex.: “Serviços. Assentamento de piso no térreo. Ocorrências. Faltou energia à tarde. Tempo nublado.”</small></span></button><div class="vz-t" hidden></div>';b.innerHTML=INI;c.querySelector('h2').after(b);
  const cx=t=>{const e=b.querySelector('.vz-t');e.hidden=!t;e.innerHTML=t||'';},btn=()=>b.querySelector('.vz-b'),estado=v=>{btn().classList.toggle('on',v);btn().querySelector('b').textContent=v?'Ouvindo… toque para parar':'Falar o diário';};
  btn().onclick=()=>{if(on)return parar();cx('<i>Pode falar.</i>');if(!nativo())estado(true);ouvir((fr,par)=>cx(esc(fr.join('. '))+(par?' <i>'+esc(par)+'</i>':'')),(fr,erro)=>{if(!b.isConnected)return;estado(false);if(!fr.length){cx(erro?msg('e',erro):'<i>Não ouvi nada. Tente de novo mais perto do microfone.</i>');return;}const r=separar(fr);aplicar(r);const n=Object.keys(r.campos).length+(r.tempo?1:0)+(r.cond?1:0);cx((erro?msg('e',erro):'')+'✓ '+n+' campo'+(n===1?'':'s')+' preenchido'+(n===1?'':'s')+'. Confira antes de enviar. <button type="button" class="vz-d">Desfazer</button>');b.querySelector('.vz-d').onclick=()=>{desfazer();cx('');};});};
  c.querySelectorAll('textarea[data-k]').forEach(t=>{const w=document.createElement('button');w.type='button';w.className='vz-m';w.setAttribute('aria-label','Falar este campo');w.innerHTML=MIC;const l=t.previousElementSibling;(l?.tagName==='LABEL'?l:t).append?.(w);w.onclick=e=>{e.preventDefault();if(on){const meu=w.classList.contains('on');parar();if(meu)return;}w.classList.add('on');const antes=t.value.trim();ouvir((fr,par)=>{t.value=(antes?antes.replace(/[.\s]*$/,'. '):'')+arruma(fr.concat(par||[]).join('. '));},(fr,erro)=>{w.classList.remove('on');const x=arruma(fr.map(arruma).join('. '));t.value=((antes?antes.replace(/[.\s]*$/,x?'. ':antes.slice(-1)==='.'?'.':''):'')+x).slice(0,3000)||antes;if(erro)alert(erro);t.dispatchEvent(new Event('input',{bubbles:true}));});};});}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!nativo())parar();});new MutationObserver(()=>{if(on&&!app.querySelector('.rdo-c'))parar();}).observe(app,{childList:true});
 const s=document.createElement('style');s.textContent=`.vz{margin:10px 0 14px}.vz p{margin:0;font-size:13.5px;color:var(--mut)}.vz-b{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:14px;border:1px solid #f9731688;border-radius:14px;background:#f9731618;color:var(--fg);font:inherit}.vz-b svg{flex:none;width:30px;height:30px}.vz svg,.vz-m svg{fill:none;stroke:#f97316;stroke-width:1.9;stroke-linecap:round}.vz-b b,.vz-b small{display:block}.vz-b small{color:var(--mut);font-size:12.5px;line-height:1.4;margin-top:2px}
.vz-b.on{background:#f97316;border-color:#f97316}.vz-b.on svg{stroke:#fff;animation:vz 1.1s infinite}.vz-b.on b{color:#fff}.vz-b.on small{display:none}@keyframes vz{50%{opacity:.35}}.vz-t{margin-top:8px;padding:10px 12px;border-radius:11px;border:1px solid var(--bd);font-size:14px}.vz-t i{color:var(--mut);font-style:normal}.vz-d{border:0;background:none;color:#fb923c;font:inherit;font-weight:700;padding:4px 6px}
.rdo-c label{position:relative}.vz-m{position:absolute;right:0;bottom:-3px;width:42px;height:34px;border:0;border-radius:10px;background:none;display:grid;place-items:center;padding:0}.vz-m svg{width:22px;height:22px}.vz-m.on{background:#f97316}.vz-m.on svg{stroke:#fff}.vz-n{outline:2px solid #22c55e}`;document.head.append(s);
 window.lboVoz={ligar,separar,aplicar,desfazer,ouvir,parar,ouvindo:()=>!!on};
})();
