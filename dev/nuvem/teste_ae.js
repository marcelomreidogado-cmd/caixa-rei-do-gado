// v5.25.1 (Marcelo 21/12): automático do dia a dia pela nuvem — qualquer computador da loja monta a partir das 9h, só com o relatório
// de ontem importado, e o Google manda a partir das 9h30. Uso: NODE_PATH=$(npm root -g) node dev/nuvem/teste_ae.js
const B=require('../agente/base.js'), FF=require('./fakefb.js'), GS=require('./gsamb.js');
let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c){ OK++; console.log('  ✓',m); } else { FALHA.push(m); console.log('  ✗',m); } };
const T=db=>((db.cesta_rei_do_gado||{}).teste)||{};
(async()=>{ const br=await B.chromium.launch(); const F=FF.criar();
  const {pg,errs}=await B.abrir(br,{agora:'2026-12-22T08:55',F}); console.log('== terça 22/12 8h55');
  const agoraPg=async()=>pg.evaluate(()=>Date.now()); const G=GS.criar(F,{agora:await agoraPg()});
  const dia='2026-12-22', cfgAE={lojas:{},ativas:{},lojas20:{},v520:1,lojas21:{},v521:1,lojas22:{CORONEL:true},v522:1,inicio:'2026-12-01',fim:'2026-12-31',linha:'dia',monta:10,sai:11,max:20};
  T(F.db).config=T(F.db).config||{}; T(F.db).config.autoEnvio=cfgAE; await pg.evaluate(c=>{ window.__t.S.cfg.autoEnvio=c; },cfgAE);
  const por=()=>pg.evaluate(()=>window.__t.aePorque('CORONEL'));
  // envio pela nuvem DESLIGADO: regra de antes (10h e só o computador que envia pela loja)
  await pg.clock.runFor(11*60e3); let p=await por(); ok(/antes das 10h/.test(p),'nuvem desligada, 9h06: espera as 10h como antes ('+p+')');
  // liga o envio pela nuvem do teste da Coronel (como o botão faz)
  G.setAgora(await agoraPg()); G.sb.emailDoToken_=()=>'marcelo@reidogado.com.br'; ((F.db.cesta_rei_do_gado=F.db.cesta_rei_do_gado||{}).usuarios={marcelo:{papel:'adm'}});
  let j=JSON.parse(G.sb.envioNuvemCfg_({acao:'envioNuvem',token:'x',teste:true,loja:'CORONEL',ligar:true}).t); ok(j.ok,'ligou o teste pelo script');
  await pg.evaluate(()=>window.__nve.nveLer(true)); const bat=()=>{ T(F.db).envio_nuvem.bat={em:new Date(G.agora()).toISOString(),l:{CORONEL:{em:new Date(G.agora()).toISOString(),st:'ok'}}}; }; bat();
  p=await por(); ok(p===''||!/antes das|não envia pela loja/.test(p),'nuvem ligada, 9h06, computador sem a Uazapi da loja: pode montar ('+p+')');
  const semUaz=await pg.evaluate(()=>!window.__nve.uazInst('CORONEL')); ok(semUaz,'este computador não envia pela Coronel');
  // sem o relatório de ontem: não monta
  const ref=await pg.evaluate(()=>window.__t.S.model.refData); await pg.evaluate(()=>{ window.__t.S.model.refData='2026-12-18'; });
  p=await por(); ok(/esperando o relatório/.test(p),'sem o relatório de domingo/sábado importado: espera ('+p+')');
  await pg.evaluate(r=>{ window.__t.S.model.refData=r; },ref);
  // monta
  await pg.evaluate(async()=>{ await window.__t.autoEnvioTick(); }); for(let i=0;i<30;i++){ await pg.clock.runFor(2000); const st=((T(F.db).auto_envio||{}).CORONEL||{})[dia]; if(st&&st.st!=='montando') break; }
  const st=((T(F.db).auto_envio||{}).CORONEL||{})[dia]||{}; const fila=JSON.parse(JSON.stringify((T(F.db).fila||{}).CORONEL||{})), ids=Object.keys(fila);
  ok(st.st==='pronto'&&st.n>=5&&ids.length===st.n,'montou o automático: '+JSON.stringify({st:st.st,n:st.n,motivo:st.motivo,fila:ids.length}));
  const q930=Date.parse('2026-12-22T09:30:00-03:00');
  ok(ids.length&&ids.every(k=>Date.parse(fila[k].quando)===q930&&fila[k].auto===dia),'todas agendadas para 9h30 ('+(ids[0]&&fila[ids[0]].quando)+')');
  const tA=Date.now(); for(let i=0;i<240;i++){ await pg.waitForTimeout(500); const fq=(T(F.db).fila||{}).CORONEL||{}; if(ids.every(k=>fq[k]&&fq[k].srv)) break; } console.log('  (conferência de '+ids.length+' levou '+((Date.now()-tA)/1000).toFixed(1)+' s de relógio real no teste)');
  await pg.evaluate(()=>window.__nve.nveAprovar()); const f2=JSON.parse(JSON.stringify((T(F.db).fila||{}).CORONEL||{})), ix=JSON.parse(JSON.stringify((T(F.db).fila_srv||{}).CORONEL||{}));
  const nOk=ids.filter(k=>f2[k]&&f2[k].srv&&ix[k]&&ix[k].q===q930).length; ok(nOk===ids.length,'conferidas na hora, com saída às 9h30 no índice do Google ('+nOk+' de '+ids.length+'; '+JSON.stringify(ids.filter(k=>!(f2[k]&&f2[k].srv)).slice(0,2).map(k=>f2[k]&&[f2[k].st,f2[k].aviso,f2[k].envio,f2[k].ctx]))+')');
  // o computador pode fechar: o Google não manda antes das 9h30 e manda depois
  const nEnv=()=>Object.keys((((T(F.db).fila_feita||{}).CORONEL||{})[dia])||{}).filter(k=>T(F.db).fila_feita.CORONEL[dia][k].st==='enviado').length;
  G.setAgora(await agoraPg()); bat(); G.sb.envioNuvem(); ok(nEnv()===0,'antes das 9h30 (Google): nada sai');
  G.setAgora(q930+60e3); bat(); G.sb.envioNuvem(); ok(nEnv()===1,'9h31: 1 enviada (simulada)');
  G.setAgora(q930+121e3); G.sb.envioNuvem(); ok(nEnv()===2,'9h32: 2 enviadas, 1 por minuto');
  ok(!errs.length,'sem erro na tela ('+errs.slice(0,3).join(' | ')+')');
  console.log('\n'+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })().catch(e=>{ console.error(e); process.exit(2); });
