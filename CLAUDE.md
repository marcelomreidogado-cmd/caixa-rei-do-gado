# Caixa Rei do Gado — guia do projeto

Caixa diário e controle de PIX das lojas do açougue Rei do Gado (Bingen, Corrêas, Coronel), mais a **Cesta**, que é o CRM principal do Rei do Gado (clientes, mensagens pela Uazapi, campanhas, promoções e kits). O CRM antigo, feito no ChatGPT, foi desligado.

## Publicação
- GitHub Pages da branch `main` (https://marcelomreidogado-cmd.github.io/caixa-rei-do-gado/). Push na `main` publica sozinho.
- **Regra do Marcelo (30/11/2026) — Caixa: melhorias vão para o TESTE; a oficial sobe uma vez só.** Não publicar cada melhoria na versão oficial (gasta leituras/gravações no Firebase).
  - `teste/index.html` = versão de TESTE do Caixa (https://marcelomreidogado-cmd.github.io/caixa-rei-do-gado/teste/). Todas as melhorias do dia vão só para ela. Ela abre com um **Firebase falso** (bloco "VERSÃO DE TESTE" logo depois dos scripts do SDK): dados fictícios guardados no navegador (`localStorage['caixa_teste_dados_v1']`), entra com qualquer usuário e senha, faixa roxa no topo com "zerar dados de teste". Não lê nem grava nada no Firebase de verdade.
  - `index.html` (raiz) = versão OFICIAL. Só muda quando o Marcelo fechar o pacote ("pode subir", "fecha o pacote", "terminamos por hoje"): copiar `teste/index.html` por cima de `index.html` num commit só ("Pacote de melhorias <data>"), sem pedir confirmação. O bloco de teste fica inativo fora da pasta `/teste/` (e de `?demo` em localhost), então os dois arquivos são idênticos.
  - Exceção: erro que trava o uso da oficial pode ser corrigido direto no `index.html` (e repetido no `teste/index.html`).
  - A Cesta já seguia o mesmo modelo com `cesta-teste/` → `cesta/`.

## Arquivos
- `index.html` — Caixa (~80 KB). Abas: Caixa Diário, PIX Loja, PIX Restaurante (`switchTab`). Login com Firebase Auth: a tela pede **usuário** e senha (`emailDeUsuario`: `caixa` → `caixa@reidogado.com.br`; e-mail completo também é aceito).
  - **Caixa v3 (29/11/2026, pedido do Marcelo):**
    - Valores: todos os campos de dinheiro são texto com teclado decimal e passam por `sf`/`parseNum`; `1.500` = 1500 (antes virava 1,50), `1.500,50`, `150,5` e `1.500+800` também. Ao editar, o formulário mostra `1.500,00` (`numBR`).
    - Leitura ao vivo: `fbListen` usa `ref.on('value')` (devolve a função que desliga; `clearAll` chama). Antes baixava a loja inteira a cada 5 s. `vigiarConexao` (`.info/connected`) mostra "Sem internet" no topo.
    - Lixeira: excluir grava antes uma cópia em `caixa_lixeira/{caixa_loja|pix_loja_loja|pix_rest_loja}/{ms}_{id}` = `{path,dados,por,em}` e só então apaga; botão ♻️ Lixeira em cada aba lista e restaura (não restaura por cima de um lançamento que já existe).
    - Autoria: `por`/`em` na criação, `alt_por`/`alt_em` na edição, `baixa_por`/`baixa_em` na baixa do PIX (`usuarioAtual` = nome antes de @reidogado.com.br). Aparece na dica da linha e nos cartões do celular (`quemTxt`).
    - Dia repetido: salvar um 2º lançamento na mesma data e loja pede confirmação.
    - Fechamento continua `dinheiro − retirada de troco − retirada de dinheiro` (decisão do Marcelo: a abertura de ~R$ 300 não entra). O formulário mostra só como informação "Na gaveta com o troco inicial" = abertura + fechamento (`f-gaveta`, não é gravado).
    - Visão Geral: cada loja mostra "Último lançamento" (vermelho se for de antes de ontem ou se não houver).
    - Mensagens de erro sem termos técnicos (`firebaseErrorMessage`; o detalhe vai para o console). Chart.js removido (não era usado).
    - Teste: `/home/claude/build/caixatest2.js` (Firebase falso em memória com `on/off`, 390 e 1440 px), 56 conferências.
- `importar.html` — desativado em 29/11/2026 (a importação de jan–mai/2026 já foi feita; a versão antiga gravava sem login e por cima). Só mostra um aviso e o link para o Caixa.
- `cesta/index.html` — Cesta de Produtos por Cliente (**produção**, arquivo grande porque pdf.js 3.11 e SheetJS 0.18.5 vão embutidos). Ver `cesta/README.md`.
- `cesta-teste/index.html` — cópia de **teste** da cesta. Toda mudança na cesta entra primeiro aqui (commits "Teste: …") e só depois é promovida para `cesta/` (commit "Produção: …").

## Arquitetura
- Sem build. Firebase compat 10.12.5 (auth + **Realtime Database**).
- **Caixa:** Firebase projeto `motoboy-ddefa` ("Caixa e Folha Rei do Gado", o mesmo do RH e do Compras). Caixa grava em `caixa/{loja}`, `pix_loja/{loja}`, `pix_rest/{loja}` e `caixa_lixeira/…` pelo SDK compat (escuta ao vivo).
- **Cesta (desde a v5.13, 02/12/2026):** projeto próprio **`rei-do-gado-catalogo-2026`** (nome "Cesta Rei do Gado"; era o projeto vazio do catálogo), banco `https://rei-do-gado-catalogo-2026-default-rtdb.firebaseio.com`, nó `cesta_rei_do_gado/…` via REST (sem SDK), chave de login `AUTH_KEY` do app web desse projeto. Regras: leitura/gravação só com login `@reidogado.com.br` (`auth.token.email.endsWith('@reidogado.com.br')`); login anônimo desligado. Logins: `marcelo` (adm), `coronel`, `correas`, `bingen` (papel loja em `usuarios/{nome}`). O `cesta_rei_do_gado` antigo no `motoboy-ddefa` ficou intacto como cópia de segurança (não é mais lido nem gravado). Cópia feita pela página `cesta/migrar.html` (entra nos dois projetos com o mesmo login e copia parte por parte, com conferência).
- A cesta **não publica mais nada para o CRM antigo** (desde a v4, de 14/11/2026). Os nós `crm`, `crm_tel`, `crm_meta` e `crm_hash` são legado: a versão nova os arquiva **sozinha** em `arquivo_crm_antigo/AAAA-MM-DD_HHhMM` (40 s após abrir e a cada 20 min) e só depois os apaga, porque abas antigas não recarregadas ainda gravam neles. Em Ajustes há "Conferir agora". O computador informa a versão (campo `versao`, valor de `VERSAO_CESTA`) em `computadores`.
- Nós da cesta: `imports_meta`, `imports_linhas`, `imports_cli`, `vinculos`, `config` (inclui `regrasContato`, `metaDiaria`, `metaCadastro` e `mesclas`), `avulsos`, `nao_conversa`, `reclam`, `contatos`, `contatos_ult`, `hist`, `seg`, `camp`, `lemb`, `kit_img`, `computadores`, `rev`. O teste usa `cesta_rei_do_gado/teste/…`.
- Única fonte de dados: PDF "Relatório de Produtos Vendidos por Cliente/Vendedor" (Alterdata), importado pelas lojas. Extrato de Produtos e Curva ABC não são mais usados.
- **Conexão com a Uazapi (v4.2):** canal ao vivo `GET /sse?token=…&events=messages,connection` por loja (`rtLigar`); com ele aberto a leitura por varredura cai de 45 s para 3 min. Vigia a cada 2 min (`checarNumeros` → `vigiarConexao`): aviso vermelho no topo, motivo (`lastDisconnectReason`), `POST /instance/reset` sozinho (no máx. 1 a cada 10 min, só se ainda logado) e botão Reconectar com QR code/código (`POST /instance/connect`). Quedas vão para `computadores/{pc}/quedas`.
- **Ao vivo entre computadores (v4.3):** cada gravação de conversa (`hist/K`) ou de registros (`contatos`) cria um aviso em `eventos/{chaveTempo}` = `{t:'hist'|'contatos'|'fila', K|ids|loja, pc}`. Todos os computadores ouvem `eventos` pelo canal de streaming do Firebase (`EventSource` em `eventos.json?orderBy="$key"&startAt=…`) e buscam só o que mudou (`tratarEvento`). Com o canal aberto, a sincronização completa roda a cada 2 min em vez de 30 s. Eventos com mais de 2 dias são apagados uma vez por dia.
- **Motor de envio (v4.3):** todo envio em lote e todo envio de cliente de outra loja entra em `fila/{LOJA}/{id}` (`loteUazapi` agora só enfileira, com a mensagem já pronta e assinada). Só o computador com o envio da loja ligado (`uazInst`) consome a fila (`processarFila`, a cada 20 s e na hora pelo aviso `fila`). Cada mensagem é pega por um computador só (PUT com `if-match`/ETag). Concluídas vão para `fila_feita/{LOJA}/{AAAA-MM-DD}/{id}` com `st` = enviado, pulado, falhou, verificar, cancelado ou expirado (24 h). Em dúvida (5xx ou interrompida), fica "verificar" e não é reenviada sozinha. Tela: Campanhas → Acompanhar → Fila. `config/filaPausa` pausa a fila de uma loja.
- **Trava (v4.3):** WhatsApp da loja desconectado (`RT.estado[loja]==='caiu'`) = `uazEnviar`/`uazEnviarMidia` recusam e a fila para; continua sozinha quando reconecta.
- **Login (v4.4–4.5):** a cesta pede **só nome de usuário e senha** (regra do Marcelo para todo login). O nome vira `{nome}@reidogado.com.br` no Firebase Auth (`emailDeUsuario`; `caixa` = `caixa@reidogado.com.br`, o mesmo do Caixa). Usuários novos e troca da própria senha ficam em Ajustes → Conta (`criarUsuario` = `accounts:signUp`, `trocarMinhaSenha` = `accounts:update`). Não há "esqueci a senha" por e-mail (o domínio é interno). A cesta abre só depois do login (`prepararLogin`). O token vai em toda chamada (`fbUrl` → `?auth=`), é renovado sozinho (`renovarToken`, refresh token em `localStorage['cesta_auth']`; senha nunca é guardada). Administrador (ou legado sem administrador) pode tudo; criar campanha pergunta a loja (Coronel, Correas, Bingen ou Todas; a do topo vem marcada) e a campanha vale pela loja dela (`cp.loja`: público em `publicoCamp`, envio pela fila dessa loja), não pela loja escolhida no computador; o editor tem "Loja da campanha" para trocar. Envio em lote sem loja no topo pergunta a loja (`escolherLoja`). Preparando para outra loja, a assinatura é o 1º atendente cadastrado dela, sem perguntar (`atendPendente` só pergunta no computador da própria loja). `computadores/{pc}/usuario` mostra quem entrou em cada computador. Os testes automáticos pulam a tela com `localStorage['cesta_sem_login']='1'`.
- **Permissões (v4.9):** `usuarios/{nome}` = `{papel:'adm'|'loja', loja}` (`meuPapel`, `restrito`, `minhaLoja`, `podeLoja`). Administrador: todas as lojas e cria/edita usuários em Ajustes → Conta. Usuário de loja: barra de lojas só com a dele, campanha sem pergunta e presa na loja (`#campLoja` travado), lista de campanhas só da loja, lote/fila só da loja, sem envio para cliente de outra loja, mensagens prontas só da loja. Login **sem cadastro** (ex.: `caixa`) fica preso à loja cujo WhatsApp envia no computador (`lojaDoComputador`). Enquanto não houver nenhum `adm`, tudo funciona como antes (`legado`) e Ajustes → Conta mostra "Criar o administrador" (não aceita `caixa`).
- **Índice das conversas (v4.9):** `conv/{K~LOJA}` = `{K,l,u,ud,ut,uc,ul,ad,rp:{em,s},li:{em,por}}` — uma conversa por cliente **e por WhatsApp de loja** (a loja é a da mensagem, não a do cadastro). `histAdd` → `cvRegistrar` → PATCH por campo + `eventos` t:'conv'; `carregarHist` alimenta o índice local (`cvLocal`); todos os computadores carregam `conv` ao abrir e a cada 10 min. Montagem inicial a partir de todo o `hist` (+ registros) uma vez só (`cvMontar`, trava em `conv_meta.lock`, pronto em `conv_meta.v=1`). Estados (`cvEstado`): aguardando = cliente escreveu por último nos últimos 7 dias (`CV_DIAS`) e não é agradecimento/ok/emoji (`encerraConversa`); não lida = nenhum login **da loja** abriu (`cvMarcarLido`; administrador abrindo não conta); respondida hoje + tempo de resposta (`rp`). Conversas: KPIs Aguardando/Não lidas/Respondidas hoje, chat só com as mensagens daquela loja, resposta sai pelo WhatsApp da loja da conversa; administrador em "Todas as lojas" vê o **Controle das lojas** (`blocoControleLojas`).
- **Regras do Realtime Database (fechadas em 18/11/2026, 21h20):** `{"rules":{".read":"auth != null",".write":"auth != null"}}` — vale para tudo, inclusive `cesta_rei_do_gado` (a exceção aberta foi removida). Sem login a cesta não lê nem grava. Regra anterior (para voltar, se precisar): a mesma raiz + `"cesta_rei_do_gado":{".read":true,".write":true}`.
- **Pausa por cliente (v4.5):** decisão da loja, em `vinculos/{nk}.pausa = {ate:'AAAA-MM-DD' ou '9999-12-31', por, em, motivo}`. `pausado(c)` entra em `elegivel` (nada de automático, lote, campanha nem promoção) e na fila (`pulado`). Botão "Pausar" na coluna Pausa de Clientes e nas ações de Recompra/Reconquista/Sugestões (`celPausa`, `acoesMsg`). Mudança em `vinculos` avisa os outros computadores (`eventos` t:'vinc').
- **Conversa ao vivo (v4.6):** a mensagem que chega pelo canal ao vivo da Uazapi entra na conversa na hora (`rtMensagem`, usa o próprio conteúdo do evento; sem esperar a varredura) e vai para os outros computadores por `eventos`. A varredura (`radarRespostas`) continua em seguida para ligar a resposta ao envio e pegar SAIR; evento que chega com a varredura rodando não se perde (`RESP.radarDe`). Em Conversas, a faixa `#cvVivo` (`barraVivo`) mostra ao vivo/reconectando e tem "⟳ Atualizar agora" (`cvAtualizar`). **v4.7:** `rtExtrair` lê os dois formatos de evento (envelope de webhook `{EventType,message,chat}` e `{type,data}`); evento sem conteúdo busca só aquela conversa (`rtBuscarChat`, `/message/find` limit 10). A varredura roda a cada 45 s (20 s na aba Conversas) mesmo com o canal ao vivo aberto. Diagnóstico do formato que chega em `computadores/{pc}/sse` (só nomes dos campos, sem texto). Computador sem nome grava como `sem nome {LOJA} {id}` (id em `localStorage['cesta_pcid']`). Áudio que a Uazapi não tem mais (404) é marcado e sai da fila de transcrição (`audioIndisponivel`).
- **Mensagens prontas (v4.8):** `config/msgProntas` = `[{id,titulo,texto,loja('' = todas),img,por,em}]`, foto opcional em `kit_img/mp_{id}` (mesmo esquema dos kits: `salvarKitImg`/`mpBuscarImg`). Aparecem como atalhos na conversa (`mpChips`; `{nome}`, `{loja}`, `{atendente}` trocados em `mpTexto`); com foto, a conversa mostra "Vai com a foto" (`S.cvAnexo`) e envia por `uazEnviarMidia`. Gerenciar em "＋ Prontas" na conversa ou Ajustes → Mensagens prontas (`abrirProntas`). Salvar avisa os outros computadores (`eventos` t:'vinc').
- **Filtros que se somam:** em Clientes os números (`kf.cli`) e a família (`kf.cliP`) são independentes; em Produtos, `kf.prod` e `kf.prodP`.
- WhatsApp pela Uazapi (uma instância e um token por loja, `localStorage['cesta_uazapi']`). No teste, os envios são simulados.
- IA externa só no texto das mensagens (redator, pelo Google Apps Script; liga por loja). Público, travas, ciclos e escolha de produto rodam em JavaScript no navegador.
- Arquivos da cesta são enormes: editar com buscas pontuais, nunca ler o arquivo inteiro. Não existe fonte separada (os antigos `app3.js` e `build3.py` não estão no repositório): o script da aplicação é o bloco `<script>` que começa com `CESTA DE PRODUTOS POR CLIENTE`, e ele deve ser **idêntico** em `cesta/` e `cesta-teste/` depois de promovido.

## Regras de negócio do motor de mensagens (inegociáveis — definidas pelo Marcelo em 19/11/2026)
Valem para Hoje, Sugestões, Recompra, Reconquista, Campanhas (inclusive Boas-vindas), lote e fila. Toda regra de bloqueio, cálculo de dias e escolha de público é **código determinístico**, aplicado **antes** de qualquer sugestão aparecer na tela. Nada disso fica em prompt.

1. **Perfil vivo do cliente** (um resumo compacto, atualizado a cada compra importada, mensagem ou áudio transcrito; o motor lê o perfil, não o histórico bruto):
   - `estagio`: `NUNCA_COMPROU` | `PRIMEIRA_COMPRA` | `RECOMPRA_CICLO` | `EXPANSAO_CESTA`
   - `ultima_compra_data`, `ultima_cesta` (cortes da última compra)
   - `produtos_recusados` (tirados das mensagens e dos áudios transcritos: "não quero", "não gosto", "não como", "prefiro outro"…)
   - `historico_produtos`: `{corte: {ultima_compra, ciclo_dias}}`
   - `preferencias` (resumo curto: carne magra, compra na sexta…) e `tom_preferido`
2. **Elegibilidade (filtro antes de exibir):**
   - **Ciclo do produto:** se `hoje − ultima_compra < ciclo_dias` daquele corte (padrão 7 dias para item semanal), o corte está **bloqueado**; só volta na data de reposição. Nunca oferecer o que o cliente comprou há 4 dias.
   - **Recusa:** corte em `produtos_recusados` é proibido em qualquer sugestão automática.
   - **Lista limpa:** cliente sem motivo válido para receber contato hoje **não aparece** em Hoje nem na lista de Campanhas. A loja continua podendo abrir o cliente em Conversas e mandar mensagem 1 a 1.
   - **Promoção** (`tipo == PROMOCAO`): libera para todos, bloqueando só quem comprou aquele mesmo produto hoje ou ontem (≤ 1 dia). As travas que já existem continuam: SAIR, pausa, só promo, 1 mensagem comum a cada 7 dias, 3 dias após compra.
3. **Jornada com mensagem pronta (sem escrita manual)**, pelo `estagio` + perfil:
   - `NUNCA_COMPROU`: boas-vindas com um item de entrada.
   - `PRIMEIRA_COMPRA` (D+1 a D+3): pós-venda perguntando o que achou dos itens exatos da `ultima_cesta` e convidando a provar outros cortes.
   - `RECOMPRA_CICLO`: lembrete na janela certa dos cortes habituais.
   - `EXPANSAO_CESTA`: corte complementar que nunca comprou, respeitando preferências e recusas.
4. **Conversas e áudios:** chegou mensagem ou áudio → transcrever → extrair fatos para o perfil (recusas, preferências, feedback) → sugerir resposta usando só o perfil + catálogo/promoções ativas.

### Como isso se encaixa na arquitetura real (não confundir)
- **Hoje** a cesta é página estática + **Realtime Database** (não Firestore) e **sem Cloud Functions**; a IA externa só escreve o texto das mensagens (redator, v5.18.0). O motor que decide quem recebe e o que oferecer é JavaScript determinístico no navegador (`ofertaHoje` → `montarSug`/`sugestoes`, `estadoContato`, `elegivel`, `situacaoV5`, `bib4`, aprendizado em `aprenderMensagensEquipe`/`lerLinguagem`). As regras ficam aqui e no código, não em prompts.
- **Arquitetura DECIDIDA pelo Marcelo (19/11/2026, regra):** o motor fica **no próprio código da cesta** e o perfil é gravado na nuvem (`perfil/{K}` no Realtime Database), para todos os computadores verem o mesmo. Sem Cloud Functions, sem servidor, sem custo. Toda mudança **só acrescenta**: nada que já funciona é retirado, e nada pode deixar a cesta mais lenta (cálculos com cache por cliente e por dia).
- **Regra de código:** uma única função de trava, usada por Hoje, Sugestões, Recompra, Reconquista, Campanhas, lote e fila. É proibido criar outro filtro paralelo.
- **Agente novo (v5.24) e envio pela nuvem (v5.25): ligados e continuam ligados nas 3 lojas — decisão do Marcelo em 23/12/2026** (vale no lugar do "só no teste" dito antes no mesmo dia). Não desligar nem preparar desligamento sem ele pedir. Cada loja liga pela nuvem (`config/redator.v2.lojas`, `envio_nuvem/cfg`).
- **Aplicativo no computador (14/12/2026, pedido do Marcelo):** Caixa (`app/`, azul) e Cesta (`cesta/app/`, verde) têm manifesto e ícones; instalam pelo Chrome (ícone na barra de endereço) ou Safari (Adicionar ao Dock). **Sem service worker:** o app abre sempre a versão publicada (atualizou o site, atualizou o app). O link do manifesto no Caixa usa caminho absoluto (`/caixa-rei-do-gado/app/…`) para `index.html` e `teste/index.html` continuarem iguais. A `cesta-teste` não tem manifesto (não é para instalar). Conferido: 0 erros de instalação no Chromium.

### O que vale hoje na Cesta (conferido no código da 5.25.7 em 23/12/2026)
O porquê e os detalhes de cada versão estão em `docs/historico-versoes-cesta.md` (procurar com grep pela versão ou pela função; não ler inteiro). Se o histórico disser outra coisa, vale o que está aqui.

**Quem pode receber**
- Porta única `podeSair` + `travaCorte`, em todas as telas, no lote e na fila. Proibido criar filtro paralelo.
- Espera depois de compra: **7 dias** para mensagem comum (`REGRAS_PADRAO.diasPosCompra`) e **3 dias só para promoção** (`PROMO_POS_COMPRA`). Pós-venda sai de D+1 a D+3.
- 1 mensagem comum a cada 7 dias por cliente. Ritmo do corte: mediana do cliente com 2+ compras; com 1 compra, o ritmo da loja (`cicloLoja`); teto 30 dias.
- SAIR, pausa, "só promoções", reclamação aberta e recusa do corte bloqueiam. `naoRecebeAuto` pausa pelo nome (parentes, churrasqueiros, restaurantes, Fini, lojas, empresas); "Retomar" na ficha vence.
- Funcionários, WhatsApps das lojas e grupos ficam fora de conversa, histórico e aprendizado (`ncBloq`, `nao_conversa`). Número sem cadastro vira contato (`avulso`): só conversa, nunca entra no motor.

**Quando e quanto**
- Janela de envio: segunda a sábado, 9h às 19h (`JANELA`).
- Limite: **150 por dia por loja** (`TETO_FIXO`), contando as conversas começadas pelo celular (`fila_cont` + `fila_cont_ext`).
- Automático (`config/autoEnvio`): terça a sábado, quantidade por loja em `max` (60 desde 14/12), só depois do relatório de vendas do dia anterior (`aeDiaRelatorio`). Monta das 10h às 14h; com o envio pela nuvem ligado, monta a partir das 9h e sai às 9h30.
- Ordem do automático: pós-venda e Dia a dia·repor → Dia a dia·trazer de volta → Dia a dia·apresentar/boas-vindas → hambúrguer e churrasco. Sexta e sábado o hambúrguer tem 30 vagas próprias além das do dia a dia (`AE_HB_EXTRA`), dentro dos 150.
- Repor, voltar, apresentar e boas-vindas saem no dia em que o cliente costuma comprar (`diaCliLinha`). Sem dia certo: dia a dia de terça a sábado; churrasco sexta e sábado, e repor/voltar de churrasco só para quem tem dia certo.

**O que oferecer**
- Só pelo motor `cestaDaLinha(c,linha,…)`. Linhas: Dia a dia, Churrasco (**quarta a domingo**), Hambúrguer. Bebida, carvão e acessório nunca; acompanhamento só depois de carne (`papelOferta`).
- Hambúrguer: patinho e frango são rotina (lembrete). Os outros são **convite**, na sexta e no sábado ou no dia do cliente, a partir das **16h** (`HB_NOITE_H`), e nunca com hambúrguer comprado há menos de 10 dias.
- Reconquista (90+ dias): só quem comprou 3+ vezes; até 3 tentativas, com 20 dias entre elas; entrega grátis e 10% de desconto por 7 dias.
- Promoções (aba Kits → Promoções): mesma promoção 1 vez por edição para cada cliente e 1 promoção por dia.

**Como escrever**
- Mensagem automática nunca oferece separar/reservar, nunca conta dias, nunca cobra sumiço em repor/voltar/convite, nunca diz "fresco/fresquinho" nem anuncia chegada ("chegou", "recebemos"). "Acabamos de produzir nossos hambúrgueres" pode.
- Separar só na conversa, quando o cliente pede. "Do jeito que você gosta" e pergunta de preparo só para peça de carne.
- Texto que cita "hoje" ou dia da semana só sai naquele dia (`diaSo`). Preço só o do relatório; nunca inventar condição.
- Toda mensagem passa por `textoFinal`, revisor (`violacoesMsg`) e porteiro (`portaMsg`) na tela, na entrada da fila e na saída. Mesmo corpo no máx. 6 vezes ou 20% do lote, o que for maior; `ptFreio` para o lote com muitos erros graves.

**IA que escreve o texto**
- Apps Script (`funcoes-nuvem/apps-script/`, publicar nova versão **na mesma implementação**, senão o endereço muda). A IA escolhe as palavras; produto, preço e dia são do sistema (`agMarcas`/`agResolver`).
- Agente novo liga por loja (`config/redator.v2.lojas`). Com ele ligado, mensagem automática só sai com o texto da IA ou editada pela equipe (`agSemIA`).

**Fila e nuvem**
- Aprendizado das conversas e transcrição dos áudios são automáticos (5.26.1): `aprenderSozinho` a cada 15 min lê toda conversa com mensagem nova (recusas, preferências, tom), sem ninguém abrir; áudio de cliente vai para `audio_fila/{LOJA}` e o computador que envia o WhatsApp da loja transcreve sozinho com o Whisper (grátis, decisão do Marcelo em 25/12: nada de transcrição paga). Áudio que chega com todos os computadores da loja fechados espera a loja abrir a Cesta.
- Ids fixos evitam mensagem em dobro (`A_`, `M_`, `P_`, `D_`). Em dúvida, o item fica "verificar" e nunca é reenviado sozinho. A saída confere de novo o cliente (`filaClienteCerto`) e todas as regras (`filaConferir`).
- **Conversas sem Cesta aberta (v5.26):** toda mensagem do webhook (cliente ou loja pelo celular/WhatsApp Web) entra em `hist`/`conv` pelo próprio Google (`cvGravar_`), com o índice `tel_idx` que a Cesta publica. Não precisa WhatsApp Web aberto nas lojas. A Cesta aberta continua lendo `entrada/` para o resto (reclamação, perfil, limite).
- Envio pela nuvem (`dev/nuvem/`): um computador aberto aprova a fila de hoje e o Google envia 1 mensagem por minuto por loja; sem sinal do Google, o computador envia. Kit com foto e mensagem de outro dia saem pelo computador. Emergência: `desligarEnvioNuvem()` no Apps Script.
- Pedidos e oportunidades: nós `pedidos`, `oport`, `pd_mud`; fonte em `dev/venda/`.
- Reclamação: soluções permitidas = troca imediata; crédito se o cliente não quiser a troca; produto estragado = crédito ou devolução. Resposta em até 30 min. Respondida fecha sozinha em 3 dias ou se o cliente comprar; sem resposta continua aberta.
- Alertas vão por WhatsApp para o Marcelo (`alertas/`); a conferência diária do Google roda às 18h45 (`conferencia/{dia}`).

**Firebase: erros que já custaram caro**
- Plano grátis (10 GB por mês; passou, o banco desliga). **Nenhuma leitura periódica de nó inteiro**: ler só o que mudou (`rev_p`, `eventos`, `pd_mud`).
- PUT com `if-match` vai sem nenhum parâmetro além de `auth` (com `print=silent` ou `shallow` devolve 400). ETag de nó vazio = `null_etag`.
- Nunca gravar em `eventos` à mão com chave fora do formato `chaveTempo()`: os computadores abertos param de receber avisos.

**Fontes em `dev/`:** módulos encaixados por `aplicar.py`, nesta ordem: `venda` → `agente` → `nuvem`. Editar o módulo e aplicar primeiro em `cesta-teste/index.html`.

## O que o Rei do Gado faz (regra do Marcelo, 20/11/2026 — nunca inventar)
O Rei do Gado não é genérico. **Nenhuma mensagem, pergunta, sugestão ou texto de exemplo pode oferecer preparo, serviço, produto ou condição que o Marcelo não tenha dito que a loja faz.** Na dúvida, perguntar ao Marcelo antes; não completar com "o que açougue costuma fazer".
- **Oferecer ≠ fazer.** OFERECER ao cliente = só as formas que estão **na cesta do próprio cliente** (o que ele compra: patinho moído, patinho/alcatra para estrogonofe, bife, medalhão…) — `formasDoCliente`/`FORMAS_CESTA`, `perguntaPreparo`. FAZER = o que o cliente pedir (ex.: picanha em tiras): a loja corta e a resposta sugerida aceita, **nunca** diz "não fazemos". Um pedido avulso do cliente não vira oferta.
- Sem forma na cesta do cliente, a oferta padrão do Marcelo (`PREPAROS_LOJA`): patinho/acém/músculo/coxão "moído em pacotes de 500 g ou em bifes, separados de 4 em 4"; alcatra/contrafilé "em bifes, separados de 4 em 4"; filé mignon "Como gostaria dos cortes?"; hambúrguer só a quantidade ("Acabamos de produzir nossos hambúrgueres"); frango sem pergunta. "Como da última vez" só com preparo que está na cesta do cliente (`preparoPermitido(tipo,txt,formas)`).
- Contra grill é churrasco; contrafilé e alcatra são dia a dia; coxão mole nunca vai para churrasco.
- **Revisor automático nas mensagens** (`revisarMsg`, usa `violacoesMsg` com `RE_REVISOR`): confere toda mensagem ao entrar na fila (`loteUazapi`, barradas não entram e a loja vê o aviso) e de novo antes de sair (`processarFila`: `pulado` com "revisor: …"). Barra preparo fora da cesta ou para o que não é carne, "chegou hoje" errado, tiras oferecidas, pergunta trocada e produto fora do tema.
- "do jeito que você gosta" só para peça de carne (nunca pão de alho, queijo, batata, molho, bebida etc.).
- Mudou algo do que a loja faz? Atualizar `PREPAROS_LOJA` e esta seção juntos.

## Regras das mensagens (motor v5)
- `LIMITE_MSG=200`: mensagens automáticas até 200 caracteres, sem contar a linha do SAIR. O gerador (`montarSug`) e o verificador (`violacoesMsg`) usam a mesma medida (`tamMsg`). Kits e campanhas têm o texto da loja e ficam fora do limite.
- Assinatura: `"{Atendente} · Rei do Gado {Loja}"` (`assinaturaDe`). SAIR só na primeira mensagem ao cliente.
- Trava: 1 mensagem comum a cada 7 dias, nada nos 7 dias após uma compra (3 dias só para promoção), mesmo corte não volta em 7 dias. SAIR bloqueia tudo.
- Automático só até 30 dias sem comprar (`LIMITE_AUTO`); acima disso, só rascunho. Grupo de controle: 10% por mês.
- Antes de promover para produção: Ajustes → "Verificar todas as mensagens" tem de dar 100%.

## Fluxo de trabalho
- Editar → `node --check` no script extraído → testar em `cesta-teste/` → promover → commit em português.
- **Antes de publicar qualquer mudança na Cesta (obrigatório desde 19/11/2026, depois da regressão da v4.9):**
  1. Rodar todos os testes automáticos de `dev/` (dados fictícios, rede bloqueada): `dev/venda/teste.js` e `teste2.js`, `dev/agente/teste.js` a `teste9.js` e `gs_teste.js`, `dev/nuvem/teste.js` e `teste_ae.js`, `dev/conversas/teste.js`, com `NODE_PATH=$(npm root -g) node <arquivo>`. Todos com 0 falhas. Podem rodar 4 ao mesmo tempo (cerca de 2 min 30 s). A bateria antiga de `/home/claude/build` (vivotest, m5t, pente511…) se perdeu na troca de máquina: onde estes testes não cobrirem o que mudou, criar um caso novo em `dev/` e avisar o Marcelo.
  2. **Simular com os dados reais, só leitura:** baixar o nó afetado (ex.: `hist`, `conv`) e rodar a lógica nova fora do navegador, conferindo os números e uma amostra do que aparece para a loja. Nada que mostre estado (pendente, lida, aguardando) vai ao ar sem essa simulação.
  3. **Revisão independente:** um agente revisor (só leitura) compara a versão nova com a anterior e procura erros, duplicidades e regressões; tudo o que for grave é corrigido antes de publicar.
  4. Nunca trocar uma tela que funciona por uma nova sem manter o que já existia (o que era melhor antes continua).
  5. Fotos antes/depois em 390 e 1440 px e dizer ao Marcelo o que não foi testado.
- **Checklist fixo de entrega (Marcelo, 15/12/2026, depois de dois erros que a revisão não pegou: a tela Hoje mostrando a segunda fechada e a transcrição travando os computadores das lojas).** A revisão olhava só o texto das mensagens e o código alterado; agora toda publicação da Cesta passa também por:
  1. **Datas reais do calendário:** abrir as telas com o relógio na terça de manhã (depois da segunda fechada), terça 20h, sábado 16h e domingo; conferir que Hoje, Painel e cartões mostram o último dia com venda e nada com R$ 0 de dia fechado.
  2. **Importação:** depois de importar, `computadores/*.dados.ate` = último dia do relatório em todos os computadores abertos; dias novos aparecem na tela Hoje.
  3. **Desempenho com dados reais:** abrir a Cesta com a base real (página de teste com o banco local carregado), medir tarefas longas (PerformanceObserver) ao abrir, ao trocar cada aba e com os trabalhos de fundo (transcrição, sincronização, automático, IA), também com a CPU 4× mais lenta (CDP `Emulation.setCPUThrottlingRate`); nenhuma trava acima de 1 s fora da abertura. Conferir o Painel: nenhum "computador lento".
  4. **Mensagens:** revisor (`violacoesMsg`) 0 barradas numa amostra real de cada cartão; nada de separar/contar dias/fresco/chegou/bebida; hambúrguer de vontade só depois das 16h.
  5. **Duplicidade:** mesmo cliente uma vez por dia na fila (ids fixos), limite de 150 conferido.
  6. **Envio Uazapi e fila:** computadores na versão nova (`computadores/*.versao`), fila andando (`fila_feita` do dia), WhatsApp conectado.
  7. Dizer ao Marcelo o que NÃO foi testado.
- Versão nova da Cesta: uma linha no fim de `docs/historico-versoes-cesta.md`; no CLAUDE.md, só se mudar uma regra que vale hoje (trocar a antiga, não somar).
- Nunca apagar dados do Realtime Database sem backup. Não mexer em regras de segurança/login sem perguntar.
- Usuário (Marcelo) trabalha em português do Brasil, no Mac, e prefere soluções simples, sem terminal.

## Padrão visual (obrigatório em toda mudança)
Polimento visual feito em 15/11/2026. Para não regredir (o Compras piorou em 16–17/11 por isso):
- **Não colocar estilo solto (`style="..."`) em linhas de tabela, listas ou cartões.** Criar ou reutilizar classes no bloco de CSS do projeto (indicado abaixo). Estilo inline só para valores dinâmicos (cor de loja, largura de barra).
- **Tabelas compactas:** cada linha de produto/cliente/lançamento cabe em ~2 linhas de texto. Controles extras (marcações, botões) ficam pequenos e na mesma linha; detalhes vão para um modal ou para a dica (`title`).
- **Nada passa da largura da tela**, exceto tabelas largas dentro de um contêiner que desliza (com a coluna de nome fixa à esquerda no celular).
- **Celular primeiro:** conferir em 390 px e em 1440 px. No celular: navegação numa faixa/barra única, filtros e chips em faixa que desliza, indicadores em 2 colunas, textos sem cortar no meio da palavra.
- **Números** com algarismos alinhados (`font-variant-numeric: tabular-nums`), sem fonte monoespaçada; valores com sinal não quebram linha.
- Reaproveitar as cores, raios, botões e chips que o sistema já usa — não criar um estilo novo para cada tela.

### Conferência antes de publicar
1. Abrir o sistema com **dados fictícios** e **sem acesso ao banco real** (veja "Como testar o visual" abaixo).
2. Fotografar as telas alteradas em 390 px e 1440 px (Playwright já instalado no ambiente; Chromium em `/opt/pw-browsers`).
3. Medir que `document.documentElement.scrollWidth` não passa da largura da janela em todas as abas.
4. Mostrar ao Marcelo as fotos de **antes e depois** na resposta e dizer o que não foi testado.

### Onde fica o visual / como testar o visual
- **Caixa** (`index.html`): CSS no fim do `<style>` ("POLIMENTO VISUAL (nov/2026)"); no celular o menu é barra inferior. Teste com `window.firebase` falso (auth + `database().ref().get()`) devolvendo `caixa/{loja}/{id}` fictícios.
- **Cesta**: CSS no bloco `<style id="cesta-polimento-v1">` (antes de `</head>`). Mudar **primeiro em `cesta-teste/`**, conferir, e só então copiar o mesmo bloco para `cesta/` (as duas devem diferir só nas linhas do ambiente de teste). Teste: bloquear **toda** a rede (`context.route(/^https?:/, r => r.abort())`, para não enviar nada) e gravar um import fictício no IndexedDB `teste_cesta_rei_do_gado_v2` (store `imports`; linha = `[data, loja, cupom, cliente, codProd, descrição, qtd, preço, valor, op, codCliente]`), depois recarregar.
