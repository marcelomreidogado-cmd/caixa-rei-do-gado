// v5.26 (25/12/2026): a conversa entra pela nuvem (Google) com todas as Cestas fechadas, inclusive o que a loja manda pelo celular / WhatsApp Web.
// Parte 1: Codigo.gs real com Firebase falso (webhook da Uazapi → hist/conv/avulsos/audio_fila). Parte 2: a Cesta de teste no navegador
// publica o índice número→cliente e, ao ler a entrada, faz o resto uma vez só sem gravar por cima do que o Google gravou.
// Rodar: NODE_PATH=$(npm root -g) node dev/conversas/teste_nuvem.js
const path=require('path'), fs=require('fs');
const FF=require('../nuvem/fakefb.js'), GS=require('../nuvem/gsamb.js');
let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
const R='cesta_rei_do_gado', CH='c'.repeat(40);
const put=(F,raiz,cam,v)=>F.req({m:'put',url:FF.FB+'/'+raiz+'/'+cam+'.json',hdr:{},body:JSON.stringify(v)});
const get=(F,raiz,cam)=>JSON.parse(F.req({m:'get',url:FF.FB+'/'+raiz+'/'+cam+'.json',hdr:{}}).body||'null');
function webhook(G,loja,msg,chat,k){ return G.sb.doPost({parameter:{loja:loja,k:k||CH},postData:{contents:JSON.stringify({EventType:'messages',message:msg,chat:chat||{},token:'SEGREDO'})}}).t; }
let seq=0; const msg=(num,o)=>Object.assign({chatid:num+'@s.whatsapp.net',id:num+':3EB0'+(++seq),messageid:'3EB0'+seq,messageTimestamp:Date.parse(o&&o.quando||'2026-12-25T13:00:00Z')+seq*1000,fromMe:false,messageType:'Conversation',text:'Oi, tem patinho?',wasSentByApi:false},o||{});
function novo(raiz){ const F=FF.criar(); const G=GS.criar(F,{agora:Date.parse('2026-12-25T13:00:00Z')}); if(raiz) G.sb.RAIZ=raiz; const rz=raiz||R; put(F,rz,'config/entradaChave/CORONEL',CH); put(F,rz,'config/entradaChave/BINGEN',CH); if(!raiz) put(F,rz,'tel_idx_meta',{n:3,em:'2026-12-25T12:00:00Z'}); return {F,G,rz}; }

// ---------- Parte 1: o Google ----------
console.log('== Google (Codigo.gs)');
{ const {F,G}=novo(); put(F,R,'tel_idx_meta',null); webhook(G,'CORONEL',msg('5524991001000')); ok(!get(F,R,'hist')&&Object.keys(get(F,R,'entrada/CORONEL')).length===1,'0: sem o índice publicado pela Cesta só grava a entrada'); }
{ const {F,G}=novo(); put(F,R,'tel_idx',{'5524991001000':'C_91000','552491001000':'C_91000','5524992000000':'#'});
  // 1) cliente cadastrado escreve
  const m1=msg('5524991001000'); ok(webhook(G,'CORONEL',m1)==='ok','1: webhook responde ok');
  const h1=get(F,R,'hist/C_91000/'+m1.messageid); ok(h1&&h1.de==='c'&&h1.txt==='Oi, tem patinho?'&&h1.loja==='CORONEL'&&h1.g===1&&h1.mid===m1.messageid,'1: mensagem do cliente no histórico '+JSON.stringify(h1));
  const c1=get(F,R,'conv/C_91000~CORONEL'); ok(c1&&c1.K==='C_91000'&&c1.l==='CORONEL'&&c1.ud==='c'&&c1.uc===h1.em&&c1.ad===h1.em,'1: conversa fica aguardando '+JSON.stringify(c1));
  const en=get(F,R,'entrada/CORONEL')||{}, e1=Object.values(en)[0]; ok(Object.keys(en).length===1&&e1.cv&&e1.cv.K==='C_91000'&&e1.cv.id===m1.messageid&&!/SEGREDO/.test(e1.ev),'1: entrada continua (para a Cesta) com a marca cv, sem o token');
  const ev=Object.values(get(F,R,'eventos')||{}); ok(ev.some(x=>x.t==='conv'&&x.ks[0]==='C_91000~CORONEL')&&ev.some(x=>x.t==='entrada'),'1: avisa as Cestas abertas (conv e entrada)');
  ok(Object.keys(get(F,R,'eventos')).every(k=>/^[0-9a-z]{13}$/.test(k)),'1: chaves de eventos no formato chaveTempo');
  // 2) a loja responde pelo celular (WhatsApp Web) 2 min depois
  const m2=msg('5524991001000',{fromMe:true,text:'Tem sim! Quer quanto?',messageTimestamp:m1.messageTimestamp+120000}); webhook(G,'CORONEL',m2);
  const h2=get(F,R,'hist/C_91000/'+m2.messageid), c2=get(F,R,'conv/C_91000~CORONEL'); ok(h2&&h2.de==='l'&&!h2.por,'2: resposta da loja pelo celular entra como da loja');
  ok(c2.ud==='l'&&c2.ul===h2.em&&!c2.ad&&c2.rp&&c2.rp.s===120,'2: conversa sai de aguardando, tempo de resposta 120 s '+JSON.stringify(c2));
  // 3) mensagem que a própria Cesta / o envio na nuvem mandou: fica com quem enviou
  const m3=msg('5524991001000',{fromMe:true,wasSentByApi:true,text:'Bom dia! Patinho moído por R$ 49,90'}); webhook(G,'CORONEL',m3);
  ok(!get(F,R,'hist/C_91000/'+m3.messageid),'3: enviada pela API não é gravada pelo Google'); ok(Object.keys(get(F,R,'entrada/CORONEL')).length===3,'3: mas vai para a entrada como antes');
  // 4) já gravada pela Cesta (com atendente): não grava por cima
  const m4=msg('5524991001000',{fromMe:true,text:'Separado!'}); put(F,R,'hist/C_91000/'+m4.messageid,{em:'x',de:'l',txt:'Separado!',por:'Ana',tags:'Repor'}); webhook(G,'CORONEL',m4);
  const h4=get(F,R,'hist/C_91000/'+m4.messageid); ok(h4.por==='Ana'&&h4.tags==='Repor'&&!h4.g,'4: não grava por cima do que a Cesta gravou');
  // 5) número sem cadastro: vira contato avulso com o nome do WhatsApp
  const m5=msg('5524988887777',{text:'Vocês entregam no Centro?'}); webhook(G,'CORONEL',m5,{wa_contactName:'Joana Prado'});
  ok(get(F,R,'hist/C_W5524988887777/'+m5.messageid),'5: avulso no histórico C_W…'); const av=get(F,R,'avulsos/5524988887777'); ok(av&&av.n==='Joana Prado'&&av.l==='CORONEL','5: avulso criado '+JSON.stringify(av));
  ok(get(F,R,'conv/C_W5524988887777~CORONEL').ud==='c','5: conversa do avulso');
  put(F,R,'avulsos/5524988887777/n','Joana (mudado)'); const m5b=msg('5524988887777',{text:'?'}); webhook(G,'CORONEL',m5b,{wa_contactName:'Outro Nome'}); ok(get(F,R,'avulsos/5524988887777/n')==='Joana (mudado)','5: nunca troca o nome que já está na nuvem');
  // 6) número da loja e funcionário: fora
  const m6=msg('5524992000000'); webhook(G,'CORONEL',m6); ok(!JSON.stringify(get(F,R,'hist')).includes(m6.messageid),'6: WhatsApp de loja fica fora');
  put(F,R,'nao_conversa/5524977776666',{n:'Zé',motivo:'funcionário'}); delete G.cache['cv_ctl']; /* a lista de funcionários vale em até 10 min */ const m7=msg('552477776666'); webhook(G,'CORONEL',m7); ok(!JSON.stringify(get(F,R,'hist')).includes(m7.messageid),'6: funcionário (outra grafia do número) fica fora');
  // 7) áudio do cliente: fila da transcrição
  const m8=msg('5524991001000',{messageType:'AudioMessage',text:''}); webhook(G,'CORONEL',m8); const h8=get(F,R,'hist/C_91000/'+m8.messageid);
  ok(h8&&h8.mt==='audio'&&h8.txt==='[Audio]','7: áudio no histórico '+JSON.stringify(h8)); const af=get(F,R,'audio_fila/CORONEL/'+m8.messageid); ok(af&&af.K==='C_91000'&&af.mid===m8.messageid&&af.em===h8.em,'7: áudio na fila da transcrição');
  const m9=msg('5524991001000',{fromMe:true,messageType:'AudioMessage',text:''}); webhook(G,'CORONEL',m9); ok(!get(F,R,'audio_fila/CORONEL/'+m9.messageid),'7: áudio da loja não vai para a fila');
  // 8) chave errada, grupo, outra loja
  ok(webhook(G,'CORONEL',msg('5524991001000'),{},'x'.repeat(40))==='não','8: chave errada recusada');
  const nE=Object.keys(get(F,R,'entrada/CORONEL')).length; ok(webhook(G,'CORONEL',msg('120363000000@g.us',{chatid:'120363000000@g.us',isGroup:true}))==='grupo'&&Object.keys(get(F,R,'entrada/CORONEL')).length===nE,'8: grupo ignorado');
  const m10=msg('5524991001000'); webhook(G,'BINGEN',m10); ok(get(F,R,'conv/C_91000~BINGEN').l==='BINGEN'&&get(F,R,'conv/C_91000~CORONEL').ud==='l','8: conversa separada por loja');
  // 9) mensagem antiga chegando atrasada não volta a conversa para trás
  const m11=msg('5524991001000',{messageTimestamp:m1.messageTimestamp-3600e3,text:'antiga'}); webhook(G,'CORONEL',m11); ok(get(F,R,'conv/C_91000~CORONEL').ud==='l','9: mensagem atrasada não volta a conversa para trás');
}
// 10) a gravação da conversa falha: a entrada (o que já funcionava) continua chegando
{ const {F,G}=novo(); put(F,R,'tel_idx',{'5524991001000':'C_91000'}); const req=F.req; F.req=q=>{ if(q.m.toUpperCase()==='PATCH'&&/hist\//.test(q.body||'')) return {cod:500,body:'{}'}; return req(q); };
  const m=msg('5524991001000'); ok(webhook(G,'CORONEL',m)==='ok','10: responde ok mesmo com falha na conversa'); const en=Object.values(get(F,R,'entrada/CORONEL')||{});
  ok(en.length===1&&!en[0].cv&&en[0].ev,'10: entrada gravada (sem a marca, a Cesta faz quando abrir)'); }
// 11) banco fora do ar na leitura do índice: entrada continua
{ const {F,G}=novo(); const req=F.req; F.req=q=>{ if(/tel_idx|nao_conversa/.test(q.url)) return {cod:503,body:'{}'}; return req(q); };
  ok(webhook(G,'CORONEL',msg('5524991001000'))==='ok'&&Object.keys(get(F,R,'entrada/CORONEL')||{}).length===1,'11: índice fora do ar não perde a entrada'); }
// 12) uma Cesta grava a resposta no mesmo instante: o Google não desfaz (if-match)
{ const {F,G}=novo(); put(F,R,'tel_idx',{'5524991001000':'C_91000'}); const req=F.req; let vez=0;
  F.req=q=>{ if(q.m.toUpperCase()==='PUT'&&/conv\/C_91000~CORONEL\.json/.test(q.url)&&!vez++){ req({m:'patch',url:FF.FB+'/'+R+'/conv/C_91000~CORONEL.json',hdr:{},body:JSON.stringify({ul:'2026-12-25T23:00:00.000Z',u:'2026-12-25T23:00:00.000Z',ud:'l',ut:'Resposta da Cesta'})}); } return req(q); };
  webhook(G,'CORONEL',msg('5524991001000')); const c=get(F,R,'conv/C_91000~CORONEL'); ok(vez===2&&c.ul==='2026-12-25T23:00:00.000Z'&&c.ut==='Resposta da Cesta'&&!c.ad&&c.uc,'12: resposta gravada pela Cesta continua '+JSON.stringify(c)); }
// 13) relatório novo importado depois do último índice: número desconhecido não vira avulso (pode ser cliente novo)
{ const {F,G}=novo(); put(F,R,'tel_idx',{'5524991001000':'C_91000'}); put(F,R,'imports_meta/imp_'+Date.parse('2026-12-25T12:30:00Z'),{a:1});
  const m=msg('5524955554444'); webhook(G,'CORONEL',m); ok(!get(F,R,'avulsos')&&!get(F,R,'hist'),'13: índice velho não cria avulso');
  const m2=msg('5524991001000'); webhook(G,'CORONEL',m2); ok(get(F,R,'hist/C_91000/'+m2.messageid),'13: cliente conhecido continua entrando'); }
// 14) formato {type,data}/body e messageid sem prefixo: mesmo id e texto da Cesta
{ const {F,G}=novo(); put(F,R,'tel_idx',{'5524991001000':'C_91000'}); const m=msg('5524991001000',{id:'OUTRO',messageid:'3EBX',text:'',body:'Oi pelo body',messageType:'',type:'Conversation'});
  webhook(G,'CORONEL',m); const h=get(F,R,'hist/C_91000/3EBX'); ok(h&&h.txt==='Oi pelo body','14: id e texto iguais aos da Cesta '+JSON.stringify(h)); }

// ---------- Parte 2: a Cesta ----------
(async()=>{ let chromium; try{ chromium=require('playwright').chromium; }catch(e){ console.log('sem playwright'); return fim(); }
  console.log('== Cesta de teste no navegador');
  const RT='cesta_rei_do_gado/teste', {F,G}=novo(RT); const br=await chromium.launch(); const html=fs.readFileSync(path.join(__dirname,'../../cesta-teste/index.html'));
  const ctx=await br.newContext({viewport:{width:1440,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'}); const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
  await ctx.route(/^https?:/,r=>r.abort()); await ctx.route('https://teste.local/**',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html})); await ctx.route(FF.FB+'/**',F.h);
  await pg.addInitScript(()=>{ try{ localStorage.setItem('T_cesta_sem_login','1'); }catch(e){} });
  await pg.goto('https://teste.local/cesta-teste/index.html'); await pg.waitForTimeout(1200);
  const imp=(()=>{ const add=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10), L=[], cli={}; ['ANA PAULA SOUZA','BRUNO LIMA','CARLA MENDES','DIEGO ALVES','ELISA ROCHA','FABIO NUNES','GABRIELA PIRES','HEITOR RAMOS','IVONE DIAS','JOAO PEDRO REIS','KARINA LOPES','LUCAS TEIXEIRA'].forEach((n,i)=>{ const cod='9'+(1000+i); cli[cod]={nome:n,bairro:'CENTRO',tel:'(24) 99'+(100+i)+'-'+(1000+i)};
      for(let w=1;w<=4;w++){ const d=add(-(w*7+i%5)); L.push([d,'001','D'+i+w,n,'000101','PATINHO MOIDO ANGUS',1,72.9,72.9,0,cod]); } });
    return {id:'imp_'+(Date.now()-5000),arquivo:'f.pdf',conferencia:[],conferido:true,importadoEm:new Date().toISOString(),lojas:['001'],nClientes:12,nLinhas:L.length,ops:['VENDA'],origem:'',periodoIni:add(-60),periodoFim:add(-3),resumo:[],rev:'r1',temEmp:true,tipo:'clientes',versao:3,linhas:L,clientes:cli}; })();
  await pg.evaluate(async imp=>{ const db=await new Promise((res,rej)=>{ const r=indexedDB.open('teste_cesta_rei_do_gado_v2'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); await new Promise((res,rej)=>{ const tx=db.transaction('imports','readwrite'); tx.objectStore('imports').put(imp); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); },imp);
  { const meta=Object.assign({},imp); delete meta.linhas; delete meta.clientes; put(F,RT,'imports_meta/'+imp.id,meta); } // a nuvem conhece o relatório (senão a sincronização tira o import local)
  await pg.reload(); await pg.waitForFunction(()=>window.__cesta&&window.__cesta.model&&window.__cv,null,{timeout:20000}).catch(()=>{});
  // índice
  const ti=await pg.evaluate(async()=>{ const X=window.__cv, S=window.__cesta, c=S.model.lista.filter(x=>x.celular)[0]; const o=X.telIdxMontar(); await X.telIdxPublicar(); return {n:Object.keys(o).length,c:{cel:c.celular,K:X.histK(c),nome:c.nome}}; });
  const idx=get(F,RT,'tel_idx')||{}, meta=get(F,RT,'tel_idx_meta')||{}; ok(ti.n>=24&&Object.keys(idx).length===ti.n,'índice publicado ('+Object.keys(idx).length+' números)');
  const dig='55'+ti.c.cel.replace(/\D/g,''); ok(idx[dig]===ti.c.K,'índice aponta para o histórico do cliente ('+dig+')'); ok(meta.h&&meta.n===ti.n&&/^5\.2[6-9]\./.test(String(meta.v)),'resumo do índice gravado');
  const tiReq=[]; pg.on('request',q=>{ if(/\/tel_idx/.test(q.url())) tiReq.push(q.method()+' '+new URL(q.url()).pathname.split('/').pop()); });
  await pg.evaluate(async()=>{ const X=window.__cv; X.TI.m=null; await X.telIdxPublicar(); }); ok(tiReq.length===1&&tiReq[0]==='GET tel_idx_meta.json','sem mudança: só confere o resumo ('+tiReq.join(',')+')');
  put(F,RT,'tel_idx_meta/pc','outro'); tiReq.length=0; await pg.evaluate(async()=>{ const X=window.__cv; X.TI.m=null; const S=window.__cesta, c=S.model.lista.filter(x=>x.celular)[1]; c.celular='(24) 98888-1234'; S._porNumM=null; await X.telIdxPublicar(); });
  ok(tiReq.length===1,'outro computador com as mesmas vendas já publicou hoje: não regrava ('+tiReq.join(',')+')');
  put(F,RT,'tel_idx_meta/ate','2000-01-01'); tiReq.length=0; await pg.evaluate(async()=>{ const X=window.__cv; X.TI.m=null; await X.telIdxPublicar(); });
  ok(tiReq.join(',')==='GET tel_idx_meta.json,PATCH tel_idx.json,PUT tel_idx_meta.json'&&get(F,RT,'tel_idx/5524988881234'),'vendas mais novas: grava só o que mudou ('+tiReq.join(',')+')');
  ok(Object.keys(get(F,RT,'tel_idx')).length===ti.n+2,'número antigo continua (não apaga)');
  put(F,RT,'tel_idx_meta/em','2026-01-01T00:00:00.000Z'); tiReq.length=0; await pg.evaluate(async()=>{ const X=window.__cv; X.TI.m=null; await X.telIdxPublicar(); });
  ok(tiReq.join(',')==='GET tel_idx_meta.json,PATCH tel_idx_meta.json'&&Date.parse(get(F,RT,'tel_idx_meta/em'))>Date.now()-60000,'relatório novo com o mesmo índice: só renova a data ('+tiReq.join(',')+')');
  // o Google recebe (Cestas "fechadas"), 2 min atrás
  G.setAgora(Date.now()-120000); put(F,RT,'config/entradaNuvemLoja/CORONEL',{em:new Date().toISOString()});
  const a=msg(dig,{text:'Boa tarde, quero 1 kg de patinho',messageTimestamp:Date.now()-130000}), b=msg(dig,{fromMe:true,text:'Separado! Retira que horas?',messageTimestamp:Date.now()-125000}), au=msg(dig,{messageType:'AudioMessage',text:'',messageTimestamp:Date.now()-124000});
  [a,b,au].forEach(m=>webhook(G,'CORONEL',m)); const K=ti.c.K;
  ok(get(F,RT,'hist/'+K+'/'+a.messageid).g===1&&get(F,RT,'conv/'+K+'~CORONEL').ud==='c','Google gravou a conversa com a Cesta fechada');
  F.req({m:'patch',url:FF.FB+'/'+RT+'/hist/'+K+'/'+au.messageid+'.json',hdr:{},body:JSON.stringify({txt:'🎤 Pode mandar amanhã',tr:1})}); // a transcrição da nuvem já passou
  // a Cesta abre e lê a entrada
  const r=await pg.evaluate(async K=>{ const X=window.__cv; const m0=!!window.__cesta.model; await X.entradaLer('CORONEL'); window.__m0=m0+'/'+!!window.__cesta.model; await new Promise(r=>setTimeout(r,2500)); const c=X.HI.cache[K]||{}; return {n:X.NV.n, ids:Object.keys(c).length, gs:Object.values(c).filter(x=>x.g).length, dg:JSON.stringify(X.RT.diagNv), ks:Object.keys(X.HI.cache),m0:window.__m0}; },K);
  ok(r.n===3,'Cesta leu as 3 da entrada ('+r.n+')'); ok(r.gs===0,'marca g sai depois do processamento');
  const ha=get(F,RT,'hist/'+K+'/'+a.messageid), hu=get(F,RT,'hist/'+K+'/'+au.messageid); ok(ha&&!ha.g&&ha.txt==='Boa tarde, quero 1 kg de patinho','na nuvem sem a marca g '+JSON.stringify(ha));
  ok(hu&&hu.tr===1&&/Pode mandar amanhã/.test(hu.txt),'transcrição feita na nuvem não é apagada '+JSON.stringify(hu));
  ok(Object.values(get(F,RT,'entrada/CORONEL')).every(x=>x.p&&x.p.ok),'entrada marcada como tratada');
  const dup=Object.keys(get(F,RT,'hist')||{}).filter(k=>k!==K&&JSON.stringify(get(F,RT,'hist/'+k)).includes(a.messageid)); ok(!dup.length,'sem cópia em outro histórico');
  // processar de novo não refaz nada
  pedidos=F.st.pedidos; const r2=await pg.evaluate(async()=>{ const X=window.__cv, n0=X.NV.n; await X.entradaLer('CORONEL'); return X.NV.n-n0; }); ok(r2===0,'segunda leitura não refaz');
  ok(!errs.length,'sem erros na página: '+errs.join(' | ')); await br.close(); fim(); })();
function fim(){ console.log('OK',OK,'FALHAS',FALHA.length); process.exit(FALHA.length?1:0); }
