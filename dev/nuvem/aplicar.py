#!/usr/bin/env python3
"""Encaixa o envio pela nuvem (nve.js) numa cópia da Cesta. Uso: aplicar.py caminho/index.html [versão]
Aplicar DEPOIS do dev/agente/aplicar.py (a Cesta de hoje já tem os dois). Idempotente: se já estiver aplicado, troca o bloco pelo atual.
As conferências da saída da fila NÃO são copiadas à mão: o trecho do processarFila é recortado daqui e vira a função filaConferir,
usada pelo processarFila (envio pelo computador) e pela aprovação do envio pela nuvem. O mesmo para o registro do envio (regMontar)."""
import sys,re,os
f=sys.argv[1]; ver=sys.argv[2] if len(sys.argv)>2 else None; d=os.path.dirname(os.path.abspath(__file__))+'/'
s=open(f,encoding='utf-8').read(); js=open(d+'nve.js',encoding='utf-8').read().rstrip()+'\n'
M0='/* >>> ENVIO-NUVEM (bloco) */\n'; M1='/* <<< ENVIO-NUVEM */\n'
def um(a,b):
    global s
    if b in s: return
    n=s.count(a)
    if n!=1: raise SystemExit('gancho não encontrado ou repetido (%d): %s'%(n,a[:90]))
    s=s.replace(a,b)
gerado=''
# 1. conferências da saída da fila → filaConferir (mesmo código, continue/break viram retorno)
A="      var it=await filaPegar(l,id); if(!it) continue;\n"
B="'outro computador acabou de enviar'); continue; }\n"
CH="      var fcR=await filaConferir(l,id,it); if(fcR.a==='c') continue; if(fcR.a==='b') break; var c=fcR.c, sg=fcR.sg; it=fcR.it; /* v5.25: conferências da saída numa função só (também usada pelo envio pela nuvem) */\n"
if CH not in s:
    assert s.count(A)==1, 'início do trecho da saída da fila'
    i=s.index(A)+len(A); j=s.index(B,i)+len(B); seg=s[i:j]
    assert seg.count('continue;')>=8 and seg.count('break;')>=2 and not re.search(r'\b(for|while)\s*\(',seg), 'trecho da saída mudou: confira o aplicar.py'
    corpo=seg.replace('continue;',"return {a:'c'};").replace('break;',"return {a:'b'};")
    s=s[:i]+CH+s[j:]
    gerado+="/* gerado pelo dev/nuvem/aplicar.py a partir do processarFila (não editar à mão) */\nasync function filaConferir(l,id,it){\n"+corpo+"      return {a:'ok',c:c,sg:sg,it:it}; }\n"
else:
    m=re.search(r"/\* gerado pelo dev/nuvem/aplicar\.py a partir do processarFila.*?return \{a:'ok',c:c,sg:sg,it:it\}; \}\n",s,flags=re.S)
    assert m, 'filaConferir sumiu'; gerado+=m.group(0)
# 2. registro do envio → regMontar
RA="async function registrarContato(c,tipo,msg,canal,sgx,extra){ var s=sgx||sugestoes(c), agora=new Date();\n"
RB="  if(extra) Object.keys(extra).forEach(function(k){ if(extra[k]) r[k]=extra[k]; });\n"
RC="  var r=regMontar(c,tipo,msg,canal,s,extra,agora); /* v5.25: o mesmo registro serve para o envio pela nuvem */\n"
if RC not in s:
    i=s.index(RA)+len(RA); j=s.index(RB,i)+len(RB); seg=s[i:j]
    assert seg.lstrip().startswith('var r={id:') and seg.count('\n')<=4, 'registrarContato mudou: confira o aplicar.py'
    s=s[:i]+RC+s[j:]
    gerado+="/* gerado pelo dev/nuvem/aplicar.py a partir do registrarContato (não editar à mão) */\nfunction regMontar(c,tipo,msg,canal,s,extra,agora){\n"+seg+"  return r; }\n"
else:
    m=re.search(r"/\* gerado pelo dev/nuvem/aplicar\.py a partir do registrarContato.*?  return r; \}\n",s,flags=re.S)
    assert m, 'regMontar sumiu'; gerado+=m.group(0)
bloco=js+gerado
if M0 in s: s=re.sub(re.escape(M0)+r'.*?'+re.escape(M1),lambda m:M0+bloco+M1,s,flags=re.S)
else:
    i=s.rfind('\ninit();\n'); assert i>0; s=s[:i+1]+M0+bloco+M1+s[i+1:]
# 3. o computador deixa para o Google as aprovadas para hoje (se o Google estiver vivo para a loja)
um("        if(x.quando&&Date.parse(x.quando)>agoraMs) continue;\n",
   "        if(x.quando&&Date.parse(x.quando)>agoraMs) continue;\n        if(nveDeixa(l,x)) continue; /* v5.25: sai pelo Google */\n")
# 4. item concluído sai do índice do Google e não leva o registro pronto para fila_feita
um("delete fim.canc; try{ await fb('PATCH','fila_feita/'+l+'/'+hoje(),(function(){ var o={}; o[id]=fim; return o; })(),'print=silent'); await fb('DELETE','fila/'+l+'/'+id,undefined,'print=silent'); return true; }",
   "delete fim.canc; if(fim.srv) fim.srv={dia:fim.srv.dia||'',por:fim.srv.por||'',q:fim.srv.q||0}; try{ await fb('PATCH','fila_feita/'+l+'/'+hoje(),(function(){ var o={}; o[id]=fim; return o; })(),'print=silent'); await fb('DELETE','fila/'+l+'/'+id,undefined,'print=silent'); nveTiraIdx(l,id); return true; }")
# 5. Ajustes → WhatsApp: botão por loja
um("+'<span class=\"nota uzinfo\" data-nvinfo=\"'+l+'\"></span></div></div>'; }).join('')+",
   "+'<span class=\"nota uzinfo\" data-nvinfo=\"'+l+'\"></span></div>'+nveBotao(l,i)+'</div>'; }).join('')+")
um("    if((b=t.closest('[data-nvloja]'))){",
   "    if((b=t.closest('[data-nveloja]'))){ b.disabled=true; try{ await nveLigar(b.dataset.nveloja); }finally{ b.disabled=false; } return; }\n    if((b=t.closest('[data-nvloja]'))){")
# 6. quem envia pela loja (Acompanhar/Fila)
um("function motorTxt(l){ if(uazInst(l)) return 'este computador envia';",
   "function motorTxt(l){ if(nveOn(l)&&nveLojaViva(l)) return 'envio pela nuvem (Google) ligado — o que já foi conferido sai mesmo com o computador fechado'; if(uazInst(l)) return 'este computador envia';")
# 7. Painel → Precisa de atenção
um("      else if(v&&v.st==='fora') out.push('📭 Envio automático de hoje não saiu ('+(v.motivo||'fora do horário')+')'); } }catch(e){}\n  return out; }",
   "      else if(v&&v.st==='fora') out.push('📭 Envio automático de hoje não saiu ('+(v.motivo||'fora do horário')+')'); } }catch(e){}\n  try{ if(h===hoje()){ var nvA=nveAlarme(l); if(nvA) out.push(nvA); } }catch(e){} /* v5.25 */\n  return out; }")
# 8. "Reenviar" (e "Já foi") não leva a aprovação velha de volta para a fila (revisão G3)
um("if(acao==='reenviar'){ var o={}; o[id]=Object.assign({},f,{st:'aguardando',criado:new Date().toISOString(),fim:null,info:'',res:null});",
   "if(acao==='reenviar'){ var o={}; o[id]=Object.assign({},f,{st:'aguardando',criado:new Date().toISOString(),fim:null,info:'',res:null,srv:null,envio:null});")
# 9. nome do estado novo nas telas da fila
um("ST_FILA={expirando:'Expirando',","ST_FILA={aprovando:'Conferindo',expirando:'Expirando',")
# 10. v5.25.1 (Marcelo 21/12): com o envio pela nuvem ligado, o automático do dia a dia monta em QUALQUER computador da loja (ou do administrador)
#     a partir das 9h, só depois do relatório de vendas do dia anterior, e sai pelo Google a partir das 9h30 (NVE_AE_H). Hambúrguer de vontade segue às 16h.
um("  if(h<c.monta) return 'antes das '+aeHora(aeHoraMs(dia,c.monta));",
   "  var moN=nveOn(l)?JANELA.ini:c.monta; if(h<moN) return 'antes das '+aeHora(aeHoraMs(dia,moN)); /* v5.25.1: com a nuvem monta a partir das 9h (sai às 9h30) */")
um("  if(!uazInst(l)) return 'este computador não envia pela loja'; if(!podeLoja(l)) return 'login de outra loja';",
   "  if(!uazInst(l)&&!nveOn(l)) return 'este computador não envia pela loja'; if(!podeLoja(l)) return 'login de outra loja'; /* v5.25.1: com a nuvem qualquer computador da loja (ou do administrador) monta */")
um("r=lista.length?(await loteUazapi(lista.map(function(x){ return x.c; }),function(c){ return aeSg(c,ctxDe[c.chave]); },l,'',{auto:dia,quando:'',max:restoA,",
   "r=lista.length?(await loteUazapi(lista.map(function(x){ return x.c; }),function(c){ return aeSg(c,ctxDe[c.chave]); },l,'',{auto:dia,quando:nveAeQuando(l,dia),max:restoA,")
um("  if(fim.n) toast('Envio automático ('+aeLinhasTxt(dia)+') da loja '+tituloProd(l)+': '+fim.n+' mensagem(ns) na fila, saindo agora no ritmo da loja. Para tirar alguém: Acompanhar → Fila.','ok');\n  return true; }",
   "  if(fim.n) toast('Envio automático ('+aeLinhasTxt(dia)+') da loja '+tituloProd(l)+': '+fim.n+' mensagem(ns) na fila, '+(nveOn(l)?'conferidas agora e saindo pelo Google a partir das '+aeHora(aeHoraMs(dia,NVE_AE_H)):'saindo agora no ritmo da loja')+'. Para tirar alguém: Acompanhar → Fila.','ok');\n  if(nveOn(l)) nveAprovar().catch(function(){}); /* v5.25.1: confere na hora, para o computador poder fechar */\n  return true; }")
if ver:
    s,n=re.subn(r"VERSAO_CESTA='5\.\d+\.\d+'","VERSAO_CESTA='%s'"%ver,s); assert n==1,'versao'
open(f,'w',encoding='utf-8').write(s); print('ok',f)
