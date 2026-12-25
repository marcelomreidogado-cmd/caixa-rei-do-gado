// Teste do aprendizado sozinho (5.25.9): conversas novas viram perfil (recusa/preferência) e linguagem sem ninguém clicar. Rede bloqueada, Firebase falso.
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
  const F=fakeFb(); const ctx=await br.newContext({viewport:{width:1440,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'}); const pg=await ctx.newPage(); const errs=[];
  pg.on('pageerror',e=>errs.push('pageerror: '+e.message));
  await ctx.route(/^https?:/,r=>r.abort()); await ctx.route('https://teste.local/**',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html})); await ctx.route(FB+'/**',F.h);
  await pg.addInitScript(()=>{ try{ localStorage.setItem('T_cesta_sem_login','1'); localStorage.setItem('T_cesta_loja',''); localStorage.setItem('T_cesta_transc','{"auto":false}'); }catch(e){} });
  await pg.goto('https://teste.local/cesta-teste/index.html'); await pg.waitForTimeout(1500);
  const hojeISO=await pg.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
  await pg.evaluate(async imp=>{ const db=await new Promise((res,rej)=>{ const r=indexedDB.open('teste_cesta_rei_do_gado_v2'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); await new Promise((res,rej)=>{ const tx=db.transaction('imports','readwrite'); tx.objectStore('imports').put(imp); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); db.close(); },dados(hojeISO));
  await pg.reload(); await pg.waitForFunction(()=>window.__cesta&&window.__cesta.model&&window.__cv&&window.__tr&&window.__tr.sozinho,null,{timeout:20000}).catch(()=>{});
  const raiz=()=>{ const r=F.db['cesta_rei_do_gado']=F.db['cesta_rei_do_gado']||{}; return r.teste=r.teste||{}; };
  // cliente A: mensagem nova recusando picanha; cliente B: mensagem antiga (antes do cursor); cliente C: só na apr_fila (áudio transcrito pela nuvem)
  const ks=await pg.evaluate(()=>{ const S=window.__cesta, X=window.__cv, T=window.__tr, L=S.model.lista.filter(c=>!c.avulso);
    const [a,b,c]=[L[0],L[1],L[2]], ago=n=>new Date(Date.now()-n).toISOString(); T.CV.ok=true;
    const reg=(cli,em,txt)=>{ const K=X.histK(cli), k=X.cvKey(K,cli.loja||'CORONEL'); T.CV.d[k]={K:K,l:cli.loja||'CORONEL',u:em,ud:'c',ut:txt,uc:em}; return K; };
    const ea=ago(60e3); return {ea:ea, a:reg(a,ea,'Não gosto de picanha, obrigada querida 😘'), b:reg(b,ago(40*864e5),'oi'), c:X.histK(c), aN:a.nome}; });
  const R=raiz(); R.hist=R.hist||{}; const now=Date.now();
  R.hist[ks.a]={m1:{de:'l',em:new Date(now-3600e3).toISOString(),txt:'Bom dia! Temos picanha hoje',loja:'CORONEL'},m2:{de:'c',em:ks.ea,txt:'Não gosto de picanha, obrigada querida 😘',loja:'CORONEL'}};
  R.hist[ks.b]={m1:{de:'c',em:new Date(now-40*864e5).toISOString(),txt:'não como frango',loja:'CORONEL'}};
  R.hist[ks.c]={m1:{de:'c',em:new Date(now-5*864e5).toISOString(),txt:'🎤 prefiro carne magra, não quero alcatra',tr:1,loja:'CORONEL'}};
  R.apr_fila={}; R.apr_fila[ks.c]=new Date().toISOString();
  await pg.evaluate(()=>window.__tr.sozinho()); await pg.waitForTimeout(2500);
  const P=raiz().perfil||{}, LG=raiz().lingua||{}, M=(raiz().perfil_meta||{}).apr||{};
  const recA=JSON.stringify((P[ks.a]||{}).rec||{}), recC=JSON.stringify((P[ks.c]||{}).rec||{});
  ok(/PICANHA/.test(recA),'recusa da picanha gravada no perfil do cliente A: '+recA);
  ok(!P[ks.b],'mensagem de 40 dias atrás não é relida (antes do cursor)');
  ok(/ALCATRA/.test(recC),'cliente da apr_fila (áudio transcrito) aprendido: '+recC);
  ok(!(raiz().apr_fila||{})[ks.c],'apr_fila limpa depois de aprender');
  ok(!!LG[ks.a],'linguagem (tom/tratamento) do cliente A gravada sem abrir a conversa: '+JSON.stringify(LG[ks.a]||null));
  ok(M.ate&&M.ate>=new Date(now-61e3).toISOString()&&!M.lock,'cursor avançou e trava liberada: '+JSON.stringify(M));
  const n1=await pg.evaluate(()=>window.__tr.APS.ult&&window.__tr.APS.ult.n); ok(n1===2,'1ª passada leu 2 conversas ('+n1+')');
  raiz().perfil_meta.apr.em=new Date(Date.now()-20*60e3).toISOString(); await pg.evaluate(()=>window.__tr.sozinho()); const n2=await pg.evaluate(()=>window.__tr.APS.ult.n); ok(n2===0,'2ª passada sem nada novo lê 0 ('+n2+')');
  // outro computador com a trava: não roda
  raiz().perfil_meta.apr.em=new Date(Date.now()-20*60e3).toISOString(); raiz().perfil_meta.apr.lock={pc:'outro_pc',em:new Date().toISOString()}; const antes=JSON.stringify(raiz().perfil_meta.apr);
  await pg.evaluate(()=>window.__tr.sozinho()); ok(JSON.stringify(raiz().perfil_meta.apr)===antes,'com outro computador na trava, não roda');
  // passada recente de outro computador: não roda de novo antes de 12 min
  { raiz().perfil_meta.apr={ate:raiz().perfil_meta.apr.ate,em:new Date().toISOString(),pc:'outro_pc',n:0}; const an=JSON.stringify(raiz().perfil_meta.apr); await pg.evaluate(()=>window.__tr.sozinho()); ok(JSON.stringify(raiz().perfil_meta.apr)===an,'passada de outro computador há menos de 12 min: não roda'); }
  // mensagem que entrou atrasada (hora antes do cursor, dentro de 12 h) também é aprendida, uma vez só
  { const ate=raiz().perfil_meta.apr.ate, emA=new Date(Date.parse(ate)-3600e3).toISOString();
    const kz=await pg.evaluate(em=>{ const S=window.__cesta, X=window.__cv, T=window.__tr, z=S.model.lista.filter(c=>!c.avulso)[5], K=X.histK(z); T.CV.d[X.cvKey(K,'CORONEL')]={K:K,l:'CORONEL',u:em,ud:'c',ut:'x',uc:em}; return K; },emA);
    raiz().hist[kz]={m1:{de:'c',em:emA,txt:'Não como frango',loja:'CORONEL'}}; raiz().perfil_meta.apr.em=new Date(Date.now()-20*60e3).toISOString();
    await pg.evaluate(()=>window.__tr.sozinho()); ok(/FRANGO/.test(JSON.stringify(((raiz().perfil||{})[kz]||{}).rec||{})),'mensagem atrasada (antes do cursor) aprendida'); ok((raiz().apr_vist||{})[kz]===emA,'apr_vist guarda o último aprendido');
    raiz().perfil_meta.apr.em=new Date(Date.now()-20*60e3).toISOString(); await pg.evaluate(()=>window.__tr.sozinho()); ok(await pg.evaluate(()=>window.__tr.APS.ult.n)===0,'a mesma mensagem atrasada não é relida'); }
  // sem internet no meio: não avança o cursor nem tira da fila
  { raiz().apr_fila={C_91003:'x1'}; const ate0=raiz().perfil_meta.apr.ate; raiz().perfil_meta.apr.em=new Date(Date.now()-20*60e3).toISOString();
    await ctx.route(/\/hist\/C_91003/,r=>r.abort()); await pg.evaluate(()=>window.__tr.sozinho()); await ctx.unroute(/\/hist\/C_91003/);
    ok((raiz().apr_fila||{}).C_91003==='x1','histórico não carregou: marca continua em apr_fila'); ok(raiz().perfil_meta.apr.ate===ate0&&!raiz().perfil_meta.apr.lock,'cursor parado e trava liberada'); raiz().apr_fila={}; }
  // fila de áudios: computador sem o WhatsApp da loja põe o áudio em audio_fila; a loja tira dela; transcrito vai para o aprendizado
  raiz().perfil_meta.apr.lock=null;
  const kd=await pg.evaluate(()=>{ const S=window.__cesta, X=window.__cv, T=window.__tr, d=S.model.lista.filter(c=>!c.avulso)[3], K=X.histK(d), em=new Date().toISOString(); T.CV.d[X.cvKey(K,'CORONEL')]={K:K,l:'CORONEL',u:em,ud:'c',ut:'Oi',uc:em}; return {K:K,em:em}; });
  raiz().hist[kd.K]={'3EB0AUD1':{de:'c',em:new Date(Date.now()-120e3).toISOString(),txt:'[audio]',mt:'audio',loja:'CORONEL',mid:'5524999:3EB0AUD1'},m2:{de:'c',em:kd.em,txt:'Oi',loja:'CORONEL'}};
  raiz().perfil_meta.apr.em=new Date(Date.now()-20*60e3).toISOString(); await pg.evaluate(()=>window.__tr.sozinho()); await pg.waitForTimeout(800);
  let af=(raiz().audio_fila||{}).CORONEL||{}; ok(af['3EB0AUD1']&&af['3EB0AUD1'].K===kd.K&&af['3EB0AUD1'].mid==='5524999:3EB0AUD1','áudio que não é a última mensagem vai para audio_fila com K e id completo: '+JSON.stringify(af));
  ok(await pg.evaluate(()=>window.__tr.fila.fila.length===0),'computador sem o WhatsApp da loja não transcreve');
  raiz().audio_fila.CORONEL.velho={K:kd.K,mid:'v',em:new Date(Date.now()-40*864e5).toISOString()}; raiz().audio_fila.CORONEL.semcli={K:'C_NAOEXISTE',mid:'s',em:new Date().toISOString()};
  raiz().audio_fila.CORONEL.outro={K:kd.K,mid:'o',em:new Date().toISOString(),pc:'outro_pc',cl:new Date().toISOString()};
  await pg.evaluate(()=>window.__tr.filaConsumir(['CORONEL'])); af=raiz().audio_fila.CORONEL;
  ok(!af.velho&&!af.semcli,'consumidor tira da fila áudio de mais de 30 dias e de cliente que não existe');
  ok(af.outro&&af.outro.pc==='outro_pc','item pego por outro computador há menos de 10 min fica com ele');
  ok(af['3EB0AUD1']&&af['3EB0AUD1'].pc&&af['3EB0AUD1'].pc!=='outro_pc','consumidor marca o item como dele');
  await pg.evaluate(k=>{ const S=window.__cesta, X=window.__cv, c=S.model.lista.filter(x=>X.histK(x)===k)[0]; window.__tr.filaTirar(c,'3EB0AUD1',true); },kd.K); await pg.waitForTimeout(500);
  ok(!raiz().audio_fila.CORONEL['3EB0AUD1'],'transcrito: sai da fila'); ok(!!(raiz().apr_fila||{})[kd.K],'transcrito: cliente marcado para aprender');
  // tela de Ajustes mostra o estado
  const txt=await pg.evaluate(()=>{ const S=window.__cesta; S.aba='importacoes'; window.__cv.render(); const e=document.getElementById('apStatus'); return e?e.textContent:''; });
  ok(/Aprendizado automático/.test(txt),'Ajustes mostra o aprendizado automático: '+txt);
  ok(!errs.length,'sem erros na página: '+errs.join(' | ')); await ctx.close(); await br.close(); console.log('OK',OK,'FALHAS',FALHA.length); process.exit(FALHA.length?1:0); })();
