// Teste do redator novo na Cesta (etapa 2): script do Google falso, que responde como a IA responderia (certo e errado de propósito).
// Uso: NODE_PATH=$(npm root -g) node dev/agente/teste2.js
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
const SCRIPT=/script\.google\.com\/macros/;
(async()=>{ const br=await B.chromium.launch();
  const {pg,ctx,F,errs}=await B.abrir(br,{agora:'2026-12-16T10:30'}); console.log('== quarta 16/12 10h30');
  const chamadas=[]; let modo='bom', velho=false;
  /* a IA de mentira escreve de um jeito diferente para cada cliente do mesmo produto (18/12: texto igual entre clientes do lote é pedido de novo) */
  const USOS=['o almoço desta semana','o jantar desta semana','as refeições desta semana','o almoço e o jantar desta semana'], vez={};
  const fala=(nm,mp)=>{ const i=vez[nm]=(vez[nm]||0)+1, u=USOS[i%4], j=Math.floor(i/4)%3, N=nm.charAt(0).toUpperCase()+nm.slice(1);
    if(!mp) return j===0?'Vai querer '+nm+' para '+u+'?':j===1?'Para '+u+', vai querer '+nm+'?':'Temos '+nm+' para '+u+'. Vai querer?';
    return j===0?N+' está '+(mp?'por ':'')+mp+'. Vai querer para '+u+'?':j===1?'Para '+u+', '+nm+' está '+(mp?'por ':'')+mp+'. Vai querer?':'Temos '+nm+', que está '+(mp?'por ':'')+mp+'. Posso anotar o seu pedido para '+u+'?'; };
  await ctx.route(SCRIPT,async r=>{ const b=JSON.parse(r.request().postData()||'{}'); chamadas.push(b); let out;
    if(b.acao==='status') out={ok:true,chave:true,uso:0,limite:100};
    else if(b.acao==='redigir2'&&velho) out={erro:'ação desconhecida'};
    else { const tx={}; (b.itens||[]).forEach((f,i)=>{ const p=(f.produtos||[])[0]||{}, nm=p.nome||'produto';
        tx[f.id]= modo==='valor'?'O '+nm+' está R$ 50,00 o quilo. Vai querer?' : modo==='marca'?'O '+nm+' está com [desconto] hoje. Vai querer?' : modo==='dia'?'Quinta pede '+nm+'. Vai querer?' : modo==='dois'?'O '+nm+' e '+(((f.produtos||[])[1]||{}).nome||'a alcatra em bife')+' estão por [preço]. Vai querer?' : modo==='inicio'?'[hoje] pede '+nm+'.'+(p.marcaPreco?' Está '+p.marcaPreco+'.':'')+' Vai querer para o almoço desta semana?' : modo==='marcaVelha'?'Vai querer '+nm+' [neste dia]?' : modo==='preco2'?'Vai querer '+nm+'? Está [preço 2].'
          : b.acao==='redigir2'&&modo!=='igual'?fala(nm,p.marcaPreco) : b.acao==='redigir2'?(p.marcaPreco?nm.charAt(0).toUpperCase()+nm.slice(1)+' está por '+p.marcaPreco+'. Vai querer para o almoço desta semana?':'Vai querer '+nm+' para o almoço desta semana?') : 'Vai precisar de '+nm+' essa semana?'; });
      out={ok:true,v:b.acao==='redigir2'?2:undefined,textos:tx,barrados:{},uso:1,limite:100,modelo:b.acao==='redigir2'?'claude-opus-5-5':'claude-haiku-5-5'}; }
    r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(out)}); });
  const limpaRed=o=>{ if(!o||typeof o!=='object') return; Object.keys(o).forEach(k=>{ if(k==='redacao') delete o[k]; else limpaRed(o[k]); }); };
  const prep=async(v2)=>{ limpaRed(F.db); return pg.evaluate(v2=>{ const A=window.__ag, P=window.__pt; P.S.cfg.redator={ligado:true,v2:v2?{lojas:{CORONEL:true}}:null}; localStorage.setItem('cesta_rd_info',JSON.stringify({chave:true,em:Date.now()})); A.RD.info=null; A.RD.pausa=null; A.RD.d={}; A.RD.pend={}; A.RD.lido=A.RD.dia; A.AG.velho=0; A.AG.PARECIDA_LOTE=window.__parLote||1.01; P.S._gv=(P.S._gv||0)+1; (P.S.model.lista||[]).forEach(c=>{ delete c._rdM; }); },v2); };
  const gerar=async(n)=>{ const p=pg.evaluate(async n=>{ const A=window.__ag, P=window.__pt, m=P.S.model, out={itens:[],semMsg:0};
      const its=[]; m.lista.forEach(c=>{ if(c.loja!=='CORONEL'||its.length>=n) return; let sg; try{ sg=P.sgPronta(c,'pronta:dia:repor'); }catch(e){ return; } if(!sg||!sg.mensagem||sg.semTema){ out.semMsg++; return; } if(!A.rdProdutos(c,sg,'repor').length) return; if(A.rdComparacao(c)||!P.podeSair(c,sg,'pronta:dia:repor',{}).ok) return; /* grupo de comparação (10% no fixo) e grupo de controle ficam fora da prova */ its.push({c:c,sg:sg,linha:'dia',obj:'repor'}); });
      out.feitos=await A.rdGerar(its); P.S._gv++; out.itens=its.map(x=>{ const s2=P.sgPronta(x.c,'pronta:dia:repor'), e=A.RD.d[A.rdChave(x.c,'dia','repor')]||{}; const ps=P.podeSair(x.c,s2,'pronta:dia:repor',{}); return {nome:x.c.nome,chave:x.c.chave,red:s2.redator,bar:s2.redBarrado||'',ab:s2.abordagem||'',msg:P.textoFinal(s2.mensagem,s2),ok:ps.ok,mot:ps.ok?'':ps.tipo+': '+ps.motivo,cache:e.t||e.x||'',preco:(A.agPreco(A.rdProdutos(x.c,x.sg,'repor')[0],'CORONEL')||{}).txt||''}; }); out.pausa=A.RD.pausa&&A.RD.pausa.motivo||''; out.erro=A.RD.erro||''; return out; },n);
    for(let i=0;i<40;i++){ await pg.clock.runFor(1000); await new Promise(r=>setTimeout(r,60)); if(await Promise.race([p.then(()=>1),new Promise(r=>setTimeout(()=>r(0),30))])) break; } return p; };
  // 1. desligado (como nas lojas hoje): continua o redator antigo
  await prep(false); let g=await gerar(8); let c0=chamadas.filter(x=>x.acao!=='status');
  ok(g.itens.length>=5,'clientes para a prova: '+g.itens.length+' (feitos '+g.feitos+', pausa "'+g.pausa+'")'); ok(c0.length&&c0.every(x=>x.acao==='redigir')&&c0[0].itens.every(f=>f.v===undefined&&!f.abordagemTxt),'desligado: ação redigir e ficha antiga (nada muda nas lojas)');
  ok(g.itens.every(x=>x.red==='ia'&&x.ok),'desligado: texto da IA antiga aplicado como antes ('+JSON.stringify(g.itens.filter(x=>x.red!=='ia'||!x.ok).map(x=>[x.nome,x.red,x.bar,x.mot,x.cache])).slice(0,500)+')');
  // 2. ligado na Coronel
  chamadas.length=0; await prep(true); g=await gerar(40); c0=chamadas.filter(x=>x.acao!=='status'); const fs0=[].concat(...c0.map(x=>x.itens));
  ok(c0.length&&c0.every(x=>x.acao==='redigir2'),'ligado: ação redigir2'); ok(fs0.every(f=>f.v===2&&f.abordagemTxt&&f.comeco&&f.fecho&&f.perfil),'ficha nova com abordagem, começo e perfil ('+JSON.stringify(fs0[0]).slice(0,300)+')');
  ok(!/R\$|\d{2}[.,]\d{2}/.test(JSON.stringify(fs0)),'nenhum valor em reais vai para a IA'); ok(fs0.some(f=>f.produtos[0]&&f.produtos[0].marcaPreco==='[preço]'),'produto com preço confiável leva a marca [preço]');
  const comP=g.itens.filter(x=>x.preco), ia=g.itens.filter(x=>x.red==='ia');
  ok(ia.length===g.itens.length&&g.itens.every(x=>x.ok),'ligado: '+ia.length+' de '+g.itens.length+' escritas pela IA e liberadas pela porta ('+g.itens.filter(x=>!x.ok||x.red!=='ia').slice(0,2).map(x=>x.bar+' '+x.mot+' | '+x.cache).join(' || ')+')');
  ok(comP.length>=3&&comP.every(x=>x.msg.indexOf(x.preco)>=0||/^ag:(dupla|completo)\//.test(x.ab)),'o preço escrito é o do relatório, posto pelo sistema ('+(comP[0]||{}).msg+')'); ok(g.itens.every(x=>!/quarta|\[|ZZ/.test(x.msg)),'a mensagem não cita o dia da semana (18/12) e nenhuma marca sobra no texto');
  ok(g.itens.every(x=>/^ag:[a-z]+\/[a-z]+@[a-z]+$/.test(x.ab)),'abordagem gravada no envio para o aprendizado ('+g.itens[0].ab+')');
  const abs=new Set(fs0.map(f=>f.abordagem)), cms=new Set(fs0.map(f=>f.comeco)), maxAb=Math.max(...[...abs].map(a=>fs0.filter(f=>f.abordagem===a).length));
  const usos=new Set(fs0.map(f=>f.uso).filter(Boolean)); ok(abs.size>=3&&usos.size>=3&&maxAb<=fs0.length*0.6,'variedade por construção: '+abs.size+' abordagens e '+usos.size+' usos na semana em '+fs0.length+' clientes (a mais usada: '+maxAb+')');
  const det=await pg.evaluate(()=>{ const A=window.__ag, P=window.__pt, c=P.S.model.lista.filter(x=>x.loja==='CORONEL')[3], sg=P.sgPronta(c,'pronta:dia:repor'); return [A.agAbId(c,sg,'dia','repor'),A.agAbId(c,sg,'dia','repor')]; }); ok(det[0]===det[1],'a abordagem do cliente é sempre a mesma na semana (não depende de sorte)');
  // 3. a IA escreve fato por conta própria = volta para o texto fixo
  for(const [md,nome] of [['valor','valor em reais escrito pela IA'],['marca','marca inventada'],['dia','dia da semana escrito pela IA (errado)'],['preco2','preço de produto que não foi citado']]){ modo=md; await prep(true); g=await gerar(6); ok(g.itens.length>=4&&g.itens.every(x=>x.red==='fixo'&&!/R\$ 50|\[|quinta/i.test(x.msg)),nome+': não passa, o cliente fica com o texto fixo ('+(g.itens[0]||{}).bar+')'); }
  modo='bom';
  // 3a. texto igual entre clientes do mesmo lote (coordenação 18/12): o segundo é pedido de novo uma vez, com outro jeito de escrever
  modo='igual'; chamadas.length=0; await prep(true); g=await gerar(40); const ig1=g.itens.filter(x=>x.red==='ia'), igF=g.itens.filter(x=>/texto igual/.test(x.bar)); const cps=new Set(ig1.map(x=>x.cache));
  ok(igF.length>=3&&cps.size===ig1.length,'texto igual no lote: só o primeiro de cada texto sai, '+igF.length+' são pedidos de novo ('+ig1.length+' saem, '+cps.size+' textos diferentes)');
  const f1=[].concat(...chamadas.filter(x=>x.acao==='redigir2').map(x=>x.itens)); chamadas.length=0; g=await gerar(40); const f2=[].concat(...chamadas.filter(x=>x.acao==='redigir2').map(x=>x.itens));
  const mud=f2.filter(f=>{ const a=f1.find(q=>q.id===f.id); return a&&a.abordagem!==f.abordagem; }).length;
  ok(f2.length===igF.length&&f2.every(f=>/texto igual/.test(f.evitar||''))&&mud>=Math.ceil(f2.length*0.6),'na 2ª vez a ficha avisa do texto igual e '+mud+' de '+f2.length+' vão com outro molde');
  const igS=g.itens.filter(x=>x.red==='ia').map(x=>x.cache); ok(new Set(igS).size===igS.length,'19/12: texto igual nunca sai, nem na 2ª vez ('+igS.length+' saem, '+new Set(igS).size+' diferentes)');
  // 3b. 19/12: texto quase igual (mesmo molde, só muda o produto ou o uso) entre clientes do mesmo lote também é pedido de novo uma vez
  modo='bom'; await pg.evaluate(()=>{ window.__parLote=0.7; }); chamadas.length=0; await prep(true); g=await gerar(40); const pF=g.itens.filter(x=>/parecido/.test(x.bar||'')), pI=g.itens.filter(x=>x.red==='ia');
  ok(pF.length>=1&&pI.length>=1,'texto parecido no lote: '+pF.length+' pedidos de novo, '+pI.length+' saem');
  chamadas.length=0; g=await gerar(40); const p2=[].concat(...chamadas.filter(x=>x.acao==='redigir2').map(x=>x.itens));
  ok(p2.length===pF.length&&p2.every(f=>/quase igual/.test(f.evitar||'')),'na 2ª vez a ficha avisa do texto parecido ('+p2.length+')');
  await pg.evaluate(()=>{ window.__parLote=0; });
  modo='bom';
  // 3b. achados da revisão independente
  modo='dois'; chamadas.length=0; await prep(true); g=await gerar(12); const doisP=g.itens.filter(x=>/ e /.test(x.cache||'')||x.bar);
  ok(g.itens.length>=4&&g.itens.every(x=>x.red==='fixo'&&!/R\$/.test(x.msg)),'preço com dois produtos citados: não sai (não dá para saber de qual é) ('+(g.itens[0]||{}).bar+')');
  const rep=await pg.evaluate(()=>{ const A=window.__ag, ks=Object.keys(A.RD.d).filter(k=>A.RD.d[k]&&A.RD.d[k].x); return {n:ks.length,ex:A.RD.d[ks[0]]}; });
  ok(rep.n>=4&&rep.ex.tent===1&&rep.ex.x==='vazio','texto reprovado sai do cache e pode ser pedido de novo uma vez ('+JSON.stringify(rep.ex)+')');
  const nCh=chamadas.filter(x=>x.acao==='redigir2').length; g=await gerar(12); const rep2=await pg.evaluate(()=>{ const A=window.__ag, ks=Object.keys(A.RD.d).filter(k=>A.RD.d[k]&&A.RD.d[k].x); return {n:ks.length,bar:ks.filter(k=>A.RD.d[k].x==='barrado'&&A.RD.d[k].tent===2).length}; });
  g=await gerar(12); const rep3=await pg.evaluate(()=>{ const A=window.__ag, ks=Object.keys(A.RD.d).filter(k=>A.RD.d[k]&&A.RD.d[k].x); return {n:ks.length,bar:ks.filter(k=>A.RD.d[k].x==='barrado'&&A.RD.d[k].tent===3).length}; }); /* v5.25.9: toda recusa ganha a 3ª tentativa */ const nCh2=chamadas.filter(x=>x.acao==='redigir2').length; g=await gerar(12); const nCh3=chamadas.filter(x=>x.acao==='redigir2').length;
  ok(nCh2>nCh&&rep2.bar===0&&rep3.bar===rep3.n&&nCh3===nCh2,'3ª reprovação: o cliente fica sem mensagem no dia e a IA não é paga de novo (chamadas '+nCh+' → '+nCh2+' → '+nCh3+'; barrados na 2ª '+rep2.bar+', na 3ª '+rep3.bar+' de '+rep2.n+')');
  modo='inicio'; await prep(true); g=await gerar(6); ok(g.itens.length>=4&&g.itens.every(x=>x.red!=='ia'&&!/Quarta pede/.test(x.msg)),'18/12: corpo que cita o dia com a marca [hoje] é recusado e cai no texto fixo ('+(g.itens[0]||{}).msg+' | '+(g.itens[0]||{}).bar+')');
  modo='marcaVelha'; await prep(false); g=await gerar(6); ok(g.itens.length>=4&&g.itens.every(x=>x.red==='fixo'),'redator novo desligado: marca no texto da IA antiga continua barrada, como antes ('+(g.itens[0]||{}).bar+')');
  modo='bom'; const frm=await pg.evaluate(async()=>{ const P=window.__pt; P.S.cfg.redator={ligado:true,lojas:{CORONEL:true},v2:{lojas:{CORONEL:true},pesos:{repor:{preco:5}}}}; await window.__irTab('ajustes'); await new Promise(r=>setTimeout(r,50)); const el=document.querySelector('#rdLojas'); const f=window.__ag.rdLerForm(); return {tem:!!el,f:f}; });
  for(let i=0;i<5;i++){ await pg.clock.runFor(500); }
  ok(!frm.tem||(frm.f&&frm.f.v2&&frm.f.v2.pesos.repor.preco===5),'salvar as Regras não apaga a ligação nem os pesos do redator novo ('+JSON.stringify(frm).slice(0,200)+')');
  // 4. script antigo publicado (não conhece redigir2): cai no redator antigo sem pausar
  velho=true; chamadas.length=0; await prep(true); g=await gerar(6); c0=chamadas.filter(x=>x.acao!=='status');
  ok(c0.length===2&&c0[0].acao==='redigir2'&&c0[1].acao==='redigir'&&!g.pausa&&g.itens.every(x=>x.red==='ia'),'script antigo: tenta o novo, cai no antigo e não pausa ('+c0.map(x=>x.acao).join(',')+'; pausa "'+g.pausa+'" '+JSON.stringify(g.itens.filter(x=>x.red!=='ia').map(x=>[x.nome,x.red,x.bar,x.cache])).slice(0,400)+')'); velho=false;
  // 5. preço: produto sem venda recente não leva marca
  const pr=await pg.evaluate(()=>{ const A=window.__ag, P=window.__pt, m=P.S.model, pk=Object.keys(m.produtos)[0]; return {com:A.agPreco({chave:pk},'CORONEL'),semLoja:A.agPreco({chave:pk},''),inexist:A.agPreco({chave:'zzz'},'CORONEL')}; });
  ok(pr.com&&/^R\$\s?\d+,\d\d (o kg|a unidade)$/.test(pr.com.txt)&&!pr.semLoja&&!pr.inexist,'preço só com produto e loja reais, com "o kg" ou "a unidade" ('+JSON.stringify(pr)+')');
  // 6. reconquista: frase aprendida da equipe não é mais copiada quando o redator novo está ligado
  const rq=await pg.evaluate(()=>{ const A=window.__ag, P=window.__pt, m=P.S.model; P.S.cfg.aprendidas={rq:[{t:'{vinculo}Passando para desejar uma excelente quarta-feira. E dizer que estou sentindo sua falta por aqui.',h:'h1',rqScore:5,n:9}],excl:{}};
    const cs=m.lista.filter(x=>x.loja==='CORONEL').slice(0,30), run=()=>cs.map(c=>{ try{ P.S._gv++; return A.sgReconq(c).mensagem; }catch(e){ return 'ERRO '+e.message; } });
    P.S.cfg.redator={ligado:true,v2:{lojas:{CORONEL:true}}}; const on=run(); P.S.cfg.redator={ligado:true,v2:null}; const off=run(); delete P.S.cfg.aprendidas; return {on:on.filter(t=>/excelente quarta/.test(t)).length,off:off.filter(t=>/excelente quarta/.test(t)).length,ex:on[0],erro:on.concat(off).filter(t=>/^ERRO/.test(t))[0]||''}; });
  ok(rq.on===0&&!rq.erro,'reconquista com o redator novo ligado: 0 mensagens copiando a frase da equipe (desligado: '+rq.off+' de 30) '+rq.erro);
  ok(errs.length===0,'sem erros de página: '+errs.slice(0,3).join(' | ')); await br.close();
  console.log('\nREDATOR NOVO:',OK,'ok,',FALHA.length,'falha(s)'); if(FALHA.length){ FALHA.forEach(f=>console.log(' -',f.slice(0,600))); process.exit(1); } })();
