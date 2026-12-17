// Etapa 5: aprendizado por venda em R$ (pesos por jeito de escrever em config/redator.v2.pesos) e alertas só pelo WhatsApp da Coronel.
// Uso: NODE_PATH=$(npm root -g) node dev/agente/teste5.js
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch(); const {pg,errs}=await B.abrir(br,{agora:'2026-12-18T10:30'}); console.log('== sexta 18/12 10h30');
  const r=await pg.evaluate(async()=>{ const A=window.__ag, P=window.__pt, S=P.S, m=S.model, o={};
    const add=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10), rec=(c,dia,ab,extra)=>Object.assign({id:'t'+Math.random().toString(36).slice(2),em:dia+'T13:00:00.000Z',dia:dia,tipo:'uazapi',msg:'Bom dia! teste',chaves:P.chavesContato(c),lojaCli:c.loja,envioLoja:c.loja,redator:'ia',abordagem:ab,vh:'ia:repor'},extra||{});
    S.cfg.redator={ligado:true,v2:{lojas:{CORONEL:true}}}; S.contatos=[]; o.vazio=A.agnAprender(); o.gravVazio=await A.agnAprenderGravar(); o.cfgVazio=JSON.stringify(S.cfg.redator.v2);
    let nC=0, nS=0; m.lista.forEach(c=>{ const ds=c.compras.map(d=>d.data).sort(); if(ds.length<4) return; const gap=(Date.parse(ds[1])-Date.parse(ds[0]))/864e5;
      if(gap===7){ S.contatos.push(rec(c,add(ds[ds.length-2],-2),'ag:preco/produto@repor')); nC++; }           /* 2 dias antes de uma compra: comprou na janela */
      else if(gap===14){ S.contatos.push(rec(c,add(ds[ds.length-3],1),'ag:pergunta/pergunta@repor')); nS++; } }); /* dia seguinte a uma compra, a próxima só 13 dias depois: não comprou */
    const c0=m.lista[0]; S.contatos.push(rec(c0,add(new Date().toLocaleDateString('sv-SE'),-2),'ag:dia/produto@repor'));      /* janela ainda aberta: fica fora */
    S.contatos.push(rec(c0,add(c0.compras[0].data,-1),'ag:inventado/x@repor')); S.contatos.push(rec(c0,add(c0.compras[0].data,-1),'ag:preco/produto'));  /* id que não existe e formato antigo: não contam como agente novo */
    S.contatosIdx=null; const idx={}; S.contatos.forEach(x=>x.chaves.forEach(k=>(idx[k]=idx[k]||[]).push(x))); S.contatosIdx=idx;
    o.nC=nC; o.nS=nS; const R=A.agnAprender(); o.R={n:R.n,nNovo:R.nNovo,teto:R.teto,pesos:R.pesos,ab:R.objs.repor&&R.objs.repor.ab,lojas:Object.keys(R.lojas)};
    const antes=A.agPesos('repor').map(x=>[x.id,x.w]); const g=await A.agnAprenderGravar(); o.grav=!!g; o.depois=A.agPesos('repor').map(x=>[x.id,x.w]); o.antes=antes; o.lojasCfg=S.cfg.redator.v2.lojas; o.aprend=!!S.cfg.redator.v2.aprend;
    /* o sorteio passa a usar mais o que vendeu: conta as abordagens sorteadas para 600 clientes fictícios */
    const conta=()=>{ const k={}; for(let i=0;i<600;i++){ const ab=A.agAbordagem({chave:'X'+i,codigo:'X'+i,nomeKeysArr:[]},'dia','repor',true,1); k[ab.id]=(k[ab.id]||0)+1; } return k; };
    o.sortDepois=conta(); S.cfg.redator.v2.pesos={}; o.sortAntes=conta(); o.html=A.agnPainelBloco().length; o.htmlTxt=/R\$ por mensagem/.test(A.agnPainelBloco());
    return o; });
  console.log('  ',JSON.stringify(r).slice(0,1400));
  ok(r.vazio&&r.vazio.nNovo===0&&r.gravVazio===null&&r.cfgVazio==='{"lojas":{"CORONEL":true}}','sem envio do agente novo medido, não mexe na configuração');
  ok(r.nC>=30&&r.nS>=20,'base do teste: '+r.nC+' compraram, '+r.nS+' não');
  ok(r.R.nNovo===r.nC+r.nS,'só entram envios com a janela de 7 dias fechada e abordagem válida ('+r.R.nNovo+' de '+r.R.n+')');
  ok(r.R.ab.preco.n===r.nC&&r.R.ab.preco.comp===r.nC&&r.R.ab.preco.rs>0,'R$ somado para o jeito que vendeu');
  ok(r.R.ab.pergunta.n===r.nS&&r.R.ab.pergunta.comp===0&&r.R.ab.pergunta.rs===0,'R$ zero para o jeito que não vendeu');
  ok(r.R.pesos.repor.preco>3&&r.R.pesos.repor.preco<=6,'quem vendeu ganha peso, no máximo o dobro ('+r.R.pesos.repor.preco+')');
  ok(r.R.pesos.repor.pergunta<3&&r.R.pesos.repor.pergunta>=1.5,'quem não vendeu perde peso, no máximo a metade ('+r.R.pesos.repor.pergunta+')');
  ok(r.R.pesos.repor.costume===2&&r.R.pesos.repor.dia===1,'jeito sem envio fica no peso inicial');
  ok(r.grav&&r.aprend&&r.lojasCfg.CORONEL===true,'gravar os pesos não desliga nem liga loja');
  ok(r.sortDepois.preco>r.sortAntes.preco&&(r.sortDepois.pergunta||0)<r.sortAntes.pergunta,'o sorteio usa mais o que vendeu ('+JSON.stringify(r.sortAntes)+' → '+JSON.stringify(r.sortDepois)+')');
  ok(r.html>200&&r.htmlTxt,'bloco do Painel aparece');
  // alertas só pela Coronel
  const a=await pg.evaluate(()=>{ const A=window.__ag; try{ localStorage.setItem('T_cesta_uazapi',JSON.stringify({})); }catch(e){} const i=A.agnAlertaInst(); return {semToken:i===null||!i}; });
  ok(a.semToken,'computador sem WhatsApp configurado não manda alerta');
  ok(!errs.length,'sem erro na página: '+errs.slice(0,2).join(' | '));
  console.log('\nAPRENDIZADO POR R$: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
