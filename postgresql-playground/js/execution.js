function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function fmt(v){
 if(v===null||v===undefined)return null;
 if(v instanceof Date)return isNaN(v)?'Invalid Date':v.toISOString();
 if(v instanceof Uint8Array)return '\\x'+[...v].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(typeof v==='object')return JSON.stringify(v);
 return String(v);
}
async function runQuery(){
 if(QT.active.kind==='ddl')return ddlRun(QT.active);
 const tab=QT.active;
 if(!db){setMsg(tab,'Primeiro carregue um banco (ou crie um vazio).','error');return}
 const sel=query.value.slice(query.selectionStart,query.selectionEnd).trim();
 const sql=sel||query.value;
 if(!sql.trim()){setMsg(tab,'Digite uma consulta para executar.','muted');return}
 const t0=performance.now();ERRL=0;gutUpd();histAdd(sql);SB.start();
 tab.running++;syncTabs();
 try{
  if(TX.open)await db.exec('SAVEPOINT pq');let out;
  try{out=await db.exec(sql,{rowMode:'array'});if(TX.open)try{await db.exec('RELEASE pq')}catch(_){}}catch(e){if(TX.open)try{await db.exec('ROLLBACK TO pq;RELEASE pq')}catch(_){}throw e}
  if(/\b(commit|rollback|abort)\b/i.test(sql)){TX.open=false;TX.stack=[];updUndo()}
  const ms=Math.round(performance.now()-t0);
  const sets=out.filter(o=>o.fields&&o.fields.length).map(newSet);
  if(sets.length)setSets(tab,sets);
  else{const n=out.reduce((a,o)=>a+(o.affectedRows||0),0);setResults(tab,'Comando executado com sucesso ('+n+' linha(s) afetada(s)).','')}
  SB.ok(ms,out.reduce((a,o)=>a+((o.fields&&o.fields.length)?o.rows.length:(o.affectedRows||0)),0));
  setMsg(tab,'Execução concluída em '+ms+' ms.','muted');
  if(tab===QT.active)document.querySelector('[data-tab=p-res]').click();
  await afterChange();
 }catch(err){setResults(tab,'','');let m=err.message;const p=+err.position;
  if(p>0){const base=sel?query.value.slice(0,query.selectionStart).split('\n').length-1:0;ERRL=base+sql.slice(0,p-1).split('\n').length;m+=' (linha '+ERRL+')';gutUpd()}
  SB.err(performance.now()-t0,m);setMsg(tab,m,'error')}
 finally{tab.running--;syncTabs()}
}
$('run').addEventListener('click',runQuery);
$('clear').addEventListener('click',()=>{setResults(QT.active,'Resultados limpos.','muted');setMsg(QT.active,'','muted')});

document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{
 document.querySelectorAll('.tabs button,.pane').forEach(x=>x.classList.remove('on'));
 b.classList.add('on');$(b.dataset.tab).classList.add('on');
 if(b.dataset.tab==='p-er')erRender(true);
 if(b.dataset.tab==='p-dat'&&DV&&DV.dirty)dvLoad();
}));
