# Nova estrutura das telas — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Campanhas com 4 sub-abas e três peças únicas — tela de envio, montador de público e botões de linha — usadas em todas as abas, sem perder nenhuma função de hoje.

**Architecture:** Tudo no bloco `<script>` "CESTA DE PRODUTOS POR CLIENTE" de `cesta-teste/index.html` (sem build, ES5 nas linhas novas). As telas novas reaproveitam o sistema de contextos que já existe: `itensCtx(ctx)` (quem), `sgDoCtx(c,ctx,prod,modo)` (qual mensagem), `selCtx`/`barraSel`/`enviarMarcados(ctx)` (seleção e envio), `podeSair` (porta única), `loteUazapi` (fila). Os públicos usam o modelo de regras `CAMPOS_SEG`/`avaliaRegra`/`CRM.seg[id].regras`. As abas antigas continuam como rota e levam ao lugar novo.

**Tech Stack:** HTML/JS estático, Firebase RTDB por REST, testes Node + Playwright em `/home/claude/build` (servidor de mocks: `(bash mocks.sh >/tmp/mocks.log 2>&1 &)`; copiar a página para `build/cesta-teste.html`).

**Spec:** `docs/superpowers/specs/2026-11-29-nova-estrutura-telas-design.md` (o inventário da tabela "Inventário" é obrigatório).

## Global Constraints
- O motor não muda: `cestaDaLinha`, `podeSair`, `revisarMsg`, `textoFinal`, `tetoDia`, `linhaLiberada`, reconquista e promoções continuam como na v5.11.4. Toda mensagem nova passa por `sgDoCtx` → `podeSair` → `loteUazapi`.
- Sem `<select>`: usar só `chipsSeg`. Nenhum `{nome}`/`{itens}`/`{produto}` visível na tela.
- CSS novo só dentro de `<style id="cesta-polimento-v1">`, com classes. Sem `style="..."` em linha de lista ou cartão (só para valor dinâmico).
- Nada passa da largura em 390 e 1440 px (`scrollWidth <= innerWidth`).
- Usuário de loja (`restrito()`) só vê a loja dele em todas as telas novas.
- Nunca apagar nó do RTDB. Arquivar = `arq:true`, com backup baixado antes.
- Cada tarefa termina com a bateria inteira verde: os 25 testes de `/home/claude/build` listados no CLAUDE.md + `promotest`, todos com `ERRS []`.

## Review Focus
1. Texto editado à mão que o revisor barra → não entra na fila, e o motivo aparece embaixo do balão (teste em T2).
2. Cliente que estaria em dois cartões de Para enviar hoje → aparece só no de maior prioridade e é contado uma vez (teste em T3).
3. Link ou estado antigo (`S.aba='recompra'`, `data-ir="sugestoes"`, alerta do Hoje) → abre o lugar novo sem tela branca (teste em T3).
4. Montador com "de" maior que "até", ou campo vazio → troca os dois e conta certo; vazio = sem limite (teste em T1).
5. Trocar de loja com um cliente selecionado na tela de envio → a seleção e a prévia daquela loja somem (teste em T2).

---

### Task 1: regra `linhaDias` e montador de público

**Files:**
- Modify: `cesta-teste/index.html`, no bloco do script (perto de `CAMPOS_SEG`/`avaliaRegra`/`editorRegras`) e no CSS `cesta-polimento-v1`
- Test: `/home/claude/build/pubtest.js`

**Interfaces:**
- Produces:
  - `ultimaCompraLinha(c, linha) -> 'AAAA-MM-DD' | ''`. `linha` ∈ `'dia'|'churrasco'|'hamb'|''`, onde `''` = qualquer linha. Usa as compras do cliente e `linhasDoProduto`. Cache por cliente e `S._gv`.
  - Regra `{k:'linhaDias', modo:'nao'|'sim', linha, a, b}`, avaliada em `avaliaRegra`:
    - `nao`: a última compra da linha foi há entre a e b dias. Quem nunca comprou a linha fica fora.
    - `sim`: alguma compra da linha caiu entre a e b dias atrás.
    - `a` ou `b` vazio = sem limite naquele lado. Se `a > b`, os dois são trocados.
  - `montaPublico(dono) -> html`. Desenha a frase: os dois botões compra/não compra, a linha (`chipsSeg`), os números "de/até" com − e +, os atalhos 1–4 · 15–30 · 30–60 · 60–90 · 90+, o link "+ outra condição" (abre o `editorRegras` atual com as outras condições) e a linha de contagem "N clientes · X podem receber hoje · Y fora (motivos)".
    - `dono` segue o padrão de `regrasDe`: `'camp'` ou `'seg_'+id`, mais o novo `'novo'` (rascunho em `S.pubNovo`).
    - A contagem usa `podeSair(c,null,'1a1')` e é calculada em lotes, como `sglCalcular`.
  - `salvarPublico(nome) -> id`. Cria `CRM.seg[id] = {nome, regras, criadoPor, criadoEm}`. Recusa nome repetido, comparando sem acento nem maiúsculas.

- [ ] Step 1: escrever `pubtest.js` com estes casos:
  - Base fictícia: Ana com dia a dia há 25 dias; Bia com dia a dia há 10; Caio só churrasco há 25; Duda nunca comprou.
  - `{linhaDias nao, dia, 21–31}` → só Ana.
  - `sim, churrasco, 21–31` → só Caio.
  - `a=31,b=21` → mesmo resultado do 21–31.
  - `b` vazio com `a=21` → Ana e Caio quando a linha é `''`.
  - O montador na tela: tocar em + muda o número e a contagem.
  - O atalho "15–30" preenche 15 e 30.
  - `salvarPublico('Sem dia a dia há 21–31 dias')` cria; repetir o mesmo nome recusa.
  - `document.querySelectorAll('select').length===0` no montador.
- [ ] Step 2: rodar `node pubtest.js` → falha.
- [ ] Step 3: implementar.
- [ ] Step 4: `node pubtest.js` → `ERRS []`; bateria inteira verde.
- [ ] Step 5: commit "Teste: público pela frase — regra linhaDias e montador".

### Task 2: tela de envio única com edição por cliente

**Files:**
- Modify: `cesta-teste/index.html` (script + CSS)
- Test: `/home/claude/build/enviotest.js`

**Interfaces:**
- Consumes: `itensCtx`, `sgDoCtx`, `selCtx`/`selKey`, `podeSair`, `psRevisar`, `textoFinal`, `enviarMarcados`, `tetoDia`, `enviadasHoje`, `cestaDaLinha`, `perfilCliente`.
- Produces:
  - `telaEnvio(ctx, o) -> html`. `o = {titulo, sub, voltar:{aba,rot}, ordem:[[campo,rot]], filtros:html}`. Monta:
    1. Uma faixa com "Podem receber (N)" e "Fora hoje (M)". "Fora" lista cada cliente com o motivo de `podeSair`.
    2. A lista: caixinha `data-sel`, nome, subtítulo (ritmo/situação), "o que vai" (1º item ou objetivo) e a última compra. A linha selecionada fica em `S.envSel[ctx]`.
    3. A prévia: o nome e o resumo (ritmo, última compra), o balão `contenteditable` com a mensagem de `sgEnvio(c,ctx)`, "Outra versão" (o `regenl` que já existe), "Trocar produto (da cesta)" (a troca por linha que já existe) e os botões da cesta do cliente na linha ("pode hoje" / "volta dd/mm", de `cestaDaLinha` + `perfilCliente`). Abaixo, a linha "Conferido": SAIR, pausa, última mensagem, revisor.
    4. A barra fixa: N marcados, "cabem X hoje" (`tetoDia(loja)` − `enviadasHoje(loja)`, ou "—" em Todas as lojas), "saem das 9h às 19h", Agendar (o `data-agenda` que já existe) e Enviar N (`data-selenviar`).
  - `S.edit[ctx][chave] = texto` e `sgEnvio(c, ctx) -> sg`: `sgDoCtx`, mais o texto editado quando existe. Com texto editado:
    - devolve uma cópia com `mensagem` = editado e `editadoEquipe: true`;
    - o selo "Editada à mão" aparece na prévia e na linha da lista;
    - o revisor (`psRevisar`) roda ao digitar, com espera de 300 ms, e mostra "Revisor: ok · n de 200" ou o motivo em vermelho.
  - "Desfazer" apaga `S.edit[ctx][chave]`. "Enviar só para X" chama `loteUazapi([c], function(){ return sgEnvio(c,ctx); }, null, ctx)`.
  - `enviarMarcados0` passa a usar `sgEnvio` em todos os ramos, então o texto editado vale também no envio em lote.
  - Trocar a loja limpa `S.envSel` e mantém só os marcados da loja nova (`setLoja`).
  - Celular (390 px): a lista ocupa a tela. Tocar num cliente abre a prévia numa folha de baixo, como a `folha` dos chips; a barra continua fixa.

- [ ] Step 1: escrever `enviotest.js`, com ctx `rec` e base fictícia:
  - o balão mostra a mensagem de `sgDoCtx`;
  - digitar → selo "Editada à mão" e revisor ok;
  - digitar "fresquinho" → motivo do revisor em vermelho; "Enviar só para" não enfileira (a fila falsa continua vazia);
  - texto válido → 1 item na fila com a mensagem editada;
  - "Desfazer" volta ao texto do motor;
  - marcar 2 clientes, um deles editado → Enviar põe na fila 2 itens, um com o texto editado;
  - "Fora hoje" lista o cliente com SAIR e o motivo;
  - trocar de loja → `S.envSel[ctx]` some;
  - 390 px sem estouro de largura e sem `select`.
- [ ] Step 2: rodar → falha.
- [ ] Step 3: implementar.
- [ ] Step 4: `enviotest` `ERRS []`; bateria verde.
- [ ] Step 5: commit "Teste: tela de envio única com edição por cliente".

### Task 3: Campanhas com 4 sub-abas, Para enviar hoje e rotas antigas

**Files:**
- Modify: `cesta-teste/index.html` (`GRUPOS`, `ICO_SUB`, `render`, telas, CSS)
- Test: `/home/claude/build/paraenvtest.js`

**Interfaces:**
- Consumes: `telaEnvio` (T2), `sglCalcular`/`sugestoesCamp` (cartões prontos com `{id,tit,desc,ico,linha,objetivo,clientes,n,exemplo,promo}`), `kits`/`publicoPromo`, `filtrarReconq`/`rqToque`, `tetoDia`.
- Produces:
  - `GRUPOS.campanhas = [['enviar','Para enviar hoje'],['criar','Criar'],['acompanhar','Acompanhar'],['publicos','Públicos']]`.
  - `ROTA_ANTIGA = {sugestoes:'enviar', recompra:'enviar', reconquista:'enviar', kits:'criar', listas:'publicos', fila:'acompanhar', enviadas:'acompanhar', campanhas:'enviar'}`. `render` troca `S.aba` antiga pela nova antes de desenhar. `recompra` abre o cartão Repor, `reconquista` o cartão Reconquista, `fila`/`enviadas` a seção correspondente. Os `data-ir`/`data-sub` antigos continuam valendo.
  - `cartoesHoje() -> [{id, tit, linha, objetivo, ctx, clientes:[chave], n, exemplo}]`:
    - Junta os cartões de `sugestoesCamp`, um cartão por promoção ativa (`kit:id`) e o cartão Reconquista (`reconq`).
    - Cada cliente fica num cartão só, por prioridade: pós-venda > promoção > repor > voltar > apresentar > boas-vindas > reconquista.
  - Contexto novo `pronta:<id>`: `itensCtx` devolve os clientes do cartão; `sgDoCtx` → `sgLinha(c, linha, objetivo)`. Um cartão de promoção usa `kit:id` e o de reconquista usa `reconq`, que já existem.
  - `telaParaEnviar() -> html`:
    - topo: data, loja e limite/na fila/cabem;
    - botões de linha (`chipsSeg`, `S.linhaSel`);
    - os cartões, com contagem e exemplo, filtrados pela linha;
    - a faixa "Fora hoje: N — Ver por quê".
    - Tocar num cartão → `S.cartao = id` → `telaEnvio(ctx do cartão)` com "← Para enviar hoje".
  - Os indicadores e a ordem que a Recompra tem hoje (Na hora / Liberado / Rascunho / Já receberam / Controle, ordenar colunas) entram no `o.filtros`/`o.ordem` do cartão Repor. A régua de dias da Reconquista (`visor`) entra no `o.filtros` do cartão Reconquista.

- [ ] Step 1: escrever `paraenvtest.js`:
  - existem 4 sub-abas e nenhuma das 8 antigas no subnav;
  - um cliente que é "repor" e "promoção" ao mesmo tempo aparece só no cartão da promoção, e a soma dos cartões é igual ao total de clientes diferentes;
  - `S.aba='recompra'` + `render()` → Para enviar hoje com o cartão Repor aberto, sem erro no console;
  - `data-ir="sugestoes"` funciona;
  - o botão Churrasco numa segunda-feira mostra 0 cartões de churrasco;
  - no cartão Repor, os indicadores Rascunho/Já receberam filtram;
  - 390/1440 sem estouro.
- [ ] Step 2: rodar → falha.
- [ ] Step 3: implementar.
- [ ] Step 4: verde; bateria verde, atualizando nos testes antigos só o caminho de navegação (ex.: clicar em "Recompra" vira abrir o cartão Repor). Nenhuma checagem de conteúdo dos testes antigos pode ser apagada.
- [ ] Step 5: commit "Teste: Campanhas em 4 sub-abas e Para enviar hoje".

### Task 4: Criar em 4 passos

**Files:**
- Modify: `cesta-teste/index.html`
- Test: `/home/claude/build/criartest.js`

**Interfaces:**
- Consumes: `montaPublico` (T1), `telaEnvio` (T2), `novaCampanha`, `clCampCalcular`/`clCampPronto`, o editor de kit/promoção (`abrirKit`, "＋ Nova promoção"), a configuração da reconquista (textos e oferta), "Noite de hambúrguer" (botão que já existe).
- Produces:
  - `telaCriar() -> html`, com `S.criar = {passo:1..4, oque:'campanha'|'promo'|'noite'|'reconq', linha, objetivo, regras, texto}`.
    1. O que: 4 cartões. Promoção abre o editor de promoção atual dentro da tela. Noite e Reconquista vão direto para o passo 4.
    2. Linha: botões, com o aviso "churrasco: quarta a domingo".
    3. Para quem: `montaPublico('criar')` + atalhos para os públicos salvos. O objetivo (repor/voltar/apresentar/boas-vindas) também é botão aqui.
    4. Conferir: cria a campanha (`novaCampanha({linha, objetivo, regras, loja})`) e mostra `telaEnvio('camp:'+id)`.
  - O público de uma campanha por linha passa a respeitar `cp.regras` quando existem: `clCandidatos` filtra por `avaliaRegra` antes da cesta.
  - "Prefiro escrever o texto": uma caixa de texto com botões "+ nome do cliente", "+ produto da cesta" e "+ assinatura", que inserem o marcador. A tela mostra a prévia já preenchida, nunca o `{código}`. Um texto barrado mostra o motivo do revisor e não deixa passar para o passo 4.
  - As campanhas que já existem abrem no passo 4 (`data-campab` → `S.criar` montado a partir de `CAMPS[id]`).

- [ ] Step 1: `criartest.js`:
  - percorrer Campanha → Dia a dia → não compram 21–31 → Conferir: a campanha é criada com `regras` e só Ana na lista;
  - "Prefiro escrever" → nenhum texto com `{` visível; inserir nome mostra "Ana" na prévia;
  - "fresquinho" barra com o motivo;
  - Promoção abre o editor de kit;
  - uma campanha antiga abre no passo 4;
  - sem `select`.
- [ ] Step 2–4: falha → implementar → verde + bateria.
- [ ] Step 5: commit "Teste: Criar em 4 passos".

### Task 5: Acompanhar e Públicos

**Files:**
- Modify: `cesta-teste/index.html`
- Test: `/home/claude/build/acomptest.js`

**Interfaces:**
- Consumes: `telaFila`, `telaEnviadas`, `metCamp`, `promoResultado` (resultado das promoções da v5.11.4), `telaListas` (funções de lista), `montaPublico`, `salvarPublico`.
- Produces:
  - `telaAcompanhar() -> html`:
    - Indicadores: na fila, enviadas hoje, % respostas 7 dias, % compras 7 dias, % SAIR.
    - Tabela de campanhas e promoções: nome, tipo/linha, situação, enviadas, respostas, compras e a ação (Pausar/Retomar/Encerrar/Ver), usando os `data-campst`/`data-pmst` que já existem.
    - Botões "Resumo · Fila · Enviadas": a seção Fila é o miolo de `telaFila` (cancelar, reenviar, já foi, pausar/retomar loja, aviso) e a seção Enviadas é o miolo de `telaEnviadas` (filtros, mais 200).
  - `telaPublicos() -> html`:
    - "Criar público": `montaPublico('novo')` + nome + Salvar + "Enviar agora", que abre `telaEnvio('lista:'+id)`.
    - "Automáticos": nome, regra em português e contagem.
    - "Meus públicos e listas": abrir, renomear, apagar → arquivar, tirar cliente, lista manual, + outra condição, criar campanha (`segcamp`).
    - "Arquivadas (N)": desarquivar.
    - Nenhum nome aparece duas vezes.
  - `arquivarRepetidos() -> {arquivados:[ids]}`. Roda uma vez por botão do administrador ("Arrumar públicos") e mostra antes a lista do que vai arquivar. Antes de gravar, baixa `seg` inteiro como `seg_antes_AAAA-MM-DD.json` (download pelo navegador) e só grava depois do download. Repetido = mesmo nome normalizado: fica o mais recente com membros. Antigo = lista manual datada com mais de 30 dias e sem campanha ativa. Grava `arq:true`.
  - O envio de lista usa `telaEnvio`.

- [ ] Step 1: `acomptest.js`:
  - a fila falsa com 3 itens aparece em Acompanhar → Fila; "Cancelar" pede confirmação e muda o status;
  - pausar loja grava `config/filaPausa`;
  - Enviadas filtra;
  - Públicos: 2 segmentos "Boas-vindas" → "Arrumar públicos" mostra 1 para arquivar, baixa o backup e grava `arq:true` (nada é apagado da nuvem falsa);
  - salvar público novo; nome repetido recusa;
  - sem `select`, 390/1440.
- [ ] Step 2–4: falha → implementar → verde + bateria.
- [ ] Step 5: commit "Teste: Acompanhar e Públicos".

### Task 6: tela de envio em Hoje, Clientes, Produtos e Promoções + inventário

**Files:**
- Modify: `cesta-teste/index.html`
- Test: `/home/claude/build/invtest.js`

**Interfaces:**
- Consumes: `telaEnvio`, as telas atuais.
- Produces:
  - Hoje: a lista do dia passa a ser `telaEnvio('hoje', …)`. Lembretes, alertas com "Pôr numa lista", Importar relatório, atalhos e "Fila de hoje +1" continuam acima da lista.
  - Clientes: os marcados e "Enviar" abrem `telaEnvio('cli')` com a mesma seleção. A tabela de clientes, os indicadores, a ordem, a ficha e a pausa continuam.
  - Produtos: "Enviar para quem compra" abre `telaEnvio('prod:'+chave)` (hoje é modal).
  - Promoção ("Abrir e enviar"): `telaEnvio('kit:'+id)`.
  - Conversas: o balão de resposta usa o mesmo revisor ao vivo e o mesmo selo (só visual; o envio continua por `enviarChat`).
- [ ] Step 1: escrever `invtest.js` com um bloco por linha da tabela "Inventário" do spec (`inv-hoje` … `inv-cv`). Cada bloco aciona cada função listada naquela linha e confere o efeito. Exemplos: `lembok` marca feito; `rord` inverte a ordem; `pmnovo` pede confirmação; `lsrenom` muda o nome; `cvsairc` marca SAIR.
- [ ] Step 2: rodar → falha onde ainda falta ligar.
- [ ] Step 3: ligar o que faltar até todos os blocos passarem.
- [ ] Step 4: `invtest` `ERRS []` + bateria + `m5t.js` (7771 sem violações) + `pente511.js` (0).
- [ ] Step 5: commit "Teste: tela de envio em todas as abas e inventário verde".

### Task 7: conferência, simulação real, revisão e produção

- [ ] Simulação com os dados reais (`simloja.js`, só leitura):
  - por loja, a contagem de cada cartão de Para enviar hoje;
  - 0 cliente de outra loja;
  - 0 cliente em dois cartões;
  - "não compram dia a dia 21–31" com contagem plausível e uma amostra de 10 nomes conferidos contra a última compra.
- [ ] Fotos de antes e depois em 390 e 1440 px: Para enviar hoje, tela de envio (com balão editado), Criar passo 3, Acompanhar, Públicos, Hoje, Clientes. `scrollWidth` ok em todas as abas.
- [ ] Revisão independente da branch inteira contra o spec e a v5.11.4. Corrigir tudo o que for grave ou importante.
- [ ] Promover para `cesta/`: script e CSS idênticos, `versao:'5.12.0'`, seção v5.12.0 no CLAUDE.md, commit "Produção: v5.12.0 — …", push, `gh run list -L 1`.
- [ ] Rodar "Arrumar públicos" só depois de o Marcelo ver a lista do que será arquivado.
