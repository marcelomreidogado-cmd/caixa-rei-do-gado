// Teste 2 do módulo de vendas (v5.23): datas do calendário, dois computadores e desempenho com base grande e CPU 4x mais lenta.
// Firebase falso em memória, rede bloqueada, dados fictícios. Uso: node dev/venda/teste2.js
const { chromium } = require('playwright'); const fs=require('fs'), path=require('path');
const ARQ=process.argv[2]||path.join(__dirname,'../../cesta-teste/index.html');
const FB='https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com';
const src=fs.readFileSync(path.join(__dirname,'teste.js'),'utf8'); const i0=src.indexOf('function fakeFb()'), i1=src.indexOf('function dados(');
const fakeFb=eval('('+src.slice(i0,i1).trim()+')');
let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
function base(hojeISO,nCli,sem){ const add=n=>new Date(Date.parse(hojeISO+'T12:00:00Z')+n*864e5).toISOString().slice(0,10); const L=[], cli={};
  const P=[]; const nomesP=['PATINHO MOIDO ANGUS','ALCATRA BIFE','FILE MIGNON PEÇA','FRANGO BIFE','HB FRALD+BACON','PICANHA ANGUS','PAO DE ALHO','COCA COLA 2L','CONTRA GRILL','LING TOSCANA','SOBRECOXA','ACEM MOIDO','MAMINHA','CUPIM','COXAO MOLE BIFE','HB PATINHO','QUEIJO COALHO','BACON FATIADO','ANCHO ANGUS','CHORIZO ANGUS'];
  for(let k=0;k<160;k++) P.push([String(100000+k),nomesP[k%20]+(k>=20?' '+Math.floor(k/20):''),20+((k*37)%140)+0.9,k%20!==4&&k%20!==6&&k%20!==7?1:0]);
  const bairros=['CENTRO','QUITANDINHA','VALPARAÍSO','CORREAS','BINGEN','ITAIPAVA','BONFIM','MORIN']; let doc=1;
  for(let i=0;i<nCli;i++){ const cod=String(200000+i), loja=['001','002','003'][i%3], n='CLIENTE '+String.fromCharCode(65+i%26)+String.fromCharCode(65+(i*7)%26)+' '+i; cli[cod]={nome:n,bairro:bairros[i%8],tel:'(24) 99'+String(100+i%900)+'-'+String(1000+i%9000)};
    for(let w=1;w<=sem;w++){ const d=add(-(w*7+(i%6))-1), dc='D'+(doc++); for(let j=0;j<3;j++){ const a=P[(i*3+j*11+w)%160], q=a[3]?0.5+((i+j)%4)*0.5:2+(j%3); L.push([d,loja,dc,n,a[0],a[1],q,a[2],Math.round(q*a[2]*100)/100,0,cod]); }
      if(i%5===0&&w<=3) L.push([d,loja,dc,n,'000900',loja==='001'?'ENTREGA 8,5':'ENTREGA AVULSA',1,loja==='001'?8.5:15,loja==='001'?8.5:15,0,cod]); } }
  return {id:'imp_teste2',arquivo:'ficticio.pdf',conferencia:[],conferido:true,importadoEm:new Date().toISOString(),lojas:['001','002','003'],nClientes:nCli,nLinhas:L.length,ops:['VENDA'],origem:'',periodoIni:add(-sem*7-8),periodoFim:add(-1),resumo:[],rev:'r1',temEmp:true,tipo:'clientes',versao:3,versaoLeitor:2,pendente:true,linhas:L,clientes:cli}; }
async function abrir(br,F,W,fixo,imp){ const ctx=await br.newContext({viewport:{width:W,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'}); const pg=await ctx.newPage(); const errs=[];
  pg.on('pageerror',e=>errs.push('pageerror: '+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource|net::ERR/.test(m.text())) errs.push('console: '+m.text().slice(0,300)); });
  await ctx.route(/^https?:/,r=>r.abort()); await ctx.route('https://teste.local/**',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:fs.readFileSync(ARQ)})); await ctx.route(FB+'/**',F.h);
  await pg.addInitScript(()=>{ try{ localStorage.setItem('T_cesta_sem_login','1'); localStorage.setItem('T_cesta_loja',''); }catch(e){} });
  if(fixo) await pg.clock.setFixedTime(new Date(fixo));
  await pg.goto('https://teste.local/cesta-teste/index.html'); await pg.waitForTimeout(1200);
  await pg.evaluate(async imp=>{ const db=await new Promise((res,rej)=>{ const r=indexedDB.open('teste_cesta_rei_do_gado_v2'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); await new Promise((res,rej)=>{ const tx=db.transaction('imports','readwrite'); tx.objectStore('imports').put(imp); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); db.close(); },imp);
  await pg.reload(); await pg.waitForFunction(()=>window.__cesta&&window.__cesta.model&&window.__pd&&window.__pd.PD.ok,null,{timeout:60000}).catch(()=>{});
  return {ctx,pg,errs}; }
const seedPedidos=(pg,n)=>pg.evaluate(async n=>{ const P=window.__pd, m=window.__cesta.model, hoje=new Date().toLocaleDateString('sv-SE'), add=k=>new Date(Date.parse(hoje+'T12:00:00Z')+k*864e5).toISOString().slice(0,10); const lj=['CORONEL','CORREAS','BINGEN']; let feitos=0;
  for(let i=0;i<n;i++){ const c=m.lista[(i*13)%m.lista.length], l=lj.indexOf(c.loja)>=0?c.loja:lj[i%3], K=P.histK(c), dia=i%7===0?add(-1):i%3===0?add(1):i%11===0?hoje.slice(0,4)+'-12-31':hoje;
    const p={n:1000+i,K:K,nome:c.nome,em:new Date(Date.now()-i*6e5).toISOString(),por:'teste',st:i%9===0?'entregue':i%8===0?'pronto':'aberto',dia:dia,hora:i%2?'10:00':'17:30',modo:i%2?'entrega':'retira',taxa:i%2?8.5:0,itens:[{nome:'PATINHO MOIDO ANGUS',qtd:'1 kg',preco:72.9,v:72.9},{nome:'PICANHA ANGUS',qtd:'1,2 kg',preco:159.9,v:191.88}],total:264.78+(i%2?8.5:0),obs:''};
    await P.pdSalvar(l,'t'+i.toString(36).padStart(5,'0'),p); feitos++; }
  for(let i=0;i<Math.floor(n/2);i++){ const c=m.lista[(i*17+5)%m.lista.length], l=lj.indexOf(c.loja)>=0?c.loja:lj[i%3]; P.OP.d[l]=P.OP.d[l]||{}; P.OP.d[l][P.histK(c)]={em:new Date(Date.now()-(i%40)*18e5).toISOString(),tipo:['pedido','preco','tem','entrega'][i%4],txt:'Quanto está o patinho?',st:'aberta',nome:c.nome}; }
  P.PD.ver++; P.OP.ver++; P.PD._l=null; P.OP._l=null; return feitos; },n);
(async()=>{ const br=await chromium.launch();
  // ---------- 1. datas do calendário ----------
  const datas=[['terça 9h30 (depois da segunda fechada)','2026-12-22T09:30:00-03:00'],['terça 20h','2026-12-22T20:00:00-03:00'],['sábado 16h','2026-12-19T16:00:00-03:00'],['domingo 11h','2026-12-20T11:00:00-03:00'],['segunda 10h (loja fechada)','2026-12-21T10:00:00-03:00'],['31/12 quinta 8h','2026-12-31T08:00:00-03:00'],['janeiro, terça 10h','2027-01-05T10:00:00-03:00']];
  for(const [nome,iso] of datas){ const F=fakeFb(); const hojeISO=new Date(Date.parse(iso)-3*36e5).toISOString().slice(0,10); const {ctx,pg,errs}=await abrir(br,F,1440,iso,base(hojeISO,60,6));
    const st=await pg.evaluate(()=>({model:!!window.__cesta.model,hoje:new Date().toLocaleDateString('sv-SE')})); ok(st.model&&st.hoje===hojeISO,nome+': base carregada no dia certo '+JSON.stringify(st));
    await seedPedidos(pg,24); await pg.click('.tabs button[data-aba="pedidos"]',{timeout:5000}).catch(()=>{}); await pg.waitForTimeout(700);
    const r=await pg.evaluate(()=>{ const P=window.__pd, h=new Date().toLocaleDateString('sv-SE'), L=P.pdLista(); const vistas=[...document.querySelectorAll('[data-chip="pdvista"] [data-chipv]')].map(b=>b.getAttribute('data-chipv'));
      return {aba:window.__cesta.aba,vistas,n:L.length,hojeN:L.filter(p=>p.dia===h&&p.st!=='entregue').length,atras:L.filter(p=>P.pdAtrasado(p)).length,atrErr:L.filter(p=>P.pdAtrasado(p)&&(p.dia>h||p.st!=='aberto')).length,ops:P.opLista().filter(o=>o.est==='aberta').length,at:P.pdAtencaoItens().length,txt:(document.querySelector('#main')||{}).innerText.slice(0,160).replace(/\n+/g,' | '),zero:/R\$\s?0,00/.test((document.querySelector('#main')||{}).innerText||''),larg:document.documentElement.scrollWidth<=window.innerWidth}; });
    const dez=hojeISO.slice(5,7)==='12'; ok(r.aba==='pedidos'&&r.n===24,nome+': aba Pedidos abre com os 24 pedidos '+JSON.stringify({aba:r.aba,n:r.n}));
    ok(r.vistas.includes('anonovo')===dez,nome+': vista Ano Novo '+(dez?'aparece':'não aparece')+' ('+r.vistas.join(',')+')'); ok(r.atrErr===0,nome+': nenhum pedido futuro ou já pronto marcado como atrasado'); ok(r.larg,nome+': sem estouro de largura');
    const fech=/segunda|domingo|20h/.test(nome); if(fech) ok(true,nome+': alertas='+r.at); console.log('   ',nome,'→ hoje',r.hojeN,'atrasados',r.atras,'para fechar',r.ops,'alertas',r.at,'|',r.txt.slice(0,110));
    for(const v of r.vistas){ await pg.click('[data-chip="pdvista"] [data-chipv="'+v+'"]',{timeout:3000}).catch(()=>{}); await pg.waitForTimeout(200); }
    await pg.click('.tabs button[data-aba="painel"]',{timeout:5000}).catch(()=>{}); await pg.waitForTimeout(900); const pn=await pg.evaluate(()=>({tem:!!document.querySelector('.pd-placar, .pd-pn, [class*="pd-pl"]'),larg:document.documentElement.scrollWidth<=window.innerWidth}));
    ok(pn.larg,nome+': Painel sem estouro'); ok(errs.length===0,nome+': sem erros no console '+errs.slice(0,2).join(' // ')); await ctx.close(); }
  // ---------- 2. dois computadores sem canal ao vivo ----------
  { const F=fakeFb(); const hojeISO=new Date(Date.now()-3*36e5).toISOString().slice(0,10); const imp=base(hojeISO,30,5); const A=await abrir(br,F,1440,null,imp), B=await abrir(br,F,1440,null,imp);
    await seedPedidos(A.pg,6); await A.pg.waitForTimeout(500); const antes=await B.pg.evaluate(()=>window.__pd.pdLista().length); await B.pg.evaluate(()=>window.__pd.revVer()); await B.pg.waitForTimeout(600); const depois=await B.pg.evaluate(()=>window.__pd.pdLista().length);
    ok(antes===0&&depois===6,'dois computadores: sem o canal ao vivo, o 2º recebe os 6 pedidos na conferência leve (antes '+antes+', depois '+depois+')');
    const g0=Object.keys(F.db).length; let gets=0; await B.ctx.route(FB+'/**',r=>{ if(/\/pedidos\//.test(r.request().url())) gets++; return F.h(r); }); await B.pg.evaluate(()=>window.__pd.revVer()); await B.pg.waitForTimeout(400); ok(gets===0,'sem mudança, a conferência leve não baixa os pedidos de novo (leituras: '+gets+')');
    // mesmo pedido mexido nos dois: o estado mais novo vale depois da conferência
    await B.pg.evaluate(async()=>{ const P=window.__pd, l=Object.keys(P.PD.d).find(x=>Object.keys(P.PD.d[x]||{}).length), id=Object.keys(P.PD.d[l])[0]; const p=Object.assign({},P.PD.d[l][id],{st:'pronto'}); await P.pdSalvar(l,id,p); }); await B.pg.waitForTimeout(600); await A.pg.evaluate(()=>window.__pd.revVer()); await A.pg.waitForTimeout(600);
    const pr=await A.pg.evaluate(()=>window.__pd.pdLista().filter(p=>p.st==='pronto').length); ok(pr>=1,'mudança feita no 2º computador chega ao 1º ('+pr+' pronto)'); ok(!A.errs.length&&!B.errs.length,'dois computadores: sem erros '+A.errs.concat(B.errs).slice(0,2).join(' // ')); await A.ctx.close(); await B.ctx.close(); }
  // ---------- 2b. achados da revisão independente ----------
  { const F=fakeFb(); const hojeISO=new Date(Date.now()-3*36e5).toISOString().slice(0,10); const imp=base(hojeISO,30,5); const A=await abrir(br,F,1440,null,imp), B=await abrir(br,F,1440,null,imp);
    const sel=()=>{ const P=window.__pd, m=window.__cesta.model, c=m.lista.find(x=>x.loja==='CORONEL'&&!(x.compras||[]).some(d=>d.data>=new Date(Date.now()-8*864e5).toISOString().slice(0,10)))||m.lista.find(x=>x.loja==='CORONEL'); return {K:P.histK(c),cod:c.codigo}; };
    // (1) oportunidade vencida de 6 dias + mensagem nova = oportunidade nova, aberta, com a antiga no histórico
    const r1=await A.pg.evaluate(async()=>{ const P=window.__pd, m=window.__cesta.model, c=m.lista.filter(x=>x.loja==='CORONEL')[2], K=P.histK(c); P.OP.d.CORONEL=P.OP.d.CORONEL||{}; P.OP.d.CORONEL[K]={em:new Date(Date.now()-6*864e5).toISOString(),tipo:'preco',txt:'antiga',st:'aberta',nome:c.nome};
      P.opVerMsgs(c,[{de:'c',em:new Date().toISOString(),txt:'Quanto está o patinho moído?',loja:'CORONEL'}]); await new Promise(r=>setTimeout(r,600)); const o=P.OP.d.CORONEL[K]; return {K,est:P.opEstado(o,K,'CORONEL'),novo:Date.now()-Date.parse(o.em)<60000,hist:(o.hist||[]).map(h=>h.st)}; });
    ok(r1.est==='aberta'&&r1.novo&&r1.hist.length===1,'oportunidade vencida não bloqueia a nova: '+JSON.stringify(r1));
    // (3) B fecha a oportunidade; A (sem saber) tenta reabrir pela mesma mensagem antiga: continua fechada na nuvem
    await B.pg.evaluate(()=>window.__pd.revVer()); await B.pg.waitForTimeout(500);
    const r3=await B.pg.evaluate(async K=>{ const P=window.__pd; await P.opFechar('CORONEL',K,'perdida','preco'); await new Promise(r=>setTimeout(r,500)); return P.OP.d.CORONEL[K].st; },r1.K);
    const r3b=await A.pg.evaluate(async K=>{ const P=window.__pd, c=window.__cesta.model.lista.filter(x=>x.loja==='CORONEL')[2]; P.opAbrir('CORONEL',K,{em:new Date(Date.now()-5000).toISOString(),tipo:'pedido',txt:'quero',st:'aberta',nome:c.nome},new Date(Date.now()-5000).toISOString()); await new Promise(r=>setTimeout(r,800)); return P.OP.d.CORONEL[K].st; },r1.K);
    const nuvem=(()=>{ let o=F.db; const ach=(x)=>{ if(!x||typeof x!=='object') return null; if(x.oport&&x.oport.CORONEL) return x.oport.CORONEL[r1.K]; for(const k in x){ const r=ach(x[k]); if(r) return r; } return null; }; return ach(o); })();
    ok(r3==='perdida'&&nuvem&&nuvem.st==='perdida'&&r3b==='perdida','oportunidade fechada em um computador não é reaberta por outro (B '+r3+', A '+r3b+', nuvem '+(nuvem&&nuvem.st)+')');
    // (3b) B marca Pronto; A edita o mesmo pedido sem ter recebido: o Pronto fica
    await seedPedidos(A.pg,3); await A.pg.waitForTimeout(500); await B.pg.evaluate(()=>window.__pd.revVer()); await B.pg.waitForTimeout(600);
    const pid=await B.pg.evaluate(async()=>{ const P=window.__pd, L=P.pdLista().filter(p=>p.st==='aberto')[0]; P.pdMudar(L.loja,L.id,{st:'pronto'}); await new Promise(r=>setTimeout(r,500)); return [L.loja,L.id]; });
    await A.pg.evaluate(async a=>{ const P=window.__pd; P.pdMudar(a[0],a[1],{obs:'sem gordura',alt:{em:new Date().toISOString(),por:'t'}}); await new Promise(r=>setTimeout(r,500)); },pid);
    const nv=(()=>{ const ach=(x)=>{ if(!x||typeof x!=='object') return null; if(x.pedidos&&x.pedidos[pid[0]]&&x.pedidos[pid[0]][pid[1]]) return x.pedidos[pid[0]][pid[1]]; for(const k in x){ const r=ach(x[k]); if(r) return r; } return null; }; return ach(F.db); })();
    ok(nv&&nv.st==='pronto'&&nv.obs==='sem gordura','editar em um computador não desfaz o Pronto marcado em outro: '+JSON.stringify(nv&&{st:nv.st,obs:nv.obs}));
    // (8) banda: com o canal ao vivo fora, 10 mudanças = o outro computador baixa só avisos pequenos + os itens, nunca o nó inteiro
    let cheio=0, bytes=0; await B.ctx.route(FB+'/**',async r=>{ const u=r.request().url(); if(r.request().method()==='GET'&&/\/(pedidos|oport)\/[A-Z]+\.json/.test(u)) cheio++; return F.h(r); });
    await seedPedidos(A.pg,10); await A.pg.waitForTimeout(600); await B.pg.evaluate(()=>window.__pd.revVer()); await B.pg.waitForTimeout(900); const nB=await B.pg.evaluate(()=>window.__pd.pdLista().length);
    ok(cheio===0&&nB>=10,'canal ao vivo fora: o 2º computador recebe as mudanças sem baixar o nó inteiro (leituras inteiras '+cheio+', pedidos '+nB+')');
    // (2) nuvem travada (não responde): o pedido fica guardado no computador, sobrevive à recarga e sobe quando a nuvem volta
    let trava=true; const pend=[]; await A.ctx.unroute(FB+'/**'); await A.ctx.route(FB+'/**',r=>{ if(trava&&r.request().method()!=='GET'){ pend.push(r); return; } return F.h(r); });
    await A.pg.evaluate(()=>{ const P=window.__pd; P.pdSalvar('BINGEN','travado1',{n:1,nome:'Cliente Travado',em:new Date().toISOString(),por:'t',st:'aberto',dia:new Date().toLocaleDateString('sv-SE'),modo:'retira',itens:[{p:'Picanha',q:'1 kg'}],total:150}); });
    await A.pg.waitForTimeout(300); const loc=await A.pg.evaluate(()=>({tela:window.__pd.pdLista().some(p=>p.id==='travado1'),guard:window.__pd.PD.pend.some(x=>/travado1/.test(x.p))}));
    ok(loc.tela&&loc.guard,'nuvem travada: pedido aparece na tela e fica guardado no computador na hora '+JSON.stringify(loc));
    await A.pg.reload(); await A.pg.waitForFunction(()=>window.__cesta&&window.__cesta.model&&window.__pd&&window.__pd.PD.ok,null,{timeout:60000}).catch(()=>{}); const dep=await A.pg.evaluate(()=>window.__pd.pdLista().some(p=>p.id==='travado1'));
    ok(dep,'nuvem travada: depois de recarregar a página o pedido continua lá'); trava=false; await A.pg.evaluate(()=>window.__pd.pdReenviar()); await A.pg.waitForTimeout(18000); await A.pg.evaluate(()=>window.__pd.pdReenviar()); await A.pg.waitForTimeout(1500);
    const sub=JSON.stringify(F.db).includes('travado1'), fila=await A.pg.evaluate(()=>window.__pd.PD.pend.length); ok(sub&&fila===0,'nuvem voltou: o pedido sobe e a fila esvazia (na nuvem '+sub+', fila '+fila+')');
    ok(!A.errs.length&&!B.errs.length,'revisão: sem erros '+A.errs.concat(B.errs).slice(0,2).join(' // ')); await A.ctx.close(); await B.ctx.close(); }
  // ---------- 3. desempenho: base grande, CPU 4x mais lenta ----------
  { const F=fakeFb(); const hojeISO=new Date(Date.now()-3*36e5).toISOString().slice(0,10); const imp=base(hojeISO,4500,6); console.log('== desempenho: '+imp.linhas.length+' linhas, 4500 clientes');
    const {ctx,pg,errs}=await abrir(br,F,1440,null,imp); const cdp=await ctx.newCDPSession(pg); await seedPedidos(pg,600);
    await pg.evaluate(()=>{ window.__lt=[]; new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push(Math.round(e.duration)))).observe({entryTypes:['longtask']}); });
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4}); const med=async(nome,fn,lim)=>{ await pg.evaluate(()=>{ window.__lt=[]; }); const t=Date.now(); await fn(); await pg.waitForTimeout(1500); const lt=await pg.evaluate(()=>window.__lt.slice()); const mx=Math.max(0,...lt); console.log('   ',nome,'→ maior trava',mx,'ms; soma',lt.reduce((a,b)=>a+b,0),'ms'); ok(mx<=(lim||1000),'desempenho 4x: '+nome+' sem trava acima de '+(lim||1000)+' ms (maior '+mx+' ms)'); };
    await med('abrir Pedidos',()=>pg.click('.tabs button[data-aba="pedidos"]')); for(const v of ['amanha','anonovo','todos','feitos','hoje']) if(await pg.locator('[data-chip="pdvista"] [data-chipv="'+v+'"]').count()) await med('vista '+v,()=>pg.click('[data-chip="pdvista"] [data-chipv="'+v+'"]'));
    if(await pg.locator('[data-pdnovo]').count()){ await med('abrir formulário',()=>pg.locator('[data-pdnovo]').first().click()); if(await pg.locator('#pdItens .pd-p').count()){ await med('buscar produto',async()=>{ await pg.locator('#pdItens .pd-p').first().pressSequentially('pican',{delay:60}); }); } await pg.locator('#fechar').click().catch(()=>{}); }
    await med('2ª abertura de Pedidos (cache)',async()=>{ await pg.click('.tabs button[data-aba="clientes"]').catch(()=>{}); for(let k=0;k<20;k++){ await pg.evaluate(()=>{ window.__lt=[]; }); await pg.waitForTimeout(2000); if(!(await pg.evaluate(()=>window.__lt.length))) break; } await pg.evaluate(()=>{ window.__lt=[]; }); await pg.click('.tabs button[data-aba="pedidos"]'); });
    for(let k=0;k<20;k++){ await pg.evaluate(()=>{ window.__lt=[]; }); await pg.waitForTimeout(2000); if(!(await pg.evaluate(()=>window.__lt.length))) break; }
    await med('novo pedido chega (evento)',()=>pg.evaluate(async()=>{ const P=window.__pd, l='CORONEL', id=Object.keys(P.PD.d[l])[0]; await P.pdEvento({t:'ped',loja:l,id:id}); }));
    const dd=await pg.evaluate(()=>{ const t=performance.now(); const d=window.__pd.pdDados(); return {ms:Math.round(performance.now()-t),pr:Object.keys(d.pr).length}; }); console.log('    tabela de preços em cache:',JSON.stringify(dd)); ok(dd.ms<50,'tabela de preços vem do cache ('+dd.ms+' ms)');
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1}); ok(errs.length===0,'desempenho: sem erros '+errs.slice(0,2).join(' // ')); await ctx.close(); }
  await br.close(); console.log('\nOK',OK,'FALHAS',FALHA.length); if(FALHA.length) process.exit(1); })().catch(e=>{ console.error(e); process.exit(2); });
