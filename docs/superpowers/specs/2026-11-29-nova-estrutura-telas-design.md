# Nova estrutura das telas da Cesta (v5.12-telas) — desenho e inventário

Aprovado pelo Marcelo em 29/11/2026, 00h48 ("ok"), depois das correções de 00h44. Desenho: artifact "Cesta Rei do Gado — nova estrutura das telas" (telas 0 a 5).

## Por quê
As sub-abas de Campanhas ficaram empilhadas e confusas: Segmentos com nomes repetidos, e Sugestões, Recompra e Reconquista cada uma de um jeito. A cada melhoria algo voltava atrás. Regra do Marcelo: **toda mudança de layout vale para o projeto inteiro, nunca só para uma aba**, e nada do que já funciona pode sumir.

## Objetivos
1. Campanhas com 4 sub-abas: **Para enviar hoje · Criar · Acompanhar · Públicos** (hoje são 8).
2. **Três peças únicas**, usadas em todas as abas. Mudar uma muda todas:
   - **Tela de envio** (`telaEnvio`): lista de clientes à esquerda, prévia do selecionado à direita com a cesta dele, e uma barra fixa embaixo (marcados, cabem hoje, Agendar, Enviar). Tocar na mensagem permite editar o texto **só daquele cliente**: aparece o selo "Editada à mão", o revisor confere na hora e há "Desfazer" e "Enviar só para X". Vale em Hoje, Sugestões, Recompra, Reconquista, Promoções, Campanhas, Clientes e Produtos.
   - **Montador de público** (`montaPublico`): uma frase só, "Clientes que [compraram | não compram] [dia a dia | churrasco | hambúrguer | qualquer linha] há [de] a [até] dias".
     - Os números têm − e +. Abaixo ficam os atalhos 1–4 · 15–30 · 30–60 · 60–90 · 90+ e o link "+ outra condição", que abre as condições já existentes em `CAMPOS_SEG` (loja, produto, nunca comprou, clientes de casa…).
     - O total aparece na hora: N clientes, quantos podem receber hoje e quantos ficam fora, com o motivo.
     - É o mesmo montador em Criar (passo 3) e em Públicos → Criar público (nome + Salvar).
   - **Botões de linha** (`chipsSeg` já existente): Todas · Dia a dia · Churrasco · Hambúrguer.
3. **Para enviar hoje**: cartões por objetivo com a contagem e um exemplo.
   - Os cartões: Repor por linha, Promoção ativa, Trazer de volta (30–90), Reconquista (90+), Boas-vindas e Apresentar a linha.
   - Cada cliente aparece em um cartão só, o de maior prioridade.
   - O topo mostra o limite do dia: limite, já na fila e ainda cabem.
   - Embaixo, uma faixa com quantos ficaram fora hoje e "Ver por quê".
4. **Criar**: 4 passos (O que · Linha · Para quem · Conferir).
   - "O que" pode ser: Campanha, Promoção ou kit, Noite de hambúrguer ou Reconquista.
   - A mensagem se monta sozinha; "Prefiro escrever o texto" é opcional.
   - Nenhum `{código}` aparece na tela.
5. **Acompanhar**: a fila, as enviadas e o resultado de cada campanha e promoção juntos, além da pausa da fila por loja.
6. **Públicos**:
   - Os automáticos aparecem com a regra em português.
   - "Meus públicos e listas" junta os públicos criados e as listas manuais.
   - Nome repetido não é aceito.
   - Os repetidos e os antigos vão para **Arquivadas**, com backup antes (nunca apagar sem cópia).

## Não-objetivos
- Não muda nenhuma regra do motor: `cestaDaLinha`, `podeSair`, revisor, limite do dia, linhas e dias, ritmo, reconquista e promoções continuam como na v5.11.4.
- Não muda Conversas, Painel nem Ajustes por dentro. Eles só ganham a mesma moldura. Conversas usa a mesma edição de mensagem e o mesmo revisor que já tem.
- Não entra agora: envio automático diário, painel de mensagens, conferência do Alterdata e a limpeza de Importações. São as próximas partes da v5.12.

## Anti-objetivos (se acontecer, falhou)
- Uma tela que escolhe cliente ou produto sem passar por `cestaDaLinha` + `podeSair`.
- Uma tela antiga trocada antes de a nova passar nos mesmos testes.
- `<select>`, `{itens}`/`{nome}` visíveis, ou o mesmo controle desenhado de dois jeitos em abas diferentes.
- Cliente de outra loja na lista.

## Decisões
- **Abordagem: substituir por dentro, mantendo os nomes.** As abas antigas (`sugestoes`, `recompra`, `reconquista`, `listas`, `fila`, `enviadas`, `kits`) continuam existindo como rota: link antigo e `S.aba` salvo levam ao lugar novo, por exemplo `recompra` → Para enviar hoje com o cartão Repor aberto. Assim, atalhos, alertas e `data-ir` antigos não quebram.
- **Público do montador = regra nova `linhaDias`** dentro do modelo que já existe (`CAMPOS_SEG`/`avaliaRegra`/`CRM.seg[id].regras`): `{k:'linhaDias', modo:'nao'|'sim', linha:'dia'|'churrasco'|'hamb'|'', a, b}`.
  - "não compram dia a dia há 21 a 31 dias": a última compra de um produto da linha (`linhasDoProduto`) foi entre 21 e 31 dias atrás. Quem nunca comprou a linha não entra; isso fica em "+ outra condição → Nunca comprou".
  - "compraram": comprou algum produto da linha dentro da faixa.
  - Os segmentos antigos continuam valendo, porque o modelo é o mesmo.
- **Edição por cliente** guardada em `S.edit[ctx][chave]` (só na sessão, como a seleção). Ao enviar, o texto editado passa por `textoFinal` + `revisarMsg` + `podeSair(...,{msg})`. Se o revisor barrar, a mensagem não sai e o motivo aparece embaixo do balão.
- **Um cartão por cliente** em Para enviar hoje. Prioridade: Pós-venda > Promoção ativa da linha > Repor > Trazer de volta > Apresentar a linha > Boas-vindas > Reconquista.
- **Arquivar**: o segmento ganha `arq:true`. O backup de `seg` é baixado antes, para o Mac do Marcelo.

## Inventário — o que cada tela faz hoje e onde fica (cada linha vira teste)
Levantado do código da v5.11.4 (ações `data-*` e botões de cada tela e das funções que ela chama).

| Tela de hoje | Funções que existem hoje | Vai para | Teste |
|---|---|---|---|
| **Hoje** | lembretes (feito, adiar 1 dia, apagar); alertas VIP/novos + "Pôr numa lista"; botões de linha; abrir ficha; Importar relatório; atalhos para Conversas/Painel/Sugestões; "Fila de hoje +1" por loja | Hoje, com a lista na **tela de envio** | `inv-hoje` |
| **Sugestões** | situações (`ssit`); indicadores Liberados/Atrasados (`skpi`); marcar, marcar todos liberados, limpar, total; enviar marcados; agendar ⏰; outra versão (`regenl`); WhatsApp 1 a 1 (`wacli`); fila de hoje por loja; linha | Para enviar hoje (cartões) + tela de envio | `inv-sug` |
| **Recompra** | indicadores Na hora/Liberado/Rascunho/Já receberam/Controle; ordenar colunas (`rord`); seleção; agendar; enviar; linha; resultado | Cartão "Hora de repor" + tela de envio (ordenar e filtros na barra de cima da lista) | `inv-rec` |
| **Reconquista** | 90+; régua de dias (`visor`/`vd`); pausar; ficha; textos padrão / salvar; outra versão; seleção; WhatsApp 1 a 1; 3 tentativas | Cartão "Reconquista" + Criar → Reconquista (textos e oferta em "Ajustar") | `inv-rq` |
| **Campanhas (lista)** | abrir campanha; ativar/pausar/encerrar (`campst`); Prontas para hoje (`clpronta`); objetivo (`clobj`); criar promoção com preço (`ppcriar`); montar kit; nova campanha de texto; apagar; salvar | Criar + Acompanhar | `inv-camp` |
| **Campanha (editor)** | texto e variantes; condições (`rgadd`/`rgdel`); público; régua; seleção; enviar; agendar | Criar (passos 3–4); texto em "Prefiro escrever" sem `{códigos}` (inserir nome/produto por botão) | `inv-campe` |
| **Campanha por linha** | linha, objetivo, status, seleção, enviar, agendar | Criar | `inv-campl` |
| **Kits / Promoções** | filtros (`pmf`); status (`pmst`); começar de novo (`pmnovo`); editar kit; foto; legendas padrão; abrir e enviar; resultado | Criar → Promoção ou kit; Acompanhar (status e resultado); envio pela tela de envio | `inv-kit` |
| **Listas / Segmentos** | abrir; lista manual; por regras; + condição; renomear; apagar; tirar cliente; criar campanha da lista; modelos prontos; salvar como segmento | Públicos (montador + "+ outra condição" + listas manuais + Arquivadas) | `inv-pub` |
| **Fila** | indicadores Hoje/Na fila/Conferir/Enviadas/Puladas; cancelar; reenviar; "já foi"; pausar/retomar loja; aviso de por que parou | Acompanhar → Fila | `inv-fila` |
| **Enviadas** | filtros (`envf`); mais 200; origem; resposta e compra em 7 dias | Acompanhar → Enviadas | `inv-env` |
| **Clientes** | indicadores; ordenar; ficha; pausar; seleção; enviar; agendar; perfis | Fica; enviar usa a tela de envio | `inv-cli` |
| **Produtos** | indicadores; ordenar; abrir produto; linha do produto; travar nome; pôr na lista | Fica; enviar usa a tela de envio | `inv-prod` |
| **Conversas** | filtros; abrir conversa; enviar; respostas rápidas; resposta sugerida; usar no chat; SAIR/Só promo/Liberar; transcrever; atualizar histórico; controle das lojas | Fica (só a moldura); edição e revisor iguais | `inv-cv` |

Cada teste `inv-*` abre a tela nova com dados fictícios, aciona **cada função da linha** e confere o efeito: o estado muda, o envio vai para a fila, a gravação vai para a nuvem falsa. A tela antiga só sai quando o teste dela passa.

## Restrições (iguais às do CLAUDE.md)
- ES5 nas linhas novas; CSS só no `<style id="cesta-polimento-v1">`; nada passa da largura da tela; 390 e 1440 px.
- Primeiro em `cesta-teste`, depois promovido, com o script idêntico nos dois.
- Bateria inteira + m5t + pente511 + simulação com os dados reais + revisão independente antes de publicar.

## Fica a critério de quem programa
- Os nomes internos das funções novas, além de `telaEnvio`, `montaPublico` e `linhaDias`.
- Como dividir o CSS novo entre as classes que já existem.
