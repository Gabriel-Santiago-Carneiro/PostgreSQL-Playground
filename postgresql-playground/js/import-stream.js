const fmtB=n=>n<1024?Math.round(n)+' B':n<1048576?(n/1024).toFixed(0)+' KB':n<1073741824?(n/1048576).toFixed(1)+' MB':(n/1073741824).toFixed(2)+' GB';
const fmtT=s=>s<60?Math.max(1,Math.round(s))+'s':Math.floor(s/60)+'min '+String(Math.round(s%60)).padStart(2,'0')+'s';
const PRG={on:false,t0:0,total:0,getDone:()=>0,phase:'',cancel:false,last:0,shown:false,
 begin(o){this.on=true;this.t0=performance.now();this.total=o.total||0;this.getDone=o.getDone||(()=>0);this.phase=o.phase||'';
  this.cancel=false;this.last=0;this.shown=false;$('pcancel').disabled=false;this.render()},
 setPhase(p){this.phase=p},
 stop(){if(this.cancel){const e=new Error('Importação cancelada');e.cancelled=true;throw e}},
 async tick(force){
  if(!this.on)return;this.stop();
  const now=performance.now();if(!force&&now-this.last<120)return;
  this.last=now;this.render();
  await new Promise(r=>setTimeout(r,0));
  this.stop();
 },
 render(){
  if(!this.on)return;
  const now=performance.now(),sec=(now-this.t0)/1000;
  if(!this.shown&&now-this.t0<400)return;
  this.shown=true;$('prog').hidden=false;
  const done=this.total?Math.min(this.getDone(),this.total):this.getDone(),pct=this.total?done/this.total*100:0;
  $('pbar').classList.toggle('ind',!this.total);$('pfill').style.width=this.total?pct.toFixed(1)+'%':'';
  let t=this.phase?this.phase+' · ':'';
  if(this.total){t+=pct.toFixed(0)+'% · '+fmtB(done)+' de '+fmtB(this.total);
   if(sec>1.5&&done>0&&pct<99.5){const rate=done/sec;t+=' · '+fmtB(rate)+'/s · ~'+fmtT((this.total-done)/rate)+' restantes'}}
  else t+=fmtB(done);
  if(!$('pcancel').disabled)$('plabel').textContent=t+' · '+fmtT(sec);
 },
 end(){this.on=false;$('prog').hidden=true}
};
$('pcancel').addEventListener('click',()=>{PRG.cancel=true;$('pcancel').disabled=true;$('plabel').textContent='Cancelando…'});
let BUSY=false;
function syncButtons(){
 for(const id of ['dbfile','empty','sample','fmt'])$(id).disabled=BUSY;
 $('dbexport').disabled=BUSY||!db;
}

function splitPartial(s){
 const out=[],n=s.length,dq=/\$[A-Za-z_]*\$/y,sp=/[-\/'"$;]/g;let st=0,i=0;
 while(i<n){
  sp.lastIndex=i;const m=sp.exec(s);if(!m){i=n;break}
  i=m.index;const c=s[i],d=s[i+1];
  if(c==='-'){if(d==='-'){const j=s.indexOf('\n',i);i=j<0?n:j}else i++;continue}
  if(c==='/'){if(d==='*'){const j=s.indexOf('*/',i+2);i=j<0?n:j+2}else i++;continue}
  if(c==="'"||c==='"'){let j=s.indexOf(c,i+1);while(j>=0&&s[j+1]===c)j=s.indexOf(c,j+2);i=j<0?n:j+1;continue}
  if(c==='$'){dq.lastIndex=i;const t=dq.exec(s);if(t){const j=s.indexOf(t[0],i+t[0].length);i=j<0?n:j+t[0].length}else i++;continue}
  out.push(s.slice(st,i));st=i+1;i++;
 }
 return {stmts:out,rest:s.slice(st)};
}
function stBody(s){
 let i=0;
 for(;;){while(i<s.length&&s.charCodeAt(i)<=32)i++;if(s.startsWith('--',i)){const j=s.indexOf('\n',i);if(j<0)return '';i=j+1}else break}
 return s.slice(i,i+60);
}
function splitSql(s){const r=splitPartial(s);if(/\S/.test(r.rest))r.stmts.push(r.rest);return r.stmts.filter(x=>stBody(x))}

const SQL_FLUSH=1<<20,COPY_BATCH=4<<20,STMT_BATCH=512<<10;
const RX_FILECOPY=/^COPY\s.+\sFROM\s+'(?:\$\$PATH\$\$[\/\\])?([^']+)'\s*;/i,RX_STDIN=/^COPY\s.+\sFROM\s+stdin\s*;/i;
const skipStmt=b=>/^(DROP|CREATE|ALTER)\s+DATABASE\s/i.test(b)||/^SET\s+transaction_timeout\s*=/i.test(b);
function makeImporter(files){
 const S={ok:0,errors:[],errTotal:0,bytes:0,ctx:''};
 const err=m=>{S.errTotal++;if(S.errors.length<300)S.errors.push((S.ctx?S.ctx+': ':'')+m)};
 let parts=[],psz=0,nextCheck=SQL_FLUSH,carry='',cp=null;
 async function execStatements(stmts){
  let batch=[],sz=0;
  const run=async()=>{
   if(!batch.length)return;const b=batch;batch=[];sz=0;
   try{await db.exec(b.join(';\n')+';');S.ok+=b.length}
   catch(e){
    if(b.length===1)err(e.message);
    else for(const st of b){try{await db.exec(st);S.ok++}catch(er){err(er.message)}}
   }
   await PRG.tick();
  };
  for(const st of stmts){const b=stBody(st);if(!b||skipStmt(b))continue;batch.push(st);sz+=st.length;if(sz>=STMT_BATCH)await run()}
  await run();
 }
 async function flushSql(final){
  if(!parts.length)return;
  const text=parts.join('\n');parts=[];psz=0;
  const r=splitPartial(text),stmts=r.stmts;let rest=r.rest;
  if(final){if(/\S/.test(rest))stmts.push(rest);rest=''}
  await execStatements(stmts);
  if(rest){parts=[rest];psz=rest.length}
  nextCheck=Math.max(SQL_FLUSH,psz*2);
 }
 function copyBegin(cmd){
  const m=cmd.match(/^\s*COPY\s+(\S+)/i);
  cp={cmd:cmd.replace(/FROM\s+stdin\s*;/i,"FROM '/dev/blob';"),parts:[],sz:0,carry:'',name:m?m[1]:''};
  PRG.setPhase('COPY '+cp.name);S.ctx='COPY '+cp.name;
 }
 async function copyFlush(){
  if(!cp||!cp.parts.length)return;
  let data=cp.parts.join('\n')+'\n';cp.parts=[];cp.sz=0;
  if(data.endsWith('\\.\n')&&(data.length===3||data[data.length-4]==='\n'))data=data.slice(0,-3);
  if(data)try{await db.query(cp.cmd,[],{blob:new Blob([data])});S.ok++}catch(e){err(e.message)}
  await PRG.tick();
 }
 async function copyFeedText(t){
  t=cp.carry+t;const i=t.lastIndexOf('\n');
  if(i<0){cp.carry=t;return}
  cp.carry=t.slice(i+1);
  const body=t.slice(0,i);cp.parts.push(body);cp.sz+=body.length+1;
  if(cp.sz>=COPY_BATCH)await copyFlush();
 }
 async function copyEnd(){
  if(!cp)return;
  if(cp.carry){cp.parts.push(cp.carry);cp.carry=''}
  await copyFlush();cp=null;S.ctx='';PRG.setPhase('Executando SQL');
 }
 async function fileCopy(l,fname){
  await flushSql(true);
  const raw=files.get(fname.split(/[\/\\]/).pop());
  if(!raw){parts.push('-- arquivo de dados ausente: '+fname);psz+=40;return}
  copyBegin(l.replace(/FROM\s+'[^']*'\s*;/i,'FROM stdin;'));
  let d=new TextDecoder().decode(raw);const e=d.search(/(^|\n)\\\.(\r?\n|$)/);if(e>=0)d=d.slice(0,e+(d[e]==='\n'?1:0));
  S.bytes+=d.length;
  await copyFeedText(d);await copyEnd();
 }
 async function lines(arr){
  for(let l of arr){
   if(l.charCodeAt(l.length-1)===13)l=l.slice(0,-1);
   S.bytes+=l.length+1;
   if(cp){
    if(l==='\\.')await copyEnd();
    else{cp.parts.push(l);cp.sz+=l.length+1;if(cp.sz>=COPY_BATCH)await copyFlush()}
    continue;
   }
   const c0=l.charCodeAt(0);
   if(c0===67||c0===99){
    if(files){const mf=l.match(RX_FILECOPY);if(mf){await fileCopy(l,mf[1]);continue}}
    if(RX_STDIN.test(l)){await flushSql(true);copyBegin(l);continue}
   }
   if(c0===92)continue;
   parts.push(l);psz+=l.length+1;
   if(psz>=nextCheck)await flushSql(false);
  }
 }
 return {S,
  addError:err,
  async feed(text){text=carry+text;const a=text.split('\n');carry=a.pop();await lines(a)},
  async endText(){if(carry){const c=carry;carry='';await lines([c])}await flushSql(true)},
  async end(){await this.endText();await copyEnd();S.ctx=''},
  copyBegin,copyFeedText,copyEnd,
  async sql(text,ctx){S.ctx=ctx||'';const st=splitSql(text);await execStatements(st);S.ctx=''}
 };
}
async function loadDump(text,files){
 const imp=makeImporter(files);let tot=text.length;
 if(files)for(const v of files.values())tot+=v.length;
 PRG.begin({total:tot,getDone:()=>imp.S.bytes,phase:'Executando SQL'});
 await imp.feed(text);await imp.end();
 try{await db.exec('SET search_path TO public')}catch(e){}
 return {ok:imp.S.ok,errors:imp.S.errors,errTotal:imp.S.errTotal};
}

function fileStream(f,cnt,gz){
 let s=f.stream().pipeThrough(new TransformStream({transform(c,ctl){cnt.n+=c.length;ctl.enqueue(c)}}));
 if(gz)s=s.pipeThrough(new DecompressionStream('gzip'));
 return s;
}
async function gunzipHead(f,n){
 const rd=f.stream().pipeThrough(new DecompressionStream('gzip')).getReader();let out=new Uint8Array(0);
 try{while(out.length<n){const {value,done}=await rd.read();if(done)break;const t=new Uint8Array(out.length+value.length);t.set(out);t.set(value,out.length);out=t}}
 finally{try{await rd.cancel()}catch(e){}}
 return out.slice(0,n);
}
async function headOf(f,n){
 const raw=new Uint8Array(await f.slice(0,n).arrayBuffer());
 return raw[0]===0x1f&&raw[1]===0x8b?{gz:true,h:await gunzipHead(f,n)}:{gz:false,h:raw};
}
async function loadSqlFile(name,f,gz){
 await newDb(name);statusEl.textContent='Importando dump… (pode levar um tempo)';
 const imp=makeImporter(),cnt={n:0};
 PRG.begin({total:f.size,getDone:()=>cnt.n,phase:gz?'Descompactando e executando SQL':'Executando SQL'});
 const rd=fileStream(f,cnt,gz).getReader(),dec=new TextDecoder();
 try{
  for(;;){const {value,done}=await rd.read();if(done)break;await imp.feed(dec.decode(value,{stream:true}));await PRG.tick()}
  await imp.feed(dec.decode());await imp.end();
 }catch(e){try{await rd.cancel()}catch(_){}throw e}
 try{await db.exec('SET search_path TO public')}catch(e){}
 return {info:imp.S.ok+' comando(s)/bloco(s) executado(s)'+(gz?' · arquivo .gz':''),errors:imp.S.errors,errTotal:imp.S.errTotal};
}
