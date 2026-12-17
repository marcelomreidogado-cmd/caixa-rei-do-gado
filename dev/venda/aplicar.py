#!/usr/bin/env python3
"""Encaixa o módulo de vendas (pd.js + pd.css) numa cópia da Cesta. Uso: aplicar.py caminho/index.html
Idempotente: se já estiver aplicado, troca o bloco pelo atual."""
import sys,re,io
f=sys.argv[1]; import os; d=os.path.dirname(os.path.abspath(__file__))+'/'
s=open(f,encoding='utf-8').read(); js=open(d+'pd.js',encoding='utf-8').read().rstrip()+'\n'; css=open(d+'pd.css',encoding='utf-8').read().strip()
MJ0='/* >>> VENDA-NA-VEIA v5.23 (bloco) */\n'; MJ1='/* <<< VENDA-NA-VEIA */\n'
MC0='/* >>> pd-css */'; MC1='/* <<< pd-css */'
def um(a,b,obrig=True):
    global s
    if b in s: return
    n=s.count(a)
    if n!=1:
        if obrig: raise SystemExit('gancho não encontrado ou repetido (%d): %s'%(n,a[:70]))
        return
    s=s.replace(a,b)
# bloco JS
if MJ0 in s: s=re.sub(re.escape(MJ0)+r'.*?'+re.escape(MJ1),lambda m:MJ0+js+MJ1,s,flags=re.S)
else:
    i=s.rfind('\ninit();\n})();'); assert i>0; s=s[:i+1]+MJ0+js+MJ1+s[i+1:]
# CSS
if MC0 in s: s=re.sub(re.escape(MC0)+r'.*?'+re.escape(MC1),lambda m:MC0+'\n'+css+'\n'+MC1,s,flags=re.S)
else:
    a='<style id="cesta-polimento-v1">'; i=s.find(a); assert i>0; j=s.find('</style>',i); s=s[:j]+MC0+'\n'+css+'\n'+MC1+'\n'+s[j:]
# menu
BT='<button data-aba="pedidos" data-g="pedidos" data-tip="Pedidos" aria-label="Pedidos"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg><em>Pedidos</em><span class="bdg"></span></button>'
um('<button data-aba="clientes" data-g="clientes"',BT+'<button data-aba="clientes" data-g="clientes"')
um("conversas:[['conversas','Conversas']],clientes:","conversas:[['conversas','Conversas']],pedidos:[['pedidos','Pedidos']],clientes:")
um("painel:telaPainel,conversas:telaConversas,","painel:telaPainel,pedidos:telaPedidos,conversas:telaConversas,")
# conversa
um("""'<div class="rc-cel">'+reclBloco(t)+(c&&c.avulso?""","""'<div class="rc-cel">'+reclBloco(t)+pdBloco(t)+(c&&c.avulso?""")
um("""if(c.avulso) return '<div class="cv-r">'+reclBloco(t)+'<div class="as-h">""","""if(c.avulso) return '<div class="cv-r">'+reclBloco(t)+pdBloco(t)+'<div class="as-h">""")
um("""  return '<div class="cv-r">'+reclBloco(t)+'<div class="as-h"><div class="av g\"""","""  return '<div class="cv-r">'+reclBloco(t)+pdBloco(t)+'<div class="as-h"><div class="av g\"""")
um("  try{ reclVerMsgs(c,novos); }catch(e){}","  try{ reclVerMsgs(c,novos); }catch(e){} try{ opVerMsgs(c,novos); }catch(e){}")
um("  else if(e.t==='entrada'){ nvAgendar(e.loja); }","  else if(e.t==='entrada'){ nvAgendar(e.loja); }\n  else if(e.t==='ped'||e.t==='op'){ await pdEvento(e); }")
s=s.replace("Promise.all([ncCarregar(),avulsosCarregar(),reclCarregar(),pdCarregar()])","Promise.all([ncCarregar(),avulsosCarregar(),reclCarregar()])")  # 5.23.0 antiga: pdCarregar esperava junto
um("Promise.all([ncCarregar(),avulsosCarregar(),reclCarregar()])","Promise.all([ncCarregar(),avulsosCarregar(),reclCarregar(),(pdCarregar(),null)])")
# painel
um("  return cab+pnAtencao(R)+kp+","  return cab+pnAtencao(R)+pdPainelBloco()+kp+")
um("forEach(function(x){ it.push(pnRcItem(x)); });","forEach(function(x){ it.push(pnRcItem(x)); }); pdAtencaoItens().forEach(function(x){ it.push(x); });")
um("  if(/\\b(QUANTO|VALOR|PRECO|QTO|TA SAINDO|ESTA SAINDO)\\b/.test(n)) return 'Vou confirmar o valor'","  if(/\\b(QUANTO|VALOR|PRECO|QTO|TA SAINDO|ESTA SAINDO)\\b/.test(n)&&!/PEDIDO|TOTAL|TEMPO|ENTREGA|FRETE|DEMORA/.test(n)){ var pdRp=pdRespPreco(cs,t.loja||c.loja,nome); if(pdRp) return pdRp; }\n  if(/\\b(QUANTO|VALOR|PRECO|QTO|TA SAINDO|ESTA SAINDO)\\b/.test(n)) return 'Vou confirmar o valor'")
um("var CFG_SYNC={filaPausa:1,","var CFG_SYNC={metaVenda:1,filaPausa:1,")
import re as _re
s,_n=_re.subn(r"VERSAO_CESTA='5\.2[23]\.\d+'","VERSAO_CESTA='5.23.0'",s)
assert _n==1,'versao'
open(f,'w',encoding='utf-8').write(s); print('ok',len(s))
