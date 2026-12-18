// Ajustes do Marcelo em 17/12: "o copalombo", linguiça de pernil "o pacote com 700 g", churrasco sem "repor", produto de entrada variado.
// Uso: NODE_PATH=$(npm root -g) node dev/agente/teste3.js
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch(); const dados=h=>{ const imp=B.dados(h), L=imp.linhas, add=n=>new Date(Date.parse(h+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
    const novos=[['000201','CONTRA GRILL ANGUS',99.9],['000202','MAMINHA ANGUS',89.9],['000203','FRALDINHA RED',79.9],['000204','ANCHO ANGUS',119.9],['000205','COPALOMBO',39.9],['000206','LINGUICA DE PERNIL',28.9],['000207','PATINHO HB',74.9]];
    ['001','002','003'].forEach((lj,j)=>{ novos.forEach((p,k)=>{ [1,2,1.5].forEach((q,z)=>{ L.push([add(-1-z),lj,'DN'+j+k+z,'CLIENTE PRECO '+['UM','DOIS','TRES'][j],p[0],p[1],q,p[2],Math.round(q*p[2]*100)/100,0,'98'+j]); }); }); });
    // clientes que compram picanha toda sexta (dia certo de churrasco)
    Object.keys(imp.clientes).slice(0,45).forEach((cod,i)=>{ const n=imp.clientes[cod].nome, lj=['001','002','003'][i%3]; for(let w=2;w<=7;w++) L.push([add(-7*w),lj,'DC'+i+'_'+w,n,'000106','PICANHA ANGUS',1.2,159.9,191.88,0,cod]); });
    // outros clientes já levaram um dos cortes novos (o ranking de entrada olha quem compra junto)
    Object.keys(imp.clientes).slice(60,170).forEach((cod,i)=>{ const n=imp.clientes[cod].nome, lj=['001','002','003'][i%3], p=novos[Math.floor(i/3)%4]; L.push([add(-40-(i%20)),lj,'DE'+i,n,p[0],p[1],1,p[2],p[2],0,cod]); });
    imp.nLinhas=L.length; return imp; };
  const {pg,errs}=await B.abrir(br,{agora:'2026-12-18T10:30',dados}); console.log('== sexta 18/12 10h30');
  const r=await pg.evaluate(()=>{ const A=window.__ag, P=window.__pt, m=P.S.model, o={}; P.S.cfg.redator={ligado:true,v2:{lojas:{CORONEL:true,CORREAS:true,BINGEN:true}}};
    o.fem=[A.fem('COPALOMBO'),A.fem('COPALOMBO DIA A DIA'),A.fem('COPA'),A.fem('PICANHA')];
    o.un=[A.agUn({produto:'LINGUICA DE PERNIL'},'a unidade'),A.agUn({produto:'LING PERNIL C/ ALHO'},'un'),A.agUn({produto:'HB PATINHO'},'un'),A.agUn({produto:'PATINHO'},'kg'),A.agUn({produto:'LINGUICA DE PERNIL'},'o kg')];
    o.obj=[A.agObj('churrasco','repor'),A.agObj('churrasco','voltar'),A.agObj('dia','repor'),A.agObj('hamb','convite')];
    o.ch=[]; o.dia=[]; o.ent={}; o.entN=0; o.erros=[];
    m.lista.forEach(c=>{ [['churrasco','repor',o.ch],['dia','repor',o.dia]].forEach(x=>{ if(x[2].length>=12) return; try{ const ctx='pronta:'+x[0]+':'+x[1], sg=P.sgPronta(c,ctx); if(!sg||!sg.mensagem||!A.rdProdutos(c,sg,x[1]).length) return; const b=A.agBriefDe(c,sg,x[0],x[1]); x[2].push({o:b.objetivo,ab:b.abordagem,t:b.abordagemTxt,f:b.fecho,p:b.produtos}); }catch(e){ o.erros.push(String(e&&e.message)); } });
      ['dia','churrasco','hamb'].forEach(l=>{ try{ const sg=P.sgPronta(c,'pronta:'+l+':apresentar'); if(!sg||!sg.mensagem) return; const p=A.rdProdutos(c,sg,'apresentar')[0]; if(!p) return; o.entN++; const k=l+'|'+c.loja; (o.ent[k]=o.ent[k]||{})[p.nome||p.produto]=1; }catch(e){ o.erros.push(String(e&&e.message)); } }); });
    return o; });
  ok(r.fem[0]===false&&r.fem[1]===false&&r.fem[2]===true&&r.fem[3]===true,'o copalombo (masculino); a copa e a picanha continuam femininas '+JSON.stringify(r.fem));
  ok(r.un[0]==='o pacote com 700 g'&&r.un[1]==='o pacote com 700 g'&&r.un[2]==='a unidade'&&r.un[3]==='o kg'&&r.un[4]==='o kg','unidade do preço '+JSON.stringify(r.un));
  ok(r.obj.join()==='churrasco,voltar,repor,convite','objetivo que vai para a IA '+r.obj);
  ok(r.ch.length>0&&r.ch.every(x=>x.o==='churrasco'&&!/semana|de sempre/i.test(x.t.replace(/nada de.*$/i,''))&&!/semana/i.test(x.f)),'churrasco: '+r.ch.length+' fichas, todas convite para o churrasco, sem semana/de sempre '+JSON.stringify(r.ch.filter(x=>x.o!=='churrasco').slice(0,2)));
  ok(r.dia.length>0&&r.dia.every(x=>x.o==='repor'),'dia a dia continua repor ('+r.dia.length+')');
  ok(r.ch.concat(r.dia).every(x=>x.p.every(p=>p.artigo==='o'||p.artigo==='a')),'todo produto da ficha leva o artigo');
  const v=Object.keys(r.ent).map(k=>k+': '+Object.keys(r.ent[k]).length); console.log('   entrada:',v.join(', ')); ok(r.entN>0&&Object.keys(r.ent).some(k=>Object.keys(r.ent[k]).length>=3),'produto de entrada varia ('+r.entN+' clientes; produtos diferentes por linha e loja: '+v.join(', ')+')');
  // retorno do Marcelo (17/12 tarde): nome inteiro do subproduto, "sempre" raro, churrasco sem repor/semana, nada de "como tem passado", preço quando a ficha manda, saudação variada
  const r2=await pg.evaluate(()=>{ const A=window.__ag, P=window.__pt, m=P.S.model, o={curto:[],passado:[],sempre:[],ch:[],semPreco:[],bons:[],ola:0,bom:0,erros:[]};
    const corpoBom=(c,sg,l,ob)=>{ const b=A.agBriefDe(c,sg,l,ob), ps=b.produtos||[]; if(!ps.length) return null; const n0=ps[0].nome, N0=n0.charAt(0).toUpperCase()+n0.slice(1); const sm=ob==='repor'&&l==='dia'&&!sg.convite?' para esta semana':''; return b.precoObrig?N0+' está por [preço]. Vai querer'+sm+'?':ps.length>1?'Posso anotar o seu pedido de '+n0+' e '+ps[1].nome+sm+'?':'Vai querer '+ps[0].artigo+' '+n0+sm+'?'; };
    m.lista.forEach(c=>{ try{ const sg=P.sgPronta(c,'pronta:dia:repor'); if(sg&&sg.mensagem&&!sg.semTema&&A.rdProdutos(c,sg,'repor').length){ const p0=A.rdProdutos(c,sg,'repor')[0], nm=p0.nome, w=nm.split(' ');
          const bom=corpoBom(c,sg,'dia','repor'); if(bom&&o.bons.length<60){ const rb=A.rdMontar(c,sg,'dia','repor',bom,true); o.bons.push(rb.ok?'':rb.motivo+' | '+bom); if(rb.ok){ if(/^Olá, /.test(rb.txt)) o.ola++; else if(/^(Bom dia|Boa tarde|Boa noite), /.test(rb.txt)) o.bom++; } }
          if(w.length>1&&/^(patinho|alcatra|frango)$/i.test(w[0])&&o.curto.length<8){ const rc=A.rdMontar(c,sg,'dia','repor','Vai querer o '+w[0]+' nesta semana?',true); o.curto.push((rc.ok?'PASSOU':rc.motivo)+' ['+nm+']'); }
          if(o.passado.length<5){ const rp=A.rdMontar(c,sg,'dia','repor','Como você tem passado? Posso anotar '+nm+'?',true); o.passado.push(rp.ok?'PASSOU':rp.motivo); }
          if(o.sempre.length<40){ const rs=A.rdMontar(c,sg,'dia','repor',(bom||'').replace(/\. Vai querer para esta semana\?$/,' como sempre. Vai querer para esta semana?').replace(/\?$/,' de sempre?'),true); o.sempre.push([A.agSempreOk(c),rs.ok,rs.ok?'':rs.motivo]); }
          const bS=A.agBriefDe(c,sg,'dia','repor'); if(bS.precoObrig&&o.semPreco.length<5){ const rn=A.rdMontar(c,sg,'dia','repor','Vai querer '+nm+' para esta semana?',true); o.semPreco.push(rn.ok?'PASSOU':rn.motivo); } }
        const sc=P.sgPronta(c,'pronta:churrasco:repor'); if(sc&&sc.mensagem&&!sc.semTema&&A.rdProdutos(c,sc,'repor').length&&o.ch.length<8){ const n2=A.rdProdutos(c,sc,'repor')[0].nome; ['Hora de repor '+n2+'. Vai querer?','Posso anotar '+n2+' para esta semana?'].forEach(t=>{ const rc2=A.rdMontar(c,sc,'churrasco','repor',t,true); o.ch.push(rc2.ok?'PASSOU: '+t:rc2.motivo); }); }
      }catch(e){ o.erros.push(String(e&&e.message)); } }); return o; });
  ok(r2.bons.length>=10&&r2.bons.every(x=>!x),'corpo certo (nome inteiro, preço quando a ficha manda) passa: '+r2.bons.length+' '+JSON.stringify(r2.bons.filter(x=>x).slice(0,3)));
  ok(r2.curto.length>0&&r2.curto.every(x=>/incompleto/.test(x)),'nome encurtado ("patinho" no lugar de "patinho moído") é recusado '+JSON.stringify(r2.curto.slice(0,4)));
  ok(r2.passado.length>0&&r2.passado.every(x=>x!=='PASSOU'),'"como você tem passado" é recusado '+JSON.stringify(r2.passado.slice(0,2)));
  const sN=r2.sempre.filter(x=>!x[0]), sS=r2.sempre.filter(x=>x[0]); ok(sN.length>0&&sN.every(x=>!x[1]&&/sempre/.test(x[2])),'"sempre" recusado para quem não pode ('+sN.length+') '+JSON.stringify(sN.filter(x=>x[1]).slice(0,2))); ok(sS.length<r2.sempre.length/2,'"de sempre" liberado para poucos: '+sS.length+' de '+r2.sempre.length);
  ok(r2.ch.length>0&&r2.ch.every(x=>!/^PASSOU/.test(x)),'churrasco com "repor" ou "semana" é recusado '+JSON.stringify(r2.ch.slice(0,4)));
  ok(r2.semPreco.length>0&&r2.semPreco.every(x=>/faltou o preço/.test(x)),'ficha com preço obrigatório: mensagem sem preço é recusada '+JSON.stringify(r2.semPreco.slice(0,2)));
  const r3=await pg.evaluate(()=>{ const A=window.__ag, P=window.__pt, m=P.S.model, k=Object.keys(m.produtos).find(x=>m.produtos[x].produto==='PATINHO HB'), o={k:!!k,resp:[],lemb:[]}; if(k){ o.l=A.linhaMsgDe(k); o.fora=A.outraLinhaMsg('hamb',{itens:[{chave:k,produto:'PATINHO HB',nome:'patinho para hambúrguer'}]},'Boa tarde, Ana! O patinho para hambúrguer está por R$ 74,90 o kg. Posso anotar?'); }
    m.lista.forEach(c=>{ try{ const sg=P.sgPronta(c,'pronta:dia:repor'); if(!sg||!sg.mensagem||sg.semTema||!A.rdProdutos(c,sg,'repor').length) return; const b=A.agBriefDe(c,sg,'dia','repor'), ps=b.produtos, base=(b.precoObrig?ps[0].nome.charAt(0).toUpperCase()+ps[0].nome.slice(1)+' está por [preço].':'Tem '+ps.map(p=>p.nome).join(' e ')+'.'); if(o.resp.length<60){ const r=A.rdMontar(c,sg,'dia','repor',base+' Basta responder por aqui.',true); o.resp.push([/responder por aqui/.test(b.fecho),r.ok,r.ok?'':r.motivo]); } if(o.lemb.length<60){ const r=A.rdMontar(c,sg,'dia','repor','Lembrei de você: '+base.charAt(0).toLowerCase()+base.slice(1)+' Vai querer para esta semana?',true); o.lemb.push([A.agLembreiOk(c),r.ok,r.ok?'':r.motivo]); } }catch(e){} }); return o; });
  ok(r3.k&&r3.l==='hamb'&&!r3.fora,'patinho para hambúrguer é da linha Hambúrguer e não é barrado como outra linha '+JSON.stringify([r3.l,r3.fora]));
  ok(r3.resp.length>0&&r3.resp.every(x=>!x[1]&&/fecho gasto/.test(x[2])),'"basta responder por aqui" é sempre recusado (retorno das 52): '+r3.resp.length+' '+JSON.stringify(r3.resp.filter(x=>x[1]).slice(0,2)));
  const lN=r3.lemb.filter(x=>!x[0]); ok(lN.length>0&&lN.every(x=>!x[1])&&r3.lemb.filter(x=>x[0]).length<r3.lemb.length/4,'"lembrei de você" raro e recusado fora do sorteio: '+r3.lemb.filter(x=>x[0]).length+' de '+r3.lemb.length);
  ok(r2.ola>0&&r2.bom>r2.ola,'saudação varia: '+r2.bom+' "Bom dia" e '+r2.ola+' "Olá"'); ok(!r2.erros.length,'sem erro nas regras novas '+JSON.stringify(r2.erros.slice(0,3)));
  ok(!r.erros.length,'sem erro '+JSON.stringify(r.erros.slice(0,3))); ok(!errs.length,'sem erro na página '+JSON.stringify(errs.slice(0,3)));
  console.log('\nAJUSTES 17/12: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
