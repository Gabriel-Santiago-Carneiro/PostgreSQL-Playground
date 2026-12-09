const SYS="n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%'";
const A=v=>Array.isArray(v)?v:String(v).replace(/^\{|\}$/g,'').split(',').map(x=>x.replace(/^"|"$/g,''));
const keyOf=(s,t)=>s+'.'+t;
async function refreshMeta(){
 const q=async s=>(await db.query(s)).rows;
 const cols=await q(`SELECT n.nspname sch,c.relname tbl,c.relkind kind,a.attname::text col,format_type(a.atttypid,a.atttypmod) typ,a.attnotnull nn
  FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE a.attnum>0 AND NOT a.attisdropped AND c.relkind IN ('r','p','v','m','f') AND ${SYS} ORDER BY 1,2,a.attnum`);
 const pks=await q(`SELECT n.nspname sch,c.relname tbl,(SELECT array_agg(a.attname::text) FROM pg_attribute a WHERE a.attrelid=k.conrelid AND a.attnum=ANY(k.conkey)) cols
  FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE k.contype='p' AND ${SYS}`);
 const fks=await q(`SELECT k.conname::text name,n.nspname sch,c.relname tbl,
  (SELECT array_agg(a.attname::text ORDER BY u.o) FROM unnest(k.conkey) WITH ORDINALITY u(num,o) JOIN pg_attribute a ON a.attrelid=k.conrelid AND a.attnum=u.num) cols,
  fn.nspname fsch,fc.relname ftbl,k.confdeltype::text del,k.confupdtype::text upd,
  (SELECT array_agg(a.attname::text ORDER BY u.o) FROM unnest(k.confkey) WITH ORDINALITY u(num,o) JOIN pg_attribute a ON a.attrelid=k.confrelid AND a.attnum=u.num) fcols
  FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  JOIN pg_class fc ON fc.oid=k.confrelid JOIN pg_namespace fn ON fn.oid=fc.relnamespace WHERE k.contype='f' AND ${SYS}`);
 let uqs=[];
 try{uqs=await q(`SELECT n.nspname sch,c.relname tbl,(SELECT array_agg(a.attname::text) FROM unnest((i.indkey::int2[])[1:i.indnkeyatts]) u(num) JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=u.num) cols
  FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE i.indisunique AND i.indisvalid AND i.indpred IS NULL AND i.indexprs IS NULL AND ${SYS}`)}catch(e){uqs=[]}
 const tables=new Map();
 for(const r of cols){
  const k=keyOf(r.sch,r.tbl);
  if(!tables.has(k))tables.set(k,{key:k,sch:r.sch,name:r.tbl,kind:r.kind,cols:[]});
  tables.get(k).cols.push({name:r.col,type:r.typ,nn:r.nn,pk:false,fk:false});
 }
 for(const t of tables.values())t.uniq=[];
 for(const u of uqs){const t=tables.get(keyOf(u.sch,u.tbl));if(t&&u.cols)t.uniq.push(A(u.cols))}
 for(const p of pks){const t=tables.get(keyOf(p.sch,p.tbl));if(t&&p.cols)for(const c of A(p.cols)){const x=t.cols.find(y=>y.name===c);if(x)x.pk=true}}
 const rels=[];
 for(const f of fks){
  const a=keyOf(f.sch,f.tbl),b=keyOf(f.fsch,f.ftbl),t=tables.get(a);if(!t||!tables.has(b))continue;
  const fc=A(f.cols),pc=A(f.fcols);
  for(const c of fc){const x=t.cols.find(y=>y.name===c);if(x)x.fk=true}
  const nn=fc.every(c=>{const x=t.cols.find(y=>y.name===c);return x&&x.nn});
  const one=t.uniq.some(u=>u.length&&u.every(c=>fc.includes(c)));
  rels.push({name:f.name,from:a,to:b,fcols:fc,tcols:pc,nn,one,del:f.del,upd:f.upd});
 }
 for(const t of tables.values())t.label=(t.sch==='public'?'':t.sch+'.')+t.name;
 meta={tables,fks:rels};
 tbSet=new Set();colSet=new Set();
 for(const t of tables.values()){tbSet.add(t.name.toLowerCase());t.cols.forEach(c=>colSet.add(c.name.toLowerCase()))}
 refresh();
}
const ident=x=>/^[a-z_][a-z0-9_]*$/.test(x)?x:'"'+x.replace(/"/g,'""')+'"';
const qname=t=>(t.sch==='public'?'':ident(t.sch)+'.')+ident(t.name);
function insertSelect(t){
 const sql='SELECT *\nFROM '+qname(t)+'\nLIMIT 100;',a=QT.active;
 if(a.kind==='ddl'||(query.value.trim()&&!a.auto))addTab(sql,true,t.name);
 else{query.value=sql;refresh();a.auto=true;persist();query.focus()}
}
async function afterChange(){
 try{await refreshMeta()}catch(e){console.error(e)}
 renderStructure();renderTree();renderSchemaSelect();if($('p-er').classList.contains('on'))erRender();dvAfterChange();
}
function renderStructure(){
 const el=$('structure');
 if(!meta.tables.size){el.textContent='O banco não possui tabelas.';return}
 const rels=meta.fks;let h='';
 for(const t of meta.tables.values()){
  h+='<details><summary><b data-k="'+esc(t.key)+'" style="color:var(--tbl);cursor:pointer">'+esc(t.label)+'</b> <small>'+(t.kind==='v'?'view':t.kind==='m'?'view materializada':'tabela')+' · '+t.cols.length+' colunas</small> <span class="lnk" data-sel="'+esc(t.key)+'" title="Inserir um SELECT no editor">SELECT</span></summary>';
  for(const c of t.cols){
   const ref=rels.find(r=>r.from===t.key&&r.fcols.includes(c.name));
   h+='<div class="col"><span class="badge">'+(c.pk?'🔑':'')+(c.fk?'🔗':'')+'</span><span>'+esc(c.name)+'</span><span class="ty">'+esc(c.type)+'</span>'+(c.nn?'<small>NOT NULL</small>':'')+(ref?'<small>→ '+esc(meta.tables.get(ref.to).label)+'</small>':'')+'</div>';
  }
  h+='</details>';
 }
 el.className='';el.innerHTML=h;
}
$('structure').addEventListener('click',e=>{
 const ds=e.target.dataset||{};
 if(ds.k){e.preventDefault();openViewer(meta.tables.get(ds.k))}
 else if(ds.sel){e.preventDefault();insertSelect(meta.tables.get(ds.sel))}
});
