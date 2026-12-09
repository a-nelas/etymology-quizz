# Etimologia: diariamente

Um jogo diário: uma palavra portuguesa por dia, e tens de adivinhar de que língua vem.
Depois de responder, vês o caminho que a palavra fez até ao português (por exemplo, *Sânscrito → Persa → Árabe → Português*),
a forma de origem e uma curiosidade.

Joga em **https://a-nelas.github.io/etymology-quizz/**

É um site estático (HTML + CSS + JS, sem compilação nem servidor), feito para o GitHub Pages.

## Funcionalidades

- Uma palavra nova todos os dias à meia-noite (hora local), a mesma para toda a gente na mesma data
- Duas tentativas por palavra: um palpite errado fica riscado e podes tentar outra vez
- Quatro opções credíveis: as erradas são línguas com que a certa se confunde facilmente (para uma palavra tupi, por exemplo, quimbundo, quíchua ou náuatle)
- As línguas por onde a palavra passou nunca aparecem como opção errada, por isso há sempre uma só resposta certa
- Mais de 200 palavras de 37 línguas, do árabe e do tupi ao inuíte, ao iorubá, ao tibetano e ao checo
- Estatísticas (jogadas, % de acertos, sequência atual e melhor sequência) e histórico das tuas palavras, guardados no `localStorage`
- Visual de biblioteca antiga em pixel art: estantes, luar pela janela, pó a flutuar, velas e um gato que dorme e reage às respostas
- Efeitos sonoros 8-bit, com botão para desligar (a escolha fica guardada)
- Adaptado a telemóvel e a quem prefere menos movimento (`prefers-reduced-motion`)
- Modo treino: `?date=2027-01-15` abre a palavra de qualquer dia sem mexer nas estatísticas

## Ficheiros

| Ficheiro | O que é |
| --- | --- |
| `index.html` | Estrutura da página |
| `style.css` | Estilos |
| `app.js` | Escolha da palavra do dia, lógica do jogo, estatísticas |
| `scene.js` | O cenário da biblioteca, desenhado num canvas em pixel art |
| `sfx.js` | Efeitos sonoros sintetizados com a Web Audio API (sem ficheiros de áudio) |
| `fonts/` | A fonte Pixelify Sans e a sua licença (SIL Open Font License) |
| `img/cat.png` | O gato, do [Pet Cats Pack](https://luizmelo.itch.io/pet-cat-pack) de LuizMelo (CC0) |
| `words.js` | A lista de palavras, a lista de línguas de origem e as opções erradas de cada língua |

## Correr localmente

Abre o `index.html` no navegador, ou serve a pasta:

```
python -m http.server 8000
```

## Publicar no GitHub Pages

1. Envia esta pasta para um repositório no GitHub.
2. No repositório, vai a **Settings → Pages**.
3. Em **Build and deployment**, escolhe **Deploy from a branch**, ramo `main`, pasta `/ (root)`.
4. O site fica disponível em `https://<utilizador>.github.io/<repositório>/` passado um minuto.

## Acrescentar palavras

Junta entradas ao fim de `WORDS` em `words.js`:

```js
{ word: "alface", answer: "arabic", chain: ["arabic"], etymon: "al-khass",
  meaning: "planta hortícola de folhas verdes",
  note: "Do árabe al-khass. ..." }
```

- `answer` é a chave de `ORIGINS` que conta como resposta certa.
- `chain` é o caminho até ao português, do mais antigo para o mais recente. Nenhuma língua desta lista aparece como opção errada.
- `avoid` (opcional) exclui mais línguas das opções erradas, para palavras em que outra opção também pudesse ser defendida.

Para uma língua nova, acrescenta-a a `ORIGINS` e a `DECOYS` (a lista das línguas com que se confunde, usadas como opções erradas).

A ordem diária é uma baralhação fixa da lista inteira, por isso acrescentar palavras muda as palavras dos dias futuros.
Os resultados antigos guardam a sua palavra, por isso o histórico de ninguém é afetado.

Para renumerar os desafios ou mudar o dia 1, altera `LAUNCH` em `app.js`.

Depois de alterar `app.js`, `words.js`, `scene.js`, `sfx.js` ou `style.css`, aumenta o número `?v=` correspondente em `index.html`,
para que quem já visitou o site não fique com a versão antiga em cache.
