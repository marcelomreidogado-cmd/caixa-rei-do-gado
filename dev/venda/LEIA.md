# Módulo de vendas da Cesta (v5.23)

Pedido na conversa, quadro de pedidos, oportunidades abertas e placar em reais.

- `pd.js` e `pd.css`: o módulo. Ficam dentro de `cesta-teste/index.html` entre os marcadores `VENDA-NA-VEIA` e `pd-css`.
- `aplicar.py caminho/index.html`: encaixa (ou atualiza) o módulo e os ganchos numa cópia da Cesta. Pode rodar de novo depois de um merge.
- `extrai.py index.html saida.js` + `node --check saida.js`: confere a sintaxe do script da Cesta.
- `teste.js`: Playwright com Firebase falso em memória, rede bloqueada e base fictícia, em 1440 e 390 px. `FOTOS=/tmp/fotos/ node teste.js`.

Fluxo: editar `pd.js`/`pd.css` → `aplicar.py` em `cesta-teste` → `node --check` → `teste.js` → checklist de entrega → mesmo `aplicar.py` em `cesta/`.
