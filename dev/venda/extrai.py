import sys
s=open(sys.argv[1],encoding='utf-8').read(); i=s.find('<script>/* ===== CESTA DE PRODUTOS POR CLIENTE'); j=s.rfind('</script>'); open(sys.argv[2],'w',encoding='utf-8').write(s[i+8:j])
