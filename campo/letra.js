/* V29.14.1 — Tamanho da letra no LBO no Celular: Pequena, Normal, Grande ou Muito grande, guardado neste aparelho (botão "Aa" no topo).
   Só a letra cresce: cada tamanho em px dos estilos da página vira calc(px × var(--lt)). Vale também para os estilos que os módulos criam depois.
   As plantas e as fotos não mudam. Com o tamanho Normal nada é tocado. */
(function(){'use strict';
 const CH='lboLetraCel',TAM=[[.92,'Pequena'],[1,'Normal'],[1.14,'Grande'],[1.28,'Muito grande']],feitas=new WeakSet();let ligado=false;
 const ler=()=>{let v=1;try{v=Number(localStorage.getItem(CH))||1;}catch(e){}return TAM.some(t=>t[0]===v)?v:1;};
 function regra(r){if(r.cssRules&&!r.style){for(const x of r.cssRules)regra(x);return;}const s=r.style;if(!s)return;const f=s.fontSize,m=/^([\d.]+)px$/.exec(f||'');if(m)s.setProperty('font-size','calc('+m[1]+'px * var(--lt, 1))',s.getPropertyPriority('font-size'));if(r.cssRules)for(const x of r.cssRules)regra(x);}
 function folhas(){for(const f of document.styleSheets){if(feitas.has(f))continue;let l;try{l=f.cssRules;}catch(e){feitas.add(f);continue;}if(!l||!l.length)continue;feitas.add(f);for(const r of l)regra(r);}}
 function aplicar(){const v=ler();if(v!==1&&!ligado){ligado=true;folhas();new MutationObserver(l=>{if(l.some(m=>[...m.addedNodes].some(n=>n.nodeName==='STYLE')))folhas();}).observe(document.documentElement,{childList:true,subtree:true});}document.documentElement.style.setProperty('--lt',v);}
 function abrir(){document.querySelector('.lt-dlg')?.remove();const d=document.createElement('div');d.className='lt-dlg';d.style.cssText='position:fixed;inset:0;z-index:40;background:#0008;display:flex;align-items:flex-end';
  const tela=()=>{const v=ler();d.innerHTML='<div role="dialog" aria-label="Tamanho da letra" style="width:100%;background:var(--card);border-radius:18px 18px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))"><h2 style="margin:0 0 4px">Tamanho da letra</h2><p class="m" style="margin:0 0 12px">Vale para todas as telas, só neste celular.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'+TAM.map(([t,n])=>'<button type="button" data-lt="'+t+'" aria-pressed="'+(t===v)+'" style="display:flex;align-items:center;justify-content:center;gap:9px;min-height:54px;border-radius:12px;border:2px solid '+(t===v?'#f97316':'var(--bd)')+';background:none;color:var(--fg);font-family:inherit;font-size:15px;font-weight:600"><i style="font-style:normal;font-weight:800;font-size:'+Math.round(19*t)+'px">A</i>'+n+'</button>').join('')+'</div><button type="button" class="p sec" data-lt-x style="margin-top:12px">Fechar</button></div>';};
  tela();document.body.append(d);d.onclick=e=>{const b=e.target.closest('button');if(b?.dataset.lt){try{localStorage.setItem(CH,b.dataset.lt);}catch(x){}aplicar();return tela();}if(e.target===d||b)d.remove();};}
 document.addEventListener('click',e=>{if(e.target.closest?.('#letra'))abrir();});
 window.lboLetraCel={ler,aplicar,abrir};aplicar();
})();
