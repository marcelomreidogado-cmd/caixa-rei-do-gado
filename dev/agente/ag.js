/* REDATOR NOVO (novo agente de mensagens, etapa 2 — plano aprovado pelo Marcelo em 16/12/2026).
   "A IA escolhe as palavras, o sistema escreve os fatos": a Cesta monta a ficha do cliente e sorteia, por código, a abordagem e o jeito de começar
   (a variedade do lote vem daqui, não da sorte da IA); a IA (Opus 5.5 no script do Google, um cliente por chamada) escreve só o corpo e usa MARCAS no
   lugar de fato: [preço] / [preço 2] (preço do 1º/2º produto), [hoje] e [neste dia] (dia da semana). A Cesta troca as marcas pelo valor real na hora
   de montar, e o porteiro confere tudo de novo na entrada e na saída da fila. Liga por loja em config/redator.v2 (desligado até o Marcelo mandar ligar).
   Fonte: dev/agente/ag.js. */
var AG={DIAS_PRECO:14,
  /* abordagens por objetivo: id (fica gravado no registro do envio para o aprendizado por R$), peso inicial e a orientação que vai para a IA */
  AB:{
    repor:[['pergunta','Pergunte de forma direta e simpática se ele vai querer o produto de sempre.',3],['semana','Fale do produto de sempre como parte da semana dele, sem dizer para que ele usa nem em que refeição.',2],['preco','Lembre do produto de sempre e diga por quanto está usando a marca [preço], em tom de serviço (sem chamar de oferta). Cite só esse produto.',3],['dupla','Cite os dois produtos que ele costuma levar, como quem já conhece o pedido dele.',2],['dia','Use o dia de hoje com a marca [hoje] ou [neste dia] para puxar o assunto do produto de sempre.',1]],
    voltar:[['conversa','Retome o contato como quem conhece o cliente: um cumprimento curto e verdadeiro e o produto que ele gosta, sem cobrar a ausência.',3],['preco','Conte, em tom de serviço, por quanto está o produto que ele gosta, com a marca [preço].',3],['pergunta','Faça uma pergunta leve sobre o produto que ele gosta, que seja fácil de responder.',2],['dia','Use o dia de hoje com a marca [hoje] ou [neste dia] e o produto que ele gosta.',1]],
    apresentar:[['ponte','Faça a ponte entre o que ele já compra e o produto novo desta linha, como uma dica de quem atende.',3],['preco','Apresente o produto e diga por quanto está usando a marca [preço], em tom de serviço.',2],['pergunta','Pergunte se ele já provou o produto, com curiosidade verdadeira.',2]],
    boasvindas:[['acolher','Dê as boas-vindas com carinho de família, agradeça a primeira compra e cite um produto para a próxima visita.',3],['pergunta','Dê as boas-vindas e pergunte, de forma leve, se pode ajudar com o produto citado.',2]],
    convite:[['vontade','Dê vontade de fazer hambúrguer em casa hoje, citando o hambúrguer dele.',3],['dia','Use o dia de hoje com a marca [hoje] ou [neste dia] para convidar ao hambúrguer.',3],['completo','Convide ao hambúrguer de hoje lembrando o complemento que ele costuma levar junto.',2],['preco','Convide ao hambúrguer de hoje e diga por quanto está usando a marca [preço], em tom de serviço. Cite só o hambúrguer.',2]],
    posvenda:[['cuidado','Pergunte com cuidado verdadeiro o que ele achou do produto que levou, citando o nome do produto.',3],['retorno','Diga que a opinião dele ajuda a gente a acertar sempre e pergunte como ficou o produto que levou, citando o nome do produto.',2]] },
  /* jeito de começar: sorteado por código junto com a abordagem; a IA não escolhe */
  COMECO:[['produto','Comece a frase pelo nome do produto.'],['pergunta','Comece direto com a pergunta.'],['lembrei','Comece dizendo, de um jeito simples, que lembrou dele ao ver o produto.'],['direto','Comece direto no assunto, sem introdução e sem dizer que veio falar ou escrever.'],['afirmacao','Comece com uma afirmação curta sobre o produto e só depois pergunte.'],['voce','Comece falando dele (você, sua casa, sua semana), não da loja.'],['convite','Comece com um convite simples.'],['curto','Faça a mensagem mais curta que conseguir, em uma frase só.']],
  /* jeito de terminar: também sorteado por código, para o lote não fechar tudo com a mesma pergunta */
  FECHO:{ padrao:[['anotar','Termine perguntando se pode anotar o pedido dele.'],['vai','Termine perguntando se ele vai querer nesta semana.'],['responder','Termine dizendo, com as suas palavras, que basta responder esta mensagem. Sem pergunta.'],['sim','Termine com uma pergunta de sim ou não, bem curta, sem a palavra "pedido".'],['aberto','Não termine com pergunta: feche com uma frase simpática e curta.'],['disposicao','Termine dizendo, com as suas palavras, que é só chamar quando quiser. Sem pergunta.']],
    convite:[['vai','Termine perguntando se ele vai querer hoje.'],['anotar','Termine perguntando se pode anotar o pedido dele.'],['aberto','Não termine com pergunta: feche com uma frase simpática e curta.'],['responder','Termine dizendo, com as suas palavras, que basta responder esta mensagem. Sem pergunta.']],
    voltar:[['bem','Termine perguntando se está tudo bem com ele.'],['leve','Termine com uma pergunta leve e fácil de responder, sem oferecer nem pedir nada.'],['aberto','Não termine com pergunta: feche com uma frase simpática e curta, sem oferecer nada.']],
    posvenda:[['gostou','Termine perguntando se ele gostou.'],['como','Termine perguntando como ficou.']] } };
function agFecho(c,obj){ var L=AG.FECHO[obj]||AG.FECHO.padrao; return L[hashN('fc|'+c.chave+'|'+agSemana()+'|'+obj)%L.length]; }
function agCfg(){ var c=(S.cfg&&S.cfg.redator)||{}, v=c.v2; return v&&typeof v==='object'?v:{}; }
function agLigado(l){ var v=agCfg(); return !!(v.ligado!==false&&v.lojas&&v.lojas[l]===true); }
function agSemana(){ var d=dataLocal(hoje()), q=new Date(d.getFullYear(),0,1); return d.getFullYear()+'-'+Math.floor((d-q)/(7*864e5)); }
function agPesos(obj){ var p=(agCfg().pesos||{})[obj]||{}; return (AG.AB[obj]||[]).map(function(a){ var w=+p[a[0]]; return {id:a[0],txt:a[1],w:w>0?Math.min(8,Math.max(0.25,w)):a[2]}; }); }
/* preço que o sistema pode escrever para o produto nesta loja: só o que os relatórios confirmam e com venda nos últimos 14 dias */
function agPreco(x,loja){ if(!x||!loja) return null; var pk=x.chave||'', p=((S.model||{}).produtos||{})[pk]; if(!p||p.promo) return null;
  try{ var a=precoAtual(pk,loja); if(a&&a.v>0) return {v:a.v,txt:brl(a.v)+' '+a.un}; }catch(e){}
  try{ if(typeof pdPreco==='function'){ var b=pdPreco(loja,p.cod); if(b&&b.p>0&&b.c>=2&&b.d&&dias(b.d,hoje())<=AG.DIAS_PRECO) return {v:b.p,txt:brl(b.p)+(b.un==='kg'?' o kg':b.un==='un'?' a unidade':'')}; } }catch(e){}
  return null; }
/* abordagem e começo do cliente: sorteio por código (cliente + semana + objetivo), com peso; não repete a abordagem do último envio; sem preço confiável não cai em 'preco' */
function agAbordagem(c,linha,obj,temPreco,nProd){ var ops=agPesos(obj).filter(function(a){ return (a.id!=='preco'||temPreco)&&((a.id!=='dupla'&&a.id!=='completo')||nProd>=2); }); if(!ops.length) return {id:'livre',txt:'',comeco:AG.COMECO[0]};
  var ult=''; try{ var h=contatosDe(c)[0]; ult=String((h&&h.abordagem)||'').replace(/^ag:/,'').split('/')[0]; }catch(e){}
  var ops2=ops.filter(function(a){ return a.id!==ult; }); if(ops2.length) ops=ops2;
  var tot=0; ops.forEach(function(a){ tot+=a.w; }); var r=(hashN(c.chave+'|'+agSemana()+'|'+linha+'|'+obj)%10000)/10000*tot, ac=0, ab=ops[ops.length-1]; for(var i=0;i<ops.length;i++){ ac+=ops[i].w; if(r<ac){ ab=ops[i]; break; } }
  var cm=AG.COMECO[hashN('cm|'+c.chave+'|'+agSemana()+'|'+obj)%AG.COMECO.length]; if(ab.id==='pergunta') cm=AG.COMECO[1]; if(ab.id==='dia'&&cm[0]==='produto') cm=AG.COMECO[5];
  return {id:ab.id,txt:ab.txt,comeco:cm}; }
/* ficha: o que a IA precisa saber deste cliente além do pedido antigo (rdBrief). Nada de telefone, valor ou número de dias. */
function agFicha(c,sg,linha,obj,brief){ var lj=sg.loja||c.loja||'', oA=rdObjEf(sg,obj), pode=rdProdutos(c,sg,obj), pr=pode.map(function(x){ return agPreco(x,lj); }), ab=agAbordagem(c,linha,oA,!!pr[0],pode.length), wd=new Date().getDay();
  var vezes=(c.compras||[]).length, perfil=oA==='boasvindas'?'cliente novo (primeira compra)':oA==='voltar'?'cliente antigo que não compra há algumas semanas':vezes>=8?'cliente fiel, compra com frequência':'cliente conhecido';
  var prods=(brief.produtos||[]).map(function(p,i){ return {nome:p.nome,novo:!!p.novo,temPreco:!i&&!!pr[0],marcaPreco:!i&&pr[0]?'[preço]':''}; });
  var trat=''; try{ trat=String(nomeTrat(c)||''); }catch(e){}
  return {v:2,abId:'ag:'+ab.id+'/'+ab.comeco[0],abordagem:ab.id,abordagemTxt:ab.txt,comeco:ab.comeco[1],fecho:agFecho(c,oA)[1],perfil:perfil,produtos:prods,sabado:wd===6,tratamento:/^(DONA|SEU|SR|SRA|DR|DRA)\b/i.test(trat)?'formal e carinhoso (ele é tratado por "'+trat.split(' ')[0]+'")':'próximo e respeitoso'}; }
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
function agAbId(c,sg,linha,obj,e){ if(e&&/^ag:[a-z]+\/[a-z]+$/.test(String(e.ab||''))) return /^ag:preco\//.test(e.ab)&&!/\[\s*pre[çc]o/i.test(String(e.t||''))?e.ab.replace('ag:preco/','ag:livre/'):e.ab; try{ var lj=sg.loja||c.loja||'', oA=rdObjEf(sg,obj), pode=rdProdutos(c,sg,obj), ab=agAbordagem(c,linha,oA,!!agPreco(pode[0],lj),pode.length); return 'ag:'+ab.id+'/'+ab.comeco[0]; }catch(e){ return 'ag:?'; } }
function agBriefDe(c,sg,linha,obj){ var b=rdBrief(c,sg,linha,obj), lj=sg.loja||c.loja||''; if(agLigado(lj)){ try{ Object.assign(b,agFicha(c,sg,linha,obj,b)); var e0=RD.d[rdChave(c,linha,obj)]; if(e0&&e0.v===2&&e0.x&&e0.mot) b.evitar=String(e0.mot).slice(0,120); }catch(e){ try{ console.warn('redator novo: ficha',e&&e.message); }catch(x){} } } return b; }
/* chama o script: redator novo quando todos os clientes do lote são de loja ligada; script antigo publicado (não conhece a ação) = cai no redator antigo sem pausar */
async function agChamar(p){ var novo=p.itens.length&&p.itens.every(function(b){ return b.v===2; })&&!(AG.velho&&Date.now()-AG.velho<15*60e3); if(!novo) return rdChamar(p);
  var j=await rdChamar(Object.assign({},p,{acao:'redigir2'})); if(j&&/a[çc][ãa]o desconhecida/i.test(String(j.erro||''))){ AG.velho=Date.now(); return rdChamar(p); } return j; }
/* texto do redator novo reprovado pelas regras da Cesta: sai do cache (não conta como "escrito pela IA") e pode ser pedido de novo UMA vez no dia; na 2ª reprovação fica no texto fixo */
function agReprovado(k,e,mot){ try{ var dia=rdDia(), n=(+e.tent||0)+1, v={x:n>=2?'barrado':'vazio',mot:String(mot||'').slice(0,120),em:new Date().toISOString(),pc:String((S.sync&&S.sync.computador)||'').slice(0,40),tent:n,ate:0,v:2}; RD.d[k]=v; delete RD.pend[k]; RD.ver++; if(syncAtivo()) fb('PUT','redacao/'+dia+'/'+k,v).catch(function(){}); }catch(x){} }
if(window.AMB_TESTE) window.__ag={AG:AG,agLigado:agLigado,agPreco:agPreco,agAbordagem:agAbordagem,agFicha:agFicha,agFecho:agFecho,agMarcas:agMarcas,agResolver:agResolver,rdBrief:rdBrief,rdMontar:rdMontar,rdGerar:rdGerar,rdAplicar:rdAplicar,rdProdutos:rdProdutos,RD:RD,sgReconq:sgReconq,rdChave:rdChave,agAbId:agAbId,agBriefDe:agBriefDe,rdComparacao:rdComparacao,agReprovado:agReprovado,rdLerForm:rdLerForm};
