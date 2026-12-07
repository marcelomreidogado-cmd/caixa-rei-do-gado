# HANDOFF: Cesta Rei do Gado (06/12/2026, 23h55)

## 1. Objetivo
- A **Cesta** (`cesta/index.html`) é o CRM do açougue Rei do Gado (lojas Coronel, Correas e Bingen). Ela importa as vendas (PDF da Alterdata), monta a cesta de cada cliente e manda mensagens de WhatsApp pela Uazapi (fila, envio automático diário, campanhas e promoções). Uma IA (Haiku, via Google Apps Script) escreve o texto das mensagens.
- O trabalho atual é fazer as mensagens seguirem **os números reais** de resposta e compra, nas 3 linhas (Dia a dia, Churrasco e Hambúrguer), e não mandar mais mensagens que não vendem.
- Fica pronto quando:
  - o automático sai todo dia com a regra nova;
  - o Painel mostra a resposta e a compra subindo (a meta é passar dos 21%/15% de resposta/compra do lote antigo e chegar perto dos 39%/34% de quando a mensagem sai no dia do cliente);
  - nenhuma mensagem oferece "separar", conta dias ou cobra sumiço.

## 2. Estado atual

### Feito e publicado (versão 5.20.0)
- **Commits:** `7bdf6c8` (produção) e `f441d52` (CLAUDE.md), na `main`, já com push. O GitHub Pages publica sozinho.
- **Arquivos:** `cesta/index.html` é a produção e `cesta-teste/index.html` é o teste. Os dois têm o mesmo script e só diferem no cabeçalho de teste (13 linhas de diff).
- **Hora certa** (`diaCliLinha`, `DIAS_LINHA_PADRAO`, `DC_OBJ`), aplicada dentro de `cestaDaLinha0`:
  - Repor, trazer de volta, apresentar e boas-vindas saem só no dia em que o cliente costuma comprar: 3 ou mais dias de compra e pelo menos 50% num mesmo dia da semana. Domingo conta como sábado, segunda nunca, e churrasco só de quarta a sábado.
  - Sem padrão: dia a dia e hambúrguer de rotina na terça, quinta, sexta e sábado; churrasco na sexta e no sábado.
- **Bancos de frases** (`SGL_BANCO`):
  - Estilo convite. Repor `r40–r49`, voltar `v40–v47`, `repor_churrasco` `q1–q8` e `voltar_churrasco` `w1–w6`, escolhidos por `sglBancoChave`.
  - `{os_p}` = até 2 produtos com artigo; `{p}` = sem artigo, para "Bora de {p}".
  - `RD_SUMICO` barra "tempinho", "faz tempo", "sentimos falta" etc.
- **Mensagem do dia** (`msgDoDia`, `msgDiasCitados`, `msgDiaLimpo`):
  - Texto que fala "hoje" ou dia da semana leva `diaSo` = dia de saída na fila.
  - Texto que cita outro dia da semana não entra num lote que sai em outro dia; o motivo aparece como "fala de quinta e sairia sexta (prepare no dia)".
- **IA:**
  - O brief tem `diaHabitual`, `hojeEhODia`, `diaHojeNome` e `exemplos` (`rdExemplos`, tirado de `vozBase`, limpo e filtrado).
  - `rdProdutos`: repor e voltar levam 2 produtos (a 2ª carne ou o acompanhamento).
  - O script `funcoes-nuvem/apps-script/Codigo.gs` foi **publicado** em 06/12 às 17h18 como "Versão 7" (numeração do Google) na mesma implementação `AKfycbxsPm…`. O conteúdo é idêntico ao do repositório (sha1 `cbad6122…`).
- **Reconquista (90+ dias):** só para quem comprou 3 vezes ou mais (`RQ_MIN_COMPRAS` em `rqToque`).
- **Automático:**
  - Dia a dia de terça a sábado; Hambúrguer só na sexta e no sábado (`aeLinhasDia`, `AE_HB_DIAS`).
  - Monta das 10h às 14h (`AE_HORA_MIN=10`, `AE_ULTIMA_H=14`).
  - A configuração nova é salva em `config/autoEnvio.lojas20` + `v520:1`, com `lojas` e `ativas` vazios, para que um computador com versão antiga não monte nada.

### Pendente (não é código; depende do Marcelo)
- **O envio automático está DESLIGADO.**
  - Em produção, `config/autoEnvio.v` está assim: período `inicio 2026-12-01`, `fim 2026-12-05` (já vencido), lojas em `ativas` (formato antigo), `max:40`.
  - Tentei gravar o formato novo direto no banco e a permissão foi negada.
  - **O Marcelo precisa** ir em Ajustes → Regras de envio, ligar as 3 lojas com um período (sugestão: de 08/12 a 31/12) e salvar. O código novo salva no formato `lojas20`.
- **F5 em todos os computadores das lojas**, para carregarem a 5.20.0. O Painel mostra quem está com versão antiga (`computadores/*/versao`).

### Próximo passo da nova sessão
1. Confirmar com o Marcelo se ele religou o automático. Para conferir só lendo: `cesta_rei_do_gado/config/autoEnvio` deve ter `v520:1` e `lojas20` preenchido.
2. A partir de terça, 08/12, ler os resultados reais e comparar com os números de antes (seção 4):
   - `contatos`, `fila_feita/{LOJA}/{dia}`;
   - Painel → "O que está funcionando" e "IA × fixo".

## 3. Erros (o que não repetir)
- **Mensagem com "hoje" ou nome de dia num lote que sai outro dia.** Era o achado grave da revisão. Já está corrigido, mas qualquer frase nova com `{Dia}`/"hoje" depende de `msgDoDia` e do `diaSo` em `loteUazapi`.
- **"de {os_p}" vira "de o patinho".** No banco, use `{os_p}` só depois de "Que tal", "com", "combina com" ou "pro". Depois de "de" ou "Bora de", use `{p}`.
- **Bloqueio de palavras da IA (`RD_COND`).** Ele barra nome de dia da semana, "fim de semana", "garantir", "casa" (menos no convite) e "bom dia" (porque `RD_SAUD` pega). Frase de banco com essas palavras cai no texto de reserva. Só o dia de hoje é liberado (`rdRegrasCorpo`).
- **Segunda-feira:** as lojas fecham. A Correas e a Bingen venderam em 2 das 49 segundas, a Coronel em 12. Nunca mandar mensagem nem tratar segunda como dia de compra.
- **Haiku 5.5:**
  - recusa `temperature` (erro 400);
  - "pensa" por padrão e gasta os tokens.
  - Sempre usar `thinking:{type:'disabled'}` e não mandar `temperature`.
- **Apps Script:**
  - Publicar sempre em Implementar → Gerir implementações → editar (lápis) → Versão: "Versão nova". Uma implementação nova muda o endereço e quebra a Cesta.
  - Para trocar o código pelo navegador funcionou assim: buscar o `Codigo.gs` no GitHub Pages (`https://marcelomreidogado-cmd.github.io/caixa-rei-do-gado/funcoes-nuvem/apps-script/Codigo.gs`), conferir o SHA-1 e fazer `monaco.editor.getModels()[…].pushEditOperations`, depois Guardar.
- **`eventos` no banco:** nunca gravar à mão com chave fora do formato `chaveTempo()`. Isso trava o canal ao vivo dos computadores.
- **Escrever direto no banco de produção** (configuração, fila) costuma ser **negado** pela permissão. Peça ao Marcelo para fazer pela tela, ou peça autorização explícita.
- **Simulação do automático:** `aeCartoes` exige celular válido. Os dados reais de vendas (`linhas.json`) não têm telefone, então a simulação põe um celular falso em cada cliente.
- **Bugs/limitações abertos:**
  - (I2) Campanha criada ou agendada para outro dia usa o público de hoje, e a porta confere o dia de saída. Quem tem dia próprio fica de fora. Falta montar "campanha para o dia X".
  - O hambúrguer com dia próprio na terça, quarta ou quinta nunca é alcançado pelo automático, que só manda hambúrguer na sexta e no sábado.
  - O login antigo `caixa` ficou sem acesso depois do fechamento do cadastro (decisão do Marcelo).
  - O CLAUDE.md tem 381 linhas e o aviso pede ≤ 100 [VERIFICAR se o Marcelo quer enxugar].

## 4. Acertos (o que manter)
- **Números reais que guiam as decisões** (vendas de jan a 06/12, 88.815 linhas; 5.143 envios desde novembro, com resposta e compra em 7 dias):
  - equipe escrevendo pelo celular: 42%/28%; lote da Cesta: 21%/15%;
  - no dia em que o cliente costuma comprar: 39%/34%; em outro dia: 26%/23%;
  - estilo convite: 28%/24%; sem convite: 20%/13%; "faz um tempinho"/"sentimos falta": 17%/11%;
  - 2 produtos: 19% de compra; 1 produto: 12%;
  - das 12h às 14h: 31%/24%; depois das 18h: 24%/17%;
  - quarta: 14% de compra, com o maior volume;
  - 4 a 29 dias sem comprar: cerca de 30% compram; 90+ dias: 6%;
  - "separar" sozinho não mudava nada (21% com e sem);
  - churrasco: 76% das vendas de sexta a domingo; hambúrguer: 55% na sexta e no sábado.
- **Regras do Marcelo, que não se rediscutem:**
  - Mensagem automática **nunca** oferece separar/reservar e **nunca** conta dias (`autoProibido`).
  - Espera de 7 dias depois de qualquer compra; promoção espera 3.
  - Hambúrguer de vontade = convite para hoje. Só o de patinho e o de frango são rotina. Burger do Rei fica fora.
  - Nada de fresco/fresquinho e nada de "chegou" no automático.
  - Limite de 150 mensagens por dia por loja; amostra do automático de 40 por loja.
  - Horário de envio: segunda a sábado, das 9h às 19h. Domingo não envia.
- **Padrões de trabalho que funcionaram:**
  - Mudar primeiro em `cesta-teste/index.html`, rodar `node --check` no script extraído e simular com dados reais.
  - Revisão independente com um agente só de leitura (é obrigatória e achou o problema grave).
  - Depois disso, promover copiando o teste para `cesta/` e trocando só o cabeçalho (sem o bloco `AMB_TESTE` e sem "[TESTE]" no título).
  - Ganchos de teste novos entram em `window.__t` e também na lista de exclusão de produção (procure `if(!window.AMB_TESTE){ try{ delete window.__irTab; [`).
  - Uma regra só: tudo passa por `cestaDaLinha` + `podeSair` + revisor. Nunca criar filtro paralelo.
- **Preferências do Marcelo:**
  - Responder em português do Brasil, simples e sem terminal. Ele usa Mac.
  - Acumular as melhorias no teste e publicar tudo de uma vez quando estiver testado, sem pedir confirmação de novo.
  - Usar os dados para decidir, analisar por conta própria e agir. Ele se irrita quando os números existem e não são usados.
  - O que depende de dado tem de se ajustar sozinho.
  - Mudança visual vale para todas as abas.
  - Sempre entregar 100% funcionando, para não ter retrabalho.

## 5. Arquivos e comandos

### No repositório `/home/claude/caixa-rei-do-gado`
- `cesta-teste/index.html` / `cesta/index.html`: a Cesta (cerca de 2,9 MB). Edite com buscas pontuais (`grep -n`), nunca leia inteira.
- `funcoes-nuvem/apps-script/Codigo.gs`: script da IA e da leitura na nuvem (ações `redigir`, `criarUsuario`, `fecharCadastro`, `testarIA`).
- `CLAUDE.md`: histórico de todas as versões e regras. A seção **v5.20.0** descreve o estado atual.
- `docs/superpowers/specs/2026-12-06-redator-ia-design.md`: desenho do redator com IA.

### Fora do repositório, em `/home/claude` [VERIFICAR se existem na nova sessão; somem se a máquina for trocada]
- `/home/claude/hamb/linhas.json`: vendas reais.
- `/home/claude/real/contatos.json`: envios reais.
- `/home/claude/hamb/linhas_an.py` e `msg_an.py`: as análises.
- `/home/claude/redator/harness.js`: abre a Cesta com Firebase falso.
- Testes: `/home/claude/redator/teste.js` (83), `/home/claude/painel/teste.js` (109), `/home/claude/redator/gs/gs_test.js` (13), `gs_cad.js` (27), `/home/claude/separar/sweep3.js`, `/home/claude/hamb/simhb.js`.
- `/home/claude/v520/sim.js`: simulação real por dia.
- `/home/claude/hamb/antes520.html`: cópia da versão anterior.

### Comandos
```bash
# sintaxe do script da Cesta
cd /home/claude/caixa-rei-do-gado && python3 -c "import re;s=open('cesta-teste/index.html',encoding='utf-8').read();open('/tmp/app.js','w').write(max(re.findall(r'<script>([\s\S]*?)</script>',s),key=len))" && node --check /tmp/app.js
# sintaxe do Apps Script
cp funcoes-nuvem/apps-script/Codigo.gs /tmp/C.js && node --check /tmp/C.js
# testes (esperado: 83 ok / 109 ok)
cd /home/claude/redator && node teste.js | grep -c '^ok'
cd /home/claude/painel && node teste.js | grep -c '^ok'
cd /home/claude/redator/gs && node gs_test.js && node gs_cad.js
# simulação com dados reais num dia (cartões, exemplos, automático 3 lojas)
cd /home/claude/v520 && node sim.js 2026-12-11 > sim.txt
```

### Banco (só leitura sem autorização)
- Banco: `https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com`, nó `cesta_rei_do_gado/…`.
- Nós úteis: `config/autoEnvio`, `fila/{LOJA}`, `fila_feita/{LOJA}/{AAAA-MM-DD}`, `contatos`, `redacao/{dia}`, `computadores`.
