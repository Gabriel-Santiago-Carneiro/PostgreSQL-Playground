let ERRL=0;
function gutUpd(){const g=$('gut'),n=query.value.split('\n').length;
 if(gutUpd.n!==n||gutUpd.e!==ERRL){gutUpd.n=n;gutUpd.e=ERRL;let h='';for(let i=1;i<=n;i++)h+='<i'+(i===ERRL?' class="el"':'')+'>'+i+'</i>';g.innerHTML=h}
 g.scrollTop=query.scrollTop}
query.addEventListener('scroll',()=>{$('gut').scrollTop=query.scrollTop});
query.addEventListener('input',()=>{if(ERRL){ERRL=0;gutUpd()}});
const TX={open:false,stack:[],n:0};
function updUndo(){const b=$('tsundo');b.disabled=!TX.stack.length;b.textContent='↶ Desfazer último comando'+(TX.stack.length?' ('+TX.stack.length+')':'')}
async function txEnd(){if(TX.open){try{await db.exec('COMMIT')}catch(e){}}TX.open=false;TX.stack=[];updUndo()}
async function txUndo(){const x=TX.stack.pop();if(!x||!db)return;
 try{await db.exec('ROLLBACK TO SAVEPOINT '+x.sp);tsc.value=x.before;tp(esc('↶ Desfeito: '+x.tag),'ok');await afterChange()}catch(e){tp(esc('ERRO ao desfazer: '+e.message),'er')}
 updUndo()}
$('tsundo').onclick=()=>logRun(QT.active,txUndo);
async function genDDL(only){
 const q=async x=>(await db.query(x)).rows,ts=[...meta.tables.values()].filter(t=>(t.kind==='r'||t.kind==='p')&&(!only||only.key===t.key));
 const df=await q(`SELECT n.nspname sch,c.relname tbl,a.attname col,pg_get_expr(d.adbin,d.adrelid) def FROM pg_attrdef d JOIN pg_attribute a ON a.attrelid=d.adrelid AND a.attnum=d.adnum JOIN pg_class c ON c.oid=d.adrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${SYS}`);
 const ks=await q(`SELECT n.nspname sch,c.relname tbl,k.conname::text nm,k.contype::text ty,pg_get_constraintdef(k.oid) def FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE k.contype IN ('p','u','c','f') AND ${SYS} ORDER BY k.contype='f',k.oid`);
 const ix=await q(`SELECT n.nspname sch,c.relname tbl,pg_get_indexdef(i.indexrelid) def FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') AND ${SYS} AND NOT EXISTS(SELECT 1 FROM pg_constraint k WHERE k.conindid=i.indexrelid)`);
 const vw=only?[]:await q(`SELECT n.nspname sch,c.relname v,c.relkind::text k,pg_get_viewdef(c.oid) def FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('v','m') AND ${SYS}`);
 const SER={integer:'serial',bigint:'bigserial',smallint:'smallserial'},D=new Map(df.map(r=>[r.sch+'.'+r.tbl+'.'+r.col,r.def])),K=r=>r.sch+'.'+r.tbl,mine=r=>ts.some(t=>t.key===K(r));
 let o='-- Esquema gerado pelo PostgreSQL Playground ('+new Date().toLocaleString('pt-BR')+')\n-- Inclui colunas, defaults, constraints, índices e views; não inclui dados.\n\n';
 const sc=[...new Set(ts.map(t=>t.sch).concat(vw.map(v=>v.sch)))].filter(x=>x!=='public');
 sc.forEach(x=>o+='CREATE SCHEMA IF NOT EXISTS '+ident(x)+';\n');if(sc.length)o+='\n';
 for(const t of ts){
  const cs=t.cols.map(c=>{let ty=c.type,d=D.get(t.key+'.'+c.name);if(d&&/^nextval\(/.test(d)&&SER[ty]){ty=SER[ty];d=null}
   return '    '+ident(c.name)+' '+ty+(c.nn&&!/serial$/.test(ty)?' NOT NULL':'')+(d?' DEFAULT '+d:'')});
  const kk=ks.filter(r=>K(r)===t.key&&r.ty!=='f').map(r=>'    CONSTRAINT '+ident(r.nm)+' '+r.def);
  o+='CREATE TABLE '+qname(t)+' (\n'+cs.concat(kk).join(',\n')+'\n);\n\n'}
 ix.filter(mine).forEach(r=>o+=r.def+';\n');
 ks.filter(r=>r.ty==='f'&&mine(r)).forEach(r=>o+='ALTER TABLE '+qname(meta.tables.get(K(r)))+' ADD CONSTRAINT '+ident(r.nm)+' '+r.def+';\n');
 for(const v of vw)o+='\nCREATE '+(v.k==='m'?'MATERIALIZED VIEW ':'VIEW ')+(v.sch==='public'?'':ident(v.sch)+'.')+ident(v.v)+' AS\n'+v.def.trim()+'\n';
 return o}
const HK='pgplayground.favs.v1',HS={recent:[],favs:[]};
try{HS.favs=JSON.parse(localStorage.getItem(HK)||'[]').filter(x=>typeof x==='string')}catch(e){}
const hSave=()=>{try{localStorage.setItem(HK,JSON.stringify(HS.favs))}catch(e){}};
function histAdd(sql){sql=sql.trim();if(sql)HS.recent=[sql,...HS.recent.filter(x=>x!==sql)].slice(0,100)}
function hRender(){
 const f=$('hq').value.toLowerCase(),el=$('hlist');el.textContent='';
 const rows=[...HS.favs.map(x=>[x,1]),...HS.recent.filter(x=>!HS.favs.includes(x)).map(x=>[x,0])].filter(r=>r[0].toLowerCase().includes(f));
 if(!rows.length){el.innerHTML='<p class="muted">Nada por aqui. Os comandos executados nesta sessão aparecem aqui; use ☆ para fixar como favorito (favoritos ficam salvos no navegador).</p>';return}
 for(const [x,fav] of rows){const d=document.createElement('div');d.className='hi';d.innerHTML='<pre>'+highlight(x.length>400?x.slice(0,400)+'…':x)+'</pre>';
  const a=document.createElement('div');a.className='ha';
  a.append(mkBtn('Usar',()=>hUse(x),'Colocar no editor'),
   mkBtn(fav?'★':'☆',()=>{if(fav)HS.favs=HS.favs.filter(y=>y!==x);else HS.favs.unshift(x);hSave();hRender()},fav?'Remover dos favoritos':'Fixar como favorito'),
   mkBtn('×',()=>{HS.favs=HS.favs.filter(y=>y!==x);HS.recent=HS.recent.filter(y=>y!==x);hSave();hRender()},'Excluir'));
  d.appendChild(a);el.appendChild(d)}}
function hUse(x){$('hdlg').close();addTab(x,false,'Histórico')}
$('hbtn').onclick=()=>{$('hq').value='';hRender();$('hdlg').showModal()};
$('hq').addEventListener('input',hRender);$('hclose').onclick=()=>$('hdlg').close();
const cm=$('cm'),goPlay=()=>{showView('play');window.sideHide&&sideHide()},trEl=$('tree');
const KW=t=>t.kind==='v'?'VIEW ':t.kind==='m'?'MATERIALIZED VIEW ':'TABLE ';
function cmOpen(x,y,t){
 if(!t)return;
 const it=[['Abrir dados',()=>openViewers([t])],['Gerar SELECT',()=>selectTables([t])],
  ['Gerar INSERT',()=>{goPlay();addTab('INSERT INTO '+qname(t)+' ('+t.cols.map(c=>ident(c.name)).join(', ')+')\nVALUES ('+t.cols.map(()=>'NULL').join(', ')+');',false,'INSERT '+t.name)}],
  ['Gerar CREATE TABLE',async()=>{try{const d=await genDDL(t);goPlay();addTab(d,false,'DDL '+t.name)}catch(e){alert(e.message)}}],
  ['Gerar DROP',()=>{goPlay();addTab('DROP '+KW(t)+qname(t)+';',false,'DROP '+t.name)}],
  ['Ver no diagrama ER',()=>{goPlay();document.querySelector('[data-tab=p-er]').click();erSelect(t.key)}],
  ['Renomear…',async()=>{const n=prompt('Novo nome para '+t.label,t.name);if(!n||n===t.name)return;try{await db.exec('ALTER '+KW(t)+qname(t)+' RENAME TO '+ident(n)+';');await afterChange()}catch(e){alert(e.message)}}],
  ['Copiar nome',()=>copyText(qname(t))]];
 cm.textContent='';for(const [l,fn] of it){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{cm.hidden=true;fn()};cm.appendChild(b)}
 cm.hidden=false;cm.style.left=Math.max(4,Math.min(x,innerWidth-cm.offsetWidth-4))+'px';cm.style.top=Math.max(4,Math.min(y,innerHeight-cm.offsetHeight-4))+'px'}
trEl.addEventListener('contextmenu',e=>{const r=e.target.closest('.tt');if(!r)return;e.preventDefault();cmOpen(e.clientX,e.clientY,meta.tables.get(r.dataset.k))});
let lp=null;
trEl.addEventListener('touchstart',e=>{const r=e.target.closest('.tt');if(!r)return;const p=e.touches[0];lp=setTimeout(()=>cmOpen(p.clientX,p.clientY,meta.tables.get(r.dataset.k)),550)},{passive:true});
['touchmove','touchend','touchcancel'].forEach(n=>trEl.addEventListener(n,()=>clearTimeout(lp),{passive:true}));
document.addEventListener('pointerdown',e=>{if(!cm.contains(e.target))cm.hidden=true},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')cm.hidden=true});trEl.addEventListener('scroll',()=>{cm.hidden=true});
const pv=$('v-play');try{pv.classList.toggle('split',localStorage.getItem('pgplayground.split')==='1')}catch(e){}
$('tsplit').onclick=()=>{const on=pv.classList.toggle('split');try{localStorage.setItem('pgplayground.split',on?'1':'0')}catch(e){}};
$('vsp').onpointerdown=e=>{e.preventDefault();const r=pv.getBoundingClientRect(),mv=ev=>pv.style.setProperty('--ec',Math.max(280,Math.min(r.width-300,ev.clientX-r.left-12))+'px'),up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)};
$('sbcsv').onclick=()=>{const t=QT.active,x=t&&t.sets&&t.sets[0];if(!x)return setMsg(t,'Execute uma consulta com resultado para exportar.','muted');
 download(slug(t.title)+'.csv',new Blob(['\ufeff'+toCSV(x.fields,x.rows,SEPS.comma)],{type:'text/csv;charset=utf-8'}))};
updUndo();
initTabs();
refresh();renderTree();
(()=>{const m=(a,b)=>{const u=()=>{b.textContent=a.textContent};u();new MutationObserver(u).observe(a,{childList:true,characterData:true,subtree:true})};m($('dbname'),$('sbdb'));m($('status'),$('sbst'))})();


const dispatchWorkbenchAction = (key) => {
  if (key === 'format') return formatQuery();
  const target = $(key);
  if (target) { target.click(); return; }
};
const EX_CMD_Q=`-- ============================================================
-- CONSULTAS — guia de comandos SQL disponíveis neste site
-- ============================================================
-- COMO USAR: selecione UM comando (inclusive o ';') e aperte Ctrl+Enter
-- ou "▶ Executar SQL". Sem seleção, o editor executa TUDO de uma vez.
-- Os exemplos usam as tabelas do "Banco de exemplo"
-- (menu Arquivo → Banco de exemplo): departamentos, funcionarios,
-- projetos e alocacoes. Linhas que começam com "--" são comentários
-- e não são executadas.
-- Comandos que alteram ou apagam dados estão comentados de propósito:
-- remova o "--" da frente só quando tiver certeza.


-- ------------------------------------------------------------
-- 1. SELECT BÁSICO
-- ------------------------------------------------------------

-- Mostra todas as colunas e linhas de uma tabela (* = todas as colunas)
SELECT * FROM funcionarios;

-- Mostra só as colunas escolhidas; AS dá um apelido (alias) à coluna
SELECT nome, salario AS salario_mensal FROM funcionarios;

-- DISTINCT remove linhas repetidas
SELECT DISTINCT departamento_id FROM funcionarios;

-- Cálculos e expressões direto na consulta
SELECT nome, salario, salario * 12 AS salario_anual FROM funcionarios;

-- Consulta sem tabela: útil para testar funções e fazer contas
SELECT 2 + 3 AS soma, now() AS agora, current_date AS hoje;


-- ------------------------------------------------------------
-- 2. FILTRAR (WHERE), ORDENAR (ORDER BY) E LIMITAR (LIMIT)
-- ------------------------------------------------------------

-- WHERE filtra as linhas; operadores: = <> < > <= >= AND OR NOT
SELECT nome, salario FROM funcionarios WHERE salario > 5000 AND departamento_id = 1;

-- ORDER BY ordena (ASC = crescente, DESC = decrescente)
SELECT nome, salario FROM funcionarios ORDER BY salario DESC;

-- LIMIT limita quantas linhas voltam; OFFSET pula as primeiras
SELECT nome FROM funcionarios ORDER BY nome LIMIT 5 OFFSET 2;

-- IN: o valor está numa lista
SELECT nome FROM funcionarios WHERE departamento_id IN (1, 2);

-- BETWEEN: valor dentro de um intervalo (inclui as pontas)
SELECT nome, salario FROM funcionarios WHERE salario BETWEEN 3000 AND 6000;

-- LIKE procura texto (% = qualquer coisa, _ = um caractere); ILIKE ignora maiúsculas
SELECT nome FROM funcionarios WHERE nome ILIKE 'a%';

-- IS NULL / IS NOT NULL: teste de valor vazio (não use = NULL)
SELECT nome FROM funcionarios WHERE gerente_id IS NULL;


-- ------------------------------------------------------------
-- 3. FUNÇÕES DE AGREGAÇÃO, GROUP BY E HAVING
-- ------------------------------------------------------------

-- count, sum, avg, min e max resumem várias linhas em uma
SELECT count(*) AS total, sum(salario) AS folha, round(avg(salario), 2) AS media,
       min(salario) AS menor, max(salario) AS maior
FROM funcionarios;

-- GROUP BY calcula por grupo (aqui, por departamento)
SELECT departamento_id, count(*) AS qtd, round(avg(salario), 2) AS media
FROM funcionarios
GROUP BY departamento_id;

-- HAVING filtra os grupos (WHERE filtra as linhas antes de agrupar)
SELECT departamento_id, count(*) AS qtd
FROM funcionarios
GROUP BY departamento_id
HAVING count(*) > 1;


-- ------------------------------------------------------------
-- 4. JOIN — JUNTAR TABELAS
-- ------------------------------------------------------------

-- INNER JOIN: só linhas que existem nas duas tabelas
SELECT f.nome AS funcionario, d.nome AS departamento
FROM funcionarios f
JOIN departamentos d ON d.id = f.departamento_id;

-- LEFT JOIN: todas da esquerda, mesmo sem par na direita (vem NULL)
SELECT d.nome AS departamento, count(f.id) AS funcionarios
FROM departamentos d
LEFT JOIN funcionarios f ON f.departamento_id = d.id
GROUP BY d.nome;

-- RIGHT JOIN e FULL JOIN funcionam de forma parecida (direita / ambos os lados)
SELECT d.nome AS departamento, f.nome AS funcionario
FROM departamentos d
FULL JOIN funcionarios f ON f.departamento_id = d.id;

-- JOIN da tabela com ela mesma (autojoin): funcionário e seu gerente
SELECT f.nome AS funcionario, g.nome AS gerente
FROM funcionarios f
LEFT JOIN funcionarios g ON g.id = f.gerente_id;

-- Vários JOINs: quem trabalha em qual projeto e quantas horas
SELECT f.nome, p.titulo, a.horas
FROM alocacoes a
JOIN funcionarios f ON f.id = a.funcionario_id
JOIN projetos p ON p.id = a.projeto_id;

-- CROSS JOIN: todas as combinações possíveis entre duas tabelas
SELECT d.nome, p.titulo FROM departamentos d CROSS JOIN projetos p;


-- ------------------------------------------------------------
-- 5. SUBCONSULTAS, CTE (WITH) E CONJUNTOS
-- ------------------------------------------------------------

-- Subconsulta: um SELECT dentro de outro
SELECT nome, salario FROM funcionarios
WHERE salario > (SELECT avg(salario) FROM funcionarios);

-- EXISTS: verifica se a subconsulta devolve alguma linha
SELECT d.nome FROM departamentos d
WHERE EXISTS (SELECT 1 FROM funcionarios f WHERE f.departamento_id = d.id);

-- WITH (CTE): dá nome a uma consulta intermediária para reutilizar
WITH media AS (
  SELECT departamento_id, avg(salario) AS media_salario
  FROM funcionarios GROUP BY departamento_id
)
SELECT f.nome, f.salario, m.media_salario
FROM funcionarios f JOIN media m ON m.departamento_id = f.departamento_id;

-- WITH RECURSIVE: percorre hierarquias (aqui, contagem de 1 a 5)
WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r WHERE n < 5)
SELECT n FROM r;

-- UNION junta resultados (sem repetir); UNION ALL mantém repetidos
-- INTERSECT = só o que está nos dois; EXCEPT = está no primeiro e não no segundo
SELECT nome FROM funcionarios WHERE departamento_id = 1
UNION
SELECT nome FROM funcionarios WHERE salario > 8000;


-- ------------------------------------------------------------
-- 6. FUNÇÕES DE JANELA
-- ------------------------------------------------------------

-- Calculam sobre um grupo de linhas sem juntá-las em uma só
SELECT nome, departamento_id, salario,
       rank() OVER (PARTITION BY departamento_id ORDER BY salario DESC) AS posicao,
       sum(salario) OVER (PARTITION BY departamento_id) AS total_depto,
       row_number() OVER (ORDER BY salario DESC) AS numero_linha
FROM funcionarios;


-- ------------------------------------------------------------
-- 7. CASE, COALESCE, NULLIF E CAST
-- ------------------------------------------------------------

-- CASE: condicional dentro da consulta (como um "se / senão")
SELECT nome, salario,
       CASE WHEN salario >= 8000 THEN 'Alto'
            WHEN salario >= 4000 THEN 'Médio'
            ELSE 'Baixo' END AS faixa
FROM funcionarios;

-- COALESCE: devolve o primeiro valor que não for NULL
SELECT nome, COALESCE(gerente_id::text, 'sem gerente') AS gerente FROM funcionarios;

-- NULLIF: devolve NULL se os dois valores forem iguais (evita divisão por zero)
SELECT 10 / NULLIF(0, 0) AS resultado;

-- CAST / :: converte o tipo de um valor
SELECT CAST('2024-05-10' AS date) AS data, '42'::integer + 1 AS numero;


-- ------------------------------------------------------------
-- 8. FUNÇÕES DE TEXTO, NÚMERO E DATA
-- ------------------------------------------------------------

-- Texto: upper, lower, length, substring, replace, trim, concat, ||
SELECT upper(nome), length(nome), substring(nome, 1, 3), nome || ' (func.)' AS rotulo
FROM funcionarios;

-- Número: round, ceil, floor, abs, power, sqrt, mod (ou %)
SELECT round(3.14159, 2), ceil(4.2), floor(4.8), abs(-7), power(2, 10), sqrt(81), 17 % 5;

-- Data: now(), age(), date_trunc(), extract(), intervalos
SELECT admissao,
       age(current_date, admissao) AS tempo_de_casa,
       extract(year FROM admissao) AS ano,
       admissao + INTERVAL '30 days' AS daqui_30_dias
FROM funcionarios;

-- generate_series cria sequências de números ou datas
SELECT n, n * n AS quadrado FROM generate_series(1, 10) AS n;


-- ------------------------------------------------------------
-- 9. CONSULTAR O PRÓPRIO BANCO (CATÁLOGO)
-- ------------------------------------------------------------

-- Lista as tabelas e views do banco
SELECT table_schema, table_name, table_type
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
ORDER BY 1, 2;

-- Lista as colunas de uma tabela, com tipo e se aceita NULL
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'funcionarios'
ORDER BY ordinal_position;

-- Versão do PostgreSQL e tamanho do banco
SELECT version();
SELECT pg_size_pretty(pg_database_size(current_database())) AS tamanho;

-- EXPLAIN mostra como o PostgreSQL executa a consulta; ANALYZE executa de verdade e mede o tempo
EXPLAIN ANALYZE SELECT * FROM funcionarios WHERE departamento_id = 1;


-- ------------------------------------------------------------
-- 10. ALTERAR DADOS — INSERT, UPDATE, DELETE (comentados por segurança)
-- ------------------------------------------------------------

-- INSERT: adiciona uma linha
-- INSERT INTO departamentos (nome, cidade) VALUES ('Jurídico', 'Recife');

-- INSERT de várias linhas de uma vez
-- INSERT INTO departamentos (nome, cidade) VALUES ('Compras', 'Natal'), ('Suporte', 'Belém');

-- INSERT ... RETURNING devolve a linha criada (útil para ver o id gerado)
-- INSERT INTO departamentos (nome) VALUES ('Qualidade') RETURNING *;

-- UPDATE: altera linhas existentes. SEMPRE use WHERE, senão altera a tabela inteira!
-- UPDATE funcionarios SET salario = salario * 1.10 WHERE departamento_id = 1;

-- DELETE: apaga linhas. SEMPRE use WHERE, senão apaga tudo!
-- DELETE FROM departamentos WHERE nome = 'Qualidade';

-- TRUNCATE: esvazia a tabela inteira de uma vez (mais rápido que DELETE sem WHERE)
-- TRUNCATE TABLE alocacoes;


-- ------------------------------------------------------------
-- 11. TRANSAÇÕES (comentadas)
-- ------------------------------------------------------------

-- BEGIN abre a transação; COMMIT confirma; ROLLBACK desfaz tudo desde o BEGIN
-- BEGIN;
-- UPDATE funcionarios SET salario = 0;
-- ROLLBACK;
`;
const EX_CMD_T=`-- ============================================================
-- CRIARTABELAS — guia de comandos de estrutura (DDL) do site
-- ============================================================
-- COMO USAR: Ctrl+Enter executa TUDO, na ordem. Para testar só um
-- comando, selecione-o (com o ';') e execute.
-- O roteiro abaixo cria tudo dentro de um esquema separado chamado
-- "demo", então não mexe nas suas tabelas. Os comandos DROP no final
-- estão comentados: use-os quando quiser limpar o exemplo.
-- Dica: "Desfazer último comando" (menu SQL Editor) desfaz o último
-- comando executado nesta aba.
-- Dica: escrevendo sozinho numa aba de criação, \\dt lista as tabelas,
-- \\d nome mostra as colunas de uma tabela, \\dn lista os esquemas
-- e \\clear limpa o terminal.


-- ------------------------------------------------------------
-- 1. ESQUEMA (SCHEMA): uma "pasta" para agrupar tabelas
-- ------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS demo;


-- ------------------------------------------------------------
-- 2. TIPOS E SEQUÊNCIAS
-- ------------------------------------------------------------

-- ENUM: tipo com uma lista fixa de valores permitidos
CREATE TYPE demo.status_pedido AS ENUM ('aberto', 'pago', 'cancelado');

-- SEQUENCE: contador automático que você pode usar em qualquer coluna
CREATE SEQUENCE demo.seq_protocolo START 1000 INCREMENT 1;


-- ------------------------------------------------------------
-- 3. TABELAS (CREATE TABLE)
-- ------------------------------------------------------------
-- Tipos comuns: integer, bigint, numeric(10,2), text, varchar(n),
-- boolean, date, timestamp, jsonb, uuid.
-- Restrições: PRIMARY KEY (chave primária), NOT NULL (obrigatório),
-- UNIQUE (sem repetição), DEFAULT (valor padrão), CHECK (regra),
-- REFERENCES (chave estrangeira).

-- serial = inteiro com auto-incremento
CREATE TABLE demo.clientes (
    id        serial PRIMARY KEY,
    nome      text NOT NULL,
    email     text UNIQUE,
    ativo     boolean DEFAULT true,
    criado_em timestamp DEFAULT now()
);

-- GENERATED ... AS IDENTITY = auto-incremento padrão SQL; CHECK valida o valor
CREATE TABLE demo.produtos (
    id      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome    varchar(100) NOT NULL,
    preco   numeric(10,2) NOT NULL CHECK (preco >= 0),
    estoque integer DEFAULT 0
);

-- REFERENCES cria a chave estrangeira; ON DELETE CASCADE apaga os filhos junto com o pai
CREATE TABLE demo.pedidos (
    id         serial PRIMARY KEY,
    cliente_id integer NOT NULL REFERENCES demo.clientes (id) ON DELETE CASCADE,
    status     demo.status_pedido DEFAULT 'aberto',
    protocolo  bigint DEFAULT nextval('demo.seq_protocolo'),
    total      numeric(10,2) DEFAULT 0,
    criado_em  timestamp DEFAULT now()
);

-- Chave primária composta (duas colunas juntas) — tabela de ligação N:N
CREATE TABLE demo.itens_pedido (
    pedido_id  integer REFERENCES demo.pedidos (id) ON DELETE CASCADE,
    produto_id integer REFERENCES demo.produtos (id),
    quantidade integer NOT NULL DEFAULT 1,
    PRIMARY KEY (pedido_id, produto_id)
);

-- CREATE TABLE ... AS cria uma tabela a partir do resultado de um SELECT
CREATE TABLE demo.clientes_ativos AS
SELECT * FROM demo.clientes WHERE ativo;


-- ------------------------------------------------------------
-- 4. ALTERAR TABELAS (ALTER TABLE)
-- ------------------------------------------------------------

-- Adicionar coluna
ALTER TABLE demo.clientes ADD COLUMN telefone varchar(20);

-- Renomear coluna
ALTER TABLE demo.clientes RENAME COLUMN telefone TO celular;

-- Mudar o tipo da coluna
ALTER TABLE demo.clientes ALTER COLUMN celular TYPE varchar(30);

-- Definir um valor padrão
ALTER TABLE demo.clientes ALTER COLUMN celular SET DEFAULT '';

-- Adicionar e remover restrições
ALTER TABLE demo.produtos ADD CONSTRAINT ck_estoque CHECK (estoque >= 0);
ALTER TABLE demo.clientes ADD CONSTRAINT uq_celular UNIQUE (celular);
ALTER TABLE demo.clientes DROP CONSTRAINT uq_celular;

-- Remover coluna
ALTER TABLE demo.clientes DROP COLUMN celular;

-- Renomear tabela
ALTER TABLE demo.clientes_ativos RENAME TO ativos;


-- ------------------------------------------------------------
-- 5. ÍNDICES: deixam as buscas mais rápidas
-- ------------------------------------------------------------
CREATE INDEX idx_pedidos_cliente ON demo.pedidos (cliente_id);

-- Índice único (também impede repetição); aqui ignora maiúsculas e minúsculas
CREATE UNIQUE INDEX uq_produtos_nome ON demo.produtos (lower(nome));


-- ------------------------------------------------------------
-- 6. VIEWS: consultas salvas que se comportam como tabelas
-- ------------------------------------------------------------
CREATE VIEW demo.resumo_clientes AS
SELECT c.id, c.nome, count(p.id) AS pedidos
FROM demo.clientes c
LEFT JOIN demo.pedidos p ON p.cliente_id = c.id
GROUP BY c.id, c.nome;

-- MATERIALIZED VIEW guarda o resultado; atualize com REFRESH quando os dados mudarem
CREATE MATERIALIZED VIEW demo.vendas_por_status AS
SELECT status, count(*) AS pedidos, sum(total) AS valor
FROM demo.pedidos
GROUP BY status;

REFRESH MATERIALIZED VIEW demo.vendas_por_status;


-- ------------------------------------------------------------
-- 7. FUNÇÕES
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION demo.com_desconto(valor numeric, pct numeric)
RETURNS numeric
LANGUAGE sql
AS $$ SELECT valor - valor * pct / 100 $$;

-- Para testar (selecione e execute numa aba de consulta):
-- SELECT demo.com_desconto(200, 15);


-- ------------------------------------------------------------
-- 8. COMENTÁRIOS NO BANCO
-- ------------------------------------------------------------
COMMENT ON TABLE demo.clientes IS 'Cadastro de clientes da loja';
COMMENT ON COLUMN demo.clientes.email IS 'E-mail único de contato';


-- ------------------------------------------------------------
-- 9. APAGAR OBJETOS (comentados — o site pede confirmação ao executar)
-- ------------------------------------------------------------

-- TRUNCATE esvazia a tabela mantendo a estrutura
-- TRUNCATE TABLE demo.itens_pedido;

-- DROP remove o objeto (IF EXISTS evita erro se ele não existir)
-- DROP VIEW IF EXISTS demo.resumo_clientes;
-- DROP MATERIALIZED VIEW IF EXISTS demo.vendas_por_status;
-- DROP FUNCTION IF EXISTS demo.com_desconto(numeric, numeric);
-- DROP INDEX IF EXISTS demo.idx_pedidos_cliente;
-- DROP TABLE IF EXISTS demo.ativos;

-- Limpar todo o exemplo de uma vez: CASCADE apaga também tudo que depende do esquema
-- DROP SCHEMA IF EXISTS demo CASCADE;
`;
$('vercmd').addEventListener('click',()=>{
  $('vercmd').closest('details')?.removeAttribute('open');
  showView('play');
  const get=(title,kind,sql)=>QT.tabs.find(t=>t.title===title&&t.kind===kind)||addTab(sql,false,title,kind);
  const a=get('Consultas','sql',EX_CMD_Q);
  get('CriarTabelas','ddl',EX_CMD_T);
  activate(a);
  if(window.sideHide)sideHide();
});

const DB_INFO={
  empty:()=>({icon:'🗄',title:'Criar banco vazio',danger:!!db,ok:'Criar banco vazio',
    text:db?'Cria um banco novo, sem tabelas. O banco atual será fechado e tudo que não foi exportado (Arquivo → Exportar .tar) será perdido.':'Cria um banco PostgreSQL novo, sem nenhuma tabela, para você começar do zero.'}),
  sample:()=>({icon:'🧪',title:'Carregar banco de exemplo',danger:!!db,ok:'Carregar exemplo',
    text:db?'Carrega as tabelas de exemplo (departamentos, funcionarios, projetos e alocacoes). O banco atual será fechado e tudo que não foi exportado será perdido.':'Carrega um banco com as tabelas de exemplo: departamentos, funcionarios, projetos e alocacoes.'})
};
document.addEventListener('click',e=>{
  if(!e.isTrusted)return;
  const b=e.target.closest&&e.target.closest('#empty,#sample');if(!b||b.disabled)return;
  e.stopImmediatePropagation();e.preventDefault();
  b.closest('details')?.removeAttribute('open');
  askConfirmInfo(DB_INFO[b.id](),()=>b.click(),b);
},true);

let dbUnsaved=false;
{const _afterChange=afterChange;
 afterChange=async function(){dbUnsaved=!!db&&meta.tables.size>0;return _afterChange.apply(this,arguments)}}
addEventListener('beforeunload',e=>{if(db&&dbUnsaved){e.preventDefault();e.returnValue=''}});

const closeMenus=()=>document.querySelectorAll('#menubar details.dbmenu[open]').forEach(d=>d.removeAttribute('open'));
document.addEventListener('pointerdown',e=>{if(!(e.target.closest&&e.target.closest('.dbmenu')))closeMenus()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus()});

$('pintab').addEventListener('click',()=>{closeMenus();if(QT.active)togglePin(QT.active)});

const kbd=$('kbd');
const kbdClose=()=>{kbd.hidden=true};
$('kbdbtn').addEventListener('click',()=>{closeMenus();kbd.hidden=false;$('kbdok').focus()});
$('kbdok').addEventListener('click',kbdClose);
kbd.addEventListener('click',e=>{if(e.target===kbd)kbdClose()});
document.addEventListener('keydown',e=>{if(!kbd.hidden&&e.key==='Escape'){e.preventDefault();kbdClose()}});

document.querySelectorAll('#menubar details.dbmenu').forEach(d=>{
  d.addEventListener('toggle',()=>{
    if(!d.open)return;
    document.querySelectorAll('#menubar details.dbmenu[open]').forEach(o=>{if(o!==d)o.removeAttribute('open')});
  });
});

document.querySelectorAll('#menubar [data-quick]').forEach(el=>{
  el.addEventListener('click',()=>{
    dispatchWorkbenchAction(el.dataset.quick);
    el.closest('details')?.removeAttribute('open');
  });
});
['empty','sample','dbexport'].forEach(id=>$(id).addEventListener('click',()=>$(id).closest('details')?.removeAttribute('open')));

const TOOL_INFO={
  format:{icon:'≡',title:'Formatar SQL',text:'Reorganiza e indenta o texto da consulta que está no editor. O conteúdo é mantido, só muda a aparência.',ok:'Formatar'},
  clreditor:{icon:'⌫',title:'Limpar editor',text:'Apaga todo o texto da consulta que está escrita no editor agora. Essa ação não pode ser desfeita.',ok:'Limpar editor',danger:true},
  sqldl:{icon:'⇩',title:'Baixar SQL',text:'Baixa o conteúdo atual do editor como um arquivo .sql no seu dispositivo.',ok:'Baixar'},
  clear:{icon:'▤',title:'Limpar resultados',text:'Remove a tabela de resultados e as mensagens exibidas abaixo do editor. A consulta escrita não é alterada.',ok:'Limpar resultados',danger:true}
};
const cfm=$('cfm');let cfmOk=null,cfmBack=null;
const cfmClose=()=>{cfm.hidden=true;cfmOk=null;if(cfmBack&&cfmBack.focus)cfmBack.focus();cfmBack=null};
function askConfirmInfo(i,fn,opener){
  $('cfmi').textContent=i.icon;$('cfmt').textContent=i.title+'?';$('cfmd').textContent=i.text;
  $('cfmok').textContent=i.ok;cfm.classList.toggle('danger',!!i.danger);
  cfmOk=fn;cfmBack=opener;cfm.hidden=false;
  (i.danger?$('cfmno'):$('cfmok')).focus();
}
function askConfirm(key,opener){
  const i=TOOL_INFO[key];if(!i)return dispatchWorkbenchAction(key);
  askConfirmInfo(i,()=>dispatchWorkbenchAction(key),opener);
}
$('cfmok').addEventListener('click',()=>{const f=cfmOk;cfmClose();if(f)f()});
$('cfmno').addEventListener('click',cfmClose);
cfm.addEventListener('click',e=>{if(e.target===cfm)cfmClose()});
document.addEventListener('keydown',e=>{if(!cfm.hidden&&e.key==='Escape'){e.preventDefault();cfmClose()}});
document.querySelectorAll('.editor-side-tools [data-tool]').forEach(el=>{
  el.addEventListener('click',()=>askConfirm(el.dataset.tool,el));
});

const syncConnection=()=>{document.documentElement.dataset.connected=db?'true':'false'};
syncConnection();
new MutationObserver(syncConnection).observe(statusEl,{childList:true,characterData:true,subtree:true});
