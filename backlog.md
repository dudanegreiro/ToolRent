# Backlog do ToolRent

## Organização da entrega

O backlog segue a trilha da disciplina: planejamento e descoberta, MVP navegável, integração com API real e entrega final. Cada épico é dividido em histórias pequenas e deve produzir uma entrega revisável por Pull Request.

## Responsabilidades

- `@dudanegreiro`: tema, design system, molduras/layout, componentes visuais, acessibilidade, contraste e responsividade.
- `@ZezinG14`: repositório, backend, contratos, banco, regras de domínio, serviços, segurança, testes e documentação.
- `@Hatilancaio`: navegação, estado compartilhado, formulários, validação, hooks, rotas e integração dos fluxos.

## EP01 — Descoberta, arquitetura e ambiente

### US01 — Configurar repositório e processo colaborativo
Como equipe, queremos convenções de branches, commits e Pull Requests para integrar trabalho com revisão.

### US02 — Configurar ambiente Expo universal
Como equipe, queremos executar frontend em web, Android e iOS para validar o aplicativo em todas as plataformas.

### US03 — Definir arquitetura por funcionalidades
Como equipe, queremos separar apresentação, domínio, serviços e tipos para facilitar manutenção e testes.

### US04 — Modelar dados e API inicial
Como equipe, queremos definir entidades, relações, contratos e migrações para implementar os recursos.

### US05 — Preparar tema e componentes visuais base
Como equipe, queremos um design system mínimo para manter consistência e acessibilidade.

## EP02 — Autenticação e conta

### US06 — Criar conta
Como visitante, quero criar uma conta para publicar ou solicitar ferramentas.

### US07 — Entrar no aplicativo
Como usuário, quero autenticar-me para acessar recursos protegidos.

### US08 — Manter sessão
Como usuário, quero continuar autenticado conforme a validade da sessão.

### US09 — Sair da conta
Como usuário, quero encerrar a sessão e proteger meus dados locais.

### US51 — Proteger rotas privadas e expirar sessão
Como usuário, quero que perfil, anúncios próprios, aluguéis e publicação exijam uma sessão válida e retornem ao login após logout ou expiração.

### US10 — Editar perfil
Como usuário, quero atualizar nome e telefone.

### US11 — Alterar senha
Como usuário, quero alterar minha senha com validação segura.

### US12 — Recuperar senha
Como visitante, quero recuperar o acesso por um fluxo seguro.

## EP03 — Exploração e anúncios

### US13 — Navegar pelos recursos
Como usuário, quero navegar pelas principais áreas por endereços estáveis.

### US14 — Consultar categorias
Como usuário, quero selecionar uma categoria para publicar ou filtrar ferramentas.

**Origem:** RF11, RF12 e RF22; RN6 e RN19.

**Critério verificável:** filtros e fluxo de anúncio usam o mesmo repositório HTTP `/categorias`, com estados de carregamento, seleção, retry e lista vazia.

**Evidência:** testes unitários em `tests/categorias.test.mjs`; suite de frontend com 44 testes; suite Django concluída com 7 testes.

### US15 — Explorar ferramentas
Como locatário, quero ver ferramentas disponíveis de outros usuários.

**Origem:** RF20.

**Critério verificável:** o resultado exclui ferramentas do usuário autenticado e apresenta estados de carregamento, vazio e falha.

**Evidência:** testes em `tests/exploracao.test.mjs` e testes Django de listagem em `backend/toolrent/tests.py`.

### US16 — Buscar ferramentas
Como locatário, quero pesquisar por nome, marca ou modelo.

**Origem:** RF21 e RN17.

**Critério verificável:** a busca é case-insensitive e encontra correspondências em nome, marca ou modelo. Resultados são reutilizados somente para a mesma consulta e expiram após 30 segundos.

**Evidência:** teste `busca texto ignora maiusculas e considera nome, marca e modelo` em `tests/exploracao.test.mjs`; `tests/ferramentaHttpCache.test.mjs` confirma que a API HTTP reutiliza o resultado para a mesma consulta e separa chaves de consulta diferentes; filtro `icontains` na API `/api/ferramentas`.

### US17 — Filtrar ferramentas
Como locatário, quero combinar categoria, preço e disponibilidade.

**Origem:** RF22, RN18 e RN19.

**Critério verificável:** categoria, faixa de preço e disponibilidade podem ser combinados; mínimo negativo, texto numérico inválido, mínimo maior que máximo e categoria inválida são rejeitados. Criar, editar ou excluir uma ferramenta invalida consultas em cache para que os resultados atualizados sejam usados.

**Evidência:** `tests/exploracao.test.mjs` e testes Django de faixa inválida e filtros combinados em `backend/toolrent/tests.py`; `tests/ferramentaHttpCache.test.mjs` confirma que criar, atualizar e excluir invalidam consultas; `tests/queryCache.test.mjs` verifica expiração e impede que respostas pendentes obsoletas repovoem o cache.

### US17.1 — Ordenar resultados da exploração
Como locatário, quero ordenar anúncios pelo menor ou maior preço.

**Origem:** RF24.

**Critério verificável:** os resultados são ordenados por preço crescente ou decrescente e uma ordenação desconhecida é rejeitada.

**Evidência:** teste `ordena resultados pelo menor e maior preco` em `tests/exploracao.test.mjs`.

### US18 — Filtrar por localização
Como locatário, quero encontrar ferramentas próximas ou em determinada cidade.

### US19 — Abrir detalhes
Como locatário, quero ver fotos, descrição, preços, condições e localização.

**Origem:** RF25 e RNF9.

**Critério verificável:** abrir `/ferramenta-detalhes?id=<id>` carrega os dados e fotos da API; o proprietário autenticado vê editar/excluir e outro usuário vê somente os detalhes públicos, sem ações de proprietário.

**Evidência:** `test_obter_ferramenta_por_id_retorna_detalhes_e_galeria` e `test_obter_ferramenta_inexistente_retorna_nao_encontrado` em `backend/toolrent/tests.py` (Django: 9 testes aprovados); `npm test` (44 testes aprovados); `npx tsc --noEmit` sem erros.

**Fora do escopo desta história:** solicitar aluguel (US26) e aprovar reserva (US29), pois dependem do fluxo de reservas.

**Necessidade separada (RNF21 e RNF22):** as rotas `PATCH` e `DELETE` da ferramenta ainda não autenticam o usuário nem validam a propriedade no servidor (`backend/config/api.py`). A restrição de ações desta tela é apenas de interface; priorizar autorização no backend antes de tratar a edição/exclusão como protegidas.

### US20 — Publicar anúncio
Como locador, quero cadastrar uma ferramenta em etapas completas.

### US21 — Enviar fotos
Como locador, quero enviar fotos e definir a capa do anúncio.

**Origem:** RF13 e RNF26.

**Critério verificável:** o fluxo permite manter de uma a seis imagens, removê-las, alterar a ordem e definir a capa; a capa é enviada primeiro. Imagens vazias, blobs sem tipo `image/*` e seleções fora do limite são rejeitadas antes do envio.

**Evidência:** testes em `tests/servicos.test.mjs` cobrem rejeição de lista vazia e acima do limite e garantem que blobs vazios ou não-imagem não são adicionados ao `FormData`; `npm test` (49 testes aprovados); `npx tsc --noEmit` sem erros.

### US22 — Definir preço e condições
Como locador, quero configurar diária, período mínimo, caução e cancelamento.

### US23 — Informar localização
Como locador, quero informar onde a ferramenta pode ser retirada ou entregue.

### US24 — Revisar anúncio
Como locador, quero confirmar os dados antes da publicação.

### US25 — Gerenciar anúncios próprios
Como locador, quero listar, editar e excluir minhas ferramentas.

**Origem:** RF17, RF18, RF19, RN13, RNF04, RNF21 e RNF22.
**Critério verificável:** depois do login, `/meus-anuncios` lista somente as ferramentas do usuário autenticado; apresenta carregamento, lista vazia, falha e retry; permite abrir a edição e excluir mediante confirmação. Sem token a API responde 401; com token de outro usuário, edição e exclusão respondem 404 e não alteram dados.
**Evidência automatizada:** `cd backend && tutorial-env/bin/python manage.py test toolrent --verbosity 1` (17 testes aprovados, incluindo token, listagem isolada e operações próprias/entre usuários); `npm test` (49 testes aprovados, incluindo filtragem adicional no serviço); `npx tsc --noEmit` (sem erros). O estado de carregamento, falha e retry fica em `src/features/anuncios/screens/MeusAnunciosScreen.tsx`; o teste de utilidade não foi realizado.

## EP04 — Solicitação e reserva

### US26 — Solicitar aluguel
Como locatário, quero escolher datas e solicitar uma reserva.

### US27 — Calcular preço
Como usuário, quero conhecer o valor estimado antes de confirmar.

**Origem:** RF26, RF27, RF28, RF29, RNF04, RNF08, RNF16 e RNF21.

**Critério verificável:** a solicitação exige início e devolução futuros e válidos, devolução posterior ao início e duração igual ou superior ao período mínimo; entradas inválidas não chamam o repositório HTTP. O formulário mostra duração, estimativa com diária/semanal e estados de carregamento, envio, sucesso e falha. A API autenticada recalcula o valor e rejeita datas inválidas, anúncio indisponível, aluguel próprio e conflito de datas.

**Evidência:** `tests/servicos.test.mjs` valida que datas malformadas, passadas, iguais, invertidas e período abaixo do mínimo não chamam o repositório; `tests/dominio.test.mjs` cobre duração e preço; `npm test` (55 testes aprovados); `npx tsc --noEmit` (sem erros); `cd backend && tutorial-env/bin/python manage.py test toolrent --verbosity 1` (21 testes aprovados). A devolução é tratada como limite final não incluído no cálculo dos dias.

**Registro de utilidade:** não foi conduzido teste com participante externo ao desenvolvimento.

**Defeito separado:** `npm run lint` não conclui por 11 erros e 3 avisos em arquivos preexistentes, fora do fluxo de solicitação. Nenhum diagnóstico do lint apontou a nova tela; revisar a configuração e os diagnósticos existentes em uma tarefa de qualidade separada.

### US28 — Validar disponibilidade
Como sistema, quero impedir períodos inválidos ou conflitantes.

### US29 — Aprovar solicitação
Como locador, quero aceitar ou recusar pedidos recebidos.

### US30 — Cancelar solicitação
Como locatário, quero cancelar antes da confirmação.

### US31 — Concluir aluguel
Como locador ou locatário autorizado, quero concluir uma reserva entregue e validada.

**Critério verificável:** qualquer participante autenticado pode confirmar explicitamente a conclusão após validar a entrega; a conclusão é persistida e não pode ser repetida. A data prevista de fim não conclui o aluguel automaticamente.
**Origem:** RF32 e RN26–RN28.
**Evidência automatizada (2026-12-02):** `cd backend && ./tutorial-env/bin/python manage.py test toolrent --verbosity 1` (33 testes aprovados), incluindo autorização, conclusão explícita persistida e rejeição de repetição; `npm test` (64 testes aprovados) e `npx tsc --noEmit`.
**Defeitos identificados:** nenhum nos testes executados.
**Necessidade pendente, não é defeito:** não foi conduzido teste de utilidade com participante externo ao desenvolvimento.

### US32 — Consultar painel de aluguéis
Como usuário, quero acompanhar solicitações feitas e recebidas.

**Origem:** RF33, RF39 e RN20.
**Critério verificável:** a API autenticada retorna somente aluguéis em que o usuário é locatário ou proprietário da ferramenta; a tela separa solicitações realizadas e recebidas, filtra por data de início (todas, próximas ou anteriores) e atualiza ao abrir, pelo botão e pelo gesto de puxar para atualizar. Erros de carregamento são informados e permitem tentar novamente.
**Evidência automatizada (2026-11-28):** `cd backend && tutorial-env/bin/python manage.py test toolrent --verbosity 1` (23 testes aprovados); `npm test` (58 aprovados, 0 falhas); `npx tsc --noEmit` (sem erros). O endpoint `GET /api/alugueis` sem sessão respondeu HTTP 401; o teste de API autenticada confirma que o usuário recebe somente solicitações em que participa como locatário ou locador.
**Defeitos identificados:** nenhum nas validações executadas.
**Necessidade pendente (não é defeito):** teste de utilidade com participante externo ao desenvolvimento. Não foi realizado nesta entrega; portanto, não há observações de participante. Se realizado, apresentar uma tarefa sem explicar a tela antes e registrar observações sem induzir respostas.
**Mudanças de requisito:** nenhuma identificada durante a implementação; filtros de data e meios de atualização foram confirmados para esta história.

## EP05 — Negociação, contato e avaliação

### US33 — Negociar valor
Como locador ou locatário, quero trocar propostas relacionadas ao aluguel.

### US34 — Conversar com o participante
Como usuário, quero enviar mensagens ao outro participante.

**Origem:** US33, US34, RF34, RF35 e RN29, RN30, RN34.
**Critério verificável:** a conversa é acessível a partir de cada aluguel; somente seus participantes autenticados podem consultar e enviar; mensagens e propostas são exibidas em ordem cronológica e vinculadas ao aluguel; mensagens exigem texto, propostas exigem valor positivo com até duas casas decimais. Um envio idêntico do mesmo participante é rejeitado, e a repetição só ocorre por ação explícita de reenvio de uma mensagem própria da mesma conversa. Após confirmação da API, a nova mensagem ou proposta aparece no histórico e a interface confirma o envio; se a API falhar, o texto e o valor preenchidos permanecem disponíveis para nova tentativa. O histórico pode ser atualizado sem apagar o rascunho.
**Evidência automatizada (2026-11-28):** `cd backend && tutorial-env/bin/python manage.py test toolrent --verbosity 1` (29 testes aprovados); `npm test` (61 aprovados, 0 falhas); `npx tsc --noEmit`; `cd backend && tutorial-env/bin/python manage.py check`; `cd backend && tutorial-env/bin/python manage.py makemigrations --check --dry-run` (sem erros). Os testes cobrem autenticação, participação, vínculo, ordenação, validação e reenvio explícito.
**Defeitos identificados:** nenhum nas verificações executadas.
**Necessidade pendente (não é defeito):** não foi conduzido teste de utilidade com participante externo ao desenvolvimento. Caso seja realizado, apresentar a tarefa sem explicar a tela antes e registrar observações sem induzir respostas.
**Clarificação do requisito durante a execução:** a repetição de conteúdo idêntico ficou bloqueada por padrão e depende de confirmação explícita, conforme decisão registrada para esta entrega.
**Complemento de entrega (2026-12-02):** o critério de confirmação do envio e preservação do rascunho em falhas foi incorporado a esta história a partir do escopo desta entrega.
**Evidência automatizada (2026-12-02):** `npm test` (62 aprovados, 0 falhas); `npx tsc --noEmit` (sem erros). O teste `adicionarNegociacaoConfirmada atualiza o histórico em ordem sem duplicar o registro` verifica inclusão/atualização ordenada da resposta confirmada; na interface, os campos só são limpos após a resposta de sucesso da API e o erro de envio mantém seus valores.
**Defeitos identificados:** nenhum nas verificações executadas.
**Necessidade pendente (não é defeito):** não foi conduzido teste de utilidade com participante externo ao desenvolvimento; se realizado, apresentar a tarefa sem explicar a tela antes e registrar observações sem induzir respostas.

### US35 — Avaliar aluguel
Como participante autorizado, quero avaliar uma locação concluída.

**Origem:** US31, RF36, RF37, RN31, RN32 e RN33.
**Critério verificável:** somente participantes autenticados avaliam aluguel concluído; a nota é obrigatória e inteira de 1 a 5, o comentário é opcional e limitado a 500 caracteres, valores inválidos não são enviados e o aluguel recebe no máximo uma avaliação.
**Evidência automatizada (2026-12-02):** `cd backend && ./tutorial-env/bin/python manage.py test toolrent --verbosity 1` (33 testes aprovados); `npm test` (64 testes aprovados, 0 falhas); `npx tsc --noEmit`; `cd backend && ./tutorial-env/bin/python manage.py check`; `cd backend && ./tutorial-env/bin/python manage.py makemigrations --check --dry-run` (sem erros). Cobertos bloqueio pré-conclusão, autorização, conclusão explícita única, nota/comentário inválidos, avaliação única e validação no serviço antes da chamada ao repositório.
**Defeitos identificados:** nenhum nas verificações executadas.
**Necessidade pendente, não é defeito:** não foi conduzido teste de utilidade com participante externo ao desenvolvimento; portanto, não há observações de participante.
**Clarificação de requisito registrada:** a conclusão exige confirmação explícita de participante após entrega e validação; não é automática pela data prevista. A avaliação fica disponível somente após essa confirmação.
**Ponto a priorizar:** RF37 e RN33 mencionam avaliação por avaliador/participante, enquanto o modelo atual permite somente uma avaliação total por aluguel (`OneToOneField`). Confirmar se o produto pretende uma avaliação no total ou uma por participante; os testes atuais verificam o limite global.

### US36 — Consultar avaliações
Como usuário, quero ver média e comentários relevantes.

## EP06 — Qualidade não funcional

### US37 — Garantir tipagem e contratos
Como equipe, queremos tipos de domínio e validação de respostas de API.

### US38 — Tratar estados assíncronos
Como usuário, quero ver carregamento, vazio, falha, tentativa e sucesso.

### US39 — Garantir acessibilidade
Como usuário com tecnologia assistiva, quero navegar e preencher formulários com rótulos e feedback claros.

### US40 — Garantir responsividade
Como usuário de diferentes telas, quero usar o aplicativo sem cortes ou overflow.

**Origem:** RNF01, RNF03, RNF04, RNF06 e US40.

**Critério verificável:** fluxos principais continuam utilizáveis em viewports pequenos, médios e grandes, em web e mobile; não há conteúdo cortado, overflow horizontal ou teclado cobrindo campos. Filtros e ações possuem alvos utilizáveis de pelo menos 44 pontos.

**Evidência:** checklist e procedimento em `docs/auditoria-responsividade.md`; teste estático em `tests/responsividade.test.mjs`; ajuste dos filtros e ações de reenvio para alvos de 44 pontos; telas de solicitação e conversa usam `KeyboardAvoidingView`.

**Estado desta entrega:** auditoria documental preparada; teste com participante externo continua pendente, pois deve ser conduzido por pessoa que não participou do desenvolvimento.

### US41 — Garantir segurança
Como usuário, quero que dados sensíveis e ações sejam protegidos no cliente e no servidor.

### US42 — Garantir uso offline básico
Como usuário, quero consultar o último conteúdo disponível e receber avisos claros sobre escritas.

## EP07 — Testes, revisão e entrega

### US43 — Testar domínio e arquitetura
Como equipe, queremos testes puros para regras e dependências entre camadas.

### US44 — Testar API e persistência
Como equipe, queremos testes para endpoints, banco e casos de falha.

### US45 — Testar componentes e formulários
Como equipe, queremos testes essenciais de validação e interação.

**Evidência automatizada:** `npm test` inclui renderização e interação das telas de perfil, solicitação de aluguel e conversa. Os 16 casos identificados como `UI-PROFILE-*`, `UI-RENTAL-*` e `UI-CONVERSATION-*` verificam carregamento, erro/retry, validação, sucesso, preservação de valores e navegação; a matriz individual está em `docs/validacao.md`.

**Pendências:** expandir a automação renderizada para outros formulários/fluxos da aplicação. O teste de utilidade com participante externo ainda não foi conduzido; quando realizado, registrar defeitos e necessidades novas separadamente, sem instruir nem induzir respostas.

### US46 — Executar revisão acessível e responsiva
Como equipe, queremos um checklist executável de usabilidade e plataformas.

### US47 — Automatizar qualidade no CI
Como equipe, queremos lint, tipagem e testes em Pull Requests e pushes.

### US48 — Documentar entrega
Como equipe, queremos README, arquitetura, API, execução e decisão final atualizados.

### US49 — Demonstrar e versionar
Como equipe, queremos uma prévia demonstrável e um registro de entrega.

### US50 — Conduzir retrospectiva
Como equipe, queremos evidências do que funcionou e melhorias futuras.

## Registro de qualidade da entrega de exploração

### Defeitos registrados

- O lint geral do projeto possui erros preexistentes de React Hooks em telas fora desta entrega. Esses erros não são falhas desta implementação e devem ser tratados como defeito separado.
- A entrega não inclui implementação visual ou testes automatizados de navegador. Essa lacuna não altera os critérios unitários da busca e dos filtros.

### Necessidades novas

- RF23 e US18 — implementar filtro por localização/cidade na exploração.
- Conduzir teste de utilidade somente após estabilizar o fluxo completo, com participante externo ao desenvolvimento e execução da tarefa sem instruções sobre a tela.
- Registrar observações do teste de utilidade de forma neutra, sem indicar respostas ao participante.

### Registro de utilidade

- Não houve teste de utilidade nesta entrega, portanto não há observações, respostas induzidas ou participantes registrados.
- A condição para realização futura é o participante ser externo ao desenvolvimento e receber apenas a tarefa, sem explicação prévia da tela.

### Mudanças de requisito

- Não houve mudança em RF20, RF21, RF22 ou RF24 durante esta entrega.
- Alterações futuras de critérios devem ser incluídas em uma nova história priorizada antes da implementação.

## Registro de qualidade da entrega de cache da exploração

- **Origem:** US15, US16, US17; RF21, RF22 e RN17–RN19; RN35.
- **Critério verificável:** listagens públicas são cacheadas por URL de consulta com TTL de 30 segundos. Consultas com filtros diferentes usam chaves distintas; criar, editar ou excluir ferramentas invalida o cache. Respostas de consultas iniciadas antes da invalidação não repopulam o cache.
- **Evidência automatizada (2026-12-02):** `node --import tsx --test tests/queryCache.test.mjs tests/ferramentaHttpCache.test.mjs tests/exploracao.test.mjs` (12 testes aprovados); `npm test` (67 testes aprovados, 0 falhas); `npx tsc --noEmit` (sem erros); `cd backend && tutorial-env/bin/python manage.py test toolrent --verbosity 1` (29 testes aprovados); `git diff --check` (sem erros).
- **Defeitos identificados:** nenhum nas verificações executadas.
- **Necessidade pendente, não é defeito:** não foi conduzido teste de utilidade com participante externo ao desenvolvimento.
- **Mudanças de requisito:** o cache e suas regras de chave, validade e invalidação foram incorporados aos critérios de US16/US17 no backlog e formalizados em RN35; nenhuma necessidade nova ficou sem registro.

## Registro de qualidade da entrega de gerenciamento de ferramentas próprias

### Defeitos registrados e corrigidos

- A tela carregava a listagem pública completa e filtrava por `usuario_id` somente no cliente. A listagem de ferramentas próprias agora usa endpoint autenticado e filtrado pelo usuário identificado no token.
- `PATCH` e `DELETE` aceitavam alterações sem autenticação e sem verificar propriedade. As operações de criação, edição e exclusão agora exigem token assinado e só operam sobre ferramentas do usuário autenticado.
- O retry da tela de anúncios podia depender de remontagem da rota. Agora executa novamente a consulta e a tela recarrega ao voltar da edição.

### Necessidades novas

- Nenhuma necessidade fora do escopo de US25 foi identificada. Mudanças de requisito devem voltar ao backlog para priorização antes da implementação.

### Registro de utilidade

- Não foi conduzido teste de utilidade nesta entrega. Se realizado, deve envolver participante externo ao desenvolvimento, apresentar a tarefa sem explicar a tela e registrar observações sem induzir respostas.

### Mudanças de requisito

- Não houve mudança nos requisitos de US25 durante esta entrega.
