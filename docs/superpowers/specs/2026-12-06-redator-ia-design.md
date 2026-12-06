# Redator das mensagens: conserto do motor + IA nas 3 lojas (06/12/2026)

## Por quê
Dados reais (contatos, 01/11–06/12): mensagens em lote responderam 21,9% em 01–25/11 e **17,5% em dezembro** (motor por linha). 902 de 972 mensagens de dezembro têm "separar"; 6 textos fixos para todos; o pior ("Faz um tempinho que você não aparece por aqui. Quer que a gente já separe X, Y e Z") teve 11% em 356 envios. Mensagens da equipe 1 a 1: 35,7%. O "aprendizado" (`config/aprendidas`) leu 537 mensagens da equipe e aproveitou 8, uma delas o próprio texto do sistema ("Quer que a gente já separe {p}") — aprendendo consigo mesmo. Os pesos do agente (`config/agente`) só mudam a ordem dos produtos.
Exemplo do Marcelo: "Faz um tempinho que você não aparece por aqui. Quer que a gente já separe copalombo Duroc, picanha Angus e coração no espeto?" — para quem sumiu, oferecer 3 produtos separados não faz sentido.

## Decisão do Marcelo
Opção 3: consertar o motor fixo (sem custo) **e** ligar a IA (Claude Haiku) para escrever as mensagens **nas três lojas ao mesmo tempo** (mesmo padrão nas três). 10% dos clientes de cada loja continuam com o texto fixo (grupo de comparação) para medir.

## Parte A — motor fixo consertado (reserva e grupo de comparação)
- Cada objetivo com a sua lógica:
  - **voltar** (30–90 dias): retomar contato, sem oferecer produto separado ("Oi, X, tudo bem? Faz um tempo que não te vemos por aqui. Aconteceu alguma coisa ou posso te ajudar com algo?"); no máx. citar 1 produto de sempre de forma leve ("o seu patinho de sempre continua aqui").
  - **repor**: 1 produto (no máx. 2), citando o ritmo quando fizer sentido ("faz 15 dias do seu patinho").
  - **apresentar / boas-vindas / pós-venda**: 1 produto de entrada, curto.
- 1 produto por mensagem como padrão; nunca listas de 3.
- Banco maior de frases por objetivo (20–30), tiradas das mensagens reais da equipe que tiveram resposta, sem "chegou", "fresquinho" nem preparo fora da cesta.
- Aprendizado: nunca aprender com mensagens geradas pelo sistema (canal/variante do motor); só das escritas pela equipe.
- Teste A/B: rodízio entre as frases do objetivo; o painel mostra resposta por frase; a de pior resposta (n≥30) sai sozinha.

## Parte B — redator com IA
- **Onde roda:** no Apps Script que já existe (`funcoes-nuvem/apps-script/Codigo.gs`), nova ação `redigir`. A chave da Anthropic fica nas Propriedades do script (`ANTHROPIC_KEY`), nunca no navegador nem no repositório. Modelo: `claude-haiku-5-5`.
- **Quem pode chamar:** a Cesta manda o token de login (Firebase); o script confere com `accounts:lookup` (chave pública do projeto) que o e-mail termina em `@reidogado.com.br`. Limite diário no script (padrão 1.500 mensagens/dia) e por chamada (até 25 clientes).
- **O que vai para a IA (mínimo):** primeiro nome, loja, nome de quem atende, objetivo do dia, linha, **só os produtos que o motor liberou** (`cestaDaLinha` + `podeSair`), há quantos dias comprou / ritmo do produto, recusas e preferências do perfil, e as últimas mensagens da conversa (até 3, curtas). Nunca telefone, valores ou dados de outras pessoas.
- **Instruções fixas (no código):** as regras do Rei do Gado (CLAUDE.md: nada de fresco/fresquinho, nada de "chegou/recebemos", preparo só da cesta do cliente, oferecer ≠ fazer, nunca inventar condição, tom de atendente de açougue de bairro, até 200 caracteres, 1 pergunta só, sem emoji em excesso) + 15–20 exemplos reais da equipe que tiveram resposta.
- **A IA escreve só o corpo.** A Cesta monta saudação (refeita na hora de sair), nome, corpo, assinatura e SAIR como hoje.
- **Nada sai sem o revisor:** o texto da IA passa por `revisarMsg`/`violacoesMsg`, pela checagem de produto fora da cesta e por `textoFinal`. Barrado = usa o motor fixo para aquele cliente.
- **Uma vez por cliente por dia:** resultado guardado na nuvem (`redacao/{dia}/{chave}_{objetivo}`), para os 3 computadores verem o mesmo texto e não pagar duas vezes. Gera em lote quando a lista do dia é montada (automático e "Para enviar hoje"), com fallback imediato para o fixo se demorar ou falhar.
- **Grupo de comparação:** 10% dos clientes por loja (sorteio fixo por cliente e mês) ficam no motor fixo. Registro em `contatos` com `redator:'ia'|'fixo'`. Painel → "O que está funcionando" ganha a aba/linha IA × fixo (respostas, compras, SAIR).
- **Liga/desliga:** `config/redator` = `{ligado, lojas, limiteDia}`; Ajustes → Regras de envio. Desligado ou sem chave = tudo como hoje (motor fixo consertado).
- **Custo estimado:** ~4.500 mensagens/mês × ~1.500 tokens de entrada e ~120 de saída ≈ US$ 1–3/mês (Haiku 5.5: US$ 0,10/MTok entrada, US$ 0,50/MTok saída).

## Fora deste pacote
Respostas sugeridas em Conversas com IA (próximo passo, mesmo canal); promoções/kits (texto da loja).

## Precisa do Marcelo
1. Criar a chave na Anthropic (console) e colar em Apps Script → Configurações do projeto → Propriedades do script → `ANTHROPIC_KEY`.
2. Publicar a nova versão do script na mesma implementação (Implementar → Gerir implementações → editar → nova versão).
