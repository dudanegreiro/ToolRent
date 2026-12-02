# Arquitetura do front-end do ToolRent

Este documento explica como as pastas de `src/` estão organizadas, quais regras de dependência a equipe combinou e por que algumas coisas foram feitas desse jeito.

## Estrutura de pastas

```text
src/
├── app/                  # Só rotas do Expo Router (cada arquivo reexporta uma tela)
├── features/
│   ├── auth/             # Login, cadastro e dados do usuário
│   │   ├── api/          # Implementação HTTP (chama o backend)
│   │   ├── components/
│   │   ├── domain/       # Validação do perfil e política de acesso às rotas
│   │   ├── screens/     # Inclui a tela de edição do perfil
│   │   ├── services/    # Contratos e regras que usam os repositórios
│   │   └── types.ts
│   ├── alugueis/         # Reservas e conversa vinculada ao aluguel
│   │   ├── api/          # Repositórios HTTP de aluguéis e conversas
│   │   ├── domain/       # Regras puras de datas e períodos
│   │   ├── screens/      # Painel, solicitação e conversa
│   │   └── services/     # Regras de reserva, mensagens e propostas
│   ├── anuncios/         # Fluxo de criar anúncio e "Meus anúncios"
│   │   ├── components/
│   │   ├── domain/       # Regras puras (ex.: preço semanal)
│   │   ├── screens/
│   │   └── services/     # publicarAnuncio, listarMeusAnuncios
│   └── ferramentas/      # Home, explorar, detalhes, categorias, fotos e favoritos
│       ├── api/          # HTTP de anúncios, categorias e favoritos
│       ├── components/   # Cards, arte de fallback e painel responsivo de filtros
│       ├── domain/       # Políticas de cancelamento
│       ├── screens/
│       ├── services/
│       └── types.ts
└── shared/               # Coisas usadas por várias features
    ├── components/       # BottomNavBar e aviso de uso offline
    ├── apiRequest.ts     # Fluxo HTTP testável, cache offline e confirmação de escrita
    ├── formatacao.ts     # formatarMoeda
    ├── http.ts           # request() comum e endereço da API
    ├── offlineStatus.ts  # Estado global de conexão e aviso da cópia
    ├── remoteCache.ts    # Cache remoto por conta e consulta, com validade de 24 horas
    ├── remoteCacheStorage.ts # Persistência do cache com AsyncStorage
    ├── navigation.ts
    ├── session.ts
    └── sessionPolicy.ts  # Validade local da sessão
```

## Regras de dependência

1. **`src/app/` só tem rotas.** Cada arquivo tem uma linha, por exemplo `export { default } from '@/features/auth/screens/LoginScreen';`. A exceção é `_layout.tsx` e `index.tsx`, que são arquivos especiais do Expo Router.
2. **`domain/` e `services/` não importam React, Expo nem nenhuma biblioteca.** Eles também não importam `api/`, `screens/`, `components/`, `shared/http`, `shared/session` nem `shared/navigation`, porque esses usam `react-native` por dentro. Assim dá para testar com `node --test` sem abrir o app.
3. **`shared/` não importa nada de `features/`.** O `shared` é a base e as features usam ele, nunca o contrário.
4. **Não pode ter dependência circular entre features.** Hoje as dependências são estas:
   - `anuncios` usa `ferramentas`, porque o anúncio cria uma ferramenta, e `auth`, para usar a sessão nas telas privadas.
   - `ferramentas` usa `auth` para consultar a sessão e solicitar autenticação ao favoritar; a edição do perfil pertence a `auth`.
   - `auth` não usa nenhuma outra feature.
5. **Os imports usam o alias `@/`**, que aponta para `src/`. A única exceção está explicada na tabela de decisões abaixo.
6. **A navegação pública é aberta; ações e áreas da conta exigem sessão.** A home, exploração, categorias e detalhes podem ser acessados sem autenticação. O layout raiz protege perfil, anúncios próprios, aluguéis, conversa, solicitação de aluguel e etapas de publicação. Ao interceptar uma rota protegida, preserva o destino e os parâmetros para continuar após login ou cadastro. O login recebe um token assinado de 24 horas, enviado pelo `shared/http.ts`; a API valida a identidade para dados de usuário, uploads, publicação, edição e aluguel.
7. **Leituras HTTP mantêm uma cópia local por conta e consulta.** A cópia vale por 24 horas, é atualizada apenas após resposta bem-sucedida e é removida após escrita confirmada ou logout. Sem rede, uma cópia válida continua disponível e o aviso global mostra a última leitura e o horário em que foi salva; uma escrita sem resposta bem-sucedida nunca é apresentada como confirmada.

Essas regras são conferidas automaticamente pelo arquivo `tests/arquitetura.test.mjs`. Se alguém quebrar uma regra, o `npm test` falha e mostra qual arquivo está errado.

## Tabela de decisões

| Decisão | Motivo | Custo |
| --- | --- | --- |
| Organizar por funcionalidade (`features/auth`, `features/anuncios`, `features/ferramentas`) | Tudo de uma funcionalidade fica numa pasta só, então fica mais fácil achar e dividir o trabalho na equipe | Mais pastas e caminhos de import mais longos |
| Manter navegação de anúncios pública e proteger ações | Visitantes podem explorar o marketplace; login só é necessário para operações e áreas pessoais | Rotas privadas preservam o destino em um parâmetro de retorno validado |
| Persistir favoritos por usuário e ferramenta | A lista sobrevive a novas sessões e cada conta enxerga somente os próprios favoritos | A API exige token e impede registros duplicados |
| Deixar em `src/app/` só as rotas | O Expo Router transforma todo arquivo de `app/` em rota, então componentes e serviços não podem ficar lá | Cada tela tem um arquivo a mais, com uma linha |
| Criar um "repositório" (um `type` com as funções) e uma implementação HTTP separada | Os serviços recebem o repositório como parâmetro, então os testes passam uma versão falsa e não precisam do backend rodando | Mais arquivos por feature |
| Colocar regras puras em `domain/` | A conta do preço semanal estava repetida em duas telas. Agora existe uma função só, que é testada | Mais um lugar para procurar código |
| Usar `node --test` em vez de Jest | Já vem com o Node, não precisa instalar nem configurar nada | Não tem as ferramentas prontas do Jest, como mocks automáticos. O comando esconde um aviso do Node sobre o tipo dos arquivos `.ts` |
| Imports relativos com `.ts` dentro de `domain/` e `services/` (ex.: `'../domain/preco.ts'`) | O Node não entende o alias `@/` nem import sem extensão. Imports só de tipo (`import type`) podem usar o alias, porque o Node apaga eles | É uma exceção à regra do alias. Foi preciso ligar `allowImportingTsExtensions` no `tsconfig.json` |
| Cache remoto compartilhado na camada HTTP | Leituras e escritas de todas as funcionalidades precisam manter o mesmo comportamento offline; o cache é isolado por usuário e consulta | Cópias expiram em 24 horas e são invalidadas após gravações confirmadas |
| Tipos e políticas de cancelamento ficam em `ferramentas`, e não em `anuncios` | A tela de detalhes da ferramenta também usa as políticas. Se ficassem em `anuncios`, as duas features iam importar uma da outra | `anuncios` depende de `ferramentas` |
| Tirar `db.sqlite3`, `media/` e `__pycache__` do Git | São arquivos gerados. O banco é binário e dava conflito sempre que duas pessoas mexiam | Cada pessoa precisa rodar `python manage.py migrate` para criar o banco. As categorias padrão são criadas pelas migrations `0005` e `0013` |
| `SECRET_KEY` e `DEBUG` no arquivo `backend/.env`, lido com `python-dotenv` | Credencial não deve ficar no GitHub | Uma dependência a mais. Quem clonar precisa copiar o `.env.example` |

## O que foi deixado como estava e por quê

- **A tela de detalhes continua concentrada em um arquivo.** A exploração foi dividida entre `HomeScreen`, `ListingCard`, `ToolArtwork` e `ExplorationFilters` para manter o layout responsivo e os filtros isolados.
- **Os estilos repetidos (cores, espaçamentos) continuam em cada tela.** Os tokens de tema são tarefa da Pessoa 2.
- **As validações dos formulários existentes continuam nas telas.** A validação do perfil fica em `features/auth/domain/profileValidation.ts` e sua atualização em `features/auth/services/profileService.ts`; os testes ficam em `tests/` com nome terminado em `.test.mjs`.
- **Os componentes com nome em inglês (`PriceForm`, `AdDetailsForm`) não foram renomeados.** Renomear só trocaria nomes, sem melhorar o código.
- **A autorização não é global para toda a API.** Listagem, criação, edição e exclusão de ferramentas próprias usam token assinado e verificam a propriedade. As rotas de perfil e outras operações ainda não possuem autorização global.
- **O `ALLOWED_HOSTS` do Django continua com um IP fixo da rede local.** Ele é usado para testar no celular. Se o IP mudar, é preciso editar o `settings.py`.
- **O Pillow não entrou no `requirements.txt`.** O modelo `Foto` usa `FileField`, que não precisa do Pillow. Se um dia virar `ImageField`, é só adicionar.
- **A chave antiga do Django ainda aparece no histórico do Git.** Ela era só de desenvolvimento, mas cada pessoa deve gerar uma chave nova no seu `.env`.
