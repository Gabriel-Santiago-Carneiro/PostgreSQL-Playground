const FMT_UP=new Set(('select from where and or not in is null like ilike similar to between exists as on using join inner left right full outer cross natural lateral group by order having limit offset fetch distinct all union intersect except insert into values update set delete create table view materialized drop alter add column rename primary foreign references default unique check constraint case when then else end asc desc with recursive over partition filter returning true false cascade restrict if begin commit rollback nulls only any some do conflict nothing temporary temp unlogged truncate explain analyze for unbounded preceding following window').split(' '));
const FMT_DDL=new Set('function procedure trigger index schema sequence extension type database role'.split(' '));
const FMT_SPC=new Set('in as values on and or not from join where using exists any some all over filter union intersect except select by set into when then else case between like ilike is returning with having limit offset table conflict check unique default do if to distinct lateral key'.split(' '));
const FMT_UNARY=new Set('select where and or not when then else in on by limit offset values set having between like ilike is'.split(' '));
const FMT_JN=new Set('join outer inner left right full cross natural'.split(' '));
const STOP_SEL=new Set('from where group order having limit offset union intersect except fetch into returning window'.split(' '));
const STOP_SET=new Set(['from','where','returning']);
const STOP_VAL=new Set(['on','returning']);
const FTOK=/(\s+)|(--[^\n]*)|(\/\*[\s\S]*?(?:\*\/|$))|([eE]'(?:[^'\\]|\\[\s\S]|'')*'?)|([bBxXnN]?'(?:[^']|'')*'?)|("(?:[^"]|"")*"?)|(\$([A-Za-z_\u0080-\uFFFF]*)\$[\s\S]*?\$\8\$)|(\$\d+)|(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([A-Za-z_\u0080-\uFFFF][\w$\u0080-\uFFFF]*)|(::)|([-+*\/<>=~!@#%^&|?`]+)|(\\[^\n]*)|([\s\S])/g;
function ftok(src){
 const out=[];let m,nlb=true;FTOK.lastIndex=0;
 while((m=FTOK.exec(src))!==null){
  if(m[1]!==undefined){if(m[1].indexOf('\n')>=0)nlb=true;continue}
  const t=(m[2]!==undefined||m[14]!==undefined)?'lc':m[3]!==undefined?'bc':(m[4]!==undefined||m[5]!==undefined||m[7]!==undefined)?'str':m[6]!==undefined?'qid':m[9]!==undefined?'param':m[10]!==undefined?'num':m[11]!==undefined?'word':m[12]!==undefined?'cast':m[13]!==undefined?'op':'p';
  let v=m[0];
  if(t==='lc'||(t==='bc'&&!v.endsWith('*/')))v=v.replace(/\s+$/,'');
  if(t==='op'&&!/[~!@#%^&|`?]/.test(v)){const k=v.length;while(v.length>1&&/[+-]$/.test(v))v=v.slice(0,-1);FTOK.lastIndex-=k-v.length}
  out.push({t,v,l:t==='word'?v.toLowerCase():'',nlb});nlb=false;
 }
 return out;
}
function formatSql(src){
 const T=ftok(src),IND='    ';
 if(!T.length)return src;
 let out='',ls=true,cur=0,pend=null,pblank=false,force=false,prev=null,ctx=false;
 const mkF=(kind,base,ind)=>({kind,base,ind,clause:'',between:false,ib:false,ip:false,dist:false,jp:false,inl:false});
 let stack=[mkF('root',0,0)],stmt={first:null,ct:false,ld:false};
 const top=()=>stack[stack.length-1];
 const nxt=i=>{for(let j=i+1;j<T.length;j++)if(T[j].t!=='lc'&&T[j].t!=='bc')return T[j];return null};
 function look(i,stop,withCase){
  let d=0;
  for(let j=i+1;j<T.length;j++){
   const x=T[j];
   if(x.t==='p'){
    if(x.v==='('||x.v==='[')d++;
    else if(x.v===')'||x.v===']'){if(d===0)return false;d--}
    else if(d===0){if(x.v===',')return true;if(x.v===';')return false}
   }else if(x.t==='word'&&d===0){if(stop.has(x.l))return false;if(withCase&&x.l==='case')return true}
  }
  return false;
 }
 function caseInfo(i){
  let d=1,len=0,lc=false;
  for(let j=i+1;j<T.length;j++){
   const x=T[j];
   if(x.t==='lc')lc=true;
   if(x.t==='word'){
    if(x.l==='select')len+=1000;
    if(x.l==='case'&&!(T[j-1]&&T[j-1].l==='end'))d++;
    else if(x.l==='end'){d--;if(d===0)return{len,lc}}
   }
   len+=x.v.length+1;
  }
  return{len:1e9,lc};
 }
 function nl(l,blank){
  out=out.replace(/[ \t]+$/,'');
  if(out&&!out.endsWith('\n'))out+='\n';
  if(blank&&out&&!out.endsWith('\n\n'))out+='\n';
  out+=IND.repeat(l);ls=true;cur=l;
 }
 function need(p,t){
  if(!p)return false;
  const v=t.v;
  if(t.t==='p'&&(v===','||v===';'||v===')'||v===']'||v==='.'||v===':'))return false;
  if(t.t==='cast')return false;
  if(p.t==='cast'||(p.t==='p'&&(p.v==='('||p.v==='['||p.v==='.'||p.v===':')))return false;
  if(p.unary)return t.t==='op';
  if(t.t==='p'&&v==='('){
   if(p.t==='word')return FMT_SPC.has(p.l)||ctx;
   if(p.t==='qid')return ctx;
   if(p.t==='p'&&(p.v===')'||p.v===']'))return false;
   return true;
  }
  if(t.t==='p'&&v==='[')return !(p.t==='word'||p.t==='qid'||(p.t==='p'&&(p.v===')'||p.v===']')));
  return true;
 }
 function emit(t,s,isCom){
  if(!ls&&(isCom||need(prev,t)))out+=' ';
  out+=s;ls=false;if(!isCom)prev=t;
 }
 for(let i=0;i<T.length;i++){
  const t=T[i],f=top(),isC=t.t==='lc'||t.t==='bc',isW=t.t==='word',l=t.l;
  if(isC){
   if(t.nlb&&!ls){if(pend!==null){nl(pend,pblank);pend=null;pblank=false}else nl(cur);force=false}
  }else{
   if(pend!==null){nl(pend,pblank);pend=null;pblank=false;force=false}
   else if(force){nl(cur);force=false}
  }
  if(isC){emit(t,t.v,true);if(t.t==='lc')force=true;continue}
  const pw=prev&&prev.t==='word'?prev.l:'';
  if(f.ip){
   if(isW&&l==='distinct'){}
   else if(isW&&l==='on'&&pw==='distinct'){f.ip=false;f.dist=true}
   else{f.ip=false;nl(f.base+1)}
  }
  const B=f.base,sl=f.kind==='root'||f.kind==='sub';
  let txt=t.v,pushCase=null,popCase=false;
  if(isW){
   if(stmt.first===null)stmt.first=l;
   if(l==='table'&&stmt.first==='create')stmt.ct=true;
   const n=nxt(i),fn=!!(n&&n.t==='p'&&n.v==='(');
   let andIn=false;
   if(l==='between')f.between=true;
   else if(l==='and'&&f.between){f.between=false;andIn=true}
   const st=!prev||(prev.t==='p'&&prev.v===')')||pw==='explain'||pw==='analyze';
   if(l==='case'&&pw!=='end'){const ci=caseInfo(i);pushCase={inl:ci.len<=70&&!ci.lc}}
   else if(f.kind==='case'){
    if(l==='when'||l==='else'){if(!f.inl)nl(f.ind+1)}
    else if(l==='end'){if(!f.inl)nl(f.ind);popCase=true}
   }else if(sl){
    switch(l){
     case 'select':nl(B);f.clause='select';f.ib=look(i,STOP_SEL,true);f.ip=f.ib;break;
     case 'from':if(pw!=='delete'&&pw!=='distinct'){nl(B);f.clause='from'}break;
     case 'where':case 'having':case 'window':case 'limit':case 'offset':case 'fetch':case 'returning':nl(B);f.clause=l;break;
     case 'group':if(pw!=='within'){nl(B);f.clause='group'}break;
     case 'order':nl(B);f.clause='order';break;
     case 'union':case 'intersect':case 'except':nl(B);f.clause='setop';break;
     case 'insert':case 'update':case 'delete':
      if(st){if(prev&&prev.v===')')nl(B);f.clause=l}break;
     case 'set':
      if(f.clause==='update'||f.clause==='conflict'){nl(B);f.clause='set';f.ib=look(i,STOP_SET);f.ip=f.ib}break;
     case 'values':
      if(pw!=='default'){nl(B);f.clause='values';f.ib=look(i,STOP_VAL);f.ip=f.ib}break;
     case 'with':
      if(ls||!prev||pw==='as'||pw==='explain'||pw==='analyze'){if(!ls&&prev&&pw!=='explain'&&pw!=='analyze')nl(B);f.clause='with'}break;
     case 'inner':case 'left':case 'right':case 'full':case 'cross':case 'natural':
      if(n&&n.t==='word'&&FMT_JN.has(n.l)){if(!f.jp){nl(B);f.jp=true}f.clause='join'}break;
     case 'join':if(!f.jp)nl(B);f.jp=false;f.clause='join';break;
     case 'on':
      if(n&&n.t==='word'&&n.l==='conflict'){nl(B);f.clause='conflict'}
      else if(f.clause==='join'){nl(B+1);f.clause='on'}
      break;
     case 'using':if(f.clause==='join'){nl(B+1);f.clause='on'}break;
     case 'and':case 'or':
      if(!andIn){if(f.clause==='where'||f.clause==='having')nl(B+1);else if(f.clause==='on')nl(B+2)}
      break;
    }
   }
   let up=false;
   if(l==='key')up=pw==='primary'||pw==='foreign';
   else if(l==='first'||l==='last')up=pw==='nulls';
   else if(l==='replace')up=pw==='or';
   else if(FMT_DDL.has(l))up=(stmt.first==='create'||stmt.first==='alter'||stmt.first==='drop')&&['create','alter','drop','replace','unique','concurrently','temporary','materialized'].includes(pw);
   else if(l==='returns'||l==='language')up=stmt.first==='create';
   else if(FMT_UP.has(l))up=!((l==='left'||l==='right')&&fn);
   if(up&&((prev&&prev.t==='p'&&prev.v==='.')||(n&&n.t==='p'&&n.v==='.')))up=false;
   if(up)txt=t.v.toUpperCase();
   emit(t,txt);
  }else if(t.t==='p'){
   const v=t.v;
   if(v==='('||v==='['){
    let kind='inline';const n=nxt(i);
    if(v==='('&&n&&n.t==='word'&&(n.l==='select'||n.l==='with'||n.l==='values'))kind='sub';
    else if(v==='('&&ctx&&stmt.first==='create'&&stmt.ct&&stack.length===1&&!stmt.ld){kind='list';stmt.ld=true}
    emit(t,v);
    stack.push(mkF(kind,kind==='inline'?0:cur+1,cur));
    if(kind!=='inline')pend=cur+1;
   }else if(v===')'||v===']'){
    while(stack.length>1&&top().kind==='case')stack.pop();
    if(stack.length>1){
     const fr=stack.pop();
     if(fr.kind!=='inline')nl(fr.ind);
     emit(t,v);
     const par=top();if(par.dist){par.dist=false;par.ip=true}
    }else emit(t,v);
   }else if(v===','){
    emit(t,v);
    if(f.kind==='list')pend=f.base;
    else if(sl){
     if((f.clause==='select'||f.clause==='set'||f.clause==='values')&&f.ib)pend=f.base+1;
     else if(f.clause==='with')pend=f.base;
    }
   }else if(v===';'){
    emit(t,v);
    stack=[mkF('root',0,0)];stmt={first:null,ct:false,ld:false};
    prev=null;ctx=false;force=false;pend=0;pblank=true;
    continue;
   }else emit(t,v);
  }else{
   if(t.t==='op'&&(t.v==='-'||t.v==='+')){
    const p=prev;
    t.unary=!p||p.t==='op'||p.t==='cast'||(p.t==='p'&&(p.v==='('||p.v==='['||p.v===','||p.v===':'))||(p.t==='word'&&FMT_UNARY.has(p.l));
   }
   emit(t,t.v);
  }
  if(pushCase){const c=mkF('case',0,cur);c.inl=pushCase.inl;stack.push(c)}
  if(popCase&&top().kind==='case')stack.pop();
  if(isW&&(l==='into'||l==='table'||l==='view'||(l==='on'&&stmt.first==='create')))ctx=true;
  else if(!((isW&&!FMT_UP.has(l))||t.t==='qid'||(t.t==='p'&&t.v==='.')||(isW&&['if','not','exists','only','temp','temporary','unlogged','materialized','recursive'].includes(l))))ctx=false;
 }
 const res=out.trim();
 const sig=a=>a.map(x=>x.t==='word'?x.l:x.v).join('\u0001');
 return sig(ftok(res))===sig(T)?res:null;
}
