(function () {
  "use strict";

  // Day 1 of the quiz. Changing this renumbers every puzzle.
  var LAUNCH = Date.UTC(2026, 11, 9); // 2026-12-09
  var ORDER_SEED = 20261209;
  var STORE_KEY = "etimologia-do-dia:v1";
  var COMMON = ["latin", "greek", "arabic", "french", "english", "germanic", "tupi"];

  var T = {
    pt: {
      title: "Etimologia do Dia",
      prompt: "Qual é a origem da palavra",
      etymon: "Étimo",
      share: "Partilhar",
      next: "Próxima palavra em",
      footer: "Uma palavra por dia, à meia-noite (hora local).",
      stats: "Estatísticas",
      history: "As tuas palavras",
      close: "Fechar",
      help: "Ajuda",
      helpTitle: "Como jogar",
      helpBody:
        "<p>Todos os dias há uma palavra portuguesa nova. Escolhe a língua de onde ela vem — tens uma só tentativa.</p>" +
        "<p>Depois de responder, vês o caminho que a palavra fez até ao português, a forma original e uma curiosidade.</p>" +
        "<p>As opções erradas nunca incluem línguas por onde a palavra passou, por isso há sempre uma só resposta certa.</p>" +
        "<p>As tuas estatísticas ficam guardadas apenas neste navegador.</p>",
      puzzle: "N.º",
      correct: "Certo!",
      wrong: "Não foi desta.",
      answerWas: "A resposta era",
      portuguese: "Português",
      played: "Jogadas",
      winPct: "% certas",
      streak: "Sequência",
      maxStreak: "Melhor sequência",
      noHistory: "Ainda não jogaste.",
      copied: "Copiado!",
      practice: "Modo treino: esta palavra é de {date} e não conta para as estatísticas.",
      backToday: "Voltar à palavra de hoje",
      shareRight: "Acertei",
      shareWrong: "Errei",
      shareStreak: "dias seguidos"
    },
    en: {
      title: "Etimologia do Dia",
      prompt: "Where does this Portuguese word come from?",
      etymon: "Source form",
      share: "Share",
      next: "Next word in",
      footer: "A new word every day at midnight (your local time).",
      stats: "Statistics",
      history: "Your words",
      close: "Close",
      help: "Help",
      helpTitle: "How to play",
      helpBody:
        "<p>Every day there's a new Portuguese word. Pick the language it comes from — you get one guess.</p>" +
        "<p>After answering you'll see the path the word took into Portuguese, its original form and a bit of trivia.</p>" +
        "<p>Wrong options never include languages the word passed through, so there is always exactly one right answer.</p>" +
        "<p>Your stats are stored only in this browser.</p>",
      puzzle: "No.",
      correct: "Correct!",
      wrong: "Not this time.",
      answerWas: "The answer was",
      portuguese: "Portuguese",
      played: "Played",
      winPct: "Win %",
      streak: "Streak",
      maxStreak: "Best streak",
      noHistory: "You haven't played yet.",
      copied: "Copied!",
      practice: "Practice mode: this is the word for {date} and doesn't count towards your stats.",
      backToday: "Back to today's word",
      shareRight: "Got it",
      shareWrong: "Missed it",
      shareStreak: "day streak"
    }
  };

  // ── Helpers ──────────────────────────────────────────
  function $(id) { return document.getElementById(id); }

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function dateKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  function parseKey(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return dateKey(d) === key ? d : null;
  }

  function dayIndex(key) {
    var p = key.split("-");
    return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - LAUNCH) / 86400000);
  }

  function shiftKey(key, days) {
    var d = parseKey(key);
    d.setDate(d.getDate() + days);
    return dateKey(d);
  }

  function formatDate(key, lang) {
    try {
      return parseKey(key).toLocaleDateString(lang === "pt" ? "pt-PT" : "en-GB",
        { day: "numeric", month: "long", year: "numeric" });
    } catch (e) { return key; }
  }

  // ── Storage ──────────────────────────────────────────
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && typeof s === "object" && s.history) return s;
    } catch (e) { /* ignore */ }
    return { lang: null, history: {} };
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  // ── Puzzle for a given day ───────────────────────────
  var WORDS = window.WORDS;
  var ORIGINS = window.ORIGINS;
  var ORDER = shuffle(WORDS.map(function (_, i) { return i; }), mulberry32(ORDER_SEED));

  function puzzleFor(key) {
    var n = dayIndex(key);
    var entry = WORDS[ORDER[((n % WORDS.length) + WORDS.length) % WORDS.length]];
    var rng = mulberry32(ORDER_SEED ^ (n * 2654435761));

    var blocked = {};
    [entry.answer].concat(entry.chain || [], entry.avoid || []).forEach(function (k) { blocked[k] = true; });
    var free = function (k) { return !blocked[k]; };

    var pool = shuffle(COMMON.filter(free), rng);
    var picks = pool.slice(0, 1);
    picks.forEach(function (k) { blocked[k] = true; });
    var rest = shuffle(Object.keys(ORIGINS).filter(free), rng);
    picks = picks.concat(rest.slice(0, 3 - picks.length));

    return {
      key: key,
      number: n + 1,
      entry: entry,
      options: shuffle([entry.answer].concat(picks), rng)
    };
  }

  // ── State ────────────────────────────────────────────
  var state = load();
  var lang = state.lang || ((navigator.language || "pt").toLowerCase().indexOf("pt") === 0 ? "pt" : "en");
  var todayKey = dateKey(new Date());
  var requested = parseKey(new URLSearchParams(location.search).get("date"));
  var practice = !!requested && dateKey(requested) !== todayKey;
  var puzzle = puzzleFor(practice ? dateKey(requested) : todayKey);
  var practiceChoice = null;

  function t(k) { return T[lang][k]; }
  function originName(k) { return ORIGINS[k] ? ORIGINS[k][lang] : k; }

  function currentResult() {
    if (practice) return practiceChoice ? { choice: practiceChoice, correct: practiceChoice === puzzle.entry.answer } : null;
    var r = state.history[puzzle.key];
    return r && r.word === puzzle.entry.word ? r : null;
  }

  // ── Stats ────────────────────────────────────────────
  function computeStats() {
    var keys = Object.keys(state.history).sort();
    var played = keys.length, wins = 0, best = 0, run = 0, prev = null;
    keys.forEach(function (k) {
      var r = state.history[k];
      if (r.correct) wins++;
      run = r.correct && prev && shiftKey(prev, 1) === k ? run + 1 : (r.correct ? 1 : 0);
      if (run > best) best = run;
      prev = k;
    });
    // Current streak: consecutive correct days ending today (or yesterday, if today is unplayed).
    var cur = 0, k = state.history[todayKey] ? todayKey : shiftKey(todayKey, -1);
    while (state.history[k] && state.history[k].correct) { cur++; k = shiftKey(k, -1); }
    return { played: played, winPct: played ? Math.round((wins / played) * 100) : 0, streak: cur, best: best };
  }

  // ── Rendering ────────────────────────────────────────
  function renderStatic() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n-aria"));
      el.setAttribute("aria-label", v); el.title = v;
    });
    $("btn-lang").textContent = lang === "pt" ? "EN" : "PT";
    $("help-body").innerHTML = t("helpBody");
    $("puzzle-meta").textContent = t("puzzle") + " " + puzzle.number + " · " + formatDate(puzzle.key, lang);

    var banner = $("practice-banner");
    banner.hidden = !practice;
    if (practice) {
      banner.innerHTML = "";
      banner.appendChild(document.createTextNode(t("practice").replace("{date}", formatDate(puzzle.key, lang)) + " "));
      var a = document.createElement("a");
      a.href = location.pathname;
      a.textContent = t("backToday");
      banner.appendChild(a);
    }
  }

  function render() {
    renderStatic();
    var e = puzzle.entry;
    var result = currentResult();

    $("word").textContent = e.word;
    $("meaning").textContent = e.meaning[lang];

    var box = $("options");
    box.innerHTML = "";
    box.setAttribute("aria-label", t("prompt"));
    puzzle.options.forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.textContent = originName(k);
      if (result) {
        b.disabled = true;
        if (k === e.answer) b.classList.add("correct");
        else if (k === result.choice) b.classList.add("wrong");
        else b.classList.add("dim");
      } else {
        b.addEventListener("click", function () { answer(k); });
      }
      box.appendChild(b);
    });

    var reveal = $("reveal");
    reveal.hidden = !result;
    if (!result) return;

    var v = $("verdict");
    v.className = "verdict " + (result.correct ? "good" : "bad");
    v.textContent = result.correct ? t("correct") : t("wrong") + " " + t("answerWas") + ": " + originName(e.answer) + ".";

    var chain = $("chain");
    chain.innerHTML = "";
    var steps = (e.chain && e.chain.length ? e.chain : [e.answer]).map(function (k) { return { k: k, label: originName(k) }; });
    steps.push({ k: null, label: t("portuguese") });
    steps.forEach(function (s, i) {
      if (i) { var ar = document.createElement("span"); ar.className = "arrow"; ar.textContent = "→"; chain.appendChild(ar); }
      var sp = document.createElement("span");
      sp.className = "step" + (s.k === e.answer ? " hl" : "");
      sp.textContent = s.label;
      chain.appendChild(sp);
    });

    $("etymon").textContent = e.etymon;
    $("note").textContent = e.note[lang];
    $("btn-share").hidden = practice;
    $("countdown").parentElement.hidden = practice;
  }

  function answer(k) {
    if (currentResult()) return;
    var correct = k === puzzle.entry.answer;
    if (practice) {
      practiceChoice = k;
    } else {
      state.history[puzzle.key] = { word: puzzle.entry.word, choice: k, correct: correct, answer: puzzle.entry.answer };
      save();
    }
    render();
    $("reveal").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderStats() {
    var s = computeStats();
    var grid = $("stats-grid");
    grid.innerHTML = "";
    [[s.played, "played"], [s.winPct, "winPct"], [s.streak, "streak"], [s.best, "maxStreak"]].forEach(function (p) {
      var d = document.createElement("div");
      d.className = "stat";
      var b = document.createElement("b"); b.textContent = p[0];
      var sp = document.createElement("span"); sp.textContent = t(p[1]);
      d.appendChild(b); d.appendChild(sp);
      grid.appendChild(d);
    });

    var list = $("history");
    list.innerHTML = "";
    var keys = Object.keys(state.history).sort().reverse();
    if (!keys.length) {
      var li = document.createElement("li"); li.className = "empty"; li.textContent = t("noHistory"); list.appendChild(li);
    }
    keys.forEach(function (k) {
      var r = state.history[k];
      var li = document.createElement("li");
      var w = document.createElement("span"); w.className = "w"; w.textContent = (r.correct ? "✓ " : "✗ ") + r.word;
      var o = document.createElement("span"); o.className = "o"; o.textContent = originName(r.answer) + " · " + formatDate(k, lang);
      li.appendChild(w); li.appendChild(o);
      list.appendChild(li);
    });
  }

  // ── Share / countdown / toast ────────────────────────
  var toastTimer;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1800);
  }

  function share() {
    var r = currentResult();
    if (!r) return;
    var s = computeStats();
    var url = location.origin + location.pathname;
    var lines = [
      t("title") + " #" + puzzle.number,
      (r.correct ? "🟩 " + t("shareRight") : "🟥 " + t("shareWrong")) + (s.streak > 1 ? " · 🔥 " + s.streak + " " + t("shareStreak") : ""),
      url
    ];
    var text = lines.join("\n");
    if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
      navigator.share({ text: text }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(t("copied")); }, function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast(t("copied")); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }

  function tick() {
    var now = new Date();
    if (!practice && dateKey(now) !== todayKey) { location.reload(); return; }
    var midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    var secs = Math.max(0, Math.floor((midnight - now) / 1000));
    $("countdown").textContent = pad(Math.floor(secs / 3600)) + ":" + pad(Math.floor(secs / 60) % 60) + ":" + pad(secs % 60);
  }

  // ── Wire up ──────────────────────────────────────────
  $("btn-lang").addEventListener("click", function () {
    lang = lang === "pt" ? "en" : "pt";
    state.lang = lang;
    save();
    render();
  });
  $("btn-stats").addEventListener("click", function () { renderStats(); $("dlg-stats").showModal(); });
  $("btn-help").addEventListener("click", function () { $("dlg-help").showModal(); });
  $("btn-share").addEventListener("click", share);
  document.querySelectorAll("dialog").forEach(function (d) {
    d.addEventListener("click", function (ev) { if (ev.target === d) d.close(); });
  });

  render();
  tick();
  setInterval(tick, 1000);

  // First visit: show how to play.
  if (!Object.keys(state.history).length && !state.seenHelp) {
    state.seenHelp = true;
    save();
    $("dlg-help").showModal();
  }
})();
