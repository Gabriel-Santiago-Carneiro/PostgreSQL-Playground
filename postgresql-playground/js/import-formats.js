function showLog(r){
 const n=r.errTotal!==undefined?r.errTotal:r.errors.length;
 $('loadlog').innerHTML=esc(r.info)+(n?' · <span class="error">'+n+' erro(s) ignorado(s) (ex.: roles/extensões inexistentes)</span><br><small>'+esc(r.errors.slice(0,4).join(' | '))+(n>4?' …':'')+'</small>':'');
}
async function doImport(title,fn){
 if(BUSY)return;BUSY=true;syncButtons();$('loadlog').textContent='';
 try{
  statusEl.textContent='Preparando banco…';
  const r=await fn();
  await afterChange();
  statusEl.textContent='Banco carregado: '+title;
  showLog(r);
  message.textContent='Pronto para executar consultas.';message.className='muted';
 }catch(err){
  if(err&&err.cancelled&&db){
   await afterChange();
   statusEl.textContent='Importação cancelada — banco parcial: '+title;
   $('loadlog').textContent='Importação interrompida: as tabelas e os dados já importados continuam disponíveis.';
   message.textContent='Importação cancelada.';message.className='muted';
  }else{statusEl.textContent='Não foi possível carregar';message.textContent=err.message;message.className='error'}
 }finally{PRG.end();BUSY=false;syncButtons()}
}
function loadText(name,text){
 return doImport(name,async()=>{
  await newDb(name);statusEl.textContent='Importando dump… (pode levar um tempo)';
  const imp=makeImporter();
  PRG.begin({total:text.length,getDone:()=>imp.S.bytes,phase:'Executando SQL'});
  await imp.feed(text);await imp.end();
  try{await db.exec('SET search_path TO public')}catch(e){}
  return {info:imp.S.ok+' bloco(s)/comando(s) executado(s)',errors:imp.S.errors,errTotal:imp.S.errTotal};
 });
}
const ACCEPT={auto:'.sql,.txt,.dump,.backup,.sqlite,.sqlite3,.db,.pglite,.tar,.tgz,.gz',sql:'.sql,.txt,.dump,.gz',custom:'.dump,.backup,.bak,.gz',sqlite:'.sqlite,.sqlite3,.db',pglite:'.pglite,.tar,.tgz,.gz',tar:'.tar,.tgz,.gz'};
$('fmt').addEventListener('change',()=>{$('dbfile').accept=ACCEPT[$('fmt').value]});
async function detect(f){
 const {gz,h}=await headOf(f,600),n=f.name.toLowerCase().replace(/\.gz$/,'');
 const at=(a,b)=>String.fromCharCode(...h.slice(a,b));
 let kind;
 if(at(0,5)==='PGDMP')kind='custom';
 else if(!gz&&at(0,15)==='SQLite format 3')kind='sqlite';
 else if(at(257,262)==='ustar')kind='tar';
 else if(!gz&&/\.(sqlite3?|db)$/.test(n))kind='sqlite';
 else if(/\.(tar|tgz|pglite)$/.test(n))kind='tar';
 else kind='sql';
 return {kind,gz};
}
function loadScript(u){return new Promise((ok,ko)=>{if(window.initSqlJs)return ok();const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>ko(new Error('Falha ao carregar o sql.js (SQLite)'));document.head.appendChild(s)})}
const SQLJS='https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/';
function mapType(t){t=(t||'').toUpperCase();
 if(/BOOL/.test(t))return 'boolean';if(/INT/.test(t))return 'bigint';if(/CHAR|CLOB|TEXT/.test(t))return 'text';
 if(/BLOB/.test(t))return 'bytea';if(/REAL|FLOA|DOUB/.test(t))return 'double precision';if(/NUMERIC|DECIMAL/.test(t))return 'numeric';return 'text'}
async function loadSqlite(name,bytes){
 await loadScript(SQLJS+'sql-wasm.js');
 const SQL=await initSqlJs({locateFile:f=>SQLJS+f}),sdb=new SQL.Database(bytes);
 await newDb(name);
 const q=s=>{const r=sdb.exec(s);return r.length?r[0].values:[]},Q=x=>'"'+String(x).replace(/"/g,'""')+'"';
 const tabs=q("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map(r=>r[0]);
 const errors=[],pkOf={},fks=[];let total=0,allRows=0;
 for(const t of tabs){try{allRows+=q('SELECT count(*) FROM '+Q(t))[0][0]}catch(e){}}
 PRG.begin({total:allRows,getDone:()=>total,phase:'Convertendo SQLite'});
 for(const t of tabs){
  statusEl.textContent='Convertendo tabela '+t+'…';
  const info=q('PRAGMA table_info('+Q(t)+')'),types=info.map(r=>mapType(r[2]));
  const pk=info.filter(r=>r[5]>0).sort((a,b)=>a[5]-b[5]).map(r=>r[1]);pkOf[t]=pk;
  const defs=info.map((r,i)=>Q(r[1])+' '+types[i]+(r[3]?' NOT NULL':''));
  if(pk.length)defs.push('PRIMARY KEY('+pk.map(Q).join(',')+')');
  await db.exec('CREATE TABLE '+Q(t)+'('+defs.join(',')+')');
  const nc=info.length,cn=info.map(r=>Q(r[1])).join(','),per=Math.max(1,Math.floor(20000/nc));
  const conv=(v,ty)=>v===null?null:ty==='boolean'?(typeof v==='string'?/^(1|t|true)$/i.test(v):!!v):v;
  const one=async(r)=>{try{await db.query('INSERT INTO '+Q(t)+'('+cn+') VALUES('+info.map((_,j)=>'$'+(j+1)).join(',')+')',r)}catch(e){errors.push(t+': '+e.message)}};
  let batch=[];
  const flush=async()=>{
   if(!batch.length)return;
   const ph=batch.map((_,i)=>'('+info.map((_,j)=>'$'+(i*nc+j+1)).join(',')+')').join(',');
   try{await db.query('INSERT INTO '+Q(t)+'('+cn+') VALUES '+ph,batch.flat())}catch(e){for(const r of batch)await one(r)}
   batch=[];await PRG.tick();
  };
  const st=sdb.prepare('SELECT * FROM '+Q(t));
  while(st.step()){batch.push(st.get().map((v,j)=>conv(v,types[j])));total++;if(batch.length>=per)await flush()}
  await flush();st.free();
  for(const ix of q('PRAGMA index_list('+Q(t)+')')){
   if(ix[2]&&ix[3]!=='pk'&&!ix[4]){
    const cols=q('PRAGMA index_info('+Q(ix[1])+')').map(r=>r[2]).filter(Boolean);
    if(cols.length)try{await db.exec('CREATE UNIQUE INDEX ON '+Q(t)+'('+cols.map(Q).join(',')+')')}catch(e){errors.push(e.message)}
   }
  }
  const g={};for(const r of q('PRAGMA foreign_key_list('+Q(t)+')')){(g[r[0]]=g[r[0]]||{to:r[2],f:[],r:[]});g[r[0]].f.push(r[3]);g[r[0]].r.push(r[4])}
  Object.values(g).forEach(x=>fks.push({t,...x}));
 }
 for(const f of fks){
  const rc=f.r.every(Boolean)?f.r:(pkOf[f.to]||[]);
  try{await db.exec('ALTER TABLE '+Q(f.t)+' ADD FOREIGN KEY('+f.f.map(Q).join(',')+') REFERENCES '+Q(f.to)+'('+rc.map(Q).join(',')+') NOT VALID')}catch(e){errors.push(f.t+' FK: '+e.message)}
 }
 for(const [vn,vs] of q("SELECT name,sql FROM sqlite_master WHERE type='view'")){try{await db.exec(vs)}catch(e){errors.push('view '+vn+': '+e.message)}}
 sdb.close();
 return {info:tabs.length+' tabela(s), '+total+' linha(s) convertidas de SQLite para PostgreSQL',errors};
}
function readTar(b){
 const m=new Map(),td=new TextDecoder();let o=0;
 const str=(a,z)=>td.decode(b.subarray(a,z)).replace(/\0.*$/s,'');
 while(o+512<=b.length){
  const n=str(o,o+100);if(!n)break;
  const size=parseInt(str(o+124,o+136).trim()||'0',8),type=String.fromCharCode(b[o+156]||48),pre=str(o+345,o+500);
  if(type==='0'||type==='\0')m.set((pre?pre+'/':'')+n,b.subarray(o+512,o+512+size));
  o+=512+Math.ceil(size/512)*512;
 }
 return m;
}
async function loadTar(name,file){
 PRG.begin({total:0,phase:'Lendo e descompactando arquivo'});await PRG.tick(true);
 let b=new Uint8Array(await file.arrayBuffer());
 if(b[0]===0x1f&&b[1]===0x8b)b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const files=readTar(b),names=[...files.keys()],base=n=>n.split('/').pop();
 if(names.some(n=>base(n)==='PG_VERSION')){
  PRG.setPhase('Restaurando diretório de dados do PGlite');await PRG.tick(true);
  await newDb(name,{loadDataDir:new File([b],'pgdata.tar',{type:'application/x-tar'})});
  return {info:'Diretório de dados PGlite restaurado',errors:[]};
 }
 const rs=names.find(n=>base(n)==='restore.sql');
 if(rs){
  const byName=new Map(names.map(n=>[base(n),files.get(n)]));
  await newDb(name);
  statusEl.textContent='Restaurando backup pg_dump (tar)… (pode levar um tempo)';
  const r=await loadDump(new TextDecoder().decode(files.get(rs)),byName);
  return {info:'Backup pg_dump (tar) restaurado: '+r.ok+' bloco(s)/comando(s) executado(s)',errors:r.errors,errTotal:r.errTotal};
 }
 throw new Error('Este .tar não é um backup do pg_dump (sem restore.sql) nem um diretório de dados PGlite (sem PG_VERSION). Conteúdo: '+names.slice(0,5).join(', '));
}
async function loadFile(f){
 if(BUSY)return;
 let fm=$('fmt').value,gz=false;
 try{
  if(fm==='auto'){const d=await detect(f);fm=d.kind;gz=d.gz}
  else{gz=(await headOf(f,2)).gz;if(fm==='pglite')fm='tar'}
 }catch(e){statusEl.textContent='Não foi possível ler o arquivo';message.textContent=e.message;message.className='error';return}
 const name=f.name.replace(/\.gz$/i,'').replace(/\.[^.]+$/,'')||'banco';
 const lbl={sql:'SQL',custom:'pg_dump custom',sqlite:'SQLite',tar:'PGlite/TAR'}[fm];
 return doImport(f.name+' ('+lbl+(gz&&fm!=='tar'?' · gzip':'')+')',async()=>{
  if(fm==='sql')return loadSqlFile(name,f,gz);
  if(fm==='custom')return loadCustom(name,f,gz);
  if(fm==='sqlite')return loadSqlite(name,new Uint8Array(await f.arrayBuffer()));
  return loadTar(name,f);
 });
}
$('dbfile').addEventListener('change',async e=>{
 const f=e.target.files[0];if(!f)return;
 await loadFile(f);e.target.value='';
});
