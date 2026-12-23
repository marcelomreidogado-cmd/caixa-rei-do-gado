// v5.25.6: o automático pede de novo NA HORA o texto que a Cesta recusou (igual/parecido com outro cliente), antes de montar.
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
  // modo 'igual' na 1ª chamada (mesmo texto por produto); na 2ª, cada cliente com outro jeito
  modo='igual'; chamadas.length=0; await prep(true);
  const r=pg.evaluate(async()=>{ const A=window.__ag, P=window.__pt, T=window.__t, m=P.S.model, its=[];
      m.lista.forEach(c=>{ if(c.loja!=='CORONEL'||its.length>=30) return; let sg; try{ sg=P.sgPronta(c,'pronta:dia:repor'); }catch(e){ return; } if(!sg||!sg.mensagem||sg.semTema) return; if(!A.rdProdutos(c,sg,'repor').length) return; if(A.rdComparacao(c)||!P.podeSair(c,sg,'pronta:dia:repor',{}).ok) return; its.push({c,sg,linha:'dia',obj:'repor'}); });
      await A.rdGerar(its); const c1=T.aeCoberturaIA(its); /* 2ª chamada ainda igual; só a 3ª escreve diferente */
      const ateR=Date.now()+5*60e3; let cob=c1, voltas=0; let c2=null; for(let rr=0;rr<2&&cob&&cob.pode>0&&cob.ok<cob.alvo&&Date.now()<ateR;rr++){ if(rr===1){ c2=cob; window.__modo2=1; while(!window.__ok2) await new Promise(z=>setTimeout(z,200)); } const nG=await A.rdGerar(its,{ate:ateR}); cob=T.aeCoberturaIA(its); voltas++; if(!nG) break; }
      const txts=its.map(x=>(A.RD.d[A.rdChave(x.c,'dia','repor')]||{}).t).filter(Boolean); const lim=its.map(x=>A.RD.d[A.rdChave(x.c,'dia','repor')]).filter(e=>e&&e.lim===3).length; return {c1,c2,lim,cob,voltas,n:its.length,dif:new Set(txts).size,tot:txts.length}; });
  let out; for(let i=0;i<120;i++){ if(modo==='igual'&&await pg.evaluate(()=>!!window.__modo2)){ modo='bom'; await pg.evaluate(()=>{ window.__ok2=1; }); } await pg.clock.runFor(1000); await new Promise(r=>setTimeout(r,60)); out=await Promise.race([r,new Promise(z=>setTimeout(()=>z(0),30))]); if(out) break; }
  console.log(JSON.stringify(out));
  ok(out&&out.c1.ok<out.c1.alvo&&out.c1.pode>0,'1ª passada: textos iguais entre clientes ficam sem texto ('+(out&&JSON.stringify(out.c1))+')');
  ok(out&&out.c2&&out.c2.ok<out.c2.alvo&&out.c2.pode>0,'2ª vez ainda igual: continua podendo pedir (3ª tentativa) ('+(out&&JSON.stringify(out.c2))+')');
  ok(out&&out.voltas===2&&out.cob.ok===out.cob.alvo,'depois de pedir de novo na hora: todos com texto da IA ('+(out&&JSON.stringify(out.cob))+')');
  ok(out&&out.dif===out.tot,'nenhum texto igual entre clientes ('+(out&&out.dif)+' de '+(out&&out.tot)+')');
  // o código do automático tem o laço
  const src=require('fs').readFileSync(require('path').join(__dirname,'../../cesta/index.html'),'utf8'); ok(/cobIA=aeCoberturaIA\(itR\); \/\* v5\.25\.6[^]*?for\(var rr=0;rr<2&&cobIA&&cobIA\.pode>0/.test(src),'aeMontar pede de novo antes de montar (produção)');
  ok(errs.length===0,'sem erros na página ('+errs.slice(0,2).join(' | ')+')');
  console.log('\n3ª TENTATIVA PARA TEXTO IGUAL: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
