# Auditoria de responsividade e interface universal

## Objetivo

Validar o ToolRent em web e mobile sem explicar previamente os caminhos das tarefas ao participante externo.

## Matrizes de execução

| Plataforma | Viewport ou dispositivo | Contexto |
| --- | --- | --- |
| Web | 320 x 568 | largura pequena |
| Web | 768 x 1024 | largura média |
| Web | 1280 x 800 | largura grande |
| Mobile | Android compacto | teclado fechado e aberto |
| Mobile | iOS compacto | teclado fechado e aberto |

## Tarefas neutras

1. Encontre uma ferramenta disponível e abra os detalhes.
2. Solicite aluguel com duas datas válidas.
3. Abra os aluguéis realizados e enviados.
4. Abra uma conversa e envie uma mensagem.
5. Abra uma conversa e envie uma proposta.
6. Atualize o perfil.
7. Publique um anúncio com fotos e localização.

Não informar ao participante quais filtros, botões ou telas devem ser utilizados.

## Checklist observável

- Não existe overflow horizontal.
- Conteúdo de texto não é cortado.
- A área segura protege cabeçalhos e barras inferiores.
- Campos permanecem visíveis com o teclado aberto.
- Botões e filtros possuem pelo menos 44 pontos de altura ou largura útil.
- Estados de carregamento, vazio, erro e sucesso são percebíveis.
- Navegação permanece utilizável após rotacionar o dispositivo.
- A interface não depende somente de cor.
- Formulários possuem rótulos, dicas e mensagens próximas aos campos.

## Registro de achados

Para cada achado validar:

| Campo | Conteúdo |
| --- | --- |
| Origem | RNF01, RNF03, RNF04, RNF06 ou US40 |
| Evidência | plataforma, viewport, captura ou descrição neutra |
| Critério observável | comportamento esperado e comportamento observado |
| Classificação | defeito de layout, necessidade nova ou alteração de requisito |

Mudanças de requisito não são defeitos e devem retornar ao backlog antes de implementação.
Defeitos bloqueadores impedem concluir a tarefa; defeitos não bloqueadores devem conter severidade e impacto.
