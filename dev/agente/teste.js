// Prova de fogo do porteiro (etapa 1 do novo agente): erros plantados têm de ser 100% barrados e as mensagens boas têm de passar.
// Uso: NODE_PATH=$(npm root -g) node dev/agente/teste.js
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
const UAZ='https://uaz.teste.local';
async function comEnvio(pg,ctx,lojas){ await ctx.route(UAZ+'/**',r=>/\/sse/.test(r.request().url())?r.abort():r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({instance:{status:'connected'},status:{connected:true,loggedIn:true}})}));
  await pg.evaluate(a=>{ const inst={}; a.l.forEach(l=>inst[l]={url:a.u,token:'t',ativo:true}); localStorage.setItem('cesta_uazapi',JSON.stringify({inst:inst,intMin:5,intMax:5})); },{l:lojas,u:UAZ}); }
(async()=>{ const br=await B.chromium.launch();
  // ---------- 1. quarta-feira 16/12, 10h30 (o dia do erro real) ----------
  { const {pg,ctx,F,errs}=await B.abrir(br,{agora:'2026-12-16T10:30',alerta:true}); console.log('== quarta 16/12 10h30');
    const r=await pg.evaluate(()=>{ const P=window.__pt, m=P.S.model, out={boas:0,total:0,falsoPos:[],plant:{},semAlvo:0,ex:{}};
      const troca=(sg,f)=>Object.assign({},sg,{mensagem:f(sg.mensagem)});
      const corpo=(t,f)=>{ const ls=t.split('\n'); ls[0]=f(ls[0]); return ls.join('\n'); };
      const outro=(c)=>m.lista.filter(x=>x.nome.split(' ')[0]!==c.nome.split(' ')[0]&&!/PRECO/.test(x.nome))[0].nome.split(' ')[0];
      const outraLoja=(c)=>c.loja==='BINGEN'?'Coronel':'Bingen';
      const PL={ dia:(c,sg)=>troca(sg,t=>corpo(t,l=>l.replace(/([!?.])\s/,'$1 Passando para desejar uma excelente quinta-feira. '))),
        dia2:(c,sg)=>troca(sg,t=>corpo(t,l=>l+' Sexta pede churrasco!')),
        amanha:(c,sg)=>troca(sg,t=>corpo(t,l=>l+' Amanhã tem mais.')),
        nome:(c,sg)=>troca(sg,t=>t.replace(/^(Bom dia|Boa tarde|Boa noite|Olá|Oi),\s*[^!?.,\n]+/,'$1, '+outro(c).charAt(0)+outro(c).slice(1).toLowerCase())),
        loja:(c,sg)=>troca(sg,t=>t.replace(/Rei do Gado [A-Za-zÀ-ÿ]+/,'Rei do Gado '+outraLoja(c))),
        lojaCorpo:(c,sg)=>troca(sg,t=>corpo(t,l=>l+' Aqui no Rei do Gado '+outraLoja(c)+' está tudo pronto.')),
        preco:(c,sg)=>troca(sg,t=>corpo(t,l=>l.replace(/ Está saindo a R\$[^.]*\./,'')+' Está saindo a R$ 79,90 o kg.')),
        precoCentavo:(c,sg)=>troca(sg,t=>corpo(t,l=>l.replace(/ Está saindo a R\$[^.]*\./,'')+' Está saindo a R$ 72,89 o kg.')),
        campo:(c,sg)=>troca(sg,t=>corpo(t,l=>l+' Vai precisar de [produto]?')),
        campo2:(c,sg)=>troca(sg,t=>corpo(t,l=>l+' {itens}')),
        cru:(c,sg)=>troca(sg,t=>corpo(t,l=>l.replace(/,\s*[^!?.,\n]+!/,', undefined!'))),
        vazia:(c,sg)=>troca(sg,t=>'   ') };
      Object.keys(PL).forEach(k=>out.plant[k]={n:0,barr:0,grave:0,tipos:{}});
      m.lista.forEach(c=>{ let sg; try{ sg=P.sugestoes(c); }catch(e){ return; } if(!sg||!sg.mensagem) return; out.total++; const ps=P.podeSair(c,sg,'hoje',{}); if(!ps.ok){ if(ps.tipo==='porteiro') out.falsoPos.push(c.nome+': '+ps.motivo+' | '+sg.mensagem.split('\n')[0]); return; } out.boas++;
        Object.keys(PL).forEach(k=>{ let s2; try{ s2=PL[k](c,sg); }catch(e){ return; } if(P.textoFinal(s2.mensagem,s2)===P.textoFinal(sg.mensagem,sg)){ out.semAlvo++; return; } const p2=P.podeSair(c,s2,'hoje',{}); const o=out.plant[k]; o.n++; if(!p2.ok) o.barr++; if(p2.tipo==='porteiro'&&p2.grave) o.grave++; o.tipos[p2.tipo||'ok']=(o.tipos[p2.tipo||'ok']||0)+1; if(!out.ex[k]) out.ex[k]=(p2.motivo||'PASSOU')+' ← '+s2.mensagem.split('\n').slice(0,2).join(' / ').slice(0,170); }); });
      return out; });
    ok(r.boas>=20,'mensagens boas suficientes para a prova ('+r.boas+' de '+r.total+')'); ok(r.falsoPos.length===0,'nenhuma mensagem boa barrada pelo porteiro: '+r.falsoPos.slice(0,3).join(' || '));
    Object.keys(r.plant).forEach(k=>{ const o=r.plant[k]; ok(o.n>=10&&o.barr===o.n,'erro plantado "'+k+'": '+o.barr+' de '+o.n+' barrados '+JSON.stringify(o.tipos)+' — '+r.ex[k]); });
    if(process.env.VER) console.log(JSON.stringify(r.ex,null,1));
    // texto editado pela equipe (1 a 1): o dia da semana é decisão de quem escreveu, mas campo vazio e loja errada continuam barrados
    const ed=await pg.evaluate(()=>{ const P=window.__pt, m=P.S.model; const c=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return P.podeSair(x,s,'hoje',{}).ok; }catch(e){ return false; } })[0], sg=P.sugestoes(c), base=sg.mensagem.split('\n');
      const t1=[base[0].replace(/[^!]*$/,'')+' Na quinta chega a costela que você pediu.'].concat(base.slice(1)).join('\n'), t2=[base[0]+' {nome}'].concat(base.slice(1)).join('\n');
      return {dia:P.podeSair(c,sg,'1a1',{msg:t1}),campo:P.podeSair(c,sg,'1a1',{msg:t2})}; });
    ok(ed.dia.tipo!=='porteiro','texto escrito pela equipe citando outro dia não é barrado pelo porteiro ('+ed.dia.tipo+' '+ed.dia.motivo+')'); ok(!ed.campo.ok,'texto da equipe com {campo} é barrado ('+ed.campo.motivo+')');
    // repetição: o mesmo corpo que o cliente recebeu há 3 semanas não volta
    const rep=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const c=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return P.podeSair(x,s,'hoje',{}).ok; }catch(e){ return false; } })[1], sg=P.sugestoes(c), tx=P.textoFinal(sg.mensagem,sg);
      const k=Object.keys(P.S.contatosIdx||{}).length; const cs=(P.S.contatosIdx=P.S.contatosIdx||{}); const chs=[c.chave,'COD:'+c.codigo,c.codigo]; const antigo={id:'x1',chave:c.chave,em:'2026-11-20T13:00:00.000Z',dia:'2026-11-20',msg:tx.replace(/^Bom dia/,'Boa tarde'),canal:'uazapi'};
      const antes=P.contatosDe(c).length; P.S.contatos=P.S.contatos||[]; return {tx,antes,c:{chave:c.chave,nome:c.nome},antigo}; });
    const rep2=await pg.evaluate(a=>{ const P=window.__pt, c=P.S.model.clientes[a.c.chave]||P.S.model.lista.filter(x=>x.chave===a.c.chave)[0]; const o=P.portaMsg(a.tx,c,{sg:P.sugestoes(c)}); const orig=P.contatosDe; return {semHist:o, corpo:P.ptCorpo(a.tx), corpoAnt:P.ptCorpo(a.antigo.msg)}; },rep);
    ok(rep2.semHist===null,'sem histórico o texto passa'); ok(rep2.corpo===rep2.corpoAnt&&rep2.corpo.length>20,'comparação ignora saudação, nome, assinatura e SAIR ('+rep2.corpo.slice(0,60)+')');
    const rep3=await pg.evaluate(a=>{ const P=window.__pt, c=P.S.model.lista.filter(x=>x.chave===a.c.chave)[0], k=P.chavesContato(c)[0], idx=(P.S.contatosIdx=P.S.contatosIdx||{}); const ant=idx[k]; idx[k]=(ant||[]).concat([a.antigo]); const sg=P.sugestoes(c); const o=P.portaMsg(a.tx,c,{sg:sg}); const ps=P.podeSair(c,sg,'1a1',{}); if(ant) idx[k]=ant; else delete idx[k]; return {o,tipo:ps.tipo,grave:ps.grave}; },rep);
    ok(rep3.o&&/mesmo texto/.test(rep3.o.m)&&rep3.o.g===false,'o mesmo corpo que o cliente recebeu em 20/11 (com outra saudação) não volta, e não conta como erro de fato ('+JSON.stringify(rep3)+')');
    const rq=await pg.evaluate(()=>{ const P=window.__pt; P.S.cfg.reconquista={oferta:'picanha a R$ 79,90 o kg'}; const v=P.ptPrecosOk({},'CORONEL'); delete P.S.cfg.reconquista; return v; }); ok(rq.indexOf(79.9)>=0,'preço escrito pela loja na oferta de reconquista (Ajustes) é aceito ('+JSON.stringify(rq)+')');
    // ---------- lote: dois cliques ao mesmo tempo, cliente repetido, variedade e freio ----------
    await comEnvio(pg,ctx,[]); // sem envio ligado: a fila só guarda
    const lot=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='CORONEL'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }); const fn=c=>P.sugestoes(c);
      const l1=boas.slice(0,8).concat(boas.slice(0,3)); const rr=await Promise.all([P.loteUazapi(l1,fn,'CORONEL','sug'),P.loteUazapi(l1,fn,'CORONEL','sug')]); return {n:boas.length,rr,alvo:8}; });
    await pg.clock.runFor(1500); const fila1=((F.db.cesta_rei_do_gado.teste||{}).fila||{}).CORONEL||{}; const ids1=Object.keys(fila1), chs1=ids1.map(k=>fila1[k].chave);
    ok(ids1.length===lot.alvo&&new Set(chs1).size===lot.alvo,'dois cliques ao mesmo tempo + cliente repetido na lista = cada cliente uma vez na fila ('+ids1.length+' itens, '+new Set(chs1).size+' clientes; boas='+lot.n+' rr='+JSON.stringify(lot.rr).slice(0,200)+')');
    ok(ids1.every(k=>/^M_2026-12-16_/.test(k)),'id fixo por cliente e dia ('+ids1.slice(0,2).join(',')+')'); ok(ids1.every(k=>fila1[k].msg&&!/[\[{]/.test(fila1[k].msg)),'o texto gravado na fila é o texto final (computador antigo envia o que está escrito)');
    // lote agendado para sexta: texto que fala de quarta fica de fora, mas não é alarme (o texto estava certo para hoje)
    const ag=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='CORONEL'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }).slice(8,24); const cita={}; boas.forEach((c,j)=>{ if(j%3===0) cita[c.chave]=1; });
      const fn=c=>{ const s=P.sugestoes(c); if(!cita[c.chave]) return s; const ls=s.mensagem.split('\n'); ls[0]+=' Uma excelente quarta-feira!'; return Object.assign({},s,{mensagem:ls.join('\n')}); };
      P.FM.quandoProx='2026-12-18T13:00:00.000Z'; const r=await P.loteUazapi(boas,fn,'CORONEL','sug'); return {n:boas.length,cita:Object.keys(cita).length,r}; });
    await pg.clock.runFor(1500); await new Promise(r=>setTimeout(r,500)); const filaAg=((F.db.cesta_rei_do_gado.teste||{}).fila||{}).CORONEL||{}, nAg=Object.keys(filaAg).filter(k=>/^M_2026-12-18_/.test(k)).length;
    ok(ag.cita>=4&&ag.r&&!ag.r.freio&&nAg===ag.r.n&&nAg>=ag.n-ag.cita-4&&!Object.keys(filaAg).some(k=>/^M_2026-12-18_/.test(k)&&/quarta/i.test(filaAg[k].msg)),'lote agendado para sexta: '+ag.cita+' de '+ag.n+' citam quarta, ficam de fora sem parar o lote ('+nAg+' agendadas; '+JSON.stringify(ag.r)+')');
    ok(!Object.keys((F.db.cesta_rei_do_gado.teste||{}).alertas||{}).length,'lote agendado não gera alarme falso');
    // variedade: o mesmo corpo para 20 clientes = só 6 entram
    const v=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='CORREAS'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }).slice(0,20);
      const fn=c=>{ const s=P.sugestoes(c), ls=s.mensagem.split('\n'); ls[0]=ls[0].replace(/^([^!]*!).*$/,'$1 Passei para lembrar de você. Como estão as coisas por aí?'); return Object.assign({},s,{mensagem:ls.join('\n'),itens:[]}); };
      const r=await P.loteUazapi(boas,fn,'CORREAS','sug'); return {n:boas.length,r}; });
    await pg.clock.runFor(1500); const fila2=((F.db.cesta_rei_do_gado.teste||{}).fila||{}).CORREAS||{};
    ok(v.n>=12&&Object.keys(fila2).length===6,'mesmo texto para '+v.n+' clientes: só 6 entram na fila ('+Object.keys(fila2).length+'; '+JSON.stringify(v.r)+')');
    // freio: 4 de 16 com o dia errado = lote inteiro parado e alerta
    const fr=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='BINGEN'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }).slice(0,16); let i=0; const ruim={}; boas.forEach((c,j)=>{ if(j%4===0) ruim[c.chave]=1; });
      const fn=c=>{ const s=P.sugestoes(c); if(!ruim[c.chave]) return s; const ls=s.mensagem.split('\n'); ls[0]+=' Passando para desejar uma excelente quinta-feira.'; return Object.assign({},s,{mensagem:ls.join('\n')}); };
      const r=await P.loteUazapi(boas,fn,'BINGEN','',{auto:'2026-12-16',ctxDe:()=>'hoje'}); return {n:boas.length,r}; });
    await pg.clock.runFor(2500); await new Promise(r=>setTimeout(r,600)); const fila3=((F.db.cesta_rei_do_gado.teste||{}).fila||{}).BINGEN||{}, al=(F.db.cesta_rei_do_gado.teste||{}).alertas||{};
    ok(fr.n>=12&&fr.r&&fr.r.freio&&fr.r.n===0&&!fr.r.erro&&!fr.r.tentar&&Object.keys(fila3).length===0,'freio: '+fr.n+' mensagens com 1 em 4 no dia errado = nada entra na fila e o automático não fica tentando de novo ('+JSON.stringify(fr.r)+')');
    ok(Object.keys(al).some(k=>/freio_BINGEN_auto/.test(k))&&/porteiro parou/.test(JSON.stringify(al)),'freio gera alerta para o WhatsApp do Marcelo ('+Object.keys(al).join(',')+')');
    // abaixo do freio: 1 de 16 errada = só ela fica de fora
    const fr2=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='BINGEN'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }).slice(0,16); const ruim=boas[2].chave;
      const fn=c=>{ const s=P.sugestoes(c); if(c.chave!==ruim) return s; const ls=s.mensagem.split('\n'); ls[0]+=' Passando para desejar uma excelente quinta-feira.'; return Object.assign({},s,{mensagem:ls.join('\n')}); };
      const r=await P.loteUazapi(boas,fn,'BINGEN','',{auto:'2026-12-16',ctxDe:()=>'hoje'}); return {n:boas.length,r,ruim}; });
    await pg.clock.runFor(2500); const fila4=((F.db.cesta_rei_do_gado.teste||{}).fila||{}).BINGEN||{};
    ok(Object.keys(fila4).length===fr2.r.n&&fr2.r.n>=fr2.n-6&&!fr2.r.freio&&!Object.keys(fila4).some(k=>fila4[k].chave===fr2.ruim)&&!/quinta/i.test(JSON.stringify(fila4)),'1 errada em '+fr2.n+': só ela fica de fora ('+Object.keys(fila4).length+' na fila; '+JSON.stringify(fr2.r)+')');
    ok(errs.length===0,'sem erros de página: '+errs.slice(0,3).join(' | ')); await ctx.close(); }
  // ---------- 2. saída da fila: item gravado por computador antigo com o dia errado não sai ----------
  { const F=B.fakeFb(); const {pg,ctx,errs}=await B.abrir(br,{agora:'2026-12-16T10:40',alerta:true,F}); console.log('== saída da fila (quarta 10h40)'); await comEnvio(pg,ctx,['BINGEN']);
    const prep=await pg.evaluate(()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='BINGEN'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }).slice(0,3);
      return boas.map((c,i)=>{ const s=P.sugestoes(c), o={}; Object.keys(s).forEach(k=>{ if(k!=='cesta'&&typeof s[k]!=='function') o[k]=s[k]; }); let msg=P.textoFinal(s.mensagem,s); const sg=JSON.parse(JSON.stringify(o));
        if(i===0){ msg=msg.replace(/\n/,' Passando para desejar uma excelente quinta-feira.\n'); sg.mensagem=msg; } if(i===1){ msg=msg.replace(/Rei do Gado Bingen/,'Rei do Gado Coronel'); sg.mensagem=msg; }
        return {id:'0antigo'+i,it:{st:'aguardando',ctx:'sug',chave:c.chave,nome:c.nome,numero:P.S.model?(''+c.celular).replace(/\D/g,'').replace(/^/,'55'):'',msg:msg,tipo:'uazapi-lote',sg:sg,extra:{},criado:new Date().toISOString(),por:'pc antigo'}}; }); });
    const t=F.db.cesta_rei_do_gado=F.db.cesta_rei_do_gado||{}; t.teste=t.teste||{}; t.teste.fila={BINGEN:{},CORREAS:{M_x:{st:'enviando',chave:'x',envio:{pc:'outro'}}}};
    const cf=await pg.evaluate(async()=>window.__pt.ptCriarFixos('CORREAS',{M_x:{st:'aguardando',chave:'x'},M_y:{st:'aguardando',chave:'y'}})); await new Promise(r=>setTimeout(r,300));
    ok(cf===1&&t.teste.fila.CORREAS.M_x.st==='enviando'&&t.teste.fila.CORREAS.M_y&&t.teste.fila.CORREAS.M_y.st==='aguardando','id fixo nunca escreve por cima de item que outro computador já está enviando (criados: '+cf+')'); delete t.teste.fila.CORREAS;
    // erro de fato que ficou nos cartões (antes da lista do automático) também aciona o freio
    const cz=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model; const boas=m.lista.filter(x=>{ try{ const s=P.sugestoes(x); return x.loja==='CORONEL'&&P.podeSair(x,s,'sug',{}).ok; }catch(e){ return false; } }); const ruins=boas.slice(0,5), lista=boas.slice(5,17);
      ruins.forEach(c=>{ const s=P.sugestoes(c), ls=s.mensagem.split('\n'); ls[0]+=' Passando para desejar uma excelente quinta-feira.'; P.podeSair(c,Object.assign({},s,{mensagem:ls.join('\n'),vh:'plantado'}),'hoje',{}); });
      const g=P.ptGravesLoja('CORONEL',{}).length; const r=await P.loteUazapi(lista,c=>P.sugestoes(c),'CORONEL','',{auto:'2026-12-16',ctxDe:()=>'hoje'}); return {g,n:lista.length,r}; });
    await pg.clock.runFor(1500); await new Promise(r=>setTimeout(r,500));
    ok(cz.g===5&&cz.r&&cz.r.freio&&!Object.keys(t.teste.fila.CORONEL||{}).length&&Object.keys(t.teste.alertas||{}).some(k=>/freio_CORONEL_auto/.test(k)),'5 clientes com o dia errado nos cartões + 12 bons no automático = freio e alerta ('+JSON.stringify(cz).slice(0,260)+')'); prep.forEach(x=>t.teste.fila.BINGEN[x.id]=x.it);
    await pg.evaluate(async()=>{ const P=window.__pt; P.S.perfisOk=true; await P.processarFila('BINGEN'); }).catch(e=>console.log('proc',e.message)); for(let i=0;i<30;i++){ await pg.clock.runFor(3000); if(!Object.keys((t.teste.fila||{}).BINGEN||{}).length) break; }
    const feita=((t.teste.fila_feita||{}).BINGEN||{})['2026-12-16']||{}, al=t.teste.alertas||{};
    const f0=feita['0antigo0']||{}, f1=feita['0antigo1']||{}, f2=feita['0antigo2']||{};
    ok(f0.st==='pulado'&&/quinta/.test(f0.info||''),'saída: "excelente quinta-feira" na quarta é pulada ('+f0.st+' — '+f0.info+')');
    ok(f1.st==='pulado'&&/porteiro/i.test(f1.info||''),'saída: assinatura de outra loja é pulada ('+f1.st+' — '+f1.info+')');
    ok(f2.st==='enviado','saída: a mensagem certa sai ('+f2.st+' — '+(f2.info||'')+'; fila='+JSON.stringify(Object.keys((t.teste.fila||{}).BINGEN||{}))+')');
    ok(Object.keys(al).some(k=>/porteiro_BINGEN/.test(k)),'saída: erro de fato segurado avisa o Marcelo ('+Object.keys(al).join(',')+')');
    ok(errs.length===0,'sem erros de página: '+errs.slice(0,3).join(' | ')); await ctx.close(); }
  // ---------- 3. falsos positivos em outros dias e horas: tudo o que o motor monta hoje tem de passar pelo porteiro ----------
  for(const ag of ['2026-12-15T09:40','2026-12-17T10:30','2026-12-18T16:30','2026-12-19T16:10','2026-12-20T11:00','2026-12-31T10:00','2027-01-05T10:00']){ const {pg,ctx,errs}=await B.abrir(br,{agora:ag});
    const r=await pg.evaluate(async()=>{ const P=window.__pt, m=P.S.model, o={tot:0,ok:0,port:[],sim:{}}; m.lista.forEach(c=>{ let sg; try{ sg=P.sugestoes(c); }catch(e){ return; } if(!sg||!sg.mensagem) return; o.tot++; const ps=P.podeSair(c,sg,'hoje',{}); if(ps.ok) o.ok++; else if(ps.tipo==='porteiro') o.port.push(c.nome+': '+ps.motivo+' ← '+sg.mensagem.split('\n')[0].slice(0,120)); });
      for(const l of ['CORONEL','CORREAS','BINGEN']){ try{ const s=await P.aeSimular(l); o.sim[l]={n:s&&s.n,fora:s&&s.fora,barr:s&&s.barrados,mb:s&&s.motivosB}; (s&&s.itens||[]).forEach(it=>{ const c=m.clientes[it.chave]; }); }catch(e){ o.sim[l]={erro:e.message}; } } return o; });
    console.log('  ',ag,JSON.stringify(r).slice(0,600)); ok(r.port.length===0,ag+': nenhuma mensagem do motor barrada pelo porteiro ('+r.port.slice(0,2).join(' || ')+')');
    ok(!/[Pp]orteiro|mesmo texto|nome da sauda|não é o do relatório|campo sem preencher/.test(JSON.stringify(r.sim)),ag+': simulação do automático sem barrados do porteiro '+JSON.stringify(r.sim).slice(0,300)); ok(errs.length===0,ag+': sem erros de página: '+errs.slice(0,2).join(' | ')); await ctx.close(); }
  await br.close(); console.log('\nPORTEIRO:',OK,'ok,',FALHA.length,'falha(s)'); if(FALHA.length){ FALHA.forEach(f=>console.log(' -',f)); process.exit(1); } })();
