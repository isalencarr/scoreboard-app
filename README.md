# Scoreboard

Placar esportivo em tempo real: crie um jogo, controle o placar pelo celular e
transmita a tela pública para o público.

React + Vite + Supabase (Postgres, Realtime e Auth).

## Configuração

```bash
bun install
cp .env.example .env   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
bun run dev
```

Aplique as migrações de `supabase/migrations/` no projeto Supabase (via
`supabase db push` ou colando o SQL no editor do painel).

### Login por e-mail (link mágico)

O login é sem senha: o usuário informa o e-mail e recebe um link de acesso.

No painel do Supabase, em **Authentication > URL Configuration**:

- **Site URL**: a URL de produção (ex.: `https://seu-app.netlify.app`)
- **Redirect URLs**: adicione `http://localhost:5173/auth/callback` e
  `https://seu-app.netlify.app/auth/callback`

O remetente padrão do Supabase tem limite de poucos e-mails por hora — para uso
real, configure SMTP próprio em **Authentication > Emails > SMTP Settings**.

A tela de login também aceita um código de 6 dígitos como alternativa ao link.
Para que o código apareça no e-mail, inclua `{{ .Token }}` no template de
**Magic Link** em **Authentication > Emails**.

## Placar: cores e regras

**Cores dos times.** Cada jogo guarda `home_team_color` e `away_team_color`
(hex `#rrggbb`). A cor do texto não é configurável: o placar calcula a
luminância relativa da cor do time pela WCAG 2.1 e escolhe preto ou branco,
o que der mais contraste — então nenhuma combinação sai ilegível. Se a cor
escolhida for quase igual ao fundo do placar, a faixa recebe um contorno
sutil. As cores são definidas ao criar o jogo e podem mudar durante a
partida pelo painel de controle; o placar público acompanha em tempo real.

**Períodos e prorrogação.** O indicador mostra `Q1`..`Q4` na regulamentação
e `OT1`, `OT2`, … nas prorrogações, calculado como
`period - total_periods`.

**Bônus (situação de penalização).** Seguindo a FIBA, a partir da 5ª falta
coletiva no período o time entra em bônus e o placar exibe o selo `BÔNUS`
ao lado da contagem de faltas desse time. As faltas coletivas zeram a cada
troca de quarto, mas **não** zeram ao entrar na prorrogação nem entre
prorrogações, porque cada OT é extensão do 4º quarto para efeito de faltas
coletivas.

O limite fica em `bonus_foul_limit` (padrão 5) e é editável na criação do
jogo. Use 4 se preferir que o indicador avise um lance antes, quando o time
ainda está a uma falta de ser penalizado.

Voltar um período pelo controle não restaura a contagem anterior de faltas
— ela não é armazenada por período, então quem opera ajusta à mão.

## Ações da partida

Cada ação do placar é uma função do banco, não uma sequência de chamadas do
navegador: ela confere a permissão, trava a linha do jogo, calcula o valor
novo e grava o evento do log na mesma transação.

| Função | O que faz |
| --- | --- |
| `score_points` | Soma pontos (de -3 a 3) e registra o evento |
| `add_fouls` | Soma faltas coletivas |
| `change_period` | Avança ou volta período, com a regra de bônus da FIBA |
| `start_clock` / `stop_clock` / `reset_clock` | Cronômetro |
| `set_clock` | Ajuste manual, só com o cronômetro parado |
| `undo_last_action` | Desfaz a última pontuação ou falta |
| `finish_game_with_token` | Congela o placar final |
| `update_game_with_token` | Ficha: nomes, cores e limite de bônus |

O cliente manda a variação (`+2`), nunca o resultado. Assim dois operadores ao
mesmo tempo — ou um toque duplo durante atraso do tempo real — somam, em vez de
um sobrescrever o outro.

**Cronômetro.** A marcação de tempo é o `now()` do servidor. Antes vinha do
`new Date()` do aparelho de quem operava, então celular com relógio atrasado
deixava a mesa e a tela da transmissão com tempos diferentes.

**Desfazer.** Vale para a última pontuação ou falta ainda não desfeita; o
evento original fica no log, marcado em `undone_at`. Cronômetro e período não
são desfeitos: exigiria guardar o estado anterior inteiro, e meio desfeito é
pior que não desfeito.

**Prorrogação.** Avançar para além do último quarto entra na prorrogação e já
deixa o cronômetro com a duração do OT, parado. O botão "OT" do controle saiu:
ele exigia um estado inalcançável e nunca pôde ser clicado.

**Status.** O jogo entra em `live` na primeira pontuação ou quando o
cronômetro começa a correr. Antes nada mudava o status, então o filtro "Ao
vivo" ficava sempre vazio.

## Dados e permissões

| Tabela                | Leitura                  | Escrita                               |
| --------------------- | ------------------------ | ------------------------------------- |
| `games`               | pública                  | dono (RLS) ou control_token (funções)  |
| `game_events`         | só o dono                | só pelas funções de ação               |
| `game_control_tokens` | só o dono                | trigger na criação e rotação pelo dono |

`games.user_id` aponta para `auth.users`.

O placar público lê um jogo por `get_public_game(id)`, que devolve o estado sem
`user_id` e com um `is_owner` calculado para quem perguntou. As mudanças chegam
por broadcast: um gatilho em `games` publica o mesmo estado no tópico
`game:<id>`, e a política de `realtime.messages` deixa `anon` escutar tópicos
de jogo, sem poder publicar neles.

Esse arranjo existe para poder fechar a leitura da tabela. `postgres_changes`,
que era o tempo real daqui, só entrega a linha que o papel do assinante
poderia ler por SELECT — como quem assiste não tem conta, isso obrigava a
deixar `games` legível por `anon`, e leitura aberta por linha é leitura aberta
para listar tudo. Com o fanout fora da tabela, o SELECT pode sair sem levar o
ao vivo junto.

A leitura de `games` ainda é pública neste momento: fechá-la é a migração
`close_public_game_read`, que só pode ser aplicada depois que esta versão do
app estiver em produção, porque banco e app dividem o mesmo projeto Supabase.

A publicação do Realtime para o log de eventos é criada por migração, não
pelo painel: quem recriar o banco a partir de `supabase/migrations/` não fica
com um app mudo e sem causa aparente.

O log de eventos saiu da leitura pública: ele só é lido na área do dono e o
placar público não usa. As funções de ação gravam nele sem depender disso,
porque rodam como `SECURITY DEFINER`.

Escrever no log também virou exclusividade dessas funções. Antes o dono
autenticado podia inserir evento direto na tabela, com tipo, valor e payload à
escolha — dava para registrar um "jogo finalizado 99 x 0" que nunca aconteceu.
E o formato do `payload` passou a ser conferido por tipo de evento, porque o
desfazer lê `previous_score` e `previous_fouls` para reverter: uma pontuação
gravada sem essas chaves não seria desfeita, e o operador descobriria no meio
do jogo. A conferência vale só do que entra daqui para frente; os eventos
antigos, gravados pelo cliente com outro formato, ficam como história.

Quem opera o placar não precisa de conta — o segredo é o `control_token` na
URL de controle, validado dentro de cada função. O token mora em
`game_control_tokens`, fora da tabela de leitura pública, e o dono pode girá-lo
com `rotate_control_token` quando o link vazar: o anterior para de valer na
hora.

`update_game_with_token` cuida só da ficha. Placar, faltas, período,
cronômetro e status saíram da lista: o status em especial permitia marcar
`finished` por fora, sem congelar o placar final e sem o evento de
encerramento.

Há dois tetos, os dois cobrados por trigger: 20 jogos por conta por hora e 40
ações por jogo a cada 10 segundos. O segundo é folgado para a mesa — são
quatro ações por segundo, e nem dois operadores juntos chegam lá — e corta por
ordens de grandeza o que um script faria com o token na mão. Nenhum dos dois é
limite de requisição de verdade, que precisaria de outra camada.

Jogos criados antes do multi-usuário ficam com `user_id` nulo — seguem
controláveis por quem tem o token, mas não aparecem em "Meus jogos".

## Organização do código

- `src/data/` — tudo que fala com o Supabase: o cliente e uma função por ação
  da partida. São funções soltas, sem estado do React.
- `src/lib/` — regras e formatação puras: cronômetro, período e bônus,
  contraste de cor, texto do log. É o que os testes cobrem.
- `src/hooks/` — só hooks de verdade, que guardam estado ou assinam algo.
- `src/components/`, `src/pages/`, `src/contexts/` — a interface.

As ações viviam em `hooks/useGameActions.js` sem serem hook, o que fazia
parecer que dependiam de um componente para rodar.

## Rotas

| Rota                      | Acesso                 | Descrição                           |
| ------------------------- | ---------------------- | ----------------------------------- |
| `/`                       | público                | Página inicial                      |
| `/login`                  | público                | Envio do link de acesso             |
| `/auth/callback`          | público                | Retorno do link mágico              |
| `/admin`                  | requer login           | Meus jogos, com filtro por status   |
| `/admin/games/:id`        | requer login (dono)    | Placar ao vivo, atalhos e histórico |
| `/history`                | requer login           | Meus jogos finalizados              |
| `/scoreboard/new`         | requer login           | Criação de jogo                     |
| `/scoreboard/:id`         | público                | Placar para transmissão             |
| `/scoreboard/:id/control` | token na URL, ou dono  | Painel do operador                  |

Depois do login o usuário cai em `/admin`. A página de um jogo reúne o que o
dono precisa: placar atualizado em tempo real, link e QR code do controle,
link do placar público e o log de eventos agrupado por dia.

O operador do placar não precisa de conta — basta o link de controle, que o
dono copia ou compartilha por QR code em `/admin/games/:id`.

## Branches e deploy

`staging` é a branch de integração: as branches de desenvolvimento nascem
dela e voltam para ela. `main` guarda o que está em produção e avança
recebendo `staging` na hora de publicar.

| Evento | O que acontece |
| --- | --- |
| push em `staging` | O Netlify constrói e publica o deploy de staging |
| tag `v*` na `main` | O GitHub Actions aciona o build hook, e o Netlify constrói a `main` e publica em produção |
| push em `main` | Nada: a construção do contexto de produção é cancelada |

Publicar uma versão:

```bash
git switch main && git merge --ff-only staging
git tag -a v1.2.0 -m "v1.2.0"
git push origin main v1.2.0
```

O workflow recusa tag que não seja a ponta da `main`. O build hook constrói a
ponta da branch, não o commit da tag, então os dois precisam ser o mesmo
commit para que vá ao ar o que foi marcado.

### O que precisa estar ligado fora do repositório

Os nomes do painel do Netlify mudaram: "Site" virou "Project" e os ajustes de
entrega contínua foram para dentro de **Developer settings**. Tudo o que
precisa ser ligado está na mesma página: **Project configuration > Developer
settings > Continuous deployment**.

**1. Branch deploys para `staging`.** Em **Branches and deploy contexts**,
clique em **Configure** e, em **Branch deploys**, escolha **All** ou adicione
`staging` na lista. Sem isso o Netlify não constrói a branch, e o push em
`staging` não publica nada. O endereço fica em
`staging--<nome-do-site>.netlify.app`.

**2. Um build hook para a produção.** Em **Build hooks**, clique em **Add
build hook**, dê um nome (`deploy de produção`, por exemplo) e aponte para a
branch `main`. O Netlify devolve uma URL — ela é o segredo, quem tiver a URL
consegue disparar um build. Guarde-a no GitHub, em **Settings > Secrets and
variables > Actions > New repository secret**, com o nome
`NETLIFY_BUILD_HOOK_URL`. É o único segredo que o workflow precisa.

**3. "Enforce deployment methods" desligado.** Na mesma página. Ligado, ele
exige que todo deploy de produção venha de push na branch de produção. Vem
desligado por padrão; só confira.

**4. A primeira publicação precisa do workflow na `main`.** O GitHub Actions lê
o workflow do commit que a tag aponta. Enquanto `staging` não entrar na `main`,
uma tag não dispara nada.

Repare no que *não* está na lista: token pessoal do Netlify, Project ID e as
variáveis do Supabase repetidas aqui. Quem constrói a produção é o próprio
Netlify, com as variáveis que já estão no painel dele; o build do workflow é
só um portão, e o pacote dele é descartado.

### Conferindo que funcionou

- Push em `staging`: o deploy aparece em **Deploys**, com o rótulo do branch.
- Push na `main`: deve aparecer um deploy **cancelado** ("Build canceled"),
  que é o `ignore` do netlify.toml agindo. Se esse build rodar até o fim, o
  `ignore` não pegou e a `main` está publicando sozinha.
- Tag `v*`: o run aparece em **Actions > Deploy production**, e logo depois um
  deploy de produção aparece no Netlify com o nome da tag como título.

## Relato de erro

Todo erro de ação da partida e todo erro de render chegam a `reportError`
([src/lib/errors.js](src/lib/errors.js)), que escreve no console com a
ação que falhou e o contexto dela. Um erro de render também não apaga mais a
tela: o anteparo em
[src/components/ErrorBoundary.jsx](src/components/ErrorBoundary.jsx) mostra um
aviso com botão de recarregar.

Não há envio para serviço nenhum, por decisão: nenhuma opção gratuita
compensava. Na prática isso quer dizer que você continua sabendo dos erros
pelo relato de quem usa, e o console serve só quando alguém abre o
inspetor. A tela em branco, essa sim, deixou de acontecer.

Se um dia entrar um destino remoto, ele muda só esse arquivo — e precisa
filtrar antes de enviar. O token de controle viaja em `?token=` na URL e quem
o tiver opera a partida; serviços de erro gravam a URL em cada evento. O mesmo
vale para `code`, `access_token` e `refresh_token`, do login.

## Testes

Os testes cobrem os módulos puros de `src/lib`: o cálculo do cronômetro, as
regras de período e bônus, o contraste das cores de time e o texto do log de
eventos. São as funções que aparecem na tela grande quando quebram.

```bash
bun run test        # roda uma vez
bun run test:watch  # reexecuta a cada alteração
```

O que está no banco não é coberto aqui: as funções de ação da partida vivem em
`supabase/migrations/` e são verificadas aplicando as migrações num Postgres
descartável.

O workflow `CI` roda lint, testes e build a cada push em `staging` e `main` e
em todo pull request. O deploy de produção repete os três como portão antes de
acionar o Netlify.

## Scripts

- `bun run dev` — servidor de desenvolvimento
- `bun run build` — build de produção
- `bun run lint` — ESLint
- `bun run test` — testes dos módulos puros
- `bun run test:watch` — testes em modo contínuo
- `bun run preview` — serve o build
