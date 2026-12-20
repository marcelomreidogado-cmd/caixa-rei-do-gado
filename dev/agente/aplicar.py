#!/usr/bin/env python3
"""Encaixa o porteiro único (pt.js) numa cópia da Cesta. Uso: aplicar.py caminho/index.html [versão]
Idempotente: se já estiver aplicado, troca o bloco pelo atual. Os ganchos são trechos exatos e únicos; se um sumir, para com erro."""
import sys,re,os
f=sys.argv[1]; d=os.path.dirname(os.path.abspath(__file__))+'/'
s=open(f,encoding='utf-8').read(); js=open(d+'pt.js',encoding='utf-8').read().rstrip()+'\n'+open(d+'ag.js',encoding='utf-8').read().rstrip()+'\n'
M0='/* >>> PORTEIRO (bloco) */\n'; M1='/* <<< PORTEIRO */\n'
def mig(a,b):
    global s
    if a in s: s=s.replace(a,b)
def um(a,b):
    global s
    if b in s: return
    n=s.count(a)
    if n!=1: raise SystemExit('gancho não encontrado ou repetido (%d): %s'%(n,a[:80]))
    s=s.replace(a,b)
if M0 in s: s=re.sub(re.escape(M0)+r'.*?'+re.escape(M1),lambda m:M0+js+M1,s,flags=re.S)
else:
    i=s.rfind('\ninit();\n})();'); assert i>0; s=s[:i+1]+M0+js+M1+s[i+1:]
# 1. porta única: depois do revisor, o porteiro (tela, entrada da fila, saída da fila e envio 1 a 1)
a="var rv=psRevisar(c,sg,msg); if(rv.length) return no('revisor','Revisor: '+rv.join('; '),{rv:rv}); }"
um(a,a[:-1]+"/* porteiro */ var ptP=portaMsg(textoFinal(msg,sg),c,{sg:(!sg.editadoEquipe&&editadoPelaEquipe(sg,msg))?Object.assign({},sg,{editadoEquipe:true}):sg,ms:opt.data?dataLocal(opt.data).getTime()+12*3600e3:Date.now(),envio:!!opt.envio}); if(ptP){ if(ptP.g&&opt.msg==null&&ptSistema(sg)) ptAnota(c,ptP.m); return no('porteiro','Porteiro: '+ptP.m,{grave:!!ptP.g}); } ptLimpa(c); }")
# 2. lote: cliente repetido na mesma lista sai; erro de fato é contado para o freio
um("var barradas=[], motivosB={}, foraT={}, exB=[], ehCampL=false; var base=lista.filter(function(c){ var g=fnSug(c); if(/^(camp|lista):/.test(g.campanha||'')) ehCampL=true; if(pendentesDe(c.chave)) return false;",
   "var barradas=[], motivosB={}, foraT={}, exB=[], ehCampL=false, ptGr=[], ptVis={}; var base=lista.filter(function(c){ var g=fnSug(c); if(/^(camp|lista):/.test(g.campanha||'')) ehCampL=true; if(pendentesDe(c.chave)) return false; if(ptVis[c.chave]) return false; ptVis[c.chave]=1; /* porteiro: o mesmo cliente uma vez só por lote */")
um("if(ps.ok) return true; /* v5.10: porta única */ if(ps.tipo!=='revisor'){",
   "if(ps.ok) return true; /* v5.10: porta única */ if(ps.tipo==='porteiro'&&ps.grave){ ptGr.push({nome:c.nome,chave:c.chave,m:ps.motivo.replace(/^Porteiro: /,'')}); if(exB.length<3) exB.push('— '+c.nome+' ('+ps.motivo+'):\\n'+textoFinal(g.mensagem,g).split('\\n').filter(function(l){ return !/\\bSAIR\\b/.test(l); }).join(' / ')); } if(ps.tipo!=='revisor'){")
# 2b. a conferência do dia da semana que já existia no lote (5.22.5) também conta para o freio quando o texto é do sistema
um("foraT[mtD]=(foraT[mtD]||0)+1; return false; } }","if(ptSistema(g)&&(!dDe[c.chave]||dDe[c.chave]===hoje())) ptGr.push({nome:c.nome,chave:c.chave,m:mtD.replace(/ \\(prepare no dia\\)/,'')}); foraT[mtD]=(foraT[mtD]||0)+1; return false; } }")
# 3. variedade dentro do lote e freio
um("  var resumoB=Object.keys(motivosB).sort(",
   "  var ptFora=portaLote(base,fnSug), ptNF=0; base=base.filter(function(c){ if(ptFora[c.chave]){ ptNF++; return false; } return true; }); if(ptNF) foraT['mesmo texto para clientes demais no mesmo lote']=ptNF;\n"
   "  var ptJa={}; ptGr.forEach(function(x){ ptJa[x.chave]=1; }); lista.forEach(function(c){ ptJa[c.chave]=1; }); var ptEx=AUTO&&lojaL!=='cada'?ptGravesLoja(lojaL,ptJa):[]; /* erro de fato que ficou nos cartões, antes da lista */\n  var ptPar=ehCampL||optL.seco?'':ptFreio(ptGr.concat(ptEx),lista.length+ptEx.length,barradas.length); if(ptPar){ var ptLj=lojaL==='cada'?((lista[0]||{}).loja||''):lojaL; ptAlertaFreio(ptLj,ptPar,!!AUTO); var ptTx='O porteiro parou o lote: '+ptPar+'. Nada entrou na fila. O Marcelo foi avisado.'; avT(ptTx,'erro'); if(!AUTO){ try{ alert(ptTx+(exB.length?'\\n\\nExemplos:\\n\\n'+exB.join('\\n\\n'):'')); }catch(e){} } return {n:0,freio:true,barrados:barradas.length+ptGr.length,motivosB:'porteiro parou o lote: '+ptPar,fora:'porteiro parou o lote: '+ptPar}; }\n"
   "  var resumoB=Object.keys(motivosB).sort(")
# 4. id fixo por cliente e dia (dois cliques ou dois computadores no mesmo segundo = um item só)
um(":chaveTempo(), it={st:'aguardando',ctx:optL.ctxDe?optL.ctxDe(c):(ctxQ||null),",
   ":(ptIdFila(c,sg,optL.ctxDe?optL.ctxDe(c):ctxQ,dDe[c.chave]||hoje(),optL)||chaveTempo()), it={st:'aguardando',ctx:optL.ctxDe?optL.ctxDe(c):(ctxQ||null),")
# 5. saída: erro de fato segurado na saída avisa o Marcelo
um("      if(!psF.ok){ await filaConcluir(l,id,it,'pulado',psF.tipo==='sair'?",
   "      if(!psF.ok&&psF.tipo==='porteiro'&&psF.grave) ptAlertaSaida(l,it.nome,psF.motivo.replace(/^Porteiro: /,''));\n      if(!psF.ok){ await filaConcluir(l,id,it,'pulado',psF.tipo==='sair'?")
# 6. "Olá, tudo bem?" (texto da loja) não é nome de cliente: a conferência do nome na saída pulava a mensagem
um("|PROF|PROFESSOR|PROFESSORA|MESTRE|AMIGO|AMIGA)$/.test(w)",
   "|PROF|PROFESSOR|PROFESSORA|MESTRE|AMIGO|AMIGA|TUDO|BEM|BOM|BOA|DIA|TARDE|NOITE|PESSOAL|GENTE|FAMILIA|CLIENTE|CLIENTES|QUERIDO|QUERIDA|COMO|VAI|ESTA|VOCE|VOCES|AI|TODOS|TODAS)$/.test(w)")
# 7. itens de id fixo são criados um a um sem escrever por cima do que já existe
um("  for(var i=0;i<lojas.length;i++){ await fb('PATCH','fila/'+lojas[i],por[lojas[i]]); await avisarMudanca({t:'fila',loja:lojas[i]}); }",
   "  for(var i=0;i<lojas.length;i++){ var ptPl=por[lojas[i]], ptFx={}; Object.keys(ptPl).forEach(function(k){ if(/^M_/.test(k)){ ptFx[k]=ptPl[k]; delete ptPl[k]; } }); if(Object.keys(ptPl).length) await fb('PATCH','fila/'+lojas[i],ptPl); if(Object.keys(ptFx).length) await ptCriarFixos(lojas[i],ptFx); await avisarMudanca({t:'fila',loja:lojas[i]}); }")
# 8. texto da IA que o porteiro barraria volta para o texto fixo do cliente (não derruba o lote)
um("  c._rdM[k]={k:mk,sg:out}; return out; }",
   "  if(out.redator==='ia'){ var ptI=portaMsg(textoFinal(out.mensagem,out),c,{sg:out}); if(ptI&&ptI.g) out=Object.assign({},sg,{redator:'fixo',redBarrado:'porteiro: '+ptI.m}); }\n  c._rdM[k]={k:mk,sg:out}; return out; }")
# 9. ficha de cliente de outra loja: texto mexido pela equipe vai marcado como editado
um("return Object.assign({},sgm,{mensagem:txw}); },null,'1a1',{pausaOk:pzOk});","return Object.assign({},sgm,{mensagem:txw},txw!==sgm.mensagem?{editadoEquipe:true}:{}); },null,'1a1',{pausaOk:pzOk});")
# ---------- redator novo (ag.js) ----------
um("briefs.push(rdBrief(x.c,x.sg,x.linha,x.obj));","briefs.push(agBriefDe(x.c,x.sg,x.linha,x.obj));")
um("j=await rdChamar({acao:'redigir',token:AU.tok||'',dia:dia,raiz:S.sync.raiz,teste:!!window.AMB_TESTE,itens:briefs});","j=await agChamar({acao:'redigir',token:AU.tok||'',dia:dia,raiz:S.sync.raiz,teste:!!window.AMB_TESTE,itens:briefs});")
um("{t:String(t).trim().slice(0,300),em:em,pc:pc,m:j.modelo||''}","{t:String(t).trim().slice(0,300),em:em,pc:pc,m:j.modelo||'',v:j.v||null,ab:b.abId||null,tent:pv.tent||0}")
um("function rdMontar(c,sg,linha,obj,corpo){ var no=function(m){ return {ok:false,motivo:m}; }; corpo=String(corpo||'').replace(/\\s+/g,' ').trim();",
   "function rdMontar(c,sg,linha,obj,corpo,v2){ var no=function(m){ return {ok:false,motivo:m}; }; corpo=String(corpo||'').replace(/\\s+/g,' ').trim(); var agM=v2?agMarcas(corpo,c,sg,linha,obj):{tem:false,erro:'',limpo:corpo}; if(agM.erro) return no(agM.erro); corpo=agM.limpo; /* redator novo: marcas de preço e de dia */")
um("var r=comporMsg(cv,{corpo:corpo,seed:c.chave+'|'+hoje()+'|ia'}), txt=textoFinal(r.txt,{itens:sel});",
   "var r=comporMsg(cv,{corpo:corpo,seed:c.chave+'|'+hoje()+'|ia',vars:v2?agSaud(c):null}), txt=textoFinal(r.txt,{itens:sel}); var agR=agResolver(txt,agM,sel); if(agR.erro) return no(agR.erro); txt=agR.txt;")
um("var oA=rdObjEf(sg,obj), pode=rdProdutos(c,sg,obj), sel=[], mot=rdRegrasCorpo(corpo,c,linha,oA,pode,lj,sel); if(mot) return no(mot);",
   "var oA=rdObjEf(sg,obj), pode=rdProdutos(c,sg,obj), sel=[], mot=''; AGN.vt=!!v2&&obj==='voltar'; AGN.fm=!!v2&&(oA==='apresentar'||oA==='boasvindas')&&agEhFM(pode[0]); try{ mot=rdRegrasCorpo(corpo,c,linha,oA,pode,lj,sel); }finally{ AGN.vt=false; AGN.fm=false; } if(mot) return no(mot); if(v2){ var mX=agExtra(corpo,c,sg,linha,obj,sel,agM); if(mX) return no(mX); } /* regras só do redator novo */")
# 18/12 (Marcelo: "falar mais sobre a linha"): com o redator novo ligado, apresentar e boas-vindas levam dois produtos de entrada
mig("var n=obj==='repor'||obj==='voltar'||((obj==='apresentar'||obj==='boasvindas')&&agLigado((sg&&sg.loja)||(c&&c.loja)||''))?2:1; return itensOferta(its).slice(0,n); }","var agL2=(obj==='apresentar'||obj==='boasvindas')&&agLigado((sg&&sg.loja)||(c&&c.loja)||''); if(agL2&&its.length){ var agE=agComPreco([its[0]].concat((ces.itens||[]).filter(function(x){ return x.chave!==its[0].chave; })),(sg&&sg.loja)||(c&&c.loja)||''); if(agE.length) its=[agE[0]].concat(agComPreco(agEntrada2(agE[0],agE),(sg&&sg.loja)||(c&&c.loja)||'')); } /* a mensagem fixa cita um; a ficha do redator novo leva o produto de entrada com preço primeiro e o segundo de outra família */ var n=obj==='repor'||obj==='voltar'||agL2?2:1; return itensOferta(its).slice(0,n); }")
mig("var agL2=(obj==='apresentar'||obj==='boasvindas')&&agLigado((sg&&sg.loja)||(c&&c.loja)||''); if(agL2&&ces.itens&&ces.itens.length>1&&its.length){ var k0=its[0].chave; its=[its[0]].concat(ces.itens.filter(function(x){ return x.chave!==k0; })); } /* a mensagem fixa cita um; a ficha do redator novo leva também o segundo produto de entrada da linha */ var n=obj==='repor'||obj==='voltar'||agL2?2:1; return itensOferta(its).slice(0,n); }","var agL2=(obj==='apresentar'||obj==='boasvindas')&&agLigado((sg&&sg.loja)||(c&&c.loja)||''); if(agL2&&its.length){ var agE=agComPreco([its[0]].concat((ces.itens||[]).filter(function(x){ return x.chave!==its[0].chave; })),(sg&&sg.loja)||(c&&c.loja)||''); if(agE.length) its=[agE[0]].concat(agComPreco(agEntrada2(agE[0],agE),(sg&&sg.loja)||(c&&c.loja)||'')); } /* a mensagem fixa cita um; a ficha do redator novo leva o produto de entrada com preço primeiro e o segundo de outra família */ var n=obj==='repor'||obj==='voltar'||agL2?2:1; return itensOferta(its).slice(0,n); }")
mig("if(agL2&&ces.itens&&ces.itens.length>1&&its.length){ its=[its[0]].concat(agEntrada2(its[0],ces.itens)); } /* a mensagem fixa cita um; a ficha do redator novo leva também o segundo produto de entrada da linha */ var n=obj==='repor'||obj==='voltar'||agL2?2:1; return itensOferta(its).slice(0,n); }","if(agL2&&its.length){ var agE=agComPreco([its[0]].concat((ces.itens||[]).filter(function(x){ return x.chave!==its[0].chave; })),(sg&&sg.loja)||(c&&c.loja)||''); if(agE.length) its=[agE[0]].concat(agComPreco(agEntrada2(agE[0],agE),(sg&&sg.loja)||(c&&c.loja)||'')); } /* a mensagem fixa cita um; a ficha do redator novo leva o produto de entrada com preço primeiro e o segundo de outra família */ var n=obj==='repor'||obj==='voltar'||agL2?2:1; return itensOferta(its).slice(0,n); }")
um("var n=obj==='repor'||obj==='voltar'?2:1; return itensOferta(its).slice(0,n); }","var agL2=(obj==='apresentar'||obj==='boasvindas')&&agLigado((sg&&sg.loja)||(c&&c.loja)||''); if(agL2&&its.length){ var agE=agComPreco([its[0]].concat((ces.itens||[]).filter(function(x){ return x.chave!==its[0].chave; })),(sg&&sg.loja)||(c&&c.loja)||''); if(agE.length) its=[agE[0]].concat(agComPreco(agEntrada2(agE[0],agE),(sg&&sg.loja)||(c&&c.loja)||'')); } /* a mensagem fixa cita um; a ficha do redator novo leva o produto de entrada com preço primeiro e o segundo de outra família */ var n=obj==='repor'||obj==='voltar'||agL2?2:1; return itensOferta(its).slice(0,n); }")
um("if(obj==='convite'){ var hb1=itensOferta((ces.habituais||[]).filter(function(x){ return papelOferta(x.chave)==='principal'; })).slice(0,1);","if(obj==='convite'){ var agLj=(sg&&sg.loja)||(c&&c.loja)||'', hb1=itensOferta((ces.habituais||[]).filter(function(x){ return papelOferta(x.chave)==='principal'; })); if(agLigado(agLj)) hb1=agPrecoPrimeiro(hb1,agLj,function(x,y){ return hbRotina(x.produto)===hbRotina(y.produto); }); hb1=hb1.slice(0,1); /* 19/12: hambúrguer com preço confiável primeiro (só o redator novo) */")
um("alvo++; var e=RD.d[rdChave(x.c,x.linha,x.obj)]; if(rdTem(e)) ok++;","alvo++; var e=RD.d[rdChave(x.c,x.linha,x.obj)]; if(rdTem(e)&&e.v===2){ try{ rdAplicar(x.c,x.sg,x.linha,x.obj); }catch(z){} e=RD.d[rdChave(x.c,x.linha,x.obj)]; } /* 19/12 (revisão): texto do redator novo que a Cesta recusa é pedido de novo antes de montar, e não conta como escrito */ if(rdTem(e)) ok++;")
um("var wA=new Date().getDay(); if(msgDiasCitados(x.t).some(function(w){ return w!==wA; })) return false;","var wA=new Date().getDay(); if(msgDiasCitados(x.t).some(function(w){ return w!==wA; })) return false; if(/\\b(AMANH|ONTEM|ANTEONTEM)/.test(rgNorm(x.t))) return false; /* 19/12 (revisão): o porteiro trata amanhã/ontem como erro grave; frase aprendida com isso nunca é sorteada */")
um("its=hbP.length>1?hbP:hbP.concat((ces.acomp||[]).slice(0,1)); }","its=hbP.length>1?hbP:hbP.concat((ces.acomp||[]).slice(0,1)); if(obj==='repor'&&(sg&&sg.linha)!=='churrasco'&&agLigado((sg&&sg.loja)||(c&&c.loja)||'')) its=agOutroGrupo(agPrecoPrimeiro(its,(sg&&sg.loja)||(c&&c.loja)||'')); } /* 19/12: no repor do redator novo, um produto dele com preço confiável vem primeiro */")
um("vh:'ia:'+obj,redator:'ia',nVersoes:0,versao:0});","vh:'ia:'+obj,redator:'ia',abordagem:e.v===2?agAbId(c,sg,linha,obj,e):(sg.abordagem||''),nVersoes:0,versao:0});")
um("apr=aprendidasRq().filter(function(x){ return !autoProibido(x.t)&&aprOk(x,c,'reativar_inativo')","apr=(agLigado(c.loja)?[]:aprendidasRq()).filter(function(x){ return !autoProibido(x.t)&&aprOk(x,c,'reativar_inativo')")
# revisão da etapa 2: marcas só em texto do redator novo; reprovado pode ser pedido de novo 1 vez; salvar as Regras não apaga config/redator.v2
_o="var m=rdMontar(c,sg,linha,obj,e.t,e.v===2), out; if(!m.ok&&e.v===2){ agReprovado(k,e,m.motivo); return Object.assign({},sg,{redator:'fixo',redBarrado:m.motivo}); }"; _x=" if(m.ok&&e.v===2&&agIgualNoLote(k,e)){ agReprovado(k,e,'texto igual ao de outro cliente hoje: escreva de outro jeito'); return Object.assign({},sg,{redator:'fixo',redBarrado:'texto igual ao de outro cliente'}); }"
if _o in s and (_o+_x) not in s: s=s.replace(_o,_o+_x)  # 18/12: texto igual ao de outro cliente do lote é pedido de novo uma vez
um("var m=rdMontar(c,sg,linha,obj,e.t), out;","var m=rdMontar(c,sg,linha,obj,e.t,e.v===2), out; if(!m.ok&&e.v===2){ agReprovado(k,e,m.motivo); return Object.assign({},sg,{redator:'fixo',redBarrado:m.motivo}); } if(m.ok&&e.v===2&&agIgualNoLote(k,e)){ agReprovado(k,e,'texto igual ao de outro cliente hoje: escreva de outro jeito'); return Object.assign({},sg,{redator:'fixo',redBarrado:'texto igual ao de outro cliente'}); } if(m.ok&&e.v===2&&agParecidaNoLote(k,e)){ agReprovado(k,e,'texto quase igual ao de outro cliente hoje: use outras palavras e outra ordem'); return Object.assign({},sg,{redator:'fixo',redBarrado:'texto parecido com o de outro cliente'}); }")
um("return {ligado:sel.length>0,lojas:lj,limiteDia:+ant.limiteDia>0?+ant.limiteDia:1500}; }","var rdF={ligado:sel.length>0,lojas:lj,limiteDia:+ant.limiteDia>0?+ant.limiteDia:1500}; if(ant.v2&&typeof ant.v2==='object') rdF.v2=ant.v2; return rdF; }")
# ---------- ajustes do Marcelo em 17/12 ----------
# "o copalombo" (COPA sozinho continua feminino)
um("|BISTECA|COPA|PALETA|","|BISTECA|COPA(?!LOMBO)|PALETA|")
# produto de entrada varia por cliente e por semana (antes era sempre o 1º do ranking: sobrecoxa temperada em quase todas)
um("if(!t.ok) continue; visN[k]=1; ent.push(clItem(rank[i],true)); }\n  R.novidade=ent[0]||null;",
   "if(!t.ok) continue; visN[k]=1; ent.push(clItem(rank[i],true)); }\n  if((obj==='apresentar'||obj==='boasvindas')&&ent.length>1){ var entG=hashN('ent|'+c.chave+'|'+agSemana())%ent.length; ent=ent.slice(entG).concat(ent.slice(0,entG)); } ent=ent.slice(0,nMaxE); /* 17/12: gira entre os 5 primeiros */\n  R.novidade=ent[0]||null;")
mig("nMaxE=obj==='apresentar'?3:1, nMax=","nMaxE=obj==='apresentar'?3:(obj==='boasvindas'&&agLigado(loja||c.loja)?2:1), nMax=")
um("ent=[], visN={}, nMax=obj==='apresentar'?3:1;","ent=[], visN={}, nMaxE=obj==='apresentar'?3:(obj==='boasvindas'&&agLigado(loja||c.loja)?2:1), nMax=(obj==='apresentar'||obj==='boasvindas')?5:nMaxE;")
# 18/12 (Marcelo: "falar mais sobre a linha do dia a dia"): com o redator novo ligado, as boas-vindas levam dois produtos de entrada da linha
um("var lista=hab.slice(0,3).concat(obj==='apresentar'?ent:ent.slice(0,1))","var lista=hab.slice(0,3).concat((obj==='apresentar'||(obj==='boasvindas'&&agLigado(loja||c.loja)))?ent:ent.slice(0,1))")
# Marcelo 17/12 (tarde): o nome tem de ser o do subproduto que o cliente compra, porque o preço é de cada um (patinho em peça 69,90 x moído 72,90 x estrogonofe 74,90)
um("'PATINHO PECA':'patinho'","'PATINHO PECA':'patinho em peça','PATINHO HB':'patinho para hambúrguer'")
um("'ALCATRA PECA':'alcatra'","'ALCATRA PECA':'alcatra em peça'")
# patinho/frango para hambúrguer (PATINHO HB, vendido por kg) é da linha Hambúrguer, como o motor já trata (hbRotina); antes a conferência de linha barrava a própria oferta
um("var n=rgNorm(q.nome), L=linhaDe(q.chave,q.nome); if(/CARVAO/.test(n)) return '';","var n=rgNorm(q.nome), L=linhaDe(q.chave,q.nome); if(/CARVAO/.test(n)) return ''; if(hbRotina(q.nome)) return 'hamb';")
# churrasco não tem "repor": o cartão chama Convite para o churrasco
um("l==='hamb'&&o==='repor'?'Hambúrguer · Convite para hoje':","l==='hamb'&&o==='repor'?'Hambúrguer · Convite para hoje':l==='churrasco'&&o==='repor'?'Churrasco · Convite para o churrasco':")
# ---------- retorno do Marcelo sobre as 52 (17/12, 14h47) ----------
# patinho/alcatra "em peça" de antes de novembro: o nome (e o preço) do que o cliente levava de verdade
um("visC[k]=1; lista.push(clItem(e.chave,false)); };","visC[k]=1; lista.push(agTroca(c,e,clItem(e.chave,false),loja)); };")
# linguiça, coxinha e coração só junto de carne principal (a carne vem primeiro; sem carne principal livre, o cliente fica fora); trazer de volta só dia a dia e hambúrguer
um("  R.habituais=hab; R.acomp=aco;\n","  hab=agPrincPrimeiro(hab); if(linha==='churrasco'&&hab.length&&agLigado(loja||c.loja||'')){ hab=agChSuino(c,hab); if(!hab.length) return fim('churrasco: porco só para quem compra mais porco'); } if((obj==='repor'||obj==='voltar')&&hab.length&&agSecund(hab[0].produto)) return fim('linguiça, coxinha e coração só junto de uma carne principal'); if(obj==='voltar'&&linha==='churrasco') return fim('trazer de volta é só para dia a dia e hambúrguer');\n  R.habituais=hab; R.acomp=aco;\n")
mig("if(ja[k]||visC[k]||visN[k]||agSecund(p.produto)) continue; var t=travaCorte(c,p.produto,{promo:promo,est:est}); if(!t.ok) continue; visN[k]=1; ent.push(clItem(rank[i],true)); }","if(ja[k]||visC[k]||visN[k]||agSecund(p.produto)||agSemEntrada(p.produto)) continue; var t=travaCorte(c,p.produto,{promo:promo,est:est}); if(!t.ok) continue; visN[k]=1; ent.push(clItem(rank[i],true)); }")
um("if(ja[k]||visC[k]||visN[k]) continue; var t=travaCorte(c,p.produto,{promo:promo,est:est}); if(!t.ok) continue; visN[k]=1; ent.push(clItem(rank[i],true)); }","if(ja[k]||visC[k]||visN[k]||agSecund(p.produto)||agSemEntrada(p.produto)) continue; var t=travaCorte(c,p.produto,{promo:promo,est:est}); if(!t.ok) continue; visN[k]=1; ent.push(clItem(rank[i],true)); }")
# trazer de volta do redator novo pergunta pela ausência (regra nova do Marcelo): a trava do "sumiço" não vale para ele
# 18/12 (Marcelo: churrasco fala do fim de semana, não do dia): com o redator novo ligado, "fim de semana" não é prazo no convite para o churrasco
mig("if(linha==='churrasco'&&agLigado(loja||(c&&c.loja)||'')){ resto=resto.replace(/ (FIM|FINAL) DE SEMANA /g,' '); } if(obj==='convite')","if(linha==='churrasco'&&agLigado(loja||(c&&c.loja)||'')){ resto=resto.replace(/ (FIM|FINAL) DE SEMANA /g,' '); } if(agLigado(loja||(c&&c.loja)||'')){ resto=resto.replace(/ CARDAPIO DESTA SEMANA /g,' '); } if(AGN.vt){ resto=resto.replace(/ MELHORAR /g,' '); } if(AGN.fm){ resto=resto.replace(/ SABIA QUE A GENTE PREPARA /g,' ').replace(/ DO JEITO QUE (VOCE|VC) QUISER /g,' ').replace(/ EM MEDALHOES BIFES PICADINHO E ESTROGONOFE /g,' '); } /* 19/12: a frase do filé mignon é do Marcelo (a loja faz medalhões, bifes, picadinho e estrogonofe) */ if(obj==='convite')")
um("if(obj==='convite'){ resto=resto.split(' CASA ').join(' '); }","if(linha==='churrasco'&&agLigado(loja||(c&&c.loja)||'')){ resto=resto.replace(/ (FIM|FINAL) DE SEMANA /g,' '); } if(agLigado(loja||(c&&c.loja)||'')){ resto=resto.replace(/ CARDAPIO DESTA SEMANA /g,' '); } if(AGN.vt){ resto=resto.replace(/ MELHORAR /g,' '); } if(AGN.fm){ resto=resto.replace(/ SABIA QUE A GENTE PREPARA /g,' ').replace(/ DO JEITO QUE (VOCE|VC) QUISER /g,' ').replace(/ EM MEDALHOES BIFES PICADINHO E ESTROGONOFE /g,' '); } /* 19/12: a frase do filé mignon é do Marcelo (a loja faz medalhões, bifes, picadinho e estrogonofe) */ if(obj==='convite'){ resto=resto.split(' CASA ').join(' '); }")
um("if(obj==='repor'||obj==='voltar'||obj==='convite'){ var msu=RD_SUMICO.exec(N);","if(!AGN.vt&&(obj==='repor'||obj==='voltar'||obj==='convite')){ var msu=RD_SUMICO.exec(N);")
mig("sel=[], mot=rdRegrasCorpo(corpo,c,linha,oA,pode,lj,sel); if(mot) return no(mot); if(v2){","sel=[], mot=''; AGN.vt=!!v2&&obj==='voltar'; AGN.fm=!!v2&&(oA==='apresentar'||oA==='boasvindas')&&agEhFM(pode[0]); try{ mot=rdRegrasCorpo(corpo,c,linha,oA,pode,lj,sel); }finally{ AGN.vt=false; AGN.fm=false; } if(mot) return no(mot); if(v2){")
# nomes: a picanha com a marca (o preço é de cada uma) e a sobrecoxa como a loja chama
um("'PICANHA ESTANCIA LEVE':'picanha','PICANHA ESTANCIA PESADA':'picanha'","'PICANHA ESTANCIA LEVE':'picanha Estância','PICANHA ESTANCIA PESADA':'picanha Estância'")
um("'PICANHA PULL GRILL':'picanha','PICANHA RANCH NOVILHA':'picanha'","'PICANHA PULL GRILL':'picanha Pull Grill','PICANHA RANCH NOVILHA':'picanha Ranch Novilha'")
um("'PICANHA ARGENTINA ANGUS':'picanha argentina'","'PICANHA ARGENTINA ANGUS':'picanha argentina Angus'")
um("'SOBRECOXA TEMPERADA':'sobrecoxa temperada'","'SOBRECOXA TEMPERADA':'sobrecoxa desossada temperada'")
# ---------- etapa 5: aprendizado por R$ + alertas só pela Coronel ----------
um("S.cfg.agente=out.cfg; await salvarCfg('agente',out.cfg);","S.cfg.agente=out.cfg; await salvarCfg('agente',out.cfg); try{ await agnAprenderGravar(); }catch(eAp){ try{ console.warn('aprendizado por R$',eAp&&eAp.message); }catch(x){} }")
um("return cab+pnAtencao(R)+pdPainelBloco()+kp+","return cab+pnAtencao(R)+pdPainelBloco()+agnPainelBloco()+kp+")
um("var inst=null; ['CORONEL','CORREAS','BINGEN'].some(function(l){ var i=uazInst(l); if(i&&!travado(l)){ inst=i; return true; } return false; }); if(!inst) return; AL.rodando=true;","var inst=agnAlertaInst(); if(!inst) return; AL.rodando=true;")
um("if(idade>24*3600e3){ try{ await fb('PATCH','alertas/'+ks[i],{st:'velho'}); }catch(e){} continue; }","if(idade>24*3600e3){ try{ await fb('PATCH','alertas/'+ks[i],{st:'velho'}); }catch(e){} continue; } if(inst.agnReserva&&idade<20*60e3) continue;")
# 18/12: com o redator novo, apresentar e boas-vindas podem citar dois produtos da linha
um("if(sel.length>(obj==='repor'||obj==='voltar'?2:1)) return no('produtos demais');","if(sel.length>(obj==='repor'||obj==='voltar'||(!!v2&&(obj==='apresentar'||obj==='boasvindas'))?2:1)) return no('produtos demais');")
# 19/12 (Marcelo: "retirar os textos fixos"): loja com o agente novo fica fora do grupo de comparação (que manda o texto fixo)
um("if(rdComparacao(c)) return Object.assign({},sg,{redator:'fixo',redGrupo:'comp'});","if(rdComparacao(c)&&!agLigado(lj)) return Object.assign({},sg,{redator:'fixo',redGrupo:'comp'});")
# 20/12 (revisão): com o agente novo o grupo de comparação também recebe texto da IA (antes ficava o mês sem mensagem)
mig("if(!rdLigado(lj)||rdComparacao(x.c)) return;","if(!rdLigado(lj)||(rdComparacao(x.c)&&!agLigado(lj))) return;")
# 20/12 (revisão): automático que montou quase nada por falta de texto da IA avisa no WhatsApp
um("  if(fim.st==='pronto') aeAlertaFixo(l,dia);","  if(fim.st==='pronto') aeAlertaFixo(l,dia); try{ if(fim.st==='pronto'&&agLigado(l)&&(fim.cand||0)>=10&&(fim.n||0)<fim.cand*0.3) alertaCriar(tituloProd(l)+': o automático de hoje montou só '+(fim.n||0)+' de '+fim.cand+' mensagens (a IA não escreveu o resto'+(RD.erro?': '+RD.erro:'')+').','auto_pouco_'+l); }catch(e){}")
# 19/12: no lote (entrada da fila), cliente sem texto da IA em loja com o agente novo fica fora (não vai texto fixo); na tela ele continua aparecendo para a IA escrever
um("    var ps=podeSair(c,g,ctxCli(c,g),Object.assign({},optL.pausaOk?{pausaOk:true}:{},dDe[c.chave]?{data:dDe[c.chave]}:{})); if(ps.ok) return true; /* v5.10: porta única */","    if(g&&g.redator==='fixo'&&ptSistema(g)&&agLigado(g.loja||c.loja||'')&&!g.editadoEquipe){ var mtF='sem texto da IA hoje (o agente novo não manda texto fixo)'; foraT[mtF]=(foraT[mtF]||0)+1; return false; } var ps=podeSair(c,g,ctxCli(c,g),Object.assign({},optL.pausaOk?{pausaOk:true}:{},dDe[c.chave]?{data:dDe[c.chave]}:{})); if(ps.ok) return true; /* v5.10: porta única */")
um("    for(var i=0;i<alvo.length;i+=RD_POR_CHAMADA){","    try{ if(typeof agPosLote==='function') agPosLote(alvo); }catch(e){} /* 19/12: rodízio de moldes no lote */\n    for(var i=0;i<alvo.length;i+=RD_POR_CHAMADA){")
if len(sys.argv)>2:
    s,n=re.subn(r"VERSAO_CESTA='5\.\d+\.\d+'","VERSAO_CESTA='%s'"%sys.argv[2],s); assert n==1,'versao'
open(f,'w',encoding='utf-8').write(s); print('ok',len(s))
