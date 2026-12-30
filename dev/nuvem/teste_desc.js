// 5.26.7 (30/12, Marcelo: "não temos oferta de 10%, somente entrega grátis"): reconquista sem desconto e porteiro barra desconto/%.
// Uso: NODE_PATH=$(npm root -g) node dev/nuvem/teste_desc.js
const B=require('../agente/base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch(); const {pg,errs}=await B.abrir(br,{agora:'2026-12-29T10:30'});
  const r=await pg.evaluate(()=>{ const T=window.__t, P=window.__pt, m=window.__cesta.model, S=P.S; const o={};
    S.cfg.reconquista={}; o.padrao=T.rqCfg().oferta;
    S.cfg.reconquista={oferta:'entrega grátis e 10% de desconto'}; o.banco=T.rqCfg().oferta;
    const cs=m.lista.slice(0,30); o.msgs=cs.map(c=>{ try{ return (T.sgReconq(c)||{}).mensagem||''; }catch(e){ return 'ERRO '+e.message; } });
    const c=m.lista[0], sg={situacao:'reconquista',campanha:'reconquista',semTrava:true};
    o.p1=P.portaMsg('Bom dia, '+c.nome+'! Pra você voltar, tem entrega grátis e 10% de desconto até 03/01.',c,{sg}); o.p2=P.portaMsg('Bom dia, '+c.nome+'! Temos um desconto especial para você.',c,{sg}); o.p3=P.portaMsg('Bom dia, '+c.nome+'! Pra você voltar, tem entrega grátis até 03/01. Posso te ajudar?',c,{sg});
    o.um=P.portaMsg('Te dou 10% hoje',c,{sg:{editadoEquipe:true}}); o.umSis=P.ptSistema?P.ptSistema({editadoEquipe:true}):null; return o; });
  console.log(JSON.stringify(r).slice(0,700));
  ok(r.padrao==='entrega grátis','oferta padrão da reconquista = só entrega grátis ('+r.padrao+')');
  ok(r.banco==='entrega grátis','oferta gravada no banco com 10% perde o desconto ('+r.banco+')');
  ok(r.msgs.length&&r.msgs.every(t=>!/%|desconto/i.test(t)),'nenhuma mensagem de reconquista com % ou desconto');
  ok(r.p1&&/desconto/.test(r.p1.m)&&r.p1.g,'porteiro barra "10% de desconto"');
  ok(r.p2&&/desconto/.test(r.p2.m),'porteiro barra "desconto"');
  ok(!r.p3||!/desconto/.test(r.p3.m),'entrega grátis passa');
  ok(!r.um||!/desconto/.test(r.um.m),'conversa 1 a 1 digitada pela loja não é barrada por isso');
  const fs=require('fs'), path=require('path'); ['cesta','cesta-teste'].forEach(d=>{ const s=fs.readFileSync(path.join(__dirname,'../../'+d+'/index.html'),'utf8'); ok(/var RQ_OFERTA='entrega grátis',/.test(s)&&!/RQ_OFERTA='[^']*10%/.test(s),d+': RQ_OFERTA sem 10%'); });
  ok(errs.length===0,'sem erros na página ('+errs.slice(0,2).join(' | ')+')');
  console.log('\nSEM DESCONTO: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
