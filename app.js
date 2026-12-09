(function () {
  "use strict";

  // Dia 1 do jogo. Alterar esta data renumera todos os desafios.
  var LAUNCH = Date.UTC(2026, 11, 9); // 2026-12-09
  var ORDER_SEED = 20261209;
  var STORE_KEY = "etimologia-do-dia:v1";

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
  var DECOYS = window.DECOYS || {};
  var ORDER = shuffle(WORDS.map(function (_, i) { return i; }), mulberry32(ORDER_SEED));

  function puzzleFor(key) {
    var n = dayIndex(key);
    var entry = WORDS[ORDER[((n % WORDS.length) + WORDS.length) % WORDS.length]];
    var rng = mulberry32(ORDER_SEED ^ (n * 2654435761));

    var blocked = {};
    [entry.answer].concat(entry.chain || [], entry.avoid || []).forEach(function (k) { blocked[k] = true; });

    // Opções erradas: primeiro as línguas com que a resposta se confunde,
    // depois as que se confundem com essas, e só por fim qualquer outra.
    var picks = [];
    function take(list) {
      shuffle(list || [], rng).forEach(function (k) {
        if (picks.length < 3 && !blocked[k] && ORIGINS[k]) { picks.push(k); blocked[k] = true; }
      });
    }
    var near = DECOYS[entry.answer] || [];
    take(near);
    near.forEach(function (k) { take(DECOYS[k]); });
    take(Object.keys(ORIGINS));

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
  var practiceAttempt = null;
  var reducedMotion = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var MAX_TRIES = 2;

  function originName(k) { return ORIGINS[k] || k; }

  // Registos antigos (de antes das duas tentativas) só têm `choice` e estão terminados.
  function choicesOf(r) { return r ? (r.choices || (r.choice ? [r.choice] : [])) : []; }
  function isDone(r) { return !!r && r.done !== false; }

  function currentAttempt() {
    if (practice) return practiceAttempt;
    var r = state.history[puzzle.key];
    return r && r.word === puzzle.entry.word ? r : null;
  }

  // ── Estatísticas ─────────────────────────────────────
  function finishedKeys() {
    return Object.keys(state.history).filter(function (k) { return isDone(state.history[k]); });
  }

  function computeStats() {
    var keys = finishedKeys().sort();
    var played = keys.length, wins = 0, best = 0, run = 0, prev = null;
    keys.forEach(function (k) {
      var r = state.history[k];
      if (r.correct) wins++;
      run = r.correct && prev && shiftKey(prev, 1) === k ? run + 1 : (r.correct ? 1 : 0);
      if (run > best) best = run;
      prev = k;
    });
    // Sequência atual: dias certos seguidos até hoje (ou até ontem, se hoje ainda não jogou).
    var cur = 0, k = isDone(state.history[todayKey]) ? todayKey : shiftKey(todayKey, -1);
    while (isDone(state.history[k]) && state.history[k].correct) { cur++; k = shiftKey(k, -1); }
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

  // `justPicked`: a opção escolhida agora mesmo (para animar só o que acabou de acontecer).
  function render(justPicked) {
    var e = puzzle.entry;
    var attempt = currentAttempt();
    var done = isDone(attempt);
    var tried = choicesOf(attempt);

    $("word").textContent = e.word;
    $("meaning").textContent = "(" + e.meaning + ")";

    var box = $("options");
    box.innerHTML = "";
    puzzle.options.forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.textContent = originName(k);
      if (done) {
        b.disabled = true;
        if (k === e.answer) b.classList.add("correct", attempt.correct ? "hit" : "missed");
        else if (tried.indexOf(k) >= 0) b.classList.add("wrong");
        else b.classList.add("dim");
      } else if (tried.indexOf(k) >= 0) {
        b.disabled = true;
        b.classList.add("wrong");
      } else {
        b.addEventListener("click", function () { answer(k); });
        b.addEventListener("mouseenter", function () { Sfx.play("hover"); });
      }
      if (k === justPicked && k !== e.answer) b.classList.add("shake");
      box.appendChild(b);
    });

    // Velas: uma por tentativa; apaga-se uma a cada palpite errado.
    var wrongCount = tried.filter(function (k) { return k !== e.answer; }).length;
    var candles = $("candles");
    candles.innerHTML = "";
    for (var i = 0; i < MAX_TRIES; i++) {
      var c = document.createElement("span");
      c.className = "candle" + (i >= MAX_TRIES - wrongCount ? " out" : "");
      c.appendChild(document.createElement("i")).className = "smoke";
      candles.appendChild(c);
    }

    var tries = $("tries");
    if (done) {
      tries.className = "tries";
      tries.textContent = !attempt.correct ? "As velas apagaram-se."
        : (tried.length > 1 ? "Acertaste com a última vela." : "Acertaste à primeira.");
    } else {
      tries.className = "tries" + (tried.length ? " last" : "");
      tries.textContent = tried.length
        ? "Não é " + originName(tried[tried.length - 1]) + ". Tens mais uma tentativa."
        : "Tens duas tentativas.";
    }

    var reveal = $("reveal");
    reveal.hidden = !done;
    if (!done) return;

    var v = $("verdict");
    v.className = "verdict " + (attempt.correct ? "good" : "bad");
    v.textContent = attempt.correct
      ? (tried.length > 1 ? "Certo à segunda!" : "Certo à primeira!")
      : "Não foi desta. A resposta era: " + originName(e.answer) + ".";

    // O caminho da palavra, em carimbos ligados por um trilho pontilhado.
    var chain = $("chain");
    chain.innerHTML = "";
    var steps = (e.chain && e.chain.length ? e.chain : [e.answer]).map(function (k) { return { k: k, label: originName(k) }; });
    steps.push({ k: "pt", label: "Português" });
    steps.forEach(function (s, i) {
      if (i) { var ar = document.createElement("span"); ar.className = "path"; ar.setAttribute("aria-label", "para"); ar.textContent = "··›"; chain.appendChild(ar); }
      var sp = document.createElement("span");
      sp.className = "stamp" + (s.k === e.answer ? " hl" : "") + (s.k === "pt" ? " pt" : "");
      sp.textContent = s.label;
      chain.appendChild(sp);
    });

    $("etymon").textContent = e.etymon;
    $("countdown").parentElement.hidden = practice;

    if (justPicked !== undefined) {
      reveal.classList.remove("unroll");
      void reveal.offsetWidth; // reinicia a animação
      reveal.classList.add("unroll");
      typeNote(e.note);
    } else {
      stopTyping();
      $("note").textContent = e.note;
    }
  }

  // Escreve a nota letra a letra; um clique mostra-a toda.
  var typeTimer = null;
  function stopTyping() {
    clearInterval(typeTimer); typeTimer = null;
    $("note").classList.remove("typing");
  }
  function typeNote(text) {
    var el = $("note");
    stopTyping();
    if (reducedMotion) { el.textContent = text; return; }
    var i = 0;
    el.textContent = "";
    el.classList.add("typing");
    typeTimer = setInterval(function () {
      i += 2;
      el.textContent = text.slice(0, i);
      if (i % 6 === 0 && text.charAt(i) !== " ") Sfx.play("type");
      if (i >= text.length) { stopTyping(); el.textContent = text; }
    }, 28);
    el.onclick = function () { if (typeTimer) { stopTyping(); el.textContent = text; } };
  }

  function answer(k) {
    var prev = currentAttempt();
    if (isDone(prev)) return;
    var choices = choicesOf(prev);
    if (choices.indexOf(k) >= 0) return;
    choices = choices.concat([k]);
    var correct = k === puzzle.entry.answer;
    var attempt = {
      word: puzzle.entry.word,
      answer: puzzle.entry.answer,
      choices: choices,
      correct: correct,
      done: correct || choices.length >= MAX_TRIES
    };
    if (practice) {
      practiceAttempt = attempt;
    } else {
      state.history[puzzle.key] = attempt; // guardado já, para que recarregar a página não devolva a tentativa
      save();
    }
    // Som e cenário
    Sfx.play("select");
    if (correct) {
      setTimeout(function () { Sfx.play("correct"); }, 120);
      Scene.fx("correct"); Scene.cat("happy");
    } else if (attempt.done) {
      setTimeout(function () { Sfx.play("fail"); }, 120);
      Scene.fx("fail"); Scene.cat("startled");
    } else {
      setTimeout(function () { Sfx.play("wrong"); }, 120);
      Scene.fx("wrong"); Scene.cat("twitch");
    }

    render(k);
    if (attempt.done) {
      setTimeout(function () {
        $("reveal").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
      }, 300);
    }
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
    var keys = finishedKeys().sort().reverse();
    if (!keys.length) {
      var li = document.createElement("li"); li.className = "empty"; li.textContent = "Ainda não jogaste."; list.appendChild(li);
    }
    keys.forEach(function (k) {
      var r = state.history[k];
      var li = document.createElement("li");
      var w = document.createElement("span"); w.className = "w"; w.textContent = (r.correct ? "✓ " : "✗ ") + r.word;
      var o = document.createElement("span"); o.className = "o";
      o.textContent = originName(r.answer) + (r.correct && choicesOf(r).length > 1 ? " (à segunda)" : "") + " · " + formatDate(k);
      li.appendChild(w); li.appendChild(o);
      list.appendChild(li);
    });
  }

  // ── Contagem decrescente ─────────────────────────────
  function tick() {
    var now = new Date();
    if (!practice && dateKey(now) !== todayKey) { location.reload(); return; }
    var midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    var secs = Math.max(0, Math.floor((midnight - now) / 1000));
    $("countdown").textContent = pad(Math.floor(secs / 3600)) + ":" + pad(Math.floor(secs / 60) % 60) + ":" + pad(secs % 60);
  }

  // ── Ligações ─────────────────────────────────────────
  function openDialog(id) { Sfx.play("open"); $(id).showModal(); }
  $("btn-stats").addEventListener("click", function () { renderStats(); openDialog("dlg-stats"); });
  $("btn-help").addEventListener("click", function () { openDialog("dlg-help"); });
  document.querySelectorAll("dialog").forEach(function (d) {
    d.addEventListener("click", function (ev) { if (ev.target === d) d.close(); });
    d.addEventListener("close", function () { Sfx.play("close"); });
  });

  // Som: ligado por omissão; a escolha fica guardada.
  function renderSound() {
    var b = $("btn-sound"), m = !!state.muted;
    b.classList.toggle("muted", m);
    b.setAttribute("aria-pressed", String(!m));
    b.setAttribute("aria-label", m ? "Som desligado" : "Som ligado");
    b.title = m ? "Som desligado" : "Som ligado";
  }
  Sfx.setMuted(!!state.muted);
  renderSound();
  $("btn-sound").addEventListener("click", function () {
    state.muted = !state.muted;
    Sfx.setMuted(state.muted);
    save();
    renderSound();
    Sfx.play("toggle");
  });

  renderHeader();
  render();
  Scene.fx("open");
  var done0 = currentAttempt();
  if (isDone(done0) && done0.correct) Scene.cat("happy");
  tick();
  setInterval(tick, 1000);

  // Primeira visita: mostrar as regras.
  if (!Object.keys(state.history).length && !state.seenHelp) {
    state.seenHelp = true;
    save();
    $("dlg-help").showModal();
  }
})();
