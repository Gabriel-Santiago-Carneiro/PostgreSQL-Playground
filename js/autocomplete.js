(()=>{
 const box=$('sqlsuggest');let items=[],active=0,tokenStart=0,tokenEnd=0;
 const close=()=>{box.hidden=true;items=[];active=0};
 const wordAt=()=>{const pos=query.selectionStart,left=query.value.slice(0,pos),m=left.match(/[A-Za-z_][A-Za-z0-9_$]*$/);return {word:m?m[0]:'',start:m?pos-m[0].length:pos,end:query.selectionEnd,pos}};
 const candidates=()=>{
  const out=new Map();
  const add=(v,type)=>{if(v&&!out.has(v.toLowerCase()))out.set(v.toLowerCase(),{value:v,type})};
  KEYWORDS.forEach(x=>add(x.toUpperCase(),'Palavra-chave'));
  FUNCTIONS.forEach(x=>add(x+'()','Função'));
  TYPES.forEach(x=>add(x,'Tipo'));
  for(const t of meta.tables.values()){
   add(t.name,'Tabela');add(t.label,'Tabela / schema');
   (t.cols||[]).forEach(c=>add(c.name,'Coluna'));
  }
  return [...out.values()];
 };
 const position=()=>{
  const r=query.getBoundingClientRect(),txt=query.value.slice(0,query.selectionStart),lines=txt.split('\n'),line=lines.length-1,col=lines[lines.length-1].length;
  const lh=parseFloat(getComputedStyle(query).lineHeight)||21;
  const x=Math.min(r.right-230,Math.max(r.left+48,r.left+50+col*8.5-query.scrollLeft));
  const y=Math.min(innerHeight-230,Math.max(8,r.top+12+line*lh-query.scrollTop+lh));
  box.style.left=x+'px';box.style.top=y+'px';
 };
 const render=(forced=false)=>{
  const w=wordAt();tokenStart=w.start;tokenEnd=w.end;
  if(!forced&&w.word.length<1){close();return}
  const prefix=w.word.toLowerCase();
  items=candidates().filter(x=>x.value.toLowerCase().startsWith(prefix)||x.value.toLowerCase().startsWith(prefix.replace(/\(\)$/,'')));
  items.sort((a,b)=>{const aa=a.value.toLowerCase(),bb=b.value.toLowerCase();return (aa===prefix?-1:bb===prefix?1:aa.localeCompare(bb))});
  items=items.slice(0,12);active=0;
  if(!items.length){close();return}
  box.innerHTML=items.map((x,i)=>'<button type="button" role="option" aria-selected="'+(i===0)+'" class="sg'+(i===0?' active':'')+'" data-i="'+i+'"><span>'+escHtml(x.value)+'</span><small>'+escHtml(x.type)+'</small></button>').join('');
  box.hidden=false;position();
 };
 const choose=i=>{if(!items[i])return;const v=items[i].value;query.value=query.value.slice(0,tokenStart)+v+query.value.slice(tokenEnd);const p=tokenStart+v.length;query.setSelectionRange(p,p);close();refresh();query.focus()};
 const move=d=>{if(box.hidden)return;active=(active+d+items.length)%items.length;box.querySelectorAll('.sg').forEach((el,i)=>{el.classList.toggle('active',i===active);el.setAttribute('aria-selected',i===active?'true':'false')});box.querySelector('.sg.active')?.scrollIntoView({block:'nearest'})};
 query.addEventListener('input',()=>render(false));
 query.addEventListener('click',()=>{if(!box.hidden)close()});
 query.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.code==='Space'){e.preventDefault();render(true);return}
  if(box.hidden)return;
  if(e.key==='ArrowDown'){e.preventDefault();move(1)}
  else if(e.key==='ArrowUp'){e.preventDefault();move(-1)}
  else if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();choose(active)}
  else if(e.key==='Escape'){e.preventDefault();close()}
 });
 box.addEventListener('mousedown',e=>{const b=e.target.closest('[data-i]');if(b){e.preventDefault();choose(Number(b.dataset.i))}});
 document.addEventListener('click',e=>{if(e.target!==query&&!box.contains(e.target))close()});
 query.addEventListener('scroll',()=>{if(!box.hidden)position()});
 addEventListener('resize',()=>{if(!box.hidden)position()});
})();
