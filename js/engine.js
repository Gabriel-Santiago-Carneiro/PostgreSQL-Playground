async function newDb(name,opts){
 if(!PGliteCls){
  statusEl.textContent='Carregando motor PostgreSQL (WASM)…';
  ({PGlite:PGliteCls}=await import('https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.2.17/dist/index.js'));
 }
 if(db){try{await db.close()}catch(e){}db=null;document.documentElement.dataset.connected='false'}
 db=new PGliteCls(opts||{});await db.waitReady;document.documentElement.dataset.connected='true';
 $('dbname').textContent=name;document.title=name+' — PostgreSQL Playground';
 ER.pos={};ER.sel=null;
 TX.open=false;TX.stack=[];if(window.updUndo)updUndo();DVL.forEach(d=>d.dead=true);DVL=[];DV=null;dvRender();TR.sel.clear();TR.cols.clear();TR.closed.clear();TR.cur=TR.anchor=null;renderTree();syncButtons();
}
