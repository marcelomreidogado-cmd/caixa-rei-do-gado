// Base dos testes do porteiro: Firebase falso em memória (com ETag), rede bloqueada, dados fictícios, relógio fixo.
const { chromium } = require('playwright'); const fs=require('fs'), path=require('path');
const FB='https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com';
function fakeFb(){ const db={}; const walk=(p,cr)=>{ let o=db; for(const k of p){ if(o[k]==null||typeof o[k]!=='object'){ if(!cr) return undefined; o[k]={}; } o=o[k]; } return o; };
  const h=async route=>{ const rq=route.request(), u=new URL(rq.url()); if((rq.headers()['accept']||'').includes('event-stream')) return route.abort();
    const p=decodeURIComponent(u.pathname).replace(/\.json$/,'').split('/').filter(Boolean), m=rq.method(); let body=null; try{ body=JSON.parse(rq.postData()||'null'); }catch(e){}
    if(m==='PUT'&&rq.headers()['if-match']&&[...u.searchParams.keys()].some(k=>k!=='auth')) return route.fulfill({status:400,contentType:'application/json',body:'{"error":"if-match com parâmetro"}'});
    const pai=walk(p.slice(0,-1),m!=='GET'), k=p[p.length-1]; let out=null;
    if(m==='PUT'&&rq.headers()['if-match']==='null_etag'&&pai[k]!=null) return route.fulfill({status:412,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{"error":"existe"}'});
    if(m==='GET'){ let v=pai?pai[k]:undefined; const sa=u.searchParams.get('startAt'); if(v&&sa&&typeof v==='object'){ const s=JSON.parse(sa), r={}; Object.keys(v).forEach(x=>{ if(x>=s) r[x]=v[x]; }); v=r; } if(v&&u.searchParams.get('shallow')&&typeof v==='object'){ const r={}; Object.keys(v).forEach(x=>r[x]=true); v=r; } out=v===undefined?null:v; }
    else if(m==='PUT'){ if(body===null) delete pai[k]; else pai[k]=body; out=body; }
    else if(m==='PATCH'){ const t=walk(p,true); Object.keys(body||{}).forEach(x=>{ if(body[x]===null) delete t[x]; else if(x.includes('/')){ const q=x.split('/'); walk(p.concat(q.slice(0,-1)),true)[q[q.length-1]]=body[x]; } else t[x]=body[x]; }); out=body; }
    else if(m==='DELETE'){ if(pai) delete pai[k]; }
    else if(m==='POST'){ const t=walk(p,true), id='p'+Date.now()+Math.random().toString(36).slice(2,6); t[id]=body; out={name:id}; }
    const cur=(()=>{ const pp=walk(p.slice(0,-1)); return pp?pp[k]:undefined; })();
    route.fulfill({status:200,contentType:'application/json',headers:{'ETag':cur==null?'null_etag':'e'+JSON.stringify(cur).length+'_'+Math.random().toString(36).slice(2,8),'access-control-allow-origin':'*','access-control-expose-headers':'ETag'},body:JSON.stringify(out)}); };
  return {db,h}; }
function dados(hojeISO){ const add=(n)=>new Date(Date.parse(hojeISO+'T12:00:00Z')+n*864e5).toISOString().slice(0,10); const L=[], cli={};
  const pre=['ANA','BRUNO','CARLA','DIEGO','ELISA','FABIO','GABRIELA','HEITOR','IVONE','JOAO','KARINA','LUCAS','MARINA','NELSON','OLIVIA','PAULO','RAQUEL','SERGIO','TANIA','VITOR'], sob=['SOUZA','LIMA','MENDES','ALVES','ROCHA','NUNES','PIRES','RAMOS','DIAS','REIS','LOPES','TEIXEIRA'];
  const nomes=[]; for(let i=0;i<180;i++) nomes.push(pre[i%20]+' '+sob[(i*7+Math.floor(i/20))%12]+' '+sob[(i*5+3)%12]);
  const prods=[['000101','PATINHO MOIDO ANGUS',72.9,1],['000102','ALCATRA BIFE',69.9,1],['000103','FILE MIGNON PEÇA',135.9,1],['000104','FRANGO BIFE',31.9,1],['000105','HB FRALD+BACON',13.9,0],['000106','PICANHA ANGUS',159.9,1],['000107','PAO DE ALHO',19.9,0],['000108','COCA COLA 2L',12,0]];
  const bairros=['CENTRO','QUITANDINHA','VALPARAÍSO','CORREAS','BINGEN','ITAIPAVA']; let doc=1;
  nomes.forEach((n,i)=>{ const cod='9'+String(1000+i), loja=['001','002','003'][i%3]; cli[cod]={nome:n,bairro:bairros[i%6],tel:'(24) 99'+String(200+i)+'-'+String(1000+i*7).slice(-4)};
    const passo=[7,7,14,10][i%4], ini=8+(i%9);
    for(let w=0;w<6;w++){ const d=add(-(ini+w*passo)), dc='D'+(doc++); const a=prods[i%4], b=prods[(i+1)%4]; const qa=1+(i%3)*0.5; L.push([d,loja,dc,n,a[0],a[1],qa,a[2],Math.round(qa*a[2]*100)/100,0,cod]); L.push([d,loja,dc,n,b[0],b[1],0.8,b[2],Math.round(0.8*b[2]*100)/100,0,cod]); } });
  // vendas recentes de balcão (cliente só de preço) para o preço de tabela existir nas 3 lojas: 2 vendas por produto no mesmo dia
  ['001','002','003'].forEach((lj,j)=>{ prods.slice(0,6).forEach((p,k)=>{ [1,1.5].forEach((q,z)=>{ L.push([add(-1),lj,'DP'+j+k+z,'CLIENTE PRECO '+['UM','DOIS','TRES'][j],p[0],p[1],q,p[2],Math.round(q*p[2]*100)/100,0,'98'+j]); }); }); cli['98'+j]={nome:'CLIENTE PRECO '+['UM','DOIS','TRES'][j],bairro:'CENTRO',tel:''}; });
  return {id:'imp_teste1',arquivo:'ficticio.pdf',conferencia:[],conferido:true,importadoEm:new Date().toISOString(),lojas:['001','002','003'],nClientes:nomes.length,nLinhas:L.length,ops:['VENDA'],origem:'',periodoIni:add(-90),periodoFim:add(-1),resumo:[],rev:'r1',temEmp:true,tipo:'clientes',versao:3,versaoLeitor:2,pendente:true,linhas:L,clientes:cli}; }
// agora = 'AAAA-MM-DDTHH:MM' no horário de Brasília (relógio do navegador fixado, mas andando)
async function abrir(br,o){ o=o||{}; const ARQ=o.arq||path.join(__dirname,'../../cesta-teste/index.html'); const html=fs.readFileSync(ARQ); const F=o.F||fakeFb();
  const ctx=await br.newContext({viewport:{width:o.w||1440,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'}); const pg=await ctx.newPage(); const errs=[];
  pg.on('pageerror',e=>errs.push('pageerror: '+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource|net::ERR/.test(m.text())) errs.push('console: '+m.text().slice(0,300)); });
  pg.on('dialog',d=>{ (pg.__dlg=pg.__dlg||[]).push(d.type()+': '+d.message().slice(0,400)); d.accept().catch(()=>{}); });
  if(o.agora) await pg.clock.install({time:new Date(o.agora+':00-03:00')});
  await ctx.route(/^https?:/,r=>r.abort()); await ctx.route('https://teste.local/**',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html})); await ctx.route(FB+'/**',F.h);
  await pg.addInitScript(a=>{ try{ localStorage.setItem('T_cesta_sem_login','1'); if(!localStorage.getItem('T_cesta_loja')) localStorage.setItem('T_cesta_loja',''); if(a) window.AMB_TESTE_ALERTA=1; }catch(e){} },!!o.alerta);
  await pg.goto('https://teste.local/cesta-teste/index.html'); if(o.agora) await pg.clock.runFor(1500); else await pg.waitForTimeout(1500);
  const hojeISO=await pg.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
  await pg.evaluate(async imp=>{ const db=await new Promise((res,rej)=>{ const r=indexedDB.open('teste_cesta_rei_do_gado_v2'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); await new Promise((res,rej)=>{ const tx=db.transaction('imports','readwrite'); tx.objectStore('imports').put(imp); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); db.close(); },(o.dados||dados)(hojeISO));
  await pg.reload(); if(o.agora){ for(let i=0;i<40;i++){ await pg.clock.runFor(500); if(await pg.evaluate(()=>!!(window.__cesta&&window.__cesta.model&&window.__pt))) break; } } else await pg.waitForFunction(()=>window.__cesta&&window.__cesta.model&&window.__pt,null,{timeout:20000}).catch(()=>{});
  return {pg,ctx,F,errs,hojeISO}; }
module.exports={chromium,fakeFb,dados,abrir,FB};
