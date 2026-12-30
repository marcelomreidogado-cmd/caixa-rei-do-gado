// Envio pela nuvem (5.25.0): a Cesta de teste aprova a fila de hoje e o Codigo.gs de verdade (serviços falsos) manda.
// Firebase falso com ETag de verdade, compartilhado pelo navegador e pelo script. Rede bloqueada. Uso: NODE_PATH=$(npm root -g) node dev/nuvem/teste.js
const B=require('../agente/base.js'), FF=require('./fakefb.js'), GS=require('./gsamb.js');
let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
const T=db=>((db.cesta_rei_do_gado||{}).teste)||{}, P=db=>(db.cesta_rei_do_gado||{});
const UAZ='https://uaz.teste.local';
(async()=>{ const br=await B.chromium.launch(); const F=FF.criar();
  const {pg,ctx,errs}=await B.abrir(br,{agora:'2026-12-22T10:30',F}); console.log('== terça 22/12 10h30');
  const agoraPg=async()=>pg.evaluate(()=>Date.now()); const G=GS.criar(F,{agora:await agoraPg()}); const run=()=>{ G.setAgora(G.agora()+61000); G.sb.envioNuvem(); };
  const bat=(st)=>{ T(F.db).envio_nuvem=T(F.db).envio_nuvem||{}; T(F.db).envio_nuvem.bat={em:new Date(G.agora()).toISOString(),l:{CORONEL:{em:new Date(G.agora()).toISOString(),st:st||'ok'}}}; };
  // ligar pelo script (como a Cesta faria): administrador
  G.sb.emailDoToken_=()=>'marcelo@reidogado.com.br'; P(F.db).usuarios={marcelo:{papel:'adm'},correas:{papel:'loja',loja:'CORREAS'}};
  let j=JSON.parse(G.sb.envioNuvemCfg_({acao:'envioNuvem',token:'x',teste:true,loja:'CORONEL',ligar:true}).t);
  ok(j.ok&&G.props.UAZ_T_CORONEL&&JSON.parse(G.props.UAZ_T_CORONEL).sim&&T(F.db).envio_nuvem.cfg.CORONEL.on&&G.trig.length===1,'ligar (teste): token simulado guardado, gatilho criado, aviso na Cesta ('+JSON.stringify(j)+')');
  G.sb.emailDoToken_=()=>'correas@reidogado.com.br'; j=JSON.parse(G.sb.envioNuvemCfg_({acao:'envioNuvem',token:'x',teste:true,loja:'CORONEL',ligar:true}).t);
  ok(!j.ok&&/própria loja/.test(j.erro),'login de outra loja não liga ('+j.erro+')');
  G.sb.emailDoToken_=()=>'';  j=JSON.parse(G.sb.envioNuvemCfg_({acao:'envioNuvem',token:'x',teste:true,loja:'CORONEL',ligar:true}).t); ok(j.erro==='login','sem login não liga');
  G.sb.emailDoToken_=()=>'marcelo@reidogado.com.br';
  // monta um lote de 12 clientes da Coronel pela tela (o caminho de sempre). Este computador não envia pela Coronel (sem Uazapi), só confere.
  await pg.evaluate(()=>window.__nve.nveLer(true)); bat();
  const lote=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='CORONEL'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }).slice(0,40);
    const r=await P.loteUazapi(boas,P.sugestoes,'CORONEL','sug'); return {n:boas.length,r,nomes:boas.map(c=>c.nome)}; });
  await pg.clock.runFor(1500); let fila=(T(F.db).fila||{}).CORONEL||{};
  ok(lote.n>=20&&Object.keys(fila).length===lote.r.n&&lote.r.n>=8,'lote de '+lote.n+' entra na fila ('+Object.keys(fila).length+'; '+JSON.stringify(lote.r).slice(0,150)+')');
  ok(Object.keys(fila).every(k=>fila[k].st==='aguardando'&&!fila[k].srv),'antes de conferir: nada aprovado');
  // aprovação
  await pg.evaluate(()=>window.__nve.nveLer(true)); const nAp=await pg.evaluate(()=>window.__nve.nveAprovar()); fila=JSON.parse(JSON.stringify((T(F.db).fila||{}).CORONEL||{})); const ix=JSON.parse(JSON.stringify((T(F.db).fila_srv||{}).CORONEL||{}));
  const ids=Object.keys(fila); const hojeD=await pg.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
  ok(nAp===ids.length&&ids.every(k=>fila[k].srv&&fila[k].srv.dia===hojeD&&fila[k].st==='aguardando'&&ix[k]&&ix[k].d===hojeD),'aprovou '+nAp+' de '+ids.length+' para hoje, com índice');
  const s0=fila[ids[0]].srv; ok(s0.reg&&s0.reg.nome&&s0.reg.envioLoja==='CORONEL'&&s0.reg.fila===ids[0]&&s0.K&&s0.ch.length&&s0.nks.length&&s0.teto===true&&!s0.reg.msg&&!s0.reg.id&&s0.msg.length>20,'registro pronto no item ('+Object.keys(s0.reg).join(',')+')');
  ok(JSON.stringify(fila[ids[0]]).length<6000,'item aprovado pequeno ('+JSON.stringify(fila[ids[0]]).length+' bytes)');
  const nAp2=await pg.evaluate(()=>window.__nve.nveAprovar()); ok(nAp2===0,'2ª passada não refaz nada');
  const pedAntes=F.st.pedidos; await pg.evaluate(()=>window.__nve.nveAprovar()); ok(F.st.pedidos-pedAntes<=3,'sem mudança na fila: não baixa a fila inteira de novo ('+(F.st.pedidos-pedAntes)+' pedidos)');
  // envio pelo script: 1 por minuto
  G.setAgora(await agoraPg()); run(); let ff=((T(F.db).fila_feita||{}).CORONEL||{})[hojeD]||{};
  const env1=Object.keys(ff); ok(env1.length===1&&ff[env1[0]].st==='enviado'&&ff[env1[0]].envio.pc==='nuvem'&&ff[env1[0]].res.msgid,'1ª rodada: 1 enviada (simulada) '+JSON.stringify(env1.map(k=>ff[k].st)));
  ok(!((T(F.db).fila||{}).CORONEL||{})[env1[0]]&&!((T(F.db).fila_srv||{}).CORONEL||{})[env1[0]],'sai da fila e do índice');
  const ct=T(F.db).contatos||{}, rg=Object.values(ct)[0]; ok(Object.keys(ct).length===1&&rg.msg&&rg.em&&rg.msgid&&rg.fila===env1[0]&&rg.nuvem===1&&rg.envioLoja==='CORONEL'&&rg.nome,'registro em contatos ('+(rg?Object.keys(rg).join(','):'')+')');
  ok(s0.ch.every(k=>(T(F.db).contatos_ult||{})[k]),'contatos_ult de todas as chaves do cliente');
  const it0=fila[env1[0]]; const hist=(T(F.db).hist||{})[it0.srv.K]||{}; ok(Object.values(hist).some(h=>h.de==='l'&&h.txt===rg.msg&&h.loja==='CORONEL'),'conversa (hist) com a mensagem');
  ok((T(F.db).fila_cont||{}).CORONEL[hojeD]===1,'limite do dia contado (1)');
  const evs=Object.values(T(F.db).eventos||{}).filter(e=>e.pc==='nuvem'); ok(evs.some(e=>e.t==='contatos')&&evs.some(e=>e.t==='hist')&&evs.some(e=>e.t==='fila'),'avisos para os outros computadores');
  ok(/^Bom dia/.test(rg.msg),'saudação da hora (10h30 = Bom dia)');
  // os outros computadores recebem: o próprio navegador lê o registro pelo aviso
  await pg.evaluate(async()=>{ });
  for(let i=0;i<3;i++){ run(); } ff=((T(F.db).fila_feita||{}).CORONEL||{})[hojeD]||{}; ok(Object.keys(ff).length===4&&(T(F.db).fila_cont||{}).CORONEL[hojeD]===4,'4 rodadas = 4 enviadas ('+Object.keys(ff).length+')');
  ok(Object.values(T(F.db).envio_nuvem.bat.l).some(b=>b.hoje>=4)&&T(F.db).envio_nuvem.bat.em,'sinal de vida gravado');
  // travas da hora
  const rest=()=>Object.keys((T(F.db).fila||{}).CORONEL||{}).sort((a,b)=>{ const x=(T(F.db).fila_srv||{}).CORONEL||{}; return ((x[a]||{}).q||0)-((x[b]||{}).q||0)||(a<b?-1:1); });
  let alvo=rest()[0], fa=T(F.db).fila.CORONEL[alvo]; T(F.db).vinculos=T(F.db).vinculos||{}; T(F.db).vinculos[fa.srv.nks[0]]=Object.assign({},T(F.db).vinculos[fa.srv.nks[0]]||{},{optout:true});
  run(); ff=T(F.db).fila_feita.CORONEL[hojeD]; ok(ff[alvo]&&ff[alvo].st==='pulado'&&/SAIR/.test(ff[alvo].info),'pediu SAIR depois da conferência = pulado ('+(ff[alvo]&&ff[alvo].info)+')');
  ok(Object.keys(ff).filter(k=>ff[k].st==='enviado').length===5,'e a próxima sai na mesma rodada');
  alvo=rest()[0]; fa=T(F.db).fila.CORONEL[alvo]; T(F.db).vinculos[fa.srv.nks[0]]=Object.assign({},T(F.db).vinculos[fa.srv.nks[0]]||{},{pausa:{ate:'9999-12-31',por:'loja',em:new Date(G.agora()+1000).toISOString(),motivo:'teste'}});
  let al2=rest()[1], fa2=T(F.db).fila.CORONEL[al2]; T(F.db).reclam={}; T(F.db).reclam[fa2.srv.rk[0]]={r1:{st:'aberto',em:'x'}};
  let al3=rest()[2], fa3=T(F.db).fila.CORONEL[al3]; T(F.db).contatos_ult[fa3.srv.ch[0]]={em:new Date(G.agora()+2000).toISOString(),por:'celular'};
  run(); ff=T(F.db).fila_feita.CORONEL[hojeD];
  ok(ff[alvo]&&/pausa/.test(ff[alvo].info)&&ff[al2]&&/reclamação/.test(ff[al2].info)&&ff[al3]&&/outro computador/.test(ff[al3].info),'pausa nova, reclamação aberta e envio de outro computador = pulados ('+[alvo,al2,al3].map(k=>ff[k]&&ff[k].info).join(' | ')+')');
  const nEnv=()=>Object.values(T(F.db).fila_feita.CORONEL[hojeD]).filter(x=>x.st==='enviado').length; ok(nEnv()===6,'… e uma 4ª saiu ('+nEnv()+')');
  // fila pausada, limite, janela
  T(F.db).config=T(F.db).config||{}; T(F.db).config.filaPausa={v:JSON.stringify({CORONEL:true})}; let n0=nEnv(); run(); ok(nEnv()===n0&&T(F.db).envio_nuvem.bat.l.CORONEL.st==='pausada','fila pausada: nada sai');
  T(F.db).config.filaPausa={v:JSON.stringify({CORONEL:new Date(G.agora()-60000).toISOString()})}; run(); ok(nEnv()===n0+1,'"pausada até" que já passou: volta a sair'); n0=nEnv();
  T(F.db).config.filaPausa={v:'{}'};
  T(F.db).fila_cont.CORONEL[hojeD]=148; T(F.db).fila_cont_ext={CORONEL:{}}; T(F.db).fila_cont_ext.CORONEL[hojeD]={a:{},b:{}}; run(); ok(nEnv()===n0&&T(F.db).envio_nuvem.bat.l.CORONEL.st==='limite','limite de 150 (148 + 2 começadas pelo celular): nada sai');
  T(F.db).fila_cont.CORONEL[hojeD]=n0; T(F.db).fila_cont_ext={}; Object.keys(G.cache).filter(k=>/^nve_cheio/.test(k)).forEach(k=>delete G.cache[k]);
  const t0v=G.agora(), noite=Date.parse('2026-12-22T19:05:00-03:00'), cedo=Date.parse('2026-12-22T08:50:00-03:00'), dom=Date.parse('2026-12-27T11:00:00-03:00'), ped0=F.st.pedidos;
  [noite,cedo,dom].forEach(t=>{ G.setAgora(t); G.sb.envioNuvem(); }); G.setAgora(t0v); ok(nEnv()===n0&&F.st.pedidos===ped0,'fora do horário (19h05, 8h50, domingo): nada sai e nem lê o banco');
  G.setAgora(await agoraPg());
  // item preso por outro computador (enviando) e cancelado no meio
  alvo=rest()[0]; T(F.db).fila.CORONEL[alvo].st='enviando'; T(F.db).fila.CORONEL[alvo].envio={pc:'outro',em:new Date().toISOString()}; run(); ok(!T(F.db).fila_feita.CORONEL[hojeD][alvo]&&T(F.db).fila.CORONEL[alvo].st==='enviando','item que outro computador está enviando: o Google não mexe');
  // WhatsApp desconectado e token recusado (produção, Uazapi falsa)
  const copia=x=>JSON.parse(JSON.stringify(x)); const lp=rest().filter(k=>T(F.db).fila.CORONEL[k].st==='aguardando').slice(0,4);
  P(F.db).fila={CORONEL:{}}; P(F.db).fila_srv={CORONEL:{}}; lp.forEach(k=>{ P(F.db).fila.CORONEL[k]=copia(T(F.db).fila.CORONEL[k]); P(F.db).fila_srv.CORONEL[k]=copia(T(F.db).fila_srv.CORONEL[k]); });
  const nksP=lp.map(k=>copia(T(F.db).fila.CORONEL[k]).srv.nks); const tSalvo=G.props.UAZ_T_CORONEL; delete G.props.UAZ_T_CORONEL;
  G.props.UAZ_P_CORONEL=JSON.stringify({url:UAZ,tok:'tokloja'});
  G.uaz.conectado=false; run(); ok(!P(F.db).fila_feita&&P(F.db).envio_nuvem.bat.l.CORONEL.st==='caiu'&&Object.keys(P(F.db).alertas||{}).some(k=>/nuvem_caiu_CORONEL/.test(k)),'produção com WhatsApp desconectado: não envia, avisa o Marcelo');
  G.uaz.conectado=true; G.uaz.status=401; run(); ok(!P(F.db).fila_feita&&P(F.db).envio_nuvem.bat.l.CORONEL.st==='token','token recusado: para e mostra');
  G.uaz.status=200; run(); const ffP=()=>(P(F.db).fila_feita||{CORONEL:{}}).CORONEL[hojeD]||{}; ok(G.uaz.envios.length===1&&G.uaz.envios[0].tok==='tokloja'&&G.uaz.envios[0].b.number===P(F.db).fila_feita.CORONEL[hojeD][lp[0]].numero&&Object.values(ffP()).filter(x=>x.st==='enviado').length===1,'produção: envia pela Uazapi da loja com o token dela ('+G.uaz.envios.length+')');
  ok(G.uaz.envios[0].b.text===ffP()[lp[0]].msg&&/Rei do Gado/.test(G.uaz.envios[0].b.text),'texto enviado = texto gravado');
  G.uaz.resp={cod:500,j:{error:'is not on WhatsApp'}}; run(); const v1=P(F.db).fila_feita.CORONEL[hojeD][lp[1]], nk1=nksP[1][0];
  ok(v1&&v1.st==='pulado'&&/sem WhatsApp/.test(v1.info)&&P(F.db).vinculos&&P(F.db).vinculos[nk1]&&P(F.db).vinculos[nk1].pausa.ate==='9999-12-31','número sem WhatsApp: pulado e cliente pausado');
  G.uaz.resp={cod:500,j:{error:'erro interno'}}; run(); ok(ffP()[lp[2]]&&ffP()[lp[2]].st==='verificar','erro 5xx = "verificar" (não reenvia sozinho)');
  G.uaz.resp={erro:'timeout'}; run(); ok(ffP()[lp[3]]&&ffP()[lp[3]].st==='verificar'&&/pode ter saído/.test(ffP()[lp[3]].info),'Uazapi não respondeu depois da trava: "verificar" (nunca reenvia sozinho)');
  { const v3=ffP()[lp[3]], ch=(copia(T(F.db).fila.CORONEL[lp[3]]||{}).srv)||{}, cu=P(F.db).contatos_ult||{}, k0=(ch.ch||[])[0]; ok(ch.trava&&k0&&cu[k0]&&cu[k0].canal==='verificar'&&cu[k0].em===v3.envio.em,'v5.26.5: "verificar" da nuvem carimba contatos_ult com o horário do envio ('+k0+')'); }
  // banco fora do ar depois do envio: guarda e grava no próximo minuto, sem reenviar
  const lp4=rest().filter(k=>T(F.db).fila.CORONEL[k]&&T(F.db).fila.CORONEL[k].st==='aguardando'&&!lp.includes(k))[0]; P(F.db).fila.CORONEL[lp4]=copia(T(F.db).fila.CORONEL[lp4]); P(F.db).fila_srv.CORONEL[lp4]=copia(T(F.db).fila_srv.CORONEL[lp4]); lp[3]=lp4;
  F.st.falharPatchRaiz=2; const e0=G.uaz.envios.length; run(); const pk=()=>Object.keys(G.props).filter(k=>/^NVE_PEND_P_/.test(k)); ok(G.uaz.envios.length===e0+1&&pk().length===1&&P(F.db).fila.CORONEL[lp[3]].st==='enviando','banco falhou depois do envio: guardado para gravar depois');
  run(); ok(!pk().length&&ffP()[lp[3]]&&ffP()[lp[3]].st==='enviado'&&G.uaz.envios.length===e0+1,'… gravado no minuto seguinte, sem enviar de novo');

  // revisão: travas que mudam entre a aprovação e o envio
  const lv=rest().filter(k=>T(F.db).fila.CORONEL[k]&&T(F.db).fila.CORONEL[k].st==='aguardando'&&!lp.includes(k)).slice(0,4); P(F.db).fila={CORONEL:{}}; P(F.db).fila_srv={CORONEL:{}}; lv.forEach(k=>{ P(F.db).fila.CORONEL[k]=copia(T(F.db).fila.CORONEL[k]); P(F.db).fila_srv.CORONEL[k]=copia(T(F.db).fila_srv.CORONEL[k]); });
  P(F.db).contatos_ult=P(F.db).contatos_ult||{}; P(F.db).contatos_ult[P(F.db).fila.CORONEL[lv[0]].srv.ch[0]]={em:new Date(G.agora()-864e5).toISOString(),por:'outro'};
  P(F.db).vinculos[P(F.db).fila.CORONEL[lv[1]].srv.nks[0]]={promo:true}; P(F.db).fila.CORONEL[lv[2]].numero='5524999999999'; P(F.db).fila_srv.CORONEL[lv[3]].q=G.agora()+864e5/2; const eN=G.uaz.envios.length; run(); run();
  ok(ffP()[lv[0]]&&/outro computador/.test(ffP()[lv[0]].info),'envio de ontem por outro computador (antes da aprovação, que não sabia): pulado');
  ok(ffP()[lv[1]]&&/só promoções/.test(ffP()[lv[1]].info),'pediu só promoções depois da conferência: pulado');
  ok(!ffP()[lv[2]]&&!P(F.db).fila_srv.CORONEL[lv[2]]&&G.uaz.envios.every(x=>x.b.number!=='5524999999999'),'número trocado depois da conferência: o Google não manda (o computador confere de novo)');
  const fe=copia(ffP()[lp[0]]); fe.st='aguardando'; fe.fim=null; P(F.db).fila.CORONEL['R1']=fe; P(F.db).fila_srv.CORONEL['R1']={q:0,d:hojeD,t:1}; const eR=G.uaz.envios.length; run(); run();
  ok(!ffP()['R1']&&!P(F.db).fila_srv.CORONEL['R1']&&!G.uaz.envios.slice(eR).some(x=>x.b.number===fe.numero),'item que voltou pelo "Reenviar" com aprovação resumida: o Google não manda sem conferir');
  // v5.26.5 (29/12, Ana Paula da Bingen): carimbo da chave de nome (N_) de OUTRA cliente com o mesmo nome não barra; carimbo sem dono continua barrando
  { const salvo={fila:copia(P(F.db).fila),fila_srv:copia(P(F.db).fila_srv),contatos_ult:copia(P(F.db).contatos_ult||{})}, nEnv=G.uaz.envios.length; const fonte=[lv[2],lv[3]], lh=['H1','H2'];
    P(F.db).fila={CORONEL:{}}; P(F.db).fila_srv={CORONEL:{}}; lh.forEach((k,i)=>{ P(F.db).fila.CORONEL[k]=copia(T(F.db).fila.CORONEL[fonte[i]]); P(F.db).fila_srv.CORONEL[k]=copia(T(F.db).fila_srv.CORONEL[fonte[i]]); P(F.db).fila_srv.CORONEL[k].q=0; });
    const nkD=k=>P(F.db).fila.CORONEL[k].srv.ch.slice(0,4).find(x=>/^N_/.test(x)), agI=new Date(G.agora()-60e3).toISOString();
    ok(lh.every(k=>nkD(k)),'dois itens com chave de nome para a prova');
    if(lh.length===2){ P(F.db).contatos_ult[nkD(lh[0])]={em:agI,por:'',canal:'cesta',o:'000000999'}; P(F.db).contatos_ult[nkD(lh[1])]={em:agI,por:'',canal:'cesta'}; const eH=G.uaz.envios.length; run(); run(); run();
      ok(ffP()[lh[0]]&&ffP()[lh[0]].st==='enviado','homônima: carimbo de nome de outro código não barra (enviado)');
      ok(ffP()[lh[1]]&&/outro computador/.test(ffP()[lh[1]].info),'carimbo de nome sem dono (antigo) continua barrando');
      ok(P(F.db).contatos_ult[P(F.db).fila_feita.CORONEL[hojeD][lh[0]].chave.replace(/^COD:/,'C_')]?.o===String(P(F.db).fila_feita.CORONEL[hojeD][lh[0]].chave).replace(/^COD:/,''),'envio da nuvem grava o dono (o) no carimbo'); }
    Object.assign(P(F.db),salvo); lh.forEach(k=>{ delete P(F.db).fila_feita.CORONEL[hojeD][k]; }); G.uaz.envios.length=nEnv; }
  const vs=await pg.evaluate(async()=>{ const N=window.__nve; return N.nveSrvOk?1:0; });
  G.props.UAZ_T_CORONEL=tSalvo; delete G.props.UAZ_P_CORONEL;
  // computador da loja: com o Google vivo não manda as aprovadas; sem sinal do Google, manda ele mesmo
  await ctx.route(UAZ+'/**',r=>/\/sse/.test(r.request().url())?r.abort():r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({instance:{status:'connected'},status:{connected:true,loggedIn:true}})}));
  await pg.evaluate(u=>{ localStorage.setItem('cesta_uazapi',JSON.stringify({inst:{CORONEL:{url:u,token:'t',ativo:true}},intMin:5,intMax:5})); },UAZ);
  T(F.db).fila.CORONEL[alvo].st='aguardando'; delete T(F.db).fila.CORONEL[alvo].envio; const antesF=Object.keys(T(F.db).fila.CORONEL).length; bat(); await pg.evaluate(()=>window.__nve.nveLer(true));
  ok(await pg.evaluate(()=>!!window.__nve.uazInst('CORONEL')),'computador agora envia pela Coronel');
  await pg.evaluate(()=>window.__nve.processarFila('CORONEL')); ok(Object.keys(T(F.db).fila.CORONEL).length===antesF,'Google vivo: o computador não manda as aprovadas ('+antesF+' continuam)');
  ok(/nuvem/.test(await pg.evaluate(()=>window.__nve.motorTxt('CORONEL'))),'Acompanhar diz que sai pela nuvem');
  T(F.db).envio_nuvem.bat.l.CORONEL.em=new Date((await agoraPg())-3600e3).toISOString(); T(F.db).envio_nuvem.bat.em=T(F.db).envio_nuvem.bat.l.CORONEL.em; await pg.evaluate(()=>window.__nve.nveLer(true));
  const alm=await pg.evaluate(()=>window.__nve.nveAlarme('CORONEL')); ok(/sem sinal do Google/.test(alm),'Painel avisa: Google sem sinal ('+alm+')');
  await pg.clock.runFor(200e3); const p1=pg.evaluate(()=>window.__nve.processarFila('CORONEL')); for(let i=0;i<30;i++){ await pg.clock.runFor(6000); if(Object.keys(T(F.db).fila.CORONEL).length<antesF) break; }
  const pcF=Object.values(T(F.db).fila_feita.CORONEL[hojeD]).filter(x=>x.st==='enviado'&&(!x.envio||x.envio.pc!=='nuvem'));
  ok(pcF.length>=1,'Google sem sinal: o computador manda as aprovadas ('+pcF.length+')');
  await pg.evaluate(()=>{ window.__nve.FM.rodando.CORONEL=false; });
  const regPc=Object.values(T(F.db).contatos||{}).find(r=>!r.nuvem), regNv=Object.values(T(F.db).contatos||{}).find(r=>r.nuvem);
  if(regPc){ const kP=Object.keys(regPc).filter(k=>!/^(pendente)$/.test(k)).sort(), kN=Object.keys(regNv).filter(k=>k!=='nuvem').sort(); const falta=kP.filter(k=>kN.indexOf(k)<0);
    ok(!falta.length,'registro do Google tem os mesmos campos do registro do computador (faltam: '+falta.join(',')+')'); } else ok(false,'computador não gravou registro para comparar (o registro sobe pela sincronização)');
  ok(pcF.every(x=>!x.srv||!x.srv.reg),'fila_feita sem o registro pronto (economia de banda)');
  // desligar
  G.props.UAZ_P_CORONEL=JSON.stringify({url:UAZ,tok:'tokloja'});
  j=JSON.parse(G.sb.envioNuvemCfg_({acao:'envioNuvem',token:'x',teste:true,loja:'CORONEL',ligar:false}).t); ok(j.ok&&!G.props.UAZ_T_CORONEL&&T(F.db).envio_nuvem.cfg.CORONEL.on===false&&G.trig.length===1,'desligar o teste: tira o token simulado; gatilho fica (produção ainda ligada)');
  G.sb.desligarEnvioNuvem(); ok(G.trig.length===0,'desligarEnvioNuvem: gatilho apagado');
  // hambúrguer de vontade espera as 16h; agendada para amanhã não é aprovada; kit fica com o computador
  const hb=await pg.evaluate(()=>{ const N=window.__nve, ag=Date.now(), am=new Date(ag+864e5).toISOString(); return {hb:N.nveQuando({st:'aguardando',criado:new Date(ag).toISOString(),sg:{linha:'hamb',convite:true}},ag), am:N.nveQuando({st:'aguardando',criado:new Date(ag).toISOString(),quando:am},ag), kit:N.nveQuando({st:'aguardando',criado:new Date(ag).toISOString(),kit:'k1'},ag), velho:N.nveQuando({st:'aguardando',criado:new Date(ag-3*864e5).toISOString()},ag)}; });
  ok(hb.hb&&new Date(hb.hb).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',hour12:false})==='16'&&hb.am===null&&hb.kit===null&&hb.velho===null,'hambúrguer de vontade = 16h; amanhã, kit e vencida ficam com o computador ('+JSON.stringify(hb)+')');
  // revisão G2: cancelado no meio da conferência continua cancelado; item apagado não renasce
  T(F.db).fila.CORONEL.X1={st:'cancelando',chave:'k',envio:{pc:'outro'}}; const vX=await pg.evaluate(async()=>[await window.__nve.nveVoltarSe('CORONEL','X1'),await window.__nve.nveVoltarSe('CORONEL','X2')]);
  ok(!vX[0]&&!vX[1]&&T(F.db).fila.CORONEL.X1.st==='cancelando'&&!T(F.db).fila.CORONEL.X2,'cancelado no meio da conferência não volta para a fila; item apagado não renasce');
  delete T(F.db).fila.CORONEL.X1;
  const so=await pg.evaluate(()=>{ const N=window.__nve; return [N.nveSrvOk({dia:'x',por:'p',q:0}),N.nveAprovadoHoje({srv:{dia:new Date().toLocaleDateString('sv-SE'),por:'p',q:0}})]; }); ok(!so[0]&&!so[1],'aprovação resumida (do Reenviar) não vale');
  ok(!errs.length,'sem erro na tela ('+errs.slice(0,3).join(' | ')+')');
  // Ajustes → WhatsApp: botão
  for(const w of [1440,390]){ await pg.setViewportSize({width:w,height:900}); await pg.evaluate(()=>{ const N=window.__nve; N.S.aba='importacoes'; N.render(); }); await pg.clock.runFor(800);
    const tem=await pg.evaluate(()=>{ const b=document.querySelector('[data-nveloja]'); return {b:!!b,txt:b?b.textContent:'',sw:document.documentElement.scrollWidth,vw:innerWidth}; });
    ok(tem.b&&tem.sw<=tem.vw,'Ajustes '+w+' px: botão '+JSON.stringify(tem)); const el=await pg.$('[data-nveloja]'); if(el){ await el.scrollIntoViewIfNeeded(); await pg.screenshot({path:'/tmp/nve_ajustes_'+w+'.png'}); } }
  console.log('\n'+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })().catch(e=>{ console.error(e); process.exit(2); });
