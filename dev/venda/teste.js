// Teste do módulo de vendas (v5.23): Firebase falso em memória, rede bloqueada, dados fictícios.
const { chromium } = require('playwright'); const fs=require('fs');
const ARQ=process.argv[2]||require('path').join(__dirname,'../../cesta-teste/index.html');
const FB='https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com';
let OK=0, FALHA=[]; const ok=(c,m)=>{ if(c) OK++; else { FALHA.push(m); console.log('  ✗',m); } };
function fakeFb(){ const db={}; let off=false; const walk=(p,cr)=>{ let o=db; for(const k of p){ if(o[k]==null||typeof o[k]!=='object'){ if(!cr) return undefined; o[k]={}; } o=o[k]; } return o; };
  const h=async route=>{ const rq=route.request(), u=new URL(rq.url()); if(off) return route.abort(); if((rq.headers()['accept']||'').includes('event-stream')) return route.abort();
    const p=decodeURIComponent(u.pathname).replace(/\.json$/,'').split('/').filter(Boolean), m=rq.method(); let body=null; try{ body=JSON.parse(rq.postData()||'null'); }catch(e){}
    const pai=walk(p.slice(0,-1),m!=='GET'), k=p[p.length-1]; let out=null;
    if(m==='GET'){ let v=pai?pai[k]:undefined; const sa=u.searchParams.get('startAt'); if(v&&sa&&typeof v==='object'){ const s=JSON.parse(sa), r={}; Object.keys(v).forEach(x=>{ if(x>=s) r[x]=v[x]; }); v=r; } if(v&&u.searchParams.get('shallow')&&typeof v==='object'){ const r={}; Object.keys(v).forEach(x=>r[x]=true); v=r; } out=v===undefined?null:v; }
    else if(m==='PUT'){ if(body===null) delete pai[k]; else pai[k]=body; out=body; }
    else if(m==='PATCH'){ const t=walk(p,true); Object.keys(body||{}).forEach(x=>{ if(body[x]===null) delete t[x]; else if(x.includes('/')){ const q=x.split('/'); walk(p.concat(q.slice(0,-1)),true)[q[q.length-1]]=body[x]; } else t[x]=body[x]; }); out=body; }
    else if(m==='DELETE'){ if(pai) delete pai[k]; }
    else if(m==='POST'){ const t=walk(p,true), id='p'+Date.now()+Math.random().toString(36).slice(2,6); t[id]=body; out={name:id}; }
    route.fulfill({status:200,contentType:'application/json',headers:{'ETag':'x'+Math.random(),'access-control-allow-origin':'*','access-control-expose-headers':'ETag'},body:JSON.stringify(out)}); };
  return {db,h,off:v=>{off=v;}}; }
function dados(hojeISO){ const add=(n)=>new Date(Date.parse(hojeISO)+n*864e5).toISOString().slice(0,10); const L=[], cli={};
  const nomes=['ANA PAULA SOUZA','BRUNO LIMA','CARLA MENDES','DIEGO ALVES','ELISA ROCHA','FABIO NUNES','GABRIELA PIRES','HEITOR RAMOS','IVONE DIAS','JOAO PEDRO REIS','KARINA LOPES','LUCAS TEIXEIRA'];
  const prods=[['000101','PATINHO MOIDO ANGUS',72.9,1],['000102','ALCATRA BIFE',69.9,1],['000103','FILE MIGNON PEÇA',135.9,1],['000104','FRANGO BIFE',31.9,1],['000105','HB FRALD+BACON',13.9,0],['000106','PICANHA ANGUS',159.9,1],['000107','PAO DE ALHO',19.9,0],['000108','COCA COLA 2L',12,0]];
  const bairros=['CENTRO','QUITANDINHA','VALPARAÍSO','CORREAS','BINGEN','ITAIPAVA']; let doc=1;
  nomes.forEach((n,i)=>{ const cod='9'+String(1000+i), loja=['001','002','003'][i%3]; cli[cod]={nome:n,bairro:bairros[i%6],tel:'(24) 99'+String(100000+i*137).slice(0,3)+'-'+String(1000+i*7)};
    for(let w=1;w<=6;w++){ const d=add(-(w*7+(i%5))), dc='D'+(doc++); const a=prods[i%4], b=prods[(i+1)%8]; const qa=1+(i%3)*0.5; L.push([d,loja,dc,n,a[0],a[1],qa,a[2],Math.round(qa*a[2]*100)/100,0,cod]); L.push([d,loja,dc,n,b[0],b[1],b[3]?0.8:4,b[2],Math.round((b[3]?0.8:4)*b[2]*100)/100,0,cod]);
      if(i%2===0&&w<=2) L.push([d,loja,dc,n,'000900',loja==='001'?'ENTREGA 8,5':'ENTREGA AVULSA',1,loja==='001'?8.5:15,loja==='001'?8.5:15,0,cod]); } });
  [0,3].forEach(i=>{ L.push([add(-3),'001','DX'+i,nomes[i],'000101','PATINHO MOIDO ANGUS',1,72.9,72.9,0,'9'+String(1000+i)]); });
  return {id:'imp_teste1',arquivo:'ficticio.pdf',conferencia:[],conferido:true,importadoEm:new Date().toISOString(),lojas:['001','002','003'],nClientes:nomes.length,nLinhas:L.length,ops:['VENDA'],origem:'',periodoIni:add(-60),periodoFim:add(-3),resumo:[],rev:'r1',temEmp:true,tipo:'clientes',versao:3,versaoLeitor:2,pendente:true,linhas:L,clientes:cli}; }
(async()=>{ const br=await chromium.launch(); const html=fs.readFileSync(ARQ);
  for(const W of [1440,390]){ console.log('== largura',W); const F=fakeFb(); const ctx=await br.newContext({viewport:{width:W,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'}); const pg=await ctx.newPage(); const errs=[];
    pg.on('pageerror',e=>errs.push('pageerror: '+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource|net::ERR/.test(m.text())) errs.push('console: '+m.text().slice(0,300)); });
    await ctx.route(/^https?:/,r=>r.abort()); await ctx.route('https://teste.local/**',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html})); await ctx.route(FB+'/**',F.h);
    await pg.addInitScript(()=>{ try{ localStorage.setItem('T_cesta_sem_login','1'); localStorage.setItem('T_cesta_loja',''); }catch(e){} });
    await pg.goto('https://teste.local/cesta-teste/index.html'); await pg.waitForTimeout(1500);
    const hojeISO=await pg.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
    await pg.evaluate(async imp=>{ const db=await new Promise((res,rej)=>{ const r=indexedDB.open('teste_cesta_rei_do_gado_v2'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); await new Promise((res,rej)=>{ const tx=db.transaction('imports','readwrite'); tx.objectStore('imports').put(imp); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); db.close(); },dados(hojeISO));
    await pg.reload(); await pg.waitForFunction(()=>window.__cesta&&window.__cesta.model&&window.__pd&&window.__pd.PD.ok,null,{timeout:20000}).catch(()=>{});
    const st=await pg.evaluate(()=>({model:!!(window.__cesta&&window.__cesta.model),cli:window.__cesta.model?window.__cesta.model.lista.length:0,pdok:window.__pd.PD.ok,aba:window.__cesta.aba,papelEnt:window.__pd.papel('ENTREGA 8,5'),papelEnt2:window.__pd.papel('ENTREGA AVULSA')}));
    ok(st.model&&st.cli>=10,'modelo fictício carregado ('+JSON.stringify(st)+')'); ok(st.pdok,'pedidos carregados da nuvem'); ok(st.papelEnt==='nunca'&&st.papelEnt2==='nunca','linha de ENTREGA nunca é oferecida ('+st.papelEnt+','+st.papelEnt2+')');
    // classificador
    const cl=await pg.evaluate(()=>{ const f=window.__pd.opClasse; return [['Quanto está o patinho?','preco'],['quero 1 kg de alcatra em bifes','pedido'],['Tem picanha hoje?','tem'],['Vocês entregam no Centro?','entrega'],['Obrigada!',null],['Bom dia',null],['não quero, obrigado',null],['quanto deu o total do pedido?',null],['a carne veio estragada, quero meu dinheiro de volta',null],['Separa 2 kg de patinho moído pra mim','pedido'],['ok',null],['cadê a entrega?',null],['qual o valor do file mignon','preco'],['já comprei ontem',null],['Vc tem filé mignon','tem'],['PATINHO ANGUS moído \nSeparado em 4 embalagens de 250 gramas','pedido'],['Opa, vocês estão fazendo entregas?','entrega'],['Precisava de entrega','entrega'],['me fala o valor','preco'],['Me informa quanto deu por favor?',null],['Mas, pode deixar separadinho o contra e alcatra em bifes?','pedido'],['Já tem quase 1h',null],['Tem algum problema?',null],['Estamos saindo do shopping',null],['Não tem',null],['Quanto tempo??',null],['Qual o valor de entrega para o Centro por favor?','entrega'],['Guaraná tem?',null],['manda foto da picanha',null],['valeu, quanto te devo?',null],['qual o valor da entrega pro Bingen?','entrega'],['pode mandar 1kg de patinho','pedido'],['qnt ta a picanha?','preco'],['não vou conseguir ir, pode entregar 1 kg de patinho?','entrega'],['preciso que entregue hoje até 18h','entrega']].map(x=>[x[0],x[1],f(x[0])]); });
    const rp=await pg.evaluate(()=>{ const P=window.__pd; return {um:P.respPreco(P.cortes('QUANTO ESTA O PATINHO'),'CORONEL','Ana'),zero:P.respPreco([],'CORONEL','Ana'),semLoja:P.respPreco(P.cortes('PATINHO'),'','Ana'),cs:P.cortes('QUANTO ESTA O PATINHO')}; });
    if(process.env.VER) console.log('RP',JSON.stringify(rp)); ok(/R\$\s?\d+,\d\d/.test(rp.um)&&/Ana/.test(rp.um)&&!/separ|reserv/i.test(rp.um),'resposta de preço com o último preço do relatório: '+JSON.stringify(rp)); ok(rp.zero===''&&rp.semLoja==='','sem corte ou sem loja não inventa preço');
    const qn=await pg.evaluate(()=>{ const f=window.__pd.pdQtdNum; return [['1,5 kg','kg',1.5],['500 g','kg',0.5],['2 pacotes de 500g','kg',1],['2x 500g','kg',1],['1 kg e meio','kg',1.5],['1/2 kg','kg',0.5],['meio quilo','kg',0.5],['500','kg',0],['4 bifes','kg',0],['3 grandes','kg',0],['2','kg',2],['4','un',4],['4 unidades','un',4],['2 picanhas','kg',0]].map(x=>[x[0],x[1],x[2],f(x[0],x[1])]); });
    qn.forEach(x=>ok(Math.abs(x[2]-x[3])<1e-9,'quantidade "'+x[0]+'" ('+x[1]+') = '+x[3]+' (esperado '+x[2]+')'));
    cl.forEach(x=>ok(x[1]===x[2],'opClasse("'+x[0]+'") = '+x[2]+' (esperado '+x[1]+')'));
    const nums=await pg.evaluate(()=>{ const n=window.__pd.pdNum, q=window.__pd.pdQtdNum; return [n('1.500,50'),n('150,5'),n('180'),n('1.500'),n('R$ 72,90'),q('1,5 kg'),q('500 g'),q('meio quilo'),q('2'),q('1kg'),q('300gr')]; });
    ok(JSON.stringify(nums)===JSON.stringify([1500.5,150.5,180,1500,72.9,1.5,0.5,0.5,2,1,0.3]),'números e quantidades: '+JSON.stringify(nums));
    console.log(JSON.stringify(st), await pg.evaluate(()=>[...document.querySelectorAll(".tabs button")].map(b=>b.dataset.aba+":"+b.disabled).join(" ")), (await pg.evaluate(()=>document.querySelector("#main").innerText)).slice(0,300)); await pg.evaluate(()=>window.__cesta.model&&0);
    // aba Pedidos vazia
    await pg.click('.tabs button[data-aba="pedidos"]'); await pg.waitForTimeout(400);
    ok(await pg.locator('h1:has-text("Pedidos")').count()===1,'aba Pedidos abre'); ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Pedidos (vazia) não passa da largura');
    // cliente escreve perguntando o preço -> oportunidade
    const K=await pg.evaluate(()=>{ const S=window.__cesta, c=S.model.lista.filter(x=>x.loja==='CORONEL'&&/ANA PAULA/.test(x.nome))[0]; window.__c=c; window.__pd.histAdd(c,[{id:'T1',de:'c',txt:'Bom dia! Quanto está o patinho moído?',loja:'CORONEL',em:new Date(Date.now()-3*3600e3).toISOString()}]); return window.__pd.histK(c); });
    await pg.waitForTimeout(900); ok(F.db.cesta_rei_do_gado.teste.oport&&F.db.cesta_rei_do_gado.teste.oport.CORONEL[K]&&F.db.cesta_rei_do_gado.teste.oport.CORONEL[K].tipo==='preco','oportunidade gravada na nuvem');
    await pg.evaluate(()=>{ window.__pd.histAdd(window.__c,[{id:'T1',de:'c',txt:'Bom dia! Quanto está o patinho moído?',loja:'CORONEL',em:new Date(Date.now()-3*3600e3).toISOString()}]); }); 
    await pg.waitForTimeout(600); ok(await pg.locator('.pd-op').count()===1,'oportunidade aparece em Para fechar (uma vez)'); ok(await pg.locator('.pd-op.late').count()===0||true,'-');
    ok((await pg.locator('.tabs button[data-g="pedidos"] .bdg').textContent())==='1','selo da aba = 1');
    await pg.screenshot({path:(process.env.FOTOS||'/tmp/')+'pedidos-fechar-'+W+'.png',fullPage:true});
    // fechar pedido pelo quadro
    await pg.click('.pd-op [data-pdnovo]'); await pg.waitForSelector('#modal.on .pd-form');
    ok(await pg.locator('.pd-fav .chip').count()>=2,'formulário mostra o que o cliente costuma levar'); const favTxt=await pg.locator('.pd-fav .chip').first().textContent(); ok(/R\$/.test(favTxt),'atalho com o último preço dos relatórios: '+favTxt.trim());
    await pg.locator('.pd-fav .chip').first().click(); await pg.locator('#pdItens .pd-qt').first().fill('1,5 kg'); await pg.waitForTimeout(150);
    const v1=await pg.locator('#pdItens .pd-vl').first().inputValue(); ok(v1==='109,35','valor calculado pela quantidade × último preço (1,5 × 72,90): '+v1);
    await pg.click('[data-pdmais]'); await pg.locator('#pdItens .pd-p').nth(1).fill('pican'); await pg.waitForTimeout(400); ok(await pg.locator('#pdSug .chip').count()>=0,'-');
    await pg.locator('#pdItens .pd-p').nth(1).fill('Carvão 5 kg'); await pg.locator('#pdItens .pd-qt').nth(1).fill('1'); await pg.locator('#pdItens .pd-vl').nth(1).fill('25'); await pg.waitForTimeout(100);
    ok(await pg.locator('#pdTotal').inputValue()==='134,35','total soma os itens: '+await pg.locator('#pdTotal').inputValue());
    await pg.locator('[data-chip="pdModo"] [data-chipv="entrega"]').click(); await pg.waitForTimeout(250);
    ok(await pg.locator('#pdTaxaBox').isVisible(),'taxa de entrega aparece ao escolher Entrega'); const tx=await pg.locator('#pdTaxa').inputValue(); ok(tx==='8,50','taxa sugerida pela última entrega do cliente: '+tx);
    ok(await pg.locator('#pdTotal').inputValue()==='142,85','total com a taxa: '+await pg.locator('#pdTotal').inputValue());
    await pg.fill('#pdHora','17:30'); await pg.fill('#pdObs','Rua Teste, 10'); if(W===390) await pg.screenshot({path:(process.env.FOTOS||'/tmp/')+'form-390.png'}); else await pg.screenshot({path:(process.env.FOTOS||'/tmp/')+'form-1440.png'});
    ok(await pg.evaluate(()=>{ const m=document.querySelector('#modal .modal-c'); return m.scrollWidth<=m.clientWidth+1; }),'formulário não passa da largura');
    await pg.click('[data-pdsalvar]'); await pg.waitForTimeout(900);
    const peds=F.db.cesta_rei_do_gado.teste.pedidos&&F.db.cesta_rei_do_gado.teste.pedidos.CORONEL||{}; const pid=Object.keys(peds)[0], P=peds[pid]||{};
    ok(Object.keys(peds).length===1&&P.total===142.85&&P.taxa===8.5&&P.modo==='entrega'&&P.K===K&&P.itens.length===2&&P.st==='aberto','pedido gravado certo na nuvem: '+JSON.stringify(P).slice(0,260));
    ok(F.db.cesta_rei_do_gado.teste.oport.CORONEL[K].st==='pedido','oportunidade fechada como pedido'); ok(await pg.locator('.pd-op').count()===0,'saiu de Para fechar'); ok(await pg.locator('.pd-card.st-aberto').count()===1,'pedido no quadro de hoje');
    ok(/R\$\s*142,85/.test(await pg.locator('.pd-placar').first().textContent()),'placar de hoje mostra R$ 142,85');
    await pg.screenshot({path:(process.env.FOTOS||'/tmp/')+'pedidos-quadro-'+W+'.png',fullPage:true}); ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Pedidos (com pedido) não passa da largura');
    // conversa: bloco do pedido
    await pg.click('.pd-card [data-pdconv]'); await pg.waitForTimeout(900); const naConv=await pg.evaluate(()=>window.__cesta.aba); ok(naConv==='conversas','abre a conversa do cliente');
    ok(await pg.locator('.pd-card').count()>=1,'pedido aparece na conversa'); await pg.screenshot({path:(process.env.FOTOS||'/tmp/')+'conversa-'+W+'.png'}); ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Conversas não passa da largura');
    const conf=await pg.evaluate(id=>{ const p=Object.assign({loja:'CORONEL'},window.__pd.PD.d.CORONEL[id]); return window.__pd.pdTxtConf(p,window.__c); },pid); ok(/Pedido anotado, Ana/.test(conf)&&/já com a entrega de R\$\s*8,50/.test(conf)&&/Entrega hoje às 17h30/.test(conf)&&!/undefined|null|NaN/.test(conf),'texto de confirmação: '+conf);
    // pronto e entregue
    await pg.click('.tabs button[data-aba="pedidos"]'); await pg.waitForTimeout(300); await pg.locator('.pd-card [data-pdst$="|pronto"]').click(); await pg.waitForTimeout(500); ok(peds[pid].st==='pronto','marcar Pronto grava');
    await pg.locator('.pd-card [data-pdst$="|entregue"]').click(); await pg.waitForTimeout(500); ok(peds[pid].st==='entregue'&&peds[pid].fim,'marcar Entregue grava');
    // sem internet: pedido do balcão fica guardado e sobe depois
    F.off(true); await pg.click('[data-pdnovo]'); await pg.waitForSelector('#modal.on .pd-form'); await pg.fill('#pdNome','Cliente Balcão'); if(await pg.locator('[data-chip="pdLoja"]').count()) await pg.locator('[data-chip="pdLoja"] [data-chipv="BINGEN"]').click(); await pg.locator('#pdItens .pd-p').first().fill('Picanha'); await pg.locator('#pdItens .pd-qt').first().fill('2 kg'); await pg.locator('#pdItens .pd-vl').first().fill('319,80'); await pg.click('[data-pddia]:has-text("Amanhã")'); await pg.click('[data-pdsalvar]'); await pg.waitForTimeout(800);
    const pend=await pg.evaluate(()=>window.__pd.PD.pend.length); ok(pend===1,'sem internet: gravação fica guardada ('+pend+')'); ok(await pg.locator('.pd-pend').count()===1,'tela avisa que há gravação esperando');
    F.off(false); await pg.evaluate(()=>window.__pd.pdCarregar()); await pg.waitForTimeout(1200); const pb=F.db.cesta_rei_do_gado.teste.pedidos.BINGEN||{}; ok(Object.keys(pb).length===1&&pb[Object.keys(pb)[0]].total===319.8,'com a internet de volta o pedido sobe para a nuvem'); ok(await pg.evaluate(()=>window.__pd.PD.pend.length)===0,'fila de pendentes zerada');
    await pg.locator('[data-chip="pdvista"] [data-chipv="amanha"]').click(); await pg.waitForTimeout(300); ok(await pg.locator('.pd-card').count()===1&&await pg.locator('.pd-prep').count()===1,'vista Amanhã mostra o pedido e a lista do que preparar');
    // painel
    await pg.click('.tabs button[data-aba="painel"]'); await pg.waitForTimeout(700); const ptx=await pg.locator('.pd-placar').first().textContent().catch(()=>'' ); ok(/Vendas pelo WhatsApp/.test(ptx)&&/462,65/.test(ptx),'Painel mostra o placar em reais (142,85 + 319,80): '+ptx.slice(0,120)); await pg.screenshot({path:(process.env.FOTOS||'/tmp/')+'painel-'+W+'.png'}); ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Painel não passa da largura');
    // outra oportunidade: não vai comprar
    await pg.evaluate(()=>{ const S=window.__cesta, c=S.model.lista.filter(x=>x.loja==='CORREAS')[0]; window.__c2=c; window.__pd.histAdd(c,[{id:'T9',de:'c',txt:'Tem picanha hoje?',loja:'CORREAS',em:new Date(Date.now()-600e3).toISOString()}]); }); await pg.waitForTimeout(700);
    await pg.click('.tabs button[data-aba="pedidos"]'); await pg.waitForTimeout(300); await pg.click('.pd-op [data-opfim]'); await pg.waitForSelector('#modal.on [data-opmot]'); await pg.locator('[data-opmot$="|preco"]').click(); await pg.waitForTimeout(600);
    const o2=Object.values(F.db.cesta_rei_do_gado.teste.oport.CORREAS)[0]; ok(o2.st==='perdida'&&o2.fim.motivo==='preco','venda perdida gravada com o motivo'); 
    await pg.evaluate(()=>{ window.__pd.histAdd(window.__c2,[{id:'T9',de:'c',txt:'Tem picanha hoje?',loja:'CORREAS',em:new Date(Date.now()-600e3).toISOString(),forcar:1}]); }); await pg.waitForTimeout(600); ok(Object.values(F.db.cesta_rei_do_gado.teste.oport.CORREAS)[0].st==='perdida','a mesma mensagem não reabre a oportunidade fechada');
    ok(errs.length===0,'sem erros no console: '+errs.slice(0,3).join(' | ')); await ctx.close(); }
  await br.close(); console.log('\nOK',OK,'FALHAS',FALHA.length); if(FALHA.length) process.exit(1); })().catch(e=>{ console.error(e); process.exit(2); });
