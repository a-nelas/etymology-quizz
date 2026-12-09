(function () {
  "use strict";

  // Dia 1 do jogo. Alterar esta data renumera todos os desafios.
  var LAUNCH = Date.UTC(2026, 11, 9); // 2026-12-09
  var ORDER_SEED = 20261209;
  var STORE_KEY = "etimologia-do-dia:v1";
  var COMMON = ["latin", "greek", "arabic", "french", "english", "germanic", "tupi"];

  // ── Utilitários ──────────────────────────────────────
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

  function formatDate(key) {
    try {
      return parseKey(key).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" });
    } catch (e) { return key; }
  }

  // ── Armazenamento ────────────────────────────────────
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && typeof s === "object" && s.history) return s;
    } catch (e) { /* ignorar */ }
    return { history: {} };
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignorar */ }
  }

  // ── Desafio de um dado dia ───────────────────────────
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

    var picks = shuffle(COMMON.filter(free), rng).slice(0, 1);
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

  // ── Estado ───────────────────────────────────────────
  var state = load();
  var todayKey = dateKey(new Date());
  var requested = parseKey(new URLSearchParams(location.search).get("date"));
  var practice = !!requested && dateKey(requested) !== todayKey;
  var puzzle = puzzleFor(practice ? dateKey(requested) : todayKey);
  var practiceChoice = null;

  function originName(k) { return ORIGINS[k] || k; }

  function currentResult() {
    if (practice) return practiceChoice ? { choice: practiceChoice, correct: practiceChoice === puzzle.entry.answer } : null;
    var r = state.history[puzzle.key];
    return r && r.word === puzzle.entry.word ? r : null;
  }

  // ── Estatísticas ─────────────────────────────────────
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
    // Sequência atual: dias certos seguidos até hoje (ou até ontem, se hoje ainda não jogou).
    var cur = 0, k = state.history[todayKey] ? todayKey : shiftKey(todayKey, -1);
    while (state.history[k] && state.history[k].correct) { cur++; k = shiftKey(k, -1); }
    return { played: played, winPct: played ? Math.round((wins / played) * 100) : 0, streak: cur, best: best };
  }

  // ── Apresentação ─────────────────────────────────────
  function renderHeader() {
    $("puzzle-meta").textContent = "N.º " + puzzle.number + " · " + formatDate(puzzle.key);

    var banner = $("practice-banner");
    banner.hidden = !practice;
    if (practice) {
      banner.innerHTML = "";
      banner.appendChild(document.createTextNode(
        "Modo treino: esta é a palavra de " + formatDate(puzzle.key) + " e não conta para as estatísticas. "));
      var a = document.createElement("a");
      a.href = location.pathname;
      a.textContent = "Voltar à palavra de hoje";
      banner.appendChild(a);
    }
  }

  function render() {
    var e = puzzle.entry;
    var result = currentResult();

    $("word").textContent = e.word;
    $("meaning").textContent = e.meaning;

    var box = $("options");
    box.innerHTML = "";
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
    v.textContent = result.correct ? "Certo!" : "Não foi desta. A resposta era: " + originName(e.answer) + ".";

    var chain = $("chain");
    chain.innerHTML = "";
    var steps = (e.chain && e.chain.length ? e.chain : [e.answer]).map(function (k) { return { k: k, label: originName(k) }; });
    steps.push({ k: null, label: "Português" });
    steps.forEach(function (s, i) {
      if (i) { var ar = document.createElement("span"); ar.className = "arrow"; ar.textContent = "→"; chain.appendChild(ar); }
      var sp = document.createElement("span");
      sp.className = "step" + (s.k === e.answer ? " hl" : "");
      sp.textContent = s.label;
      chain.appendChild(sp);
    });

    $("etymon").textContent = e.etymon;
    $("note").textContent = e.note;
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
    [[s.played, "Jogadas"], [s.winPct, "% certas"], [s.streak, "Sequência"], [s.best, "Melhor sequência"]].forEach(function (p) {
      var d = document.createElement("div");
      d.className = "stat";
      var b = document.createElement("b"); b.textContent = p[0];
      var sp = document.createElement("span"); sp.textContent = p[1];
      d.appendChild(b); d.appendChild(sp);
      grid.appendChild(d);
    });

    var list = $("history");
    list.innerHTML = "";
    var keys = Object.keys(state.history).sort().reverse();
    if (!keys.length) {
      var li = document.createElement("li"); li.className = "empty"; li.textContent = "Ainda não jogaste."; list.appendChild(li);
    }
    keys.forEach(function (k) {
      var r = state.history[k];
      var li = document.createElement("li");
      var w = document.createElement("span"); w.className = "w"; w.textContent = (r.correct ? "✓ " : "✗ ") + r.word;
      var o = document.createElement("span"); o.className = "o"; o.textContent = originName(r.answer) + " · " + formatDate(k);
      li.appendChild(w); li.appendChild(o);
      list.appendChild(li);
    });
  }

  // ── Partilha / contagem decrescente / aviso ──────────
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
    var text = [
      "Etimologia do Dia #" + puzzle.number,
      (r.correct ? "🟩 Acertei" : "🟥 Errei") + (s.streak > 1 ? " · 🔥 " + s.streak + " dias seguidos" : ""),
      url
    ].join("\n");
    if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
      navigator.share({ text: text }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast("Copiado!"); }, function () { fallbackCopy(text); });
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
    try { document.execCommand("copy"); toast("Copiado!"); } catch (e) { /* ignorar */ }
    document.body.removeChild(ta);
  }

  function tick() {
    var now = new Date();
    if (!practice && dateKey(now) !== todayKey) { location.reload(); return; }
    var midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    var secs = Math.max(0, Math.floor((midnight - now) / 1000));
    $("countdown").textContent = pad(Math.floor(secs / 3600)) + ":" + pad(Math.floor(secs / 60) % 60) + ":" + pad(secs % 60);
  }

  // ── Ligações ─────────────────────────────────────────
  $("btn-stats").addEventListener("click", function () { renderStats(); $("dlg-stats").showModal(); });
  $("btn-help").addEventListener("click", function () { $("dlg-help").showModal(); });
  $("btn-share").addEventListener("click", share);
  document.querySelectorAll("dialog").forEach(function (d) {
    d.addEventListener("click", function (ev) { if (ev.target === d) d.close(); });
  });

  renderHeader();
  render();
  tick();
  setInterval(tick, 1000);

  // Primeira visita: mostrar as regras.
  if (!Object.keys(state.history).length && !state.seenHelp) {
    state.seenHelp = true;
    save();
    $("dlg-help").showModal();
  }
})();
