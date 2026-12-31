/* V29.11.0 — Briefing do cliente: perguntas padrão por disciplina, formulário (o mesmo na página do cliente e no programa) e leitura das respostas.
   modelo = {secoes:[{id,nome,disc:[pedaços do nome da disciplina; vazio = sempre],qs:[pergunta]}]}
   pergunta = {id,t:texto,tp:tipo,ops,aj:ajuda,un:unidade,fm:formato (nome, cpf, cnpj, email, fone, cep),ob:obrigatória,outro:aceita "Outro",se:{id,v:[respostas]},off:desligada,
     esc:só o escritório responde (não vai para o cliente),td:resposta única que vale por todas, ex.: "Todos os chuveiros"}
   tipos: uma, varias, sn (Sim/Não), num, texto, longo, qtd (quantidade de cada opção). Publicado como proposta/briefing.js. */
(function(root,fab){const api=fab();if(typeof module!=='undefined'&&module.exports)module.exports=api;root.LBOBriefing=api;})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
 const NS='Não sei, quero orientação',NST='Decidir com o escritório',/* NS é o valor guardado (os briefings antigos já usam); NST é o texto que aparece */TIPOS={uma:'Escolher uma opção',varias:'Escolher várias opções',sn:'Sim ou não',qtd:'Quantidade de cada item',num:'Número',texto:'Texto curto',longo:'Texto longo',arquivo:'Fotos e documentos'};
 const MAXARQ=12;// arquivos por pergunta
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
 const q=(id,tp,t,ops,x)=>({id,tp,t,...(ops?{ops:ops.split('|')}:{}),...(x||{})}),se=(id,...v)=>({se:{id,v}}),O={outro:true};
 const MORA=se('g_uso','Casa térrea','Sobrado','Apartamento','Prédio residencial'),COM=se('g_uso','Comercial ou serviços','Galpão ou indústria');
 const PF=se('d_tipo','Pessoa física'),PJ=se('d_tipo','Empresa');
 // V29.14.0: dados para o contrato, o cadastro do cliente e a área do cliente. fm = formato conferido; sns = sem a opção "Não sei, quero orientação"
 function INFO(){return {id:'info',nome:'Informações',disc:[],qs:[
   q('d_tipo','uma','O contrato vai ficar no nome de quem?','Pessoa física|Empresa',{ob:true,sns:true}),
   q('d_nome','texto','Nome completo',null,{...PF,ob:true,fm:'nome',aj:'Como está no documento.'}),
   q('d_cpf','texto','CPF',null,{...PF,fm:'cpf',aj:'Vai no contrato.'}),
   q('d_rg','texto','RG',null,PF),
   q('d_civil','uma','Estado civil','Solteiro(a)|Casado(a)|União estável|Divorciado(a)|Viúvo(a)',{...PF,sns:true}),
   q('d_prof','texto','Profissão',null,PF),
   q('d_razao','texto','Razão social',null,{...PJ,ob:true}),
   q('d_cnpj','texto','CNPJ',null,{...PJ,fm:'cnpj'}),
   q('d_rep','texto','Quem assina pela empresa?',null,{...PJ,aj:'Nome completo.'}),
   q('d_repcpf','texto','CPF de quem assina',null,{...PJ,fm:'cpf'}),
   q('d_email','texto','E-mail',null,{ob:true,fm:'email',aj:'É com ele que você entra na área do cliente.'}),
   q('d_fone','texto','WhatsApp ou telefone',null,{ob:true,fm:'fone',aj:'Com DDD.'}),
   q('d_end','texto','Seu endereço',null,{aj:'Rua, número, complemento e bairro. Se for empresa, o da sede.'}),
   q('d_cidade','texto','Cidade e estado',null,{aj:'Ex.: João Pessoa - PB'}),
   q('d_cep','texto','CEP',null,{fm:'cep'})].map(p=>({...p,sns:true}))};}
 const EO={esc:true};
 function padrao(){return {secoes:[
  INFO(),
  {id:'geral',nome:'Sobre o projeto',disc:[],qs:[
   q('g_uso','uma','O que vai ser construído?','Casa térrea|Sobrado|Apartamento|Prédio residencial|Comercial ou serviços|Galpão ou indústria',{...O,ob:true}),
   q('g_obra','uma','É uma obra nova?','Construção nova|Reforma|Ampliação|Regularização do que já existe',{ob:true}),
   q('g_pessoas','num','Quantas pessoas vão morar?',null,{...MORA,un:'pessoas'}),
   q('g_perfil','varias','Na casa vai ter:','Crianças|Idosos|Pessoa com mobilidade reduzida|Animais de estimação',{...MORA,aj:'Marque só o que se aplica.'}),
   q('g_ativ','texto','Qual é a atividade do local?',null,{...COM,aj:'Ex.: clínica, loja de roupas, oficina.'}),
   q('g_func','num','Quantas pessoas vão usar o local por dia?',null,{...COM,un:'pessoas'}),
   q('g_piscina','sn','Vai ter piscina?'),
   q('g_etapas','sn','A obra vai ser feita em etapas?',null,{aj:'Ex.: primeiro o térreo, depois o andar de cima.'}),
   q('g_fin','sn','A obra vai ser financiada por banco?',null,{aj:'O banco pede documentos próprios. É bom sabermos antes.'}),
   q('g_invest','texto','Quanto pretende investir na obra?',null,{aj:'Um valor aproximado já ajuda a projetar dentro do que você quer gastar.'}),
   q('g_prazo','texto','Quando quer começar a obra?'),
   q('g_dec','texto','Quem vai aprovar o projeto?',null,{aj:'Nome de quem dá a palavra final.'}),
   q('g_ref','longo','Tem links do que gosta?',null,{aj:'Cole aqui links do Instagram, Pinterest ou de uma pasta sua. Fotos vão na parte “Fotos e documentos”.'})]},
  {id:'terreno',nome:'Terreno e rua',disc:[],qs:[
   q('t_end','texto','Endereço da obra',null,{aj:'Rua, número, bairro e cidade. Se preferir, cole o link do mapa.'}),
   q('t_med','texto','Medidas do terreno',null,{aj:'Ex.: 10 m de frente por 25 m de fundo.'}),
   q('t_rel','uma','Como é o terreno em relação à rua?','Plano|Sobe para os fundos|Desce para os fundos|Inclinado para o lado'),
   q('t_esg','uma','Existe rede de esgoto na rua?','Sim|Não'),
   q('t_agua','varias','De onde vem a água?','Rede da rua|Poço|Cisterna ou carro-pipa'),
   q('t_ene','uma','A energia já está ligada no terreno?','Sim|Não, mas tem poste na rua|Não tem poste na rua'),
   q('t_alaga','sn','A rua ou o terreno costuma alagar?'),
   q('t_cond','sn','Fica em condomínio com regras próprias?'),
   q('t_exist','sn','Já existe construção no terreno?'),
   q('t_docs','varias','O que você já tem?','Escritura ou matrícula|IPTU|Levantamento topográfico|Sondagem do solo|Projeto aprovado|Plantas antigas')]},
  {id:'arq',nome:'Ambientes e estilo',disc:['arquitet','interior','layout'],qs:[
   q('a_amb','qtd','Quantos de cada ambiente?','Quarto|Suíte|Closet|Banheiro social|Lavabo|Sala de estar|Sala de jantar|Cozinha|Escritório|Área de serviço|Despensa|Varanda|Área gourmet|Quarto de hóspedes|Vaga de garagem',MORA),
   q('a_ambc','longo','Quais ambientes o local precisa ter?',null,{...COM,aj:'Ex.: recepção, 3 salas, copa, 2 banheiros, depósito.'}),
   q('a_area','num','Área construída desejada',null,{un:'m²'}),
   q('a_estilo','uma','Qual estilo combina com você?','Moderno|Clássico|Rústico|Minimalista|Industrial',O),
   q('a_coz','uma','Como quer a cozinha?','Integrada com a sala|Fechada|Meio aberta, com bancada',MORA),
   q('a_cob','uma','Como quer a cobertura?','Telhado aparente|Telhado escondido (platibanda)|Laje aberta para usar'),
   q('a_pe','sn','Quer pé-direito duplo ou mais alto na sala?',null,MORA),
   q('a_gour','varias','O que quer na área gourmet?','Churrasqueira|Forno de pizza|Pia|Bancada com cooktop|Cervejeira ou freezer|Banheiro de apoio',MORA),
   q('a_prio','varias','O que é mais importante para você?','Ambientes amplos|Privacidade|Ventilação natural|Luz natural|Economia na obra|Pouca manutenção|Fachada marcante'),
   q('a_naoquer','longo','O que não quer de jeito nenhum?',null,{aj:'O que incomoda onde você está hoje?'})]},
  {id:'estr',nome:'Estrutura',disc:['estrutur','fundac','alvenaria'],qs:[
   q('s_sist','uma','Já tem preferência de estrutura?','Concreto armado|Alvenaria estrutural|Estrutura metálica|Madeira',{...O,...EO}),
   q('s_laje','uma','Tem preferência de laje?','Pré-moldada|Maciça|Nervurada',EO),
   q('s_mais','sn','Pretende construir mais um andar no futuro?'),
   q('s_vao','texto','Quer algum ambiente grande sem pilar no meio?',null,{aj:'Diga qual. Ex.: garagem, sala, salão.'}),
   q('s_carga','varias','Vai ter algo pesado sobre a laje?','Caixa-d\'água grande|Piscina ou ofurô|Jardim|Placas solares|Máquinas pesadas|Cofre ou arquivo'),
   q('s_sub','sn','Vai ter subsolo ou muro de contenção?'),
   q('s_trinca','longo','A construção atual tem trincas ou infiltração?',null,{...se('g_obra','Reforma','Ampliação','Regularização do que já existe'),aj:'Conte onde aparecem e há quanto tempo.'})]},
  {id:'quente',nome:'Banho, água quente e piscina',disc:['eletric','hidr','sanit'],qs:[
   q('b_chuv','uma','Como vai ser o chuveiro?','Chuveiro elétrico|Boiler (água quente central)|Aquecedor a gás|Sem chuveiro',{ob:true}),
   q('b_qchuv','num','Quantos chuveiros elétricos?',null,{...se('b_chuv','Chuveiro elétrico'),un:'chuveiros',td:'Todos os chuveiros'}),
   q('b_fonte','uma','Como quer aquecer a água do boiler?','Energia solar|Energia elétrica|Gás|Bomba de calor',se('b_chuv','Boiler (água quente central)')),
   q('b_pts','varias','Onde quer água quente?','Chuveiros|Pia da cozinha|Lavatórios|Banheira|Área gourmet|Lavanderia',{...se('b_chuv','Boiler (água quente central)','Aquecedor a gás'),td:'Em todos os pontos'}),
   q('b_banh','sn','Vai ter banheira ou hidromassagem?'),
   q('b_pisc','uma','Quer aquecer a piscina?','Não|Aquecedor solar|Bomba de calor|Aquecedor elétrico|Aquecedor a gás|Só deixar preparado',se('g_piscina','Sim')),
   q('b_pisx','varias','O que mais quer na piscina?','Cascata|Hidromassagem|Iluminação|Prainha|Borda infinita',se('g_piscina','Sim'))]},
  {id:'ele',nome:'Elétrica e automação',disc:['eletric'],qs:[
   q('e_auto','uma','Quer automação residencial?','Não|Sim|Só deixar a tubulação preparada'),
   q('e_autoq','varias','O que quer automatizar?','Iluminação|Cortinas e persianas|Ar-condicionado|Som ambiente|TV e home theater|Portões e fechaduras|Câmeras e alarme|Comando por voz',se('e_auto','Sim','Só deixar a tubulação preparada')),
   q('e_ar','qtd','Onde vai ter ar-condicionado?','Quartos e suítes|Sala|Cozinha|Escritório|Área gourmet|Outros ambientes',{aj:'Informe a quantidade de aparelhos.',td:'Todos os ambientes'}),
   q('e_coz','varias','O que vai ter na cozinha?','Cooktop de indução ou elétrico|Fogão ou cooktop a gás|Forno elétrico|Micro-ondas|Lava-louças|Coifa ou depurador|Freezer|Adega ou cervejeira|Triturador de alimentos|Purificador de água'),
   q('e_lav','varias','E na lavanderia?','Máquina de lavar|Secadora|Lava e seca|Passadeira a vapor'),
   q('e_carro','uma','Quer ponto para carregar carro elétrico?','Não|Sim|Só deixar preparado'),
   q('e_solar','uma','Quer energia solar?','Não|Sim|Só deixar preparado'),
   q('e_seg','varias','O que quer de segurança?','Câmeras|Alarme|Cerca elétrica|Interfone|Vídeo porteiro|Fechadura eletrônica|Portão automático'),
   q('e_rede','varias','Onde quer internet por cabo?','Sala|Quartos|Escritório|Área gourmet|Pontos de Wi-Fi no teto',{td:'Todos os ambientes'}),
   q('e_lum','varias','Que iluminação prefere?','Spots embutidos|Sanca ou perfil de LED|Trilho|Pendentes|Arandelas|Luz no jardim|Sensor de presença'),
   q('e_ger','sn','Quer gerador ou no-break?'),
   q('e_maq','longo','Quais máquinas ou equipamentos vai usar?',null,{...COM,aj:'Se souber, informe a potência ou o modelo.'}),
   q('e_lig','uma','Como é a ligação de energia hoje?','Ainda não tem|Monofásica (2 fios)|Bifásica (3 fios)|Trifásica (4 fios)',EO),
   q('e_tom','longo','Algum lugar precisa de tomada especial ou a mais?')]},
  {id:'agua',nome:'Água',disc:['hidr'],qs:[
   q('h_cx','uma','Onde prefere a caixa-d\'água?','Sobre a laje ou forro|Em torre separada|Embaixo, com bomba'),
   q('h_falta','sn','Costuma faltar água na região?'),
   q('h_cist','sn','Quer cisterna?'),
   q('h_chuva','sn','Quer aproveitar a água da chuva?'),
   q('h_press','sn','Quer pressurizador para ter mais pressão no chuveiro?'),
   q('h_vaso','uma','Que tipo de descarga prefere?','Caixa acoplada|Válvula na parede|Caixa embutida'),
   q('h_ext','varias','Onde quer torneira do lado de fora?','Jardim|Garagem|Quintal|Área gourmet|Piscina|Calçada'),
   q('h_gelad','varias','Onde mais precisa de ponto de água?','Geladeira com água na porta|Lava-louças|Filtro ou purificador|Ducha higiênica|Tanque|Horta ou irrigação'),
   q('h_ind','sn','Precisa de hidrômetro separado?',null,{aj:'Ex.: duas casas ou lojas no mesmo terreno.'})]},
  {id:'esg',nome:'Esgoto',disc:['sanit','esgoto'],qs:[
   q('w_fossa','uma','Sem rede na rua, o que prefere para o esgoto?','Fossa séptica com sumidouro|Biodigestor',se('t_esg','Não',NS)),
   q('w_esp','texto','Onde há espaço livre no terreno para a fossa?',null,se('t_esg','Não',NS)),
   q('w_prof','texto','Sabe a profundidade da rede ou onde fica a ligação?',null,{...se('t_esg','Sim'),...EO}),
   q('w_exist','sn','Já existe fossa ou esgoto no terreno?'),
   q('w_maq','sn','Vai ter lavanderia ou máquina de lavar no andar de cima?'),
   q('w_ralo','uma','Que ralo prefere no box?','Ralo comum|Ralo linear|Ralo invisível'),
   q('w_quint','varias','Onde precisa de ralo do lado de fora?','Garagem|Quintal|Área gourmet|Canil|Área da piscina'),
   q('w_gord','sn','Vai ter cozinha grande ou que serve refeições?')]},
  {id:'pluv',nome:'Água da chuva',disc:['pluvial','drenag','hidr'],qs:[
   q('p_dest','uma','Para onde a água da chuva vai hoje?','Rua (sarjeta)|Rede de drenagem|Terreno ou jardim'),
   q('p_viz','sn','Recebe água da chuva do vizinho?'),
   q('p_piso','uma','O quintal vai ser:','Quase todo com piso|Quase todo com grama ou jardim|Metade de cada')]},
  {id:'gas',nome:'Gás',disc:['gas','hidr'],qs:[
   q('k_tipo','uma','Vai usar gás?','Não|Botijão|Central de gás|Gás natural da rua'),
   q('k_pts','varias','Onde vai usar gás?','Fogão ou cooktop|Forno|Aquecedor de água|Churrasqueira|Aquecedor da piscina',se('k_tipo','Botijão','Central de gás','Gás natural da rua'))]},
  {id:'clima',nome:'Climatização',disc:['climat','ar condicionado','ar-condicionado','hvac'],qs:[
   q('c_tipo','uma','Que tipo de ar-condicionado prefere?','Split de parede|Cassete no teto|Embutido com dutos|Central',EO),
   q('c_amb','longo','Quais ambientes vão ter ar-condicionado?'),
   q('c_cond','texto','Onde as máquinas externas podem ficar?',null,{aj:'Ex.: na laje, no corredor lateral.'}),
   q('c_uso','uma','Quando vai usar mais?','De dia|À noite|O dia todo'),
   q('c_barulho','sn','O barulho da máquina incomoda em algum ambiente?')]},
  {id:'ppci',nome:'Segurança contra incêndio',disc:['ppci','incendio','bombeiro'],qs:[
   q('i_area','num','Área total da construção',null,{un:'m²'}),
   q('i_pav','num','Quantos andares?'),
   q('i_pub','num','Quantas pessoas cabem no local, no máximo?',null,{un:'pessoas'}),
   q('i_avcb','uma','Já tem certificado dos bombeiros?','Sim, em dia|Sim, vencido|Não'),
   q('i_risco','varias','O que vai ter no local?','Botijões ou central de gás|Líquidos inflamáveis|Tintas ou produtos químicos|Depósito de papel, tecido ou madeira|Cozinha industrial'),
   q('i_eq','varias','O que já existe?','Extintores|Hidrantes|Alarme|Luz de emergência|Sprinklers|Placas')]},
  {id:'pav',nome:'Pavimentação',disc:['paviment'],qs:[
   q('v_uso','varias','O que vai passar no local?','Só pedestres|Carros|Caminhões|Máquinas pesadas'),
   q('v_tipo','uma','Tem preferência de piso?','Bloco intertravado|Asfalto|Concreto|Paralelepípedo'),
   q('v_area','num','Área aproximada',null,{un:'m²'})]},
  {id:'orc',nome:'Orçamento da obra',disc:['orcament'],qs:[
   q('o_pad','uma','Que padrão de acabamento quer?','Simples|Médio|Alto|Luxo'),
   q('o_exec','uma','Quem vai fazer a obra?','Construtora|Empreiteiro|Eu contrato os profissionais|Ainda não sei'),
   q('o_tem','longo','Já comprou ou vai fornecer algum material?')]},
  ANEXOS()
 ]};}
 // V29.13.0: última parte do briefing, com envio de arquivos
 function ANEXOS(){return {id:'anexos',nome:'Fotos e documentos',disc:[],qs:[
   {id:'x_local',tp:'arquivo',t:'Fotos do terreno ou do local',aj:'Frente, fundos, rua e vizinhos ajudam bastante.'},
   {id:'x_docs',tp:'arquivo',t:'Documentos que você já tem',aj:'Escritura, IPTU, topografia, plantas antigas. Pode ser foto ou PDF.'},
   {id:'x_ref',tp:'arquivo',t:'Fotos do que você gosta',aj:'Fachadas, ambientes, cores e acabamentos.'}]};}
 // ---------- formatos ----------
 const dig=v=>String(v??'').replace(/\D/g,''),soma=(l,p)=>{const r=l.reduce((s,n,i)=>s+n*p[i],0)%11;return r<2?0:11-r;};
 function cpfOk(v){const d=[...dig(v)].map(Number);if(d.length!==11||d.every(x=>x===d[0]))return false;return soma(d.slice(0,9),[10,9,8,7,6,5,4,3,2])===d[9]&&soma(d.slice(0,10),[11,10,9,8,7,6,5,4,3,2])===d[10];}
 // CNPJ com letras (novo formato da Receita): cada letra vale o código dela menos 48
 function cnpjOk(v){const t=String(v??'').toUpperCase().replace(/[^0-9A-Z]/g,'');if(!/^[0-9A-Z]{12}\d{2}$/.test(t)||/^(.)\1+$/.test(t))return false;const d=[...t].map(c=>c.charCodeAt(0)-48),p=[5,4,3,2,9,8,7,6,5,4,3,2];return soma(d.slice(0,12),p)===d[12]&&soma(d.slice(0,13),[6,...p])===d[13];}
 const FMS={nome:{ok:v=>/\S+\s+\S+/.test(String(v).trim()),e:'Escreva o nome completo, com sobrenome.',at:' autocomplete="name"'},
  cpf:{ok:cpfOk,e:'Este CPF não confere. Veja se faltou ou trocou algum número.',m:v=>dig(v).slice(0,11).replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/,'$1-$2'),at:' inputmode="numeric" placeholder="000.000.000-00"'},
  cnpj:{ok:cnpjOk,e:'Este CNPJ não confere. Veja se faltou ou trocou algum número.',m:v=>String(v).toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,14).replace(/^(.{2})(.)/,'$1.$2').replace(/^(.{6})(.)/,'$1.$2').replace(/^(.{10})(.)/,'$1/$2').replace(/^(.{15})(.)/,'$1-$2'),at:' placeholder="00.000.000/0000-00"'},
  email:{ok:v=>/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(String(v).trim()),e:'Este e-mail não parece certo. Confira.',at:' type="email" inputmode="email" autocomplete="email" autocapitalize="off"'},
  fone:{ok:v=>/^\+/.test(String(v).trim())?dig(v).length>=8:/^0?\d{10,11}$|^55\d{10,11}$/.test(dig(v)),e:'Informe o telefone com DDD.',m:v=>{const d=dig(v);if(/^\s*\+/.test(v)||d.length>11||d[0]==='0')return v;return d.replace(/^(\d{2})(\d)/,'($1) $2').replace(d.length>10?/^(.{10})(\d)/:/^(.{9})(\d)/,'$1-$2');},at:' inputmode="tel" autocomplete="tel" placeholder="(83) 90000-0000"'},
  cep:{ok:v=>dig(v).length===8,e:'O CEP tem 8 números.',m:v=>dig(v).slice(0,8).replace(/^(\d{5})(\d)/,'$1-$2'),at:' inputmode="numeric" autocomplete="postal-code" placeholder="00000-000"'}};
 const errado=(p,v)=>p.fm&&FMS[p.fm]&&!vazio(v)&&!FMS[p.fm].ok(v)?FMS[p.fm].e:'';
 const temInfo=m=>m.secoes.some(s=>s.id==='info'||s.qs.some(p=>p.id==='d_email'||p.id==='d_nome'));
 // respostas de "Informações" no formato do cadastro de clientes
 function cadastro(r){r=r||{};const t=k=>typeof r[k]==='string'&&r[k]!==NS?r[k].trim():'',pj=r.d_tipo==='Empresa',out={name:pj?t('d_razao'):t('d_nome'),document:pj?t('d_cnpj'):t('d_cpf'),phone:t('d_fone'),email:t('d_email').toLowerCase(),address:[t('d_end'),t('d_cidade'),t('d_cep')&&'CEP '+t('d_cep')].filter(Boolean).join(', '),...(pj?{rep:t('d_rep'),repDoc:t('d_repcpf')}:{rg:t('d_rg'),civil:t('d_civil'),prof:t('d_prof')})};return Object.fromEntries(Object.entries(out).filter(([,v])=>v));}
 // ---------- regras ----------
 const serve=(s,discs)=>!s.disc?.length||discs.some(d=>s.disc.some(x=>norm(d).includes(norm(x))));
 function limpar(m){const ids=new Set(),t=(v,n)=>String(v??'').trim().slice(0,n),id=v=>/^[\w-]{1,40}$/.test(v||'')?v:'';const secoes=(Array.isArray(m?.secoes)?m.secoes:[]).slice(0,40).map(s=>({id:id(s?.id)||'s'+Math.random().toString(36).slice(2,8),nome:t(s?.nome,80)||'Perguntas',disc:(Array.isArray(s?.disc)?s.disc:[]).map(x=>t(x,60)).filter(Boolean).slice(0,30),...(s?.off?{off:true}:{}),
   qs:(Array.isArray(s?.qs)?s.qs:[]).slice(0,80).map(p=>{const i=id(p?.id),tx=t(p?.t,300);if(!i||!tx||ids.has(i)||!TIPOS[p.tp])return null;ids.add(i);const ops=['uma','varias','qtd'].includes(p.tp)?[...new Set((Array.isArray(p.ops)?p.ops:[]).map(x=>t(x,120)).filter(Boolean))].slice(0,40):null;if(ops&&!ops.length)return null;
     return {id:i,tp:p.tp,t:tx,...(ops?{ops}:{}),...(t(p.aj,300)?{aj:t(p.aj,300)}:{}),...(t(p.un,20)?{un:t(p.un,20)}:{}),...(p.ob?{ob:true}:{}),...(p.outro?{outro:true}:{}),...(FMS[p.fm]&&p.tp==='texto'?{fm:p.fm}:{}),...(p.sns?{sns:true}:{}),...(p.esc?{esc:true}:{}),...(['num','qtd','varias'].includes(p.tp)&&t(p.td,60)?{td:t(p.td,60)}:{}),...(p.off?{off:true}:{}),...(p.se&&id(p.se.id)&&Array.isArray(p.se.v)&&p.se.v.length?{se:{id:p.se.id,v:p.se.v.map(x=>t(x,120)).slice(0,40)}}:{})};}).filter(Boolean)}));return {secoes};}
 // o que vai para o cliente: só as seções das disciplinas do projeto e as perguntas ligadas
 const doProjeto=(m,discs)=>({secoes:m.secoes.filter(s=>!s.off&&serve(s,discs)).map(s=>({id:s.id,nome:s.nome,disc:s.disc,qs:s.qs.filter(p=>!p.off)})).filter(s=>s.qs.length)});
 const todas=m=>m.secoes.flatMap(s=>s.qs);
 // só o escritório responde: a própria pergunta ou uma que depende dela
 const soEscritorio=(p,m,n=0)=>!!p.esc||n<7&&!!p.se&&(x=>!!x&&soEscritorio(x,m,n+1))(todas(m).find(y=>y.id===p.se.id));
 const paraCliente=m=>({secoes:m.secoes.map(s=>({...s,qs:s.qs.filter(p=>!soEscritorio(p,m))})).filter(s=>s.qs.length)});
 // "Decidir com o escritório" vale para tudo, menos dados pessoais e envio de arquivos
 const podeAdiar=p=>!p.sns&&p.tp!=='arquivo'&&!/^d_/.test(p.id);
 // modelo personalizado antes desta versão: ganha as perguntas só do escritório e o "Todos" do modelo do LBO
 function modernizar(m){const P=new Map(todas(padrao()).map(p=>[p.id,p]));for(const p of todas(m)){const x=P.get(p.id);if(x?.esc)p.esc=true;if(x?.td&&!p.td&&x.tp===p.tp)p.td=x.td;}return m;}
 // V29.14.1: dados pessoais (parte Informações): depois de enviados, não voltam para o link nem ficam no aparelho do cliente
 const ehDado=k=>/^d_/.test(k)||k==='obs_info',semDados=r=>Object.fromEntries(Object.entries(r||{}).filter(([k])=>!ehDado(k))),temDados=r=>!!(r&&(r.d_nome||r.d_razao));
 // o que ficou para o escritório: respostas "Decidir com o escritório" e perguntas só do escritório (nas partes que já chegaram)
 function aDefinir(m,b){const ok=new Set(b.orok||[]);return organizar(m,b.resp||{}).flatMap(x=>[...x.itens.filter(i=>i.ns&&!ok.has(i.p.id)).map(i=>i.p),...(!b.parcial||b.parcial.includes(x.s.id)?x.esc.filter(q=>!ok.has(q.id)):[])].map(q=>({q,s:x.s})));}
 // uma tela só com essas perguntas e as que dependem delas → {modelo, resp, qs}
 function formDefinir(m,b){const ids=new Set(aDefinir(m,b).map(x=>x.q.id)),qs=[],r=b.resp||{};for(let i=0;i<6;i++)for(const q of todas(m))if(q.se&&ids.has(q.se.id)&&q.tp!=='arquivo')ids.add(q.id);
  for(const s of m.secoes){let g=s.nome;for(const q of s.qs)if(ids.has(q.id)){qs.push({...q,ob:false,...(g?{grupo:g}:{})});if(!q.se||!ids.has(q.se.id))g='';}}
  return {qs,modelo:{secoes:[{id:'def',nome:'Definir com o cliente',disc:[],qs}]},resp:Object.fromEntries(qs.filter(q=>!vazio(r[q.id])&&r[q.id]!==NS).flatMap(q=>[[q.id,r[q.id]],[q.id+'_o',r[q.id+'_o']]]).filter(x=>x[1]))};}
 const vazio=v=>v==null||v===''||(Array.isArray(v)?!v.length:typeof v==='object'?!Object.values(v).some(n=>n>0):false);
 function aparece(p,m,r,n=0){if(!p.se)return true;const pai=todas(m).find(x=>x.id===p.se.id);if(!pai)return true;if(n>6||!aparece(pai,m,r,n+1))return false;const v=r[pai.id];return p.se.v.some(x=>Array.isArray(v)?v.includes(x):v&&typeof v==='object'?v[x]>0:v===x);}
 const texto=(p,r)=>{const v=r[p.id];if(vazio(v))return '';const o=String(r[p.id+'_o']||'').trim(),t=x=>x==='Outro'&&o?'Outro: '+o:x;if(v===NS)return NST;if(p.td&&v===p.td)return v;if(p.tp==='arquivo')return Array.isArray(v)?v.map(a=>a.n).join(', '):'';if(Array.isArray(v))return v.map(t).join(', ');if(typeof v==='object')return Object.entries(v).filter(([,n])=>n>0).map(([k,n])=>n+' × '+k).join(', ');return t(String(v))+(p.un&&p.tp==='num'?' '+p.un:'');};
 // respostas vindas da internet: só o que o modelo conhece, no tipo certo
 const limparArqs=v=>{const ids=new Set();return (Array.isArray(v)?v:[]).map(a=>({i:String(a?.i||''),n:String(a?.n||'').replace(/[\\/:*?"<>|\x00-\x1f]+/g,' ').trim().slice(0,120),t:Math.max(0,Math.round(Number(a?.t)||0)),s:(Array.isArray(a?.s)?a.s:[]).map(Number).filter(n=>Number.isInteger(n)&&n>=0&&n<100).slice(0,12)})).filter(a=>/^[a-z0-9]{8,12}$/.test(a.i)&&a.n&&a.s.length&&!ids.has(a.i)&&ids.add(a.i)).slice(0,MAXARQ);};
 const arquivos=(m,r)=>todas(m).filter(p=>p.tp==='arquivo').flatMap(p=>limparArqs(r?.[p.id]).map(a=>({...a,p})));
 function limparResp(m,r){const out={},t=(v,n)=>String(v??'').slice(0,n).trim();if(!r||typeof r!=='object')return out;for(const s of m.secoes){const ob=t(r['obs_'+s.id],1500);if(ob)out['obs_'+s.id]=ob;for(const p of s.qs){const v=r[p.id];if(vazio(v))continue;const ops=new Set([...(p.ops||[]),...(p.tp==='sn'?['Sim','Não']:[]),NS,...(p.outro?['Outro']:[])]);
   if(p.tp==='arquivo'){const l=limparArqs(v);if(l.length)out[p.id]=l;continue;}
   if(p.tp==='varias'){const l=Array.isArray(v)?v.filter(x=>ops.has(x)):[];if(l.length)out[p.id]=[...new Set(l)];else if(v===NS||p.td&&v===p.td)out[p.id]=v;}else if(p.tp==='qtd'){const o={};if(typeof v==='object'&&!Array.isArray(v))for(const k of p.ops){const n=Math.round(Number(v[k]));if(n>0&&n<1000)o[k]=n;}else if(v===NS||p.td&&v===p.td)out[p.id]=v;if(Object.keys(o).length)out[p.id]=o;}
   else if(p.tp==='uma'||p.tp==='sn'){if(ops.has(v))out[p.id]=v;}else if(typeof v!=='object')out[p.id]=t(v,p.tp==='longo'?1500:300);if(p.outro&&t(r[p.id+'_o'],200))out[p.id+'_o']=t(r[p.id+'_o'],200);}}return out;}
 // respostas organizadas: [{s, itens:[{p,v,ns}], faltam:[p], obs}]
 function organizar(m,r){return m.secoes.map(s=>{const vis=s.qs.filter(p=>aparece(p,m,r));return {s,itens:vis.filter(p=>!vazio(r[p.id])).map(p=>({p,v:texto(p,r),ns:r[p.id]===NS})),faltam:vis.filter(p=>vazio(r[p.id])&&!soEscritorio(p,m)),esc:vis.filter(p=>vazio(r[p.id])&&soEscritorio(p,m)),obs:r['obs_'+s.id]||''};}).filter(x=>x.itens.length||x.faltam.length||x.esc.length||x.obs);}
 const conta=(m,r)=>organizar(m,r).reduce((a,x)=>({ok:a.ok+x.itens.length,falta:a.falta+x.faltam.length,ns:a.ns+x.itens.filter(i=>i.ns).length}),{ok:0,falta:0,ns:0});
 // ---------- envio em partes (cada evento leva até 2.000 letras) ----------
 function partes(resp,id){const t=JSON.stringify(resp).replace(/[\ud800-\udfff]/g,c=>'\\u'+c.charCodeAt(0).toString(16)),l=t.match(/[\s\S]{1,1850}/g)||['{}'];if(l.length>40)throw Error('As respostas ficaram grandes demais. Encurte os textos longos.');return l.map((x,i)=>'[bf:'+id+':'+(i+1)+'/'+l.length+']'+x);}
 function juntar(eventos){const g=new Map();for(const e of eventos||[]){const x=/^\[bf:([a-z0-9]{6,12}):(\d{1,2})\/(\d{1,2})\]([\s\S]*)$/.exec(String(e.comentario||''));if(!x)continue;const k=x[1];if(!g.has(k))g.set(k,{n:+x[3],p:{},em:'',nome:'',fim:false});const o=g.get(k);o.p[+x[2]]=x[4];if(e.em>o.em)o.em=e.em;if(e.nome)o.nome=e.nome;if(e.tipo==='aceite')o.fim=true;}
  const l=[...g.values()].filter(o=>o.fim&&Object.keys(o.p).length===o.n).map(o=>{try{return {em:o.em,nome:o.nome,resp:JSON.parse(Array.from({length:o.n},(_,i)=>o.p[i+1]).join(''))};}catch(e){return null;}}).filter(Boolean).sort((a,b)=>a.em.localeCompare(b.em)),u=l.pop()||null;
  // os dados pessoais vão uma vez só: se o último envio não os traz, valem os do envio anterior
  if(u&&!temDados(u.resp)){const d=l.filter(x=>temDados(x.resp)).pop();if(d)for(const [k,v] of Object.entries(d.resp))if(ehDado(k)&&u.resp[k]===undefined)u.resp[k]=v;}return u;}
 // ---------- formulário ----------
 const css=`.bfm{--b0:#fff;--b1:#f5f8fb;--bb:#d8e1eb;--bt:#0f1f33;--bs:#5b6b80;--ba:#ff7a1a;--bo:#fff4ec;color:var(--bt);font-size:15px;line-height:1.45}
html[data-lbo-theme="dark"] .bfm{--b0:#16263b;--b1:#0f1d2e;--bb:#2b3f58;--bt:#eef3fa;--bs:#9fb0c6;--bo:#3a2a1f}
.bfm *{box-sizing:border-box}.bfm h2{margin:0;font-size:22px;line-height:1.25;color:var(--bt)}
.bfm .bprog{display:flex;align-items:center;gap:12px;margin-bottom:18px;color:var(--bs);font-size:13px;font-weight:600}.bfm .bprog i{flex:1;height:6px;border-radius:9px;background:var(--bb);overflow:hidden}.bfm .bprog i b{display:block;height:100%;border-radius:9px;background:var(--ba);transition:width .25s}
.bfm .bq{margin:22px 0 0;padding:0;border:0;min-width:0}.bfm .bq legend,.bfm .bq .bt{display:block;padding:0;margin:0 0 3px;font-size:16px;font-weight:700;color:var(--bt)}.bfm .bq .aj{display:block;margin:0 0 4px;color:var(--bs);font-size:13.5px}.bfm .bq .ob{color:var(--ba)}
.bfm .bops{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin-top:8px}
.bfm .bop{position:relative;display:flex!important;align-items:center;gap:10px;min-height:48px;margin:0!important;padding:10px 13px;border:1.5px solid var(--bb);border-radius:12px;background:var(--b0);color:var(--bt);font-size:14.5px!important;font-weight:500!important;cursor:pointer}
html body .bfm .bop input{flex:none!important;width:19px!important;height:19px!important;min-width:0!important;min-height:0!important;margin:0!important;accent-color:var(--ba)}.bfm .bop:hover{border-color:var(--ba)}.bfm .bop.on{border-color:var(--ba);background:var(--bo);font-weight:700!important}.bfm .bop.ns{color:var(--bs)}.bfm .bop:focus-within{outline:2px solid var(--ba);outline-offset:1px}
html body .bfm :is(input.bin,textarea.bin){width:100%!important;max-width:560px;margin:8px 0 0!important;padding:12px 13px!important;border:1.5px solid var(--bb)!important;border-radius:12px!important;background:var(--b0)!important;color:var(--bt)!important;font:inherit!important;font-size:16px!important}html body .bfm textarea.bin{min-height:84px;resize:vertical;max-width:none}html body .bfm .bin:focus{border-color:var(--ba)!important;outline:none!important}.bfm .bnum{display:flex;align-items:center;gap:10px;color:var(--bs)}html body .bfm .bnum .bin{width:120px!important}
.bfm .bqt{display:flex;align-items:center;gap:8px;min-height:48px;padding:7px 9px 7px 13px;border:1.5px solid var(--bb);border-radius:12px;background:var(--b0)}.bfm .bqt.on{border-color:var(--ba);background:var(--bo)}.bfm .bqt span{flex:1;font-size:14.5px;min-width:0}.bfm .bqt b{min-width:20px;text-align:center;font-size:16px}
html body .bfm .bqt button{width:36px!important;min-width:0!important;height:36px!important;min-height:0!important;margin:0!important;padding:0!important;border:1px solid var(--bb)!important;border-radius:10px!important;background:var(--b1)!important;color:var(--bt)!important;font-size:19px!important;font-weight:700;line-height:1;cursor:pointer}
.bfm .btks{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}html body .bfm :is(.btk,.bparte){display:inline-flex!important;align-items:center;width:auto!important;min-width:0!important;min-height:42px!important;margin:0!important;padding:6px 15px!important;border:1.5px dashed var(--bb)!important;border-radius:99px!important;background:none!important;color:var(--bs)!important;font:inherit!important;font-size:14px!important;font-weight:600!important;text-align:left;cursor:pointer;box-shadow:none!important}html body .bfm .btk:not(.ns){border-style:solid!important;color:var(--bt)!important}html body .bfm :is(.btk,.bparte):hover{border-color:var(--ba)!important}html body .bfm :is(.btk,.bparte)[aria-pressed="true"]{border:1.5px solid var(--ba)!important;background:var(--bo)!important;color:var(--bt)!important;font-weight:700!important}.bfm .btk[aria-pressed="true"]:before{content:"✓";margin-right:7px;color:var(--ba)}html body .bfm .bparte{margin-top:12px!important;border-radius:12px!important}.bfm .bgr{margin:26px 0 -8px;padding-top:16px;border-top:1px solid var(--bb);color:var(--bs);font-size:13px;font-weight:700}.bfm [data-qs]>.bgr:first-child{margin-top:0;padding-top:0;border:0}
.bfm .benv{min-height:19px;margin:-10px 0 10px;color:#15803d;font-size:13px;font-weight:600}html[data-lbo-theme="dark"] .bfm .benv{color:#86efac}
.bfm .bja{display:grid;gap:4px;justify-items:start;margin-top:18px;padding:16px 18px;border:1.5px solid #22c55e66;border-radius:12px;background:#22c55e14}.bfm .bja span{color:var(--bs);font-size:13.5px}
.bfm .bmsg{margin:14px 0 0;color:#dc2626;font-weight:700;font-size:14px}.bfm .bq.falta{padding:12px;margin-left:-12px;margin-right:-12px;border-radius:12px;outline:2px solid #dc2626}
.bfm .brod{margin:22px 0 0;color:var(--bs);font-size:13.5px}.bfm .bpe{display:flex;gap:10px;justify-content:space-between;margin-top:26px;padding-top:16px;border-top:1px solid var(--bb)}
html body .bfm .bbt{width:auto!important;min-height:48px!important;margin:0!important;padding:0 22px!important;border:1px solid var(--bb)!important;border-radius:13px!important;background:var(--b0)!important;color:var(--bt)!important;font:inherit!important;font-weight:700!important;font-size:15px!important;cursor:pointer;box-shadow:none!important}html body .bfm .bbt.p{margin-left:auto!important;background:var(--ba)!important;border-color:var(--ba)!important;color:#fff!important}html body .bfm .bbt:disabled{opacity:.6}
.bfm .brev{margin-top:14px;border:1px solid var(--bb);border-radius:13px;background:var(--b1);overflow:hidden}.bfm .brev>div{display:flex;align-items:center;gap:10px;padding:11px 14px}.bfm .brev>div+div{border-top:1px solid var(--bb)}.bfm .brev span{flex:1;font-weight:600}.bfm .brev small{color:var(--bs);font-size:13px}.bfm .brev small.f{color:#c2570c;font-weight:700}html[data-lbo-theme="dark"] .bfm .brev small.f{color:#fdba74}html body .bfm .brev button{width:auto!important;min-height:0!important;margin:0!important;padding:6px 10px!important;border:0!important;background:none!important;color:var(--ba)!important;font:inherit!important;font-weight:700!important;cursor:pointer;box-shadow:none!important}
.bfm .barq{display:grid;gap:7px;margin:10px 0 0;padding:0;list-style:none}.bfm .barq li{display:flex;align-items:center;gap:10px;min-height:44px;padding:7px 8px 7px 13px;border:1px solid var(--bb);border-radius:11px;background:var(--b1)}.bfm .barq span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.bfm .barq small{flex:none;max-width:60%;color:#15803d;font-size:12.5px;font-weight:600}html[data-lbo-theme="dark"] .bfm .barq small{color:#86efac}.bfm .barq .sb small{color:var(--bs)!important}.bfm .barq .er small{flex:0 1 auto;color:#dc2626!important}html body .bfm .barq button{width:32px!important;min-width:0!important;height:32px!important;min-height:0!important;margin:0!important;padding:0!important;border:0!important;background:none!important;color:var(--bs)!important;font-size:20px!important;line-height:1;cursor:pointer;box-shadow:none!important}
html body .bfm .bmais{position:relative;display:inline-flex!important;align-items:center;min-height:48px;margin:10px 0 0!important;padding:0 18px;border:1.5px dashed var(--ba);border-radius:12px;color:var(--bt);font-size:15px!important;font-weight:700!important;cursor:pointer}html body .bfm .bmais input{position:absolute!important;inset:0;width:100%!important;height:100%!important;opacity:0;cursor:pointer}.bfm .bmais:focus-within{outline:2px solid var(--ba);outline-offset:2px}
@media(max-width:560px){.bfm .bops{grid-template-columns:1fr}.bfm h2{font-size:20px}}`;
 // o: {modelo, resp, nome, intro, botao, aoMudar(resp,passo), enviar({nome,resp}) → promessa, passo,
 //     parte({nome,resp,ate}): cada parte terminada (ate = partes já feitas); feitas: as de antes; estado(): recado do envio,
 //     escritorio: mostra também as perguntas só do escritório; direto: uma tela só, sem conferência nem nome (definir com o cliente)}
 function montar(el,o){const m=o.escritorio||o.direto?o.modelo:paraCliente(o.modelo),r={...(o.resp||{})};let passo=Math.min(o.passo||0,m.secoes.length),nome=o.nome||'',subindo=[];const feitas=new Set(o.feitas||[]);el.classList.add('bfm');
 let mudar=false;/* jaTem: o escritório já recebeu os dados pessoais: no lugar das perguntas, um aviso com "Mudar os meus dados" */const guardada=s=>!!o.jaTem&&!mudar&&!o.escritorio&&s.qs.some(p=>ehDado(p.id))&&!Object.keys(r).some(ehDado);
  const visiveis=s=>{const g=guardada(s);return s.qs.filter(p=>!(g&&ehDado(p.id))&&aparece(p,m,r));},passos=()=>m.secoes.filter(s=>visiveis(s).length||guardada(s));
  const ops=(p,tipo)=>{const l=[...(p.tp==='sn'?['Sim','Não']:p.ops),...(p.outro?['Outro']:[]),],v=r[p.id];return '<div class="bops">'+l.map(x=>{const on=Array.isArray(v)?v.includes(x):v===x;return '<label class="bop'+(on?' on':'')+'"><input type="'+tipo+'" name="'+esc(p.id)+'" value="'+esc(x)+'"'+(on?' checked':'')+' data-lbo-ui-only>'+esc(x)+'</label>';}).join('')+'</div>'+(p.outro&&(Array.isArray(v)?v.includes('Outro'):v==='Outro')?'<input class="bin" data-o="'+esc(p.id)+'" maxlength="200" placeholder="Qual?" aria-label="Qual?" value="'+esc(r[p.id+'_o']||'')+'" data-lbo-ui-only>':'');};
  // respostas de um toque: "Todos…" e "Decidir com o escritório"
  const toques=p=>[...(p.td?[[p.td,p.td]]:[]),...(podeAdiar(p)&&!o.direto?[[NS,NST]]:[])],simples=p=>{const v=r[p.id];return v===NS||p.td&&v===p.td?'':v||'';};
  const campo=p=>{const h=campo0(p),t=toques(p),g=p.grupo?'<h3 class="bgr">'+esc(p.grupo)+'</h3>':'';if(!t.length)return g+h;const f=h.lastIndexOf('</');return g+h.slice(0,f)+'<div class="btks">'+t.map(([v,n])=>'<button type="button" class="btk'+(v===NS?' ns':'')+'" data-tk="'+esc(v)+'" aria-pressed="'+(r[p.id]===v)+'">'+esc(n)+'</button>').join('')+'</div>'+h.slice(f);};
  const marcaToque=id=>{for(const b of el.querySelectorAll('[data-q="'+id+'"] [data-tk]'))b.setAttribute('aria-pressed',String(r[id]===b.dataset.tk));};
  const adiaveis=s=>visiveis(s).filter(podeAdiar),adiou=s=>{const l=adiaveis(s);return l.length>0&&l.every(p=>r[p.id]===NS);};
  const campo0=p=>{const cab=esc(p.t)+(p.ob?' <span class="ob" title="Obrigatória">*</span>':''),aj=p.aj?'<span class="aj">'+esc(p.aj)+'</span>':'',id=' data-q="'+esc(p.id)+'"',at=' data-t="'+esc(p.id)+'" id="bq_'+esc(p.id)+'" data-lbo-ui-only';
   if(['texto','longo','num'].includes(p.tp))return '<div class="bq"'+id+'><label class="bt" for="bq_'+esc(p.id)+'">'+cab+'</label>'+aj+(p.tp==='longo'?'<textarea class="bin" rows="3" maxlength="1500"'+at+'>'+esc(simples(p))+'</textarea>':p.tp==='num'?'<div class="bnum"><input class="bin" inputmode="decimal" maxlength="9"'+at+' value="'+esc(simples(p))+'">'+esc(p.un||'')+'</div>':'<input class="bin" maxlength="300"'+at+(FMS[p.fm]?.at||'')+' value="'+esc(simples(p))+'">')+'</div>';
   if(p.tp==='arquivo'){const l=limparArqs(r[p.id]),sb=subindo.filter(x=>x.p===p.id);return '<div class="bq"'+id+'><span class="bt">'+cab+'</span>'+aj+(l.length||sb.length?'<ul class="barq">'+l.map(a=>'<li><span>'+esc(a.n)+'</span><small>✓ enviado</small>'+(o.anexar?'<button type="button" data-tira="'+esc(a.i)+'" aria-label="Tirar '+esc(a.n)+'">×</button>':'')+'</li>').join('')+sb.map(x=>'<li class="'+(x.erro?'er':'sb')+'"><span>'+esc(x.n)+'</span><small data-pc="'+x.id+'">'+esc(x.erro||x.pc)+'</small>'+(x.erro?'<button type="button" data-some="'+x.id+'" aria-label="Tirar da lista">×</button>':'')+'</li>').join('')+'</ul>':'')+(o.anexar?l.length+sb.length<MAXARQ?'<label class="bmais"><input type="file" multiple accept="image/*,.pdf,.dwg,.dxf,.doc,.docx,.xls,.xlsx" data-arq="'+esc(p.id)+'" data-lbo-ui-only>+ Escolher fotos ou arquivos</label>':'<p class="aj">Chegou ao limite de '+MAXARQ+' arquivos nesta pergunta.</p>':l.length?'':'<p class="aj">'+esc(o.semAnexo||'O cliente envia os arquivos pelo link do briefing.')+'</p>')+'</div>';}
   if(p.tp==='qtd'){const v=r[p.id]&&typeof r[p.id]==='object'?r[p.id]:{};return '<fieldset class="bq"'+id+'><legend>'+cab+'</legend>'+aj+'<div class="bops">'+p.ops.map((x,i)=>'<div class="bqt'+(v[x]>0?' on':'')+'"><span>'+esc(x)+'</span><button type="button" data-n="-1" data-i="'+i+'" aria-label="Menos '+esc(x)+'">−</button><b aria-live="polite">'+(v[x]||0)+'</b><button type="button" data-n="1" data-i="'+i+'" aria-label="Mais '+esc(x)+'">+</button></div>').join('')+'</div></fieldset>';}
   return '<fieldset class="bq"'+id+'><legend>'+cab+'</legend>'+(p.tp==='varias'?p.aj?aj:'<span class="aj">Pode marcar mais de uma.</span>':aj)+ops(p,p.tp==='varias'?'checkbox':'radio')+'</fieldset>';};
  function tela(rolar){const ps=passos();passo=Math.max(0,Math.min(passo,ps.length));const s=ps[passo],fim=!s,t=ps.length+1;if(o.direto){el.innerHTML='<div data-qs>'+(s?visiveis(s).map(campo).join(''):'')+'</div><p class="bmsg" role="alert" hidden></p><div class="bpe"><button type="button" class="bbt p" data-a>'+esc(o.botao||'Salvar')+'</button></div>';return;}if(fim&&!nome.trim()){const c=cadastro(r);nome=c.rep||(r.d_tipo==='Empresa'?'':c.name)||'';}
   el.innerHTML='<div class="bprog"><span>'+(fim?'Conferir e enviar':'Parte '+(passo+1)+' de '+ps.length)+'</span><i><b style="width:'+Math.round((passo+(fim?1:0.35))/t*100)+'%"></b></i></div>'+(o.parte?'<p class="benv" data-env role="status">'+esc(o.estado?.()||'')+'</p>':'')
    +(fim?'<h2>Confira antes de enviar</h2>'+(o.falta?'<p style="margin:6px 0 0;color:var(--bs)">'+esc(o.falta)+'</p>':'')+'<div class="brev">'+organizar(m,r).map(x=>'<div><span>'+esc(x.s.nome)+'</span><small class="'+(x.faltam.length&&!guardada(x.s)?'f':'')+'">'+(n=>guardada(x.s)?'já recebido':x.faltam.length?x.faltam.length+' sem resposta'+(n?' · '+n+' com o escritório':''):n?n+' com o escritório':'completo')(x.itens.filter(i=>i.ns).length)+'</small><button type="button" data-ir="'+esc(x.s.id)+'">Rever</button></div>').join('')+'</div><div class="bq" data-q="_nome"><label class="bt" for="bq__nome">Seu nome <span class="ob">*</span></label><input class="bin" id="bq__nome" data-nome maxlength="120" autocomplete="name" value="'+esc(nome)+'" data-lbo-ui-only></div>'
     :(passo===0&&o.intro?'<p style="margin:0 0 14px;color:var(--bs)">'+esc(o.intro)+'</p>':'')+'<h2>'+esc(s.nome)+'</h2>'+(s.disc?.length&&!o.escritorio&&adiaveis(s).length>1?'<button type="button" class="bparte" data-parte aria-pressed="'+adiou(s)+'">'+(adiou(s)?'✓ Esta parte ficou para ver com o escritório. Toque para responder.':'Prefiro ver esta parte com o escritório')+'</button>':'')+(guardada(s)?'<div class="bja"><b>✓ O escritório já recebeu os seus dados</b><span>Por segurança, eles não aparecem mais neste link.</span><button type="button" class="bparte" data-mudadados>Mudar os meus dados</button></div>':'')+'<div data-qs>'+visiveis(s).map(campo).join('')+'</div>'+(guardada(s)?'':'<div class="bq"><label class="bt" for="bq_obs">Quer dizer mais alguma coisa sobre isso?</label><textarea class="bin" id="bq_obs" rows="2" maxlength="1500" data-t="obs_'+esc(s.id)+'" data-lbo-ui-only>'+esc(r['obs_'+s.id]||'')+'</textarea></div>'))
    +''+(!fim&&o.rodape?'<p class="brod">'+esc(o.rodape)+'</p>':'')+'<p class="bmsg" role="alert" hidden></p><div class="bpe">'+(passo?'<button type="button" class="bbt" data-v>Voltar</button>':'')+'<button type="button" class="bbt p" data-a>'+(fim?esc(o.botao||'Enviar respostas'):'Continuar')+'</button></div>';
   if(rolar){if(o.rolar)o.rolar();else el.scrollIntoView({block:'start'});}}
  const mudou=()=>o.aoMudar?.({...r},passo),achar=id=>todas(m).find(p=>p.id===id);
  // mudou uma resposta que mostra ou esconde outra: redesenha as perguntas sem perder o lugar
  function redesenha(foco){const s=passos()[passo],b=el.querySelector('[data-qs]');if(!s||!b)return tela();if(o.direto)el.querySelector('.bmsg').hidden=true;b.innerHTML=visiveis(s).map(campo).join('');if(foco)b.querySelector(foco)?.focus({preventScroll:true});}
  // respostas de perguntas que deixaram de aparecer não vão
  function prontas(){const vai={};for(const x of m.secoes){for(const p of x.qs)if(aparece(p,m,r)&&!vazio(r[p.id])){vai[p.id]=r[p.id];if(r[p.id+'_o'])vai[p.id+'_o']=r[p.id+'_o'];}if(r['obs_'+x.id])vai['obs_'+x.id]=r['obs_'+x.id];}return vai;}
  function parteFeita(id){feitas.add(id);if(!o.parte)return;const resp=prontas(),c=cadastro(resp);if(Object.keys(resp).length)o.parte({nome:nome.trim()||c.rep||c.name||'Cliente',resp,ate:m.secoes.map(s=>s.id).filter(x=>feitas.has(x))});}
  const erro=(t,id)=>{const g=el.querySelector('.bmsg');g.textContent=t;g.hidden=false;el.querySelectorAll('.falta').forEach(x=>x.classList.remove('falta'));const f=id&&el.querySelector('[data-q="'+id+'"]');if(f){f.classList.add('falta');f.scrollIntoView({behavior:'smooth',block:'center'});}};
  // um arquivo por vez: a resposta só ganha o arquivo quando ele chegou inteiro
  let filaArq=Promise.resolve();
  function anexar(p,fs){const cabe=MAXARQ-limparArqs(r[p.id]).length-subindo.filter(x=>x.p===p.id).length,novos=[...fs].slice(0,Math.max(0,cabe)).map(f=>({id:'s'+Math.random().toString(36).slice(2,9),p:p.id,n:f.name||'foto.jpg',pc:'na fila',f}));subindo.push(...novos);redesenha();
   for(const x of novos)filaArq=filaArq.then(async()=>{const diz=t=>{x.pc=t;const e=el.querySelector('[data-pc="'+x.id+'"]');if(e)e.textContent=t;};try{diz('enviando…');const a=await o.anexar(x.f,diz);r[p.id]=limparArqs([...(Array.isArray(r[p.id])?r[p.id]:[]),a]);subindo=subindo.filter(y=>y!==x);mudou();}catch(e){x.erro=e.message||String(e);x.f=null;}if(passos()[passo]?.qs.includes(p))redesenha();});}
  el.onchange=e=>{const i=e.target;if(i.dataset.arq){const p=achar(i.dataset.arq),fs=[...(i.files||[])];if(p&&fs.length&&o.anexar)anexar(p,fs);return;}if(!i.matches('.bop input'))return;const p=achar(i.name);if(!p)return;if(i.type==='checkbox'){const l=new Set(Array.isArray(r[p.id])?r[p.id]:[]);i.checked?l.add(i.value):l.delete(i.value);r[p.id]=[...l];if(!l.size)delete r[p.id];}else r[p.id]=i.value;mudou();redesenha(p.outro&&i.value==='Outro'&&i.checked?'[data-o="'+p.id+'"]':null);[...el.querySelectorAll('input[name="'+p.id+'"]')].find(x=>x.value===i.value&&!el.querySelector('[data-o]:focus'))?.focus({preventScroll:true});};
  el.oninput=e=>{const i=e.target;if(i.dataset.nome!==undefined){nome=i.value;return;}const k=i.dataset.t||(i.dataset.o&&i.dataset.o+'_o');if(!k)return;const p=achar(k),tk=r[k];if(p?.tp==='num')i.value=i.value.replace(/[^\d.,]/g,'');if(FMS[p?.fm]?.m&&!/^delete/.test(e.inputType||'')&&(i.selectionStart==null||i.selectionStart===i.value.length)){const x=FMS[p.fm].m(i.value);if(x!==i.value)i.value=x;}if(i.value.trim())r[k]=i.value;else delete r[k];mudou();if(p&&(tk===NS||p.td&&tk===p.td))marcaToque(k);const fa=i.closest('.bq.falta');if(fa&&!vazio(r[k])&&!(p&&errado(p,r[k]))){fa.classList.remove('falta');el.querySelector('.bmsg').hidden=true;}};
  el.onclick=async e=>{const b=e.target.closest('button');if(!b||!el.contains(b))return;
   if(b.dataset.n){const p=achar(b.closest('[data-q]').dataset.q),x=p.ops[+b.dataset.i],v=r[p.id]&&typeof r[p.id]==='object'?{...r[p.id]}:{},n=Math.max(0,Math.min(99,(v[x]||0)+ +b.dataset.n));if(n)v[x]=n;else delete v[x];if(Object.keys(v).length)r[p.id]=v;else delete r[p.id];mudou();b.parentElement.querySelector('b').textContent=n;b.parentElement.classList.toggle('on',n>0);marcaToque(p.id);return;}
   if(b.dataset.tk){const p=achar(b.closest('[data-q]').dataset.q);if(r[p.id]===b.dataset.tk)delete r[p.id];else r[p.id]=b.dataset.tk;delete r[p.id+'_o'];mudou();return redesenha('[data-q="'+p.id+'"] [data-tk="'+b.dataset.tk+'"]');}
   // a parte inteira: só o que está em branco vai para o escritório; o que o cliente já respondeu fica
   if(b.hasAttribute('data-parte')){const s=passos()[passo];if(adiou(s)){for(const p of s.qs)if(r[p.id]===NS)delete r[p.id];mudou();return tela();}for(let i=0;i<6;i++)for(const p of adiaveis(s))if(vazio(r[p.id]))r[p.id]=NS;passo++;mudou();parteFeita(s.id);return tela(true);}
   if(b.dataset.tira){const q=achar(b.closest('[data-q]').dataset.q);r[q.id]=limparArqs(r[q.id]).filter(a=>a.i!==b.dataset.tira);if(!r[q.id].length)delete r[q.id];mudou();return redesenha();}if(b.dataset.some){subindo=subindo.filter(x=>x.id!==b.dataset.some);return redesenha();}
   if(b.hasAttribute('data-mudadados')){mudar=true;return tela();}if(b.dataset.ir){passo=passos().findIndex(s=>s.id===b.dataset.ir);return tela(true);}
   if(b.hasAttribute('data-v')){passo--;mudou();return tela(true);}
   if(!b.hasAttribute('data-a'))return;const ps=passos(),s=ps[passo];if(o.direto){const z=s&&visiveis(s).find(p=>errado(p,r[p.id]));if(z)return erro(errado(z,r[z.id]),z.id);b.disabled=true;try{await o.enviar({resp:Object.fromEntries(Object.entries(r).filter(([k,v])=>!vazio(v)&&(k.endsWith('_o')||aparece(achar(k)||{},m,r))))});}catch(x){b.disabled=false;erro(x.message||String(x));}return;}
   if(s){const f=visiveis(s).find(p=>p.ob&&!soEscritorio(p,m)&&vazio(r[p.id]));if(f)return erro('Responda a pergunta marcada para continuar.',f.id);const z=visiveis(s).find(p=>errado(p,r[p.id]));if(z)return erro(errado(z,r[z.id]),z.id);passo++;mudou();parteFeita(s.id);return tela(true);}
   for(let i=0;i<ps.length;i++){const f=visiveis(ps[i]).find(p=>p.ob&&!soEscritorio(p,m)&&vazio(r[p.id]));if(f){passo=i;tela();return erro('Falta responder esta pergunta.',f.id);}const z=visiveis(ps[i]).find(p=>errado(p,r[p.id]));if(z){passo=i;tela();return erro(errado(z,r[z.id]),z.id);}}
   if(subindo.some(x=>!x.erro))return erro('Espere terminar o envio dos arquivos.');
   if(!nome.trim())return erro('Informe seu nome.','_nome');b.disabled=true;b.textContent='Enviando…';
   try{await o.enviar({nome:nome.trim(),resp:prontas()});}catch(x){b.disabled=false;b.textContent='Tentar de novo';erro(x.message||String(x));}};
  tela();return {resp:()=>({...r})};}
 return {semDados,temDados,ehDado,aDefinir,formDefinir,NS,NST,soEscritorio,paraCliente,podeAdiar,modernizar,TIPOS,INFO,cadastro,temInfo,cpfOk,cnpjOk,errado,ANEXOS,arquivos,padrao,limpar,doProjeto,serve,todas,vazio,aparece,texto,limparResp,organizar,conta,partes,juntar,montar,css,norm};
});
