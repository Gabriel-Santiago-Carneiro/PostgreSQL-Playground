$('dbexport').addEventListener('click',async()=>{
 if(!db||BUSY)return;
 const gzOpt=false;BUSY=true;syncButtons();await txEnd();
 try{
  statusEl.textContent='Exportando banco…';await new Promise(r=>setTimeout(r,30));
  let f;try{f=await db.dumpDataDir(gzOpt?'gzip':'none')}catch(e){f=await db.dumpDataDir()}
  const h=new Uint8Array(await f.slice(0,2).arrayBuffer()),isGz=h[0]===0x1f&&h[1]===0x8b;
  let blob=f;
  if(!gzOpt&&isGz)blob=await new Response(f.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  if(gzOpt&&!isGz)blob=await new Response(f.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  const fname=baseName()+(gzOpt?'.tar.gz':'.tar');
  download(fname,new Blob([blob],{type:gzOpt?'application/gzip':'application/x-tar'}));
  statusEl.textContent='Banco exportado: '+fname+' ('+fmtB(blob.size)+')';
  dbUnsaved=false;$('loadlog').textContent='Para recarregar depois, selecione este arquivo em "Selecionar arquivo" (formato automático ou PGlite/TAR). É bem mais rápido do que reimportar o dump.';
 }catch(e){statusEl.textContent='Falha ao exportar';message.textContent=e.message;message.className='error'}
 finally{BUSY=false;syncButtons()}
});
$('empty').addEventListener('click',()=>loadText('banco_vazio',''));
$('sample').addEventListener('click',()=>loadText('exemplo_empresa',`
CREATE TABLE departamentos(id serial PRIMARY KEY, nome text NOT NULL, cidade text);
CREATE TABLE funcionarios(id serial PRIMARY KEY, nome text NOT NULL, salario numeric(10,2), admissao date,
 departamento_id int REFERENCES departamentos(id), gerente_id int REFERENCES funcionarios(id));
CREATE TABLE projetos(id serial PRIMARY KEY, titulo text NOT NULL, departamento_id int REFERENCES departamentos(id));
CREATE TABLE alocacoes(funcionario_id int REFERENCES funcionarios(id), projeto_id int REFERENCES projetos(id),
 horas int, PRIMARY KEY(funcionario_id,projeto_id));
INSERT INTO departamentos(nome,cidade) VALUES('TI','São Paulo'),('RH','Recife'),('Vendas','Curitiba');
INSERT INTO funcionarios(nome,salario,admissao,departamento_id,gerente_id) VALUES
('Ana',9500,'2019-03-01',1,NULL),('Bruno',6200,'2021-07-15',1,1),('Carla',5100,'2022-01-10',2,1),('Diego',4800,'2023-05-20',3,1);
INSERT INTO projetos(titulo,departamento_id) VALUES('Portal',1),('Recrutamento 2025',2);
INSERT INTO alocacoes VALUES(1,1,120),(2,1,80),(3,2,60);`));
