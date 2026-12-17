/* REDATOR NOVO (novo agente de mensagens, etapa 2 — plano aprovado pelo Marcelo em 16/12/2026).
   "A IA escolhe as palavras, o sistema escreve os fatos": a Cesta monta a ficha do cliente e sorteia, por código, a abordagem e o jeito de começar
   (a variedade do lote vem daqui, não da sorte da IA); a IA (Opus 5.5 no script do Google, um cliente por chamada) escreve só o corpo e usa MARCAS no
   lugar de fato: [preço] / [preço 2] (preço do 1º/2º produto), [hoje] e [neste dia] (dia da semana). A Cesta troca as marcas pelo valor real na hora
   de montar, e o porteiro confere tudo de novo na entrada e na saída da fila. Liga por loja em config/redator.v2 (desligado até o Marcelo mandar ligar).
   Fonte: dev/agente/ag.js. */
var AGN={DIAS_PRECO:14,PECA_DESDE:'2026-11-01',
  /* abordagens por objetivo: id (fica gravado no registro do envio para o aprendizado por R$), peso inicial e a orientação que vai para a IA */
  AB:{
    repor:[['pergunta','Pergunte de forma direta e simpática se ele vai querer o produto dele, pelo nome completo.',3],['costume','Pergunte se pode anotar o produto dele para esta semana, citando o nome completo, sem dizer para que usa.',2],['preco','Cite o produto dele e diga por quanto está usando a marca [preço], em tom de serviço (sem chamar de oferta). Cite só esse produto.',3],['dupla','Cite os dois produtos da lista, como quem já conhece o pedido dele, e pergunte se pode anotar. Sem falar de quanto custa.',2],['dia','Use o dia de hoje com a marca [hoje] ou [neste dia] para puxar o assunto do produto dele.',1]],
    voltar:[['aconteceu','Trazer de volta de verdade: diga que notou que ele não tem levado o produto dele (nome completo) e pergunte, com cuidado e sem cobrar, se aconteceu alguma coisa. Não fale de quanto custa. Essa é a única pergunta.',3],['lembramos','Diga em poucas palavras que lembramos dele e pergunte se quer de novo o produto que comprava (nome completo). Se a ficha tiver precoObrig, diga por quanto está com a marca [preço].',3],['porque','Diga que notou que ele não tem comprado o produto dele (nome completo) e pergunte, de forma leve, se teve algum motivo. Não fale de quanto custa. Essa é a única pergunta.',2]],
    apresentar:[['provou','Pergunte se ele já provou o produto, assim: "Já provou a nossa …?" ou "Já provou o nosso …?", com o nome completo. Se a ficha tiver precoObrig, diga em seguida, em uma frase curta, por quanto está com a marca [preço]. Não ofereça "para provar", não diga "experimente" nem "dica".',3]],
    boasvindas:[['acolher','Agradeça a primeira compra em poucas palavras, com carinho de família, e pergunte se ele já provou o produto da lista: "Já provou a nossa …?" ou "Já provou o nosso …?". Não ofereça "para provar" e não fale de quanto custa.',3]],
    churrasco:[['convite','Convide ao churrasco citando o produto dele. É churrasco: nada de "semana", "repor", "de sempre" ou dia a dia.',3],['preco','Convide ao churrasco e diga por quanto está o produto dele usando a marca [preço], em tom de serviço. Cite só esse produto.',3],['pergunta','Pergunte de forma direta e simpática se vai ter churrasco e cite o produto dele.',2],['dia','Use o dia de hoje com a marca [hoje] ou [neste dia] para convidar ao churrasco com o produto dele.',2],['dupla','Convide ao churrasco citando os dois produtos da lista.',2]],
    convite:[['vontade','Dê vontade de fazer hambúrguer em casa hoje, citando o hambúrguer dele.',3],['dia','Use o dia de hoje com a marca [hoje] ou [neste dia] para convidar ao hambúrguer.',3],['completo','Convide ao hambúrguer de hoje lembrando o complemento da lista.',2],['preco','Convide ao hambúrguer de hoje e diga por quanto está usando a marca [preço], em tom de serviço. Cite só o hambúrguer.',2]],
    posvenda:[['cuidado','Pergunte com cuidado verdadeiro o que ele achou do produto que levou, citando o nome do produto.',3],['retorno','Diga que a opinião dele ajuda a gente a acertar sempre e pergunte como ficou o produto que levou, citando o nome do produto.',2]] },
  /* jeito de começar: sorteado por código junto com a abordagem; a IA não escolhe */
  COMECO:[['produto','Comece a frase pelo nome do produto.'],['pergunta','Comece direto com a pergunta.'],['lembrei','Comece dizendo em poucas palavras que lembrou dele, sem frase de efeito.'],['direto','Comece direto no assunto, sem introdução e sem dizer que veio falar ou escrever.'],['afirmacao','Comece com uma afirmação curta sobre o produto e só depois pergunte.'],['convite','Comece com um convite simples.'],['curto','Faça a mensagem mais curta que conseguir, em uma frase só.']],
  FECHO_AB:{aconteceu:'A pergunta da abordagem já é o fim da mensagem. Não faça outra.',porque:'A pergunta da abordagem já é o fim da mensagem. Não faça outra.',lembramos:'Termine perguntando se ele quer de novo.',provou:'Termine com a frase curta de quanto está (quando houver a marca [preço]); sem outra pergunta.',acolher:'A pergunta se já provou é o fim da mensagem.'},
  /* jeito de terminar: também sorteado por código, para o lote não fechar tudo com a mesma pergunta */
  FECHO:{ padrao:[['anotar','Termine perguntando se pode anotar o pedido dele.'],['vai','Termine perguntando se ele vai querer nesta semana.'],['sim','Termine com uma pergunta de sim ou não, bem curta, sem a palavra "pedido".'],['denovo','Termine perguntando se ele quer de novo.']],
    churrasco:[['anotar','Termine perguntando se pode anotar o pedido dele.'],['vai','Termine perguntando se ele vai querer para o churrasco.'],['sim','Termine com uma pergunta de sim ou não, bem curta, sem a palavra "pedido".'],['ter','Termine perguntando se vai ter churrasco.']],
    convite:[['vai','Termine perguntando se ele vai querer hoje.'],['anotar','Termine perguntando se pode anotar o pedido dele.'],['sim','Termine com uma pergunta de sim ou não, bem curta.']],
    voltar:[['vai','Termine perguntando se ele vai querer nesta semana.'],['sim','Termine com uma pergunta de sim ou não, bem curta.'],['denovo','Termine perguntando se ele quer de novo.'],['anotar','Termine perguntando se pode anotar para ele.']],
    posvenda:[['gostou','Termine perguntando se ele gostou.'],['como','Termine perguntando como ficou.']] } };
/* Marcelo 17/12: repor é só do Dia a dia. Quem compra churrasco recebe convite para o churrasco (mesmo público e mesmas travas do motor). */
function agObj(linha,oA,obj){ return obj==='voltar'?'voltar':linha==='churrasco'&&oA==='repor'?'churrasco':oA; }
/* unidade do preço como a loja fala (Marcelo 17/12): linguiça de pernil é "o pacote com 700 g", não "a unidade" */
function agUn(p,un){ var n=rgNorm((p&&p.produto)||''), t=''; try{ t=rgNorm(nomeNatural((p&&p.produto)||'')); }catch(e){} if(/^(a unidade|un)$/.test(un)&&(/^LING(UICA)?\b/.test(n)||/^LINGUICA/.test(t))&&!/^LINGUA/.test(n)) return /PERNIL/.test(n+' '+t)?'o pacote com 700 g':'o pacote'; return un==='kg'?'o kg':un==='un'?'a unidade':un; }
function agFecho(c,obj){ var L=AGN.FECHO[obj]||AGN.FECHO.padrao; return L[hashN('fc|'+c.chave+'|'+agSemana()+'|'+obj)%L.length]; }
function agnCfg(){ var c=(S.cfg&&S.cfg.redator)||{}, v=c.v2; return v&&typeof v==='object'?v:{}; }
function agLigado(l){ var v=agnCfg(); return !!(v.ligado!==false&&v.lojas&&v.lojas[l]===true); }
function agSemana(){ var d=dataLocal(hoje()), q=new Date(d.getFullYear(),0,1); return d.getFullYear()+'-'+Math.floor((d-q)/(7*864e5)); }
function agPesos(obj){ var p=(agnCfg().pesos||{})[obj]||{}; return (AGN.AB[obj]||[]).map(function(a){ var w=+p[a[0]]; return {id:a[0],txt:a[1],w:w>0?Math.min(8,Math.max(0.25,w)):a[2]}; }); }
/* preço que o sistema pode escrever para o produto nesta loja: só o que os relatórios confirmam e com venda nos últimos 14 dias */
function agPreco(x,loja){ if(!x||!loja||x.semPreco) return null; var pk=x.chave||'', p=((S.model||{}).produtos||{})[pk]; if(!p||p.promo) return null;
  try{ var a=precoAtual(pk,loja); if(a&&a.v>0) return {v:a.v,txt:brl(a.v)+' '+agUn(p,a.un)}; }catch(e){}
  try{ if(typeof pdPreco==='function'){ var b=pdPreco(loja,p.cod); if(b&&b.p>0&&b.c>=2&&b.d&&dias(b.d,hoje())<=AGN.DIAS_PRECO) return {v:b.p,txt:(brl(b.p)+' '+agUn(p,b.un||'')).trim()}; } }catch(e){}
  return null; }
/* abordagem e começo do cliente: sorteio por código (cliente + semana + objetivo), com peso; não repete a abordagem do último envio; sem preço confiável não cai em 'preco' */
function agAbordagem(c,linha,obj,temPreco,nProd){ var ops=agPesos(obj).filter(function(a){ return (a.id!=='preco'||temPreco)&&((a.id!=='dupla'&&a.id!=='completo')||nProd>=2); }); if(!ops.length) return {id:'livre',txt:'',comeco:AGN.COMECO[0]};
  var ult=''; try{ var h=contatosDe(c)[0]; ult=String((h&&h.abordagem)||'').replace(/^ag:/,'').split('/')[0]; }catch(e){}
  var ops2=ops.filter(function(a){ return a.id!==ult; }); if(ops2.length) ops=ops2;
  var tot=0; ops.forEach(function(a){ tot+=a.w; }); var r=(hashN(c.chave+'|'+agSemana()+'|'+linha+'|'+obj)%10000)/10000*tot, ac=0, ab=ops[ops.length-1]; for(var i=0;i<ops.length;i++){ ac+=ops[i].w; if(r<ac){ ab=ops[i]; break; } }
  var cm=AGN.COMECO[hashN('cm|'+c.chave+'|'+agSemana()+'|'+obj)%AGN.COMECO.length]; if(ab.id==='pergunta'||ab.id==='provou') cm=AGN.COMECO[1]; if(/^(aconteceu|lembramos|porque|acolher)$/.test(ab.id)) cm=['livre','Comece como a abordagem pede.']; if(ab.id==='dia'&&cm[0]==='produto') cm=AGN.COMECO[3]; if(cm[0]==='lembrei'&&!agLembreiOk(c)) cm=AGN.COMECO[3];
  return {id:ab.id,txt:ab.txt,comeco:cm}; }
/* ficha: o que a IA precisa saber deste cliente além do pedido antigo (rdBrief). Nada de telefone, valor ou número de dias. */
function agFicha(c,sg,linha,obj,brief){ var lj=sg.loja||c.loja||'', oA=rdObjEf(sg,obj), pode=rdProdutos(c,sg,obj), pr=pode.map(function(x){ return agPreco(x,lj); }), oB=agObj(linha,oA,obj), ab=agAbordagem(c,linha,oB,!!pr[0],pode.length), wd=new Date().getDay();
  var pO=agPrecoObrig(pr[0],ab.id,oA), vezes=(c.compras||[]).length, perfil=oA==='boasvindas'?'cliente novo (primeira compra)':obj==='voltar'?'cliente antigo que não compra há algumas semanas':vezes>=8?'cliente fiel, compra com frequência':'cliente conhecido';
  var prods=(brief.produtos||[]).map(function(p,i){ return {nome:p.nome,artigo:(fem((pode[i]&&pode[i].produto)||p.nome)||fem(rgNorm(p.nome)))?'a':'o',novo:!!p.novo,temPreco:!i&&pO,marcaPreco:!i&&pO?'[preço]':''}; }); if(pO) prods=prods.slice(0,1); /* com preço confiável: um produto só e o preço dele sempre (Marcelo 17/12) */
  var trat=''; try{ trat=String(nomeTrat(c)||''); }catch(e){}
  var ex=oB==='churrasco'?{objetivo:'churrasco',objetivoTxt:'Convite para o churrasco (não é repor)'}:oB==='voltar'?{objetivo:'voltar',objetivoTxt:'Trazer de volta quem parou de comprar'}:{};
  return Object.assign(ex,{v:2,precoObrig:pO,abId:'ag:'+ab.id+'/'+ab.comeco[0],abordagem:ab.id,abordagemTxt:ab.txt,comeco:ab.comeco[1]+(agSempreOk(c)&&linha!=='churrasco'&&oA!=='convite'?' Pode usar "de sempre" uma única vez.':' Não use a palavra "sempre".'),fecho:AGN.FECHO_AB[ab.id]||agFecho(c,oB)[1],perfil:perfil,produtos:prods,sabado:wd===6,tratamento:/^(DONA|SEU|SR|SRA|DR|DRA)\b/i.test(trat)?'formal e carinhoso (ele é tratado por "'+trat.split(' ')[0]+'")':'próximo e respeitoso'}); }
/* Marcelo 17/12 (tarde): "estamos repetindo muito o de sempre": só 1 em cada 4 clientes na semana pode receber "de sempre" (e uma vez só); a regra é conferida no texto, não fica só no pedido à IA */
function agSempreOk(c){ return hashN('ds|'+c.chave+'|'+agSemana())%4===0; }
/* com preço confiável a mensagem leva o preço, menos na abordagem de dois produtos (o preço só pode acompanhar um produto) */
/* coordenação 17/12: "basta responder por aqui" e "lembrei de você" repetiam no lote: só para quem foi sorteado (fecho responder/chamar = 1 em 5; lembrei = 1 em 12), conferido no texto */
function agLembreiOk(c){ return hashN('lb|'+c.chave+'|'+agSemana())%12===0; }
function agPrecoObrig(p0,abId,obj){ return !!p0&&!/^(dupla|completo|aconteceu|porque|acolher)$/.test(abId)&&obj!=='posvenda'; }
/* 1 em cada 3 clientes na semana recebe "Olá, nome!" no lugar de "Bom dia, nome!" (as conferências da fila já conhecem as duas formas) */
function agSaud(c){ return hashN('sd|'+c.chave+'|'+agSemana())%3===0?{saud:'Olá'}:null; }
/* regras só do redator novo, conferidas no texto (Marcelo 17/12): nome completo do subproduto (patinho moído ≠ patinho para estrogonofe: o preço é outro), "sempre" raro,
   churrasco nunca fala de repor/semana, nada de perguntar como o cliente está, e preço presente quando a ficha mandou */
function agExtra(corpo,c,sg,linha,obj,sel,agM){ var N=rdN(corpo), i, x;
  for(i=0;i<(sel||[]).length;i++){ x=sel[i]; var q=rdN(x.nome||''); if(q.length>3&&N.indexOf(q)<0) return 'nome do produto incompleto (escreva "'+x.nome+'")'; }
  var ns=(N.match(/ SEMPRE /g)||[]).length; if(ns&&!agSempreOk(c)) return 'usa "sempre" (este cliente não recebe "de sempre" nesta semana)'; if(ns>1) return '"sempre" repetido';
  if(linha==='churrasco'){ var mc=/ (REPOR|REPOSICAO|REPONHA|SEMANA|DE SEMPRE|DIA A DIA|ACABANDO|ACABOU) /.exec(N); if(mc) return 'churrasco falando de repor ou semana ('+mc[1].toLowerCase()+'): churrasco é convite'; }
  if(/ (RESPONDER|CHAMAR|FALAR) (POR |ME )?AQUI | ME CHAMAR | SO CHAMAR | SO RESPONDER | BASTA RESPONDER /.test(N)) return 'fecho gasto ("responder/chamar por aqui"): termine como o fecho da ficha pede';
  if(obj!=='voltar'&&/ LEMBREI DE (VOCE|VC) /.test(N)&&!agLembreiOk(c)) return '"lembrei de você" repetido no lote: comece como a ficha pede';
  if(/ (ANOTAD[OA]S?|(VOCE|VC) PODE (CONTAR|ENCONTRAR|CONHECER|PEDIR|FAZER)|(VOCE|VC) ENCONTRA) /.test(N)) return 'frase torta ("está anotado", "você pode contar com"): diga o produto, o preço e pergunte';
  if(/ (COMO (VOCE|VC) (TEM PASSADO|ESTA|VAI)|COMO TEM PASSADO|TUDO (TRANQUILO|BEM|CERTO|EM ORDEM|BOM)|ESPERO QUE|DESDE (O|A) ULTIM[OA]) /.test(N)) return 'pergunta como o cliente está (toda mensagem vende: produto e chamada)';
  var mf=/ (DESTA VEZ|REPOR|REPOSICAO|VOLTE|(?:VAO|VAI|CAI|CAEM|FICA|FICAM) BEM|DICA|OU|ESPERA|DISPOSICAO|FICA O CONVITE|VAMOS DE NOVO|E POSSO|CONVIDO|APROVEITE|NA VITRINE|PARA EU ANOTAR) /.exec(N)||/(?:^|[^M]) (PECA COM A GENTE)/.exec(N); if(mf) return 'frase fraca ("'+mf[1].toLowerCase()+'"): diga o produto e pergunte de forma simples';
  if((String(corpo).match(/\?/g)||[]).length>1) return 'mais de uma pergunta';
  var oX=rdObjEf(sg,obj); if(oX==='apresentar'||oX==='boasvindas'){ if(!/ JA PROVOU /.test(N)) return 'apresentar e boas-vindas perguntam "Já provou a nossa/o nosso …?"'; var me=/ (EXPERIMENT\w*|PROVAR|PROVE) /.exec(N); if(me) return 'oferece para provar ('+me[1].toLowerCase()+'): pergunte só se já provou'; }
  if(obj==='voltar'&&/ (SUMI\w*|ABANDON\w*|ESQUEC\w*) /.test(N)) return 'trazer de volta cobrando o cliente: pergunte com cuidado';
  if(sel&&sel.length===1&&agSecund(sel[0].produto)) return 'linguiça, coxinha e coração só junto de uma carne principal';
  try{ var lj=sg.loja||c.loja||'', oA=rdObjEf(sg,obj), pode=rdProdutos(c,sg,obj), p0=agPreco(pode[0],lj), ab=agAbordagem(c,linha,agObj(linha,oA,obj),!!p0,pode.length);
    if(agPrecoObrig(p0,ab.id,oA)&&!(agM&&agM.vals&&agM.vals.ZZPRECOAZZ)) return 'faltou o preço (a ficha mandou informar com a marca [preço])'; }catch(e){}
  return ''; }
/* Marcelo 17/12 (retorno das 52): linguiça, coxinha e coração nunca são oferecidos sozinhos, só junto de uma carne principal (pão de alho já era acompanhamento) */
function agSecund(prod){ if(!prod) return false; var n=rgNorm(prod), t=''; try{ t=rgNorm(nomeNatural(prod)); }catch(e){} return (/^LING(UICA)?\b|^COXINHA|^CORACAO|^TULIPA/.test(n)||/^LINGUICA|^COXINHA|^CORACAO|^TULIPA/.test(t))&&!/^LINGUA/.test(n); } /* pelo nome do relatório e pelo nome natural (NABRASA PERNIL PACOTE = linguiça de pernil) */
function agPrincPrimeiro(L){ return (L||[]).filter(function(x){ return !agSecund(x.produto); }).concat((L||[]).filter(function(x){ return agSecund(x.produto); })); }
/* Marcelo 17/12: até outubro o "patinho em peça" do relatório era o patinho moído que o cliente levava, e a "alcatra em peça" era só alcatra (não se sabe o subproduto).
   De novembro em diante é peça mesmo. Vale a data da última compra do cliente: compra antiga de patinho em peça vira o produto Patinho Moído de hoje (nome e preço dele);
   alcatra antiga sai como "alcatra" e sem preço (não dá para saber qual subproduto cobrar). */
function agTroca(c,e,it,loja){ try{ var n=rgNorm((e&&e.produto)||it.produto||''); if(n!=='PATINHO PECA'&&n!=='ALCATRA PECA') return it; var ds=((e&&e.datasArr)||[]).map(String).sort(), ult=ds.length?ds[ds.length-1]:''; if(!ult||ult>=AGN.PECA_DESDE) return it;
    if(n==='ALCATRA PECA') return Object.assign({},it,{nome:'alcatra',semPreco:true});
    var P=S.model.produtos, k=Object.keys(P).filter(function(k){ var p=P[k]; return p&&p.ativo&&!p.promo&&/^PATINHO MOIDO/.test(rgNorm(p.produto))&&(!loja||!p.porLoja||p.porLoja[loja]); }).sort(function(a,b){ return (P[b].linhas||0)-(P[a].linhas||0); })[0];
    return k?Object.assign(clItem(k,false),{nome:'patinho moído'}):Object.assign({},it,{nome:'patinho moído',semPreco:true}); }catch(x){ return it; } }
/* marcas no corpo da IA: troca por fichas neutras antes das regras (o corpo não tem número nem dia) e guarda o que cada uma vale hoje */
function agMarcas(corpo,c,sg,linha,obj){ var t=String(corpo||''), o={tem:false,erro:'',limpo:t,vals:{}}; if(!/\[/.test(t)) return o;
  var lj=sg.loja||c.loja||'', pode=rdProdutos(c,sg,obj), wd=new Date().getDay(), curto=['domingo','segunda','terça','quarta','quinta','sexta','sábado'][wd], masc=wd===0||wd===6;
  t=t.replace(/\[\s*pre[çc]o\s*\]/gi,function(m0){ var i=0, x=pode[i], p=agPreco(x,lj); if(!x||!p){ o.erro=o.erro||'marca de preço sem preço confiável no relatório'; return m0; } var k=i?'ZZPRECOBZZ':'ZZPRECOAZZ'; o.vals[k]={txt:p.txt,item:x,v:p.v}; o.tem=true; return k; });
  t=t.replace(/\[\s*neste dia\s*\]/gi,function(){ o.vals.ZZNESTEDIAZZ={txt:(masc?'neste ':'nesta ')+curto}; o.tem=true; return 'ZZNESTEDIAZZ'; }).replace(/\[\s*hoje\s*\]/gi,function(){ o.vals.ZZHOJEZZ={txt:curto}; o.tem=true; return 'ZZHOJEZZ'; });
  if(!o.erro&&/[\[\]]/.test(t)) o.erro='marca desconhecida no corpo'; if(!o.erro&&(t.match(/ZZPRECO[AB]ZZ/g)||[]).length>1) o.erro='preço demais'; o.limpo=t; return o; }
/* troca as fichas pelo valor real no texto montado; o preço só entra se o produto dele foi citado */
function agResolver(txt,M,sel){ if(!M||!M.tem) return {txt:txt}; var erro='', t=String(txt);
  Object.keys(M.vals).forEach(function(k){ var v=M.vals[k]; if(v.item&&(sel||[]).indexOf(v.item)<0&&!(sel||[]).some(function(s){ return s&&s.chave===v.item.chave; })) erro=erro||'preço de produto que não foi citado'; if(v.item&&(sel||[]).length!==1) erro=erro||'preço com mais de um produto citado (não dá para saber de qual é)';
    t=t.replace(new RegExp('(^|[.!?…]\\s+(?:[^\\w\\s]+\\s+)?|\\n)?'+k,'gi'),function(m0,ini){ var s=v.txt; if(ini!=null&&!/^R\$/.test(s)) s=s.charAt(0).toUpperCase()+s.slice(1); return (ini||'')+s; }); });
  if(/ZZ[A-Z]+ZZ/i.test(t)) erro=erro||'marca sem valor'; return erro?{erro:erro}:{txt:t}; }
function agAbId(c,sg,linha,obj,e){ if(e&&/^ag:[a-z]+\/[a-z]+$/.test(String(e.ab||''))) return /^ag:preco\//.test(e.ab)&&!/\[\s*pre[çc]o/i.test(String(e.t||''))?e.ab.replace('ag:preco/','ag:livre/'):e.ab; try{ var lj=sg.loja||c.loja||'', oA=rdObjEf(sg,obj), pode=rdProdutos(c,sg,obj), ab=agAbordagem(c,linha,agObj(linha,oA,obj),!!agPreco(pode[0],lj),pode.length); return 'ag:'+ab.id+'/'+ab.comeco[0]; }catch(e){ return 'ag:?'; } }
function agBriefDe(c,sg,linha,obj){ var b=rdBrief(c,sg,linha,obj), lj=sg.loja||c.loja||''; if(agLigado(lj)){ try{ Object.assign(b,agFicha(c,sg,linha,obj,b)); var e0=RD.d[rdChave(c,linha,obj)]; if(e0&&e0.v===2&&e0.x&&e0.mot) b.evitar=String(e0.mot).slice(0,120); }catch(e){ try{ console.warn('redator novo: ficha',e&&e.message); }catch(x){} } } return b; }
/* chama o script: redator novo quando todos os clientes do lote são de loja ligada; script antigo publicado (não conhece a ação) = cai no redator antigo sem pausar */
async function agChamar(p){ var novo=p.itens.length&&p.itens.every(function(b){ return b.v===2; })&&!(AGN.velho&&Date.now()-AGN.velho<15*60e3); if(!novo) return rdChamar(p);
  var j=await rdChamar(Object.assign({},p,{acao:'redigir2'})); if(j&&/a[çc][ãa]o desconhecida/i.test(String(j.erro||''))){ AGN.velho=Date.now(); return rdChamar(p); } return j; }
/* texto do redator novo reprovado pelas regras da Cesta: sai do cache (não conta como "escrito pela IA") e pode ser pedido de novo UMA vez no dia; na 2ª reprovação fica no texto fixo */
function agReprovado(k,e,mot){ try{ var dia=rdDia(), n=(+e.tent||0)+1, v={x:n>=2?'barrado':'vazio',mot:String(mot||'').slice(0,120),em:new Date().toISOString(),pc:String((S.sync&&S.sync.computador)||'').slice(0,40),tent:n,ate:0,v:2}; RD.d[k]=v; delete RD.pend[k]; RD.ver++; if(syncAtivo()) fb('PUT','redacao/'+dia+'/'+k,v).catch(function(){}); }catch(x){} }
if(window.AMB_TESTE) window.__ag={agObj:agObj,agUn:agUn,fem:fem,AG:AGN,agLigado:agLigado,agPreco:agPreco,agAbordagem:agAbordagem,agFicha:agFicha,agFecho:agFecho,agMarcas:agMarcas,agResolver:agResolver,rdBrief:rdBrief,rdMontar:rdMontar,rdGerar:rdGerar,rdAplicar:rdAplicar,rdProdutos:rdProdutos,RD:RD,sgReconq:sgReconq,rdChave:rdChave,agAbId:agAbId,agBriefDe:agBriefDe,rdComparacao:rdComparacao,agReprovado:agReprovado,rdLerForm:rdLerForm,agExtra:agExtra,agSempreOk:agSempreOk,agSaud:agSaud,agPrecoObrig:agPrecoObrig,agLembreiOk:agLembreiOk,agSecund:agSecund,agTroca:agTroca,agPrincPrimeiro:agPrincPrimeiro,cestaDaLinha:cestaDaLinha,nomeNatural:nomeNatural,linhaMsgDe:linhaMsgDe,outraLinhaMsg:outraLinhaMsg};
