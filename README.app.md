# ♟️ Xadrez em Trilha

App de xadrez no estilo Duolingo para sair da faixa dos ~400 de rating: aulas curtas, problemas, revisão espaçada e dois professores com personalidade própria. Tudo em português do Brasil, falando contigo com "tu".

- **Mestre Fischer** — um peixe rabugento (mas de bom coração) que ensina **ataque e tática**.
- **Mestre Torre** — uma torre de pedra com cara de sábio que ensina **base e segurança**.

PWA em React + TypeScript (strict) + Vite, `chess.js`, `react-chessboard`, Stockfish WASM em Web Worker, Web Speech API. Sem backend: o progresso fica no `localStorage` do aparelho. Pronto para virar app Android com Capacitor.

> Este arquivo é a documentação do app. O `README.md` do repositório continua sendo o do perfil do GitHub.

## Como rodar

Requisitos: Node 20+ (testado com Node 22).

```bash
npm install
npm run dev          # abre em http://localhost:5173
```

Outros comandos:

| Comando | O que faz |
|---|---|
| `npm run validate:content` | Valida **todas** as aulas e problemas: schema (zod), FENs, lances legais, mates, sufixos `+`/`#`, quantidades mínimas, nomes escritos "na mão" e variáveis desconhecidas. |
| `npm run validate:engine` | (mais lento) Confere com o Stockfish se as respostas das perguntas e dos problemas são mesmo boas. |
| `npm test` | Testes (vitest) de XP, corações, sequência diária, revisão espaçada e notação. |
| `npm run typecheck` | TypeScript estrito. |
| `npm run build` | Copia o Stockfish, valida o conteúdo, checa os tipos e gera `dist/` (PWA). |
| `npm run preview` | Serve o `dist/` para testar o build. |
| `npm run icons` | Gera os PNGs do app a partir de `public/icon.svg` (precisa do Playwright). |

O Stockfish (`stockfish` do npm, versão *lite single-thread*, ~1,7 MB) é copiado de `node_modules` para `public/stockfish/` por `scripts/copy-stockfish.mjs` (roda sozinho no `dev` e no `build`).

## Mapa do projeto

```
content/
  chapters/01..07-*.json   as 7 aulas-capítulo (5 aulas cada)
  problems/cap1..cap7.json problemas por capítulo (≥ 40 cada)
src/
  features/
    characters/   characters.ts (NOMES!), avatares SVG, balão de fala
    content/      schema zod, loader, nomes dos temas
    lesson/       player de aulas (fala, posição, animar, pergunta, problemas)
    problems/     resolução de problemas (várias jogadas, dica, erro comum)
    progress/     xp, corações, sequência, revisão espaçada, store (zustand)
    trail/ review/ freeplay/ placement/ profile/ vsengine/   as telas
    engine/       Stockfish em Web Worker
    audio/        sons (Web Audio) e voz (Web Speech)
  shared/         detectores táticos e notação em português
tools/            validadores e geradores de problemas (não vão para o app)
```

## Renomear os professores

**Um único lugar:** `src/features/characters/characters.ts`. Muda o campo `nome` (e `apelido`) de `fischer` ou `torre` e pronto — a trilha, as aulas, o perfil e o botão de estudar usam esses nomes.

Nos textos das aulas nunca se escreve o nome direto; usa-se uma variável:

| Variável | Vira |
|---|---|
| `{{fischer}}` | nome do Mestre Fischer |
| `{{torre}}` | nome do Mestre Torre |
| `{{nome}}` | nome de quem está falando na aula |

O `validate:content` reclama se encontrar o nome escrito sem variável. Também é lá que ficam o tom e a velocidade da voz de cada um (`voz`).

## Adicionar ou editar uma aula

Cada capítulo é um JSON em `content/chapters/`. Os campos mais importantes:

```jsonc
{
  "id": "cap3", "ordem": 3, "titulo": "Garfos", "subtitulo": "…", "icone": "🍴",
  "professor": "fischer",             // quem ensina o capítulo (fischer | torre)
  "passaBastao": "…",                 // fala do professor ANTERIOR, se o professor mudou
  "conjuntoProblemas": "cap3",        // arquivo content/problems/cap3.json
  "aulas": [ { "id": "c3-a1", "titulo": "…", "resumo": "…", "duracaoMin": 3, "passos": [ … ] } ]
}
```

Tipos de passo (`tipo`):

- `fala` — o professor fala: `{ "tipo": "fala", "texto": "…", "expressao": "neutro|feliz|pensativo|triste" }`
- `posicao` — mostra um tabuleiro (`fen`), com `setas` e `casas` coloridas (`verde|vermelho|azul|amarelo`).
- `animar` — toca lances (`lances` em SAN) um por um. Sem `fen`, continua da última posição mostrada.
- `pergunta` — o aluno joga no tabuleiro: `fen`, `corretos` (lista de SAN), `dica`, `erroComum` (explicação do erro mais comum), `feedback { acerto, erro }`, e opcionalmente `errosEspecificos` (texto para um lance errado específico) e `conceito: true` (pergunta de alinhamento/ideia em que o Stockfish não precisa concordar).
- `problemas` — 4 ou 5 problemas de um tema: `{ "conjunto": "cap3", "tema": "garfo-cavalo", "quantidade": 5, "inicio": 0 }`. Cada aula termina com um desses.

Regras: 8 a 14 passos por aula; 5 aulas por capítulo. Depois de editar, roda `npm run validate:content`. Escreve os lances em SAN com `+`/`#` quando for o caso (o validador confere). O app mostra os lances na notação brasileira (R, D, T, C, B), mas o JSON usa SAN em inglês.

### Problemas

Cada problema (`content/problems/capN.json`):

```jsonc
{ "id": "c3-garfo-cavalo-01", "fen": "…", "lances": ["e4f6"],   // UCI; 1º é teu, 2º do adversário, 3º teu…
  "aceitos": ["…"],                                              // outros 1ºs lances aceitos
  "temas": ["garfo-cavalo", "garfo"], "rating": 560,
  "dica": "…", "explicacao": "…", "erros": [{ "lance": "d1d8", "texto": "…" }],
  "enunciado": "Dá mate em 1 lance.",  "mateFinal": true }       // mateFinal: no último lance vale qualquer mate
```

Em qualquer lance teu, dar xeque-mate é sempre aceito. Os problemas atuais foram gerados por `tools/gen/*` e **verificados com chess.js + Stockfish** (veja "O que ficou de fora").

### Regenerar os problemas (opcional)

Os scripts em `tools/gen/` só servem para (re)criar `content/problems/`; o app não precisa deles. Eles usam o Stockfish em Node (`tools/engine.ts`) e guardam resultados intermediários em `tools/cache/` (ignorado pelo git):

```bash
npx tsx tools/gen/pool.ts        # partidas Stockfish contra Stockfish → pool de posições (demora)
npx tsx tools/gen/generate.ts --ch=1,2,3,4,5,6   # problemas táticos por tema (um capítulo por vez é mais rápido)
npx tsx tools/gen/endgames.ts    # finais do capítulo 7
npx tsx tools/gen/pastor.ts      # mate do pastor (ataque e defesa)
npm run build:problems           # junta tudo em content/problems/cap1..cap7.json
npm run validate:content && npm run validate:engine
```

## Gerar o APK com Capacitor

O `capacitor.config.ts` já está pronto (`appId: br.com.xadrezemtrilha.app`, `webDir: dist`). Precisa de Android Studio + JDK 17+.

```bash
npm run build                 # gera dist/
npx cap add android           # só na primeira vez (cria a pasta android/)
npx cap sync android          # copia o dist/ para o projeto Android
npx cap open android          # abre no Android Studio
```

No Android Studio: *Build ▸ Build Bundle(s) / APK(s) ▸ Build APK(s)* (para testar) ou *Generate Signed Bundle* (AAB para a Play Store). Atalhos: `npm run cap:sync` e `npm run cap:open`.

Antes de publicar: troca o `appId` se quiseres outro, cria o ícone adaptativo no Android Studio (*New ▸ Image Asset*, usa `public/icons/icon-512.png`), define `versionCode/versionName` em `android/app/build.gradle`, e escreve a política de privacidade (o app não coleta nada; tudo fica no aparelho).

## Como o app funciona (resumo)

- **Trilha:** 7 capítulos, 5 aulas cada; aula `n` abre ao concluir a `n-1`. O teste de nível opcional libera capítulos.
- **XP e níveis:** 20 XP por aula (−2 por erro, +10 se perfeita), 3–5 por problema.
- **Corações:** 5; errar em aula custa 1; volta 1 a cada 30 min ou a cada 5 acertos em revisão/treino.
- **Sequência:** dias seguidos com atividade; o app avisa quando está em risco.
- **Revisão espaçada:** erros viram cartas (caixas de 15 min, 1, 3, 7, 16 e 35 dias).
- **Treino livre** por tema e **Jogar contra o Stockfish** (5 níveis baixos) com análise: os 3 piores lances, com link para o capítulo que ensina o erro.

## O que ficou de fora / limites conhecidos

- **Problemas do Lichess:** o download do banco (`database.lichess.org`) foi bloqueado no ambiente em que o app foi construído. Os problemas foram **gerados localmente** (partidas do Stockfish + detectores táticos) e cada um foi validado com chess.js e conferido com o Stockfish. São bons, mas não são problemas "humanos" do Lichess. Se quiseres trocar, basta gerar `content/problems/capN.json` no mesmo formato.
- **Voz:** usa as vozes que o aparelho oferece em pt-BR; a qualidade e a diferença de tom entre os professores variam por aparelho e navegador.
- **Promoção de peão:** sempre vira dama.
- O APK **não foi gerado nem testado** (sem Android SDK no ambiente de desenvolvimento).
