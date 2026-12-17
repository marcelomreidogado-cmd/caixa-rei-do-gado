// Ajustes do Marcelo em 17/12: "o copalombo", linguiça de pernil "o pacote com 700 g", churrasco sem "repor", produto de entrada variado.
// Uso: NODE_PATH=$(npm root -g) node dev/agente/teste3.js
const B=require('./base.js'); let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
(async()=>{ const br=await B.chromium.launch(); const dados=h=>{ const imp=B.dados(h), L=imp.linhas, add=n=>new Date(Date.parse(h+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
    const novos=[['000201','CONTRA GRILL ANGUS',99.9],['000202','MAMINHA ANGUS',89.9],['000203','FRALDINHA RED',79.9],['000204','ANCHO ANGUS',119.9],['000205','COPALOMBO',39.9],['000206','LINGUICA DE PERNIL',28.9]];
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
  ok(!r.erros.length,'sem erro '+JSON.stringify(r.erros.slice(0,3))); ok(!errs.length,'sem erro na página '+JSON.stringify(errs.slice(0,3)));
  console.log('\nAJUSTES 17/12: '+OK+' ok, '+FALHA.length+' falha(s)'); await br.close(); process.exit(FALHA.length?1:0); })();
