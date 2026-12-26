/* V28.4 — Gerador de QR Code (sem internet, sem bibliotecas). Modo byte (UTF-8), correção M, versões 1 a 40.
   Baseado no algoritmo de referência de Project Nayuki (MIT). Uso: lboQR.svg('https://…',{cor:'#000'}) → texto SVG. */
(function(root){'use strict';
 const ECC={L:[1,[-1,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],[-1,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25]],
  M:[0,[-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28],[-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49]],
  Q:[3,[-1,13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30],[-1,1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68]],
  H:[2,[-1,17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30],[-1,1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81]]};
 const bit=(x,i)=>((x>>>i)&1)!==0;
 function rawModules(v){let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;}
 const dataCodewords=(v,e)=>Math.floor(rawModules(v)/8)-ECC[e][1][v]*ECC[e][2][v];
 function mul(x,y){let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z&255;}
 function divisor(n){const r=new Array(n).fill(0);r[n-1]=1;let root=1;for(let i=0;i<n;i++){for(let j=0;j<n;j++){r[j]=mul(r[j],root);if(j+1<n)r[j]^=r[j+1];}root=mul(root,2);}return r;}
 function remainder(data,div){const r=div.map(()=>0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>r[i]^=mul(c,f));}return r;}
 function alignPos(v,size){if(v===1)return [];const n=Math.floor(v/7)+2,step=v===32?26:Math.ceil((v*4+4)/(n*2-2))*2,r=[6];for(let p=size-7;r.length<n;p-=step)r.splice(1,0,p);return r;}
 function encode(text,ecl='M'){
  const bytes=[...new TextEncoder().encode(String(text))];let v=1;
  for(;v<=40;v++){const cc=v<=9?8:16;if(4+cc+bytes.length*8<=dataCodewords(v,ecl)*8)break;}
  if(v>40)throw Error('Texto longo demais para o QR Code.');
  const bits=[],put=(val,n)=>{for(let i=n-1;i>=0;i--)bits.push((val>>>i)&1);};
  put(4,4);put(bytes.length,v<=9?8:16);bytes.forEach(b=>put(b,8));
  const cap=dataCodewords(v,ecl)*8;put(0,Math.min(4,cap-bits.length));put(0,(8-bits.length%8)%8);
  for(let p=0xEC;bits.length<cap;p^=0xEC^0x11)put(p,8);
  const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a<<1|b,0));
  // blocos com correção de erro e intercalação
  const nb=ECC[ecl][2][v],el=ECC[ecl][1][v],raw=Math.floor(rawModules(v)/8),ns=nb-raw%nb,sl=Math.floor(raw/nb),div=divisor(el),blocks=[];
  for(let i=0,k=0;i<nb;i++){const dat=data.slice(k,k+sl-el+(i<ns?0:1));k+=dat.length;const ecc=remainder(dat,div);if(i<ns)dat.push(0);blocks.push(dat.concat(ecc));}
  const all=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==sl-el||j>=ns)all.push(b[i]);});
  // matriz
  const size=v*4+17,mod=[...Array(size)].map(()=>Array(size).fill(false)),fun=[...Array(size)].map(()=>Array(size).fill(false));
  const set=(x,y,d)=>{mod[y][x]=d;fun[y][x]=true;};
  for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
  for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),x=cx+dx,y=cy+dy;if(x>=0&&x<size&&y>=0&&y<size)set(x,y,d!==2&&d!==4);}
  const ap=alignPos(v,size);for(let i=0;i<ap.length;i++)for(let j=0;j<ap.length;j++){if((i===0&&j===0)||(i===0&&j===ap.length-1)||(i===ap.length-1&&j===0))continue;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(ap[i]+dx,ap[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}
  const formato=mask=>{const d=ECC[ecl][0]<<3|mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=(d<<10|r)^0x5412;
   for(let i=0;i<=5;i++)set(8,i,bit(b,i));set(8,7,bit(b,6));set(8,8,bit(b,7));set(7,8,bit(b,8));for(let i=9;i<15;i++)set(14-i,8,bit(b,i));
   for(let i=0;i<8;i++)set(size-1-i,8,bit(b,i));for(let i=8;i<15;i++)set(8,size-15+i,bit(b,i));set(8,size-8,true);};
  formato(0);
  if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=v<<12|r;for(let i=0;i<18;i++){const a=size-11+i%3,c=Math.floor(i/3);set(a,c,bit(b,i));set(c,a,bit(b,i));}}
  let i=0;for(let right=size-1;right>=1;right-=2){if(right===6)right=5;for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)===0,y=up?size-1-vert:vert;
   if(!fun[y][x]&&i<all.length*8){mod[y][x]=bit(all[i>>>3],7-(i&7));i++;}}}
  const M=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
  const aplicar=m=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!fun[y][x]&&M[m](x,y))mod[y][x]=!mod[y][x];};
  // escolhe a máscara de menor penalidade (sequências, blocos 2x2 e equilíbrio claro/escuro)
  const pen=()=>{let p=0,esc=0;for(let a=0;a<2;a++)for(let k=0;k<size;k++){let run=1;for(let t=1;t<size;t++){const c=a?mod[t][k]:mod[k][t],pr=a?mod[t-1][k]:mod[k][t-1];if(c===pr){run++;if(run===5)p+=3;else if(run>5)p++;}else run=1;}}
   for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const c=mod[y][x];if(c===mod[y][x+1]&&c===mod[y+1][x]&&c===mod[y+1][x+1])p+=3;}
   for(const r of mod)for(const c of r)if(c)esc++;return p+Math.floor(Math.abs(esc*20-size*size*10)/(size*size))*10;};
  let melhor=0,menor=Infinity;for(let m=0;m<8;m++){aplicar(m);formato(m);const q=pen();if(q<menor){menor=q;melhor=m;}aplicar(m);}
  aplicar(melhor);formato(melhor);return {size,modules:mod,version:v};}
 function svg(text,o={}){const q=encode(text,o.ecc||'M'),b=o.borda??4,n=q.size+b*2;let d='';
  for(let y=0;y<q.size;y++)for(let x=0;x<q.size;x++)if(q.modules[y][x])d+='M'+(x+b)+','+(y+b)+'h1v1h-1z';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges"'+(o.tamanho?' width="'+o.tamanho+'" height="'+o.tamanho+'"':'')+'><rect width="100%" height="100%" fill="'+(o.fundo||'#fff')+'"/><path d="'+d+'" fill="'+(o.cor||'#000')+'"/></svg>';}
 const api={encode,svg};root.lboQR=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
