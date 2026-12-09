# Etimologia do Dia

A daily quiz: one Portuguese word a day, and you guess the language it comes from.
After answering you see the path the word took into Portuguese (e.g. *Sânscrito → Persa → Árabe → Português*),
its source form and a short note. Interface in Portuguese and English.

It's a plain static site (HTML + CSS + JS, no build step, no backend), made for GitHub Pages.

## Features

- A new word every day at local midnight, the same word for everyone on the same date
- Four options; languages the word passed through are never offered as wrong answers, so there is only one right answer
- Stats (played, win %, current and best streak) and a history of your words, stored in `localStorage`
- Share button (copies a spoiler-free result to the clipboard, or uses the share sheet on mobile)
- PT / EN toggle, light and dark themes, mobile layout
- Practice mode: `?date=2027-01-15` opens the word for any date without touching your stats

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page markup |
| `style.css` | Styles |
| `app.js` | Daily selection, quiz logic, stats, sharing |
| `words.js` | The word list and the list of origin languages |

## Run locally

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

## Publish on GitHub Pages

1. Push this folder to a GitHub repository.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. The site appears at `https://<user>.github.io/<repo>/` after a minute or so.

## Adding words

Append entries to `WORDS` in `words.js`:

```js
{ word: "alface", answer: "arabic", chain: ["arabic"], etymon: "al-khass",
  meaning: { pt: "...", en: "..." },
  note: { pt: "...", en: "..." } }
```

- `answer` is the key from `ORIGINS` that counts as correct.
- `chain` is the route into Portuguese, oldest first. Every language in it is excluded from the wrong options.
- `avoid` (optional) excludes more languages from the wrong options, for words where another option would be arguably right.

The daily order is a fixed shuffle of the whole list, so adding words changes which word falls on future days.
Past results keep their word, so nobody's history is affected.

To renumber the puzzles or move day 1, change `LAUNCH` in `app.js`.
