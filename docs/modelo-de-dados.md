# Modelo de dados do ToolRent

Os modelos e as migrações estão em `backend/toolrent/`. O banco de desenvolvimento usa SQLite.

## Relacionamentos

- Um usuário pode anunciar várias ferramentas e solicitar vários aluguéis.
- Uma ferramenta pertence a um usuário e a uma categoria, pode ter várias fotos e no máximo uma localização.
- Um aluguel tem uma ferramenta e um locatário; o locador é o proprietário da ferramenta.
- Um aluguel pode ter mensagens e avaliações. Cada usuário pode avaliar o mesmo aluguel uma vez.

## Integridade no banco

| Modelo | Regra |
| --- | --- |
| Ferramenta | Preço diário maior que zero; preço semanal não negativo; período mínimo de pelo menos um dia |
| Aluguel | Fim igual ou posterior ao início; valor total não negativo; status inicial `SOLICITADO`; conflitos evitados com bloqueio da ferramenta durante a solicitação |
| Avaliacao | Nota entre 1 e 5; uma avaliação por usuário e aluguel |
| Negociacao | Remetente e destinatário devem ser pessoas diferentes |
| Localizacao | No máximo uma localização por ferramenta |

As regras de preço, período, avaliação e remetente/destinatário também são verificadas por constraints no banco,
além das validações da API. O status do aluguel aceita `SOLICITADO`, `APROVADO`, `RECUSADO`, `CONCLUIDO` e
`CANCELADO`.

## Exclusão e histórico

O relacionamento de aluguel para ferramenta usa `PROTECT`: um anúncio com aluguéis não pode ser excluído,
para preservar o histórico. A API responde `409` e orienta a marcar o anúncio como indisponível. Ferramentas sem
aluguéis ainda podem ser excluídas; suas fotos e localização seguem as regras de exclusão em cascata definidas
nos modelos.

## Índices

Há índices para busca por disponibilidade/categoria, proprietário, preço, localização, aluguéis por ferramenta e
status, aluguéis por locatário e conversas por aluguel/data.

Na migração da máquina de estados, aluguéis existentes são considerados acordos confirmados: períodos encerrados
antes da migração são classificados como `CONCLUIDO`; períodos atuais ou futuros, como `APROVADO`. A migração
também registra o estado inicial no histórico, sem atribuir a transição a um usuário.

Depois de clonar o projeto, aplique as migrações com `python manage.py migrate` dentro de `backend/`.
