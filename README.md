# 🐘 PostgreSQL Playground

Ambiente para praticar SQL com um PostgreSQL real rodando direto no navegador, via WebAssembly (PGlite). Não há servidor, instalação nem banco remoto: abra a página e comece a escrever consultas.

A interface é inspirada em clientes como o DBeaver, com navegador de objetos, abas de scripts, diagrama ER e visualizador de dados.

**Demonstração:** https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/

## ✨ Funcionalidades

### Banco de dados

- Motor PostgreSQL real (PGlite 0.2.17) executado no navegador.
- Banco vazio ou banco de exemplo (tabelas `departamentos`, `funcionarios`, `projetos` e `alocacoes`).
- Importação de arquivos, com barra de progresso e cancelamento:

| Formato | Extensões |
|---|---|
| Dump SQL | `.sql`, `.sql.gz`, `.txt` |
| Dump custom do `pg_dump -Fc` | `.dump`, `.backup` |
| Backup TAR | `.tar`, `.tar.gz`, `.tgz` |
| PGlite | `.pglite` |
| SQLite | `.sqlite`, `.sqlite3`, `.db` |

  A detecção do formato é automática, ou você pode escolher manualmente.
- Exportação do banco atual como `.tar` do PGlite, para recarregar rapidamente depois.

### Editor SQL

- Destaque de sintaxe (palavras-chave, funções, tipos, tabelas, colunas, textos, números e comentários).
- Autocompletar com `Ctrl+Espaço`, conhecendo as tabelas e colunas do banco carregado.
- Formatador de SQL (`Ctrl+Shift+F` ou `Alt+L`).
- Snippets rápidos por contexto (chips), com avanço entre campos pela tecla `Tab`.
- Buscar e substituir na aba atual ou em todas (`Alt+F`).
- Numeração de linhas com marcação do ponto de erro.
- Executa a consulta inteira ou só o trecho selecionado (`Ctrl+Enter`).
- Várias janelas de script, com opção de renomear, fixar, reabrir a última fechada e salvar os scripts no navegador.
- Abas por etapa (criação de tabelas, carga de dados e consultas).
- Histórico e favoritos de comandos.
- Barra de status com o estado da conexão.

### Projetos

- Exportar todas as abas em um arquivo `.zip`.
- Gerar e importar um código `CW1` para compartilhar as abas atuais.
- Projetos salvos no navegador.

### Criação de estrutura (DDL)

- Janelas do tipo DDL para `CREATE`, `ALTER`, índices, views e outros objetos.
- Cada comando roda com savepoint, e o botão **↶ Desfazer último comando** reverte um por vez.
- `DROP` e `TRUNCATE` pedem confirmação.
- Aceita meta-comandos: `\dt`, `\d tabela`, `\dn` e `\clear`.
- Gerar DDL do esquema atual e gerar `CREATE TABLE` de uma tabela específica.

### Resultados e dados

- Resultado em tabela, com paginação (50 a 1000 linhas por página).
- Copiar, exportar em CSV e JSON.
- Gráfico SVG gerado a partir do resultado, exportável.
- Aba **Dados** para navegar pelo conteúdo de tabelas, com ordenação e filtro.
- Aba **Estrutura** com tabelas, colunas e chaves.

### Diagrama ER

- Notação crow's foot (pé de galinha), com cardinalidade e nome da constraint ao passar o mouse.
- Arrastar tabelas, zoom, reorganizar e ajustar à tela.
- Filtro por schema e opção para mostrar só tabelas com relacionamento.
- Exportação em SVG e PNG.

### Navegador do banco

- Árvore em camadas: schema → tipo de objeto → tabela/view → colunas.
- Filtro, seleção múltipla e menu de contexto (botão direito ou toque longo): abrir dados, gerar `SELECT`, `INSERT`, `CREATE TABLE`, `DROP`, ver no diagrama, renomear e copiar nome.

### Interface

- Tema claro e escuro, com memória da escolha.
- Layout responsivo, que funciona no celular.
- Painel lateral redimensionável e modo lado a lado.

## ⌨️ Atalhos de teclado

No Mac, use `⌘` no lugar de `Ctrl`.

| Atalho | Ação |
|---|---|
| `Ctrl + Enter` | Executar a consulta (ou só o trecho selecionado) |
| `Ctrl + Shift + F` | Formatar SQL |
| `Alt + L` | Formatar SQL (palavras-chave em maiúsculas e quebras de linha) |
| `Alt + F` | Buscar e substituir |
| `Ctrl + Espaço` | Abrir sugestões de autocompletar |
| `Tab` | Inserir recuo de 4 espaços (após inserir um chip, avança para o próximo campo) |
| `Ctrl + S` | Salvar os scripts de todas as janelas |
| `Alt + N` | Nova janela de consulta |
| `Alt + Shift + N` | Nova janela de criação de estrutura |
| `Alt + W` | Fechar a janela atual (janelas fixadas não fecham) |
| `Alt + Shift + T` | Reabrir a última janela fechada |
| `F2` | Renomear a janela |
| `Ctrl + B` | Mostrar ou ocultar o navegador do banco |
| `Alt + Shift + L` | Alternar tema claro/escuro |
| `Esc` | Fechar menus e janelinhas |

## 🗂️ Estrutura do projeto

O código é separado em camadas. Todos os arquivos de `js/` são scripts comuns (sem `import`/`export`) que compartilham o escopo global.

```
.
├── index.html                 Marcação da página (carrega css/ e js/)
├── .nojekyll                  Faz o GitHub Pages servir os arquivos como estão
├── README.md
├── css/
│   └── style.css              Todos os estilos (temas claro/escuro, editor, ER, resultados, mobile)
└── js/
    ├── theme-init.js          Aplica o tema salvo antes da página aparecer (carregado no <head>)
    ├── core.js                Atalho $, referências aos elementos e estado global
    ├── syntax-highlight.js    Destaque de sintaxe SQL
    ├── autocomplete.js        Autocompletar (Ctrl+Espaço)
    ├── engine.js              Motor PostgreSQL (PGlite)
    ├── import-stream.js       Progresso, divisão de comandos, importador em fluxo, leitura de .sql e .sql.gz
    ├── import-pgdump.js       Leitor do dump custom do pg_dump (-Fc)
    ├── import-formats.js      Fluxo de importação e formatos SQLite, PGlite, TAR e SQL
    ├── export-db.js           Exportação do banco (.tar do PGlite)
    ├── metadata.js            Tabelas, colunas, chaves primárias e estrangeiras
    ├── execution.js           Execução de consultas e controle de abas
    ├── er-diagram.js          Diagrama ER
    ├── sql-formatter.js       Formatador de SQL
    ├── query-tabs.js          Abas de consulta e botão de formatar
    ├── results.js             Resultados, paginação, exportação, gráfico e visualizador de dados
    ├── sidebar.js             Árvore de tabelas, painel lateral e tema claro/escuro
    ├── ddl-terminal.js        Terminal DDL
    ├── workspace.js           Transações com desfazer, DDL, histórico, favoritos, menus, layout e atalhos
    └── extras.js              Barra de status, abas por etapa, chips, buscar/substituir, projetos, ZIP e código CW1
```

> ⚠️ A ordem das tags `<script>` no `index.html` importa. Cada arquivo usa funções e variáveis dos anteriores. Ao adicionar um arquivo novo, mantenha a ordem em que os scripts já aparecem e coloque o novo no ponto certo.

## 🚀 Como publicar no GitHub Pages

O GitHub Pages gratuito só funciona em repositórios **públicos**.

1. Crie um repositório no GitHub e deixe-o público.
2. Envie o conteúdo do projeto para a raiz do repositório (`index.html` ao lado de `css/` e `js/`).
3. Vá em **Settings → Pages**.
4. Em **Build and deployment**, escolha **Deploy from a branch**, branch `main` e pasta `/ (root)`.
5. Salve e aguarde de 1 a 2 minutos. O site ficará em:

   `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`

Se os arquivos estiverem dentro de uma subpasta (por exemplo, `postgresql-playground/`), o endereço termina com o nome dessa pasta:

`https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/postgresql-playground/`

Com Git:

```bash
git init
git add .
git commit -m "PostgreSQL Playground"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/NOME-DO-REPOSITORIO.git
git push -u origin main
```

## 💻 Executar localmente

Não há dependências nem etapa de build. Sirva a pasta com qualquer servidor estático:

```bash
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

Abrir o `index.html` com duplo clique (`file://`) pode falhar, porque o navegador restringe o carregamento de recursos externos. Use um servidor local.

## 🧩 Dependências externas

Carregadas por CDN quando necessário. Por isso o site precisa de internet:

| Biblioteca | Uso | Origem |
|---|---|---|
| PGlite 0.2.17 | Motor PostgreSQL em WebAssembly | jsDelivr |
| sql.js 1.10.3 | Leitura de arquivos SQLite (só ao importar) | cdnjs |

## ⚠️ Limitações e observações

- O banco fica só na memória do navegador. Recarregar ou fechar a página apaga tudo. Use **Arquivo → Exportar .tar** para guardar o trabalho.
- Só os scripts das janelas (e os favoritos) são salvos no navegador, e apenas quando você pede (`Ctrl+S`).
- Bancos muito grandes dependem da memória do dispositivo.
- É um ambiente de estudo e testes, não um substituto para um servidor PostgreSQL em produção.
- Comandos que dependem do servidor, como `CREATE DATABASE`, `DROP DATABASE` e papéis (roles), são ignorados na importação.

## 🤝 Contribuindo

Sugestões e correções são bem-vindas:

1. Faça um fork do repositório.
2. Crie uma branch: `git checkout -b minha-melhoria`.
3. Faça o commit e envie: `git push origin minha-melhoria`.
4. Abra um Pull Request descrevendo a mudança.

## 📄 Licença

Defina aqui a licença do projeto (por exemplo, MIT). Se ainda não escolheu, veja [choosealicense.com](https://choosealicense.com).
