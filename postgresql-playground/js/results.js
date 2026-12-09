const NUMOID=new Set([20,21,23,26,700,701,1700]),PAGE_SIZES=[50,100,250,500,1000];
const SEPS={comma:',',semi:';',tab:'\t'};
const nf=n=>Number(n).toLocaleString('pt-BR');
function getPageSize(){let n=100;try{n=+localStorage.getItem('pgplayground.pageSize')||100}catch(e){}return PAGE_SIZES.includes(n)?n:100}
function setPageSize(n){try{localStorage.setItem('pgplayground.pageSize',String(n))}catch(e){}}
function slug(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\W+/g,'_').replace(/^_+|_+$/g,'')||'resultado'}
function isNumCol(oid,rows,i){
 if(oid)return NUMOID.has(oid);
 let seen=0;
 for(let k=0;k<rows.length&&seen<50;k++){
  const v=rows[k][i];if(v===null||v===undefined)continue;seen++;
  if(!(typeof v==='number'||typeof v==='bigint'||(typeof v==='string'&&v.trim()!==''&&isFinite(+v))))return false;
 }
 return seen>0;
}
function newSet(o){
 const fields=o.fields.map(f=>f.name),oids=o.fields.map(f=>f.dataTypeID);
 return{fields,rows:o.rows,num:fields.map((_,i)=>isNumCol(oids[i],o.rows,i)),page:0,size:getPageSize(),
  opts:{scope:'all',sep:'comma'},chart:{open:false,type:'bar',x:null,ys:null}};
}

function csvCell(v,sep){const s=fmt(v);if(s===null)return '';return (s.indexOf(sep)>=0||/["\r\n]/.test(s))?'"'+s.replace(/"/g,'""')+'"':s}
function toCSV(fields,rows,sep){
 const out=[fields.map(f=>csvCell(f,sep)).join(sep)];
 for(const r of rows)out.push(r.map(v=>csvCell(v,sep)).join(sep));
 return out.join('\r\n');
}
function tsvCell(v){const s=fmt(v);if(s===null)return '';return /[\t\r\n"]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function toTSV(fields,rows){
 const out=[fields.map(tsvCell).join('\t')];
 for(const r of rows)out.push(r.map(tsvCell).join('\t'));
 return out.join('\n');
}
function jsonVal(v){
 if(v===null||v===undefined)return null;
 if(typeof v==='bigint')return (v>=BigInt(-Number.MAX_SAFE_INTEGER)&&v<=BigInt(Number.MAX_SAFE_INTEGER))?Number(v):v.toString();
 if(v instanceof Uint8Array)return '\\x'+[...v].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(v instanceof Date)return isNaN(v)?null:v.toISOString();
 return v;
}
function toJSON(fields,rows){
 const seen={},keys=fields.map(f=>{seen[f]=(seen[f]||0)+1;return seen[f]>1?f+'_'+seen[f]:f});
 const arr=rows.map(r=>{const o={};keys.forEach((k,i)=>{o[k]=jsonVal(r[i])});return o});
 return JSON.stringify(arr,(k,v)=>typeof v==='bigint'?v.toString():v,2);
}
async function copyText(text){
 try{await navigator.clipboard.writeText(text);return true}
 catch(e){
  const ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();return ok;
 }
}

function mkBtn(t,fn,title,cls){const b=document.createElement('button');b.className=cls||'sec mini';b.textContent=t;if(title)b.title=title;b.onclick=fn;return b}
function makePager(o){
 const d=document.createElement('div');d.className='pager';const last=o.pages-1;
 const first=mkBtn('⏮',()=>o.onPage(0),'Primeira página'),prev=mkBtn('◀',()=>o.onPage(o.page-1),'Página anterior');
 const next=mkBtn('▶',()=>o.onPage(o.page+1),'Próxima página'),end=mkBtn('⏭',()=>o.onPage(last),'Última página');
 first.disabled=prev.disabled=o.page<=0;next.disabled=end.disabled=o.page>=last;
 const inp=document.createElement('input');inp.type='number';inp.min=1;inp.max=o.pages;inp.value=o.page+1;inp.title='Ir para a página';
 inp.onchange=()=>o.onPage(Math.min(last,Math.max(0,(parseInt(inp.value,10)||1)-1)));
 const sp=document.createElement('span');sp.textContent='de '+nf(o.pages);
 const sel=document.createElement('select');sel.title='Linhas por página';
 PAGE_SIZES.forEach(n=>{const op=document.createElement('option');op.value=n;op.textContent=nf(n)+' por página';if(n===o.size)op.selected=true;sel.appendChild(op)});
 sel.onchange=()=>o.onSize(+sel.value);
 const info=document.createElement('span');info.className='pinfo';
 info.textContent=o.total?'linhas '+nf(o.from+1)+'–'+nf(o.from+o.count)+' de '+nf(o.total):'nenhuma linha';
 d.append(first,prev,inp,sp,next,end,sel,info);
 return d;
}
function tableHtml(fields,rows,num,o){
 o=o||{};const h=['<table><thead><tr>'];
 fields.forEach((f,i)=>{
  const cls=((num[i]?'n':'')+(o.sortable?' sortable':'')).trim();
  const arrow=o.sort&&o.sort.col===f?(o.sort.dir==='desc'?' ▼':' ▲'):'';
  h.push('<th'+(cls?' class="'+cls+'"':'')+(o.sortable?' data-c="'+i+'"':'')+(o.types&&o.types[i]?' title="'+esc(o.types[i])+'"':'')+'>'+esc(f)+arrow+'</th>');
 });
 h.push('</tr></thead><tbody>');
 for(const r of rows){
  h.push('<tr>');
  for(let i=0;i<r.length;i++){
   const s=fmt(r[i]);
   h.push(s===null?'<td class="null">NULL</td>':'<td'+(num[i]?' class="n"':'')+(s.length>40?' title="'+esc(s.slice(0,500))+'"':'')+'>'+esc(s)+'</td>');
  }
  h.push('</tr>');
 }
 h.push('</tbody></table>');
 return h.join('');
}
function makeActions(ctx,toggleChart){
 const d=document.createElement('div');d.className='ract';
 d.innerHTML='<button class="sec mini" data-a="copy" title="Copia como tabela (cole no Excel/Planilhas)">Copiar</button>'+
  '<button class="sec mini" data-a="csv">Exportar CSV</button><button class="sec mini" data-a="json">Exportar JSON</button>'+
  '<button class="sec mini" data-a="chart">Gráfico</button>'+
  '<label class="sm">Linhas <select data-o="scope"><option value="all">todas</option><option value="page">só a página atual</option></select></label>'+
  '<label class="sm">CSV <select data-o="sep"><option value="comma">vírgula (,)</option><option value="semi">ponto e vírgula (;)</option><option value="tab">tabulação</option></select></label>'+
  '<span class="rst"></span>';
 const st=d.querySelector('.rst');let timer=null;
 const flash=(m,err)=>{st.textContent=m;st.className='rst'+(err?' error':'');clearTimeout(timer);timer=setTimeout(()=>{st.textContent=''},3500)};
 for(const s of d.querySelectorAll('select[data-o]')){s.value=ctx.opts[s.dataset.o];s.onchange=()=>{ctx.opts[s.dataset.o]=s.value}}
 d.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-a]');if(!b)return;
  const a=b.dataset.a;
  if(a==='chart'){toggleChart();return}
  try{
   st.className='rst';st.textContent='Preparando…';
   const rows=ctx.opts.scope==='page'?ctx.page():await ctx.all(),f=ctx.fields,n=nf(rows.length)+' linha(s)';
   if(a==='copy'){const ok=await copyText(toTSV(f,rows));flash(ok?'Copiado: '+n:'Não foi possível copiar (permissão do navegador)',!ok)}
   else if(a==='csv'){download(ctx.name()+'.csv',new Blob(['\uFEFF'+toCSV(f,rows,SEPS[ctx.opts.sep]||',')],{type:'text/csv;charset=utf-8'}));flash('CSV gerado: '+n)}
   else if(a==='json'){download(ctx.name()+'.json',new Blob([toJSON(f,rows)],{type:'application/json'}));flash('JSON gerado: '+n)}
  }catch(err){flash(err.message,true)}
 });
 return d;
}

const PAL=['#60a5fa','#f472b6','#4ade80','#fbbf24','#c084fc','#fb923c','#2dd4bf','#f87171'];
function niceTicks(lo,hi){
 if(lo===hi){hi=lo+1}
 const raw=(hi-lo)/5,mag=Math.pow(10,Math.floor(Math.log10(raw))),nm=raw/mag,step=(nm<=1?1:nm<=2?2:nm<=5?5:10)*mag;
 const a=Math.floor(lo/step+1e-9)*step,b=Math.ceil(hi/step-1e-9)*step,t=[];
 for(let v=a;v<=b+step/2;v+=step)t.push(+v.toFixed(10));
 return t;
}
const tickFmt=v=>Math.abs(v)>=1e6?v.toLocaleString('pt-BR',{notation:'compact',maximumFractionDigits:1}):v.toLocaleString('pt-BR',{maximumFractionDigits:2});
function chartHtml(f,rows,c){
 if(!c.ys.length)return '<p class="muted">Marque ao menos uma coluna numérica para o eixo Y.</p>';
 if(!rows.length)return '<p class="muted">Não há linhas para exibir.</p>';
 const n=rows.length,ns=c.ys.length,bar=c.type==='bar';
 const labels=rows.map(r=>{const s=fmt(r[c.x]);return s===null?'NULL':s});
 const ser=c.ys.map(j=>rows.map(r=>{const v=r[j];if(v===null||v===undefined)return null;const x=Number(v);return Number.isFinite(x)?x:null}));
 let lo=Infinity,hi=-Infinity;
 ser.forEach(s=>s.forEach(v=>{if(v!==null){if(v<lo)lo=v;if(v>hi)hi=v}}));
 if(lo===Infinity)return '<p class="muted">Os valores da coluna escolhida não são numéricos.</p>';
 if(bar){lo=Math.min(lo,0);hi=Math.max(hi,0)}
 const tk=niceTicks(lo,hi),a=tk[0],b=tk[tk.length-1];
 const minSlot=bar?Math.max(ns*16+12,26):30,pw=Math.max(640,n*minSlot),slot=pw/n;
 const short=labels.map(s=>s.length>16?s.slice(0,15)+'…':s),maxLab=Math.max(...short.map(s=>s.length));
 const rot=slot<maxLab*6.5+6,L=72,R=16,T=12,ph=280,B=rot?maxLab*5+24:34,W=L+pw+R,H=T+ph+B;
 const yOf=v=>T+ph*(1-(v-a)/(b-a)),xc=i=>L+slot*(i+.5);
 let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" font-family="Segoe UI,Arial,sans-serif" font-size="11"><rect width="100%" height="100%" fill="#0b1220"/>';
 for(const v of tk){
  const y=yOf(v);
  s+='<line x1="'+L+'" x2="'+(L+pw)+'" y1="'+y+'" y2="'+y+'" stroke="'+(v===0&&a<0?'#6b7f99':'#2b384c')+'"/><text x="'+(L-8)+'" y="'+(y+4)+'" text-anchor="end" style="fill:var(--muted)">'+esc(tickFmt(v))+'</text>';
 }
 s+='<line x1="'+L+'" x2="'+L+'" y1="'+T+'" y2="'+(T+ph)+'" style="stroke:var(--bd2)"/>';
 if(bar){
  const bw=Math.min(36,slot*.8/ns),y0=yOf(Math.max(a,Math.min(0,b)));
  ser.forEach((sr,k)=>sr.forEach((v,i)=>{
   if(v===null)return;
   const y1=yOf(v),x=xc(i)-bw*ns/2+k*bw;
   s+='<rect x="'+x.toFixed(1)+'" y="'+Math.min(y0,y1).toFixed(1)+'" width="'+(bw-1).toFixed(1)+'" height="'+Math.max(Math.abs(y1-y0),v===0?0:1).toFixed(1)+'" fill="'+PAL[k%PAL.length]+'"><title>'+esc(labels[i]+' — '+f[c.ys[k]]+': '+v.toLocaleString('pt-BR'))+'</title></rect>';
  }));
 }else{
  ser.forEach((sr,k)=>{
   const col=PAL[k%PAL.length];let d='',pen=false,dots='';
   sr.forEach((v,i)=>{
    if(v===null){pen=false;return}
    const x=xc(i).toFixed(1),y=yOf(v).toFixed(1);
    d+=(pen?'L':'M')+x+' '+y;pen=true;
    dots+='<circle cx="'+x+'" cy="'+y+'" r="3" fill="'+col+'"><title>'+esc(labels[i]+' — '+f[c.ys[k]]+': '+v.toLocaleString('pt-BR'))+'</title></circle>';
   });
   s+='<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="2"/>'+dots;
  });
 }
 s+='<line x1="'+L+'" x2="'+(L+pw)+'" y1="'+(T+ph)+'" y2="'+(T+ph)+'" style="stroke:var(--bd2)"/>';
 short.forEach((t,i)=>{
  const x=xc(i).toFixed(1),y=T+ph+16;
  s+=rot?'<text transform="translate('+x+' '+y+') rotate(-40)" text-anchor="end" style="fill:var(--muted)"><title>'+esc(labels[i])+'</title>'+esc(t)+'</text>'
        :'<text x="'+x+'" y="'+y+'" text-anchor="middle" style="fill:var(--muted)"><title>'+esc(labels[i])+'</title>'+esc(t)+'</text>';
 });
 s+='</svg>';
 const leg=ns>1?'<div class="cleg">'+c.ys.map((j,k)=>'<span><i style="background:'+PAL[k%PAL.length]+'"></i>'+esc(f[j])+'</span>').join('')+'</div>':'';
 return leg+'<div class="cscroll">'+s+'</div>';
}
function drawChart(host,ctx){
 const c=ctx.chart,f=ctx.fields;host.textContent='';host.className='';
 if(!c.open)return;
 host.className='chartbox';
 const numIdx=f.map((_,i)=>i).filter(i=>ctx.isNum(i));
 if(c.x==null||c.x>=f.length){const nx=f.findIndex((_,i)=>!ctx.isNum(i));c.x=nx>=0?nx:0}
 if(!c.ys||c.ys.some(j=>j>=f.length)){const y=numIdx.find(i=>i!==c.x);c.ys=y===undefined?[]:[y]}
 const cc=document.createElement('div');cc.className='cc';
 cc.innerHTML='<label>Tipo <select data-k="type"><option value="bar">Barras</option><option value="line">Linhas</option></select></label>'+
  '<label>Eixo X <select data-k="x">'+f.map((n,i)=>'<option value="'+i+'">'+esc(n)+'</option>').join('')+'</select></label>'+
  '<span>Eixo Y:</span>'+(numIdx.length?numIdx.map(i=>'<label><input type="checkbox" data-y="'+i+'"'+(c.ys.includes(i)?' checked':'')+'> '+esc(f[i])+'</label>').join(''):'<small>(nenhuma coluna numérica)</small>')+
  '<button class="sec mini" data-svg>Baixar SVG</button>';
 cc.querySelector('[data-k=type]').value=c.type;cc.querySelector('[data-k=x]').value=String(c.x);
 const plot=document.createElement('div');
 const redraw=()=>{plot.innerHTML=chartHtml(f,ctx.page(),c)+'<small>Usa as linhas da página atual ('+nf(ctx.page().length)+'). Aumente as linhas por página para incluir mais pontos.</small>'};
 cc.querySelector('[data-k=type]').onchange=e=>{c.type=e.target.value;redraw()};
 cc.querySelector('[data-k=x]').onchange=e=>{c.x=+e.target.value;redraw()};
 for(const cb of cc.querySelectorAll('[data-y]'))cb.onchange=()=>{c.ys=[...cc.querySelectorAll('[data-y]:checked')].map(x=>+x.dataset.y);redraw()};
 cc.querySelector('[data-svg]').onclick=()=>{const sv=plot.querySelector('svg');if(sv)download(ctx.name()+'_grafico.svg',new Blob([sv.outerHTML],{type:'image/svg+xml'}))};
 host.append(cc,plot);redraw();
}

function buildSetBlock(tab,set,idx){
 const blk=document.createElement('div');blk.className='rset';
 const total=set.rows.length,pages=Math.max(1,Math.ceil(total/set.size));
 if(set.page>=pages)set.page=pages-1;
 const from=set.page*set.size,rows=set.rows.slice(from,from+set.size);
 const rerender=()=>blk.replaceWith(buildSetBlock(tab,set,idx));
 const head=document.createElement('div');head.className='rhead';
 head.appendChild(makePager({page:set.page,pages,size:set.size,total,from,count:rows.length,
  onPage:p=>{set.page=p;rerender()},onSize:n=>{set.size=n;set.page=0;setPageSize(n);rerender()}}));
 const host=document.createElement('div');
 const ctx={fields:set.fields,opts:set.opts,chart:set.chart,page:()=>rows,all:async()=>set.rows,isNum:i=>set.num[i],
  name:()=>slug(tab.title)+(tab.sets&&tab.sets.length>1?'_'+(idx+1):'')};
 blk.append(head,makeActions(ctx,()=>{set.chart.open=!set.chart.open;drawChart(host,ctx)}),host);
 drawChart(host,ctx);
 const tw=document.createElement('div');tw.className='tw';tw.innerHTML=tableHtml(set.fields,rows,set.num);
 blk.appendChild(tw);
 return blk;
}
function showResults(t){
 if(t.sets){results.className='';results.textContent='';t.sets.forEach((s,i)=>results.appendChild(buildSetBlock(t,s,i)))}
 else{results.className=t.resCls;results.innerHTML=t.res}
}

let DV=null,DVL=[];
const DV_HINT='Dê duplo clique em uma tabela no painel lateral (ou selecione várias e use “Abrir dados”) para navegar pelas linhas sem escrever SQL.';
function dvTie(t){
 const pk=t.cols.filter(c=>c.pk).map(c=>ident(c.name));
 return pk.length?pk.join(', '):(t.kind==='r'||t.kind==='p'?'ctid':'');
}
function dvParts(d){
 const t=d.t,params=[];let where='';
 if(d.filter&&t.cols.length){where=' WHERE '+t.cols.map(c=>'strpos(lower('+ident(c.name)+'::text),lower($1))>0').join(' OR ');params.push(d.filter)}
 const tie=dvTie(t);
 const order=d.sort?' ORDER BY '+ident(d.sort.col)+(d.sort.dir==='desc'?' DESC':' ASC')+' NULLS LAST'+(tie?', '+tie:''):(tie?' ORDER BY '+tie:'');
 return{from:' FROM '+qname(t)+where,order,params};
}
function mkDV(t){return{t,page:0,size:getPageSize(),sort:null,filter:'',total:null,fields:[],oids:[],rows:[],err:null,dirty:true,seq:0,opts:{scope:'all',sep:'comma'},chart:{open:false,type:'bar',x:null,ys:null}}}
function dvActivate(d){DV=d;dvRender();if(d&&d.dirty&&$('p-dat').classList.contains('on'))dvLoad()}
function openViewers(ts){
 showView('play');window.sideHide&&sideHide();
 ts=ts.filter(Boolean);if(!db||!ts.length)return;let first=null;
 for(const t of ts){let d=DVL.find(x=>x.t.key===t.key);if(!d){d=mkDV(t);DVL.push(d)}first=first||d}
 document.querySelector('[data-tab=p-dat]').click();dvActivate(first);
}
const openViewer=t=>openViewers([t]);
function closeDV(d){const i=DVL.indexOf(d);DVL.splice(i,1);d.dead=true;if(d===DV)dvActivate(DVL[Math.min(i,DVL.length-1)]||null);else dvTabs()}
function dvTabs(){
 const b=$('dvtabs');b.textContent='';
 for(const d of DVL){const el=document.createElement('div');el.className='qtab'+(d===DV?' on':'');
  el.innerHTML='<span class="nm">'+esc(d.t.label)+'</span><span class="x" title="Fechar">×</span>';
  el.onclick=e=>{if(e.target.className==='x')closeDV(d);else if(d!==DV)dvActivate(d)};
  el.onauxclick=e=>{if(e.button===1)closeDV(d)};b.appendChild(el)}
}
async function dvLoad(){
 const d=DV;if(!d)return;
 const my=++d.seq;d.dirty=false;
 if(d===DV){if(!d.fields.length)dvRender();else $('dataview').style.opacity='.55'}
 try{
  const p=dvParts(d);
  const cnt=await db.query('SELECT count(*)::text AS n'+p.from,p.params);
  if(my!==d.seq||d.dead)return;
  d.total=+cnt.rows[0].n;
  const pages=Math.max(1,Math.ceil(d.total/d.size));if(d.page>=pages)d.page=pages-1;
  const r=await db.query('SELECT *'+p.from+p.order+' LIMIT '+d.size+' OFFSET '+d.page*d.size,p.params,{rowMode:'array'});
  if(my!==d.seq||d.dead)return;
  d.fields=r.fields.map(f=>f.name);d.oids=r.fields.map(f=>f.dataTypeID);d.rows=r.rows;d.err=null;
 }catch(err){if(my!==d.seq||d.dead)return;d.err=err.message}
 if(d===DV)dvRender();
}
function dvRender(){
 const el=$('dataview'),d=DV;el.style.opacity='';dvTabs();
 if(!d){el.className='muted';el.textContent=DV_HINT;return}
 el.className='';el.textContent='';
 const t=d.t;
 const top=document.createElement('div');top.className='rhead';
 top.innerHTML='<b style="color:var(--tbl);font-family:monospace">'+esc(t.label)+'</b><small>'+(t.kind==='v'?'view':t.kind==='m'?'view materializada':t.kind==='f'?'tabela externa':'tabela')+' · '+t.cols.length+' colunas</small>';
 top.append(mkBtn('Atualizar',()=>dvLoad(),'Recarregar os dados'),
  mkBtn('Abrir como SQL',()=>{insertSelect(t);query.scrollIntoView({block:'center'})},'Inserir um SELECT desta tabela no editor'));
 const fr=document.createElement('div');fr.className='ract';
 const inp=document.createElement('input');inp.type='search';inp.className='dvq';inp.value=d.filter;
 inp.placeholder='Filtrar linhas (procura o texto em todas as colunas)…';
 const go=()=>{d.filter=inp.value.trim();d.page=0;dvLoad()};
 inp.onkeydown=e=>{if(e.key==='Enter')go()};
 fr.append(inp,mkBtn('Buscar',go));
 if(d.filter)fr.append(mkBtn('Limpar filtro',()=>{d.filter='';d.page=0;dvLoad()}));
 el.append(top,fr);
 if(d.err){const e=document.createElement('div');e.className='error';e.textContent=d.err;el.appendChild(e)}
 if(d.total!==null){
  const pages=Math.max(1,Math.ceil(d.total/d.size)),head=document.createElement('div');head.className='rhead';
  head.appendChild(makePager({page:d.page,pages,size:d.size,total:d.total,from:d.page*d.size,count:d.rows.length,
   onPage:p=>{d.page=p;dvLoad()},onSize:n=>{d.size=n;d.page=0;setPageSize(n);dvLoad()}}));
  const num=d.oids.map(o=>NUMOID.has(o)),host=document.createElement('div');
  const ctx={fields:d.fields,opts:d.opts,chart:d.chart,page:()=>d.rows,isNum:i=>num[i],
   name:()=>slug(t.name)+(d.filter?'_filtrado':''),
   all:async()=>{const p=dvParts(d);return (await db.query('SELECT *'+p.from+p.order,p.params,{rowMode:'array'})).rows}};
  const tw=document.createElement('div');tw.className='tw';
  tw.innerHTML=tableHtml(d.fields,d.rows,num,{sortable:true,sort:d.sort,types:t.cols.map(c=>c.type)});
  tw.onclick=e=>{
   const th=e.target.closest('th[data-c]');if(!th)return;
   const col=d.fields[+th.dataset.c];
   if(!d.sort||d.sort.col!==col)d.sort={col,dir:'asc'};else if(d.sort.dir==='asc')d.sort={col,dir:'desc'};else d.sort=null;
   d.page=0;dvLoad();
  };
  el.append(head,makeActions(ctx,()=>{d.chart.open=!d.chart.open;drawChart(host,ctx)}),host,tw);
  drawChart(host,ctx);
  const sm=document.createElement('small');sm.textContent='Clique no cabeçalho de uma coluna para ordenar (crescente, decrescente, sem ordem).';el.appendChild(sm);
 }else if(!d.err){const l=document.createElement('div');l.className='muted';l.textContent='Carregando…';el.appendChild(l)}
}
function dvAfterChange(){
 for(const d of [...DVL]){const nt=meta.tables.get(d.t.key);
  if(!nt){DVL.splice(DVL.indexOf(d),1);d.dead=true;if(d===DV)DV=null;continue}
  d.t=nt;if(d.sort&&!nt.cols.some(c=>c.name===d.sort.col))d.sort=null;d.dirty=true}
 if(!DV&&DVL.length)DV=DVL[0];
 dvRender();if(DV&&$('p-dat').classList.contains('on'))dvLoad();
}
