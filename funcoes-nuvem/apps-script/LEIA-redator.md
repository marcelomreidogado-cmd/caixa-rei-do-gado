# Redator com IA e cadastro fechado: passo a passo (sem terminal)

O que muda:
- **Redator com IA:** o texto das mensagens de "Para enviar hoje" e do envio automático passa a ser escrito pela IA (Claude Haiku).
  Quem recebe, o produto, o limite e o horário continuam pelas regras da Cesta, e toda mensagem passa pelo revisor.
  Se a IA errar, estiver fora do ar ou não tiver a chave, sai o texto fixo, como hoje.
- **Cadastro fechado:** só o administrador cria usuários (Cesta → Ajustes → Conta). O banco da Cesta só abre para quem está
  na lista de usuários. Os logins de hoje (marcelo, coronel, correas, bingen) continuam iguais, com as mesmas senhas.

Faça na ordem abaixo. Tudo é feito no navegador, no Mac.

## 1. Criar a chave na Anthropic
1. Entre em https://console.anthropic.com com a conta do Rei do Gado.
2. Em **Billing**, coloque um cartão e um limite de gasto (US$ 10 por mês é mais que suficiente: a estimativa é de US$ 1 a 3 por mês).
3. Em **API Keys**, clique em **Create Key**, dê o nome "Cesta Rei do Gado" e copie a chave (começa com `sk-ant-`).
   A chave só aparece uma vez. Não mande a chave por WhatsApp nem cole em outro lugar.

## 2. Colar o código novo no Apps Script
1. Abra https://script.google.com e entre no projeto **"Cesta Rei do Gado - leitura na nuvem"**.
2. No menu da esquerda, clique em **Editor** (o ícone `< >`) e abra **Código.gs**. Apague tudo e cole o conteúdo novo de
   `funcoes-nuvem/apps-script/Codigo.gs` (o Claude manda o texto pronto). Clique em **Salvar** (o disquete).
3. Ainda no Editor, abra **appsscript.json**. Se ele não aparecer: **Configurações do projeto** (engrenagem) → marque
   "Mostrar o arquivo de manifesto appsscript.json no editor". Apague tudo, cole o conteúdo novo de
   `funcoes-nuvem/apps-script/appsscript.json` e clique em **Salvar**.
   (Ele acrescenta a permissão `cloud-platform`, que o script precisa para fechar o cadastro e criar usuários.)

## 3. Colar a chave da IA
1. Clique na engrenagem **Configurações do projeto**.
2. Lá embaixo, em **Propriedades do script**, clique em **Adicionar propriedade do script**:
   - Propriedade: `ANTHROPIC_KEY`
   - Valor: a chave que você copiou
3. Clique em **Salvar propriedades do script**.

(Opcional: a propriedade `LIMITE_DIA` muda o limite de mensagens escritas pela IA por dia; sem ela, são 1.500.
`MODELO` troca o modelo da IA; sem ela, é `claude-haiku-5-5`.)

## 4. Fechar o cadastro (uma vez só)
1. No **Editor**, escolha a função **fecharCadastro** na lista do alto e clique em **Executar**.
2. Na primeira vez o Google pede autorização: **Revisar permissões** → escolha a sua conta → **Avançado** →
   "Acessar Cesta Rei do Gado (não seguro)" → **Permitir**. O aviso aparece porque o script é seu, não de uma empresa.
3. Confira o **Registro de execução** (embaixo):
   - **"PRONTO"** no fim: deu certo. O registro mostra quem ficou com acesso, quem ficou de fora, a cópia das regras de antes
     e as regras novas.
   - **"PAROU"**: nada foi mudado e o motivo aparece na mesma linha. Os motivos possíveis:
     - **Um usuário da Cesta não tem conta ativa:** crie ou ative a conta e rode de novo.
     - **Um login de fora da lista foi usado nos últimos 30 dias** (entrou, ficou logado num computador ou aparece em algum
       computador da Cesta; por exemplo `caixa`, se alguma loja usa esse login na Cesta). O registro diz qual login e qual
       computador. Cadastre esse login primeiro na Cesta (Ajustes → Conta → Criar usuário, com o mesmo nome) e rode de novo.
       Se o login não for mais usado, crie a propriedade do script `FECHAR_MESMO_ASSIM` = `sim` e rode de novo.
4. Pode rodar de novo quantas vezes quiser: não estraga nada.
5. **Apareceu uma mensagem de erro vermelha** (nem "PRONTO" nem "PAROU"): rode **voltarCadastro** (veja "Se der errado") e
   chame o Claude. Não publique a nova versão (passo 5) antes de o passo 4 terminar com "PRONTO".

## 5. Publicar a nova versão (no MESMO endereço)
1. Clique em **Implementar → Gerir implementações**.
2. Clique no lápis (**Editar**) da implementação que já existe.
3. Em **Versão**, escolha **Nova versão** e clique em **Implementar**.

Importante: use sempre **Gerir implementações → Editar → Nova versão**. Se clicar em "Nova implementação", o endereço muda e a
Cesta deixa de ler o WhatsApp pela nuvem e de criar usuários.

## 6. Conferir
- No editor, escolha **testarRedator** e clique em **Executar**: deve aparecer `chave: ok`.
- Na Cesta, **Ajustes → Redator das mensagens (IA) → Conferir agora**: deve aparecer "pronto" e o uso de hoje.
- Na Cesta, **Ajustes → Conta → Criar usuário**: crie um usuário de teste (ex.: `teste1`) e depois clique em **Tirar acesso**
  nele. "Tirar acesso" também desativa a conta, então ela não atrapalha se você rodar o fecharCadastro de novo.
  Criar um usuário com um nome que já está na lista é recusado: para trocar a senha, o próprio usuário usa
  Ajustes → Conta → Trocar minha senha.
- Entre com um login de loja (por exemplo coronel) num computador: a Cesta abre normalmente.
- Para desligar o redator numa loja: **Ajustes → Regras de envio → Redator das mensagens (IA)**, desmarque a loja e salve.
- Para comparar: **Painel → O que está funcionando → IA × fixo** (10% dos clientes de cada loja ficam sempre com o texto fixo).

## Se der errado (emergência)
- **Ninguém consegue entrar na Cesta** depois do passo 4: no Editor, escolha **voltarCadastro** e clique em **Executar**.
  Isso volta as regras do banco como eram antes (a cópia guardada em Propriedades do script → `REGRAS_ANTES`) e liga de novo
  o cadastro pelo navegador. Depois chame o Claude.
- **Um usuário aparece com "Usuário sem permissão — peça ao administrador"**: ele não está na lista. O administrador cria o
  usuário em Ajustes → Conta com o mesmo nome; se a conta já existia, ela passa a ter acesso com a senha nova.
- **"O script do Google ainda está na versão antiga"** ao criar usuário: falta o passo 5.
- **O WhatsApp parou de chegar pela nuvem** depois de publicar: abra o editor, rode **testarRedator** (isso autoriza as
  permissões novas) e publique de novo (passo 5).

## Como funciona (para referência)
- O script só aceita quem entrou na Cesta com um usuário cadastrado na lista de usuários; e-mail `@reidogado.com.br` fora da lista
  é recusado. Criar e tirar usuário só para quem é administrador.
- "Tirar acesso" apaga o usuário da lista e o acesso ao banco: ele não entra mais (para voltar, crie de novo).
- Trocar a própria senha continua em Ajustes → Conta → Trocar minha senha.
- O texto da IA passa por duas conferências antes de sair: a da própria IA (uma 2ª chamada que aprova ou reprova cada texto;
  se ela falhar, nada da IA sai) e a da Cesta (regras fixas no código e o revisor). Reprovado = sai o texto fixo.
- As cópias das regras do banco ficam em Propriedades do script (`REGRAS_ANTES` e `REGRAS_ANTES_<data>`) e no banco, em `backup_regras/<data>`.
- Proteção da leitura do WhatsApp: o redator aceita no máximo 20 chamadas por minuto e 200 por hora, e no máximo 1.500 consultas
  de login por dia. Passou disso, responde "ocupado" sem consultar nada, e a leitura do WhatsApp não fica sem cota.
- A versão de teste da Cesta tem um limite à parte de 100 mensagens por dia, e nela o redator vem desligado.
