const ER={pos:{},size:{},s:1,tx:20,ty:20,cur:[],rels:[],fitted:false,drag:null,sel:null};
const RH=22,HH=30;
function renderSchemaSelect(){
 const sel=$('ersch'),old=sel.value,set=[...new Set([...meta.tables.values()].map(t=>t.sch))];
 sel.innerHTML='<option value="*">Todos</option>'+set.map(s=>'<option>'+esc(s)+'</option>').join('');
 sel.value=set.includes(old)||old==='*'?old:(set.includes('public')?'public':'*');
}
function erVisible(){
 const sc=$('ersch').value||'*',only=$('errel').checked;
 let vis=[...meta.tables.values()].filter(t=>sc==='*'||t.sch===sc);
 const keys=new Set(vis.map(t=>t.key));
 if(only){const rel=new Set();meta.fks.forEach(r=>{if(keys.has(r.from)&&keys.has(r.to)){rel.add(r.from);rel.add(r.to)}});vis=vis.filter(t=>rel.has(t.key))}
 return vis;
}
function autoLayout(vis,force){
 const todo=vis.filter(t=>force||!ER.pos[t.key]);if(!todo.length)return;
 const deg={};meta.fks.forEach(r=>{deg[r.from]=(deg[r.from]||0)+1;deg[r.to]=(deg[r.to]||0)+1});
 const set=new Set(todo.map(t=>t.key)),seen=new Set(),order=[];
 const adj=k=>meta.fks.filter(r=>r.from===k||r.to===k).map(r=>r.from===k?r.to:r.from).filter(x=>set.has(x));
 const roots=[...todo].sort((a,b)=>(deg[b.key]||0)-(deg[a.key]||0));
 for(const r of roots){if(seen.has(r.key))continue;const q=[r.key];seen.add(r.key);
  while(q.length){const k=q.shift();order.push(k);adj(k).forEach(n=>{if(!seen.has(n)){seen.add(n);q.push(n)}})}}
 const cols=Math.max(1,Math.ceil(Math.sqrt(order.length*1.3)));
 let x=0,y=0,rowH=0,ox=0,oy=0;
 if(!force){const ps=Object.values(ER.pos);if(ps.length){oy=Math.max(...Object.keys(ER.pos).map(k=>ER.pos[k][1]+(ER.size[k]?ER.size[k][1]:100)))+60}}
 order.forEach((k,i)=>{
  const [w,h]=ER.size[k];
  if(i&&i%cols===0){x=0;y+=rowH+70;rowH=0}
  ER.pos[k]=[ox+x,oy+y];x+=w+100;rowH=Math.max(rowH,h);
 });
}
function colY(k,name){const t=meta.tables.get(k),i=Math.max(0,t.cols.findIndex(c=>c.name===name));return ER.pos[k][1]+HH+i*RH+RH/2}
function relGeom(r){
 const a=ER.pos[r.from],b=ER.pos[r.to],wa=ER.size[r.from][0],wb=ER.size[r.to][0];
 const y1=colY(r.from,r.fcols[0]),y2=colY(r.to,r.tcols[0]);
 let x1,x2,d1,d2;
 if(a[0]+wa+30<b[0]){x1=a[0]+wa;d1=1;x2=b[0];d2=-1}
 else if(b[0]+wb+30<a[0]){x1=a[0];d1=-1;x2=b[0]+wb;d2=1}
 else{x1=a[0]+wa;d1=1;x2=b[0]+wb;d2=1}
 const c=Math.max(50,Math.abs(x2-x1)/2.5);
 return {x1,y1,d1,x2,y2,d2,d:`M${x1} ${y1}C${x1+d1*c} ${y1} ${x2+d2*c} ${y2} ${x2} ${y2}`};
}
const relPath=r=>relGeom(r).d;
function endSym(x,y,s,kind,label){
 const L=(x1,y1,x2,y2)=>`<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
 const bar=o=>L(x+s*o,y-6,x+s*o,y+6),circ=o=>`<circle cx="${x+s*o}" cy="${y}" r="4" fill="#fff"/>`;
 let g='';
 if(kind==='many')g=L(x+s*13,y,x,y-7)+L(x+s*13,y,x,y+7)+L(x+s*13,y,x,y)+circ(18);
 else if(kind==='one1')g=bar(7)+bar(12);
 else g=bar(7)+circ(15);
 const tx=x+s*(kind==='many'?30:26);
 return g+`<text x="${tx}" y="${y-6}" font-size="10" font-weight="700" fill="#475569" stroke="#f8fafc" stroke-width="3" paint-order="stroke" text-anchor="${s>0?'start':'end'}" font-family="Segoe UI,Arial,sans-serif">${label}</text>`;
}
const relEnds=r=>({child:r.one?'one0':'many',cl:r.one?'1':'N',parent:r.nn?'one1':'one0',pl:'1'});
function updateLines(){
 document.querySelectorAll('#er g.rel').forEach(g=>{
  const r=ER.rels[+g.dataset.i],G=relGeom(r),E=relEnds(r);
  g.querySelectorAll('path.vis,path.hit').forEach(p=>p.setAttribute('d',G.d));
  g.querySelector('.ends').innerHTML=endSym(G.x1,G.y1,G.d1,E.child,E.cl)+endSym(G.x2,G.y2,G.d2,E.parent,E.pl);
 });
}
function applyView(){const v=document.getElementById('vp');if(v)v.setAttribute('transform',`translate(${ER.tx} ${ER.ty}) scale(${ER.s})`)}
function erRender(fit){
 if(!db)return;
 const svg=$('er'),vis=erVisible(),showT=$('ertypes').checked,FONT="font-family='Segoe UI,Arial,sans-serif'";
 if(!vis.length){ER.sel=null;svg.innerHTML='';$('ermsg').textContent='Nenhuma tabela para exibir. Carregue um banco ou crie tabelas.';return}

 for(const t of vis){
  const mc=Math.max(t.label.length+2,...t.cols.map(c=>c.name.length+(showT?c.type.length+4:0)));
  ER.size[t.key]=[Math.max(150,Math.round(mc*7.2+48)),HH+t.cols.length*RH+6];
 }
 const first=!Object.keys(ER.pos).length;
 autoLayout(vis,false);
 const keys=new Set(vis.map(t=>t.key));
 ER.cur=vis;ER.rels=meta.fks.filter(r=>keys.has(r.from)&&keys.has(r.to));
 let h='<g id="vp">';
 ER.rels.forEach((r,i)=>{h+=`<g class="rel" data-i="${i}"><path class="vis" fill="none" style="stroke:var(--bd2)" stroke-width="1.4" pointer-events="none"/><path class="hit" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/><g class="ends" fill="none" style="stroke:var(--bd2)" stroke-width="1.4" stroke-linecap="round" pointer-events="none"></g></g>`});
 for(const t of vis){
  const [w,hh]=ER.size[t.key],[x,y]=ER.pos[t.key],hc=t.kind==='r'||t.kind==='p'?'#dbe7f5':'#ead9f7';
  h+=`<g class="box" data-k="${esc(t.key)}" transform="translate(${x} ${y})" style="cursor:move" ${FONT}>
<rect width="${w}" height="${hh}" rx="5" fill="#fff" stroke="#64748b" stroke-width="1.2"/>
<path d="M0 ${HH}V5a5 5 0 0 1 5-5H${w-5}a5 5 0 0 1 5 5V${HH}z" fill="${hc}" stroke="#64748b" stroke-width="1.2"/>
<text x="10" y="20" font-size="13" font-weight="700" fill="#0f172a">${esc(t.label)}</text>`;
  t.cols.forEach((c,i)=>{
   const cy=HH+i*RH+15;
   h+=`<text x="8" y="${cy}" font-size="11">${c.pk?'🔑':c.fk?'🔗':''}</text>
<text x="28" y="${cy}" font-size="12" fill="#0f172a" font-weight="${c.pk?700:400}">${esc(c.name)}${c.nn&&!c.pk?'<tspan fill="#94a3b8">*</tspan>':''}</text>`+
   (showT?`<text x="${w-8}" y="${cy}" font-size="11" fill="#64748b" text-anchor="end">${esc(c.type)}</text>`:'');
  });
  h+='</g>';
 }
 svg.innerHTML=h+'</g>';
 if(ER.sel&&!keys.has(ER.sel))ER.sel=null;
 updateLines();erApplySel();
 if(fit===true&&(first||!ER.fitted)||fit==='force'){erFit();ER.fitted=true}else applyView();
}
function erFit(){
 if(!ER.cur.length)return;
 const r=$('er').getBoundingClientRect();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(const t of ER.cur){const p=ER.pos[t.key],s=ER.size[t.key];x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]+s[0]);y1=Math.max(y1,p[1]+s[1])}
 const bw=x1-x0,bh=y1-y0;ER.s=Math.min(1.2,(r.width-40)/bw,(r.height-40)/bh);
 ER.tx=(r.width-bw*ER.s)/2-x0*ER.s;ER.ty=(r.height-bh*ER.s)/2-y0*ER.s;applyView();
}
const ER_BASE="Clique em uma tabela para destacar seus relacionamentos · passe o mouse sobre uma linha para ver cardinalidade e constraint · arraste as tabelas · arraste o fundo para mover · roda do mouse = zoom · duplo clique = ver os dados.";
function erMsg(){
 const t=ER.sel&&meta.tables.get(ER.sel);
 if(!t){$('ermsg').textContent=ER_BASE;return}
 const out=ER.rels.filter(r=>r.from===ER.sel).length,inn=ER.rels.filter(r=>r.to===ER.sel).length;
 $('ermsg').textContent=t.label+': '+(out||inn?out+' FK(s) saindo · referenciada por '+inn+' FK(s)':'sem relacionamentos visíveis')+' · clique no fundo ou Esc para limpar o destaque.';
}
function erApplySel(){
 const svg=$('er'),sel=ER.sel,rel=new Set();
 if(sel)ER.rels.forEach(r=>{if(r.from===sel||r.to===sel){rel.add(r.from);rel.add(r.to)}});
 svg.classList.toggle('hl',!!sel);
 svg.querySelectorAll('.box').forEach(b=>{const k=b.dataset.k;
  b.classList.toggle('sel',k===sel);b.classList.toggle('rl',!!sel&&k!==sel&&rel.has(k));b.classList.toggle('dim',!!sel&&!rel.has(k))});
 svg.querySelectorAll('g.rel').forEach(g=>{const r=ER.rels[+g.dataset.i],on=!!sel&&(r.from===sel||r.to===sel);
  g.classList.toggle('on',on);g.classList.toggle('dim',!!sel&&!on)});
 erMsg();
}
function erSelect(k){ER.sel=k||null;erApplySel()}
const erTipEl=$('ertip');
function relTipHtml(r){
 const tf=meta.tables.get(r.from),tt=meta.tables.get(r.to),F=esc(tf.label),P=esc(tt.label);
 const act={a:'NO ACTION',r:'RESTRICT',c:'CASCADE',n:'SET NULL',d:'SET DEFAULT'};
 const pairs=r.fcols.map((c,i)=>`<b>${F}</b>.${esc(c)} → <b>${P}</b>.${esc(r.tcols[i]||'')}`).join('<br>');
 return `<div class="cn">${esc(r.name)}</div>
<div class="r"><i>Cardinalidade</i><span class="card">${r.one?'1 : 1':'N : 1'}</span>${r.one?'um para um':'muitos para um'}</div>
<div class="r">Cada registro de <b>${P}</b> pode ter <b>${r.one?'0..1':'0..N'}</b> em <b>${F}</b>.<br>Cada registro de <b>${F}</b> referencia <b>${r.nn?'exatamente 1':'0..1 (aceita NULL)'}</b> em <b>${P}</b>.</div>
<div class="r"><i>Colunas</i>${pairs}</div>
<div class="r"><i>Regras</i>ON DELETE ${act[r.del]||'NO ACTION'} · ON UPDATE ${act[r.upd]||'NO ACTION'}</div>`;
}
function erTip(r,e){
 if(!r){erTipEl.style.display='none';erTipEl.dataset.i='';return}
 const i=String(ER.rels.indexOf(r));
 if(erTipEl.dataset.i!==i){erTipEl.innerHTML=relTipHtml(r);erTipEl.dataset.i=i}
 erTipEl.style.display='block';
 const wr=$('erwrap').getBoundingClientRect(),w=erTipEl.offsetWidth,h=erTipEl.offsetHeight;
 let x=e.clientX-wr.left+14,y=e.clientY-wr.top+14;
 if(x+w>wr.width-6)x=e.clientX-wr.left-w-14;
 if(y+h>wr.height-6)y=e.clientY-wr.top-h-14;
 erTipEl.style.left=Math.max(6,x)+'px';erTipEl.style.top=Math.max(6,y)+'px';
}
const erSvg=$('er');
erSvg.addEventListener('pointerdown',e=>{
 const box=e.target.closest('.box');erSvg.setPointerCapture(e.pointerId);erTip(null);
 if(box){const k=box.dataset.k;ER.drag={t:'box',k,el:box,sx:e.clientX,sy:e.clientY,ox:ER.pos[k][0],oy:ER.pos[k][1],moved:false}}
 else{ER.drag={t:'pan',sx:e.clientX,sy:e.clientY,ox:ER.tx,oy:ER.ty,onRel:!!e.target.closest('.rel'),moved:false};erSvg.style.cursor='grabbing'}
});
erSvg.addEventListener('pointermove',e=>{
 const d=ER.drag;if(!d)return;const dx=e.clientX-d.sx,dy=e.clientY-d.sy;if(!d.moved&&Math.hypot(dx,dy)>4)d.moved=true;
 if(d.t==='pan'){ER.tx=d.ox+dx;ER.ty=d.oy+dy;applyView()}
 else{ER.pos[d.k]=[d.ox+dx/ER.s,d.oy+dy/ER.s];d.el.setAttribute('transform',`translate(${ER.pos[d.k][0]} ${ER.pos[d.k][1]})`);updateLines()}
});
const endDrag=e=>{
 const d=ER.drag;ER.drag=null;erSvg.style.cursor='grab';
 if(d&&e&&e.type==='pointerup'&&!d.moved){if(d.t==='box')erSelect(d.k);else if(!d.onRel)erSelect(null)}
};
erSvg.addEventListener('pointerup',endDrag);erSvg.addEventListener('pointercancel',endDrag);
erSvg.addEventListener('pointermove',e=>{
 if(ER.drag)return;
 const g=e.target.closest&&e.target.closest('g.rel');
 erTip(g?ER.rels[+g.dataset.i]:null,e);
});
erSvg.addEventListener('pointerleave',()=>erTip(null));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ER.sel&&$('p-er').classList.contains('on'))erSelect(null)});
erSvg.addEventListener('wheel',e=>{
 e.preventDefault();const r=erSvg.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;
 const ns=Math.min(3,Math.max(.1,ER.s*(e.deltaY<0?1.1:1/1.1)));
 ER.tx=mx-(mx-ER.tx)*(ns/ER.s);ER.ty=my-(my-ER.ty)*(ns/ER.s);ER.s=ns;applyView();
},{passive:false});
erSvg.addEventListener('dblclick',e=>{const b=e.target.closest('.box');if(b)openViewer(meta.tables.get(b.dataset.k))});
$('ersch').addEventListener('change',()=>{erRender('force')});
$('ertypes').addEventListener('change',()=>erRender());
$('errel').addEventListener('change',()=>{erRender('force')});
$('erlayout').addEventListener('click',()=>{autoLayout(erVisible(),true);erRender('force')});
$('erfit').addEventListener('click',erFit);
function exportSvgText(){
 if(!ER.cur.length)return null;
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(const t of ER.cur){const p=ER.pos[t.key],s=ER.size[t.key];x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]+s[0]);y1=Math.max(y1,p[1]+s[1])}
 const w=x1-x0+60,h=y1-y0+60,c=erSvg.cloneNode(true);
 c.setAttribute('viewBox',`${x0-30} ${y0-30} ${w} ${h}`);c.setAttribute('width',w);c.setAttribute('height',h);
 c.removeAttribute('style');c.removeAttribute('id');c.querySelector('#vp').removeAttribute('transform');
 c.insertAdjacentHTML('afterbegin',`<rect x="${x0-30}" y="${y0-30}" width="${w}" height="${h}" fill="#fff"/>`);
 return {text:new XMLSerializer().serializeToString(c),w,h};
}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
const baseName=()=>($('dbname').textContent||'diagrama').replace(/\W+/g,'_');
$('ersvg').addEventListener('click',()=>{const o=exportSvgText();if(o)download(baseName()+'_er.svg',new Blob([o.text],{type:'image/svg+xml'}))});
$('erpng').addEventListener('click',()=>{
 const o=exportSvgText();if(!o)return;const img=new Image(),sc=2;
 img.onload=()=>{const cv=document.createElement('canvas');cv.width=o.w*sc;cv.height=o.h*sc;const g=cv.getContext('2d');g.scale(sc,sc);g.drawImage(img,0,0,o.w,o.h);
  cv.toBlob(b=>download(baseName()+'_er.png',b))};
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(o.text);
});
