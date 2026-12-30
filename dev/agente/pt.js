/* PORTEIRO ÚNICO (novo agente de mensagens, etapa 1 — Marcelo 16/12/2026, depois das 69 "excelente quinta-feira" numa quarta).
   A IA (ou o texto fixo, ou a frase da equipe) escolhe as palavras; quem confere os FATOS é este código, igual para toda origem de texto,
   em três momentos: quando a mensagem aparece na tela, quando entra na fila e de novo na hora de sair (tudo pela porta única podeSair).
   Confere: campo sem preencher, dia da semana, "amanhã/ontem", nome do cliente, loja da assinatura, outra loja citada, preço que não é o do relatório
   e o mesmo texto que o cliente já recebeu. Erro de fato ("grave") conta para o freio do lote: 3 ou mais e acima de 5% = o lote inteiro não entra
   e o Marcelo recebe o alerta no WhatsApp. Fonte: dev/agente/pt.js (aplicar com dev/agente/aplicar.py). */
var PT={gr:{},LOTE_PCT:0.2,FREIO_PCT:0.05,FREIO_MIN:3,FREIO_RV_PCT:0.2,FREIO_RV_MIN:5,ULT:3,IGUAL_LOTE:6,LOJAS:{CORONEL:1,CORREAS:1,BINGEN:1}};
function ptSistema(sg){ sg=sg||{}; var tipo=sg.midia||sg.kit?'kit':(/^(campanha|lista)$/.test(sg.situacao||'')?'campanha':(sg.situacao||'')); try{ return msgDoSistema(tipo,sg); }catch(e){ return true; } }
/* só o corpo, para comparar textos: sem a linha do SAIR, sem a assinatura, sem a saudação e sem acento/pontuação */
function ptCorpo(txt){ var ls=String(txt||'').split('\n').filter(function(l){ return l.trim()&&!/\bSAIR\b/.test(l)&&!/Rei do Gado\s+\S+\s*$/i.test(l.trim()); });
  var t=ls.join(' ').replace(/^\s*(Bom dia|Boa tarde|Boa noite|Ol[áa]|Oi)\b[^!?.\n]{0,45}[!?.]\s*/i,''); return rgNorm(t).replace(/[^A-Z0-9]+/g,' ').trim(); }
function ptLojasCitadas(txt){ var out=[]; String(txt||'').replace(/Rei do Gado[ \t]+([A-Za-zÀ-ÿ]+)/g,function(m0,a){ var k=rgNorm(a); if(PT.LOJAS[k]&&out.indexOf(k)<0) out.push(k); return m0; }); return out; }
function ptValores(txt){ var out=[]; String(txt||'').replace(/R\$\s*(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{1,2}))?/g,function(m0,a,b){ out.push(parseFloat(a.replace(/\./g,'')+'.'+(b||'0'))); return m0; }); return out; }
/* preços que o sistema pode escrever para estes produtos nesta loja: só o que os relatórios confirmam (precoAtual, ou o último preço com 2+ vendas) */
function ptPrecosOk(sg,loja){ var ok=[], m=S.model||{}, ps=m.produtos||{}; ((sg&&sg.itens)||[]).forEach(function(x){ if(!x) return; var pk=x.chave||x.pk||'', p=ps[pk];
    if(!p){ var nm=rgNorm(x.produto||x.nome||''); if(nm) for(var k in ps){ if(rgNorm(ps[k].nome||ps[k].produto||'')===nm){ pk=k; p=ps[k]; break; } } }
    if(!p) return; try{ var a=precoAtual(pk,loja); if(a&&a.v>0) ok.push(a.v); }catch(e){} try{ if(typeof pdPreco==='function'){ var b=pdPreco(loja,p.cod); if(b&&b.p>0&&b.c>=2) ok.push(b.p); } }catch(e){} try{ if(typeof agPreco==='function'){ var g=agPreco({chave:pk,produto:p.produto},loja); if(g&&g.outra&&g.v>0) ok.push(g.v); } }catch(e){} /* 5.26.9: preço igual nas outras lojas */ }); try{ ptValores(rqCfg().oferta).forEach(function(v){ ok.push(v); }); }catch(e){} /* oferta de reconquista escrita pela loja em Ajustes */ return ok; }
function ptPrecoErrado(txt,sg,loja){ var vs=ptValores(txt); if(!vs.length) return ''; var ok=ptPrecosOk(sg,loja), ruim=vs.filter(function(v){ return !ok.some(function(o){ return Math.abs(o-v)<0.006; }); });
  return ruim.length?'preço '+brl(ruim[0])+' não é o do relatório de vendas':''; }
/* devolve null (pode sair) ou {m:motivo, g:true quando é erro de fato} */
function portaMsg(txt,c,o){ o=o||{}; var sg=o.sg||{}; try{
    txt=String(txt||''); if(!txt.trim()) return {m:'mensagem vazia',g:true};
    var kit=!!(sg.kit||(sg.midia&&!sg.campanha)), sis=!kit&&ptSistema(sg), semSair=txt.split('\n').filter(function(l){ return !/\bSAIR\b/.test(l); }).join('\n');
    if(!kit){ var cp=/\{[^}\n]{0,40}\}|\[[^\]\n]{1,40}\]|\bundefined\b|\bNaN\b|\bnull\b/.exec(semSair); if(cp) return {m:'campo sem preencher ("'+cp[0].slice(0,30)+'")',g:true}; }
    var lojaOk={}; [o.loja,c&&c.loja,sg.loja].forEach(function(l){ if(l) lojaOk[rgNorm(l)]=1; });
    var cit=ptLojasCitadas(txt).filter(function(l){ return !lojaOk[l]; }); if(cit.length&&Object.keys(lojaOk).length&&(sis||/·[ \t]*Rei do Gado/.test(txt))) return {m:'fala da loja '+tituloProd(cit[0])+' e o cliente é da '+tituloProd(Object.keys(lojaOk)[0]),g:true};
    if(sis){
      var w=new Date(o.ms||Date.now()).getDay(), ds=msgDiasCitados(txt).filter(function(x){ return x!==w; }); if(ds.length) return {m:'fala de '+DSEM[ds[0]]+' e sairia '+DSEM[w],g:true};
      var n=' '+rgNorm(semSair)+' '; if(/ (AMANHA|ONTEM|ANTEONTEM|DEPOIS DE AMANHA) /.test(n)) return {m:'fala de amanhã/ontem (o sistema não sabe o dia em que a mensagem é lida)',g:true};
      if(c&&!c.avulso){ var nm=filaClienteCerto(c,{numero:foneWa(c.celular),msg:txt}); if(nm&&/nome da sauda/.test(nm)) return {m:'o nome da saudação não é o do cliente',g:true}; }
      var pe=ptPrecoErrado(semSair,sg,o.loja||(c&&c.loja)||''); if(pe) return {m:pe,g:!o.envio}; /* na saída o preço pode só ter mudado com o relatório novo: não sai, mas não é alarme */
      if(c&&!sg.desculpas){ var meu=ptCorpo(txt); if(meu.length>=25){ var ant=contatosDe(c).filter(function(r){ return r&&r.msg; }).slice(0,PT.ULT);
          for(var i=0;i<ant.length;i++){ if(ptCorpo(ant[i].msg)===meu) return {m:'mesmo texto que o cliente já recebeu em '+dBR(String(ant[i].dia||ant[i].em||'').slice(0,10)),g:false}; } } } }
    return null;
  }catch(e){ return {m:'porteiro não conseguiu conferir',g:true}; } }
/* variedade dentro do lote: o mesmo corpo (fora nome e assinatura) para no máximo PT.IGUAL_LOTE clientes; devolve as chaves que ficam de fora */
function portaLote(base,fnSug){ var vis={}, fora={}, teto=Math.max(PT.IGUAL_LOTE,Math.ceil(base.length*PT.LOTE_PCT)); base.forEach(function(c){ var g; try{ g=fnSug(c); }catch(e){ return; } if(!g||!ptSistema(g)||g.desculpas||g.promo) return; var k=ptCorpo(textoFinal(g.mensagem,g)); if(k.length<25) return; vis[k]=(vis[k]||0)+1; if(vis[k]>teto) fora[c.chave]=1; }); return fora; }
/* freio: devolve '' ou o motivo para parar o lote inteiro. graves = [{nome,m}], total = quantos foram conferidos, nRv = barradas pelo revisor */
function ptFreio(graves,total,nRv){ total=Math.max(1,total||0); if(graves.length>=PT.FREIO_MIN&&graves.length/total>PT.FREIO_PCT){ var por={}; graves.forEach(function(x){ var k=x.m.replace(/ \(.*$/,'').replace(/R\$\s?[\d.,]+/,'R$ …'); por[k]=(por[k]||0)+1; });
    return graves.length+' de '+total+' mensagens com erro de fato ('+Object.keys(por).sort(function(a,b){ return por[b]-por[a]; }).slice(0,3).map(function(k){ return por[k]+'× '+k; }).join('; ')+')'; }
  if(nRv>=PT.FREIO_RV_MIN&&nRv/total>PT.FREIO_RV_PCT) return nRv+' de '+total+' mensagens barradas pelo revisor';
  return ''; }
function ptAlertaFreio(loja,motivo,auto){ try{ alertaCriar('⚠️ Cesta Rei do Gado\nO porteiro parou o envio '+(auto?'automático':'em lote')+' da loja '+tituloProd(loja)+': '+motivo+'. Nenhuma mensagem desse lote entrou na fila.','freio_'+loja+(auto?'_auto':'')); }catch(e){} }
function ptAlertaSaida(loja,nome,motivo){ try{ alertaCriar('⚠️ Cesta Rei do Gado\nO porteiro segurou na saída uma mensagem da loja '+tituloProd(loja)+' ('+motivo+'). Ela não foi enviada.','porteiro_'+loja); }catch(e){} }
/* id fixo por cliente e dia para mensagem comum em lote: dois cliques (ou dois computadores) no mesmo segundo gravam o MESMO item, não dois */
function ptIdFila(c,sg,ctx,dia,opt){ if(ctx==='1a1'||(opt&&opt.pausaOk)||!sg||sg.semTrava||sg.semTeto||sg.desculpas||sg.kit||sg.midia) return ''; var id='M_'+dia+'_'+String(c.chave).replace(/[.#$\[\]\/\s]/g,'_');
  if(((FM.feita||{})[c.loja]||{})[id]) return ''; /* já há um registro deste id hoje (pulado, cancelado…): não escreve por cima do histórico */ return id; }
/* cria os itens de id fixo um a um, só se ainda não existem (if-match do nó vazio, sem nenhum parâmetro além do login): nunca escreve por cima de um item que outro computador já pegou para enviar */
async function ptCriarFixos(l,itens){ var ids=Object.keys(itens), n=0; for(var i=0;i<ids.length;i+=6){ await Promise.all(ids.slice(i,i+6).map(async function(id){ var path='fila/'+l+'/'+id, r=null;
      try{ r=await fetch(fbUrl(path),{method:'PUT',headers:{'if-match':'null_etag','Content-Type':'application/json'},body:JSON.stringify(itens[id])}); }catch(e){ r=null; }
      if(r&&r.ok){ n++; return; } if(r&&r.status===412) return; /* já existe: fica o que está lá */
      var ex=await fb('GET',path); if(!ex){ await fb('PUT',path,itens[id]); n++; } })); } return n; }
/* erro de fato visto na porta (cartões, telas): o automático monta a lista só com quem passou, então o freio precisa saber de quem ficou pelo caminho */
function ptAnota(c,m){ PT.gr[c.chave]={l:c.loja,m:m,nome:c.nome,em:Date.now()}; }
function ptLimpa(c){ if(PT.gr[c.chave]) delete PT.gr[c.chave]; }
function ptGravesLoja(l,ja){ var out=[], ag=Date.now(); Object.keys(PT.gr).forEach(function(k){ var x=PT.gr[k]; if(ag-x.em>3600e3){ delete PT.gr[k]; return; } if(x.l===l&&!ja[k]) out.push({nome:x.nome,m:x.m,chave:k}); }); return out; }
if(window.AMB_TESTE) window.__pt={PT:PT,portaMsg:portaMsg,portaLote:portaLote,ptCorpo:ptCorpo,ptFreio:ptFreio,ptValores:ptValores,ptLojasCitadas:ptLojasCitadas,ptPrecosOk:ptPrecosOk,ptIdFila:ptIdFila,ptCriarFixos:ptCriarFixos,chavesContato:chavesContato,ptGravesLoja:ptGravesLoja,sgPronta:typeof sgPronta==='function'?sgPronta:null,podeSair:podeSair,loteUazapi:loteUazapi,processarFila:processarFila,precoAtual:precoAtual,textoFinal:textoFinal,contatosDe:contatosDe,assinaturaDe:assinaturaDe,sugestoes:typeof sugestoes==='function'?sugestoes:null,S:S,FM:FM,filaClienteCerto:filaClienteCerto,aeSimular:typeof aeSimular==="function"?aeSimular:null,carregarFila:carregarFila,registrarContato:registrarContato};
