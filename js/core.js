const $=id=>document.getElementById(id);
const statusEl=$('status'),results=$('results'),message=$('message'),query=$('query'),hl=$('hl');
let db=null,PGliteCls=null,meta={tables:new Map(),fks:[]},QT=null;
