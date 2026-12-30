// 5.26.12: produto sem venda em nenhuma loja nos últimos 14 dias do relatório fica fora das ofertas automáticas e volta sozinho com venda nova.
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch(); const {pg,errs}=await B.abrir(br,{agora:'2026-12-29T09:30'});
  const r=await pg.evaluate(()=>{ const T=window.__t, S=T.S, m=S.model, out={}; const pks=Object.keys(m.produtos).filter(k=>m.produtos[k].cod&&T.infoOferta(k).papel==='principal'); out.n=pks.length; out.ref=m.refData;
    // produto de teste: troca as datas das vendas dele
    const pk=pks[0], cod=m.produtos[pk].cod; const its=[]; m.lista.forEach(c=>(c.compras||[]).forEach(d=>(d.itens||[]).forEach(it=>{ if(it.cod===cod) its.push([d,it]); })));
    const sv=its.map(([d])=>d.data); out.vendas=its.length;
    const velho=T.addDias(m.refData,-20); its.forEach(([d])=>{ d.data=velho; }); T.FALTA._m=null;
    out.falta=T.infoOferta(pk); out.flag=T.emFalta({chave:pk});
    its.forEach(([d],i)=>{ d.data=i?velho:m.refData; }); T.FALTA._m=null; out.volta=T.infoOferta(pk);
    its.forEach(([d],i)=>{ d.data=sv[i]; }); T.FALTA._m=null;
    out.limite=(()=>{ its.forEach(([d])=>{ d.data=T.addDias(m.refData,-14); }); T.FALTA._m=null; const x=T.infoOferta(pk).papel; its.forEach(([d],i)=>{ d.data=sv[i]; }); T.FALTA._m=null; return x; })();
    return out; });
  console.log(JSON.stringify(r));
  ok(r.n>0&&r.vendas>0,'base de teste com produto principal vendido ('+r.n+', '+r.vendas+')');
  ok(r.falta.papel==='nunca'&&r.falta.ctx==='falta','última venda há 20 dias em todas as lojas: em falta, fora das ofertas');
  ok(!!r.flag,'emFalta devolve a data da última venda ('+r.flag+')');
  ok(r.volta.papel==='principal','uma venda nova no relatório: volta sozinho');
  ok(r.limite==='principal','venda há exatamente 14 dias ainda conta');
  ok(errs.length===0,'sem erros na página ('+errs.slice(0,2).join(' | ')+')');
  console.log('\nPRODUTO EM FALTA: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
