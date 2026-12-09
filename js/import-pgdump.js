class FR{
 constructor(f){this.f=f;this.size=f.size;this.pos=0;this.hi=0;this.buf=new Uint8Array(0);this.bpos=0;this.win=65536;this.intSize=4;this.offSize=8}
 async read(n){
  if(n<0||this.pos+n>this.size)throw new Error('Arquivo truncado ou corrompido');
  if(this.pos<this.bpos||this.pos+n>this.bpos+this.buf.length){
   this.win=this.pos===this.bpos+this.buf.length?Math.min(this.win*2,4<<20):65536;
   const end=Math.min(this.size,this.pos+Math.max(n,this.win));
   this.buf=new Uint8Array(await this.f.slice(this.pos,end).arrayBuffer());this.bpos=this.pos;
  }
  const o=this.pos-this.bpos;this.pos+=n;if(this.pos>this.hi)this.hi=this.pos;
  return this.buf.subarray(o,o+n);
 }
 async byte(){return (await this.read(1))[0]}
 async int(){const sg=await this.byte(),b=await this.read(this.intSize);let v=0;for(let i=0;i<b.length;i++)v+=b[i]*Math.pow(256,i);return sg?-v:v}
 async str(){const l=await this.int();if(l<0)return null;if(l>(256<<20))throw new Error('TOC inválido');return l?new TextDecoder().decode(await this.read(l)):''}
}
async function readCustomToc(fr){
 const mg=await fr.read(5);
 if(String.fromCharCode(...mg)!=='PGDMP')throw new Error('Arquivo não é um dump no formato custom do pg_dump (assinatura PGDMP ausente).');
 const vmaj=await fr.byte(),vmin=await fr.byte(),vrev=(vmaj>1||(vmaj===1&&vmin>0))?await fr.byte():0;
 const ver=vmaj*65536+vmin*256+vrev,ge=(a,b)=>ver>=a*65536+b*256,vs=vmaj+'.'+vmin+'.'+vrev;
 if(vmaj!==1||!ge(1,10))throw new Error('Versão do arquivo de dump ('+vs+') não suportada (mínimo 1.10, PostgreSQL 9.x ou mais novo).');
 fr.intSize=await fr.byte();fr.offSize=ge(1,7)?await fr.byte():fr.intSize;
 const fmt=await fr.byte();
 if(fmt!==1)throw new Error('Este arquivo é um dump do pg_dump em formato '+(fmt===3?'tar':fmt===5?'diretório':'desconhecido ('+fmt+')')+', não "custom" (-Fc).');
 let alg;
 if(ge(1,15))alg=await fr.byte();
 else{const lvl=ge(1,4)?await fr.int():await fr.byte();alg=lvl!==0?1:0}
 for(let i=0;i<7;i++)await fr.int();
 const dbname=await fr.str();await fr.str();const dumper=await fr.str();
 const n=await fr.int(),tocStart=fr.pos;
 if(n<0||n>5e6)throw new Error('TOC inválido');
 const parse=async rk=>{
  fr.pos=tocStart;const toc=[];
  for(let i=0;i<n;i++){
   const te={};
   te.id=await fr.int();if(te.id<=0)throw new Error('TOC inválido');
   te.hadDumper=await fr.int();await fr.str();await fr.str();
   te.tag=await fr.str();te.desc=await fr.str();te.section=await fr.int();
   te.defn=await fr.str();te.drop=await fr.str();te.copy=await fr.str();
   te.ns=await fr.str();await fr.str();
   if(ge(1,14))await fr.str();
   if(rk)await fr.int();
   te.owner=await fr.str();await fr.str();
   for(;;){if((await fr.str())===null)break}
   te.state=await fr.byte();
   let off=0;for(let k=0;k<fr.offSize;k++)off+=(await fr.byte())*Math.pow(256,k);te.pos=off;
   if(!te.desc||!/^[A-Z][A-Z0-9 _]*$/.test(te.desc)||te.state<1||te.state>3)throw new Error('TOC inválido');
   toc.push(te);
  }
  return toc;
 };
 let toc;
 if(ge(1,16)){try{toc=await parse(true)}catch(e){toc=await parse(false)}}else toc=await parse(false);
 return {ver,vs,alg,toc,dbname,dumper};
}
const CUSTOM_SKIP=/^(ACL|DEFAULT ACL|DATABASE.*|BLOBS?|BLOB .*|LARGE OBJECT.*|STATISTICS DATA|TABLESPACE|ROLE)$/;
async function loadCustom(name,f,gz){
 let src=f;
 if(gz){statusEl.textContent='Descompactando…';PRG.begin({total:0,phase:'Descompactando .gz'});await PRG.tick(true);src=await new Response(f.stream().pipeThrough(new DecompressionStream('gzip'))).blob()}
 const fr=new FR(src),H=await readCustomToc(fr);
 if(H.alg>1)throw new Error('Este dump usa compressão '+(H.alg===2?'LZ4':'Zstandard')+', ainda não suportada no navegador. Gere novamente com "pg_dump -Fc -Z gzip" (ou -Z 0), ou exporte como SQL.');
 await newDb(name);statusEl.textContent='Restaurando dump custom… (pode levar um tempo)';
 const imp=makeImporter(),notes=[];let blobs=false,seqStop=false;
 const sequential=H.toc.some(t=>t.state===1&&t.hadDumper);
 PRG.begin({total:src.size,getDone:()=>fr.hi,phase:'Restaurando estrutura'});
 const readData=async te=>{
  const bt=await fr.byte();await fr.int();
  if(bt!==1)throw new Error('bloco de dados inesperado');
  let cs=new ReadableStream({async pull(c){const len=await fr.int();if(len<=0){c.close();return}c.enqueue(new Uint8Array(await fr.read(len)))}});
  if(H.alg===1)cs=cs.pipeThrough(new DecompressionStream('deflate'));
  const rd=cs.getReader(),dec=new TextDecoder();
  PRG.setPhase((te.copy?'COPY ':'Dados ')+(te.ns?te.ns+'.':'')+te.tag);
  if(te.copy)imp.copyBegin(te.copy);
  try{
   const put=async t=>{if(!t)return;if(te.copy)await imp.copyFeedText(t);else await imp.feed(t)};
   for(;;){const {value,done}=await rd.read();if(done)break;await put(dec.decode(value,{stream:true}));await PRG.tick()}
   await put(dec.decode());
  }catch(e){try{await rd.cancel()}catch(_){}throw e}
  finally{if(te.copy)await imp.copyEnd();else await imp.endText()}
 };
 for(const te of H.toc){
  await PRG.tick();
  const d=te.desc,hasData=te.hadDumper&&te.state!==3;
  if(CUSTOM_SKIP.test(d)||(d==='SCHEMA'&&te.tag==='public')){
   if(/BLOB|LARGE/.test(d)&&hasData){blobs=true;if(sequential)seqStop=true}
   continue;
  }
  if(te.defn&&te.defn.trim())await imp.sql(te.defn,d+' '+(te.tag||''));
  if(hasData){
   if(te.state===2)fr.pos=te.pos;else if(seqStop)continue;
   PRG.setPhase('Restaurando dados');
   try{await readData(te)}catch(e){if(e.cancelled)throw e;imp.addError(d+' '+te.tag+': '+e.message)}
   PRG.setPhase('Restaurando objetos');
  }
 }
 try{await db.exec('SET search_path TO public')}catch(e){}
 if(blobs)notes.push('objetos grandes (large objects) não são importados');
 if(seqStop)notes.push('dados após objetos grandes em arquivo sequencial foram ignorados');
 return {info:'Dump custom (pg_dump -Fc, formato '+H.vs+(H.dumper?', pg_dump '+H.dumper:'')+') restaurado: '+imp.S.ok+' comando(s)/bloco(s)'+(notes.length?' · '+notes.join(' · '):''),errors:imp.S.errors,errTotal:imp.S.errTotal};
}
