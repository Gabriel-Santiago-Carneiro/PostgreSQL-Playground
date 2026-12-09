const QKEY='pgplayground.queryTabs.v1',EMPTY_RES='Carregue um banco e execute uma consulta.';
let persistTimer=null;
function mkTab(sql,title,id,kind){kind=kind==='ddl'?'ddl':'sql';
 const n=id||++QT.seq;if(n>QT.seq)QT.seq=n;
 return{id:n,kind,title:title||'Janela',pinned:false,sql:sql||'',saved:sql||'',ss:0,se:0,st:0,sl:0,rt:0,res:EMPTY_RES,resCls:'muted',sets:null,msg:'',msgCls:'muted',running:0,auto:false};
}
function setResults(tab,html,cls){tab.sets=null;tab.res=html;tab.resCls=cls;if(tab===QT.active)showResults(tab)}
function setSets(tab,sets){tab.sets=sets;tab.res='';tab.resCls='';if(tab===QT.active)showResults(tab)}
function setMsg(tab,txt,cls){tab.msg=txt;tab.msgCls=cls;if(tab===QT.active){message.textContent=txt;message.className=cls}}
let lastSig='',savedMsg='';
const tabsSig=()=>JSON.stringify(QT.tabs.map(t=>[t.id,t.kind,t.title,t.sql,!!t.pinned]));
function markDirty(){
 if(!QT)return;
 const dirty=tabsSig()!==lastSig;
 $('qsave').classList.toggle('dirty',dirty);
 const st=$('qsst');st.textContent=dirty?'● Alterações não salvas':savedMsg;st.className=dirty?'dirty':'';
 for(const el of $('qtabs').children){const t=QT.tabs.find(x=>String(x.id)===el.dataset.id);if(t)el.classList.toggle('dirty',t.sql!==t.saved)}
}
function saveScripts(){
 if(!QT)return;saveView();
 try{localStorage.setItem(QKEY,JSON.stringify({seq:QT.seq,active:QT.active&&QT.active.id,at:Date.now(),
  tabs:QT.tabs.map(t=>({id:t.id,kind:t.kind,title:t.title,sql:t.sql,pinned:!!t.pinned}))}))}
 catch(e){setMsg(QT.active,'Não foi possível salvar os scripts: '+e.message,'error');return}
 QT.tabs.forEach(t=>t.saved=t.sql);lastSig=tabsSig();
 const n=QT.tabs.length;savedMsg='✓ Salvo às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+' · '+n+(n===1?' aba':' abas');
 markDirty();
}
function persist(){clearTimeout(persistTimer);persistTimer=setTimeout(markDirty,150)}
function saveView(){
 const t=QT&&QT.active;if(!t)return;
 t.sql=query.value;t.ss=query.selectionStart;t.se=query.selectionEnd;t.st=query.scrollTop;t.sl=query.scrollLeft;t.rt=results.scrollTop;
}
function activate(t,focus){
 if(QT.active&&QT.active!==t)saveView();
 QT.active=t;
 document.body.dataset.kind=t.kind;$('run').textContent=t.kind==='ddl'?'▶ Executar estrutura':'▶ Executar SQL';
 $('edh').textContent=t.kind==='ddl'?'2. Estrutura — criar e alterar objetos':'2. Escreva sua consulta';
 query.value=t.sql;refresh();
 const n=t.sql.length;query.setSelectionRange(Math.min(t.ss,n),Math.min(t.se,n));
 query.scrollTop=hl.scrollTop=t.st;query.scrollLeft=hl.scrollLeft=t.sl;
 showResults(t);results.scrollTop=t.rt;
 message.textContent=t.msg;message.className=t.msgCls;
 syncTabs();persist();
 if(focus!==false)query.focus();
}
function addTab(sql,auto,title,kind){
 const t=mkTab(sql,title,0,kind);t.auto=!!auto;QT.tabs.push(t);renderTabs();activate(t);return t;
}
function closeTab(t){
 const i=QT.tabs.indexOf(t);if(i<0)return;
 if(t.pinned){setMsg(QT.active,'Esta janela está fixada. Use Editar → Desafixar janela para poder fechá-la.','muted');return}
 if(t===QT.active)saveView();
 if(t.sql.trim()){QT.closed.push({title:t.title,sql:t.sql,kind:t.kind});QT.closed=QT.closed.slice(-10)}
 QT.tabs.splice(i,1);
 if(!QT.tabs.length){QT.tabs.push(mkTab(''));QT.active=null;renderTabs();activate(QT.tabs[0]);return}
 if(t===QT.active){const nx=QT.tabs[Math.min(i,QT.tabs.length-1)];QT.active=null;renderTabs();activate(nx)}
 else{renderTabs();persist()}
}
function reopenTab(){
 const c=QT.closed.pop();if(!c){setMsg(QT.active,'Não há abas fechadas para reabrir.','muted');return}
 addTab(c.sql,false,c.title,c.kind);
}
function togglePin(t){t.pinned=!t.pinned;renderTabs();persist()}
function syncTabs(){
 const box=$('qtabs');
 {const pb=$('pintab');if(pb&&QT.active)pb.textContent=QT.active.pinned?'Desafixar janela':'Fixar janela'}
 for(const el of box.children){
  const t=QT.tabs.find(x=>String(x.id)===el.dataset.id);if(!t)continue;
  el.classList.toggle('on',t===QT.active);el.classList.toggle('run',t.running>0);
  el.setAttribute('aria-selected',t===QT.active?'true':'false');
  if(QT.editing!==t)el.title=(t.sql.trim().slice(0,200)||'(vazia)')+'\n\nDuplo clique ou F2: renomear · Botão do meio: fechar · Arraste para reordenar';
 }
 const on=box.querySelector('.qtab.on');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest',inline:'nearest'});
 if(window.CHIPS)CHIPS.sync();
}
const isAutoTitle=t=>!t.title||/^(Janela|Consulta|Estrutura)( \d+)?$/.test(t.title);
function renumberTabs(){QT.tabs.forEach((t,i)=>{if(isAutoTitle(t))t.title='Janela '+(i+1)})}
function renderTabs(){
 QT.tabs.sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0));
 renumberTabs();
 const box=$('qtabs');box.textContent='';
 for(const t of QT.tabs){
  const el=document.createElement('div');
  el.className='qtab'+(t.pinned?' pinned':'');el.dataset.id=t.id;el.setAttribute('role','tab');el.tabIndex=0;
  {const kb=document.createElement('span');kb.className='qk '+t.kind;kb.textContent=t.kind==='ddl'?'DDL':'SQL';el.appendChild(kb)}
  if(QT.editing===t){
   const inp=document.createElement('input');inp.value=t.title;inp.maxLength=40;
   const done=(ok,refocus)=>{
    if(QT.editing!==t)return;QT.editing=null;
    if(ok){const v=inp.value.trim();if(v)t.title=v}
    renderTabs();persist();if(refocus)query.focus();
   };
   inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();done(true,true)}else if(e.key==='Escape'){e.preventDefault();done(false,true)}};
   inp.onblur=()=>done(true,false);
   inp.onclick=e=>e.stopPropagation();
   el.appendChild(inp);
  }else{
   const nm=document.createElement('span');nm.className='nm';nm.textContent=t.title;el.appendChild(nm);
   el.draggable=true;
  }
  const x=document.createElement('span');x.className='x';
  if(t.pinned){x.textContent='📌';x.title='Janela fixada — toque para desafixar';x.onclick=e=>{e.stopPropagation();togglePin(t)}}
  else{x.textContent='×';x.title='Fechar aba (Alt+W)';x.onclick=e=>{e.stopPropagation();closeTab(t)}}
  el.appendChild(x);
  el.onclick=()=>{if(t!==QT.active)activate(t)};
  el.ondblclick=()=>{QT.editing=t;renderTabs()};
  el.onkeydown=e=>{
   if(e.target!==el)return;
   if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(t)}
   else if(e.key==='F2'){e.preventDefault();QT.editing=t;renderTabs()}
  };
  el.onmousedown=e=>{if(e.button===1)e.preventDefault()};
  el.onauxclick=e=>{if(e.button===1){e.preventDefault();closeTab(t)}};
  el.ondragstart=e=>{QT.drag=t;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.title)};
  el.ondragover=e=>{if(QT.drag&&QT.drag!==t){e.preventDefault();el.classList.add('over')}};
  el.ondragleave=()=>el.classList.remove('over');
  el.ondrop=e=>{
   e.preventDefault();el.classList.remove('over');
   const d=QT.drag;QT.drag=null;if(!d||d===t)return;
   const from=QT.tabs.indexOf(d),to=QT.tabs.indexOf(t);
   QT.tabs.splice(from,1);QT.tabs.splice(to,0,d);renderTabs();persist();
  };
  el.ondragend=()=>{QT.drag=null;document.querySelectorAll('.qtab.over').forEach(x=>x.classList.remove('over'))};
  box.appendChild(el);
 }
 syncTabs();
 const ei=box.querySelector('input');if(ei){ei.focus();ei.select()}
}
function initTabs(){
 QT={tabs:[],active:null,seq:0,editing:null,closed:[],drag:null};
 let saved=null;try{saved=JSON.parse(localStorage.getItem(QKEY)||'null')}catch(e){}
 let first=null;
 if(saved&&Array.isArray(saved.tabs)&&saved.tabs.length){
  for(const s of saved.tabs){
   if(!s||typeof s.sql!=='string')continue;
   const t=mkTab(s.sql,typeof s.title==='string'?s.title.slice(0,40):'',Number.isInteger(s.id)&&!QT.tabs.some(x=>x.id===s.id)?s.id:0,s.kind);
   t.pinned=!!s.pinned;QT.tabs.push(t);if(t.id===saved.active)first=t;
  }
  QT.seq=Math.max(QT.seq,Number.isInteger(saved.seq)?saved.seq:0);
  if(Array.isArray(saved.closed))QT.closed=saved.closed.filter(c=>c&&typeof c.sql==='string').slice(-10).map(c=>({title:String(c.title||''),sql:c.sql}));
 }
 if(!QT.tabs.length)QT.tabs.push(mkTab(EX_PLAY));
 renderTabs();activate(first||QT.tabs[0],false);
 lastSig=tabsSig();
 if(saved&&saved.at)savedMsg='Restaurado do salvo em '+new Date(saved.at).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 markDirty();
}
const nmenu=$('nmenu');
function newTab(kind){nmenu.hidden=true;addTab(kind==='ddl'?EX_DDL:'',false,'',kind)}
$('qadd').addEventListener('click',e=>{e.stopPropagation();nmenu.hidden=!nmenu.hidden;if(!nmenu.hidden)nmenu.querySelector('button').focus()});
nmenu.addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(b)newTab(b.dataset.k)});
document.addEventListener('click',()=>{nmenu.hidden=true});
nmenu.addEventListener('keydown',e=>{if(e.key==='Escape'){nmenu.hidden=true;$('qadd').focus()}
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const b=[...nmenu.querySelectorAll('button')],i=b.indexOf(document.activeElement);b[(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length].focus()}});
$('qsave').onclick=saveScripts;
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.code==='KeyS'){e.preventDefault();saveScripts()}});
addEventListener('beforeunload',e=>{if(QT&&tabsSig()!==lastSig){e.preventDefault();e.returnValue=''}});
query.addEventListener('input',()=>{if(QT&&QT.active){QT.active.auto=false;persist()}});
document.addEventListener('keydown',e=>{
 if(!QT||!e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='KeyN'){e.preventDefault();newTab(e.shiftKey?'ddl':'sql')}
 else if(e.code==='KeyW'&&!e.shiftKey){e.preventDefault();closeTab(QT.active)}
 else if(e.code==='KeyT'&&e.shiftKey){e.preventDefault();reopenTab()}
});
window.addEventListener('pagehide',()=>{saveView()});

function formatQuery(){
 const tab=QT.active,s=query.selectionStart,e=query.selectionEnd;
 const useSel=query.value.slice(s,e).trim().length>0;
 const a=useSel?s:0,b=useSel?e:query.value.length,src=query.value.slice(a,b);
 if(!src.trim()){setMsg(tab,'Nada para formatar.','muted');return}
 let res;
 try{res=formatSql(src)}catch(err){console.error(err);setMsg(tab,'Não foi possível formatar este SQL.','error');return}
 if(res===null){setMsg(tab,'Não foi possível formatar com segurança; o texto foi mantido.','error');return}
 if(useSel)res=src.match(/^\s*/)[0]+res+src.match(/\s*$/)[0];
 if(res===src){setMsg(tab,'O SQL já está formatado.','muted');return}
 query.focus();query.setSelectionRange(a,b);
 let ok=false;
 try{ok=document.execCommand('insertText',false,res)}catch(_){}
 if(!ok||query.value.slice(a,a+res.length)!==res){
  query.setRangeText(res,a,b,'end');query.dispatchEvent(new Event('input',{bubbles:true}));
 }
 if(useSel)query.setSelectionRange(a,a+res.length);else query.setSelectionRange(a+res.length,a+res.length);
 refresh();
 setMsg(tab,useSel?'Trecho selecionado formatado.':'SQL formatado.','muted');
}
