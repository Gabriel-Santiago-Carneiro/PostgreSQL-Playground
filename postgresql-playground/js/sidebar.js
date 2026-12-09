const TR={closed:new Set(),cols:new Set(),sel:new Set(),anchor:null,cur:null,flt:''};let TVIS=[];
const selT=()=>[...meta.tables.values()].filter(t=>TR.sel.has(t.key));
function selectTables(ts){showView('play');window.sideHide&&sideHide();ts.forEach((t,i)=>{if(!i)insertSelect(t);else addTab('SELECT *\nFROM '+qname(t)+'\nLIMIT 100;',true,t.name)})}
function updTA(){const n=TR.sel.size;$('tcnt').textContent=n?n+(n>1?' tabelas selecionadas':' tabela selecionada'):'Nenhuma tabela selecionada';
 for(const id of ['tdata','tsql','tins','tclr'])$(id).disabled=!n||!db}
function renderTree(){
 const el=$('tree'),f=TR.flt.toLowerCase(),st=el.scrollTop;TVIS=[];
 if(!db||!meta.tables.size){el.innerHTML='<div class="tmsg">'+(db?'O banco não possui tabelas.':'Nenhum banco carregado.')+'</div>';updTA();return}
 const by=new Map(),hit=t=>t.label.toLowerCase().includes(f);
 for(const t of meta.tables.values()){
  if(f&&!hit(t)&&!t.cols.some(c=>c.name.toLowerCase().includes(f)))continue;
  if(!by.has(t.sch))by.set(t.sch,{t:[],v:[]});by.get(t.sch)[t.kind==='v'||t.kind==='m'?'v':'t'].push(t)}
 const nd=(id,lv,ic,tx,n)=>'<div class="tn" data-n="'+esc(id)+'" style="padding-left:'+(6+lv*14)+'px"><span class="ar">'+(f||!TR.closed.has(id)?'▾':'▸')+'</span>'+ic+' '+esc(tx)+'<small>'+n+'</small></div>';
 const row=t=>{TVIS.push(t.key);const o=TR.cols.has(t.key)||(f&&!hit(t)),on=TR.sel.has(t.key);
  let h='<div class="tt'+(on?' sel':'')+(TR.cur===t.key?' cur':'')+'" data-k="'+esc(t.key)+'" style="padding-left:34px"><span class="ar" data-ar>'+(o?'▾':'▸')+'</span><input type="checkbox" tabindex="-1"'+(on?' checked':'')+'><span>'+(t.kind==='v'||t.kind==='m'?'👁':'▦')+'</span><span class="nm" title="'+esc(t.label)+'">'+esc(t.name)+'</span><span class="rb"><b data-m title="Mais ações">⋯</b><b data-o title="Abrir dados">DADOS</b><b data-s title="SELECT no editor">SQL</b></span></div>';
  if(o)for(const c of t.cols)h+='<div class="tc" style="padding-left:72px"><span>'+(c.pk?'🔑':c.fk?'🔗':'·')+'</span>'+esc(c.name)+'<i>'+esc(c.type)+'</i></div>';return h};
 let h='';
 for(const [sch,g] of by){const sid='s:'+sch;h+=nd(sid,0,'🗂','Schema: '+sch,g.t.length+g.v.length);if(!f&&TR.closed.has(sid))continue;
  for(const [k,tx,ic] of [['t','Tabelas','▦'],['v','Views e views materializadas','👁']]){if(!g[k].length)continue;const gid='g:'+sch+k;h+=nd(gid,1,ic,tx,g[k].length);if(!f&&TR.closed.has(gid))continue;h+=g[k].map(row).join('')}}
 el.innerHTML=h||'<div class="tmsg">Nada encontrado.</div>';el.scrollTop=st;updTA();
}
$('tree').addEventListener('click',e=>{
 const n=e.target.closest('[data-n]');
 if(n){const id=n.dataset.n;TR.closed.has(id)?TR.closed.delete(id):TR.closed.add(id);return renderTree()}
 const r=e.target.closest('.tt');if(!r)return;const k=r.dataset.k,t=meta.tables.get(k);
 if(e.target.closest('[data-ar]')){TR.cols.has(k)?TR.cols.delete(k):TR.cols.add(k);return renderTree()}
 if(e.target.closest('[data-m]'))return cmOpen(e.clientX,e.clientY,t);
 if(e.target.closest('[data-o]'))return openViewers([t]);
 if(e.target.closest('[data-s]'))return selectTables([t]);
 const cm=e.ctrlKey||e.metaKey;
 if(e.shiftKey&&TVIS.includes(TR.anchor)){const a=TVIS.indexOf(TR.anchor),b=TVIS.indexOf(k);if(!cm)TR.sel.clear();TVIS.slice(Math.min(a,b),Math.max(a,b)+1).forEach(x=>TR.sel.add(x))}
 else if(cm||e.target.type==='checkbox'){TR.sel.has(k)?TR.sel.delete(k):TR.sel.add(k);TR.anchor=k}
 else{TR.sel=new Set([k]);TR.anchor=k}
 TR.cur=k;renderTree();
});
$('tree').addEventListener('dblclick',e=>{const r=e.target.closest('.tt');if(r&&!e.target.closest('[data-ar],[data-o],[data-s]'))openViewers([meta.tables.get(r.dataset.k)])});
$('tree').addEventListener('keydown',e=>{
 if(!TVIS.length)return;const k=e.key,i=TVIS.indexOf(TR.cur);
 if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();const j=Math.max(0,Math.min(TVIS.length-1,i<0?0:i+(k==='ArrowDown'?1:-1))),nk=TVIS[j];
  if(e.shiftKey){if(!TVIS.includes(TR.anchor))TR.anchor=TR.cur||nk;const a=TVIS.indexOf(TR.anchor);TR.sel=new Set(TVIS.slice(Math.min(a,j),Math.max(a,j)+1))}else{TR.sel=new Set([nk]);TR.anchor=nk}
  TR.cur=nk;renderTree();const c=$('tree').querySelector('.cur');if(c)c.scrollIntoView({block:'nearest'})}
 else if(k==='Enter'){e.preventDefault();openViewers(selT())}
 else if(k===' '&&TR.cur){e.preventDefault();TR.sel.has(TR.cur)?TR.sel.delete(TR.cur):TR.sel.add(TR.cur);renderTree()}
 else if((k==='a'||k==='A')&&(e.ctrlKey||e.metaKey)){e.preventDefault();TR.sel=new Set(TVIS);renderTree()}
 else if((k==='ArrowRight'||k==='ArrowLeft')&&TR.cur){e.preventDefault();k==='ArrowRight'?TR.cols.add(TR.cur):TR.cols.delete(TR.cur);renderTree()}
});
$('tflt').addEventListener('input',e=>{TR.flt=e.target.value.trim();renderTree()});
$('tdata').onclick=()=>openViewers(selT());
$('tsql').onclick=()=>selectTables(selT());
$('tins').onclick=()=>{const ts=selT();ts.forEach(t=>{TR.cols.add(t.key);TR.closed.delete('s:'+t.sch);TR.closed.delete('g:'+t.sch+(t.kind==='v'||t.kind==='m'?'v':'t'))});renderTree();const c=$('tree').querySelector('.sel');if(c)c.scrollIntoView({block:'nearest'})};
$('tclr').onclick=()=>{TR.sel.clear();renderTree()};
$('tcol').onclick=()=>{TR.cols.clear();renderTree()};
$('texp').onclick=()=>{meta.tables.forEach((t,k)=>TR.cols.add(k));renderTree()};
(()=>{const K='pgplayground.side',st={w:280,hide:innerWidth<800};try{Object.assign(st,JSON.parse(localStorage.getItem(K)||'{}'))}catch(e){}
 const ap=()=>{document.documentElement.style.setProperty('--sw',st.w+'px');document.body.classList.toggle('nside',!!st.hide);try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}};ap();
 $('sidetoggle').onclick=()=>{st.hide=!st.hide;ap()};$('sideclose').onclick=()=>{st.hide=true;ap()};window.sideHide=()=>{if(innerWidth<800){st.hide=true;ap()}};
 addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.code==='KeyB'){e.preventDefault();$('sidetoggle').click()}});
 $('rz').onpointerdown=e=>{e.preventDefault();const mv=ev=>{st.w=Math.max(200,Math.min(560,ev.clientX));ap()},up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)}})();
(()=>{const r=document.documentElement,b=$('theme');
 const ap=t=>{r.dataset.theme=t;b.textContent=t==='dark'?'☀️ Claro':'🌙 Escuro';b.title='Alternar tema (Alt+Shift+L)'};ap(r.dataset.theme||'dark');
 const tg=()=>{const t=r.dataset.theme==='dark'?'light':'dark';ap(t);try{localStorage.setItem('pgplayground.theme',t)}catch(e){}};
 b.onclick=tg;addEventListener('keydown',e=>{if(e.altKey&&e.shiftKey&&e.code==='KeyL'){e.preventDefault();tg()}})})();
