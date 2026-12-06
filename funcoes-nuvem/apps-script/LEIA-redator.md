# Redator com IA: como ligar (sem terminal)

O texto das mensagens de "Para enviar hoje" e do envio automático passa a ser escrito pela IA (Claude Haiku).
Quem recebe, o produto, o limite e o horário continuam pelas regras da Cesta, e toda mensagem passa pelo revisor.
Se a IA errar, estiver fora do ar ou não tiver a chave, sai o texto fixo, como hoje.

## 1. Criar a chave na Anthropic
1. Entre em https://console.anthropic.com com a conta do Rei do Gado.
2. Em **Billing**, coloque um cartão e um limite de gasto (US$ 10 por mês é mais que suficiente: a estimativa é de US$ 1 a 3 por mês).
3. Em **API Keys**, clique em **Create Key**, dê o nome "Cesta Rei do Gado" e copie a chave (começa com `sk-ant-`).
   A chave só aparece uma vez. Não mande a chave por WhatsApp nem cole em outro lugar.

## 2. Colar a chave no Apps Script
1. Abra https://script.google.com e entre no projeto **"Cesta Rei do Gado - leitura na nuvem"**.
2. No menu da esquerda, clique na engrenagem **Configurações do projeto**.
3. Lá embaixo, em **Propriedades do script**, clique em **Adicionar propriedade do script**:
   - Propriedade: `ANTHROPIC_KEY`
   - Valor: a chave que você copiou
4. Clique em **Salvar propriedades do script**.

(Opcional: a propriedade `LIMITE_DIA` muda o limite de mensagens escritas pela IA por dia; sem ela, são 1.500.
`MODELO` troca o modelo da IA; sem ela, é `claude-haiku-5-5`.)

## 3. Trocar o código e publicar a nova versão (no MESMO endereço)
1. No menu da esquerda, clique em **Editor** (o ícone `< >`) e abra o arquivo **Código.gs**.
2. Apague tudo e cole o conteúdo novo do arquivo `funcoes-nuvem/apps-script/Codigo.gs` (o Claude manda o texto pronto).
3. Clique em **Salvar** (o disquete).
4. Clique em **Implementar → Gerir implementações**.
5. Clique no lápis (**Editar**) da implementação que já existe.
6. Em **Versão**, escolha **Nova versão** e clique em **Implementar**.

Importante: use sempre **Gerir implementações → Editar → Nova versão**. Se clicar em "Nova implementação", o endereço muda e a Cesta deixa de ler o WhatsApp pela nuvem.

## 4. Conferir
- No editor, escolha a função **testarRedator** no alto e clique em **Executar**: deve aparecer `chave: ok`.
- Na Cesta: **Ajustes → Redator das mensagens (IA) → Conferir agora**. Deve aparecer "pronto" e o uso de hoje.
- Para desligar numa loja: **Ajustes → Regras de envio → Redator das mensagens (IA)**, desmarque a loja e salve.
- Para comparar: **Painel → O que está funcionando → IA × fixo** (10% dos clientes de cada loja ficam sempre com o texto fixo).

## Segurança (revisão de 06/12)
- O script só aceita quem entrou na Cesta com um usuário **cadastrado** em Ajustes → Conta (lista `usuarios` da Cesta). E-mail `@reidogado.com.br` que não está na lista é recusado. O login `caixa` (sem cadastro) não usa o redator: o texto sai pelo motor fixo.
- **Pendente, decisão do Marcelo:** o Firebase ainda deixa criar conta nova pela chave pública (cadastro público ligado). Isso já valia para o banco antes do redator. Para fechar, seria preciso desligar "Ativar criação" em Authentication → Configurações e passar o "Criar usuário" de Ajustes → Conta para o script. Não foi mexido, porque muda o login.
- Proteção da leitura do WhatsApp: o redator aceita no máximo 20 chamadas por minuto e 200 por hora, e no máximo 1.500 consultas de login por dia. Passou disso, responde "ocupado" sem consultar nada, e a leitura do WhatsApp não fica sem cota.
- A versão de teste da Cesta tem um limite à parte: 100 mensagens por dia.
