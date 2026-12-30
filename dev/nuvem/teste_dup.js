// v5.26.5 (29/12): três travas depois da bagunça de 29/12.
// (1) item vencido da fila não ocupa o limite do dia (Coronel: 740 da Reconquista de 27/12 zeraram o automático);
// (2) um envio para a fila por vez (5 cliques em 7 s viraram 5 lotes iguais);
// (3) envio interrompido ("verificar") grava contatos_ult e a saída da fila barra o 2º envio (Glaucia recebeu 2×).
// Uso: NODE_PATH=$(npm root -g) node dev/nuvem/teste_dup.js
const B=require('../agente/base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch();
  const {pg,F,errs}=await B.abrir(br,{agora:'2026-12-29T10:30'}); console.log('== terça 29/12 10h30');
  // (1) contagem do limite
  const r1=await pg.evaluate(()=>{ const T=window.__t, h=new Date().toLocaleDateString('sv-SE');
    const velho={st:'aguardando',criado:'2026-12-27T12:20:00Z',chave:'COD:1'}, ontem={st:'aguardando',criado:'2026-12-28T21:00:00Z',chave:'COD:2'}, novo={st:'aguardando',criado:new Date().toISOString(),chave:'COD:3'}, futuro={st:'aguardando',criado:'2026-12-26T12:00:00Z',quando:'2026-12-29T19:00:00Z',chave:'COD:4'}, expirando={st:'expirando',criado:new Date().toISOString(),chave:'COD:5'};
    T.FM.fila.CORONEL={a:velho,b:ontem,c:novo,d:futuro,e:expirando}; for(let i=0;i<300;i++) T.FM.fila.CORONEL['v'+i]=Object.assign({},velho);
    return {h,velho:T.filaDiaConta(velho,h),ontem:T.filaDiaConta(ontem,h),novo:T.filaDiaConta(novo,h),futuro:T.filaDiaConta(futuro,h),exp:T.filaDiaConta(expirando,h),n:T.naFilaHoje('CORONEL'),venc:T.filaVencido(velho)}; });
  console.log(JSON.stringify(r1));
  ok(r1.venc===true&&r1.velho==='','item de 27/12 sem quando está vencido e não conta');
  ok(r1.ontem===r1.h,'item de ontem à noite (dentro das 24 h de loja aberta) ainda conta hoje');
  ok(r1.novo===r1.h&&r1.futuro===r1.h&&r1.exp==='','item novo e agendado para hoje contam; expirando não');
  ok(r1.n===3,'naFilaHoje conta 3, não os 300 velhos ('+r1.n+')');
  // (2) dois cliques ao mesmo tempo: o 2º é recusado na hora
  const r2=await pg.evaluate(async()=>{ const T=window.__t; T.FM.fila={}; T.FM.loteAnd=0;
    const p1=T.loteUazapi([],function(){ return {}; },'CORONEL','reconq',{}); /* o 1º clique ainda está lendo a fila */
    const q2=T.loteUazapi([],function(){ return {}; },'CORONEL','reconq',{}), q3=T.loteUazapi([],function(){ return {}; },'CORONEL','',{auto:'2026-12-29'});
    const trava=T.FM.loteAnd>0; const p2=await q2, p3=await q3; await p1; return {p2,p3,trava,depois:T.FM.loteAnd}; });
  console.log(JSON.stringify(r2));
  ok(r2.trava&&r2.p2&&r2.p2.erro==='ocupado','2º clique com envio em andamento é recusado');
  ok(r2.p3&&r2.p3.tentar===true,'automático com envio em andamento tenta de novo depois');
  ok(r2.depois===0,'a trava solta quando o envio termina');
  const r2b=await pg.evaluate(async()=>{ const T=window.__t; T.FM.loteAnd=0; try{ await T.loteUazapi(null,null,'CORONEL','',{}); }catch(e){} return T.FM.loteAnd; });
  ok(r2b===0,'a trava solta também quando o envio dá erro');
  // (3) verificar grava contatos_ult e checarRemoto passa a ver
  const r3=await pg.evaluate(async()=>{ const T=window.__t, P=window.__pt, c=window.__cesta.model.lista.find(x=>x.loja==='CORONEL'&&x.codigo); if(!c) return {semCli:true};
    const em=new Date(Date.now()-40*60e3).toISOString(); const antes=await T.checarRemoto(c);
    await T.filaVerifMarcar({chave:c.chave,envio:{em:em,pc:'pc_x'},extra:{}}); const depois=await T.checarRemoto(c);
    const c2=window.__cesta.model.lista.find(x=>x.loja==='CORONEL'&&x.codigo&&x.chave!==c.chave); await T.filaVerifMarcar({chave:c2.chave,envio:{em:em},extra:{semTrava:true}}); const promo=await T.checarRemoto(c2);
    await T.filaVerifSoltar({chave:c.chave,envio:{em:em}}); const solto=await T.checarRemoto(c);
    return {antes,depois,em,promo,solto,ks:P.chavesContato(c)}; });
  console.log(JSON.stringify(r3).slice(0,400));
  ok(!r3.semCli&&!r3.antes,'cliente sem contato antes');
  ok(r3.depois&&r3.depois.em===r3.em&&r3.depois.canal==='verificar','depois do "verificar", a saída da fila vê o envio (contatos_ult)');
  ok(!r3.solto,'Reenviar (a loja conferiu que não chegou) tira o carimbo e o reenvio sai');
  ok(!r3.promo,'promoção (semTrava) interrompida não trava o cliente');
  ok(!JSON.stringify(F.db).includes('"contatos":'),'não cria registro em contatos (só o carimbo)');
  // (4) homônimas: carimbo da chave de nome de outro código não conta; sem dono continua contando
  const r4=await pg.evaluate(async()=>{ const T=window.__t, P=window.__pt, c=window.__cesta.model.lista.find(x=>x.loja==='BINGEN'&&x.codigo); const ks=P.chavesContato(c), kN=ks.find(k=>/^N_/.test(k)), em=new Date(Date.now()-60e3).toISOString();
    const fb=(m,pth,b)=>fetch('https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com/cesta_rei_do_gado/teste/'+pth+'.json',{method:m,body:b?JSON.stringify(b):undefined}).then(r=>r.json());
    await fb('PUT','contatos_ult/'+kN,{em,por:'',canal:'cesta',o:'000000999'}); const outro=await T.checarRemoto(c);
    await fb('PUT','contatos_ult/'+kN,{em,por:'',canal:'cesta',o:c.codigo}); const meu=await T.checarRemoto(c);
    await fb('PUT','contatos_ult/'+kN,{em,por:'',canal:'cesta'}); const velho=await T.checarRemoto(c);
    return {outro,meu:!!meu,velho:!!velho,kN,unit:T.ctUltDeOutro(kN,{o:'x'},ks),unitC:T.ctUltDeOutro(ks[0],{o:'x'},ks)}; });
  console.log(JSON.stringify(r4));
  ok(r4.kN&&!r4.outro,'homônima (carimbo de nome com outro código) não barra');
  ok(r4.meu&&r4.velho,'carimbo de nome do próprio código ou sem dono barra');
  ok(r4.unit===true&&r4.unitC===false,'só a chave de nome (N_) é ignorada; a de código (C_) sempre conta');
  // (5) v5.26.6: dois computadores clicando a mesma campanha sem trava ao mesmo tempo = um item por cliente (id fixo R_, criado só se não existe)
  { const D=await B.abrir(br,{agora:'2026-12-29T10:30',F}); const go=p=>p.evaluate(async()=>{ const T=window.__t, cs=window.__cesta.model.lista.filter(c=>c.loja==='CORONEL'&&c.celular).slice(0,4);
      const fn=c=>({mensagem:'Bom dia, '+c.nome.split(' ')[0]+'! Temos uma condição especial para você hoje. Posso te ajudar com algo?',semTrava:true,campanha:'lista:x',situacao:'campanha'}); T.FM.fila={}; T.FM.feita={};
      return await T.loteUazapi(cs,fn,'CORONEL','lista:x')||null; });
    const fila=()=>(((F.db.cesta_rei_do_gado||{}).teste||{}).fila||{}).CORONEL||{}; Object.keys(fila()).forEach(k=>delete fila()[k]);
    const [a,b]=await Promise.all([go(pg),go(D.pg)]); const ids=Object.keys(fila()).filter(k=>/^R_/.test(k));
    console.log(JSON.stringify({a,b,ids}));
    ok(a&&b&&a.n===4&&b.n===4&&ids.length===4,'dois computadores ao mesmo tempo: 4 itens na fila, não 8 ('+ids.length+')');
    ok(ids.every(k=>/^R_2026-12-29_lista:x_COD:/.test(k)),'id fixo por dia, campanha e cliente');
    // já enviada hoje: o 2º clique (mais tarde) não manda de novo
    const ff=((F.db.cesta_rei_do_gado.teste.fila_feita=F.db.cesta_rei_do_gado.teste.fila_feita||{}).CORONEL=F.db.cesta_rei_do_gado.teste.fila_feita.CORONEL||{}); ff['2026-12-29']=ff['2026-12-29']||{}; ids.forEach(k=>{ ff['2026-12-29'][k]=Object.assign({},fila()[k],{st:'enviado'}); delete fila()[k]; });
    const c2=await pg.evaluate(async()=>{ const T=window.__t, cs=window.__cesta.model.lista.filter(c=>c.loja==='CORONEL'&&c.celular).slice(0,4);
      const fn=c=>({mensagem:'Bom dia, '+c.nome.split(' ')[0]+'! Temos uma condição especial para você hoje. Posso te ajudar com algo?',semTrava:true,campanha:'lista:x',situacao:'campanha'}); T.FM.fila={}; T.FM.feita={CORONEL:await (await fetch('https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com/cesta_rei_do_gado/teste/fila_feita/CORONEL/2026-12-29.json')).json()};
      return await T.loteUazapi(cs,fn,'CORONEL','lista:x')||null; });
    console.log(JSON.stringify(c2));
    ok(c2&&c2.n===0&&/já recebeu esta campanha hoje/.test(c2.fora||'')&&!Object.keys(fila()).length,'campanha já enviada hoje: o 2º clique não manda de novo');
    // pulada hoje (revisor, cancelada): pode mandar de novo, com id novo
    Object.keys(ff['2026-12-29']).forEach(k=>{ ff['2026-12-29'][k].st='pulado'; });
    const c3=await pg.evaluate(async()=>{ const T=window.__t, cs=window.__cesta.model.lista.filter(c=>c.loja==='CORONEL'&&c.celular).slice(0,4);
      const fn=c=>({mensagem:'Bom dia, '+c.nome.split(' ')[0]+'! Temos uma condição especial para você hoje. Posso te ajudar com algo?',semTrava:true,campanha:'lista:x',situacao:'campanha'}); T.FM.fila={}; T.FM.feita={CORONEL:await (await fetch('https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com/cesta_rei_do_gado/teste/fila_feita/CORONEL/2026-12-29.json')).json()};
      return await T.loteUazapi(cs,fn,'CORONEL','lista:x')||null; });
    const novos=Object.keys(fila()); console.log(JSON.stringify({c3,novos}));
    ok(c3&&c3.n===4&&novos.length===4&&novos.every(k=>!/^R_/.test(k)),'campanha pulada hoje pode ir de novo (id novo, sem regravar o histórico)');
    await D.ctx.close(); }
  const src=require('fs').readFileSync(require('path').join(__dirname,'../../cesta-teste/index.html'),'utf8');
  ok(/\(\/\^R_\/\.test\(id\)&&f&&f\.st==='enviado'\)/.test(src),'saída da fila conta o próprio R_ já enviado');
  ok(/m\+' — confira no WhatsApp antes de reenviar'\)\) await filaVerifMarcar\(it\)/.test(src),'erro sem resposta clara também carimba');
  ok(/acao==='reenviar'\)\{ await filaVerifSoltar\(f\)/.test(src),'botão Reenviar chama filaVerifSoltar');
  ok(/'verificar','o envio foi interrompido[^;]*\)\) await filaVerifMarcar\(x\)/.test(src),'processarFila chama filaVerifMarcar ao marcar verificar');
  ok(/naFila=Object\.keys\(fL\)\.filter\(function\(k\)\{ return filaDiaConta\(fL\[k\]\)===dT; \}\)/.test(src),'o limite do lote usa filaDiaConta');
  ok(errs.length===0,'sem erros na página ('+errs.slice(0,2).join(' | ')+')');
  console.log('\nTRAVAS DE 29/12: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
