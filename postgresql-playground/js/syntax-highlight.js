const KEYWORDS=new Set(('select from where and or not in is null like ilike similar to between exists as on using join inner left right full outer cross natural lateral '+
 'group by order having limit offset fetch distinct all union intersect except insert into values update set delete create table view materialized index drop alter add column rename '+
 'primary key foreign references default unique check constraint case when then else end asc desc with recursive over partition filter window '+
 'true false if begin commit rollback transaction explain analyze returning cast collate rows range unbounded preceding following current row '+
 'nulls first last schema extension sequence function returns language trigger grant revoke truncate cascade restrict only any some do conflict nothing temporary temp unlogged type enum comment vacuum').split(' '));
const FUNCTIONS=new Set(('count sum avg min max round abs ceil floor coalesce nullif greatest least length lower upper trim ltrim rtrim substr substring replace position '+
 'concat concat_ws left right split_part regexp_replace regexp_matches to_char to_date to_timestamp to_number now current_date current_timestamp age extract date_trunc date_part '+
 'generate_series unnest array_agg string_agg json_agg jsonb_agg json_build_object jsonb_build_object row_number rank dense_rank ntile lag lead first_value last_value '+
 'random format_type pg_size_pretty pg_typeof md5 initcap').split(' '));
const TYPES=new Set(('integer int int2 int4 int8 bigint smallint real float float4 float8 double precision numeric decimal text varchar char character varying boolean bool date time timestamp timestamptz '+
 'interval serial bigserial smallserial uuid json jsonb bytea inet cidr money xml array').split(' '));
let tbSet=new Set(),colSet=new Set();
function escHtml(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function span(c,t){return '<span class="'+c+'">'+escHtml(t)+'</span>'}
const TOKEN=/(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^']|'')*'?)|("[^"]*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_$]*)|(<>|<=|>=|!=|::|\|\||[=<>+\-*\/%])|(\s+|.)/g;
function highlight(src){
 let out='',m;TOKEN.lastIndex=0;
 while((m=TOKEN.exec(src))!==null){
  if(m[1]!==undefined)out+=span('t-com',m[1]);
  else if(m[2]!==undefined)out+=span('t-str',m[2]);
  else if(m[3]!==undefined){const n=m[3].slice(1,-1).toLowerCase();out+=span(tbSet.has(n)?'t-tbl':colSet.has(n)?'t-col':'t-id',m[3])}
  else if(m[4]!==undefined)out+=span('t-num',m[4]);
  else if(m[5]!==undefined){
   const w=m[5],l=w.toLowerCase(),nx=/^\s*\(/.test(src.slice(TOKEN.lastIndex,TOKEN.lastIndex+40));
   if(FUNCTIONS.has(l)&&nx)out+=span('t-fn',w);
   else if(KEYWORDS.has(l))out+=span('t-kw',w);
   else if(TYPES.has(l))out+=span('t-ty',w);
   else if(tbSet.has(l))out+=span('t-tbl',w);
   else if(colSet.has(l))out+=span('t-col',w);
   else if(nx)out+=span('t-fn',w);
   else out+=span('t-id',w);
  }else if(m[6]!==undefined)out+=span('t-op',m[6]);
  else out+=escHtml(m[7]);
 }
 return out+'\n';
}
function refresh(){hl.innerHTML=highlight(query.value);hl.scrollTop=query.scrollTop;hl.scrollLeft=query.scrollLeft;if(QT&&QT.active)QT.active.sql=query.value;gutUpd()}
query.addEventListener('input',refresh);
query.addEventListener('scroll',()=>{hl.scrollTop=query.scrollTop;hl.scrollLeft=query.scrollLeft});
query.addEventListener('keydown',e=>{
 if(e.key==='Tab'){e.preventDefault();const s=query.selectionStart,en=query.selectionEnd;
  query.value=query.value.slice(0,s)+'    '+query.value.slice(en);query.selectionStart=query.selectionEnd=s+4;refresh()}
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();runQuery()}
 if(e.code==='KeyF'&&e.shiftKey&&(((e.ctrlKey||e.metaKey)&&!e.altKey)||(e.altKey&&!e.ctrlKey&&!e.metaKey))){e.preventDefault();formatQuery()}
});
