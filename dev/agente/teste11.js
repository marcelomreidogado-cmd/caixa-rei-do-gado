// v5.25.9: "com o Natal chegando" não é anúncio de chegada; toda recusa ganha a 3ª tentativa.
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch(); const {pg,errs}=await B.abrir(br,{agora:'2026-12-26T09:30'});
  const r=await pg.evaluate(()=>{ const A=window.__ag, P=window.__pt, W=Object.assign({},window.__t||{},P,A), out={}; P.S.cfg.redator={ligado:true,v2:{lojas:{CORONEL:true,CORREAS:true,BINGEN:true}}};
    const m=P.S.model; let c=null,sg=null,nm=''; m.lista.some(x=>{ const y=W.cestaDaLinha(x,'churrasco',{objetivo:'apresentar',loja:x.loja}); if(!y||!y.ok) return false; const s=P.sgPronta(x,'pronta:churrasco:apresentar'); if(!s) return false; c=x; sg=s; nm=(A.rdProdutos(x,s,'apresentar')[0]||{}).nome||''; return true; });
    const t=(p)=>A.rdMontar(c,sg,'churrasco','apresentar',p+' já provou a '+nm+'? Está por [preço].',true);
    out.fds=t('Com o fim de semana chegando,'); out.prod=A.rdMontar(c,sg,'churrasco','apresentar','A '+nm+' está chegando. Já provou? Está por [preço].',true);
    const k='COD:teste_churrasco_repor', e={t:'x',v:2,tent:1}; A.RD.d[k]=e; A.agReprovado(k,e,'churrasco sem perguntar se vai ter: não presuma'); out.e2=Object.assign({},A.RD.d[k]); A.agReprovado(k,A.RD.d[k],'produto fora da lista (fralda)'); out.e3=Object.assign({},A.RD.d[k]);
    out.ocup2=!!(out.e2.x&&((out.e2.tent||0)>=(+out.e2.lim||2)||+out.e2.ate>Date.now())); return out; });
  console.log(JSON.stringify(r));
  ok(r.fds&&r.fds.ok,'"Com o fim de semana chegando" passa ('+(r.fds&&r.fds.motivo)+')');
  ok(r.prod&&!r.prod.ok&&/chegada/.test(r.prod.motivo),'"a picanha está chegando" continua barrado ('+(r.prod&&r.prod.motivo)+')');
  ok(r.e2.x==='vazio'&&r.e2.tent===2&&r.e2.lim===3,'2ª recusa por "não presuma": ainda pode pedir a 3ª ('+JSON.stringify(r.e2)+')');
  ok(r.e3.x==='barrado'&&r.e3.tent===3,'3ª recusa: fica sem mensagem ('+JSON.stringify(r.e3)+')');
  ok(r.ocup2===false,'depois da 2ª recusa o cliente não fica travado (pode pedir de novo)');
  ok(errs.length===0,'sem erros na página ('+errs.slice(0,2).join(' | ')+')');
  console.log('\nNATAL CHEGANDO E 3ª TENTATIVA: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
