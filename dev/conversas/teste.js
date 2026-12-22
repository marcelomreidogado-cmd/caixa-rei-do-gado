// Teste das Conversas (v5.26): "Não precisa responder" e fim de conversa sem resposta. Rede bloqueada, Firebase falso.
const { chromium } = require('playwright'); const fs=require('fs');
const ARQ=process.argv[2]||require('path').join(__dirname,'../../cesta-teste/index.html');
const FB='https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com';
let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
function fakeFb(){ const db={}; let off=false; const walk=(p,cr)=>{ let o=db; for(const k of p){ if(o[k]==null||typeof o[k]!=='object'){ if(!cr) return undefined; o[k]={}; } o=o[k]; } return o; };
  const h=async route=>{ const rq=route.request(), u=new URL(rq.url()); if(off) return route.abort(); if((rq.headers()['accept']||'').includes('event-stream')) return route.abort();
    const p=decodeURIComponent(u.pathname).replace(/\.json$/,'').split('/').filter(Boolean), m=rq.method(); let body=null; try{ body=JSON.parse(rq.postData()||'null'); }catch(e){}
    const pai=walk(p.slice(0,-1),m!=='GET'), k=p[p.length-1]; let out=null;
    if(m==='GET'){ let v=pai?pai[k]:undefined; const sa=u.searchParams.get('startAt'); if(v&&sa&&typeof v==='object'){ const s=JSON.parse(sa), r={}; Object.keys(v).forEach(x=>{ if(x>=s) r[x]=v[x]; }); v=r; } if(v&&u.searchParams.get('shallow')&&typeof v==='object'){ const r={}; Object.keys(v).forEach(x=>r[x]=true); v=r; } out=v===undefined?null:v; }
    else if(m==='PUT'){ if(body===null) delete pai[k]; else pai[k]=body; out=body; }
    else if(m==='PATCH'){ const t=walk(p,true); Object.keys(body||{}).forEach(x=>{ if(body[x]===null) delete t[x]; else if(x.includes('/')){ const q=x.split('/'); walk(p.concat(q.slice(0,-1)),true)[q[q.length-1]]=body[x]; } else t[x]=body[x]; }); out=body; }
    else if(m==='DELETE'){ if(pai) delete pai[k]; }
    else if(m==='POST'){ const t=walk(p,true), id='p'+Date.now()+Math.random().toString(36).slice(2,6); t[id]=body; out={name:id}; }
    route.fulfill({status:200,contentType:'application/json',headers:{'ETag':'x'+Math.random(),'access-control-allow-origin':'*','access-control-expose-headers':'ETag'},body:JSON.stringify(out)}); };
  return {db,h,off:v=>{off=v;}}; }
function dados(hojeISO){ const add=(n)=>new Date(Date.parse(hojeISO)+n*864e5).toISOString().slice(0,10); const L=[], cli={};
  const nomes=['ANA PAULA SOUZA','BRUNO LIMA','CARLA MENDES','DIEGO ALVES','ELISA ROCHA','FABIO NUNES','GABRIELA PIRES','HEITOR RAMOS','IVONE DIAS','JOAO PEDRO REIS','KARINA LOPES','LUCAS TEIXEIRA'];
  const prods=[['000101','PATINHO MOIDO ANGUS',72.9,1],['000102','ALCATRA BIFE',69.9,1],['000103','FILE MIGNON PEÇA',135.9,1],['000104','FRANGO BIFE',31.9,1],['000105','HB FRALD+BACON',13.9,0],['000106','PICANHA ANGUS',159.9,1],['000107','PAO DE ALHO',19.9,0],['000108','COCA COLA 2L',12,0]];
  const bairros=['CENTRO','QUITANDINHA','VALPARAÍSO','CORREAS','BINGEN','ITAIPAVA']; let doc=1;
  nomes.forEach((n,i)=>{ const cod='9'+String(1000+i), loja=['001','002','003'][i%3]; cli[cod]={nome:n,bairro:bairros[i%6],tel:'(24) 99'+String(100000+i*137).slice(0,3)+'-'+String(1000+i*7)};
    for(let w=1;w<=6;w++){ const d=add(-(w*7+(i%5))), dc='D'+(doc++); const a=prods[i%4], b=prods[(i+1)%8]; const qa=1+(i%3)*0.5; L.push([d,loja,dc,n,a[0],a[1],qa,a[2],Math.round(qa*a[2]*100)/100,0,cod]); L.push([d,loja,dc,n,b[0],b[1],b[3]?0.8:4,b[2],Math.round((b[3]?0.8:4)*b[2]*100)/100,0,cod]);
      if(i%2===0&&w<=2) L.push([d,loja,dc,n,'000900',loja==='001'?'ENTREGA 8,5':'ENTREGA AVULSA',1,loja==='001'?8.5:15,loja==='001'?8.5:15,0,cod]); } });
  [0,3].forEach(i=>{ L.push([add(-3),'001','DX'+i,nomes[i],'000101','PATINHO MOIDO ANGUS',1,72.9,72.9,0,'9'+String(1000+i)]); });
  return {id:'imp_teste1',arquivo:'ficticio.pdf',conferencia:[],conferido:true,importadoEm:new Date().toISOString(),lojas:['001','002','003'],nClientes:nomes.length,nLinhas:L.length,ops:['VENDA'],origem:'',periodoIni:add(-60),periodoFim:add(-3),resumo:[],rev:'r1',temEmp:true,tipo:'clientes',versao:3,versaoLeitor:2,pendente:true,linhas:L,clientes:cli}; }
(async()=>{ const br=await chromium.launch(); const html=fs.readFileSync(ARQ);
  for(const W of [1440,390]){ console.log('== largura',W); const F=fakeFb(); const ctx=await br.newContext({viewport:{width:W,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'}); const pg=await ctx.newPage(); const errs=[];
    pg.on('pageerror',e=>errs.push('pageerror: '+e.message));
    await ctx.route(/^https?:/,r=>r.abort()); await ctx.route('https://teste.local/**',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html})); await ctx.route(FB+'/**',F.h);
    await pg.addInitScript(()=>{ try{ localStorage.setItem('T_cesta_sem_login','1'); localStorage.setItem('T_cesta_loja',''); }catch(e){} });
    await pg.goto('https://teste.local/cesta-teste/index.html'); await pg.waitForTimeout(1500);
    const hojeISO=await pg.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
    await pg.evaluate(async imp=>{ const db=await new Promise((res,rej)=>{ const r=indexedDB.open('teste_cesta_rei_do_gado_v2'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); await new Promise((res,rej)=>{ const tx=db.transaction('imports','readwrite'); tx.objectStore('imports').put(imp); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); db.close(); },dados(hojeISO));
    await pg.reload(); await pg.waitForFunction(()=>window.__cesta&&window.__cesta.model&&window.__cv,null,{timeout:20000}).catch(()=>{});
    const sem=await pg.evaluate(()=>{ const f=window.__cv.cvSemResposta; return [['Obrigada',1],['👍',1],['Tudo certo, nota 10',1],['Crédito',1],['No cartão de crédito',1],['Até!',1],['Tranquilo',1],['Tô indo',1],['Essa semana não',1],['Bom dia meu amigo… não estou em casa essa semana',1],['não preciso de nada essa semana',1],['Aviso de renovação Olá! Este é o canal oficial da Claro no WhatsApp.',1],['Recebemos sua mensagem, Vanderlei. Já encaminhamos para nossa equipe.',1],
      ['Quanto está o pix?',0],['vcs vendem kit churrasco?',0],['Não posso hoje, mas quero 1kg de patinho amanhã',0],['Agora não, mas me manda o preço da picanha',0],['[imagem]',0],['Bloco 4 604',0],['Separa a mais bonita pra mim',0],['Pedro',0],['Pix',1],['Tem picanha?',0]].map(x=>[x[0],x[1],f(x[0])?1:0]); });
    sem.forEach(x=>ok(x[1]===x[2],'classifica "'+x[0]+'" (esperado '+(x[1]?'não espera':'espera')+')'));
    const r=await pg.evaluate(()=>{ const S=window.__cesta, X=window.__cv, c=S.model.lista.filter(x=>x.loja==='CORONEL')[0]; window.__c=c;
      const K=X.histK(c), k=X.cvKey(K,'CORONEL'), now=Date.now(); X.CV.d[k]={K:K,l:'CORONEL',u:new Date(now-6e4).toISOString(),ud:'c',ut:'[imagem]',uc:new Date(now-6e4).toISOString(),ul:new Date(now-12e4).toISOString(),ad:new Date(now-6e4).toISOString()};
      const t=X.threadsConversa().filter(x=>x.c===c)[0]; S.aba='conversas'; X.render(); X.abrirThread(t.k); return {k:k,pend:!!(t&&t.st.pend)}; });
    ok(r.pend,'imagem do cliente fica em Aguardando'); await pg.waitForTimeout(700);
    const b=pg.locator('[data-cvok]:visible'); ok(await b.count()===1,'botão "Não precisa responder" aparece');
    await pg.screenshot({path:'/tmp/cv-'+W+'.png'});
    if(await b.count()) await b.first().click(); await pg.waitForTimeout(800);
    const a=await pg.evaluate(k=>{ const X=window.__cv, t=X.threadsConversa().filter(x=>x.c===window.__c)[0]; return {pend:t.st.pend, nuvem:!!(window.__fbok), btn:document.querySelectorAll('[data-cvok]').length, larg:document.documentElement.scrollWidth<=innerWidth}; },r.k);
    ok(!a.pend,'depois do clique sai de Aguardando'); ok(a.btn===0,'botão some'); ok(a.larg,'nada passa da largura');
    const nv=JSON.stringify(F.db).includes('"ok":{"em"'); ok(nv,'marcação gravada na nuvem (conv/…/ok)');
    const b2=await pg.evaluate(()=>{ const X=window.__cv, c=window.__c, K=X.histK(c), k=X.cvKey(K,'CORONEL'), e=X.CV.d[k]; e.u=e.uc=new Date(Date.now()+1000).toISOString(); e.ud='c'; e.ut='Quanto está a picanha?'; const t=X.threadsConversa().filter(x=>x.c===c)[0]; return t.st.pend; });
    ok(b2,'mensagem nova do cliente volta para Aguardando');
    const rc=await pg.evaluate(async()=>{ const X=window.__cv, S=window.__cesta, c=window.__c, K=window.__pd?window.__pd.histK(c):X.histK(c), d=n=>new Date(Date.now()-n*864e5).toISOString();
      const c2=S.model.lista.filter(x=>x!==c&&x.compras&&x.compras.length)[1]; const K2=X.histK(c2); const ult=c2.compras.map(x=>x.data).sort().pop();
      X.RC.d={}; X.RC.d[K]={a:{st:'aberto',em:d(5),resp:{em:d(4)}},b:{st:'aberto',em:d(1),resp:{em:d(0.5)}},c:{st:'aberto',em:d(6)},e:{st:'resolvido',em:d(20),acompEm:new Date(Date.now()-10*864e5).toISOString().slice(0,10)}};
      X.RC.d[K2]={f:{st:'aberto',em:new Date(Date.parse(ult)-2*864e5).toISOString(),resp:{em:d(0.2)}}}; X.RC.ok=true;
      const n=await X.reclAutoFechar(); const g=(k,i)=>X.RC.d[k][i]; return {n, a:g(K,'a').st, b:g(K,'b').st, c:g(K,'c').st, e:!!g(K,'e').acomp, f:g(K2,'f').st, fa:g(K2,'f').auto}; });
    ok(rc.a==='resolvido','respondida há 4 dias fecha sozinha'); ok(rc.b==='aberto','respondida há meio dia continua aberta'); ok(rc.c==='aberto','sem resposta continua aberta');
    ok(rc.e,'acompanhamento vencido sai da lista'); ok(rc.f==='resolvido'&&rc.fa==='comprou de novo','cliente que comprou depois fecha na hora'); ok(rc.n===3,'3 gravações ('+rc.n+')');
    ok(!errs.length,'sem erros na página: '+errs.join(' | ')); await ctx.close(); }
  await br.close(); console.log('OK',OK,'FALHAS',FALHA.length); process.exit(FALHA.length?1:0); })();
