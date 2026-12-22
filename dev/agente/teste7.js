// v5.25.5 (22/12/2026): com o agente novo ligado, as abas antigas (Hoje, Sugestões, Recompra, ficha) não podem mandar o texto fixo.
// Caso real: Bingen 22/12, 7× "Passando para desejar uma excelente terça-feira! Tudo certo com você?" (banco fixo v50, trazer de volta).
// Uso: NODE_PATH=$(npm root -g) node dev/agente/teste7.js
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
const SCRIPT=/script\.google\.com\/macros/;
const UAZ='https://uaz.teste.local';
async function comEnvio(pg,ctx,lojas){ await ctx.route(UAZ+'/**',r=>/\/sse/.test(r.request().url())?r.abort():r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({instance:{status:'connected'},status:{connected:true,loggedIn:true}})}));
  await pg.evaluate(a=>{ const inst={}; a.l.forEach(l=>inst[l]={url:a.u,token:'t',ativo:true}); localStorage.setItem('cesta_uazapi',JSON.stringify({inst:inst,intMin:5,intMax:5})); },{l:lojas,u:UAZ}); }
(async()=>{ const br=await B.chromium.launch();
  const {pg,ctx,F,errs}=await B.abrir(br,{agora:'2026-12-22T10:30'}); console.log('== terça 22/12 10h30');
  const USOS=['o almoço desta semana','o jantar desta semana','as refeições desta semana'], vez={};
  const fala=(nm,mp,obj)=>{ const i=vez[nm]=(vez[nm]||0)+1, u=USOS[i%3];
    if(obj==='voltar') return ['Faz um tempo que você não leva '+nm+'. Aconteceu alguma coisa?','Notamos que você não tem comprado '+nm+'. Teve algum motivo?'][i%2];
    return mp?'Para '+u+', '+nm+' está por '+mp+'. Vai querer?':'Para '+u+', vai querer '+nm+'?'; };
  await ctx.route(SCRIPT,async r=>{ const b=JSON.parse(r.request().postData()||'{}'); let out;
    if(b.acao==='status') out={ok:true,chave:true,uso:0,limite:100};
    else { const tx={}; (b.itens||[]).forEach(f=>{ const p=(f.produtos||[])[0]||{}; tx[f.id]=fala((p.artigo?p.artigo+' ':'')+(p.nome||'produto'),p.marcaPreco,f.objetivo||f.obj); });
      out={ok:true,v:b.acao==='redigir2'?2:undefined,textos:tx,barrados:{},uso:1,limite:100,modelo:'claude-opus-5-5'}; }
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(out)}); });
  const prep=async(v2)=>pg.evaluate(v2=>{ const A=window.__ag, P=window.__pt; P.S.cfg.redator={ligado:true,v2:v2?{lojas:{CORONEL:true}}:null}; localStorage.setItem('cesta_rd_info',JSON.stringify({chave:true,em:Date.now()})); A.RD.info=null; A.RD.pausa=null; A.RD.d={}; A.RD.pend={}; A.RD.lido=A.RD.dia; A.AG.velho=0; A.AG.PARECIDA_LOTE=1.01; P.S._gv=(P.S._gv||0)+1; (P.S.model.lista||[]).forEach(c=>{ delete c._rdM; delete c._sgA; delete c._sgP; }); },v2);
  const aba=()=>pg.evaluate(()=>{ const P=window.__pt, X=window.__fx, out=[]; P.S.model.lista.forEach(c=>{ if(c.loja!=='CORONEL'||out.length>=12) return; let sg; try{ sg=X.sgAba(c); }catch(e){ return; } if(!sg||!sg.mensagem||sg.semTema||!sg.modoLinha) return; out.push({ch:c.chave,nome:c.nome,obj:sg.objetivo,linha:sg.linha,red:sg.redator||'',sem:X.agSemIA(c,sg),msg:sg.mensagem}); }); return out; });
  // 1. agente novo DESLIGADO: abas como antes (sem marca de redator, sem trava nova)
  await prep(false); let a0=await aba(); ok(a0.length>=4,'clientes com mensagem nas abas: '+a0.length);
  ok(a0.every(x=>!x.sem),'desligado: a trava nova não age ('+a0.filter(x=>x.sem).length+')');
  // 2. LIGADO sem texto da IA: abas marcam fixo e a trava segura
  await prep(true); let a1=await aba(); ok(a1.length===a0.length,'mesmos clientes com o agente ligado ('+a1.length+'/'+a0.length+')');
  ok(a1.every(x=>x.red==='fixo'&&x.sem),'ligado sem IA: todos fixo e travados ('+JSON.stringify(a1.filter(x=>!(x.red==='fixo'&&x.sem)).map(x=>[x.nome,x.red,x.sem]))+')');
  // lote pela tela (Recompra/Hoje "enviar marcados") com essas mensagens: ninguém entra na fila
  const lote=await pg.evaluate(async chs=>{ const P=window.__pt, X=window.__fx; const L=P.S.model.lista.filter(c=>chs.indexOf(c.chave)>=0); const antes=JSON.stringify((P.FM.fila||{}).CORONEL||{}).length; let r=null, err='';
    try{ r=await P.loteUazapi(L,c=>X.sgAba(c),'CORONEL','',{seco:true}); }catch(e){ err=e.message; } return {r:r,q:Object.keys(X.AGP.q).length,err:err,fila:Object.keys((P.FM.fila||{}).CORONEL||{}).length}; },a1.map(x=>x.ch));
  ok(!lote.fila,'lote com texto fixo não entra na fila ('+JSON.stringify(lote)+')');
  // envio 1 a 1 com texto fixo: recusado e pede o texto à IA
  const um=await pg.evaluate(async ch=>{ const P=window.__pt, X=window.__fx; const c=P.S.model.lista.filter(y=>y.chave===ch)[0], sg=X.sgAba(c); window.alert=()=>{}; return await X.enviarUazapi(c,sg.mensagem,sg,'',{}); },a1[0].ch);
  ok(um===false,'1 a 1 com texto fixo recusado ('+um+')');
  ok(lote.q===0,'"Todas as lojas" não pede texto à IA (só lê): '+lote.q);
  const lote2=await pg.evaluate(async chs=>{ const P=window.__pt, X=window.__fx; P.S.loja='CORONEL'; const L=P.S.model.lista.filter(c=>chs.indexOf(c.chave)>=0); const r=await P.loteUazapi(L,c=>X.sgAba(c),'CORONEL','',{seco:true}); return {r:r,q:Object.keys(X.AGP.q).length}; },a1.map(x=>x.ch));
  ok(lote2.q>=Math.min(12,a1.length)&&lote2.r&&lote2.r.n===0,'na loja: fora e pede à IA ('+JSON.stringify(lote2)+')');
  const casos=await pg.evaluate(ch=>{ const P=window.__pt, X=window.__fx; const c=P.S.model.lista.filter(y=>y.chave===ch)[0], sg=X.sgAba(c);
    return {editado:X.agSemIA(c,Object.assign({},sg,{editadoEquipe:true})), kit:X.agSemIA(c,Object.assign({},sg,{kit:'k1'})), camp:X.agSemIA(c,Object.assign({},sg,{modoLinha:false,campanha:'camp:C1',auto:true})), outraLoja:X.agSemIA(c,Object.assign({},sg,{loja:'BINGEN'})), ia:X.agSemIA(c,Object.assign({},sg,{redator:'ia'}))}; },a1[0].ch);
  ok(!casos.editado&&!casos.kit&&!casos.outraLoja&&!casos.ia&&casos.camp,'editado, kit, loja sem o agente e texto da IA passam; campanha automática por linha trava ('+JSON.stringify(casos)+')');
  // 3. depois que a IA escreve (pedido pelo 1 a 1 + lote), a aba mostra o texto da IA e libera
  for(let i=0;i<30;i++){ await pg.clock.runFor(1000); await new Promise(r=>setTimeout(r,80)); }
  await pg.evaluate(()=>{ const P=window.__pt; P.S._gv++; P.S.model.lista.forEach(c=>{ delete c._sgA; delete c._sgP; delete c._rdM; }); });
  let a2=await aba(); const comIA=a2.filter(x=>x.red==='ia');
  ok(comIA.length>=Math.min(3,a2.length),'IA escreveu para quem ficou sem texto ('+comIA.length+' de '+a2.length+'): '+JSON.stringify(a2.filter(x=>x.red!=='ia').map(x=>[x.nome,x.obj,x.red])).slice(0,300));
  ok(comIA.every(x=>!x.sem),'com texto da IA: liberado');
  ok(a2.every(x=>!/excelente|Passando para desejar/i.test(x.msg)||x.sem),'nenhum "Passando para desejar" liberado');
  ok(!errs.length,'sem erro na página: '+errs.slice(0,3).join(' | '));
  // 4. saída da fila: texto fixo que já estava na fila (ou veio de computador antigo, sem marca) não sai; o da IA segue
  { const F=B.fakeFb(); const o=await B.abrir(br,{agora:'2026-12-22T10:40',F}); const pg2=o.pg; console.log('== saída da fila (terça 10h40)'); await comEnvio(pg2,o.ctx,['CORONEL']);
    const its=await pg2.evaluate(()=>{ const P=window.__pt, X=window.__fx; P.S.cfg.redator={ligado:true,v2:{lojas:{CORONEL:true}}}; P.S._gv++; const out=[]; P.S.model.lista.forEach(c=>{ if(c.loja!=='CORONEL'||out.length>=3) return; delete c._sgA; let sg; try{ sg=X.sgAba(c); }catch(e){ return; } if(!sg||!sg.mensagem||sg.semTema||!sg.modoLinha) return; const o={}; Object.keys(sg).forEach(k=>{ if(k!=='cesta'&&typeof sg[k]!=='function') o[k]=sg[k]; }); const g=JSON.parse(JSON.stringify(o)); const i=out.length; if(i===1) delete g.redator; if(i===2) g.redator='ia';
      out.push({id:'0t'+i,it:{st:'aguardando',ctx:'hoje',chave:c.chave,nome:c.nome,numero:('55'+String(c.celular).replace(/\D/g,'')),msg:P.textoFinal(sg.mensagem,sg),tipo:'uazapi-lote',sg:g,extra:{redator:i===2?'ia':(i===0?'fixo':'')},criado:new Date().toISOString(),por:'pc'}}); }); return out; });
    const t=F.db.cesta_rei_do_gado=F.db.cesta_rei_do_gado||{}; t.teste=t.teste||{}; t.teste.fila={CORONEL:{}}; its.forEach(x=>t.teste.fila.CORONEL[x.id]=x.it);
    await pg2.evaluate(async()=>{ const P=window.__pt; P.S.perfisOk=true; await P.processarFila('CORONEL'); }).catch(e=>console.log('proc',e.message)); for(let i=0;i<30;i++){ await pg2.clock.runFor(3000); if(!Object.keys((t.teste.fila||{}).CORONEL||{}).length) break; }
    const fe=((t.teste.fila_feita||{}).CORONEL||{})['2026-12-22']||{};
    ok(its.length===3,'itens de teste na fila: '+its.length);
    ok((fe['0t0']||{}).st==='pulado'&&/texto fixo/.test(fe['0t0'].info||''),'fixo marcado: pulado ('+JSON.stringify(fe['0t0']&&[fe['0t0'].st,fe['0t0'].info])+')');
    ok((fe['0t1']||{}).st==='pulado'&&/texto fixo/.test(fe['0t1'].info||''),'computador antigo sem marca: pulado ('+JSON.stringify(fe['0t1']&&[fe['0t1'].st,fe['0t1'].info])+')');
    ok(!/texto fixo/.test((fe['0t2']||{}).info||'')&&(fe['0t2']||(t.teste.fila.CORONEL||{})['0t2']),'texto da IA não é pulado por "texto fixo" ('+JSON.stringify(fe['0t2']&&[fe['0t2'].st,fe['0t2'].info])+')');
    ok(!o.errs.length,'fila sem erro na página: '+o.errs.slice(0,3).join(' | ')); }
  console.log('\nTRAVA DO TEXTO FIXO NAS ABAS: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })().catch(e=>{ console.error(e); process.exit(1); });
