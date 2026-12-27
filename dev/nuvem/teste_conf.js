// v5.25.8 (24/12/2026): a conferência diária roda só no Google e manda o resumo pelo WhatsApp do Marcelo, sem computador aberto.
// Codigo.gs real com Firebase e Uazapi falsos. Rodar: node dev/nuvem/teste_conf.js
const FF=require('./fakefb.js'), GS=require('./gsamb.js');
let ok=0, falha=0; const ck=(c,m)=>{ if(c) ok++; else { falha++; console.log('FALHOU:',m); } };
const R='cesta_rei_do_gado';
function cenario(diaIso, montar){ const F=FF.criar(); const G=GS.criar(F,{agora:Date.parse(diaIso)}); montar&&montar(F,G); return {F,G}; }
const put=(F,cam,v)=>F.req({m:'put',url:FF.FB+'/'+R+'/'+cam+'.json',hdr:{},body:JSON.stringify(v)});
const get=(F,cam)=>JSON.parse(F.req({m:'get',url:FF.FB+'/'+R+'/'+cam+'.json',hdr:{}}).body||'null');
const cfgP=JSON.stringify({url:'https://reidogado.uazapi.com',tok:'TOKCOR'});

// 1) quinta 24/12 19h10, tudo certo, Coronel ligada na nuvem: resumo sai pelo próprio script
{ const {F,G}=cenario('2026-12-24T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP;
    put(F,'imports_meta',{a:{periodoFim:'2026-12-23'}});
    put(F,'fila_feita/CORONEL/2026-12-24',{x1:{st:'enviado',auto:true,msg:'Bom dia, Ana! Para o churrasco de hoje, a picanha está por R$ 89,90. Posso anotar o seu pedido?',extra:{redator:'ia'}},x2:{st:'pulado',info:'comprou há 3 dias'}}); });
  const r=G.sb.conferencia_();
  ck(r.ok===true,'1: dia sem problema');
  ck(G.uaz.envios.length===1,'1: mandou 1 WhatsApp pelo script ('+G.uaz.envios.length+')');
  const e=G.uaz.envios[0]||{b:{}}; ck(e.b.number==='5524992745517','1: número do Marcelo'); ck(e.tok==='TOKCOR','1: pelo WhatsApp da Coronel');
  ck(/tudo certo/.test(e.b.text)&&/Coronel: 1 enviadas/.test(e.b.text),'1: texto do resumo: '+e.b.text);
  const al=get(F,'alertas/2026-12-24_conferencia'); ck(al&&al.st==='enviado'&&/script CORONEL/.test(al.por),'1: alerta marcado enviado '+JSON.stringify(al));
  ck(get(F,'conferencia/2026-12-24').ok===true,'1: gravou conferencia/{dia}');
  G.sb.conferencia_(); ck(G.uaz.envios.length===1,'1: segunda rodada no mesmo dia não manda de novo'); }

// 2) sem nenhuma loja ligada na nuvem: fica "novo" para o computador da loja mandar (como antes)
{ const {F,G}=cenario('2026-12-24T22:10:00Z',(F)=>{ put(F,'fila_feita/BINGEN/2026-12-24',{x1:{st:'enviado',msg:'oi'}}); });
  G.sb.conferencia_(); ck(G.uaz.envios.length===0,'2: nada pelo script'); const al=get(F,'alertas/2026-12-24_conferencia'); ck(al&&al.st==='novo','2: alerta fica novo '+JSON.stringify(al)); }

// 3) Coronel com o WhatsApp fora (erro): tenta a Correas
{ const {F,G}=cenario('2026-12-24T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP; G.props['UAZ_P_CORREAS']=JSON.stringify({url:'https://x.uazapi.com',tok:'TOKCRR'}); G.uaz.resp={cod:500,j:{}};
    put(F,'fila_feita/CORONEL/2026-12-24',{x1:{st:'enviado',msg:'oi'}}); });
  G.sb.conferencia_(); ck(G.uaz.envios.length===1&&G.uaz.envios[0].tok==='TOKCRR','3: mandou pela Correas'); const al=get(F,'alertas/2026-12-24_conferencia'); ck(al.st==='enviado'&&/CORREAS/.test(al.por),'3: marcado pela Correas'); }

// 3b) Coronel desconectada (status): pula sem tentar mandar e vai pela Bingen
{ const {F,G}=cenario('2026-12-24T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP; G.props['UAZ_P_BINGEN']=JSON.stringify({url:'https://b.uazapi.com',tok:'TOKB'}); G.uaz.conectado=false; });
  G.sb.alertar_('x','y','k1'); ck(G.uaz.envios.length===0,'3b: todas desconectadas no falso = nada'); const al=get(F,'alertas/2026-12-24_k1'); ck(al.st==='novo'&&/desconectada/.test(al.erro),'3b: fica para o computador '+JSON.stringify(al)); }

// 4) dia da semana errado: "excelente sexta-feira" numa quinta vira problema
{ const {F,G}=cenario('2026-12-24T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP;
    put(F,'fila_feita/CORREAS/2026-12-24',{x1:{st:'enviado',auto:true,msg:'Bom dia! Passando para desejar uma excelente sexta-feira!',extra:{redator:'ia'}},x2:{st:'enviado',auto:true,msg:'Boa tarde! Para o fim de semana, a costela está por R$ 39,90.',extra:{redator:'ia'}},x3:{st:'enviado',auto:true,msg:'Boa quinta! Tudo certo?',extra:{redator:'ia'}}}); });
  const r=G.sb.conferencia_(); ck(r.ok===false&&r.problemas.some(p=>/1 automática\(s\) citaram outro dia/.test(p)),'4: pegou só a sexta '+JSON.stringify(r.problemas));
  ck(/1 problema/.test((G.uaz.envios[0]||{b:{}}).b.text||''),'4: WhatsApp fala do problema'); }

// 5) domingo sem envio: não manda nada; Natal (sexta 25/12, sem envio) também não
{ const {G}=cenario('2026-12-27T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP; put(F,'imports_meta',{a:{periodoFim:'2026-12-26'}}); }); G.sb.conferencia_(); ck(G.uaz.envios.length===0,'5: domingo calado'); }
{ const {G}=cenario('2026-12-25T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP; put(F,'imports_meta',{a:{periodoFim:'2026-12-24'}}); }); const r=G.sb.conferencia_(); ck(G.uaz.envios.length===0&&r.ok,'5: Natal sem envio calado '+JSON.stringify(r.problemas)); }

// 5b) Natal com o automático ligado nas 3 lojas: loja fechada, nada de "não montou"
{ const {G}=cenario('2026-12-25T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP; put(F,'config/autoEnvio',{v:JSON.stringify({lojas22:{CORONEL:true,CORREAS:true,BINGEN:true},max:60})}); }); const r=G.sb.conferencia_(); ck(r.ok&&G.uaz.envios.length===0,'5b: Natal fechado'); }
{ const {G}=cenario('2026-12-24T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP; put(F,'imports_meta',{a:{periodoFim:'2026-12-23'}}); put(F,'config/autoEnvio',{v:JSON.stringify({lojas22:{CORONEL:true},max:60})}); }); const r=G.sb.conferencia_(); ck(!r.ok&&r.problemas.some(p=>/CORONEL: o envio automático não montou/.test(p))&&G.uaz.envios.length===1,'5c: dia normal sem montar avisa '+JSON.stringify(r.problemas)); }

// 6) outros alertas (IA parada) também saem direto pelo script
{ const {F,G}=cenario('2026-12-24T14:00:00Z',(F,G)=>{ G.props['UAZ_P_BINGEN']=JSON.stringify({url:'https://b.uazapi.com',tok:'TOKB'}); });
  G.sb.alertar_('IA parada','teste','ia'); ck(G.uaz.envios.length===1&&G.uaz.envios[0].tok==='TOKB'&&/IA parada/.test(G.uaz.envios[0].b.text),'6: IA parada pelo script');
  G.sb.alertar_('IA parada','teste','ia'); ck(G.uaz.envios.length===1,'6: uma vez por dia'); }

// 7) loja só simulada (área de teste/sim) não conta como WhatsApp de verdade
{ const {G}=cenario('2026-12-24T14:00:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=JSON.stringify({sim:true}); G.props['UAZ_T_CORONEL']=cfgP; });
  G.sb.alertar_('x','y','z'); ck(G.uaz.envios.length===0,'7: não usa simulado nem teste'); }

// 7b) doGet ?acao=conferencia devolve se o WhatsApp saiu (conferir pela nuvem sem o Mac)
{ const {F,G}=cenario('2026-12-24T22:10:00Z',(F,G)=>{ G.props['UAZ_P_CORONEL']=cfgP; G.props['CONF_CHAVE']='c'.repeat(64); put(F,'fila_feita/CORONEL/2026-12-24',{x1:{st:'enviado',msg:'oi'}}); });
  G.sb.conferencia_(); const r=G.sb.doGet({parameter:{acao:'conferencia',k:'c'.repeat(64),dia:'2026-12-24'}}); const j=JSON.parse(r.t||r.getContent&&r.getContent()||'{}');
  ck(j.whatsapp&&j.whatsapp.st==='enviado'&&j.whatsapp.por==='script CORONEL','7b: doGet mostra o WhatsApp '+JSON.stringify(j.whatsapp));
  const r2=G.sb.doGet({parameter:{acao:'conferencia',k:'errada',dia:'2026-12-24'}}); ck(r2.t==='não','7b: chave errada recusa');
  const r3=JSON.parse(G.sb.doGet({parameter:{acao:'conferencia',k:'c'.repeat(64),dia:'2026-12-20'}}).t); ck(r3.vazio&&r3.whatsapp.st==='nao_criado','7b: dia sem nada '+JSON.stringify(r3)); }

// 7c) doGet ?acao=saude: contagens das conversas pela nuvem, aprendizado e áudios, sem texto nem telefone
{ const t0=Date.parse('2026-12-26T13:00:00Z'), kk=t=>{ let x=t.toString(36); while(x.length<9) x='0'+x; return x+'abcd'; };
  const {F,G}=cenario('2026-12-26T13:00:00Z',(F,G)=>{ G.props['CONF_CHAVE']='c'.repeat(64);
    put(F,'tel_idx_meta',{h:'x',ate:'2026-12-24',n:900,pc:'p1',em:'2026-12-26T12:00:00Z',v:'5.26.1'});
    put(F,'computadores',{p1:{versao:'5.26.1',em:'2026-12-26T12:50:00Z',dados:{ate:'2026-12-24'},quedas:{a:1}},velho:{versao:'5.20',em:'2026-12-01T10:00:00Z'}});
    put(F,'perfil_meta/apr',{em:'2026-12-26T12:30:00Z',n:5}); put(F,'apr_vist',{a:1,b:1,c:1});
    const e={}; e[kk(t0-7*3600e3)]={em:'2026-12-26T06:00:00Z',ev:'{"segredo":"5524999999999"}'}; e[kk(t0-3600e3)]={em:'2026-12-26T12:00:00Z',ev:'{"segredo":"5524999999999"}',cv:{K:'C_1',id:'m1'},p:{ok:true}}; e[kk(t0-600e3)]={em:'2026-12-26T12:50:00Z',ev:'{}'};
    put(F,'entrada/CORONEL',e); put(F,'conv/C_1~CORONEL',{u:'2026-12-26T12:00:00Z'}); put(F,'hist/C_1/m1',{g:1,txt:'oi'}); put(F,'audio_fila/CORREAS',{a1:{K:'C_2',em:'2026-12-26T11:00:00Z'}}); });
  const j=JSON.parse(G.sb.doGet({parameter:{acao:'saude',k:'c'.repeat(64)}}).t); const c=j.lojas&&j.lojas.CORONEL||{};
  ck(c.total===2&&c.comCv===1&&c.pOk===1&&c.semP===1&&c.convU6h===1&&c.histG1===1,'7c: Coronel '+JSON.stringify(c));
  ck(j.lojas.CORREAS.fila===1&&j.lojas.CORREAS.filaVelho==='2026-12-26T11:00:00Z','7c: fila de áudios');
  ck(j.computadores.length===1&&j.computadores[0].versao==='5.26.1'&&j.computadores[0].ate==='2026-12-24'&&!('quedas' in j.computadores[0]),'7c: computadores das 24 h');
  ck(j.apr_vist===3&&j.apr.n===5&&j.tel_idx_meta.n===900,'7c: aprendizado e índice');
  ck(!/segredo|5524999/.test(JSON.stringify(j))&&!/"oi"/.test(JSON.stringify(j)),'7c: sem telefone nem texto');
  ck(G.sb.doGet({parameter:{acao:'saude',k:'x'}}).t==='não','7c: chave errada recusa'); }

// 9) v5.26.3: retorno das mensagens (vendas em imports_linhas, partes em texto JSON)
{ const {F,G}=cenario('2026-12-27T13:30:00Z',(F,G)=>{ G.props['CONF_CHAVE']='k1';
    put(F,'imports_meta',{velho:{periodoIni:'2026-01-01',periodoFim:'2026-05-31'},i24:{periodoIni:'2026-12-23',periodoFim:'2026-12-24'},i26:{periodoIni:'2026-12-26',periodoFim:'2026-12-26'}});
    put(F,'config/mesclas',{v:JSON.stringify({'900':{p:'100'}})});
    put(F,'imports_linhas/velho',[JSON.stringify([['2026-05-02','1','1','ANA','p1','Picanha',1,90,90,'',  '100']])]);
    put(F,'imports_linhas/i24',[JSON.stringify([['2026-12-23','1','10','Ana','p1','Picanha',1,90,90,'','900'],['2026-12-22','1','9','BRUNO','p1','Picanha',1,50,50,'','200']]),
      JSON.stringify([['2026-12-24','2','11','José da Silva','p2','Patinho',1,40,40,'',''],['2026-12-24','2','11','José da Silva','p2','Patinho',1,40,40,'','']])]);
    put(F,'imports_linhas/i26',[JSON.stringify([['2026-12-26','3','12','CARLA','p3','Frango',2,15,30,'','300']])]);
    put(F,'fila_feita/CORONEL/2026-12-23',{a:{st:'enviado',auto:true,chave:'COD:100',nome:'Ana',extra:{situacao:'repor'},msg:'oi'},a2:{st:'enviado',chave:'COD:100',nome:'Ana',msg:'oi de novo'},b:{st:'enviado',chave:'COD:200',nome:'Bruno',msg:'oi'},c:{st:'pulado',chave:'COD:300'}});
    put(F,'fila_feita/CORREAS/2026-12-23',{j:{st:'enviado',auto:true,chave:'JOSE DA SILVA',nome:'José da Silva',extra:{situacao:'voltar'}},c:{st:'enviado',chave:'COD:300',nome:'Carla'}}); });
  const r=G.sb.retorno_(['2026-12-23'],7), d=r.dias['2026-12-23'];
  ck(r.relatorios===2&&r.vendasAte==='2026-12-26','9: só os relatórios do período ('+r.relatorios+')');
  ck(d.lojas.CORONEL.enviadas===2&&d.lojas.CORONEL.compraram===1&&d.lojas.CORONEL.valor===90&&d.lojas.CORONEL.noDia===1,'9: Coronel 2 clientes, Ana comprou pela mescla, Bruno comprou antes não conta '+JSON.stringify(d.lojas.CORONEL));
  ck(d.lojas.CORONEL.porTipo.repor.compraram===1&&d.lojas.CORONEL.autoComp===1,'9: por tipo e automáticas');
  ck(d.lojas.CORREAS.compraram===2&&d.lojas.CORREAS.valor===70,'9: Correas pelo nome sem código (linha repetida conta 1×) e Carla 26/12 '+JSON.stringify(d.lojas.CORREAS));
  ck(d.completo===false,'9: vendas até 26/12 ainda não cobrem os 7 dias (até 29/12)');
  const r2=G.sb.retorno_(['2026-12-23'],2); ck(r2.dias['2026-12-23'].lojas.CORREAS.compraram===1&&r2.dias['2026-12-23'].completo===true,'9: janela de 2 dias tira a Carla de 26/12');
  const j=JSON.parse(G.sb.doGet({parameter:{acao:'retorno',k:'k1',dia:'2026-12-23,2026-12-24',dias:'3'}}).t); ck(j.dias&&j.dias['2026-12-24']&&j.dias['2026-12-23'].lojas.CORONEL.enviadas===2,'9: doGet com 2 dias');
  ck(!/Ana|Bruno|Jos|COD:/.test(JSON.stringify(j)),'9: sem nome nem código');
  ck(G.sb.doGet({parameter:{acao:'retorno',k:'x'}}).t==='não','9: chave errada recusa');
  const rs=G.sb.retornoResumo_('2026-12-28'); ck(rs&&/23\/12: 4 mensagens, 3 clientes compraram \(75%, R\$ 160\)/.test(rs.txt),'9: linha do resumo: '+(rs&&rs.txt)); }

// 8) diaErrado_ direto
const de=(m,wd)=>GS.criar(FF.criar(),{}).sb.diaErrado_(m,wd);
ck(de('Excelente quinta-feira!',3)===true,'8: quinta numa quarta'); ck(de('Excelente quinta-feira!',4)===false,'8: quinta na quinta');
ck(de('Para o fim de semana, a picanha',4)===false,'8: fim de semana ok'); ck(de('Ótimo sábado para você',5)===true,'8: sábado na sexta (acento)');
ck(de('Churrasco na sexta e no sábado',4)===false,'8: só citar o dia sem desejar não conta');
console.log(`conferência: ${ok} ok, ${falha} falhas`); process.exit(falha?1:0);
