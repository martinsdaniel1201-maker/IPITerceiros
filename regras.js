// regras.js: motor de regras, tela de O.S. e tela de Regras
const VERSAO='2.0';
let osLista={},arv=null,rgArea='os',ed=null,arvNova=null;
const CAMPOS={
os:{processo:'Processo',subprocesso:'SubProcesso',grupo:'Grupo da operação',operacao:'Operação',bloco:'Bloco',estagio:'Estágio de corte',frente:'Frente',tipo:'Tipo de O.S.',status:'Status',fazenda:'Fazenda (código)',talhao:'Talhão',area:'Área do talhão',material:'Material (código)'},
extra:{equip:'Frota',unidade:'Unidade',operacao:'Operação',prestador:'Prestador',preco:'Preço',quantidade:'Quantidade',valor:'Valor',km:'Km'},
frete:{frota:'Frota',prestador:'Prestador',fazenda:'Fazenda (código)',km:'Distância (km)',toneladas:'Toneladas',preco:'Preço por t',valor:'Valor'}};
const OPS={e:'é',ne:'não é',maior:'é maior que',menor:'é menor que',contem:'contém'};
const NUMS=['preco','quantidade','valor','km','toneladas','area'];
const SOCA='1C;2C;3C;4C;5C;6C;7C;1C INV;1C AN';
const cd=s=>s?s.split('&').map(p=>{const[c,v]=p.split('=');return{c,op:'e',v}}):[];
function arvorePDF(L){const it=[],vistos=new Set();let x=null,p='',s=['',''],g=['',''];
 for(const l of L){const t=l.map(i=>i.s);if(t.includes('SubProcesso')){const X=n=>l.find(i=>i.s==n)?.x;x=[X('SubProcesso')-5,X('Grupo')-5,l.find(i=>/^Opera/.test(i.s))?.x-5];continue}if(!x)continue;
  for(const i of l){const m=i.s.match(/^(\d+)-(.+)/);if(!m)continue;const[,c,n]=m;
   if(c.length==4&&i.x>=x[2]&&g[0]){const k=[p,s[0],g[0],c].join('/');if(!vistos.has(k)){vistos.add(k);it.push([p,s[0],s[1],g[0],g[1],c,n.trim(),''])}}
   else if(i.x<x[0])p=c;else if(i.x<x[1])s=[c,n.trim()];else if(i.x<x[2])g=[c,n.trim()]}}return it}
const SEMENTE=[
['t-bloco','Tratos: bloco 1 ou 500','subprocesso=300','bloco=1;500'],
['p-bloco','Preparo de solo: bloco 400 ou 500','subprocesso=100','bloco=400;500'],
['p-meiosi','Preparo no bloco 500 só vale para meiosi','subprocesso=100&bloco=500','','atencao'],
['l-bloco','Plantio: bloco 500','subprocesso=200','bloco=500'],
['b1','Estágios do bloco 1','bloco=1','estagio=FORM;1 BIS;1A;SEM;POUS;1IN;'+SOCA],
['b500','Estágios do bloco 500','bloco=500','estagio=REF;EXP'],
['b400','Estágios do bloco 400','bloco=400','estagio=REF;EXP'],
['p-ref','Preparo de reforma: grupo 110','subprocesso=100&estagio=REF','grupo=110'],
['p-exp','Preparo de expansão: grupo 120','subprocesso=100&estagio=EXP','grupo=120'],
['l-est','Plantio só em reforma ou expansão','subprocesso=200','estagio=REF;EXP'],
['replantio','Replantio em área FOR: verificar se o mapa de pós-plantio já foi feito','bloco=500&estagio=FORM&operacao=1069','','atencao'],
['l-grupo','Plantio: grupo manual ou mecanizado','subprocesso=200','grupo=210;220'],
['t-planta','Tratos planta: grupo 310','subprocesso=300&estagio=FORM;REF;EXP','grupo=310'],
['t-soca','Tratos soca: grupo 320','subprocesso=300&estagio='+SOCA,'grupo=320']
].map(([id,nome,se,en,nivel='erro'])=>({id,area:'os',nome,nivel,ativo:true,se:cd('processo=10&'+se),entao:cd(en)}));
// replantio não é cobrado como plantio novo
for(const g of SEMENTE)if(['b500','l-est'].includes(g.id))g.se.push({c:'operacao',op:'ne',v:'1069'});
const AUTO={os:[['o-arv','Operação precisa existir na árvore, no processo, subprocesso e grupo da O.S.'],['o-inat','Avisar operação marcada para inativar'],['o-area','Soma dos talhões fecha com a área total'],['o-dup','Mesma operação no mesmo talhão em duas O.S. abertas (compara os PDFs enviados juntos; não vale para a operação 1032 nem para a fazenda 999)'],['o-sist','Frente de drone ou aérea precisa estar com sistema 1-AÉREA']],
extra:[['x-un','Unidade aceita por equipamento (edite em Extra frete)'],['x-sem','Equipamento sem regra de unidade'],['x-moda','Preço diferente do usual da unidade'],['x-calc','Quantidade × preço = valor','tolCalc','Tolerância em R$',.06],['x-dup','Marcador lançado duas vezes','dup','Sobreposição mínima (%)',50],['x-leit','Soma lida = total do PDF','tolTot','Tolerância em R$',1]],
frete:[['f-preco','Preço pago bate com a faixa de km (edite em Preços)','tolFrete','Tolerância em R$/t',.006]]};
const on=id=>!cad.params?.off?.[id],par=(k,d)=>cad.params?.[k]??d;
const motor=()=>cad.motor??SEMENTE;
const limpo=(c,v)=>{let s=String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[\s.]/g,'');return c=='estagio'?s.replace(/^(REF|EXP|FORM?).*/,m=>m.startsWith('FOR')?'FORM':m.slice(0,3)):s};
const dnum=v=>typeof v=='number'?v:String(v).includes(',')?num(v):parseFloat(v);
function testa(k,r){const v=r[k.c],vals=Array.isArray(v)?v:[v],alvo=String(k.v).split(NUMS.includes(k.c)?';':/[;,]/).map(s=>s.trim()).filter(Boolean);
 if(k.op=='maior')return dnum(v)>dnum(alvo[0]);if(k.op=='menor')return dnum(v)<dnum(alvo[0]);
 const bate=vals.some(x=>alvo.some(a=>k.op=='contem'?limpo(k.c,x).includes(limpo(k.c,a)):NUMS.includes(k.c)?dnum(x)==dnum(a):limpo(k.c,x)==limpo(k.c,a)));return k.op=='ne'?!bate:bate}
const aplica=(g,r)=>g.se.every(k=>testa(k,r));
const viola=(g,r)=>aplica(g,r)&&!(g.entao.length&&g.entao.every(k=>testa(k,r)));
const ativas=a=>motor().filter(g=>g.area==a&&g.ativo&&g.tipo!='nota');
const frase=(area,g)=>{if(g.tipo=='nota')return'Conferência manual';const t=(l,v)=>l.map(k=>`${CAMPOS[area][k.c]} ${v||OPS[k.op]} ${k.v.replace(/;/g,' ou ')}`).join(' e ');
 return !g.entao.length?'Avisar quando '+t(g.se):(g.se.length?'Quando '+t(g.se)+', ':'Sempre: ')+g.entao.map(k=>`${CAMPOS[area][k.c]} precisa ${k.op=='ne'?'não ser':k.op=='e'?'ser':k.op=='contem'?'conter':k.op=='maior'?'ser maior que':'ser menor que'} ${k.v.replace(/;/g,' ou ')}`).join(' e ')};

// leitura do PDF da O.S. pelas posições das colunas
async function paginas(file){const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise,L=[];
 for(let n=1;n<=pdf.numPages;n++){const it=(await(await pdf.getPage(n)).getTextContent()).items.filter(i=>i.str.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:i.transform[5]})).sort((a,b)=>b.y-a.y);let g=[];
  const fl=()=>{if(g.length)L.push(Object.assign(g.sort((a,b)=>a.x-b.x),{pg:n}));g=[]};for(const i of it){if(g.length&&Math.abs(g[0].y-i.y)>2.5)fl();g.push(i)}fl()}return L}
function parseOS(L){const out={};let o=null,col=null,grupo='',op=null,m;
 for(const it of L){const l=it.map(i=>i.s).join(' ');
  if(m=l.match(/Ordem de servi[çc]o\s*-\s*(\d+)/i)){if(o?.n!==m[1]){col=null;grupo='';op=null}o=out[m[1]]??={n:m[1],talhoes:[],ops:[],visto:{},folhas:new Set()};continue}if(!o)continue;if(/^(Ordem de|Setor|Total|Grupo:|Atividade|Material|Observação)|^\d{1,6}[- ]/.test(l))o.folhas.add(it.pg);
  const pega=(k,re)=>{const z=l.match(re);if(z)o[k]=z[1].trim()};
  pega('abertura',/Abertura:\s*([\d/]+)/);pega('empresa',/Empresa:\s*(.+?)\s+Área Total/);pega('areaTotal',/Área Total:\s*([\d.]+(?:,\d+)?)/);pega('status',/Status:\s*(.+)$/);pega('frente',/Frente:\s*(.+?)\s+Tipo OS/);pega('tipo',/Tipo OS:\s*(.+)$/);pega('processo',/^Processo:\s*(\d+)/);pega('subprocesso',/SubProcesso:\s*(\d+)/);pega('subNome',/SubProcesso:\s*\d+\s+(.+)$/);
  if(/^Setor .*Talhao/.test(l)){const x=re=>it.find(i=>re.test(i.s))?.x;col=[x(/^Fazenda/)-5,x(/^Propriet/)-5,x(/^Bloco/)-5,x(/^Talhao/)-5,x(/^Estag/)-3,x(/^Perc/)-3,x(/^Área/)-6];continue}
  if(/^Total|^Grupo:/.test(l))col=null;
  if(col){const c=Array.from({length:8},()=>[]);for(const i of it)c[col.filter(x=>i.x>=x).length].push(i.s);const[,faz,,bl,tl,es,,ar]=c.map(a=>a.join(' '));
   if(/\d,\d\d$/.test(ar)&&es&&tl){const k=[faz,bl,tl,es,ar].join('|');if((o.visto[k]??=it.pg)===it.pg)o.talhoes.push({fazenda:faz.split(' ')[0],fzNome:faz,bloco:bl.split(' ')[0],blNome:bl,talhao:tl,estagio:es,area:num(ar)});continue}}
  if(m=l.match(/^Grupo:\s*(\d+)/)){grupo=m[1];continue}
  if((m=it[0].s.match(/^(\d+)-(.+)/))){if(it.some(i=>/^[\d.]+,\d{3}$/.test(i.s)))op?.material.push(m[1]);else if(m[1].length==4){op=o.ops.find(p=>p.operacao==m[1]&&p.grupo==grupo);if(!op){op={operacao:m[1],nome:m[2],grupo,material:[],sistema:it.find(i=>/^\d-\D/.test(i.s)&&i!==it[0])?.s||''};o.ops.push(op)}}}}
 return Object.values(out)}

function analisa(o){const P=new Map(),aplic=new Set();
 const add=(id,nivel,titulo,texto,onde='')=>{const k=['OS',o.n,id,texto].join('|'),p=P.get(k)||{k,nivel,titulo,texto,onde:new Set()};if(onde)p.onde.add(onde);P.set(k,p)};
 if(!o.talhoes.length||!o.ops.length)add('ler','erro','Leitura incompleta','Não consegui ler os talhões ou as operações. Confira esta O.S. manualmente.');
 if(on('o-area')&&o.areaTotal&&Math.abs(soma(o.talhoes,'area')-num(o.areaTotal))>.02)add('area','erro','Área não fecha',`Talhões somam ${N(soma(o.talhoes,'area'))} ha e a O.S. informa ${o.areaTotal}`);
 for(const op of o.ops){if(arv){const mesmas=arv.itens.filter(a=>a[5]==op.operacao),a=mesmas.find(a=>a[0]==o.processo&&a[1]==o.subprocesso&&a[3]==op.grupo);
   if(on('o-arv')&&!a)add('arv','erro','Operação fora da árvore',`${op.operacao} ${op.nome} não existe em ${o.processo}/${o.subprocesso}/${op.grupo} (processo/subprocesso/grupo). `+(mesmas.length?'Na árvore está em: '+[...new Set(mesmas.map(a=>a[0]+'/'+a[1]+'/'+a[3]))].join(', '):'Não está na árvore.'));
   if(on('o-inat')&&/inativar/i.test(a?.[7]))add('inat','atencao','Operação a inativar',`${op.operacao} ${op.nome}`)}
  for(const t of o.talhoes){const r={...o,...t,...op};for(const g of ativas('os'))if(aplica(g,r)){aplic.add(g.id);if(viola(g,r)){const campos=[...new Set([...g.se,...g.entao].map(k=>k.c))];add(g.id,g.nivel,g.nome,campos.map(c=>`${CAMPOS.os[c]}: ${[].concat(r[c]).join(', ')||'vazio'}`).join(' · '),'talhão '+t.talhao)}}}}
 const aberta=x=>!/encerr|cancel/i.test(x.status||''),chT=t=>t.fazenda+'|'+t.talhao;
 if(on('o-dup')&&aberta(o))for(const b of Object.values(osLista)){if(b.n==o.n||!aberta(b))continue;
  for(const op of o.ops)if(op.operacao!='1032'&&b.ops.some(x=>x.operacao==op.operacao))for(const t of o.talhoes)if(t.talhao!='999'&&t.fazenda!='999'&&b.talhoes.some(x=>chT(x)==chT(t)))add('dup','atencao','Possível duplicidade',`${op.operacao} ${op.nome} também está na O.S. ${b.n}, fazenda ${t.fzNome}`,'talhão '+t.talhao)}
 if(on('o-sist')&&/DRONE|A[EÉ]RE/i.test(o.frente||''))for(const op of o.ops)if(op.sistema&&!/^1-A[EÉ]REA/i.test(op.sistema))add('sist','erro','Sistema de aplicação',`Frente ${o.frente}: ${op.operacao} ${op.nome} está como ${op.sistema}. O correto é 1-AÉREA.`)
 const todos=[...P.values()],pend=todos.filter(p=>!cad.ok?.[p.k]);
 return{o,todos,pend,aplic,nivel:pend.some(p=>p.nivel=='erro')?'erro':pend.length?'atencao':'ok'}}

const selo=n=>`<span class="selo ${n}">${{erro:'Erro',atencao:'Atenção',ok:'Tudo certo'}[n]}</span>`;
function viewOS(){const A=Object.values(osLista).map(analisa).sort((a,b)=>'erro atencao ok'.indexOf(a.nivel)-'erro atencao ok'.indexOf(b.nivel)),q=n=>A.filter(a=>a.nivel==n).length,notas=motor().filter(g=>g.tipo=='nota'&&g.ativo&&g.area=='os');
 let h=`<p><small>Regras versão ${VERSAO}</small></p><div class="row"><label class="up">Enviar PDF de O.S.<input id="fos" type="file" accept="application/pdf" multiple hidden></label>${A.length?btn('os-copiar','Copiar pendências')+btn('os-limpar','Limpar','','w'):''}</div>`+(arv?'':`<button class="alert" data-a="rg-ir" data-v="arvore"><b>Importe a árvore de processos para conferir as operações</b><b>Importar</b></button>`);
 if(!A.length)return h+vazio('Comece aqui','Bloco, estágio, grupo e operação são conferidos na hora.','Envie uma ou várias O.S.');
 return h+`<div class="hero">O.S. analisadas<strong>${A.length}</strong><div><span>Com erro<b>${q('erro')}</b></span><span>Atenção<b>${q('atencao')}</b></span><span>Tudo certo<b>${q('ok')}</b></span></div></div>`+A.map(({o,todos,pend,aplic,nivel})=>`<details ${A.length==1?'open':''}><summary><span class="nm">O.S. ${E(o.n)}<small>Proc. ${E(o.processo)} · Sub ${E(o.subprocesso)} ${E(arv?.itens.find(a=>a[0]==o.processo&&a[1]==o.subprocesso)?.[2]||'')} · ${E(o.frente)} · ${E(o.areaTotal)} ha${o.folhas.size>1?' · '+o.folhas.size+' folhas':''}</small></span>${selo(nivel)}</summary>
 ${pend.map(p=>row(`${selo(p.nivel)} ${E(p.titulo)}`,E(p.texto)+(p.onde.size?'<br>'+E([...p.onde].join(', ')):''),btn('fix','Aceitar',p.k))).join('')}
 ${todos.filter(p=>cad.ok?.[p.k]).map(p=>row('Aceito: '+E(p.titulo),E(p.texto),btn('undo','Desfazer',p.k))).join('')}
 ${o.ops.map(p=>row(E(p.operacao+' '+p.nome),'Grupo '+E(p.grupo))).join('')}
 ${o.talhoes.map(t=>row(`Talhão ${E(t.talhao)} · ${E(t.fzNome)}`,`Bloco ${E(t.blNome)} · ${E(t.estagio)}`,`<b>${N(t.area)} ha</b>`)).join('')}
 <small>${aplic.size} regra(s) de condição se aplicaram a esta O.S.</small>${notas.map(g=>row('Conferir manualmente',E(g.nome))).join('')}</details>`).join('')}

function viewRegras(){const seg=`<div class="row">${[['os','O.S.'],['extra','Extra frete'],['frete','Fretistas'],['arvore','Árvore']].map(([v,t])=>btn('rg-area',t,v,rgArea==v?'p':'')).join('')}</div>`;
 if(rgArea=='arvore'){const g={};for(const a of arv?.itens||[])(g[`${a[1]} ${a[2]} / ${a[3]} ${a[4]}`]??=[]).push(a);
  return seg+`<div class="row"><label class="up">Importar árvore (PDF ou Excel)<input id="farv" type="file" accept=".pdf,.xlsx" hidden></label></div>`+(arv?`<p>${E(arv.nome)}, importada em ${E(arv.em)}. ${arv.itens.length} linhas.</p>`+Object.entries(g).map(([k,l])=>`<details><summary><span class="nm">${E(k)}</span><b>${l.length}</b></summary>${l.map(a=>row(E(a[5]+' '+a[6]),E(a[7]))).join('')}</details>`).join(''):'<div class="card">Nenhuma árvore importada.</div>')}
 const lista=motor().filter(g=>g.area==rgArea);
 return seg+`<h3>Suas regras</h3><div class="row">${btn('rg-edit','+ Nova regra','','p')}</div>`+(lista.map(g=>`<div class="card ${g.ativo?'':'off'}"><div class="r" style="border:0;padding:0"><span><b style="white-space:normal">${E(g.nome)}</b><small>${E(frase(rgArea,g))}</small></span>${g.tipo=='nota'?'':selo(g.nivel)}</div><div class="row" style="margin:10px 0 0">${btn('rg-edit','Editar',g.id)}${btn('rg-liga',g.ativo?'Desativar':'Ativar',g.id)}</div></div>`).join('')||'<div class="card">Nenhuma regra criada aqui ainda.</div>')+
 `<h3>Regras automáticas do app</h3>`+AUTO[rgArea].map(([id,t,k,rot,d])=>`<div class="card ${on(id)?'':'off'}">${E(t)}<div class="row" style="margin:10px 0 0">${btn('rg-auto',on(id)?'Desativar':'Ativar',id)}${k?btn('rg-par',`${rot}: ${N(par(k,d))}`,`${k}|${rot}|${par(k,d)}`):''}</div></div>`).join('')+
 (rgArea=='extra'?`<div class="card">Operações fora do total: ${E(cad.fora??'1088, 1097')}<div class="row" style="margin:10px 0 0">${btn('rg-fora','Editar')}</div></div>`:'')}

const sel=(l,v,attr)=>`<select ${attr}>${Object.entries(l).map(([k,t])=>`<option value="${k}" ${k==v?'selected':''}>${t}</option>`).join('')}</select>`;
function editor(){const g=ed,bloco=(p,t)=>`<h3>${t}</h3>${g[p].map((k,i)=>`<div class="cond">${sel(CAMPOS[g.area],k.c,`data-r="${p}.${i}.c"`)}${sel(OPS,k.op,`data-r="${p}.${i}.op"`)}<input data-r="${p}.${i}.v" value="${E(k.v)}" placeholder="Valor (separe por ;)">${btn('rg-menos','Remover',p+'.'+i,'w')}</div>`).join('')}${btn('rg-mais','+ Condição',p)}`;
 $('#dlg').innerHTML=`<h3>Regra</h3><label>Nome<input data-r="nome" value="${E(g.nome)}"></label><label>Tipo ${sel({auto:'O app confere sozinho',nota:'Lembrete para conferir manualmente'},g.tipo||'auto','data-r="tipo"')}</label>${g.tipo=='nota'?'':`<label>Gravidade ${sel({erro:'Erro',atencao:'Atenção'},g.nivel,'data-r="nivel"')}</label>${bloco('se','Quando')}${bloco('entao','Então precisa ser')}<p>Sem nada em "Então", o app apenas avisa quando o "Quando" acontecer.</p>`}<div class="w" id="re"></div><div class="row">${btn('rg-salvar','Salvar','','p')}${btn('rg-fechar','Cancelar')}${motor().some(x=>x.id==g.id)?btn('rg-excluir','Excluir','','w'):''}</div>`;
 if(!$('#dlg').open)$('#dlg').showModal()}
const gravaMotor=l=>{cad.motor=l;save('cad');draw()};

async function lerOS(files){msg='';for(const f of files){try{const l=parseOS(await paginas(f));if(!l.length)throw 0;for(const o of l)osLista[o.n]=o}catch(e){msg=`Não encontrei uma O.S. em ${f.name}.`}}draw()}
async function lerArvore(file){try{let itens=null;const pdf=/\.pdf$/i.test(file.name);if(pdf)itens=arvorePDF(await paginas(file));
 const wb=pdf?{SheetNames:[]}:XLSX.read(await file.arrayBuffer());
 const abas=wb.SheetNames.map((n,i)=>({n,h:wb.Workbook?.Sheets?.[i]?.Hidden?1:0})).sort((a,b)=>b.h-a.h);
 for(const{n}of abas){const L=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:''}),hi=L.findIndex(r=>r.includes('ID_OPER'));if(hi<0)continue;
  const ix=['COD_PROCESSO','COD_SUBPROCESSO','SUBPROCESSO','COD_GRUPO_OPER','DSC_GRUPO_OPER','ID_OPER','DSC_OPER','Obs'].map(c=>L[hi].indexOf(c));
  itens=L.slice(hi+1).map(r=>ix.map(i=>String(r[i]??'').trim())).filter(r=>/^\d+$/.test(r[5])&&/^\d+$/.test(r[1]))}
 if(!itens?.length)throw 0;const ch=a=>[a[0],a[1],a[3],a[5]].join('/'),antes=new Set(arv?.itens.map(ch)),depois=new Set(itens.map(ch));
 const novas=[...depois].filter(k=>!antes.has(k)).length,sai=[...antes].filter(k=>!depois.has(k)).length;
 for(const a of itens)a[7]||=arv?.itens.find(b=>ch(b)==ch(a)&&b[0]==a[0])?.[7]||'';
 arvNova={nome:file.name,em:new Date().toLocaleDateString('pt-BR'),itens};
 $('#dlg').innerHTML=`<h3>Substituir a árvore?</h3><p>${itens.length} linhas lidas. ${novas} novas e ${sai} removidas em relação à atual.</p><div class="row">${btn('rg-arv','Salvar','','p')}${btn('rg-fechar','Cancelar')}</div>`;$('#dlg').showModal()}
 catch(e){msg='Não consegui ler a árvore. A planilha precisa das colunas ID_OPER, COD_SUBPROCESSO e COD_GRUPO_OPER.';draw()}}

document.addEventListener('change',e=>{const t=e.target;if(t.id=='fos')lerOS([...t.files]);if(t.id=='farv'&&t.files[0])lerArvore(t.files[0]);
 const r=t.dataset?.r;if(!r)return;const[a,i,k]=r.split('.');if(k)ed[a][i][k]=t.value;else{ed[a]=t.value;if(a=='tipo')editor()}});
document.addEventListener('input',e=>{const r=e.target.dataset?.r;if(!r)return;const[a,i,k]=r.split('.');if(k=='v')ed[a][i].v=e.target.value;else if(a=='nome')ed.nome=e.target.value});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b)return;const{a,v}=b.dataset;
 if(a=='os-limpar'){osLista={};draw()}
 if(a=='os-copiar'){const t=Object.values(osLista).map(analisa).filter(x=>x.pend.length).map(x=>`O.S. ${x.o.n}\n`+x.pend.map(p=>`- ${p.titulo}: ${p.texto}${p.onde.size?' ('+[...p.onde].join(', ')+')':''}`).join('\n')).join('\n\n');navigator.clipboard.writeText(t||'Nenhuma pendência.').then(()=>b.textContent='Copiado')}
 if(a=='rg-area'){rgArea=v;draw()}if(a=='rg-ir'){tab='Regras';rgArea=v;draw()}
 if(a=='rg-edit'){ed=structuredClone(motor().find(g=>g.id==v)||{id:'u'+Date.now(),area:rgArea,nome:'',nivel:'erro',ativo:true,se:[],entao:[]});editor()}
 if(a=='rg-mais'){ed[v].push({c:Object.keys(CAMPOS[ed.area])[0],op:'e',v:''});editor()}
 if(a=='rg-menos'){const[p,i]=v.split('.');ed[p].splice(+i,1);editor()}
 if(a=='rg-fechar')$('#dlg').close();
 if(a=='rg-salvar'){const c=[...ed.se,...ed.entao];if(!ed.nome.trim()||(ed.tipo!='nota'&&(!c.length||c.some(k=>!k.v.trim())))){$('#re').textContent='Dê um nome e preencha ao menos uma condição, sem valores vazios.';return}
  const l=[...motor()],i=l.findIndex(g=>g.id==ed.id);i<0?l.push(ed):l[i]=ed;$('#dlg').close();gravaMotor(l)}
 if(a=='rg-excluir'){if(!b.dataset.sim){b.dataset.sim=1;b.textContent='Confirmar exclusão';return}$('#dlg').close();gravaMotor(motor().filter(g=>g.id!=ed.id))}
 if(a=='rg-liga')gravaMotor(motor().map(g=>g.id==v?{...g,ativo:!g.ativo}:g));
 if(a=='rg-auto'){const p=cad.params??={};(p.off??={})[v]=on(v)?1:0;save('cad');draw()}
 if(a=='rg-par'){const[k,r,atual]=v.split('|');form(r,[['n',r,atual.replace('.',',')]],o=>{(cad.params??={})[k]=num(o.n);save('cad')})}
 if(a=='rg-fora')form('Operações fora do total',[['f','Códigos separados por vírgula',cad.fora??'1088, 1097']],o=>{cad.fora=o.f;save('cad')});
 if(a=='rg-arv'){$('#dlg').close();try{const{error}=await sb.from('terceiros_config').upsert({chave:'arvore',valor:arvNova,atualizado_em:new Date().toISOString()});if(error)throw error;arv=arvNova;msg=''}catch(x){msg='Não foi possível salvar a árvore.'}draw()}});
