(()=>{
const ta=query,coarse=()=>matchMedia('(pointer:coarse)').matches;

const sbS=$('sbstate'),sbT=$('sbtime'),sbR=$('sbrows'),sbE=$('sbsess');
const fmtMs=ms=>ms<1000?Math.round(ms)+' ms':(ms/1000).toFixed(2)+' s';
let tick=null,t0=0;
const setS=(cls,txt,title)=>{sbS.className='sbs '+cls;sbS.textContent=txt;sbS.title=title||''};
window.SB={errFlag:false,
 start(){clearInterval(tick);t0=performance.now();setS('run','⏳ Executando…');sbR.textContent='▤ —';sbT.textContent='⏱ 0 ms';
  tick=setInterval(()=>{sbT.textContent='⏱ '+fmtMs(performance.now()-t0)},100)},
 ok(ms,rows){clearInterval(tick);setS('ok','● Pronto');sbT.textContent='⏱ '+fmtMs(ms);
  sbR.textContent=rows==null?'▤ —':'▤ '+Number(rows).toLocaleString('pt-BR')+(rows===1?' linha':' linhas')},
 err(ms,msg){clearInterval(tick);setS('er','✖ Erro',msg||'');sbT.textContent='⏱ '+fmtMs(ms);sbR.textContent='▤ 0 linhas'}
};
setS('ok','● Pronto');sbT.textContent='⏱ —';sbR.textContent='▤ —';
const sess=()=>{const v=db?'postgres_mem':'sessão_local';if(sbE.dataset.v!==v){sbE.dataset.v=v;sbE.textContent='sessão: '+v;
 sbE.title=db?'Banco PostgreSQL (PGlite) em memória neste navegador':'Sem banco carregado: só edição local dos scripts'}};
sess();setInterval(sess,500);

const PRESETS={
 create:{title:'CREATE TABLE',kind:'ddl',sql:'-- 1) Estrutura: criação das tabelas\nCREATE TABLE IF NOT EXISTS clientes (\n    id serial PRIMARY KEY,\n    nome text NOT NULL,\n    criado_em timestamp DEFAULT now()\n);\n'},
 seed:{title:'SEED / INSERT',kind:'sql',sql:'-- 2) Carga inicial (seed)\nINSERT INTO clientes (nome) VALUES\n    (\'Ana\'),\n    (\'Bruno\');\n'},
 query:{title:'CONSULTAS',kind:'sql',sql:'-- 3) Consultas de teste\nSELECT * FROM clientes;\n'}
};
function addPreset(k){
 const ks=k==='all'?['create','seed','query']:[k];let first=null;
 for(const x of ks){const p=PRESETS[x],t=mkTab(p.sql,p.title,0,p.kind);QT.tabs.push(t);if(!first)first=t}
 renderTabs();activate(first);
}
{const nm=$('nmenu');
 nm.insertAdjacentHTML('beforeend','<div style="height:1px;background:var(--bd);margin:4px 2px"></div>'+
 '<button role="menuitem" data-p="create"><span class="qk ddl">DDL</span><b>CREATE TABLE</b><span class="d">Aba pronta para criar as tabelas</span></button>'+
 '<button role="menuitem" data-p="seed"><span class="qk sql">SQL</span><b>SEED / INSERT</b><span class="d">Aba para a carga inicial de dados</span></button>'+
 '<button role="menuitem" data-p="query"><span class="qk sql">SQL</span><b>CONSULTAS</b><span class="d">Aba para as consultas de teste</span></button>'+
 '<button role="menuitem" data-p="all"><span class="qk sql">3×</span><b>Pacote completo</b><span class="d">CREATE TABLE + SEED + CONSULTAS, nesta ordem</span></button>');
 nm.addEventListener('click',e=>{const b=e.target.closest('button[data-p]');if(b){nm.hidden=true;addPreset(b.dataset.p)}});}

function moveTab(d){
 const i=QT.tabs.indexOf(QT.active),j=i+d;if(i<0||j<0||j>=QT.tabs.length)return;
 if(!!QT.tabs[j].pinned!==!!QT.tabs[i].pinned)return;
 [QT.tabs[i],QT.tabs[j]]=[QT.tabs[j],QT.tabs[i]];renderTabs();persist();
}

async function runAll(){
 const act=QT.active;
 if(!db){setMsg(act,'Primeiro carregue um banco (ou crie um vazio).','error');return}
 saveView();
 const tabs=QT.tabs.filter(t=>t.sql.trim()&&!t.sql.trim().startsWith('\\'));
 if(!tabs.length){setMsg(act,'Não há scripts para executar.','muted');return}
 const go=async()=>{
  SB.start();const t00=performance.now();let rows=0,lastSet=null,n=0;
  for(const t of tabs){
   t.running++;syncTabs();let failed=null;
   try{
    if(TX.open)await db.exec('SAVEPOINT pq');
    let out;
    try{out=await db.exec(t.sql,{rowMode:'array'});if(TX.open)try{await db.exec('RELEASE pq')}catch(_){}}
    catch(e){if(TX.open)try{await db.exec('ROLLBACK TO pq;RELEASE pq')}catch(_){}throw e}
    if(/\b(commit|rollback|abort)\b/i.test(t.sql)){TX.open=false;TX.stack=[];updUndo()}
    const sets=out.filter(o=>o.fields&&o.fields.length);
    const aff=out.reduce((a,o)=>a+((o.fields&&o.fields.length)?o.rows.length:(o.affectedRows||0)),0);
    rows+=aff;
    if(sets.length){setSets(t,sets.map(newSet));lastSet=t}
    else setResults(t,'Comando executado com sucesso ('+aff+' linha(s) afetada(s)).','');
    setMsg(t,'Executada na sequência.','muted');n++;
   }catch(err){failed=err}
   finally{t.running--;syncTabs()}
   if(failed){
    setResults(t,'','');setMsg(t,failed.message+' (aba "'+t.title+'")','error');
    SB.err(performance.now()-t00,failed.message);
    try{await afterChange()}catch(_){}
    activate(t,false);document.querySelector('[data-tab=p-res]').click();return;
   }
  }
  try{await afterChange()}catch(_){}
  const ms=performance.now()-t00;SB.ok(ms,rows);
  activate(lastSet||act,false);
  setMsg(QT.active,'Executadas '+n+(n===1?' aba':' abas')+' em '+Math.round(ms)+' ms.','muted');
  document.querySelector('[data-tab=p-res]').click();
 };
 const risky=tabs.filter(t=>/\b(drop|truncate)\b/i.test(t.sql.replace(/--.*$/gm,'')));
 if(risky.length)askConfirmInfo({icon:'⚠',title:'Executar todas as abas',text:'Há DROP/TRUNCATE em: '+risky.map(t=>t.title).join(', ')+'. Esses comandos rodam em sequência, sem desfazer.',ok:'Executar',danger:true},go,null);
 else go();
}

const S=(l,t,k,c)=>({l,t,k,c});
const SNIPS=[
 S('SELECT * FROM','SELECT *\nFROM ${1:tabela}\nLIMIT ${2:100};','stmt','q'),
 S('WHERE','WHERE ${1:coluna} = ${2:valor}','clause','q'),
 S('INNER JOIN','INNER JOIN ${1:tabela} ${2:t2}\n    ON ${3:t1.id} = ${4:t2.id}','clause','q'),
 S('LEFT JOIN','LEFT JOIN ${1:tabela} ${2:t2}\n    ON ${3:t1.id} = ${4:t2.id}','clause','q'),
 S('GROUP BY','GROUP BY ${1:coluna}','clause','q'),
 S('ORDER BY','ORDER BY ${1:coluna} ${2:DESC}','clause','q'),
 S('LIMIT','LIMIT ${1:10}','clause','q'),
 S('COUNT por grupo','SELECT ${1:coluna}, COUNT(*) AS total\nFROM ${2:tabela}\nGROUP BY 1\nORDER BY total DESC;','stmt','q'),
 S('WITH (CTE)','WITH ${1:cte} AS (\n    SELECT ${2:*}\n    FROM ${3:tabela}\n)\nSELECT *\nFROM ${4:cte};','stmt','q'),
 S('CREATE TABLE','CREATE TABLE ${1:tabela} (\n    id SERIAL PRIMARY KEY,\n    ${2:nome} ${3:TEXT} NOT NULL,\n    ${4:criado_em} TIMESTAMP DEFAULT now()\n);','stmt','d'),
 S('ALTER TABLE','ALTER TABLE ${1:tabela}\n    ADD COLUMN ${2:coluna} ${3:TEXT};','stmt','d'),
 S('FOREIGN KEY','FOREIGN KEY (${1:coluna}) REFERENCES ${2:tabela} (${3:id})','clause','d'),
 S('CREATE INDEX','CREATE INDEX ${1:idx_nome} ON ${2:tabela} (${3:coluna});','stmt','d'),
 S('CREATE VIEW','CREATE VIEW ${1:minha_view} AS\nSELECT ${2:*}\nFROM ${3:tabela};','stmt','d'),
 S('DROP TABLE','DROP TABLE IF EXISTS ${1:tabela};','stmt','d'),
 S('INSERT INTO','INSERT INTO ${1:tabela} (${2:col1}, ${3:col2})\nVALUES (${4:\'valor1\'}, ${5:\'valor2\'});','stmt','s'),
 S('INSERT várias linhas','INSERT INTO ${1:tabela} (${2:col1}, ${3:col2})\nVALUES\n    (${4:\'a\'}, ${5:1}),\n    (${6:\'b\'}, ${7:2});','stmt','s'),
 S('INSERT + series','INSERT INTO ${1:tabela} (${2:coluna})\nSELECT ${3:\'item \'} || g\nFROM generate_series(1, ${4:10}) AS g;','stmt','s'),
 S('UPDATE','UPDATE ${1:tabela}\nSET ${2:coluna} = ${3:valor}\nWHERE ${4:condicao};','stmt','s'),
 S('DELETE FROM','DELETE FROM ${1:tabela}\nWHERE ${2:condicao};','stmt','s')
];
const ctxOf=t=>{if(!t)return'q';const n=t.title||'';
 if(t.kind==='ddl')return'd';
 if(/seed|insert|carga|dados|popul/i.test(n))return's';return'q'};
const CTXN={q:'Consulta',d:'Estrutura',s:'Carga'};
let chipKey='',SN=null;const showAll=false;
function renderChips(force){
 const c=ctxOf(QT&&QT.active),key=c+'|'+showAll;
 if(!force&&key===chipKey)return;chipKey=key;
 const box=$('chips');box.textContent='';
 const lb=document.createElement('span');lb.className='cl';lb.textContent=showAll?'Todos':CTXN[c];box.appendChild(lb);
 for(const s of SNIPS){
  if(!showAll&&s.c!==c)continue;
  const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=s.l;
  b.title='Inserir '+s.l+' (Tab avança entre os campos)';
  b.onmousedown=e=>e.preventDefault();
  b.onclick=()=>insertSnip(s);
  box.appendChild(b);
 }
}
window.CHIPS={sync:()=>renderChips()};
function parseTpl(txt){
 const ph=[];let out='';const re=/\$\{(\d+):([^}]*)\}|\$0/g;let last=0,m;
 while((m=re.exec(txt))){out+=txt.slice(last,m.index);
  if(m[0]==='$0'){ph.push({n:99,s:out.length,e:out.length})}
  else{ph.push({n:+m[1],s:out.length,e:out.length+m[2].length});out+=m[2]}
  last=m.index+m[0].length}
 out+=txt.slice(last);ph.sort((a,b)=>a.n-b.n);return{text:out,ph};
}
function insertSnip(sn){
 const v=ta.value;let s=ta.selectionStart,e=ta.selectionEnd;
 const ls=v.lastIndexOf('\n',s-1)+1,le0=v.indexOf('\n',e),le=le0<0?v.length:le0;
 const indent=(v.slice(ls).match(/^[ \t]*/)||[''])[0];
 let pre='',a=s,b=e;
 const lineBlank=v.slice(ls,le).trim()==='';
 if(s!==e){}
 else if(lineBlank){a=b=s;}
 else{a=b=le;pre=sn.k==='clause'?'\n'+indent:'\n\n'}
 const ind=(s!==e||!lineBlank&&pre===''?indent:indent);
 const body=sn.t.replace(/\n/g,'\n'+ind);
 const p=parseTpl(body),base=a+pre.length;
 const full=pre+p.text;
 ta.focus();ta.setSelectionRange(a,b);
 let ok=false;try{ok=document.execCommand('insertText',false,full)}catch(_){}
 if(!ok||ta.value.slice(a,a+full.length)!==full){ta.setRangeText(full,a,b,'end');ta.dispatchEvent(new Event('input',{bubbles:true}))}
 refresh();persist();
 const ph=p.ph.map(x=>({s:base+x.s,e:base+x.e}));
 const end=base+p.text.length;
 if(ph.length){SN={ph,i:0,end,len:ta.value.length};ta.setSelectionRange(ph[0].s,ph[0].e)}
 else{SN=null;ta.setSelectionRange(end,end)}
}
ta.parentNode.addEventListener('keydown',e=>{
 if(!SN||e.key!=='Tab'||e.ctrlKey||e.altKey||e.metaKey)return;
 const sg=$('sqlsuggest');if(sg&&!sg.hidden)return;
 e.preventDefault();e.stopImmediatePropagation();
 const j=SN.i+(e.shiftKey?-1:1);
 if(j<0)return;
 if(j>=SN.ph.length){const p=SN.end;SN=null;ta.setSelectionRange(p,p);return}
 SN.i=j;ta.setSelectionRange(SN.ph[j].s,SN.ph[j].e);
},true);
ta.addEventListener('input',()=>{
 if(!SN)return;
 const d=ta.value.length-SN.len,cur=SN.ph[SN.i],c=ta.selectionStart;
 if(d===0)return;
 if(c<cur.s||c>cur.e+d){SN=null;return}
 const oe=cur.e;cur.e+=d;
 SN.ph.forEach((p,k)=>{if(k!==SN.i&&p.s>=oe){p.s+=d;p.e+=d}});
 if(SN.end>=oe)SN.end+=d;SN.len=ta.value.length;
});
ta.addEventListener('keydown',e=>{if(SN&&e.key==='Escape')SN=null});

const fb=$('fbar'),fq=$('fq'),frp=$('frp'),fcs=$('fcs'),fre=$('fre'),fall=$('fall'),fcnt=$('fcnt');
function mkRe(){
 const q=fq.value;if(!q)return null;
 try{return new RegExp(fre.checked?q:q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'+(fcs.checked?'':'i')+(fre.checked?'m':''))}catch(e){return false}
}
function hits(text,re){const r=[];re.lastIndex=0;let m;while((m=re.exec(text))){if(m[0]===''){re.lastIndex++;continue}r.push([m.index,m.index+m[0].length])}return r}
const scope=()=>fall.checked?QT.tabs:[QT.active];
function updCnt(){
 if(fb.hidden)return;
 const re=mkRe();if(re===null){fcnt.textContent='';return}
 if(re===false){fcnt.textContent='regex inválida';return}
 saveView();let n=0,tb=0;
 for(const t of scope()){const k=hits(t.sql,re).length;n+=k;if(k)tb++}
 fcnt.textContent=n?n+(n===1?' resultado':' resultados')+(fall.checked&&tb>1?' · '+tb+' abas':''):'Sem resultados';
}
function showSel(s,e){
 const c=coarse();if(c)ta.readOnly=true;
 ta.focus();ta.setSelectionRange(s,e);
 const y=(ta.value.slice(0,s).split('\n').length-1)*21;
 if(y<ta.scrollTop||y>ta.scrollTop+ta.clientHeight-42)ta.scrollTop=Math.max(0,y-ta.clientHeight/2);
 if(c)setTimeout(()=>{ta.readOnly=false},900);
}
function findGo(dir){
 const re=mkRe();if(re===null)return;if(re===false){fcnt.textContent='regex inválida';return}
 saveView();
 const tabs=scope(),ai=tabs.indexOf(QT.active),n=tabs.length;
 const cs=ta.selectionStart,ce=ta.selectionEnd;
 for(let k=0;k<=n;k++){
  const t=tabs[((ai+k*dir)%n+n)%n];let ms=hits(t.sql,re);
  if(k===0)ms=ms.filter(m=>dir>0?m[0]>=ce:m[1]<=cs);
  if(!ms.length)continue;
  const m=dir>0?ms[0]:ms[ms.length-1];
  if(t!==QT.active)activate(t,false);
  showSel(m[0],m[1]);updCnt();return;
 }
 fcnt.textContent='Sem resultados';
}
function setActiveText(txt){
 if(coarse()){ta.value=txt;ta.dispatchEvent(new Event('input',{bubbles:true}))}
 else{ta.focus();ta.setSelectionRange(0,ta.value.length);let ok=false;try{ok=document.execCommand('insertText',false,txt)}catch(_){}
  if(!ok||ta.value!==txt){ta.value=txt;ta.dispatchEvent(new Event('input',{bubbles:true}))}}
 refresh();persist();
}
function repl(text,re,rep){return fre.checked?text.replace(re,rep):text.replace(re,()=>rep)}
function replaceOne(){
 const re=mkRe();if(!re)return;
 const s=ta.selectionStart,e=ta.selectionEnd,sel=ta.value.slice(s,e);
 const one=new RegExp('^(?:'+re.source+')$',re.flags.replace('g',''));
 if(sel&&one.test(sel)){
  const out=fre.checked?sel.replace(one,frp.value):frp.value;
  ta.focus();ta.setSelectionRange(s,e);let ok=false;try{ok=document.execCommand('insertText',false,out)}catch(_){}
  if(!ok){ta.setRangeText(out,s,e,'end');ta.dispatchEvent(new Event('input',{bubbles:true}))}
  refresh();persist();ta.setSelectionRange(s+out.length,s+out.length);
 }
 findGo(1);
}
function replaceAll(){
 const re=mkRe();if(re===null)return;if(re===false){fcnt.textContent='regex inválida';return}
 saveView();let total=0,tb=0;
 for(const t of scope()){
  const k=hits(t.sql,re).length;if(!k)continue;
  const out=repl(t.sql,re,frp.value);total+=k;tb++;
  if(t===QT.active)setActiveText(out);else{t.sql=out;persist()}
 }
 fcnt.textContent=total?total+(total===1?' substituição':' substituições')+(tb>1?' em '+tb+' abas':''):'Sem resultados';
 if(total)setMsg(QT.active,fcnt.textContent+'.','muted');
}
function openFind(){
 fb.hidden=false;
 const sel=ta.value.slice(ta.selectionStart,ta.selectionEnd);
 if(sel&&sel.length<=120&&!sel.includes('\n'))fq.value=sel;
 fq.focus();fq.select();updCnt();
}
function closeFind(){fb.hidden=true;ta.focus()}
$('fx').onclick=closeFind;$('fnext').onclick=()=>findGo(1);$('fprev').onclick=()=>findGo(-1);
$('frone').onclick=replaceOne;$('frall').onclick=replaceAll;
[fq,fcs,fre,fall].forEach(x=>x.addEventListener('input',updCnt));
[fcs,fre,fall].forEach(x=>x.addEventListener('change',updCnt));
fb.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeFind()}
 else if(e.key==='Enter'&&e.target===fq){e.preventDefault();findGo(e.shiftKey?-1:1)}
 else if(e.key==='Enter'&&e.target===frp){e.preventDefault();replaceOne()}
});
{let tm=null;ta.addEventListener('input',()=>{if(fb.hidden)return;clearTimeout(tm);tm=setTimeout(updCnt,200)})}
ta.addEventListener('keydown',e=>{if(e.key==='F3'&&!fb.hidden){e.preventDefault();findGo(e.shiftKey?-1:1)}});
document.addEventListener('keydown',e=>{
 if(!QT||!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
 if(e.code==='KeyL'){e.preventDefault();formatQuery()}
 else if(e.code==='KeyF'){e.preventDefault();openFind()}
});

const PJK='pgplayground.projects.v1',pdlg=$('pjdlg'),pjm=(t,c)=>{const m=$('pjmsg');m.textContent=t||'';m.className=c||''};
const pjLoad=()=>{try{const o=JSON.parse(localStorage.getItem(PJK)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return{}}};
const pjStore=o=>{try{localStorage.setItem(PJK,JSON.stringify(o));return true}catch(e){pjm('Não foi possível salvar: '+e.message,'er');return false}};
const curTabs=()=>{saveView();return QT.tabs.map(t=>({t:t.title,k:t.kind,s:t.sql}))};
const when=n=>new Date(n).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'});
function loadTabs(arr,replace){
 const list=arr.filter(x=>x&&typeof x.s==='string').map(x=>mkTab(x.s,String(x.t||'').slice(0,40),0,x.k));
 if(!list.length)return 0;
 if(replace){QT.tabs=[];QT.active=null}
 QT.tabs.push(...list);renderTabs();activate(list[0],false);persist();return list.length;
}
function btn(txt,fn,cls){const b=document.createElement('button');b.type='button';b.className=cls||'sec mini';b.textContent=txt;b.onclick=fn;return b}
function renderProjects(){
 const box=$('pjlist'),all=pjLoad(),names=Object.keys(all).sort((a,b)=>(all[b].at||0)-(all[a].at||0));
 box.textContent='';
 if(!names.length){const p=document.createElement('small');p.className='muted';p.textContent='Nenhum projeto salvo ainda. Dê um nome e toque em “Salvar abas”.';box.appendChild(p);return}
 for(const nm of names){
  const p=all[nm],row=document.createElement('div');row.className='pj';
  const l=document.createElement('div');l.className='nm';
  const b=document.createElement('b');b.textContent=nm;const sm=document.createElement('small');sm.textContent=(p.tabs||[]).length+' aba(s) · '+when(p.at||0);
  l.append(b,sm);row.appendChild(l);
  row.appendChild(btn('Abrir',()=>{
   const has=QT.tabs.some(t=>t.sql.trim());
   if(has&&!confirm('Substituir as abas atuais pelas do projeto “'+nm+'”? Salve antes se quiser manter o que está aberto.'))return;
   if(loadTabs(p.tabs||[],true)){$('pjname').value=nm;pdlg.close()}
  },'mini'));
  row.appendChild(btn('ZIP',()=>exportZip(nm,p.tabs||[])));
  row.appendChild(btn('CW1',async()=>{const c=await cwEncode(nm,p.tabs||[]);$('pjcode').value=c;copyText(c);pjm('Código CW1 de “'+nm+'” gerado e copiado.','ok')}));
  row.appendChild(btn('Excluir',()=>{if(!confirm('Excluir o projeto “'+nm+'”?'))return;const o=pjLoad();delete o[nm];if(pjStore(o))renderProjects()}));
  box.appendChild(row);
 }
}
function pjSave(){
 let nm=$('pjname').value.trim();if(!nm)nm='Projeto '+new Date().toLocaleDateString('pt-BR');
 const o=pjLoad();
 if(o[nm]&&!confirm('Já existe um projeto chamado “'+nm+'”. Sobrescrever?'))return;
 o[nm]={at:Date.now(),tabs:curTabs()};
 if(pjStore(o)){$('pjname').value=nm;renderProjects();pjm('Projeto “'+nm+'” salvo com '+o[nm].tabs.length+' aba(s).','ok')}
}
let CRC=null;
function crc32(u){if(!CRC){CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC[n]=c>>>0}}
 let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function makeZip(files){
 const enc=new TextEncoder(),d=new Date();
 const dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF,dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF;
 const parts=[],cen=[];let off=0;
 for(const f of files){
  const nb=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
  const h=new DataView(new ArrayBuffer(30));
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);
  h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nb.length,true);h.setUint16(28,0,true);
  parts.push(new Uint8Array(h.buffer),nb,f.data);
  const c=new DataView(new ArrayBuffer(46));
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);
  c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nb.length,true);c.setUint32(42,off,true);
  cen.push(new Uint8Array(c.buffer),nb);
  off+=30+nb.length+sz;
 }
 const cs=cen.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));
 e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
 return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:'application/zip'});
}
function exportZip(name,arr){
 const enc=new TextEncoder(),pad=String(arr.length).length<2?2:String(arr.length).length;
 const files=arr.map((x,i)=>({name:String(i+1).padStart(pad,'0')+'_'+slug(x.t||'aba')+'.sql',data:enc.encode(x.s||'')}));
 if(!files.length){pjm('Não há abas para exportar.','er');return}
 files.push({name:'LEIA-ME.txt',data:enc.encode('Projeto: '+name+'\nExportado pelo PostgreSQL SQL Playground em '+new Date().toLocaleString('pt-BR')+'\nExecute os arquivos .sql na ordem numérica (CREATE TABLE → SEED → CONSULTAS).\n')});
 download(slug(name)+'.zip',makeZip(files));pjm('ZIP gerado com '+arr.length+' script(s).','ok');
}
const b64u=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const pipe=async(u,S)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer());
async function cwEncode(name,arr){
 let raw=new TextEncoder().encode(JSON.stringify({v:1,n:name,t:arr.map(x=>[x.t,x.k,x.s])})),f=0;
 if(window.CompressionStream){try{raw=await pipe(raw,CompressionStream);f=1}catch(e){f=0}}
 const o=new Uint8Array(raw.length+1);o[0]=f;o.set(raw,1);return 'CW1:'+b64u(o);
}
async function cwDecode(code){
 const m=/CW1:([A-Za-z0-9_-]+)/.exec(code);if(!m)throw new Error('Código inválido: ele deve começar com CW1:');
 let u=unb64u(m[1]);const f=u[0];u=u.subarray(1);
 if(f===1){if(!window.DecompressionStream)throw new Error('Este navegador não consegue abrir códigos compactados.');u=await pipe(u,DecompressionStream)}
 const o=JSON.parse(new TextDecoder().decode(u));
 if(!o||!Array.isArray(o.t))throw new Error('Código CW1 sem scripts.');
 return{name:String(o.n||'Importado'),tabs:o.t.map(x=>({t:x[0],k:x[1],s:x[2]}))};
}
async function copyText(t){
 try{await navigator.clipboard.writeText(t);return true}catch(e){}
 const c=$('pjcode');c.value=t;c.focus();c.select();try{return document.execCommand('copy')}catch(_){return false}
}
const openProjects=()=>{renderProjects();pjm('');pdlg.showModal()};
$('pjclose').onclick=()=>pdlg.close();
pdlg.addEventListener('click',e=>{if(e.target===pdlg)pdlg.close()});
$('pjsave').onclick=pjSave;
$('pjname').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();pjSave()}});
$('pjzip').onclick=()=>exportZip($('pjname').value.trim()||'scripts_sql',curTabs());
$('pjcw').onclick=async()=>{try{const c=await cwEncode($('pjname').value.trim()||'Projeto',curTabs());$('pjcode').value=c;
 const ok=await copyText(c);pjm(ok?'Código CW1 gerado e copiado ('+c.length+' caracteres).':'Código CW1 gerado. Copie o texto acima.','ok')}catch(e){pjm(e.message,'er')}};
$('pjcopy').onclick=async()=>{const t=$('pjcode').value.trim();if(!t){pjm('Não há código para copiar.','er');return}const ok=await copyText(t);pjm(ok?'Copiado.':'Selecione o texto e copie manualmente.',ok?'ok':'er')};
$('pjimp').onclick=async()=>{try{const r=await cwDecode($('pjcode').value);const n=loadTabs(r.tabs,false);
 if(!n)throw new Error('Nenhum script encontrado no código.');pjm('Importadas '+n+' aba(s) de “'+r.name+'”. Elas foram adicionadas ao final das abas atuais.','ok');pdlg.close()}catch(e){pjm('Falha ao importar: '+e.message,'er')}};

{const find=n=>[...document.querySelectorAll('#menubar .dbmenu')].find(x=>x.querySelector('summary').textContent.trim()===n);
 const add=(menu,items)=>{const d=find(menu);if(!d)return;const drop=d.querySelector('.drop');
  const sep=document.createElement('div');sep.className='menu-sep';drop.appendChild(sep);
  for(const [txt,key,fn] of items){const b=document.createElement('button');b.type='button';b.innerHTML=txt+(key?' <small>'+key+'</small>':'');
   b.onclick=()=>{d.open=false;fn()};drop.appendChild(b)}};
 add('Arquivo',[['Projetos, ZIP e código CW1…','',openProjects]]);
 add('Editar',[['Buscar e substituir','Alt+F',openFind]]);
 add('SQL Editor',[['Executar todas as abas','',runAll],['Mover aba para a esquerda','',()=>moveTab(-1)],['Mover aba para a direita','',()=>moveTab(1)],
  ['Nova aba: CREATE TABLE','',()=>addPreset('create')],['Nova aba: SEED / INSERT','',()=>addPreset('seed')],['Nova aba: CONSULTAS','',()=>addPreset('query')],['Pacote: CREATE + SEED + CONSULTAS','',()=>addPreset('all')]]);
 const fmtB=document.querySelector('#menubar [data-quick=format] small');if(fmtB)fmtB.textContent='Alt+L';
 const g=[...document.querySelectorAll('#kbd .list .g')].find(x=>x.textContent.trim()==='Tela');
 if(g)g.insertAdjacentHTML('beforebegin','<div class="g">Busca, formato e snippets</div>'+
  '<div><kbd>Alt</kbd><kbd>L</kbd></div><div>Formatar SQL (palavras-chave em maiúsculas e quebras de linha)</div>'+
  '<div><kbd>Alt</kbd><kbd>F</kbd></div><div>Buscar e substituir (aba atual ou todas)</div>'+
  '<div><kbd>Tab</kbd></div><div>Após inserir um chip: avançar para o próximo campo (Shift+Tab volta)</div>');}

renderChips(true);
})();
