🐘 PostgreSQL Playground

Ambiente para praticar SQL com um PostgreSQL real rodando direto no navegador, via WebAssembly (PGlite). Não há servidor, instalação nem banco remoto: abra a página e comece a escrever consultas.

A interface é inspirada em clientes como o DBeaver, com navegador de objetos, abas de scripts, diagrama ER e visualizador de dados.

Demonstração: https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/

✨ Funcionalidades

Banco de dados

• Motor PostgreSQL real (PGlite 0.2.17) executado no navegador.
• Banco vazio ou banco de exemplo (tabelas departamentos, funcionarios, projetos e alocacoes).
• Importação de arquivos, com barra de progresso e cancelamento:
Formato	Extensões
Dump SQL	.sql, .sql.gz, .txt
Dump custom do pg_dump -Fc	.dump, .backup
Backup TAR	.tar, .tar.gz, .tgz
PGlite	.pglite
SQLite	.sqlite, .sqlite3, .db
A detecção do formato é automática, ou você pode escolher manualmente.
• Exportação do banco atual como .tar do PGlite, para recarregar rapidamente depois.

Editor SQL

• Destaque de sintaxe (palavras-chave, funções, tipos, tabelas, colunas, textos, números e comentários).
• Autocompletar com Ctrl+Espaço, conhecendo as tabelas e colunas do banco carregado.
• Formatador de SQL (Ctrl+Shift+F).
• Numeração de linhas com marcação do ponto de erro.
• Executa a consulta inteira ou só o trecho selecionado (Ctrl+Enter).
• Várias janelas de script, com opção de renomear, fixar, reabrir a última fechada e salvar os scripts no navegador.
• Histórico e favoritos de comandos.

Criação de estrutura (DDL)

• Janelas do tipo DDL para CREATE, ALTER, índices, views e outros objetos.
• Cada comando roda com savepoint, e o botão ↶ Desfazer último comando reverte um por vez.
• DROP e TRUNCATE pedem confirmação.
• Aceita meta-comandos: \dt, \d tabela, \dn e \clear.
• Gerar DDL do esquema atual e gerar CREATE TABLE de uma tabela específica.

Resultados e dados

• Resultado em tabela, com paginação (50 a 1000 linhas por página).
• Copiar, exportar em CSV e JSON.
• Gráfico SVG gerado a partir do resultado, exportável.
• Aba Dados para navegar pelo conteúdo de tabelas, com ordenação e filtro.
• Aba Estrutura com tabelas, colunas e chaves.

Diagrama ER

• Notação crow's foot (pé de galinha), com cardinalidade e nome da constraint ao passar o mouse.
• Arrastar tabelas, zoom, reorganizar e ajustar à tela.
• Filtro por schema e opção para mostrar só tabelas com relacionamento.
• Exportação em SVG e PNG.

Navegador do banco

• Árvore em camadas: schema → tipo de objeto → tabela/view → colunas.
• Filtro, seleção múltipla e menu de contexto (botão direito ou toque longo): abrir dados, gerar SELECT, INSERT, CREATE TABLE, DROP, ver no diagrama, renomear e copiar nome.

Interface

• Tema claro e escuro, com memória da escolha.
• Layout responsivo, que funciona no celular.
• Painel lateral redimensionável e modo lado a lado.

⌨️ Atalhos de teclado

No Mac, use ⌘ no lugar de Ctrl.

Atalho	Ação
Ctrl + Enter	Executar a consulta (ou só o trecho selecionado)
Ctrl + Shift + F	Formatar SQL
Ctrl + Espaço	Abrir sugestões de autocompletar
Tab	Inserir recuo de 4 espaços
Ctrl + S	Salvar os scripts de todas as janelas
Alt + N	Nova janela de consulta
Alt + Shift + N	Nova janela de criação de estrutura
Alt + W	Fechar a janela atual (janelas fixadas não fecham)
Alt + Shift + T	Reabrir a última janela fechada
F2	Renomear a janela
Ctrl + B	Mostrar ou ocultar o navegador do banco
Alt + Shift + L	Alternar tema claro/escuro
Esc	Fechar menus e janelinhas

🧩 Dependências externas

Carregadas por CDN quando necessário. Por isso o site precisa de internet:

Biblioteca	Uso	Origem
PGlite 0.2.17	Motor PostgreSQL em WebAssembly	jsDelivr
sql.js 1.10.3	Leitura de arquivos SQLite (só ao importar)	cdnjs

⚠️ Limitações e observações

• O banco fica só na memória do navegador. Recarregar ou fechar a página apaga tudo. Use Arquivo → Exportar .tar para guardar o trabalho.
• Só os scripts das janelas (e os favoritos) são salvos no navegador, e apenas quando você pede (Ctrl+S).
• Bancos muito grandes dependem da memória do dispositivo.
• É um ambiente de estudo e testes, não um substituto para um servidor PostgreSQL em produção.
• Comandos que dependem do servidor, como CREATE DATABASE, DROP DATABASE e papéis (roles), são ignorados na importação.

🤝 Contribuindo

Sugestões e correções são bem-vindas:
