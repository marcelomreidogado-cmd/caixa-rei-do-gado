// 5.26.9: preço de outra loja quando a loja não vendeu o código em 14 dias (29/12: 6 "repor" sem preço).
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch(); const {pg,errs}=await B.abrir(br,{agora:'2026-12-29T09:30'});
  const r=await pg.evaluate(()=>{ const A=window.__ag, T=Object.assign({},window.__pt||{},window.__t||{}), S=T.S, out={};
    const pk='ZZ_TESTE_PRECO', cod='999999'; S.model.produtos[pk]={cod:cod,produto:'HB FRANGO TESTE',unidade:'un'};
    const dd=A._pdDados(); const sv=dd.pr; const H=T.hoje(), velho=new Date(Date.parse(H+'T12:00')-20*864e5).toISOString().slice(0,10), rec=new Date(Date.parse(H+'T12:00')-3*864e5).toISOString().slice(0,10);
    const run=(pr)=>{ dd.pr=pr; try{ return A.agPreco({chave:pk,produto:S.model.produtos[pk].produto},'BINGEN'); }catch(e){ return 'erro '+e.message; } };
    const pc=(p,c,d,n)=>({p:p,c:c,d:d,n:n||c,cod:cod,un:''});
    // precoAtual pode responder antes: só vale o teste se ele não tiver preço
    out.pa=(function(){ try{ const a=T.precoAtual&&T.precoAtual(pk,'BINGEN'); return a&&a.v>0; }catch(e){ return false; } })();
    out.propria=run({['BINGEN|'+cod]:pc(9.90,3,rec)});
    out.outras=run({['BINGEN|'+cod]:pc(9.74,1,rec),['CORONEL|'+cod]:pc(9.90,3,rec,3),['CORREAS|'+cod]:pc(9.90,3,rec,5)});
    out.diverge=run({['CORONEL|'+cod]:pc(76.98,5,rec),['CORREAS|'+cod]:pc(78.90,4,rec)});
    out.velha=run({['CORONEL|'+cod]:pc(59.90,5,velho)});
    out.umaVenda=run({['CORONEL|'+cod]:pc(49.90,1,rec)});
    out.uma=run({['CORONEL|'+cod]:pc(49.90,2,rec)});
    out.nada=run({});
    dd.pr={['BINGEN|'+cod]:pc(9.74,1,rec),['CORONEL|'+cod]:pc(9.90,3,rec,3)}; out.porta=window.__pt.ptPrecosOk({itens:[{chave:pk,produto:'HB FRANGO TESTE'}]},'BINGEN');
    dd.pr=sv; delete S.model.produtos[pk]; return out; });
  console.log(JSON.stringify(r));
  if(r.pa){ console.log('  (precoAtual já dá preço para este produto; teste sem efeito)'); }
  ok(r.propria&&r.propria.v===9.9&&!r.propria.outra,'preço da própria loja continua valendo');
  ok(r.outras&&r.outras.v===9.9&&r.outras.outra===1,'loja com 1 venda quebrada (9,74): vale o 9,90 das outras duas que concordam');
  ok(r.diverge===null,'outras lojas com preços diferentes (76,98 × 78,90): sem preço');
  ok(r.velha===null,'preço de outra loja com mais de 14 dias: sem preço');
  ok(r.umaVenda===null,'outra loja com só 1 venda: sem preço');
  ok(r.uma&&r.uma.v===49.9,'uma outra loja com 2+ vendas recentes: vale');
  ok(r.nada===null,'nenhuma loja vendeu: sem preço');
  ok(r.porta&&r.porta.indexOf(9.9)>=0,'porteiro aceita o preço das outras lojas ('+JSON.stringify(r.porta)+')');
  ok(errs.length===0,'sem erros na página ('+errs.slice(0,2).join(' | ')+')');
  console.log('\nPREÇO DE OUTRA LOJA: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
