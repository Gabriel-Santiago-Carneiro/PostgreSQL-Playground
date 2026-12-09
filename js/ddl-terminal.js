function showView(){}
const SK='pgplayground.ddl.v1',DDL=/^(CREATE|ALTER|DROP|COMMENT\s+ON|TRUNCATE|GRANT|REVOKE)\b/i,DML=/^(INSERT|UPDATE|DELETE)\b/i;
const tsc={value:''};let TPC=null;
const EX_PLAY=`-- Exemplos de comandos (selecione um trecho e use Ctrl+Enter para executar só ele)

-- Listar as tabelas do banco
SELECT table_schema, table_name
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog','information_schema')
ORDER BY 1, 2;

-- Filtro, ordenação e limite
SELECT n, n * n AS quadrado
FROM generate_series(1, 20) AS n
WHERE n % 2 = 0
ORDER BY n DESC
LIMIT 5;

-- Agregação com GROUP BY / HAVING
SELECT n % 3 AS grupo, count(*) AS qtd, round(avg(n), 1) AS media
FROM generate_series(1, 30) AS n
GROUP BY 1
HAVING count(*) > 5;

-- CTE + função de janela
WITH v AS (SELECT n, n * 10 AS valor FROM generate_series(1, 5) AS n)
SELECT n, valor, sum(valor) OVER (ORDER BY n) AS acumulado FROM v;

-- JOIN (ajuste para as suas tabelas)
-- SELECT c.nome, p.total FROM clientes c JOIN pedidos p ON p.cliente_id = c.id;

-- INSERT / UPDATE / DELETE (ajuste para as suas tabelas)
-- INSERT INTO clientes (nome) VALUES ('Ana');
-- UPDATE clientes SET nome = 'Ana Maria' WHERE id = 1;
-- DELETE FROM clientes WHERE id = 1;

-- Plano de execução
-- EXPLAIN ANALYZE SELECT * FROM clientes;
`;
const EX_DDL=`-- Exemplos de comandos de estrutura (Ctrl+Enter executa tudo, na ordem)
CREATE SCHEMA IF NOT EXISTS vendas;

CREATE TABLE clientes (
    id serial PRIMARY KEY,
    nome text NOT NULL,
    email text UNIQUE
);

CREATE TABLE pedidos (
    id serial PRIMARY KEY,
    cliente_id integer NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
    total numeric(10,2) DEFAULT 0,
    criado_em timestamp DEFAULT now()
);

ALTER TABLE clientes ADD COLUMN telefone varchar(20);
ALTER TABLE clientes RENAME COLUMN telefone TO celular;
ALTER TABLE clientes ALTER COLUMN celular TYPE varchar(30);
ALTER TABLE pedidos ADD CONSTRAINT ck_total CHECK (total >= 0);
ALTER TABLE clientes DROP COLUMN celular;

CREATE INDEX idx_pedidos_cliente ON pedidos (cliente_id);
CREATE VIEW resumo AS
    SELECT c.nome, count(p.id) AS pedidos
    FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id
    GROUP BY c.nome;
COMMENT ON TABLE clientes IS 'Cadastro de clientes';
INSERT INTO clientes (nome, email) VALUES ('Ana', 'ana@exemplo.com');

-- Remoção e outros (descomente para usar)
-- ALTER TABLE clientes RENAME TO consumidores;
-- TRUNCATE TABLE pedidos;
-- DROP VIEW resumo;
-- DROP INDEX idx_pedidos_cliente;
-- DROP TABLE pedidos;
-- DROP SCHEMA vendas CASCADE;
-- Meta-comandos (um por vez, sem SQL junto): \\dt   \\d clientes   \\dn   \\clear
`;
$('clreditor').onclick=()=>{query.value='';refresh();QT.active.auto=false;query.focus()};

try{localStorage.removeItem(SK)}catch(e){}
const saveScript=()=>{};
function tp(h,c){if(c==='er')SB.errFlag=true;const d=document.createElement('div');d.className='cl '+(c||'');d.innerHTML=h;if(TPC)TPC.push(d.outerHTML)}
const HELP='Meta-comandos: \\dt (tabelas) · \\d NOME (colunas) · \\dn (schemas) · \\clear (limpa)\nQualquer outro texto é SQL; vários comandos separados por ; são executados em sequência e param no primeiro erro.';
function meta1(c){
 const [cmd,...a]=c.trim().split(/\s+/),arg=a.join(' ').replace(/;$/,''),ts=[...meta.tables.values()];
 if(cmd==='\\clear'){if(TPC)TPC.length=0;return}
 if(cmd==='\\dt'||(cmd==='\\d'&&!arg))tp(ts.length?esc(ts.map(t=>t.label+'  ('+(t.kind==='r'||t.kind==='p'?'tabela':'view')+', '+t.cols.length+' colunas)').join('\n')):'Nenhuma tabela.','mu');
 else if(cmd==='\\dn')tp(esc([...new Set(ts.map(t=>t.sch))].join('\n')||'public'),'mu');
 else if(cmd==='\\d'){const t=ts.find(x=>x.label===arg||x.name===arg||x.key===arg);
  tp(t?esc(t.label+'\n'+t.cols.map(c=>'  '+c.name.padEnd(24)+c.type.padEnd(22)+(c.pk?'PK ':'')+(c.fk?'FK ':'')+(c.nn?'NOT NULL':'')).join('\n')):'Relação não encontrada: '+esc(arg),t?'':'er')}
 else tp(esc(HELP),'mu');
}
function jr(st){const b=stBody(st);if(DDL.test(b)||($('tdml').checked&&DML.test(b))){tsc.value=tsc.value.replace(/\s*$/,'')+(tsc.value.trim()?'\n\n':'')+st.trim()+';\n';saveScript()}}
async function termRun(text,journal){
 let ok=0;
 for(const st of splitSql(text)){
  const t0=performance.now(),tag=stBody(st).split(/\s+/).slice(0,2).join(' ').toUpperCase().replace(/;$/,'');
  if(/^(DROP|TRUNCATE)\b/i.test(stBody(st))&&!confirm('Executar '+tag+'? Você poderá desfazer com "Desfazer último comando".'))break;
  let sp=null;
  try{if(!TX.open){await db.exec('BEGIN');TX.open=true}sp='tsp'+(++TX.n);await db.exec('SAVEPOINT '+sp);
   const out=await db.exec(st,{rowMode:'array'}),ms=Math.round(performance.now()-t0);
   for(const o of out)if(o.fields&&o.fields.length){const rs=o.rows.slice(0,50);
    tp('<div class="tw"><table><tr>'+o.fields.map(x=>'<th>'+esc(x.name)+'</th>').join('')+'</tr>'+rs.map(r=>'<tr>'+r.map(v=>{const q=fmt(v);return q===null?'<td class="null">NULL</td>':'<td>'+esc(q)+'</td>'}).join('')+'</tr>').join('')+'</table></div>');
    tp(o.rows.length+' linha(s)'+(o.rows.length>50?' (mostrando 50)':''),'mu')}
   tp(esc(tag+' — OK ('+ms+' ms)'),'ok');ok++;const before=tsc.value;if(journal)jr(st);if(/^(COMMIT|END|ROLLBACK|ABORT)\b/i.test(stBody(st))){TX.open=false;TX.stack=[]}else TX.stack.push({sp,tag,before});updUndo();
  }catch(e){if(sp&&TX.open)try{await db.exec('ROLLBACK TO SAVEPOINT '+sp)}catch(_){}tp(esc('ERRO: '+e.message),'er');tp(esc('Interrompido no comando '+(ok+1)+'. Os anteriores foram aplicados.'),'mu');break}
 }
 if(ok)await afterChange();
}
async function ensureDb(){
 if(db)return true;tp('Nenhum banco carregado — criando um banco vazio…','mu');$('empty').click();
 for(let i=0;i<150&&!db;i++)await new Promise(r=>setTimeout(r,200));
 if(!db)tp('Não foi possível criar o banco.','er');return !!db}
async function logRun(tab,fn){
 tab.running++;syncTabs();TPC=[];
 try{await fn()}catch(e){tp(esc('ERRO: '+e.message),'er')}
 finally{const h=TPC.join('');TPC=null;tab.running--;syncTabs();setResults(tab,'<div class="ddlout">'+h+'</div>','');
  if(tab===QT.active)document.querySelector('[data-tab=p-res]').click()}
}
async function ddlRun(tab){
 const sel=query.value.slice(query.selectionStart,query.selectionEnd).trim(),text=sel||query.value;
 if(!text.trim()){setMsg(tab,'Digite comandos de estrutura para executar.','muted');return}
 histAdd(text);SB.start();SB.errFlag=false;const _t0=performance.now();
 await logRun(tab,async()=>{
  if(!await ensureDb())return;
  if(text.trim().startsWith('\\'))text.trim().split('\n').forEach(l=>l.trim()&&meta1(l));
  else await termRun(text,false);
 });
 {const _ms=performance.now()-_t0;if(SB.errFlag||!db)SB.err(_ms);else SB.ok(_ms,null)}
 setMsg(tab,'','muted');
}
$('ddlgen').onclick=async()=>{const t=QT.active;
 if(!db||!meta.tables.size)return setMsg(t,'Não há tabelas para gerar o esquema.','error');
 if(query.value.trim()&&!confirm('Substituir o conteúdo desta aba pelo esquema do banco?'))return;
 try{query.value=await genDDL();refresh();persist();query.focus()}catch(e){setMsg(t,e.message,'error')}};
$('sqldl').onclick=()=>{const t=QT.active;if(!query.value.trim())return setMsg(t,'O script está vazio.','muted');
 download(slug(t.title)+'.sql',new Blob([query.value],{type:'application/sql'}))};
