// Marcelo 29/12/2026: pausa de 30/12 a 01/01 (config/filaPausa com data) e volta em 02 e 03/01/2027 com o churrasco na frente;
// domingo 03/01 liberado só por data (até DOMINGO_FIM_H), 25/12 e 01/01 fechados não seguram o "esperando relatório".
// Uso: NODE_PATH=$(npm root -g) node dev/nuvem/teste_festas.js
const B=require('../agente/base.js'), FF=require('./fakefb.js'), GS=require('./gsamb.js');
let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c){ OK++; console.log('  ✓',m); } else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch();
  const {pg,errs}=await B.abrir(br,{agora:'2026-12-30T10:00'});
  const ev=(f,...a)=>pg.evaluate(([f,a])=>window.__t[f].apply(null,a),[f,a]);
  const em=async(iso,fn,arg)=>pg.evaluate(([iso,fn,arg])=>{ const d=new Date(iso); return window.__t[fn].apply(null,[d].concat(arg||[])); },[iso,fn,arg]);
  // janela
  ok(await em('2027-01-03T10:00:00-03:00','foraDoHorario')===false,'domingo 03/01 10h: dentro da janela');
  ok(await em('2027-01-03T08:30:00-03:00','foraDoHorario')===true,'domingo 03/01 8h30: fora');
  ok(await em('2027-01-03T11:50:00-03:00','foraDoHorario')===false,'domingo 03/01 11h50: dentro');
  ok(await em('2027-01-03T12:00:00-03:00','foraDoHorario')===true,'domingo 03/01 12h: fora (mensagens até 12h, entregas até 13h)');
  ok(await em('2026-12-27T10:00:00-03:00','foraDoHorario')===true,'domingo comum (27/12) 10h: fora, como antes');
  ok(await em('2027-01-10T10:00:00-03:00','foraDoHorario')===true,'domingo 10/01 10h: fora, como antes');
  ok(await em('2027-01-02T18:30:00-03:00','foraDoHorario')===false,'sábado 02/01 18h30: dentro, como antes');
  const pa=async iso=>pg.evaluate(iso=>new Date(window.__t.proxAbertura(Date.parse(iso))).toISOString(),iso);
  ok(await pa('2027-01-02T19:30:00-03:00')==='2027-01-03T12:00:00.000Z','sábado 19h30 → domingo 03/01 9h');
  ok(await pa('2027-01-03T07:00:00-03:00')==='2027-01-03T12:00:00.000Z','domingo 03/01 7h → 9h do mesmo dia');
  ok(await pa('2027-01-03T12:30:00-03:00')==='2027-01-04T12:00:00.000Z','domingo 03/01 12h30 → segunda 9h (como antes depois de sábado)');
  ok(await pa('2026-12-26T19:30:00-03:00')==='2026-12-28T12:00:00.000Z','sábado comum 19h30 → segunda 9h, como antes');
  // relatório
  ok(await ev('aeDiaRelatorio','2027-01-02')==='2026-12-31','sábado 02/01 exige o relatório até 31/12 (01/01 fechado)');
  ok(await ev('aeDiaRelatorio','2027-01-03')==='2027-01-02','domingo 03/01 exige o relatório de sábado 02/01');
  ok(await ev('aeDiaRelatorio','2026-12-30')==='2026-12-29','quarta comum: ontem, como antes');
  ok(await ev('aeDiaRelatorio','2026-12-29')==='2026-12-27','terça: pula a segunda, como antes');
  ok(await ev('aeDiaRelatorio','2026-12-26')==='2026-12-24','sábado 26/12: 25/12 fechado');
  // automático ligado só nos dias certos
  await pg.evaluate(()=>{ window.__t.S.cfg.autoEnvio={lojas22:{CORONEL:true,CORREAS:true,BINGEN:true},v522:1,inicio:'2027-01-02',fim:'2027-01-31',max:60}; });
  ok(await ev('aeAtivaHoje','CORONEL','2026-12-30')===false,'30/12 desligado (início 02/01)');
  ok(await ev('aeAtivaHoje','CORONEL','2026-12-31')===false,'31/12 desligado');
  ok(await ev('aeAtivaHoje','CORONEL','2027-01-01')===false,'01/01 desligado');
  ok(await ev('aeAtivaHoje','CORONEL','2027-01-02')===true,'02/01 ligado');
  ok(await ev('aeAtivaHoje','CORONEL','2027-01-03')===true,'domingo 03/01 ligado');
  ok(await ev('aeAtivaHoje','CORONEL','2027-01-10')===false,'domingo 10/01 desligado');
  ok(await ev('aeAtivaHoje','CORONEL','2027-01-04')===false,'segunda 04/01 desligado');
  // linhas e ordem
  ok((await ev('aeLinhasDia','2027-01-03')).indexOf('churrasco')>=0,'domingo 03/01 tem churrasco');
  ok((await ev('aeLinhasDia','2027-01-05')).indexOf('churrasco')<0,'terça 05/01 sem churrasco, como antes');
  ok((await ev('churrascoForte','2027-01-02'))&&(await ev('churrascoForte','2026-12-24'))&&!(await ev('churrascoForte','2027-01-09')),'churrasco forte só em 24/12, 02/01 e 03/01');
  // pausa com data
  await pg.evaluate(()=>{ window.__t.S.cfg.filaPausa={CORONEL:'2027-01-02T09:00:00-03:00',CORREAS:'2027-01-02T09:00:00-03:00',BINGEN:'2027-01-02T09:00:00-03:00'}; });
  ok(await ev('filaPausada','CORONEL')===true,'30/12 10h: fila da Coronel pausada');
  const p=await ev('aePorque','CORONEL'); ok(/desligado hoje|pausada/.test(p),'30/12: o automático não monta ('+p+')');
  await pg.clock.setSystemTime(new Date('2027-01-02T09:01:00-03:00'));
  ok(await ev('filaPausada','BINGEN')===false,'02/01 9h01: a pausa acabou sozinha');
  // ordem do automático em 02/01
  const fx=await pg.evaluate(()=>['a:posvenda','a:churrasco:repor','a:churrasco:apresentar','a:dia:repor','a:dia:voltar','a:dia:apresentar','a:churrasco:voltar','a:hamb:convite'].map(c=>window.__t.aeFaixa(c)));
  ok(JSON.stringify(fx)==='[0,1,1,2,3,4,5,6]','02/01: pós-venda, churrasco, dia a dia, churrasco voltar, hambúrguer ('+fx+')');
  const mix=await pg.evaluate(()=>window.__t.aeMistura([{ctx:'a:hamb:convite'},{ctx:'a:dia:repor'},{ctx:'a:churrasco:repor'},{ctx:'a:posvenda'}]).map(x=>x.ctx.split(':').slice(1).join(':')));
  ok(mix.join(',')==='posvenda,churrasco:repor,dia:repor,hamb:convite','mistura em 02/01 põe o churrasco antes do dia a dia ('+mix+')');
  const mix2=await pg.evaluate(()=>window.__t.aeMistura(['c1','c2','c3','c4'].map(n=>({ctx:n+':churrasco:repor'})).concat(['d1','d2','d3'].map(n=>({ctx:n+':dia:repor'})))).map(x=>x.ctx[0]).join(''));
  ok(mix2==='ccdccdd','02/01: 2 de churrasco para 1 do dia a dia ('+mix2+')');
  await pg.clock.setSystemTime(new Date('2027-01-03T10:00:00-03:00'));
  const pd=await ev('aePorque','CORONEL'); ok(!/domingo/.test(pd),'domingo 03/01 10h: não barra por ser domingo ('+pd+')');
  await pg.clock.setSystemTime(new Date('2027-01-05T10:00:00-03:00'));
  const fx2=await pg.evaluate(()=>['a:posvenda','a:dia:repor','a:churrasco:repor','a:hamb:convite'].map(c=>window.__t.aeFaixa(c)));
  ok(JSON.stringify(fx2)==='[0,0,3,3]','05/01: ordem de antes ('+fx2+')');
  await pg.clock.setSystemTime(new Date('2026-12-24T10:00:00-03:00'));
  const fx3=await pg.evaluate(()=>['a:posvenda','a:dia:repor','a:churrasco:repor','a:dia:voltar','a:hamb:convite'].map(c=>window.__t.aeFaixa(c)));
  ok(JSON.stringify(fx3)==='[0,0,0,1,3]','24/12: ordem do Natal igual à de antes ('+fx3+')');
  // Google (Codigo.gs): mesma janela
  const G=GS.criar(FF.criar(),{agora:Date.now()}), fj=G.sb.nveForaJanela_;
  ok(fj({dow:7,dia:'2027-01-03',h:10})===false,'Google: domingo 03/01 10h envia');
  ok(fj({dow:7,dia:'2027-01-03',h:12})===true&&fj({dow:7,dia:'2027-01-03',h:11.9})===false,'Google: domingo 03/01 até 12h');
  ok(fj({dow:7,dia:'2027-01-03',h:8.5})===true,'Google: domingo 03/01 8h30 não envia');
  ok(fj({dow:7,dia:'2026-12-27',h:10})===true,'Google: domingo comum não envia');
  ok(fj({dow:6,dia:'2027-01-02',h:18.5})===false&&fj({dow:6,dia:'2027-01-02',h:19})===true,'Google: sábado como antes');
  ok(!errs.length,'sem erro na página'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  console.log('\n'+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0);
})().catch(e=>{ console.error(e); process.exit(2); });
