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
| `POST` | `/recuperar-senha` | Público | Solicita recuperação; resposta não revela se o e-mail existe |
| `POST` | `/redefinir-senha` | Público | Redefine a senha com token de recuperação |
| `GET` | `/usuarios/me` | Token | Consulta o perfil associado ao token |
| `PATCH` | `/usuarios/me` | Token | Atualiza nome e/ou telefone; alterar senha exige `senha_atual` |

Os antigos endpoints de perfil por ID e de listagem de usuários não existem. Senha e hash nunca são incluídos nas
respostas. Nome, e-mail, CPF, telefone e senha são validados no cadastro; a senha deve ter ao menos oito caracteres.

## Categorias e ferramentas

| Método | Caminho | Acesso | Descrição |
| --- | --- | --- | --- |
| `GET` | `/categorias` | Público | Lista categorias |
| `POST` | `/categorias` | Público | Cria categoria |
| `GET` | `/ferramentas` | Público | Lista ferramentas; aceita filtros de texto, categoria, disponibilidade, preço e ordenação |
| `GET` | `/ferramentas/{id}` | Público | Consulta detalhes de uma ferramenta |
| `GET` | `/minhas-ferramentas` | Token | Lista anúncios do usuário autenticado |
| `POST` | `/fotos` | Público | Envia foto em `multipart/form-data`, campo `arquivo` |
| `POST` | `/ferramentas` | Token | Cria ferramenta e localização; `usuario_id` deve corresponder ao token |
| `PATCH` | `/ferramentas/{id}` | Proprietário | Atualiza ferramenta e, opcionalmente, localização |
| `DELETE` | `/ferramentas/{id}` | Proprietário | Exclui anúncio sem aluguéis; com aluguel retorna `409` |

Na listagem, os parâmetros opcionais são `texto`, `categoria_id`, `disponibilidade`, `preco_min`, `preco_max`,
`ordenar` (`padrao`, `menor`, `maior`) e `excluir_usuario_id`. Na criação e edição, nome e descrição não podem
ficar vazios; preço diário deve ser positivo, preço semanal não pode ser negativo, período mínimo deve ser ao
menos um e a política de cancelamento deve ser `Flexível`, `Moderada` ou `Rigorosa`.

## Aluguéis e conversa

| Método | Caminho | Acesso | Descrição |
| --- | --- | --- | --- |
| `POST` | `/alugueis` | Token | Solicita aluguel; o servidor calcula o valor total |
| `GET` | `/alugueis` | Token | Lista aluguéis em que o usuário é locatário ou locador |
| `GET` | `/alugueis/{id}/conversa` | Participante | Lista mensagens e propostas do aluguel |
| `POST` | `/alugueis/{id}/conversa` | Participante | Envia mensagem/proposta ou reenvia uma mensagem própria |

O servidor rejeita solicitação de aluguel próprio, datas inválidas ou conflitantes e períodos menores que o mínimo
do anúncio. O modelo mantém status e datas de criação/atualização; os endpoints atuais de aluguel não os incluem
na resposta.
