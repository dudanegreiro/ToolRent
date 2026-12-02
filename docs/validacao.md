# Validação e evidências

Os testes do frontend usam repositórios falsos e o executor `npm test`; não chamam uma API real nem dependem de credenciais pessoais. Cada caso abaixo liga a origem do requisito ao resultado esperado e ao teste que serve de evidência.

## Rastreabilidade individual dos testes de interface

| Caso | Origem | Critério esperado | Evidência automatizada |
|---|---|---|---|
| UI-PROFILE-01 | US10, RF07, RNF04 | Exibir carregamento durante a busca e preencher nome/telefone depois da resposta. | `tests/ui/profileScreen.test.js` — `[UI-PROFILE-01] mostra carregamento e carrega os campos do perfil`. |
| UI-PROFILE-02 | US10, RNF04 | Exibir falha da leitura e permitir nova tentativa que carrega o perfil. | `tests/ui/profileScreen.test.js` — `[UI-PROFILE-02] informa erro ao carregar e permite tentar novamente`. |
| UI-PROFILE-03 | RF02, RF07, RNF08 | Exibir erros acionáveis para nome, telefone e senha inválidos e não enviar a atualização. | `tests/ui/profileScreen.test.js` — `[UI-PROFILE-03] mostra erros dos campos e não submete valores inválidos`. |
| UI-PROFILE-04 | US10, RF07, RNF04 | Após falha de gravação, informar o erro e preservar nome e telefone digitados. | `tests/ui/profileScreen.test.js` — `[UI-PROFILE-04] preserva os valores e mostra falha após salvar`. |
| UI-PROFILE-05 | US10, RF07, RNF04 | Após gravação confirmada, atualizar a sessão e mostrar confirmação de sucesso. | `tests/ui/profileScreen.test.js` — `[UI-PROFILE-05] mostra confirmação após salvar perfil com sucesso`. |
| UI-RENTAL-01 | US26, RF25, RF26, RNF04 | Exibir carregamento e depois dados da ferramenta e campos da solicitação. | `tests/ui/rentalRequestScreen.test.js` — `[UI-RENTAL-01] mostra carregamento e detalhes da ferramenta`. |
| UI-RENTAL-02 | US26, RNF04 | Exibir erro ao carregar ferramenta e oferecer retry funcional. | `tests/ui/rentalRequestScreen.test.js` — `[UI-RENTAL-02] mostra erro de carregamento e retry recupera a tela`. |
| UI-RENTAL-03 | RF26, RF28, RNF08 | Mostrar erro quando as datas não formam período válido e não enviar a solicitação. | `tests/ui/rentalRequestScreen.test.js` — `[UI-RENTAL-03] exibe erro de período inválido e não envia solicitação`. |
| UI-RENTAL-04 | US26, RF26, RNF04 | Em falha de envio, apresentar erro e manter as datas digitadas nos campos. | `tests/ui/rentalRequestScreen.test.js` — `[UI-RENTAL-04] mantém datas e informa erro quando o envio falha`. |
| UI-RENTAL-05 | US26, RF26, RNF04 | Após envio confirmado, mostrar sucesso e desabilitar envio duplicado. | `tests/ui/rentalRequestScreen.test.js` — `[UI-RENTAL-05] confirma envio bem-sucedido e impede duplicação`. |
| UI-RENTAL-06 | US13, RNF09, RNF10 | O controle de voltar chama a navegação de retorno quando há histórico. | `tests/ui/rentalRequestScreen.test.js` — `[UI-RENTAL-06] botão voltar usa navegação de retorno`. |
| UI-CONVERSATION-01 | US34, RF35, RNF04 | Exibir carregamento até o histórico da conversa ser carregado. | `tests/ui/conversationScreen.test.js` — `[UI-CONVERSATION-01] apresenta carregamento antes de exibir histórico`. |
| UI-CONVERSATION-02 | US34, RF35, RNF04 | Exibir falha de leitura e permitir retry para recuperar o histórico. | `tests/ui/conversationScreen.test.js` — `[UI-CONVERSATION-02] apresenta erro de leitura e permite retry`. |
| UI-CONVERSATION-03 | US34, RF35, RNF04 | Em falha de envio, mostrar o erro e manter o texto digitado. | `tests/ui/conversationScreen.test.js` — `[UI-CONVERSATION-03] preserva mensagem digitada e mostra erro após falha de envio`. |
| UI-CONVERSATION-04 | US34, RF35, RNF04 | Após envio confirmado, exibir a mensagem no histórico, confirmar e limpar o campo. | `tests/ui/conversationScreen.test.js` — `[UI-CONVERSATION-04] mostra mensagem confirmada e limpa o campo após sucesso`. |
| UI-CONVERSATION-05 | US13, RNF09, RNF10 | O controle de voltar chama a navegação de retorno da conversa. | `tests/ui/conversationScreen.test.js` — `[UI-CONVERSATION-05] botão voltar retorna à tela anterior`. |

## Casos automatizados

| Origem | Critério esperado | Evidência automatizada |
|---|---|---|
| US10, RF07, RF08, RNF08, RNF29 | Nome em branco, telefone fora do formato e senha preenchida curta são rejeitados antes da atualização. | `tests/profileValidation.test.mjs`: validações de nome, telefone e senha; `tests/profileService.test.mjs`: `alteração inválida do perfil não chama o repositório`. |
| US10, RF07, RNF04, RNF29 | Falha ao salvar perfil é propagada sem alterar os dados submetidos. | `tests/profileService.test.mjs`: `falha da API propaga o erro sem alterar os dados recebidos`. |
| US20, US21, RF13, RNF26, RNF29 | Falha no envio de foto não publica o anúncio e mantém os caminhos das fotos selecionadas. | `tests/servicos.test.mjs`: `[US20/US21/RF13/RNF26/RNF29] falha ao enviar foto preserva selecao e nao publica anuncio`. |
| US26, RF26–RF29, RNF08, RNF16, RNF21, RNF29 | Datas inválidas ou período mínimo não chegam ao repositório; uma falha de rede preserva as datas submetidas. | `tests/servicos.test.mjs`: `solicitarAluguel bloqueia datas invalidas e periodo minimo antes da requisicao` e `[US26/RF26/RNF04/RNF29] falha ao solicitar aluguel preserva datas digitadas`; `tests/dominio.test.mjs` verifica duração e cálculo. |
| US34, RF35, RNF04, RNF29, RNF30, RNF34 | Uma mensagem só entra no histórico após confirmação; falha preserva rascunho e histórico, e a conversa permanece em ordem cronológica. | `tests/servicos.test.mjs`: `adicionarNegociacaoConfirmada atualiza o histórico em ordem sem duplicar o registro`, `enviarNegociacao valida conteúdo e bloqueia envio duplicado antes do repositório` e `[US34/RF35/RNF04/RNF29] falha no envio preserva rascunho e histórico da conversa`. |
| US13, RNF09, RNF10 | Voltar usa o histórico quando disponível; sem histórico, navega para `/home` e mantém parâmetros. | `tests/navigation.test.mjs`: os dois testes de voltar com e sem histórico. |
| US51, RF41, RNF09 | Rotas privadas redirecionam sem sessão ativa e as rotas públicas continuam acessíveis. | `tests/session.test.mjs`: testes de política de rotas privadas e públicas. |
| US42, RNF23–RNF25, RNF29 | Falha de rede não confirma escrita; leitura usa cópia válida com horário, ou informa erro claro sem cópia. | `tests/remoteCache.test.mjs`: testes de leitura offline, escrita não confirmada e ausência de cópia válida. |

Execute os testes de domínio/serviços e de interface com `npm test`; use `npm run test:ui` para repetir apenas os casos renderizados. Para os contratos da API Django, execute `cd backend && tutorial-env/bin/python manage.py test toolrent`. Os testes são determinísticos, usam mocks e não usam serviços externos ou credenciais pessoais.

## Cobertura de interface ainda pendente

Os casos de interface acima renderizam os componentes reais das telas indicadas. A automação ainda deve ser ampliada para os demais formulários e fluxos da aplicação; essa expansão permanece em US45 no [backlog](../backlog.md).

## Teste de utilidade com participante

Nenhum teste de utilidade foi conduzido nesta entrega. Portanto, não há participante nem observações a registrar, e não se presume defeito ou necessidade nova a partir de uma sessão inexistente.

Quando realizado:

1. selecionar uma pessoa externa ao desenvolvimento;
2. apresentar somente uma tarefa objetiva, sem explicar a tela ou sugerir caminhos;
3. registrar ações, dificuldades e falas de forma neutra, sem induzir respostas;
4. separar os registros em **Defeitos** e **Necessidades novas**;
5. encaminhar mudanças de requisito para priorização no backlog antes de implementá-las.

### Registro da sessão

| Data | Fluxo/tarefa | Participante externo (identificador não pessoal) | Evidência/observação neutra |
|---|---|---|---|
| Não realizado | — | — | Sem observações nesta entrega. |

| Classificação | Registro | Encaminhamento |
|---|---|---|
| Defeitos | Nenhum observado; sessão não realizada. | Não aplicável. |
| Necessidades novas | Nenhuma observada; sessão não realizada. | Não aplicável. |
| Mudanças de requisito | Nenhuma identificada nesta validação automatizada. | Qualquer mudança futura deve voltar ao backlog. |
