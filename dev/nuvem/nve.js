/* ---------- v5.25.0 (Marcelo 21/12/2026): ENVIO PELA NUVEM — a fila sai pelo script do Google, sem depender do computador da loja ----------
   Dois andares, uma regra só:
   1. Um computador da Cesta (o da loja ou o do administrador) confere cada mensagem da fila de HOJE com as mesmas regras da saída
      (filaConferir = o mesmo trecho do processarFila: porta única, revisor, porteiro, dia, cliente certo, campanha) e a marca como
      aprovada para hoje: fila/{L}/{id}.srv = {dia, q (hora mínima), reg (registro pronto), K, nks, ch, rk, …} + índice fila_srv/{L}/{id}.
      Assim que o lote entra na fila ele é aprovado: o computador pode fechar depois.
   2. O script do Google (gatilho a cada minuto, seg a sáb 9h–19h) manda 1 mensagem por loja por minuto, só das aprovadas para hoje,
      e refaz na hora as travas que podem mudar durante o dia: fila pausada, limite de 150, SAIR, pausa, reclamação aberta,
      outro envio para o mesmo cliente, WhatsApp desconectado. Grava como o computador gravaria (fila_feita, contatos, contatos_ult,
      hist, fila_cont, eventos).
   Ligado por loja em Ajustes → WhatsApp ("Ligar envio pela nuvem"): o token da Uazapi da loja fica só nas Propriedades do script.
   Com o envio pela nuvem ligado e vivo para a loja, o computador não manda as aprovadas (deixa para o Google); se o Google parar
   (sem sinal há 6 min), o computador volta a mandar sozinho. Kit (foto) e mensagem de outro dia continuam saindo pelo computador. */
var NVE={cfg:{},bat:null,lido:0,lendo:false,sig:{},rodando:false,VIVO_MS:6*60e3,ERRO_MS:10*60e3};
async function nveLer(forcar){ if(!syncAtivo()) return; if(NVE.lendo){ if(!forcar) return; try{ await NVE.lendoP; }catch(e){} } if(!forcar&&Date.now()-NVE.lido<120e3) return; NVE.lendo=true; var fim0, pr0=new Promise(function(r){ fim0=r; }); NVE.lendoP=pr0; /* v5.25.2: leitura forçada espera a que já está em andamento e lê de novo */
  try{ var v=await fb('GET','envio_nuvem')||{}; NVE.cfg=v.cfg||{}; NVE.bat=v.bat||null; NVE.ped=v.pedido||{}; NVE.rec=v.recarregar||null; NVE.lido=Date.now(); }catch(e){} finally{ NVE.lendo=false; fim0(); } }
function nveOn(l){ var c=(NVE.cfg||{})[l]; return !!(c&&c.on); }
function nveBatLoja(l){ var b=NVE.bat&&NVE.bat.l&&NVE.bat.l[l]; return b&&b.em?b:null; }
function nveLojaViva(l){ var b=nveBatLoja(l), ag=Date.now(); if(!b||ag-Date.parse(b.em)>=NVE.VIVO_MS) return false; if(/^(ok|limite|pausada)$/.test(b.st||'')) return true; return !!(b.ult&&ag-Date.parse(b.ult)<NVE.VIVO_MS); } /* revisão I7: Google com erro/sem internet/devagar e sem envio recente = o computador volta a mandar */
/* aprovação completa (revisão G3: item que voltou pelo "Reenviar" traz só um resumo e precisa ser conferido de novo) */
function nveSrvOk(s){ return !!(s&&s.v===1&&s.reg&&s.reg.nome&&s.msg&&Array.isArray(s.nks)&&Array.isArray(s.ch)&&s.ch.length); }
function nveAprovadoHoje(x){ return !!(x&&x.srv&&x.srv.dia===hoje()&&nveSrvOk(x.srv)&&(!S.model||!x.srv.ref||x.srv.ref===S.model.refData)); }
/* o computador deixa para o Google a mensagem aprovada para hoje (se o Google estiver vivo para a loja) */
/* v5.25.1 (Marcelo 21/12): automático do dia a dia pela nuvem sai a partir das 9h30 (montado depois = sai na hora) */
var NVE_AE_H=9.5;
function nveAeQuando(l,dia){ if(!nveOn(l)) return ''; var q=aeHoraMs(dia,NVE_AE_H); return q>Date.now()?new Date(q).toISOString():''; }
function nveDeixa(l,x){ return nveOn(l)&&nveLojaViva(l)&&nveAprovadoHoje(x); }
function nveTiraIdx(l,id){ if(!syncAtivo()) return; fb('DELETE','fila_srv/'+l+'/'+id,undefined,'print=silent').catch(function(){}); }
/* hora mínima de saída de um item da fila, ou null se ele não pode ser aprovado agora (fica para o caminho de sempre) */
function nveQuando(x,ag){ if(!x||x.kit||(x.sg&&x.sg.midia)) return null; if(x.auto&&!PF.ok) return null;
  var qm=x.quando?Date.parse(x.quando):0; if(isNaN(qm)) return null; if(qm>ag&&new Date(qm).toLocaleDateString('sv-SE')!==hoje()) return null; /* agendada para outro dia */
  if(ag-proxAbertura(Date.parse(x.quando||x.criado))>FM.VALIDADE_H*3600e3) return null; /* vencida: o computador expira pelo caminho de sempre */
  var ln=x.sg&&(x.sg.linha||x.sg.lnOf); if(ln&&(!LINHAS_MSG[ln]||!linhaLiberada(ln).ok)) return null;
  if(x.sg&&hbNoiteSg(x.sg)){ var dIt=new Date(Math.max(qm||0,Date.parse(x.criado||'')||0)).toLocaleDateString('sv-SE'); if(dIt<hoje()) return null; qm=Math.max(qm||0,hbNoiteMs(ag)); } /* hambúrguer de vontade: a partir das 16h de hoje */
  return qm||0; }
async function nvePegar(l,id){ var u=fbUrl('fila/'+l+'/'+id), r, et, v;
  try{ r=await fetch(u,{headers:{'X-Firebase-ETag':'true'},cache:'no-store'}); et=r.headers.get('ETag'); v=await r.json(); }catch(e){ return null; }
  if(!v||v.st!=='aguardando'||!et) return null; var nv=Object.assign({},v,{st:'aprovando',envio:{pc:idAba(),em:new Date().toISOString()}});
  try{ var r2=await fetch(u,{method:'PUT',headers:{'if-match':et,'Content-Type':'application/json'},body:JSON.stringify(nv)}); return r2.ok?nv:null; }catch(e){ return null; } }
/* registro de envio pronto (o mesmo do registrarContato): o script só põe id, hora, texto final e msgid */
function nveReg(c,it,sg,l,id){ var r=regMontar(c,it.tipo,'',null,sg,Object.assign({},it.extra||{},{envioLoja:l,fila:id,preparadoPor:it.por||''}),new Date());
  ['id','em','dia','atu','pendente','msg'].forEach(function(k){ delete r[k]; }); return r; }
function nveSrv(l,id,it,c,sg,q){ var reg=nveReg(c,it,sg,l,id);
  return {v:1,dia:hoje(),em:new Date().toISOString(),por:(S.sync&&S.sync.computador)||'',pc:idAba(),q:q||0,msg:String(it.msg||''),reg:reg,
    K:histK(c),nks:(c.nomeKeysArr||[]).slice(0,8),ch:chavesContato(c).slice(0,10),rk:reclKs(c).slice(0,4),
    hl:reg.envioLoja||c.loja||'',hp:reg.atendente||reg.por||'',ht:SITUACOES[reg.situacao]?SITUACOES[reg.situacao].nome:(reg.campanha||''),
    teto:!semTetoIt(it),tt:tetoDia(l),trava:!sg.semTrava,pz:!!it.pausaOk,dc:regras().diasCliente,num:String(it.numero||''),sp:soPromo(c),ref:(S.model&&S.model.refData)||''}; }
/* devolve para "aguardando" só se o item ainda for nosso (revisão G2: cancelar no meio da conferência vence; item apagado não renasce) */
async function nveVoltarSe(l,id){ var u=fbUrl('fila/'+l+'/'+id), r, et, v; try{ r=await fetch(u,{headers:{'X-Firebase-ETag':'true'},cache:'no-store'}); et=r.headers.get('ETag'); v=await r.json(); }catch(e){ return false; }
  if(!v||v.st!=='aprovando'||!v.envio||v.envio.pc!==idAba()||!et) return false; var nv=Object.assign({},v,{st:'aguardando',aviso:''}); delete nv.envio;
  try{ var r2=await fetch(u,{method:'PUT',headers:{'if-match':et,'Content-Type':'application/json'},body:JSON.stringify(nv)}); return r2.ok; }catch(e){ return false; } }
/* grava a aprovação só se o item ainda for nosso (ETag): cancelar no meio da conferência vence */
async function nveGravar(l,id,it,srv){ var u=fbUrl('fila/'+l+'/'+id), r, et, v;
  try{ r=await fetch(u,{headers:{'X-Firebase-ETag':'true'},cache:'no-store'}); et=r.headers.get('ETag'); v=await r.json(); }catch(e){ return false; }
  if(!v||v.st!=='aprovando'||!v.envio||v.envio.pc!==idAba()||!et) return false; var nv=Object.assign({},it,{st:'aguardando',envio:null,aviso:'',srv:srv}); delete nv.envio;
  try{ var r2=await fetch(u,{method:'PUT',headers:{'if-match':et,'Content-Type':'application/json'},body:JSON.stringify(nv)}); if(!r2.ok) return false; }catch(e){ return false; }
  try{ await fb('PUT','fila_srv/'+l+'/'+id,{q:srv.q||0,d:srv.dia,t:srv.teto?1:0}); }catch(e){} return true; }
/* item preso em "aprovando" (computador fechou no meio): volta com ETag, sem desfazer cancelamento */
async function filaPatchAprovando(l,id){ var u=fbUrl('fila/'+l+'/'+id), r, et, v; try{ r=await fetch(u,{headers:{'X-Firebase-ETag':'true'},cache:'no-store'}); et=r.headers.get('ETag'); v=await r.json(); }catch(e){ return; }
  if(!v||v.st!=='aprovando'||!et) return; var nv=Object.assign({},v,{st:'aguardando',aviso:''}); delete nv.envio; try{ await fetch(u,{method:'PUT',headers:{'if-match':et,'Content-Type':'application/json'},body:JSON.stringify(nv)}); }catch(e){} }
async function nveAprovarLoja(l){ if(FM.rodando[l]) return 0; var ag=Date.now(), sh, ix;
  try{ sh=await fb('GET','fila/'+l,undefined,'shallow=true')||{}; }catch(e){ return 0; } var sig=Object.keys(sh).sort().join(','), s0=NVE.sig[l];
  if(s0&&s0.sig===sig&&s0.dia===hoje()&&(!s0.resto||ag-s0.em<30*60e3)) return 0; if(!sig){ NVE.sig[l]={sig:sig,em:ag,dia:hoje(),resto:0}; return 0; } /* economia de banda: a fila inteira só é lida quando muda (ou a cada 30 min se ficou algo para conferir mais tarde) */
  FM.rodando[l]=true; var n=0, parou=false, resto=0;
  try{ var q=await fb('GET','fila/'+l)||{}; try{ ix=await fb('GET','fila_srv/'+l,undefined,'shallow=true')||{}; }catch(e){ ix=null; } var ids=Object.keys(q).sort();
    for(var a=0;a<ids.length;a++){ var id=ids[a], x=q[id]; if(!x) continue;
      if(x.st==='aprovando'){ if(Date.now()-Date.parse((x.envio&&x.envio.em)||x.criado||0)>3*60e3) await filaPatchAprovando(l,id); continue; } /* computador fechou no meio da conferência */
      if(x.st!=='aguardando') continue;
      if(nveAprovadoHoje(x)){ if(ix&&!ix[id]) try{ await fb('PUT','fila_srv/'+l+'/'+id,{q:x.srv.q||0,d:x.srv.dia,t:x.srv.teto?1:0}); }catch(e){} continue; }
      if(foraDoHorario()){ parou=true; break; }
      var qd=nveQuando(x,Date.now()); if(qd===null){ resto++; continue; }
      var it=await nvePegar(l,id); if(!it){ resto++; continue; } var fc;
      try{ fc=await filaConferir(l,id,it); }catch(e){ await nveVoltarSe(l,id); continue; }
      if(fc.a==='b'){ parou=true; break; } if(fc.a!=='ok') continue;
      if(await nveGravar(l,id,fc.it,nveSrv(l,id,fc.it,fc.c,fc.sg,qd))) n++; else await nveVoltarSe(l,id); }
    if(n) await avisarMudanca({t:'fila',loja:l}); }
  finally{ FM.rodando[l]=false; }
  if(!parou){ try{ sh=await fb('GET','fila/'+l,undefined,'shallow=true')||{}; NVE.sig[l]={sig:Object.keys(sh).sort().join(','),em:Date.now(),dia:hoje(),resto:resto}; }catch(e){} } return n; }
async function nveAprovar(){ if(NVE.rodando||!syncAtivo()||!S.model||foraDoHorario()) return 0; await nveLer();
  var ls=LOJAS_ENVIO.filter(function(l){ return nveOn(l)&&podeLoja(l); }); /* v5.25.1: qualquer computador da loja (ou do administrador) confere */ if(!ls.length) return 0; var n=0; NVE.rodando=true;
  try{ for(var i=0;i<ls.length;i++) n+=await nveAprovarLoja(ls[i]); } finally{ NVE.rodando=false; } return n; }
function nveStatusTxt(l){ if(!nveOn(l)) return 'desligado (sai pelo computador da loja)'; var b=nveBatLoja(l);
  if(!b) return 'ligado · o Google ainda não deu sinal'; var min=Math.round((Date.now()-Date.parse(b.em))/60000);
  var st=b.st==='caiu'?' · WhatsApp da loja desconectado':b.st==='token'||b.st==='sem token'?' · token da Uazapi recusado (ligue de novo)':'';
  return 'ligado · último sinal do Google há '+(min<1?'menos de 1 min':min<120?min+' min':Math.round(min/60)+' h')+(b.hoje?' · '+num(b.hoje)+' enviadas hoje pelo Google':'')+st; }
function nveAlarme(l){ if(!nveOn(l)||foraDoHorario()) return ''; var b=nveBatLoja(l), min=b?Math.round((Date.now()-Date.parse(b.em))/60000):null;
  if(!b||Date.now()-Date.parse(b.em)>NVE.ERRO_MS) return '☁ Envio pela nuvem sem sinal do Google'+(min!=null?' há '+min+' min':'')+' — enquanto isso, só sai o que o computador da loja (aberto) mandar';
  if(b.st==='caiu') return '☁ Envio pela nuvem parado: o WhatsApp da loja está desconectado (reconecte com o QR code)';
  if(!nveLojaViva(l)&&!/^(token|sem token|caiu)$/.test(b.st||'')) return '☁ Envio pela nuvem com problema ('+(b.erro||b.st||'?')+') — o computador da loja (aberto) manda no lugar';
  if(b.st==='token'||b.st==='sem token') return '☁ Envio pela nuvem parado: a Uazapi recusou o token da loja — em Ajustes → WhatsApp, desligue e ligue de novo o envio pela nuvem';
  return ''; }
async function nveLigar(l){ if(!podeLoja(l)){ toast(semPermMsg(),'erro'); return; } await nveLer(true); var on=nveOn(l), inst=(uazCfg().inst||{})[l];
  if(!on&&!(inst&&inst.url&&inst.token)){ toast('Configure primeiro a Uazapi da loja '+tituloProd(l)+' (endereço e token).','erro'); return; }
  if(!confirm(on?'Desligar o envio pela nuvem da loja '+tituloProd(l)+'?\n\nA fila volta a sair só com o computador da loja aberto.':'Ligar o envio pela nuvem da loja '+tituloProd(l)+'?\n\nO script do Google passa a mandar as mensagens da fila (seg a sáb, 9h às 19h, 1 por minuto), mesmo com o computador da loja fechado. O token da Uazapi da loja fica guardado só no script do Google.')) return;
  var j; try{ j=await rdChamar({acao:'envioNuvem',token:AU.tok||'',teste:!!window.AMB_TESTE,loja:l,ligar:!on,url:on?'':uazBase(inst),tokUaz:on?'':inst.token}); }catch(e){ j={erro:e.message||'sem resposta do script'}; }
  if(!j||!j.ok){ var er=(j&&j.erro)||'?'; toast(er==='login'?'O script não aceitou o seu login — entre de novo na Cesta.':/acao|desconhec|inválida/i.test(er)?'O script do Google publicado ainda é o antigo (sem o envio pela nuvem).':'Não deu: '+er,'erro'); return; }
  await nveLer(true); toast(on?'Envio pela nuvem desligado para '+tituloProd(l)+'.':'Envio pela nuvem ligado para '+tituloProd(l)+'. As mensagens de hoje são conferidas por este computador e saem pelo Google.','ok'); NVE.sig={}; try{ render(); }catch(e){} if(!on) nveAprovar().catch(function(){}); }
function nveBotao(l,i){ return '<div class="filtros"><span class="nota uzinfo">☁ Envio pela nuvem: <b>'+esc(nveStatusTxt(l))+'</b></span>'+((i&&i.url&&i.token)||nveOn(l)?'<button class="btn sec mini" data-nveloja="'+l+'">'+(nveOn(l)?'Desligar envio pela nuvem':'Ligar envio pela nuvem')+'</button>':'')+'</div>'; }
(function nveVez(ms){ setTimeout(function(){ nveAprovar().catch(function(){}).then(function(){ nveVez(90e3); }); },ms); })(25e3);
setTimeout(function(){ nveLer(true).catch(function(){}); },15e3);
/* v5.25.2 (Marcelo 22/12: "ligar agora, sem depender de funcionário"): o administrador pede em envio_nuvem/pedido/{L}={on:true};
   o computador da loja (o que tem a Uazapi dela) liga o envio pela nuvem sozinho, sem perguntar, e grava o resultado em pedido/{L}/res. */
var NVE_PED_TENT={};
async function nvePedidoVer(){ if(!syncAtivo()) return; var P=NVE.ped||{};
  for(var i=0;i<LOJAS_ENVIO.length;i++){ var l=LOJAS_ENVIO[i], pd=P[l]; if(!pd||!pd.on||nveOn(l)||!podeLoja(l)) continue; var inst=uazInst(l)&&(uazCfg().inst||{})[l]; if(!inst||!inst.url||!inst.token) continue;
    if(NVE_PED_TENT[l]&&Date.now()-NVE_PED_TENT[l]<10*60e3) continue; NVE_PED_TENT[l]=Date.now(); var j;
    try{ j=await rdChamar({acao:'envioNuvem',token:AU.tok||'',teste:!!window.AMB_TESTE,loja:l,ligar:true,url:uazBase(inst),tokUaz:inst.token}); }catch(e){ j={erro:e.message||'sem resposta do script'}; }
    try{ await fb('PATCH','envio_nuvem/pedido/'+l+'/res',{ok:!!(j&&j.ok),erro:j&&j.ok?'':String((j&&j.erro)||'?').slice(0,160),em:new Date().toISOString(),pc:idAba(),nome:(S.sync&&S.sync.computador)||''}); }catch(e){}
    if(j&&j.ok){ await nveLer(true); NVE.sig={}; nveAprovar().catch(function(){}); } } }
/* v5.25.2: versão nova publicada = o computador recarrega sozinho (no máx. 1 vez a cada 30 min por versão; nunca com a pessoa digitando) */
function nveVerNum(v){ return String(v||'').split('.').map(function(x){ return ('000'+(parseInt(x,10)||0)).slice(-3); }).join('.'); }
function nveRecarregarVer(){ var r=NVE.rec; if(!r||!r.v||nveVerNum(r.v)<=nveVerNum(VERSAO_CESTA)) return; var k='cesta_rec_'+r.v, ult=+(localStorage.getItem(k)||0); if(Date.now()-ult<30*60e3) return;
  var ae=document.activeElement; if(ae&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)&&String(ae.value||'').length) return; if(document.querySelector('#modal.on')) return;
  localStorage.setItem(k,String(Date.now())); location.reload(); }
setInterval(function(){ nveLer().then(function(){ nveRecarregarVer(); return nvePedidoVer(); }).catch(function(){}); },60e3);
if(window.AMB_TESTE) window.__nve={nvePedidoVer:nvePedidoVer,nveRecarregarVer:nveRecarregarVer,nveVerNum:nveVerNum,NVE:NVE,FM:FM,S:S,nveAprovar:nveAprovar,nveAprovarLoja:nveAprovarLoja,nveLer:nveLer,nveQuando:nveQuando,nveDeixa:nveDeixa,nveStatusTxt:nveStatusTxt,nveAlarme:nveAlarme,nveLigar:nveLigar,processarFila:processarFila,filaConferir:filaConferir,regMontar:regMontar,registrarContato:registrarContato,loteUazapi:loteUazapi,sugestoes:sugestoes,podeSair:podeSair,motorTxt:motorTxt,pnAlarmesAuto:pnAlarmesAuto,uazInst:uazInst,render:render,nveVoltarSe:nveVoltarSe,nveSrvOk:nveSrvOk,nveAprovadoHoje:nveAprovadoHoje};
