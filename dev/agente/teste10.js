// v5.25.8: véspera de Natal (24/12) = churrasco para venda com a pergunta do Natal, só nesse dia.
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
async function medir(br,agora){ const {pg,errs}=await B.abrir(br,{agora}); 
  const r=await pg.evaluate(()=>{ const W=Object.assign({},window.__t||{},window.__pt||{},window.__ag||{}); const P=window.__pt, m=P.S.model; let rep=0, pr=0, tot=0, fichas=[];
    m.lista.forEach(c=>{ let x; try{ x=W.cestaDaLinha(c,'churrasco',{objetivo:'repor',loja:c.loja}); }catch(e){ return; } tot++; if(x&&x.ok){ rep++; } try{ const y=W.cestaDaLinha(c,'churrasco',{objetivo:'apresentar',loja:c.loja}); if(y&&y.ok) pr++; }catch(e){} });
    let ficha=''; m.lista.some(c=>{ try{ if(!(c.cestaArr||[]).some(e=>W.linhaMsgDe?W.linhaMsgDe(e,'churrasco')==='churrasco':/PICANHA/.test(e.produto||''))) return false; const sg=Object.assign({},P.sgPronta(c,'pronta:churrasco:repor')||{},{loja:c.loja}); const b=window.__ag.rdBrief(c,sg,'churrasco','repor'); const f=window.__ag.agFicha(c,sg,'churrasco','repor',b); ficha=(f.abordagemTxt||'')+' | '+(f.fecho||''); return true; }catch(e){ return false; } });
    return {rep,pr,tot,ficha,fx:W.aeFaixa('pronta:churrasco:repor'),fxA:W.aeFaixa('pronta:churrasco:apresentar'),dia:W.msgDoDia('Vai ter churrasco no Natal?')}; });
  await pg.close(); return {r,errs}; }
(async()=>{ const br=await B.chromium.launch();
  const a=await medir(br,'2026-12-24T09:30'), b=await medir(br,'2026-12-31T09:30'), c=await medir(br,'2026-12-23T09:30');
  console.log(JSON.stringify({natal:a.r,dia31:b.r,dia23:c.r}));
  ok(a.r.pr>b.r.pr&&a.r.pr>c.r.pr,'24/12: churrasco liberado para quem não tem dia certo (apresentar '+a.r.pr+' × '+b.r.pr+' × '+c.r.pr+'; convite '+a.r.rep+' × '+b.r.rep+')');
  ok(/Natal/.test(a.r.ficha)&&!/fim de semana|final de semana/.test(a.r.ficha),'24/12: a pergunta do churrasco é sobre o Natal ('+a.r.ficha.slice(0,160)+')');
  ok(!/Natal/.test(b.r.ficha),'31/12: nada de Natal ('+b.r.ficha.slice(0,120)+')');
  ok(a.r.fx===0&&b.r.fx===3,'24/12: churrasco entra junto com o dia a dia no automático (faixa '+a.r.fx+'; outro dia '+b.r.fx+')');
  ok(a.r.dia===true,'texto com "Natal" é mensagem do dia (só sai no dia)');
  ok(a.errs.length===0&&b.errs.length===0,'sem erros na página ('+a.errs.concat(b.errs).slice(0,2).join(' | ')+')');
  console.log('\nVÉSPERA DE NATAL: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
