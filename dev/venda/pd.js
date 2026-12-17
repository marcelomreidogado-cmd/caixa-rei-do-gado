/* =================== v5.23 — VENDA NA VEIA (Marcelo, 16/12/2026): pedido na conversa, oportunidades abertas, quadro de pedidos e placar em reais ===================
   pedidos/{LOJA}/{id} = {K,nome,cel,loja,itens:[{p,q,v}],total,modo:'retira'|'entrega',dia,hora,obs,st:'aberto'|'pronto'|'entregue'|'cancelado',por,usr,em,org,alt,fim}
   oport/{LOJA}/{K}   = {em,tipo:'pedido'|'preco'|'tem'|'entrega',txt,st:'aberta'|'pedido'|'perdida'|'nao',nome,fim:{em,por,motivo}}
   Regra de banda (v5.12.5): nada de leitura periódica; lê ao abrir (pedidos dos últimos 60 dias) e depois só o que o aviso em eventos (t:'ped' / t:'op') apontar.
   Gravação que falha (sem internet) fica guardada no computador e é reenviada sozinha: pedido anotado não se perde. */
var PD={d:{},ok:false,ver:0,pend:[]}, OP={d:{},ok:false,ver:0};
var PD_ST={aberto:'A preparar',pronto:'Pronto',entregue:'Entregue',cancelado:'Cancelado'};
var OP_TIPO={pedido:'fez um pedido',preco:'perguntou o preço',tem:'perguntou se tem',entrega:'perguntou da entrega'};
var OP_MOTIVOS=[['preco','Achou caro'],['falta','Não tinha o produto'],['pergunta','Só perguntou'],['depois','Vai comprar depois'],['nao','Não era venda']];
var OP_ATRASO=120; /* minutos, no horário da loja, para a oportunidade sem fechamento virar alerta */
function pdNum(s){ s=String(s==null?'':s).replace(/[^\d.,]/g,''); if(!s) return 0; if(s.indexOf(',')>=0) s=s.replace(/\./g,'').replace(',','.'); else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s=s.replace(/\./g,''); var v=parseFloat(s); return isFinite(v)?Math.round(v*100)/100:0; }
function pdValTxt(v){ return v?num(v,2):''; }
function pdUsr(){ try{ return (typeof AU!=='undefined'&&AU&&AU.user)?nomeUsuario(AU.user):''; }catch(e){ return ''; } }
function pdLojasVis(){ return LOJAS_ENVIO.filter(function(l){ return podeLoja(l)&&(!S.loja||l===S.loja); }); }
function pdDiaLocal(iso){ return iso?new Date(iso).toLocaleDateString('sv-SE'):''; }
function pdPendChave(){ return 'cesta_pd_pend_'+String((S.sync&&S.sync.raiz)||''); }
function pdPendSalvar(){ try{ localStorage.setItem(pdPendChave(),JSON.stringify(PD.pend.slice(-200))); }catch(e){} }
function pdAplicarLocal(m,p,b){ var a=String(p).split('/'), D=a[0]==='pedidos'?PD.d:a[0]==='oport'?OP.d:null; if(!D||a.length!==3) return; D[a[1]]=D[a[1]]||{}; if(m==='PUT'){ if(b==null) delete D[a[1]][a[2]]; else D[a[1]][a[2]]=b; } else if(m==='PATCH'&&D[a[1]][a[2]]) Object.assign(D[a[1]][a[2]],b); }
function pdTempo(pr,ms){ return Promise.race([pr,new Promise(function(_,rej){ setTimeout(function(){ var e=new Error('A nuvem demorou a responder'); e.offline=true; rej(e); },ms||15000); })]); }
/* Toda gravação entra PRIMEIRO na fila guardada no computador e só sai quando a nuvem confirma: pedido anotado não se perde com internet travada, aba fechada ou recarga.
   g = hora da mensagem que abriu a oportunidade (confere a nuvem antes de gravar, para nunca reabrir o que outro computador fechou). */
function pdGravar(m,p,b,g){ PD.pend.push({m:m,p:p,b:b,g:g||null}); pdPendSalvar(); pdReenviar(); return true; }
function opHistDe(n,K){ if(!n||!n.em) return (n&&n.hist)||null; var st=n.st==='aberta'?opEstado(n,K):n.st, h=(n.hist||[]).slice(); if(st&&st!=='aberta') h.push({em:n.em,tipo:n.tipo,st:st,fim:n.fim||null}); return h.length?h.slice(-8):null; }
async function pdReenviar(){ if(PD.reenv||!PD.pend.length) return; if(!syncAtivo()){ clearTimeout(PD.rt); PD.rt=setTimeout(pdReenviar,30000); return; } PD.reenv=true; var av={}, recarregar=false;
  try{ while(PD.pend.length){ var x=PD.pend[0], a=String(x.p).split('/'), pula=false;
      if(a[0]==='oport'&&x.m==='PUT'&&x.g&&x.b){ var n=await pdTempo(fb('GET',x.p));
        if(n&&((n.fim&&n.fim.em>=x.g)||(n.st==='aberta'&&opEstado(n,a[2])==='aberta'&&n.em<=x.b.em&&OP_PESO[n.tipo]>=OP_PESO[x.b.tipo]))){ pula=true; OP.d[a[1]]=OP.d[a[1]]||{}; OP.d[a[1]][a[2]]=n; }
        else if(n){ var hh=opHistDe(n,a[2]); if(hh) x.b.hist=hh; } }
      if(!pula){ try{ await pdTempo(fb(x.m,x.p,x.b)); }
        catch(e){ if(e&&e.offline) throw e; x.t=(x.t||0)+1; pdPendSalvar(); if(x.t<3) throw e; /* recusado 3 vezes pela nuvem (não é falta de internet): sai da fila para não travar as outras gravações */
          PD.pend.shift(); pdPendSalvar(); recarregar=true; try{ toast('Uma alteração de pedido não foi aceita pela nuvem. Confira o pedido e tente de novo.','erro'); }catch(e2){} continue; }
        var ck=chaveTempo(); PD.visto=PD.visto||{}; PD.visto[ck]=1; fb('PUT','pd_mud/'+a[1]+'/'+ck,{p:a[0]==='pedidos'?'p':'o',id:a[2]}).catch(function(){});
        av[x.p]=a[0]==='pedidos'?{t:'ped',loja:a[1],id:a[2]}:{t:'op',loja:a[1],K:a[2]}; }
      if(PD.pend[0]===x){ PD.pend.shift(); pdPendSalvar(); } } }
  catch(e){ clearTimeout(PD.rt); PD.rt=setTimeout(pdReenviar,30000); }
  PD.reenv=false; Object.keys(av).forEach(function(k){ avisarMudanca(av[k]); }); if(recarregar){ PD.pendLido=false; pdCarregar(); } pdMudou(); pdRender(); }
function pdPendAplicar(){ PD.pend.forEach(function(x){ pdAplicarLocal(x.m,x.p,x.b); }); }
async function pdCarregar(){ if(!PD.pendLido){ PD.pendLido=true; try{ PD.pend=JSON.parse(localStorage.getItem(pdPendChave())||'[]')||[]; }catch(e){ PD.pend=[]; } }
  if(!syncAtivo()){ pdPendAplicar(); pdMudou(); return; } if(PD.carregando) return; PD.carregando=true;
  var ini=(Date.now()-60*864e5).toString(36).padStart(9,'0'), ls=LOJAS_ENVIO.filter(function(l){ return podeLoja(l); });
  try{ PD.cur=PD.cur||{}; for(var i=0;i<ls.length;i++){ var t0=Date.now(), pp=(await pdTempo(fb('GET','pedidos/'+ls[i],undefined,'orderBy=%22%24key%22&startAt=%22'+ini+'%22'),25000))||{}, oo=(await pdTempo(fb('GET','oport/'+ls[i]),25000))||{}; PD.d[ls[i]]=pp; OP.d[ls[i]]=oo; PD.cur[ls[i]]=t0; }
    PD.ok=OP.ok=true; pdPendAplicar(); pdMudou(); pdVigiar(); pdReenviar(); opLimpar(); }
  catch(e){ clearTimeout(PD.tmr); PD.tmr=setTimeout(pdCarregar,60000); } PD.carregando=false; }
/* Reserva para quando o canal ao vivo cai: cada gravação deixa um aviso pequeno em pd_mud/{LOJA}/{chaveTempo} = {p,id}. A cada 3 min, com a tela visível,
   o computador lê só os avisos novos (startAt) e busca só os pedidos que mudaram. Nunca relê o nó inteiro de tempos em tempos (regra de banda). */
function pdVigiar(){ if(PD.vg) return; PD.vg=setInterval(pdRevVer,180000); try{ document.addEventListener('visibilitychange',function(){ if(!document.hidden&&Date.now()-(PD.vgEm||0)>60000) pdRevVer(); }); }catch(e){} }
async function pdRevVer(){ if(PD.vgR||!PD.ok||!syncAtivo()||(typeof document!=='undefined'&&document.hidden)) return; PD.vgR=true; PD.vgEm=Date.now(); PD.visto=PD.visto||{}; var mudou=false;
  try{ var ls=LOJAS_ENVIO.filter(function(l){ return podeLoja(l); }); for(var i=0;i<ls.length;i++){ var l=ls[i], t0=Date.now(), de=Math.max(0,(PD.cur[l]||t0)-15*60e3).toString(36).padStart(9,'0');
      var r=(await pdTempo(fb('GET','pd_mud/'+l,undefined,'orderBy=%22%24key%22&startAt=%22'+de+'%22')))||{}, ks=Object.keys(r).filter(function(k){ return !PD.visto[k]; }), feitos={};
      for(var j=0;j<ks.length&&j<60;j++){ var m=r[ks[j]]; PD.visto[ks[j]]=1; if(!m||!m.id||/[.#$\[\]\/]/.test(m.id)||feitos[m.p+m.id]) continue; feitos[m.p+m.id]=1; if(PD.pend.some(function(x){ return x.p.split('/')[2]===m.id; })) continue;
        if(m.p==='p'){ var v=await fb('GET','pedidos/'+l+'/'+m.id); PD.d[l]=PD.d[l]||{}; if(v) PD.d[l][m.id]=v; else delete PD.d[l][m.id]; } else { var o=await fb('GET','oport/'+l+'/'+m.id); OP.d[l]=OP.d[l]||{}; if(o) OP.d[l][m.id]=o; else delete OP.d[l][m.id]; } mudou=true; }
      PD.cur[l]=t0; } }catch(e){} PD.vgR=false; if(mudou){ pdMudou(); pdRender(); } }
async function pdEvento(e){ if(!e||LOJAS_ENVIO.indexOf(e.loja)<0||!podeLoja(e.loja)) return; try{
    if(e.t==='ped'&&e.id&&!/[.#$\[\]\/]/.test(e.id)){ if(PD.pend.some(function(x){ return x.p==='pedidos/'+e.loja+'/'+e.id; })) return; var v=await fb('GET','pedidos/'+e.loja+'/'+e.id); PD.d[e.loja]=PD.d[e.loja]||{}; if(v) PD.d[e.loja][e.id]=v; else delete PD.d[e.loja][e.id]; }
    else if(e.t==='op'&&e.K&&!/[.#$\[\]\/]/.test(e.K)){ if(PD.pend.some(function(x){ return x.p==='oport/'+e.loja+'/'+e.K; })) return; var o=await fb('GET','oport/'+e.loja+'/'+e.K); OP.d[e.loja]=OP.d[e.loja]||{}; if(o) OP.d[e.loja][e.K]=o; else delete OP.d[e.loja][e.K]; }
  }catch(x){} pdMudou(); pdRender(); }
function pdMudou(){ PD.ver++; OP.ver++; PD._l=null; OP._l=null; try{ if(S.model) badge('pedidos',pdSelo()); }catch(e){} }
function pdRender(){ clearTimeout(PD.rd); PD.rd=setTimeout(function(){ try{ if(S.model) badge('pedidos',pdSelo()); }catch(e){} if(S.aba==='pedidos') renderLivre(function(){ return S.aba==='pedidos'; }); else if(S.aba==='conversas'||S.aba==='painel') avRender(); },300); }
async function opLimpar(){ var mk='cesta_op_limpo_'+String((S.sync&&S.sync.raiz)||''); try{ if(localStorage.getItem(mk)===hoje()) return; }catch(e){ return; } /* 1×/dia, só no computador que envia pela loja: oportunidade com mais de 45 dias e avisos pd_mud com mais de 2 dias saem da nuvem */
  var lim=new Date(Date.now()-45*864e5).toISOString(), limK=(Date.now()-2*864e5).toString(36).padStart(9,'0'); for(var l in OP.d){ if(!uazInst(l)) continue; var p={}; Object.keys(OP.d[l]||{}).forEach(function(K){ var o=OP.d[l][K]; if(o&&o.em&&o.em<lim&&!PD.pend.some(function(x){ return x.p==='oport/'+l+'/'+K; })){ p[K]=null; delete OP.d[l][K]; } }); try{ if(Object.keys(p).length) await fb('PATCH','oport/'+l,p);
      var mm=(await fb('GET','pd_mud/'+l,undefined,'shallow=true'))||{}, q={}; Object.keys(mm).forEach(function(k){ if(k<limK) q[k]=null; }); if(Object.keys(q).length) await fb('PATCH','pd_mud/'+l,q); }catch(e){} }
  try{ localStorage.setItem(mk,hoje()); }catch(e){} }


/* ---------- o que já temos em casa (Marcelo 16/12): último preço de cada produto e taxa de entrega vêm dos relatórios importados ---------- */
/* taxa de uma linha ENTREGA: "ENTREGA 8,5" vem com qtd 1 e valor 8,50; "ENTREGA AVULSA" vem com preço 1 e a taxa na quantidade (qtd 15 = R$ 15) */
function pdTaxaLinha(it){ var q=it.qtd>0?it.qtd:1, u=it.valor/q; return Math.round((u<=1.5?it.valor:u)*100)/100; }
/* preço de tabela a partir das vendas: o relatório traz valor e quantidade; valor/qtd dá 72,89–72,91 para o mesmo 72,90. Cada venda aceita os preços (em centavos) cujo total arredondado bate com o valor; vence o preço que explica mais vendas do último dia (empate: o que explica mais vendas dos 30 dias; depois centavo final 0, 9, 5). A tabela do Alterdata tem preços como 78,89 e 184,89: quem decide são as vendas. c = vendas explicadas no último dia + nas anteriores dos 30 dias (venda única com preço diferente = c 1, pode ser desconto). */
function pdPrecoDe(v1,v0){ var cand={}; v1.forEach(function(s){ if(!(s.q>0)) return; var lo=Math.ceil((s.v-0.0051)/s.q*100-1e-9), hi=Math.floor((s.v+0.0051)/s.q*100+1e-9); if(hi-lo>40) return; for(var c=lo;c<=hi;c++) cand[c]=1; var r=Math.round(s.p*100); if(!(r>=lo&&r<=hi)&&lo>hi) cand[r]=1; });
  function ex(c,a){ var n=0; a.forEach(function(s){ if(s.q>0&&Math.abs(c/100*s.q-s.v)<=0.0051) n++; else if(!(s.q>0)&&Math.round(s.p*100)===c) n++; }); return n; }
  function fim(c){ var u=((c%10)+10)%10; return u===0?0:u===9?1:u===5?2:3; }
  var ks=Object.keys(cand).map(Number); if(!ks.length){ var o={}; v1.forEach(function(s){ var r=Math.round(s.p*100); o[r]=(o[r]||0)+1; }); ks=Object.keys(o).map(Number); }
  var best=null; v0=v0||[]; ks.forEach(function(c){ var n=ex(c,v1), n0=ex(c,v0), f=fim(c); if(!best||n>best.n||(n===best.n&&(n0>best.n0||(n0===best.n0&&(f<best.f||(f===best.f&&c>best.c)))))) best={c:c,n:n,n0:n0,f:f}; });
  if(!best) return {p:0,c:0}; return {p:best.c/100,c:best.n+best.n0}; }
function pdDados(){ var m=S.model; if(!m) return {pr:{},tx:{},txL:{}}; if(PD._dd&&PD._ddM===m) return PD._dd; var lim=addDias(m.refData,-30), T={}, un={}, tx={}, txL={};
  Object.keys(m.produtos||{}).forEach(function(pk){ var p=m.produtos[pk]; if(p&&p.cod) un[p.cod]=p.unidade||''; });
  (m.lista||[]).forEach(function(c){ var b=rgNorm(c.bairro||''); (c.compras||[]).forEach(function(d){ (d.itens||[]).forEach(function(it){ var pn=it.produto||''; if((pn.charCodeAt(0)===69||pn.charCodeAt(0)===101)&&/^ENTREGA\b/i.test(pn)){ if(it.valor>0&&d.loja){ var v=pdTaxaLinha(it); (txL[d.loja]=txL[d.loja]||{})[v]=((txL[d.loja]||{})[v]||0)+1; if(b){ var kb=d.loja+'|'+b; (tx[kb]=tx[kb]||[]).push(v); } } return; }
        if(d.data<lim||!(it.preco>0)||!it.cod) return; var k=d.loja+'|'+it.cod, x=T[k]; if(!x) x=T[k]={d:d.data,v1:[],v0:[],n:0,nome:it.produto,cod:it.cod,un:un[it.cod]||''}; x.n++; var s={q:it.qtd,v:it.valor,p:it.preco};
        if(d.data>x.d){ x.v0=x.v0.concat(x.v1); x.d=d.data; x.v1=[s]; } else if(d.data===x.d) x.v1.push(s); else x.v0.push(s); }); }); });
  Object.keys(T).forEach(function(k){ var x=T[k], r=pdPrecoDe(x.v1,x.v0); x.p=r.p; x.c=r.c; delete x.v1; delete x.v0; });
  PD._dd={pr:T,tx:tx,txL:txL}; PD._ddM=m; return PD._dd; }
function pdPreco(loja,cod){ return (loja&&cod&&pdDados().pr[loja+'|'+cod])||null; }
function pdPrecoTxt(x){ return x?brl(x.p)+(x.un==='kg'?' o kg':x.un==='un'?' cada':''):''; }
/* Cliente perguntou o preço: responde com o último preço do relatório de vendas (nunca inventa). Até 3 produtos do corte, os mais vendidos na loja. */
function pdRespPreco(cs,loja,nome){ try{ if(!cs||cs.length!==1||!loja) return ''; var vistos={}, ps=prodsDoCorte(cs[0]).filter(function(p){ return p&&p.ativo!==false&&!p.promo&&p.cod&&!vistos[p.cod]&&(vistos[p.cod]=1)&&papelOferta(p.produto)!=='nunca'; }).map(function(p){ var pa=precoAtual(p.chave,loja), x=pdPreco(loja,p.cod); /* preço confiável: o da regra antiga (explica todas as vendas do dia) ou o preço de tabela do último dia de venda que explica 2+ vendas dos 30 dias; venda única pode ser desconto */
        return {p:p,n:x?x.n:0,nat:nomeNatural(p.produto).toLowerCase(),t:(x&&x.p>0&&x.c>=2&&x.d>=addDias(S.model.refData,-14))?pdPrecoTxt(x):(pa?brl(pa.v)+' '+pa.un:'')}; }).filter(function(o){ return o.n>0; }).sort(function(a,b){ return b.n-a.n; });
    /* o mais vendido do corte na loja tem de ter preço confiável: senão a resposta falaria de outro produto (ex.: perguntou do filé mignon e sairia o suíno) */
    if(!ps.length||!ps[0].t) return ''; var nomes={}; ps=ps.filter(function(o){ if(!o.t||nomes[o.nat]) return false; nomes[o.nat]=1; return true; }).slice(0,3);
    var t=ps.map(function(o){ return o.nat+' '+o.t; });
    if(t.length===1) return (ehFemProd(ps[0].p.produto)?'A ':'O ')+t[0].replace(/ (R\$)/,' está $1')+', '+nome+'. Vai querer?';
    return nome+', '+listaPT(t)+'. Qual você prefere?'; }catch(e){ return ''; } }
function pdBuscar(loja,txt){ var tk=rgNorm(txt||'').split(' ').filter(function(w){ return w.length>=2; }); if(!tk.length||!loja) return []; var pr=pdDados().pr, out=[]; Object.keys(pr).forEach(function(k){ if(k.indexOf(loja+'|')!==0) return; var x=pr[k], n=' '+rgNorm(x.nome); if(tk.every(function(w){ return n.indexOf(' '+w)>=0; })) out.push(x); }); return out.sort(function(a,b){ return b.n-a.n; }).slice(0,6); }
function pdQtdNum(q,un){ var s=' '+String(q||'').toLowerCase().replace(/,/g,'.').replace(/\s+/g,' ').trim()+' ', PESO='(kg|kgs|kilos?|quilos?|g|gr|grs|gramas?)', m;
  var kg=function(n,u){ n=parseFloat(n); return /^(g|gr|grs|grama)/.test(u)?n/1000:n; };
  if((m=s.match(new RegExp('^ (\\d+) ?(?:x|pacotes?|pcts?|bandejas?|embalagens?|pe[cç]as?|unidades?)(?: de)? ?(\\d+(?:\\.\\d+)?) ?'+PESO+' $')))) return (+m[1])*kg(m[2],m[3]); /* 2 pacotes de 500g */
  if((m=s.match(new RegExp('^ (\\d+) ?(?:kg|kgs|kilos?|quilos?) e mei[oa] $')))) return (+m[1])+0.5;
  if((m=s.match(new RegExp('^ 1/2 ?(?:kg|kilo|quilo) $')))||/^ mei[oa]( kg| kilo| quilo)? $/.test(s)) return 0.5;
  if((m=s.match(new RegExp('^ (\\d+(?:\\.\\d+)?) ?'+PESO+' $')))) return kg(m[1],m[2]);
  if((m=s.match(/^ (\d+(?:\.\d+)?) $/))){ var n=parseFloat(m[1]); return un==='kg'?(n<=30?n:0):(n<=200&&n===Math.floor(n)?n:0); } /* número puro: kg só até 30; unidade só inteiro */
  if((m=s.match(/^ (\d+) ?(un|und|unid|unidades?|pacotes?|pcts?|bandejas?|pe[cç]as?) $/))&&un!=='kg') return +m[1];
  return 0; } /* "4 bifes", "3 grandes", "500" de kg: sem conta — a loja digita o valor */
function pdTaxaSug(c,loja){ var D=pdDados(), R={v:0,de:'',ops:[]}; if(!loja) return R; var o=D.txL[loja]||{}; R.ops=Object.keys(o).map(Number).filter(function(v){ return v>0; }).sort(function(a,b){ return o[b]-o[a]; }).slice(0,5).sort(function(a,b){ return a-b; });
  if(c&&!c.avulso){ var u=null; (c.compras||[]).forEach(function(d){ (d.itens||[]).forEach(function(it){ if(/^ENTREGA\b/.test(rgNorm(it.produto||''))&&it.valor>0&&(!u||d.data>u.d)) u={v:pdTaxaLinha(it),d:d.data}; }); });
    if(u){ R.v=u.v; R.de='última entrega dele, em '+dBR(u.d).slice(0,5); return R; }
    var b=rgNorm(c.bairro||''), a=b?(D.tx[loja+'|'+b]||[]).slice().sort(function(x,y){ return x-y; }):[]; if(a.length){ R.v=a[Math.floor(a.length/2)]; R.de=num(a.length)+' entrega(s) da loja no bairro '+tituloProd(c.bairro); } }
  return R; }
function pdLinhaCalc(r){ if(!r||!r.dataset.pr) return; var vl=r.querySelector('.pd-vl'); if(!vl||vl.dataset.man) return; var q=pdQtdNum(r.querySelector('.pd-qt').value,r.dataset.un||''); vl.value=q?num(Math.round(q*(+r.dataset.pr)*100)/100,2):''; pdSomar(); }
function pdLinhaProd(r,cod,nome){ if(!r) return; var l=(document.getElementById('pdLoja')||{}).value||'', x=pdPreco(l,cod), ip=r.querySelector('.pd-p'), vl=r.querySelector('.pd-vl'); ip.value=tituloProd(nome||(x&&x.nome)||''); if(x){ r.dataset.pr=x.p; r.dataset.un=x.un||''; vl.placeholder=num(x.p,2)+(x.un==='kg'?'/kg':''); vl.title='Último preço nos relatórios ('+dBR(x.d).slice(0,5)+'): '+pdPrecoTxt(x)+'. O valor é calculado pela quantidade e pode ser corrigido.'; } else { delete r.dataset.pr; delete r.dataset.un; vl.placeholder='R$'; vl.title=''; } pdLinhaCalc(r); }
function pdSugerir(r){ var bx=document.getElementById('pdSug'); if(!bx) return; var l=(document.getElementById('pdLoja')||{}).value||'', v=r?r.querySelector('.pd-p').value:'', ach=v.trim().length>=2?pdBuscar(l,v):[]; PD.rowAt=r;
  bx.innerHTML=ach.map(function(x){ return '<button type="button" class="chip" data-pdsug="'+esc(x.cod)+'">'+esc(tituloProd(x.nome))+' <small>'+esc(pdPrecoTxt(x))+'</small></button>'; }).join(''); }
function pdTaxaVer(){ var md=(document.getElementById('pdModo')||{}).value, bx=document.getElementById('pdTaxaBox'); if(!bx) return; bx.hidden=md!=='entrega'; var t=document.getElementById('pdTaxa'); if(md==='entrega'&&t&&!t.value&&!t.dataset.man&&bx.dataset.sug){ t.value=bx.dataset.sug; } pdSomar(); }

/* ---------- pedidos ---------- */
function pdLista(){ var ch=PD.ver+'|'+(S.loja||'')+'|'+(PERM.ok?1:0); if(PD._l&&PD._lc===ch) return PD._l; var out=[]; pdLojasVis().forEach(function(l){ var o=PD.d[l]||{}; Object.keys(o).forEach(function(id){ var p=o[id]; if(p&&p.em&&p.dia) out.push(Object.assign({},p,{id:id,loja:l})); }); });
  out.sort(function(a,b){ return (a.dia+(a.hora||'99'))<(b.dia+(b.hora||'99'))?-1:1; }); PD._l=out; PD._lc=ch; return out; }
function pdAtrasado(p){ if(p.st!=='aberto') return false; var h=hoje(); if(p.dia<h) return true; if(p.dia>h||!p.hora) return false; var n=new Date(), hm=('0'+n.getHours()).slice(-2)+':'+('0'+n.getMinutes()).slice(-2); n=new Date(Date.now()-20*60e3); if(n.toLocaleDateString('sv-SE')<h) return false; hm=('0'+n.getHours()).slice(-2)+':'+('0'+n.getMinutes()).slice(-2); return p.hora<hm; } /* 20 min de tolerância */
function pdDoCliente(c,l){ if(!c) return []; var ks=reclKs(c), o=PD.d[l]||{}, out=[]; Object.keys(o).forEach(function(id){ var p=o[id]; if(p&&p.K&&ks.indexOf(p.K)>=0) out.push(Object.assign({},p,{id:id,loja:l})); }); return out.sort(function(a,b){ return a.em<b.em?1:-1; }); }
function pdQuandoTxt(p,frase){ var h=hoje(), d=p.dia, dd=dias(h,d), ds=diaSemanaCurto(d), t=dd===0?'hoje':dd===1?'amanhã':frase?((ds==='sábado'||ds==='domingo'?'no ':'na ')+ds+', '+dBR(d).slice(0,5)):(ds.slice(0,3)+' '+dBR(d).slice(0,5));
  if(p.hora){ var hm=p.hora.split(':'); t+=frase?' às '+(+hm[0])+'h'+(hm[1]!=='00'?hm[1]:''):' '+p.hora; } return t; }
function pdItemTxt(it){ var q=String(it.q||'').trim(), p=String(it.p||'').trim(); return q?(/^\d+([.,]\d+)?$/.test(q)?q+' '+p:q+' de '+p):p; }
function pdItensTxt(p){ return (p.itens||[]).map(pdItemTxt); }
function pdNomeMsg(p,c){ var n=''; try{ n=c&&!c.avulso?nomeTrat(c):primeiroNome(p.nome||''); }catch(e){ n=primeiroNome(p.nome||''); } n=String(n||'').trim(); return /^[A-Za-zÀ-ÿ' -]{2,30}$/.test(n)?n:''; }
function pdTxtConf(p,c){ var n=pdNomeMsg(p,c), its=listaPT(pdItensTxt(p).map(function(x){ return x.toLowerCase(); }));
  return acentuar('Pedido anotado'+(n?', '+n:'')+'! '+(its?its.charAt(0).toUpperCase()+its.slice(1)+'. ':'')+(p.total?'Total '+brl(p.total)+(p.modo==='entrega'&&p.taxa&&!p.totalMan?', já com a entrega de '+brl(p.taxa):'')+'. ':'')+(p.modo==='entrega'?'Entrega ':'Retirada ')+pdQuandoTxt(p,true)+'. Qualquer mudança é só me avisar.'); }
function pdTxtPronto(p,c){ var n=pdNomeMsg(p,c); return acentuar((n?n+', seu':'Seu')+' pedido '+(p.modo==='entrega'?'está saindo para entrega.':'está pronto para retirada no Rei do Gado '+tituloProd(p.loja)+'.')); }
function pdTxtLembrar(p,c){ var n=pdNomeMsg(p,c); return acentuar((n?n+', passando':'Passando')+' para confirmar o seu pedido: '+(p.modo==='entrega'?'entrega ':'retirada ')+pdQuandoTxt(p,true)+'. Está tudo certo?'); }
function pdCaixa(p){ if(!p.K||p.st==='cancelado') return null; var c=clientePorK(p.K); if(!c||c.avulso||!c.compras) return null; var d1=addDias(p.dia,1), x=c.compras.filter(function(k){ return k.data===p.dia; })[0]||c.compras.filter(function(k){ return k.data===d1; })[0]; return x?{valor:x.valor,data:x.data}:null; }
function pdCartao(p,o){ o=o||{}; var c=p.K?clientePorK(p.K):null, at=pdAtrasado(p), key=esc(p.loja+'|'+p.id), cx=p.st==='entregue'?pdCaixa(p):null, ab=p.st==='aberto'||p.st==='pronto';
  var bts=(p.st==='aberto'?'<button class="btn mini" data-pdst="'+key+'|pronto"'+(o.conv?' data-sugresp="'+esc(pdTxtPronto(p,c))+'"':'')+'>✔ Pronto</button>':'')+
    (ab?'<button class="btn '+(p.st==='pronto'?'':'sec ')+'mini" data-pdst="'+key+'|entregue">'+(p.modo==='entrega'?'Entregue':'Retirado')+'</button>':'')+
    (o.conv&&ab?'<button class="btn sec mini" data-sugresp="'+esc(dias(hoje(),p.dia)>=1?pdTxtLembrar(p,c):pdTxtConf(p,c))+'">'+(dias(hoje(),p.dia)>=1?'💬 Confirmar com o cliente':'💬 Enviar o resumo')+'</button>':'')+
    (!o.conv&&c?'<button class="btn sec mini" data-pdconv="'+key+'">💬 Conversa</button>':'')+
    (ab?'<button class="btn sec mini" data-pdedit="'+key+'">Editar</button><button class="btn sec mini perigo" data-pdst="'+key+'|cancelado">Cancelar</button>':'');
  return '<div class="pd-card st-'+esc(p.st)+(at?' late':'')+'"><div class="pd-c1"><b class="pd-n">'+(o.conv?'🛒 Pedido':esc(tituloProd(p.nome||'Cliente')))+'</b><span class="pd-q">'+esc((p.modo==='entrega'?'Entrega ':'Retira ')+pdQuandoTxt(p))+(at?' · <i class="tg rc">atrasado</i>':p.st!=='aberto'?' · <i class="tg">'+esc(PD_ST[p.st])+'</i>':'')+'</span><b class="pd-v">'+(p.total?brl(p.total):'—')+'</b></div>'+
    '<div class="pd-its">'+pdItensTxt(p).map(function(x,i){ var v=(p.itens[i]||{}).v; return '<span>'+esc(x)+(v?' <small>'+brl(v)+'</small>':'')+'</span>'; }).join('')+(p.modo==='entrega'&&p.taxa?'<span>Entrega <small>'+brl(p.taxa)+'</small></span>':'')+'</div>'+(p.obs?'<q>'+esc(p.obs)+'</q>':'')+
    '<small class="nota">'+esc((o.conv?'':tituloProd(p.loja)+' · ')+'anotado por '+(p.por||p.usr||'—')+' · '+quandoCurto(p.em))+(p.cel&&!c?' · '+esc(foneFmt(p.cel)):'')+(cx?' · <b class="pd-ok">no caixa em '+esc(dBR(cx.data).slice(0,5))+': '+brl(cx.valor)+'</b>':'')+'</small>'+(bts?'<div class="row">'+bts+'</div>':'')+'</div>'; }
async function pdSalvar(l,id,p){ PD.d[l]=PD.d[l]||{}; PD.d[l][id]=p; pdMudou(); return pdGravar('PUT','pedidos/'+l+'/'+id,p); }
async function pdMudar(l,id,ch){ var p=PD.d[l]&&PD.d[l][id]; if(!p) return false; Object.assign(p,ch); pdMudou(); return pdGravar('PATCH','pedidos/'+l+'/'+id,ch); }

/* ---------- oportunidades: o cliente levantou a mão (pedido, preço, "tem?", entrega) e ainda não virou pedido ---------- */
var RE_OP_PRECO=/\b(QUANTO|VALOR|PRECO|QTO|QNT|QNTO|A COMO|TA SAINDO|ESTA SAINDO)\b/, RE_OP_PED=/\b(QUERO|QUERIA|SEPARA|SEPARE|SEPARAR|SEPARAD\w*|RESERVA|RESERVAR|VOU QUERER|ME VE|MANDA|MANDE|PODE MANDAR|GUARDA|GUARDE|ME ARRUMA|FECHA PRA MIM|FECHA PARA MIM|VOU PASSAR (AI )?(PRA|PARA) PEGAR|ENCOMENDA|ENCOMENDAR|PRECISO DE|PRECISAVA DE|GOSTARIA DE)\b/, RE_OP_QTD=/\b(\d+ ?(KG|KGS|KILOS?|QUILOS?|G|GR|GRAMAS)|MEIO (KILO|QUILO|KG)|PECAS?|PACOTES?|BANDEJAS?|UNIDADES?)\b/, RE_OP_QN=/\b\d+([.,]\d+)? ?(KG|KGS|KILOS?|QUILOS?|G|GR|GRAMAS|PACOTES?|PECAS?|BANDEJAS?|UNIDADES?)\b|\bMEIO (KILO|QUILO|KG)\b/, RE_OP_NAO=/\b(NAO QUERO|NAO PRECISA|NAO VOU (QUERER|PRECISAR|LEVAR|PEGAR)|NAO OBRIGAD|OBRIGAD[AO] NAO|CANCELA|CANCELAR|DESISTI|JA COMPREI|JA PEGUEI)\b/, RE_OP_ENT=/\b(ENTREGAS?|ENTREGAM|ENTREGAR|ENTREGUE|FRETE|DELIVERY)\b/, RE_OP_FORA=/\b(FOTOS?|VIDEOS?|TE DEVO|LHE DEVO|EU DEVO|(VC|VOCE|VCS|VOCES) (QUER|QUEREM)|JA SAIU|SAIU (PARA|PRA|P) (A )?ENTREGA|QUANDO SAIR|VAI ME ENTREGAR|(HORARIO|HORA) PREVIST\w*|PREVISAO|JA (ESTA|TA) (VINDO|A CAMINHO|CHEGANDO)|CADE)\b/; /* "já saiu para entrega?" é acompanhamento de pedido feito, não venda para fechar (base real, 17/12) */
/* Conferido no histórico real (01/11 a 12/12/2026, 13.509 mensagens de clientes): 620 oportunidades, 447 viraram compra em até 3 dias. */
function opClasse(txt){ var bruto=String(txt||'').replace(/^🎤\s*/,''); if(!bruto||/^\[/.test(bruto)) return null; var n=' '+rgNorm(bruto)+' '; if(n.length<7||n.length>700) return null;
  if(RE_OP_NAO.test(n)||RE_OP_FORA.test(n)) return null; try{ if(RE_REC_PERM.test(n)||RE_REC_TEMP.test(n)) return null; if(reclamacaoDe(bruto,'')) return null; }catch(e){}
  var cs=[]; try{ cs=cortesNoTexto(n).filter(function(k){ return !/ENTREGA/.test(k); }); }catch(e){} var q=/\?/.test(bruto);
  if(RE_OP_PED.test(n)&&(cs.length||RE_OP_QTD.test(n))) return 'pedido';
  if(cs.length&&RE_OP_QN.test(n)&&!q) return 'pedido'; /* lista de compra sem verbo: "patinho moído, 4 embalagens de 250 gramas" */
  if(RE_OP_PRECO.test(n)&&RE_OP_ENT.test(n)&&!cs.length&&!/\b(CADE|CHEGOU|DEMORA|ATRAS)\w*\b/.test(n)) return 'entrega'; /* "qual o valor da entrega pro Bingen?" */
  if(RE_OP_PRECO.test(n)&&!/\b(PEDIDO|TOTAL|DEU|FICOU|PIX|TEMPO|DEMORA)\b/.test(n)&&(cs.length||q||/\b(KG|KILO|QUILO)\b/.test(n)||/\b(ME (FALA|DIZ|PASSA|INFORMA)|QUAL) (E )?(O )?(VALOR|PRECO)\b/.test(n))) return 'preco';
  if(/\b(TEM|TERIA|TEMOS)\b/.test(n)&&cs.length&&(q||/^ ?(OI |OLA |BOM DIA |BOA TARDE |BOA NOITE )*(VC |VOCE |VCS |VOCES )?(TEM|TERIA) /.test(n))) return 'tem';
  if(RE_OP_ENT.test(n)&&!/\b(CADE|CHEGOU|DEMORA|ATRAS)\w*\b/.test(n)&&(q||/\b(PRECISO|PRECISAVA|QUERO|QUERIA|GOSTARIA)\b/.test(n))) return 'entrega';
  return null; }
var OP_PESO={pedido:4,preco:3,tem:2,entrega:1};
function opVerMsgs(c,novos){ if(!c||!novos||!novos.length||!OP.ok) return; try{ if(ncBloq(c.celular)) return; }catch(e){} var lim=Date.now()-2*864e5, K=histK(c);
  novos.forEach(function(m){ if(!m||m.de!=='c'||!m.em||!m.txt||!(Date.parse(m.em)>=lim)) return; var l=m.loja||c.loja; if(LOJAS_ENVIO.indexOf(l)<0||!podeLoja(l)) return; var tp=opClasse(m.txt); if(!tp) return;
    var a=(OP.d[l]||{})[K], viva=!!a&&a.st==='aberta'&&opEstado(a,K)==='aberta'; if(a&&a.em>=m.em) return; if(a&&a.fim&&a.fim.em>=m.em) return; if(viva&&OP_PESO[a.tipo]>=OP_PESO[tp]) return;
    if(pdDoCliente(c,l).some(function(p){ return p.em>=m.em&&p.st!=='cancelado'; })) return;
    opAbrir(l,K,{em:viva?a.em:m.em,tipo:tp,txt:String(m.txt).replace(/^🎤\s*/,'').slice(0,160),st:'aberta',nome:c.nome||''},m.em); }); }
function opAbrir(l,K,o,msgEm){ OP.d[l]=OP.d[l]||{}; var hh=opHistDe(OP.d[l][K],K); if(hh) o.hist=hh; OP.d[l][K]=o; pdMudou(); pdRender(); pdGravar('PUT','oport/'+l+'/'+K,o,msgEm); } /* a conferência com a nuvem (nunca reabrir o que outro computador fechou) é feita na hora de gravar, em pdReenviar */
function opEstado(o,K,l){ if(!o) return ''; if(o.st!=='aberta') return o.st; var c=clientePorK(K), d=pdDiaLocal(o.em), d3=addDias(d,3); if(c&&!c.avulso&&(c.compras||[]).some(function(x){ return x.data>=d&&x.data<=d3&&(!l||!x.loja||x.loja===l); })) return 'comprou'; if(Date.now()-Date.parse(o.em)>3*864e5) return 'expirou'; return 'aberta'; }
function opLista(){ var ch=OP.ver+'|'+(S.loja||'')+'|'+(S.model?S.model.refData:'')+'|'+hoje(); if(OP._l&&OP._lc===ch) return OP._l; var out=[]; pdLojasVis().forEach(function(l){ var o=OP.d[l]||{}; Object.keys(o).forEach(function(K){ var x=o[K]; if(x&&x.em) out.push(Object.assign({},x,{K:K,loja:l,est:opEstado(x,K,l)})); (x.hist||[]).forEach(function(h){ if(h&&h.em&&h.st) out.push({em:h.em,tipo:h.tipo,st:h.st,fim:h.fim||null,nome:x.nome,K:K,loja:l,est:h.st,velho:1}); }); }); });
  out.sort(function(a,b){ return a.em<b.em?-1:1; }); OP._l=out; OP._lc=ch; return out; }
function opAbertas(){ return opLista().filter(function(o){ return o.est==='aberta'; }); }
function opDoCliente(c,l){ if(!c) return null; var ks=reclKs(c), o=OP.d[l]||{}; for(var i=0;i<ks.length;i++){ var x=o[ks[i]]; if(x&&opEstado(x,ks[i])==='aberta') return Object.assign({},x,{K:ks[i],loja:l}); } return null; }
async function opFechar(l,K,st,motivo){ var o=OP.d[l]&&OP.d[l][K]; if(!o) return; var ch={st:st,fim:{em:new Date().toISOString(),por:quemSou(l)||pdUsr(),motivo:motivo||''}}; Object.assign(o,ch); pdMudou(); pdGravar('PATCH','oport/'+l+'/'+K,ch); }
function pdSelo(){ var h=hoje(); return opAbertas().length+pdLista().filter(function(p){ return p.st==='aberto'&&p.dia<=h; }).length; }

/* ---------- na conversa ---------- */
function pdBloco(t){ try{ var c=t&&t.c; if(!c) return ''; var l=t.loja||c.loja; if(LOJAS_ENVIO.indexOf(l)<0||!podeLoja(l)) return ''; var K=histK(c), ps=pdDoCliente(c,l).filter(function(p){ return p.st==='aberto'||p.st==='pronto'; }), o=opDoCliente(c,l), h=ps.map(function(p){ return pdCartao(p,{conv:1}); }).join('');
    if(o&&!ps.length) h+='<div class="pd-box"><b>💰 Oportunidade de venda · '+esc(OP_TIPO[o.tipo]||'')+'</b><small>'+esc(quandoCurto(o.em))+' · há '+esc(esperaTxt(o.em))+' sem fechar</small><q>'+esc(o.txt||'')+'</q><div class="row"><button class="btn mini" data-pdnovo="'+esc(l+'|'+K)+'">🛒 Fechar pedido</button><button class="btn sec mini" data-opfim="'+esc(l+'|'+o.K)+'">Não vai comprar</button></div></div>';
    else h+='<div class="rc-mini"><button class="btn sec mini" data-pdnovo="'+esc(l+'|'+K)+'" title="Anotar o pedido deste cliente: itens, valor, retirada ou entrega e horário">🛒 '+(ps.length?'Outro pedido':'Fechar pedido')+'</button></div>';
    return h; }catch(e){ return ''; } }

/* ---------- formulário do pedido ---------- */
function pdLinha(it){ it=it||{}; return '<div class="pd-it"><input class="pd-p" placeholder="Produto e como quer (ex.: patinho moído)" value="'+esc(it.p||'')+'" maxlength="80"><input class="pd-qt" placeholder="Quanto" value="'+esc(it.q||'')+'" maxlength="20"><input class="pd-vl" inputmode="decimal" placeholder="R$" value="'+esc(pdValTxt(it.v))+'" maxlength="12"><button type="button" class="ico" data-pdrm="1" title="Tirar este item" aria-label="Tirar este item">✕</button></div>'; }
function pdDiasRapidos(){ var h=hoje(), a=[[h,'Hoje'],[addDias(h,1),'Amanhã']], y=h.slice(0,4); if(h.slice(5,7)==='12') [['29','29/12'],['30','30/12']].forEach(function(x){ var d=y+'-12-'+x[0]; if(d>addDias(h,1)) a.push([d,x[1]]); }); return a; }
function pdAbrir(l,K,id){ if(!PD.ok&&syncAtivo()) pdCarregar(); /* nuvem lenta não impede anotar: o pedido fica guardado no computador e sobe quando a nuvem responder */
  var p=id&&PD.d[l]&&PD.d[l][id]?PD.d[l][id]:null; if(p&&p.K) K=p.K; var c=K?clientePorK(K):null, M=$('#modal'), C=$('#modal .modal-c'), its=p&&p.itens&&p.itens.length?p.itens:[{}], lj=l||envLojaAtual()||'';
  var jaTem={}; its.forEach(function(x){ jaTem[rgNorm(x.p||'')]=1; });
  var fav=c&&!c.avulso&&c.cestaArr?c.cestaArr.filter(function(x){ return !/^ENTREGA\b/.test(rgNorm(x.produto||'')); }).slice().sort(function(a,b){ return (b.vezes||0)-(a.vezes||0); }).slice(0,8):[], tx=pdTaxaSug(c,lj);
  C.innerHTML='<div class="modal-h"><div><h2>'+(p?'Editar pedido':'Fechar pedido')+'</h2><div class="sub">'+(c?esc(tituloProd(c.nome))+(lj?' · '+esc(tituloProd(lj)):''):'Pedido do balcão ou do telefone')+'</div></div><button class="x" id="fechar">✕</button></div>'+
    '<div class="pd-form">'+(c?'':'<div class="pd-l2"><input id="pdNome" placeholder="Nome do cliente" value="'+esc(p?p.nome||'':'')+'" maxlength="60"><input id="pdCel" inputmode="tel" placeholder="Celular com DDD" value="'+esc(p?p.cel||'':'')+'" maxlength="20"></div>')+
    (lj&&(l||restrito())?'<input type="hidden" id="pdLoja" value="'+esc(lj)+'">':chipsSeg('pdLoja',LOJAS_ENVIO.filter(podeLoja).map(function(x){ return [x,tituloProd(x)]; }),lj,false,{rot:'Loja'}))+
    (fav.length?'<div class="pd-fav"><small class="nota">Ele costuma levar (toque para pôr no pedido):</small><div class="chips">'+fav.map(function(x){ var nm=tituloProd(x.produto); var px=pdPreco(lj,x.cod); return '<button type="button" class="chip" data-pdadd="'+esc(nm)+'" data-cod="'+esc(x.cod||'')+'">+ '+esc(nm)+(px?' <small>'+esc(pdPrecoTxt(px))+'</small>':'')+'</button>'; }).join('')+'</div></div>':'')+
    '<div id="pdItens">'+its.map(pdLinha).join('')+'</div><div class="chips pd-sug" id="pdSug"></div><button type="button" class="btn sec mini" data-pdmais="1">+ item</button>'+
    '<div class="pd-l2"><label>Total (R$)<input id="pdTotal" inputmode="decimal" placeholder="0,00" value="'+esc(p?pdValTxt(p.total):'')+'"'+(p&&p.totalMan?' data-man="1"':'')+' maxlength="12"></label><div>'+chipsSeg('pdModo',[['retira','Retira na loja'],['entrega','Entrega']],p?p.modo:'retira',false,{rot:'Como recebe'})+'</div></div>'+
    '<div id="pdTaxaBox" class="pd-tx"'+(p&&p.modo==='entrega'?'':' hidden')+(tx.v?' data-sug="'+esc(num(tx.v,2))+'"':'')+'><label>Taxa de entrega (R$)<input id="pdTaxa" inputmode="decimal" placeholder="0,00" value="'+esc(p&&p.taxa?pdValTxt(p.taxa):'')+'" maxlength="8"></label><div><small class="nota">'+esc(tx.de?'Sugestão pela '+tx.de+'.':'A taxa muda conforme o lugar: confira antes de fechar.')+'</small><div class="chips">'+tx.ops.map(function(v){ return '<button type="button" class="chip" data-pdtaxa="'+esc(num(v,2))+'">'+esc(num(v,2))+'</button>'; }).join('')+'</div></div></div>'+
    '<div class="pd-l2"><label>Dia<input id="pdDia" type="date" value="'+esc(p?p.dia:hoje())+'" min="'+esc(p&&p.dia<hoje()?p.dia:hoje())+'"></label><label>Hora<input id="pdHora" type="time" value="'+esc(p?p.hora||'':'')+'"></label></div>'+
    '<div class="chips pd-dr">'+pdDiasRapidos().map(function(x){ return '<button type="button" class="chip" data-pddia="'+x[0]+'">'+x[1]+'</button>'; }).join('')+'</div>'+
    '<input id="pdObs" placeholder="Observação (endereço da entrega, troco, quem retira…)" value="'+esc(p?p.obs||'':'')+'" maxlength="200">'+
    '<div class="lojesc"><button class="btn" data-pdsalvar="'+esc((l||'')+'|'+(K||'')+'|'+(id||''))+'">'+(p?'Salvar':'Salvar pedido')+'</button></div><small class="nota" id="pdErr" role="alert"></small></div>';
  M.classList.add('on'); var f=C.querySelector(c?'.pd-p':'#pdNome'); if(f&&!p) try{ f.focus(); }catch(e){} }
function pdSomar(){ var t=document.getElementById('pdTotal'); if(!t||t.dataset.man) return; var s=0; document.querySelectorAll('#pdItens .pd-vl').forEach(function(i){ s+=pdNum(i.value); }); if((document.getElementById('pdModo')||{}).value==='entrega') s+=pdNum((document.getElementById('pdTaxa')||{}).value); t.value=s?num(s,2):''; }
function pdClientePorCel(cel){ var w=foneWa(cel); if(!w||!S.model) return null; var fim=w.slice(-8), ach=S.model.lista.filter(function(c){ var x=foneWa(c.celular); return x&&x.slice(-8)===fim&&x.slice(2,4)===w.slice(2,4); }); return ach.length===1?ach[0]:null; }
async function pdSalvarForm(arg){ var a=String(arg||'').split('|'), l=(document.getElementById('pdLoja')||{}).value||a[0], K=a[1]||'', id=a[2]||'', err=function(m){ var e=document.getElementById('pdErr'); if(e) e.textContent=m; toast(m,'erro'); };
  if(LOJAS_ENVIO.indexOf(l)<0) return err('Escolha a loja do pedido.'); if(!podeLoja(l)) return err('Este usuário não anota pedido para essa loja.');
  var itens=[]; document.querySelectorAll('#pdItens .pd-it').forEach(function(r){ var p=r.querySelector('.pd-p').value.trim(), q=r.querySelector('.pd-qt').value.trim(), v=pdNum(r.querySelector('.pd-vl').value); if(p) itens.push(v?{p:p,q:q,v:v}:{p:p,q:q}); });
  if(!itens.length) return err('Escreva pelo menos um produto.');
  var dia=(document.getElementById('pdDia')||{}).value||'', hora=(document.getElementById('pdHora')||{}).value||'', ant=id&&PD.d[l]&&PD.d[l][id]?PD.d[l][id]:null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return err('Escolha o dia da retirada ou da entrega.'); if(dia<hoje()&&!(ant&&ant.dia===dia)) return err('O dia do pedido já passou.'); if(dia>addDias(hoje(),60)) return err('O dia está longe demais. Confira a data.');
  var c=K?clientePorK(K):null, nome=c?c.nome:((document.getElementById('pdNome')||{}).value||'').trim(), cel=c?(c.celular||''):((document.getElementById('pdCel')||{}).value||'').trim();
  if(!c&&!nome) return err('Escreva o nome do cliente.'); if(!c&&cel){ var cc=pdClientePorCel(cel); if(cc){ c=cc; K=histK(cc); } }
  var tot=pdNum((document.getElementById('pdTotal')||{}).value)||itens.reduce(function(s,x){ return s+(x.v||0); },0), modo=(document.getElementById('pdModo')||{}).value==='entrega'?'entrega':'retira', agora=new Date().toISOString();
  var p=ant?Object.assign({},ant):{st:'aberto',em:agora,por:quemSou(l)||pdUsr(),usr:pdUsr(),org:a[1]?'conversa':'balcao'};
  p.K=K||null; p.nome=String(nome||'').slice(0,60); p.cel=String(cel||'').replace(/[^\d]/g,'').slice(0,13)||null; p.itens=itens.slice(0,30); var taxa=modo==='entrega'?pdNum((document.getElementById('pdTaxa')||{}).value):0; if(!pdNum((document.getElementById('pdTotal')||{}).value)) tot+=taxa; p.total=Math.round(tot*100)/100; p.taxa=taxa||null; p.modo=modo; p.dia=dia; p.hora=/^\d{2}:\d{2}$/.test(hora)?hora:null; p.obs=((document.getElementById('pdObs')||{}).value||'').trim().slice(0,200)||null;
  p.totalMan=!!((document.getElementById('pdTotal')||{dataset:{}}).dataset.man&&pdNum((document.getElementById('pdTotal')||{}).value))||null; if(ant) p.alt={em:agora,por:quemSou(l)||pdUsr()}; if(!id) id=chaveTempo();
  var ok=true; if(ant){ var ch={}; ['K','nome','cel','itens','total','totalMan','taxa','modo','dia','hora','obs','alt'].forEach(function(k){ ch[k]=p[k]==null?null:p[k]; }); pdMudar(l,id,ch); } /* editar grava só os campos do formulário: não desfaz um Pronto/Entregue marcado em outro computador */ else pdSalvar(l,id,p); $('#modal').classList.remove('on');
  if(c&&!ant){ var o=opDoCliente(c,l); if(o) opFechar(l,o.K,'pedido',''); try{ histAdd(c,[{id:'N'+Date.now().toString(36),de:'n',txt:'🛒 Pedido anotado: '+pdItensTxt(p).join(', ')+(p.total?' · '+brl(p.total):'')+' · '+(modo==='entrega'?'entrega ':'retirada ')+pdQuandoTxt(p),por:p.por,loja:l}]); }catch(e){} }
  render(); toast(ok?(ant?'Pedido atualizado ✔':'Pedido anotado ✔'):'Pedido guardado neste computador. Vai para a nuvem quando a internet voltar.',ok?'ok':'erro');
  if(S.aba==='conversas'&&c){ var ta=document.querySelector('.cv-send textarea'); if(ta&&!ta.value.trim()){ ta.value=pdTxtConf(Object.assign({loja:l},p),c); try{ ta.focus(); }catch(e){} } } }
function opAbrirMotivo(l,K){ var o=OP.d[l]&&OP.d[l][K]; if(!o) return; var M=$('#modal'), C=$('#modal .modal-c');
  C.innerHTML='<div class="modal-h"><div><h2>Por que não fechou?</h2><div class="sub">'+esc(tituloProd(o.nome||''))+' · '+esc(OP_TIPO[o.tipo]||'')+'</div></div><button class="x" id="fechar">✕</button></div><p class="nota">Serve para a loja e o Marcelo enxergarem onde a venda escapa.</p><div class="lojesc">'+OP_MOTIVOS.map(function(m){ return '<button class="btn sec" data-opmot="'+esc(l+'|'+K+'|'+m[0])+'">'+esc(m[1])+'</button>'; }).join('')+'</div>'; M.classList.add('on'); }

/* ---------- placar em reais ---------- */
function pdPlacar(de,ate,lojas){ var R={n:0,total:0,canc:0,cxN:0,cxV:0,loja:{},quem:{},op:{aberta:0,pedido:0,comprou:0,perdida:0,nao:0,expirou:0},mot:{}}; lojas.forEach(function(l){ R.loja[l]={n:0,total:0,ab:0}; });
  lojas.forEach(function(l){ var o=PD.d[l]||{}; Object.keys(o).forEach(function(id){ var p=o[id]; if(!p||!p.em) return; var d=pdDiaLocal(p.em); if(d<de||d>ate) return; if(p.st==='cancelado'){ R.canc++; return; }
      R.n++; R.total+=p.total||0; R.loja[l].n++; R.loja[l].total+=p.total||0; var q=p.por||p.usr||'—', k=l+'|'+q; R.quem[k]=R.quem[k]||{loja:l,quem:q,n:0,total:0}; R.quem[k].n++; R.quem[k].total+=p.total||0;
      if(p.st==='entregue'){ var cx=pdCaixa(Object.assign({loja:l},p)); if(cx){ R.cxN++; R.cxV+=cx.valor||0; } } });
    var op=OP.d[l]||{}; Object.keys(op).forEach(function(K){ var x=op[K]; if(!x||!x.em) return; var d=pdDiaLocal(x.em); if(d<de||d>ate) return; var e=opEstado(x,K); R.op[e]=(R.op[e]||0)+1; if(e==='aberta') R.loja[l].ab++; if(e==='perdida'&&x.fim&&x.fim.motivo) R.mot[x.fim.motivo]=(R.mot[x.fim.motivo]||0)+1; }); });
  R.rank=Object.keys(R.quem).map(function(k){ return R.quem[k]; }).sort(function(a,b){ return b.total-a.total||b.n-a.n; }); return R; }
function pdMeta(l){ var m=(S.cfg&&S.cfg.metaVenda)||{}; return +m[l]||0; }
function pdMetaTxt(l,v){ var m=pdMeta(l); return m?' · '+Math.round(100*v/m)+'% da meta de '+brl(m):''; }
function pdPlacarHtml(de,ate,lojas,titulo,sub){ var R=pdPlacar(de,ate,lojas), opT=R.op.pedido+R.op.comprou+R.op.perdida+R.op.expirou+R.op.aberta, fech=R.op.pedido+R.op.comprou, hj=de===ate&&de===hoje();
  var k=function(rot,v,sm,cls){ return '<div class="kc pd-kc'+(cls?' '+cls:'')+'"><span>'+rot+'</span><b>'+v+'</b>'+(sm?'<small>'+sm+'</small>':'')+'</div>'; };
  var h='<section class="pd-placar"><div class="pd-ph"><h2>'+esc(titulo)+'</h2><small class="nota">'+esc(sub)+'</small>'+(!restrito()?'<button type="button" class="btn sec mini" data-pdmeta="1">Meta do dia</button>':'')+'</div><div class="ac-kpis">'+
    k('Vendido pelo WhatsApp',brl(R.total),num(R.n)+' pedido(s)'+(R.n?' · '+brl(R.total/R.n)+' por pedido':''),'ok')+
    k('Oportunidades fechadas',opT?Math.round(100*fech/opT)+'%':'—',num(fech)+' de '+num(opT)+(R.op.comprou?' · '+num(R.op.comprou)+' compraram na loja':''))+
    k('Para fechar agora',num(R.op.aberta),R.op.aberta?'cliente esperando a loja':'nenhuma em aberto',R.op.aberta?'al':'')+
    k('Venda perdida',num(R.op.perdida+R.op.expirou),Object.keys(R.mot).length?OP_MOTIVOS.filter(function(m){ return R.mot[m[0]]; }).map(function(m){ return m[1].toLowerCase()+' '+R.mot[m[0]]; }).join(' · '):(R.op.expirou?num(R.op.expirou)+' sem retorno em 3 dias':''))+'</div>';
  if(lojas.length>1||R.rank.length){ h+='<div class="pd-tbw"><table class="pd-tb"><thead><tr><th>Loja / atendente</th><th class="n">Pedidos</th><th class="n">Vendido</th><th class="n">Para fechar</th></tr></thead><tbody>'+
      lojas.map(function(l){ var x=R.loja[l]; return '<tr class="pd-lj"><td><b>'+esc(tituloProd(l))+'</b>'+(hj&&pdMeta(l)?'<small class="nota">'+esc(pdMetaTxt(l,x.total).slice(3))+'</small>':'')+'</td><td class="n">'+num(x.n)+'</td><td class="n">'+brl(x.total)+'</td><td class="n">'+num(x.ab)+'</td></tr>'+
        R.rank.filter(function(q){ return q.loja===l; }).map(function(q){ return '<tr><td class="pd-at">'+esc(q.quem)+'</td><td class="n">'+num(q.n)+'</td><td class="n">'+brl(q.total)+'</td><td class="n"></td></tr>'; }).join(''); }).join('')+'</tbody></table></div>'; }
  if(R.cxN) h+='<small class="nota">Conferido com o caixa: '+num(R.cxN)+' pedido(s) entregue(s) bateram com uma compra do cliente no dia, somando '+brl(R.cxV)+'.</small>';
  return h+'</section>'; }
function pdPainelBloco(){ try{ var P=periodoPainel(), ls=pnLojas(); if(!ls.length) return ''; return pdPlacarHtml(P.de<'1000'?'2000-01-01':P.de,P.ate>'9000'?hoje():P.ate,ls,'Vendas pelo WhatsApp',pnPerTxt()+' · pedidos anotados e oportunidades'); }catch(e){ return ''; } }
function pdAtencaoItens(){ var it=[]; try{ var L=pnLoja(), ops=opAbertas().filter(function(o){ return (!L||o.loja===L)&&minHorario(o.em)>=OP_ATRASO; }), atr=pdLista().filter(function(p){ return (!L||p.loja===L)&&pdAtrasado(p); });
    ops.slice(0,4).forEach(function(o){ it.push('<button type="button" class="pn-at-it" data-pdir="'+esc(o.loja+'|'+o.K)+'"><b>💰 '+esc(tituloProd(o.nome||'Cliente'))+'</b><span>'+esc(tituloProd(o.loja)+' · '+(OP_TIPO[o.tipo]||'')+' há '+esperaTxt(o.em)+' e a venda não foi fechada')+'</span></button>'); });
    if(ops.length>4) it.push('<button type="button" class="pn-at-it mais" data-pdir="pedidos"><b>+ '+num(ops.length-4)+' venda(s) esperando fechamento</b><span>abrir Pedidos → Para fechar</span></button>');
    if(atr.length) it.push('<button type="button" class="pn-at-it" data-pdir="pedidos"><b>🛒 '+num(atr.length)+' pedido(s) atrasado(s)</b><span>'+esc(atr.slice(0,3).map(function(p){ return tituloProd(p.nome||'')+' ('+tituloProd(p.loja)+')'; }).join(', '))+'</span></button>'); }catch(e){} return it; }
function pdMetaAbrir(){ var M=$('#modal'), C=$('#modal .modal-c'); C.innerHTML='<div class="modal-h"><div><h2>Meta de venda pelo WhatsApp</h2><div class="sub">Valor por dia, em reais, de cada loja</div></div><button class="x" id="fechar">✕</button></div><div class="pd-form">'+LOJAS_ENVIO.map(function(l){ return '<label>'+esc(tituloProd(l))+'<input class="pd-mt" data-l="'+l+'" inputmode="decimal" placeholder="0,00" value="'+esc(pdValTxt(pdMeta(l)))+'" maxlength="12"></label>'; }).join('')+'<div class="lojesc"><button class="btn" data-pdmetasalvar="1">Salvar</button></div></div>'; M.classList.add('on'); }

/* ---------- aba Pedidos ---------- */
var PD_VISTAS=[['hoje','Hoje'],['amanha','Amanhã'],['anonovo','Ano Novo'],['todos','Todos em aberto'],['feitos','Entregues']]; /* Marcelo 16/12: Natal não serve para o Rei do Gado; Ano Novo sim, com entrega; 17/12: nada em 31/12 e 01/01, a virada vai de 26 a 30 */
function pdFesta(){ var y=hoje().slice(0,4); return [y+'-12-26',y+'-12-30']; }
function pdNaVista(p,v){ var h=hoje(), ab=p.st==='aberto'||p.st==='pronto'; if(v==='hoje') return (ab&&p.dia<=h)||(p.st==='entregue'&&p.fim&&pdDiaLocal(p.fim.em)===h); if(v==='amanha') return ab&&p.dia===addDias(h,1);
  if(v==='anonovo'){ var f=pdFesta(); return p.st!=='cancelado'&&p.dia>=f[0]&&p.dia<=f[1]; } if(v==='todos') return ab; if(v==='feitos') return p.st==='entregue'&&p.dia>=addDias(h,-14); return false; }
function pdPreparar(ps){ var g={}; ps.filter(function(p){ return p.st==='aberto'; }).forEach(function(p){ (p.itens||[]).forEach(function(it){ var k=rgNorm(it.p||''); if(!k) return; g[k]=g[k]||{p:it.p,q:[],n:0}; g[k].n++; if(it.q) g[k].q.push(it.q); }); });
  return Object.keys(g).map(function(k){ return g[k]; }).sort(function(a,b){ return b.n-a.n||(a.p<b.p?-1:1); }); }
function telaPedidos(){ S.pd=S.pd||{v:'hoje'}; var h=hoje(), dez=h.slice(5,7)==='12', vs=PD_VISTAS.filter(function(x){ return dez||x[0]!=='anonovo'; }); if(!vs.some(function(x){ return x[0]===S.pd.v; })) S.pd.v='hoje';
  var v=S.pd.v, all=pdLista(), ps=all.filter(function(p){ return pdNaVista(p,v); }), ops=opAbertas().slice().sort(function(a,b){ return (OP_PESO[b.tipo]-OP_PESO[a.tipo])||(a.em<b.em?-1:1); }), ls=pdLojasVis(), prep=pdPreparar(ps);
  var sec=function(tit,arr,vazio){ return arr.length?'<h3 class="pd-st">'+esc(tit)+' <small>'+num(arr.length)+(arr.some(function(p){ return p.total; })?' · '+brl(arr.reduce(function(s,p){ return s+(p.total||0); },0)):'')+'</small></h3><div class="pd-grid">'+arr.slice(0,120).map(function(p){ return pdCartao(p); }).join('')+'</div>'+(arr.length>120?'<div class="cv-vazio">Mostrando os 120 primeiros de '+num(arr.length)+'. Escolha uma loja ou outra vista para ver os demais.</div>':''):(vazio?'<div class="cv-vazio">'+esc(vazio)+'</div>':''); };
  var opH=ops.length?'<h3 class="pd-st al">Para fechar <small>'+num(ops.length)+' cliente(s) pediram, perguntaram o preço ou se tem, e ainda não viraram pedido</small></h3><div class="pd-ops">'+ops.slice(0,60).map(function(o){ var late=minHorario(o.em)>=OP_ATRASO, key=esc(o.loja+'|'+o.K);
      return '<div class="pd-op'+(late?' late':'')+'"><div class="pd-o1"><b>'+esc(tituloProd(o.nome||'Cliente'))+'</b><small>'+esc((ls.length>1?tituloProd(o.loja)+' · ':'')+(OP_TIPO[o.tipo]||'')+' · há '+esperaTxt(o.em))+'</small><q>'+esc(o.txt||'')+'</q></div><div class="row"><button class="btn mini" data-pdir="'+key+'">💬 Abrir conversa</button><button class="btn sec mini" data-pdnovo="'+key+'">🛒 Fechar pedido</button><button class="btn sec mini" data-opfim="'+key+'">Não vai comprar</button></div></div>'; }).join('')+'</div>':'';
  var vazio={hoje:'Nenhum pedido para hoje ainda. Quando o cliente pedir na conversa, toque em 🛒 Fechar pedido.',amanha:'Nenhum pedido para amanhã.',anonovo:'Nenhum pedido para o Ano Novo ainda.',todos:'Nenhum pedido em aberto.',feitos:'Nenhum pedido entregue nos últimos 14 dias.'}[v];
  var corpo=v==='feitos'?sec('Entregues',ps.slice().reverse(),vazio):((ps.length?'':'<div class="cv-vazio">'+esc(vazio)+'</div>')+
    (prep.length?'<details class="pd-prep"'+(v!=='todos'?' open':'')+'><summary>O que preparar <small>'+num(prep.length)+' produto(s) em '+num(ps.filter(function(p){ return p.st==='aberto'; }).length)+' pedido(s)</small></summary><div class="pd-pl">'+prep.map(function(x){ return '<div><b>'+esc(tituloProd(x.p))+'</b><span>'+esc(x.q.length?x.q.join(' + '):num(x.n)+' pedido(s)')+'</span></div>'; }).join('')+'</div></details>':'')+
    sec('A preparar',ps.filter(function(p){ return p.st==='aberto'; }))+sec('Prontos',ps.filter(function(p){ return p.st==='pronto'; }))+sec('Entregues hoje',ps.filter(function(p){ return p.st==='entregue'; })));
  return '<div class="ex-h3 pd-h"><div><h1>Pedidos</h1><small class="nota">'+esc(S.loja?tituloProd(S.loja):'Todas as lojas')+(PD.pend.length?' · <b class="pd-pend">'+num(PD.pend.length)+' gravação(ões) esperando a internet</b>':'')+'</small></div><button type="button" class="btn" data-pdnovo="'+esc((envLojaAtual()||'')+'|')+'">+ Novo pedido</button></div>'+
    pdPlacarHtml(h,h,ls,'Hoje','vendido pelo WhatsApp e pelo telefone, anotado aqui')+opH+
    '<div class="pn-fx">'+chipsSeg('pdvista',vs.map(function(x){ var n=all.filter(function(p){ return pdNaVista(p,x[0])&&(x[0]==='feitos'||p.st!=='entregue'); }).length; return [x[0],x[1]+(n&&x[0]!=='feitos'?' ('+n+')':'')]; }),v,false,{rot:'Pedidos de'})+'</div>'+corpo; }

/* ---------- cliques ---------- */
async function pdClique(e){ var t=e.target, b; if(!t||!t.closest) return;
  if((b=t.closest('[data-pdnovo]'))){ var a=b.dataset.pdnovo.split('|'); pdAbrir(a[0],a[1]||'',''); return; }
  if((b=t.closest('[data-pdedit]'))){ var ae=b.dataset.pdedit.split('|'); pdAbrir(ae[0],'',ae[1]); return; }
  if((b=t.closest('[data-pdmais]'))){ var bx=document.getElementById('pdItens'); if(bx&&bx.children.length<30){ bx.insertAdjacentHTML('beforeend',pdLinha()); var np=bx.lastElementChild.querySelector('.pd-p'); if(np) np.focus(); } return; }
  if((b=t.closest('[data-pdrm]'))){ var r=b.closest('.pd-it'), bx2=document.getElementById('pdItens'); if(r&&bx2){ if(bx2.children.length>1) r.remove(); else r.querySelectorAll('input').forEach(function(i){ i.value=''; }); pdSomar(); } return; }
  if((b=t.closest('[data-pdadd]'))){ var bx3=document.getElementById('pdItens'); if(!bx3) return; var vz=[].filter.call(bx3.querySelectorAll('.pd-p'),function(i){ return !i.value.trim(); })[0]; if(!vz){ if(bx3.children.length>=30) return; bx3.insertAdjacentHTML('beforeend',pdLinha()); vz=bx3.lastElementChild.querySelector('.pd-p'); } pdLinhaProd(vz.parentNode,b.dataset.cod||'',b.dataset.pdadd); b.disabled=true; var q=vz.parentNode.querySelector('.pd-qt'); if(q) q.focus(); return; }
  if((b=t.closest('[data-pdsug]'))){ var rw=PD.rowAt&&document.body.contains(PD.rowAt)?PD.rowAt:null; if(rw){ var lx=(document.getElementById('pdLoja')||{}).value||'', xx=pdPreco(lx,b.dataset.pdsug); pdLinhaProd(rw,b.dataset.pdsug,xx&&xx.nome); var sg=document.getElementById('pdSug'); if(sg) sg.innerHTML=''; var q2=rw.querySelector('.pd-qt'); if(q2) q2.focus(); } return; }
  if((b=t.closest('[data-pdtaxa]'))){ var tx=document.getElementById('pdTaxa'); if(tx){ tx.value=b.dataset.pdtaxa; tx.dataset.man='1'; pdSomar(); } return; }
  if((b=t.closest('[data-pddia]'))){ var di=document.getElementById('pdDia'); if(di) di.value=b.dataset.pddia; return; }
  if((b=t.closest('[data-pdsalvar]'))){ if(b.disabled) return; b.disabled=true; try{ await pdSalvarForm(b.dataset.pdsalvar); }finally{ b.disabled=false; } return; }
  if((b=t.closest('[data-pdst]'))){ var s=b.dataset.pdst.split('|'), l=s[0], id=s[1], st=s[2], p=PD.d[l]&&PD.d[l][id]; if(!p) return; if(st==='cancelado'&&!confirm('Cancelar este pedido de '+tituloProd(p.nome||'cliente')+'?\nEle sai do quadro e não conta como venda.')) return;
    var ch={st:st}; if(st!=='pronto') ch.fim={em:new Date().toISOString(),por:quemSou(l)||pdUsr()}; else ch.pronto={em:new Date().toISOString(),por:quemSou(l)||pdUsr()}; await pdMudar(l,id,ch); if(!b.dataset.sugresp){ render(); } else { var txs=b.dataset.sugresp; render(); var ta=document.querySelector('.cv-send textarea'); if(ta&&!ta.value.trim()) ta.value=txs; } toast(st==='pronto'?'Pedido pronto ✔':st==='entregue'?'Pedido entregue ✔':'Pedido cancelado.','ok'); return; }
  if((b=t.closest('[data-pdconv]'))){ var pc=b.dataset.pdconv.split('|'), pp=PD.d[pc[0]]&&PD.d[pc[0]][pc[1]], c=pp&&pp.K?clientePorK(pp.K):null; if(c){ S.aba='conversas'; abrirConversaEm('','',{c:c,loja:pc[0]}); } return; }
  if((b=t.closest('[data-pdir]'))){ e.preventDefault(); var d=b.dataset.pdir; if(d==='pedidos'){ S.aba='pedidos'; S.envTela=null; window.scrollTo(0,0); render(); return; } var x=d.split('|'), c2=clientePorK(x[1]); if(c2){ S.aba='conversas'; abrirConversaEm('','',{c:c2,loja:x[0]}); } else { S.aba='pedidos'; render(); } return; }
  if((b=t.closest('[data-opfim]'))){ var of=b.dataset.opfim.split('|'); opAbrirMotivo(of[0],of[1]); return; }
  if((b=t.closest('[data-opmot]'))){ var om=b.dataset.opmot.split('|'); $('#modal').classList.remove('on'); await opFechar(om[0],om[1],om[2]==='nao'?'nao':'perdida',om[2]); render(); toast('Anotado.','ok'); return; }
  if((b=t.closest('[data-pdmeta]'))){ pdMetaAbrir(); return; }
  if((b=t.closest('[data-pdmetasalvar]'))){ if(restrito()){ toast('Só o administrador muda a meta.','erro'); return; } var mv={}; document.querySelectorAll('.pd-mt').forEach(function(i){ var v=pdNum(i.value); if(v) mv[i.dataset.l]=v; }); S.cfg.metaVenda=mv; await salvarCfg('metaVenda',mv); $('#modal').classList.remove('on'); render(); toast('Meta salva.','ok'); return; }
}
document.addEventListener('click',function(e){ pdClique(e).catch(function(x){ console.error(x); toast('Não foi possível concluir. Tente de novo.','erro'); }); });
document.addEventListener('input',function(e){ var t=e.target; if(!t||!t.classList) return;
  if(t.classList.contains('pd-vl')){ if(t.value.trim()) t.dataset.man='1'; else delete t.dataset.man; pdSomar(); }
  else if(t.classList.contains('pd-qt')) pdLinhaCalc(t.parentNode);
  else if(t.classList.contains('pd-p')){ var r=t.parentNode; delete r.dataset.pr; clearTimeout(PD.sgT); PD.sgT=setTimeout(function(){ pdSugerir(r); },180); }
  else if(t.id==='pdTaxa'){ t.dataset.man='1'; pdSomar(); }
  else if(t.id==='pdTotal'){ if(t.value.trim()) t.dataset.man='1'; else { delete t.dataset.man; } } });
document.addEventListener('change',function(e){ var t=e.target; if(!t) return; if(t.id==='pdvista'){ S.pd=S.pd||{}; S.pd.v=t.value; render(); } else if(t.id==='pdModo') pdTaxaVer(); });
if(window.AMB_TESTE) window.__pd={opAbrir:opAbrir,opFechar:opFechar,pdMudar:pdMudar,opEstado:opEstado,pdReenviar:pdReenviar,revVer:pdRevVer,pdSalvar:pdSalvar,pdAtencaoItens:pdAtencaoItens,respPreco:pdRespPreco,cortes:cortesNoTexto,PD:PD,OP:OP,opClasse:opClasse,pdNum:pdNum,pdTxtConf:pdTxtConf,pdPlacar:pdPlacar,pdLista:pdLista,opLista:opLista,opVerMsgs:opVerMsgs,pdCarregar:pdCarregar,pdEvento:pdEvento,pdSelo:pdSelo,pdAtrasado:pdAtrasado,pdQuandoTxt:pdQuandoTxt,pdDados:pdDados,pdBuscar:pdBuscar,pdQtdNum:pdQtdNum,pdTaxaSug:pdTaxaSug,pdPrecoDe:pdPrecoDe,pdTaxaLinha:pdTaxaLinha,pdPreco:pdPreco,telaPedidos:telaPedidos,pdBloco:pdBloco,papel:function(x){ return papelOferta(x); },histAdd:function(c,m){ return histAdd(c,m); },histK:function(c){ return histK(c); },opEstado:opEstado,pdSalvarForm:pdSalvarForm,pdAbrir:pdAbrir,opClasse:opClasse};
