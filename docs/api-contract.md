# Contrato da API ToolRent

Base local: `http://localhost:8001/api`. JSON usa campos em `snake_case`; datas usam `YYYY-MM-DD`.
Rotas privadas recebem `Authorization: Bearer <token>`. O token é assinado pelo Django, mantém o formato
atual da aplicação e expira após 24 horas.

Erros de regra de negócio retornam `400` com `{ "detail": "..." }`; token ausente ou inválido retorna `401`;
recurso inexistente retorna `404`; tentativa de excluir anúncio com aluguel retorna `409`. Erros de validação
de tipo/campos retornam `422`.

## Autenticação e perfil

| Método | Caminho | Acesso | Descrição |
| --- | --- | --- | --- |
| `POST` | `/usuarios` | Público | Cadastro; CPF e telefone são guardados somente com dígitos |
| `POST` | `/login` | Público | Login; retorna os dados do usuário, token e `expira_em` |
| `POST` | `/recuperar-senha` | Público | Envia código por e-mail; resposta não revela se o e-mail existe |
| `POST` | `/redefinir-senha` | Público | Redefine a senha com token de recuperação |
| `GET` | `/usuarios/me` | Token | Consulta o perfil associado ao token |
| `PATCH` | `/usuarios/me` | Token | Atualiza nome e/ou telefone; alterar senha exige `senha_atual` |

Os antigos endpoints de perfil por ID e de listagem de usuários não existem. Senha e hash nunca são incluídos nas
respostas. Nome, e-mail, CPF, telefone e senha são validados no cadastro; a senha deve ter ao menos oito caracteres.

O código de recuperação tem validade de uma hora por padrão (configurável por `PASSWORD_RESET_TIMEOUT`) e só
pode ser usado uma vez. Ele é enviado por e-mail e nunca retornado pela API. Em desenvolvimento, o backend usa
o console de e-mail do Django; configure as variáveis
`EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` e `EMAIL_USE_TLS` para
usar SMTP. A API sempre responde com a mesma mensagem genérica para e-mails existentes e inexistentes.

## Categorias e ferramentas

| Método | Caminho | Acesso | Descrição |
| --- | --- | --- | --- |
| `GET` | `/categorias` | Público | Lista categorias |
| `POST` | `/categorias` | Público | Cria categoria |
| `GET` | `/ferramentas` | Público | Lista ferramentas; aceita filtros de texto, categoria, disponibilidade, preço, localização e ordenação |
| `GET` | `/ferramentas/{id}` | Público | Consulta detalhes de uma ferramenta |
| `GET` | `/minhas-ferramentas` | Token | Lista anúncios do usuário autenticado |
| `POST` | `/fotos` | Token | Envia foto em `multipart/form-data`, campo `arquivo`; retorna ID e URL |
| `DELETE` | `/fotos/{id}` | Dono do upload | Descarta foto pendente e remove o arquivo |
| `POST` | `/ferramentas` | Token | Cria ferramenta, localização e vínculos de fotos em uma transação |
| `PATCH` | `/ferramentas/{id}` | Proprietário | Atualiza ferramenta e, opcionalmente, localização |
| `DELETE` | `/ferramentas/{id}` | Proprietário | Exclui anúncio sem aluguéis; com aluguel retorna `409` |

O upload aceita imagens JPEG, PNG, WebP ou GIF de até 5 MiB. O registro fica pendente e vinculado à conta que
enviou o arquivo. Para publicar, envie os IDs em `foto_ids` (de 1 a 6); o servidor rejeita fotos de outra conta,
IDs repetidos, fotos já vinculadas e URLs arbitrárias. A ferramenta, a localização e os vínculos são gravados na
mesma transação. Se uma etapa falhar, nenhum anúncio parcial é publicado; o app descarta os uploads pendentes,
que também não podem ser associados a outra conta ou anúncio.

Na listagem, os parâmetros opcionais são `texto` (nome, marca, modelo, descrição e itens inclusos),
`categoria_id`, `disponibilidade` (`true`/`false`), `preco_min`, `preco_max`, `cidade`, `bairro`,
`ordenar` (`padrao`, `menor`, `maior`) e `excluir_usuario_id`. Os filtros são combináveis. Busca aceita até
200 caracteres; cidade e bairro, até 100 cada. Preços precisam ser números não negativos, a faixa mínima não
pode superar a máxima e ordenação/categoria/disponibilidade inválidas são rejeitadas. A resposta inclui cidade e
bairro do anúncio. Na criação e edição, os campos obrigatórios são validados, a conservação deve ser `Novo`,
`Excelente`, `Bom` ou `Usado`, a diária deve ser positiva com até duas casas decimais, o valor semanal é calculado
no servidor com 10% de desconto, o período mínimo deve ser 1, 3 ou 7 dias, caução deve ser booleana e a política
de cancelamento deve ser `Flexível`, `Moderada` ou `Rigorosa`.

## Aluguéis e conversa

| Método | Caminho | Acesso | Descrição |
| --- | --- | --- | --- |
| `POST` | `/alugueis` | Token | Solicita aluguel; o servidor calcula o valor total e registra o estado inicial |
| `GET` | `/alugueis` | Token | Lista aluguéis em que o usuário é locatário ou locador, incluindo o estado |
| `POST` | `/alugueis/{id}/transicao` | Participante autorizado | Recebe `acao`: `APROVAR`, `RECUSAR`, `CANCELAR` ou `CONCLUIR` |
| `GET` | `/alugueis/{id}/historico` | Participante | Lista as alterações de estado com responsável e data |
| `GET` | `/alugueis/{id}/conversa` | Participante | Lista mensagens e propostas do aluguel |
| `POST` | `/alugueis/{id}/conversa` | Participante | Envia mensagem/proposta ou reenvia uma mensagem própria |
| `GET` | `/alugueis/{id}/avaliacoes` | Participante | Lista as avaliações vinculadas ao aluguel |
| `POST` | `/alugueis/{id}/avaliacoes` | Participante | Registra nota de 1 a 5 e comentário opcional (até 500 caracteres) |

As respostas de aluguel incluem estado, locatário solicitante e datas de criação/atualização. O servidor rejeita
solicitação de aluguel próprio, datas inválidas ou conflitantes com aluguéis solicitados/aprovados, períodos menores
que o mínimo do anúncio e ferramentas indisponíveis. A criação e a verificação de conflito ocorrem enquanto a
ferramenta está bloqueada para escrita; bancos usados em produção devem suportar `SELECT ... FOR UPDATE`.

| Estado atual | Ação | Participante autorizado | Estado seguinte |
| --- | --- | --- | --- |
| `SOLICITADO` | `APROVAR` ou `RECUSAR` | Locador | `APROVADO` ou `RECUSADO` |
| `SOLICITADO` | `CANCELAR` | Locatário | `CANCELADO` |
| `APROVADO` | `CANCELAR` antes da data de início | Locador ou locatário | `CANCELADO` |
| `APROVADO` | `CONCLUIR` a partir da data de término | Locador ou locatário | `CONCLUIDO` |
| `RECUSADO`, `CANCELADO` ou `CONCLUIDO` | Nenhuma transição | — | Estado terminal |

Uma ação repetida ou incompatível com o estado atual retorna `409`; ações de outro participante retornam `403`.
Todas as transições e a criação inicial são registradas no histórico. Os aluguéis anteriores à máquina de estados
são tratados como acordos já confirmados: os que terminaram antes da migração ficam `CONCLUIDO`; os demais ficam
`APROVADO`. A migração registra esse estado inicial com responsável desconhecido.

Avaliações exigem participação, aluguel concluído e são únicas por avaliador e aluguel. Mensagens e propostas
derivam remetente e destinatário dos participantes autenticados. A conversa permanece acessível para consulta,
mas novos envios e reenvios são recusados após `RECUSADO`, `CANCELADO` ou `CONCLUIDO`; conteúdo idêntico exige
reenvio explícito enquanto a conversa estiver aberta e não pode ser editado por terceiros.
