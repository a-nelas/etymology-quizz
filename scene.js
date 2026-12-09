// Cenário: uma biblioteca antiga em pixel art, desenhada num canvas de baixa resolução
// e ampliada sem suavização. Tudo é desenhado em código (sem imagens).
// Scene.fx("correct" | "wrong" | "fail" | "open") · Scene.cat("sleep" | "twitch" | "happy" | "startled")
(function () {
  "use strict";

  var canvas = document.getElementById("scene");
  if (!canvas || !canvas.getContext) { window.Scene = { fx: function () {}, cat: function () {} }; return; }
  var ctx = canvas.getContext("2d");
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Utilitários ──────────────────────────────────────
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); }

  // Converte uma grelha de caracteres num canvas pequeno (sprite).
  function sprite(rows, pal) {
    var w = 0;
    rows.forEach(function (r) { if (r.length > w) w = r.length; });
    var c = document.createElement("canvas");
    c.width = w; c.height = rows.length;
    var g = c.getContext("2d");
    rows.forEach(function (r, y) {
      for (var x = 0; x < r.length; x++) {
        var col = pal[r[x]];
        if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      }
    });
    return c;
  }

  // ── Sprites ──────────────────────────────────────────
  // Gato malhado laranja. K contorno · O pelo · H luz · S sombra · T riscas · C creme · P rosa · G olhos
  var CAT_PAL = { K: "#2a160c", O: "#e08a3c", H: "#f4b36a", S: "#b8652a", T: "#a4541f", C: "#f6e2c0", P: "#e8909a", G: "#9be07a" };

  // A dormir, enrolado: cabeça pousada nas patas à esquerda, cauda à frente.
  var SLEEP_ROWS = [
    "..K.....K.......................",
    ".KPK...KPK........KKKKKK........",
    ".KPOKKKOPK.....KKKHHHHHHKKK.....",
    ".KOOOTOOOK...KKHHOOTOOOTOHHKK...",
    "KOOTOOOTOOK.KOOTOOOTOOOTOOOTOK..",
    "KOOOOOOOOOKOOOOTOOOTOOOTOOOTOOK.",
    "KOKKOOOKKOKOOOOTOOOOOOOSOOOTOOOK",
    "KOOCCPCCOOKOOOOOOOOOOOSOOOOOOOOK",
    "KSCCCKCCCSKOOOOOOOOOOOSOOOOOOOSK",
    "KCCCCKCCCCKSSOOOOOOOOOOSOOOOOSSK",
    "KCCCCKCCCCKSSSSSSSSSSSSSCCCCSSSK",
    "KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK",
    ".KTTOOOTOOOTOOOTOOOTOOOTOOOOOOK.",
    ".KTTSSSTSSSTSSSTSSSTSSSTSSSSSSK.",
    "..KKKKKKKKKKKKKKKKKKKKKKKKKKKK.."
  ];
  var CAT_SLEEP = sprite(SLEEP_ROWS, CAT_PAL);

  // Meio acordado: um olho aberto e a orelha direita mexida.
  var CAT_TWITCH = sprite(SLEEP_ROWS.map(function (r, i) {
    if (i === 0) return "..K......K......................";
    if (i === 6) return r.slice(0, 2) + "GK" + r.slice(4);
    return r;
  }), CAT_PAL);

  // Acordado, sentado de frente.
  var CAT_SIT = sprite([
    ".K..........K.....",
    ".KK........KK.....",
    ".KPK......KPK.....",
    ".KPOKKKKKKOPK.....",
    ".KOOOTOOTOOOK.....",
    "KOOOOOTTOOOOOK....",
    "KOGGOOOOOOGGOK....",
    "KOGKOOOOOOGKOK....",
    "KOOOOCPPCOOOOK....",
    ".KOOCCKKCCOOK.....",
    "..KKOCCCCOKK......",
    "..KOOCCCCOOK......",
    ".KOTOCCCCOTOK.....",
    ".KOOOCCCCOOOK...K.",
    "KOTOOCCCCOOTOK.KTK",
    "KOOOOCCCCOOOOK.KOK",
    "KOTOOCCCCOOTOKKOK.",
    "KOOOOCCCCOOOOKOK..",
    "KSOOKCCCCKOOSKK...",
    "KSOKCCKKCCKOSK....",
    ".KKKKKKKKKKKKK...."
  ], CAT_PAL);

  var HEART = sprite([" pp pp", "pppppp", " pppp ", "  pp  "], { p: "#ff6f91" });
  var ZED = sprite(["zzz", " z ", "zzz"], { z: "#efe2c0" });
  var BANG = sprite(["k", "k", "k", " ", "k"], { k: "#ffe08a" });

  var FLAMES = [
    [" y ", "yoy", "ywy", " o "],
    ["  y", " yy", "yoy", " o "],
    [" y ", " oy", "ywy", " o "],
    ["y  ", "yy ", "yoy", " o "]
  ].map(function (r) { return sprite(r, { y: "#ffd23f", o: "#ff8c1a", w: "#fff6d0" }); });

  // ── Estado ───────────────────────────────────────────
  var W = 320, H = 180, scale = 4, floorY = 166;
  var bg = document.createElement("canvas");
  var books = [], dust = [], bursts = [], candles = [], stars = [];
  var win = null, catPos = { x: 0, y: 0 }, spider = { x: 0 };
  var shake = 0;
  var cat = { state: "sleep", since: 0 };
  var wiggle = { book: null, until: 0, next: 4000 };

  var BOOK_COLS = ["#7a2e2e", "#2e5a3a", "#2e3f6b", "#8a6a2a", "#5a2e5a", "#6b3e22", "#3a5a5a", "#8c4a2a", "#4a4a2a", "#6b2a3e"];

  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, Math.round(((n >> 16) & 255) * f));
    var g = Math.min(255, Math.round(((n >> 8) & 255) * f));
    var b = Math.min(255, Math.round((n & 255) * f));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function drawBook(c, b, dy) {
    var y = b.y + (dy || 0);
    rect(c, b.x, y, b.w, b.h, b.col);
    rect(c, b.x, y, 1, b.h, shade(b.col, 1.3));
    rect(c, b.x + b.w - 1, y, 1, b.h, shade(b.col, 0.6));
    if (b.band) {
      rect(c, b.x + 1, y + 2, b.w - 2, 1, "#c9a55a");
      rect(c, b.x + 1, y + b.h - 3, b.w - 2, 1, "#c9a55a");
    }
    if (b.label && b.h > 12) rect(c, b.x + 1, y + Math.floor(b.h / 2) - 1, b.w - 2, 3, shade(b.col, 1.6));
  }

  // ── Fundo estático (redesenhado só quando muda o tamanho) ──
  function buildBackground() {
    bg.width = W; bg.height = H;
    var c = bg.getContext("2d");
    var r = rng(7);
    books = []; candles = []; stars = [];
    floorY = H - 14;

    // Parede
    rect(c, 0, 0, W, H, "#24160f");
    for (var x = 0; x < W; x += 9) rect(c, x, 0, 1, floorY, "#1d120c");

    // Estantes
    var unitW = 52;
    var winUnit = 0;
    for (var u = 0; u * unitW < W; u++) {
      var ux = u * unitW;
      if (u === winUnit) { drawWindow(c, ux, unitW); continue; }
      drawShelfUnit(c, ux, unitW, 10, floorY, r);
    }

    // Chão
    rect(c, 0, floorY, W, H - floorY, "#3b2417");
    rect(c, 0, floorY, W, 1, "#5a3620");
    for (var py = floorY + 4; py < H; py += 4) rect(c, 0, py, W, 1, "#2e1b11");
    for (var px = 0; px < W; px += 23) rect(c, px + ((px / 23) % 2) * 11, floorY + 1, 1, H - floorY, "#2e1b11");

    // Escada encostada à segunda estante
    var lx = Math.min(W - 30, unitW * 2 + 30);
    for (var ly = 18; ly < floorY; ly++) {
      var off = Math.round((floorY - ly) * 0.12);
      rect(c, lx + off, ly, 1, 1, "#6b4226");
      rect(c, lx + off + 9, ly, 1, 1, "#6b4226");
      if (ly % 9 === 0) rect(c, lx + off, ly, 10, 1, "#7a4a2a");
    }

    // Teias nos cantos
    cobweb(c, 0, 0, 1);
    cobweb(c, W - 1, 0, -1);

    // Pilha de livros com vela (esquerda) e pilha com o gato (direita)
    var lsx = Math.min(58, Math.floor(W * 0.18));
    var stackL = stack(c, lsx, floorY, 3, r);
    candles.push({ x: lsx + 6, y: stackL - 9, phase: 0 });
    var rsx = W - 42;
    var stackR = stack(c, rsx, floorY, 2, r, 36);
    catPos = { x: rsx + 2, y: stackR - 15 };
    candles.push({ x: rsx - 12, y: floorY - 9, phase: 2 });
    candles.forEach(function (k) { candleBody(c, k.x, k.y); });

    spider.x = Math.floor(W * 0.62);
  }

  function drawShelfUnit(c, x, w, top, bottom, r) {
    rect(c, x, top, w, bottom - top, "#1a0f0a");
    rect(c, x, top - 4, w, 4, "#5a3620");
    rect(c, x, top - 4, w, 1, "#7a4a2a");
    rect(c, x, top, 3, bottom - top, "#4a2c1a");
    rect(c, x + w - 3, top, 3, bottom - top, "#4a2c1a");
    rect(c, x, top, 1, bottom - top, "#6b4226");
    var shelfH = 30;
    for (var sy = top + shelfH; sy <= bottom; sy += shelfH) {
      var by = sy;
      var bx = x + 3;
      while (bx < x + w - 5) {
        var roll = r();
        if (roll < 0.07) { bx += 3 + Math.floor(r() * 4); continue; }  // espaço vazio
        if (roll < 0.13 && bx < x + w - 16) {                          // livros deitados
          var n = 2 + Math.floor(r() * 2), sx = bx;
          for (var i = 0; i < n; i++) {
            var lw = 10 + Math.floor(r() * 3);
            rect(c, sx, by - 3 * (i + 1), lw, 3, BOOK_COLS[Math.floor(r() * BOOK_COLS.length)]);
            rect(c, sx, by - 3 * (i + 1), lw, 1, "rgba(255,255,255,.12)");
          }
          bx += 14; continue;
        }
        var bw = 3 + Math.floor(r() * 4);
        if (bx + bw > x + w - 3) break;
        var bh = 15 + Math.floor(r() * 10);
        var b = { x: bx, y: by - bh, w: bw, h: bh, col: BOOK_COLS[Math.floor(r() * BOOK_COLS.length)],
                  band: r() < 0.6, label: r() < 0.4, shelfTop: sy - shelfH + 2 };
        drawBook(c, b);
        books.push(b);
        bx += bw;
      }
      rect(c, x + 3, sy, w - 6, 2, "#5a3620");
      rect(c, x + 3, sy, w - 6, 1, "#7a4a2a");
    }
  }

  function drawWindow(c, x, w) {
    rect(c, x, 6, w, floorY - 6, "#24160f");
    var ww = 30, wh = 50, wx = x + Math.floor((w - ww) / 2), wy = 26, rad = 15;
    win = { x: wx, y: wy, w: ww, h: wh };
    // moldura e vidro (arco por cima)
    for (var yy = -rad - 2; yy < wh + 2; yy++) {
      for (var xx = -2; xx < ww + 2; xx++) {
        var inArch = yy >= 0 || Math.pow(xx - ww / 2 + 0.5, 2) + Math.pow(yy, 2) <= Math.pow(rad + 2, 2);
        if (!inArch) continue;
        var inside = (yy >= 0 && xx >= 0 && xx < ww && yy < wh) ||
                     (yy < 0 && xx >= 0 && xx < ww && Math.pow(xx - ww / 2 + 0.5, 2) + Math.pow(yy, 2) <= Math.pow(rad, 2));
        var glass = 18 + Math.floor((yy + rad) / 8) * 4;
        c.fillStyle = inside ? "rgb(" + (glass - 4) + "," + (glass + 8) + "," + (glass + 34) + ")" : "#4a2c1a";
        c.fillRect(wx + xx, wy + yy, 1, 1);
      }
    }
    // caixilhos
    rect(c, wx + ww / 2 - 1, wy - rad, 2, wh + rad, "#3a2114");
    rect(c, wx, wy + 18, ww, 2, "#3a2114");
    rect(c, wx, wy + 36, ww, 2, "#3a2114");
    // lua
    var mx = wx + 8, my = wy - 4;
    for (var a = -3; a <= 3; a++) for (var b2 = -3; b2 <= 3; b2++)
      if (a * a + b2 * b2 <= 9) rect(c, mx + a, my + b2, 1, 1, (a + 1) * (a + 1) + b2 * b2 <= 5 ? "#c9d4e8" : "#f2f0d8");
    // estrelas (cintilam no ciclo de animação)
    [[20, -9], [24, 6], [5, 12], [12, 28], [24, 42], [6, 44]].forEach(function (s) { stars.push({ x: wx + s[0], y: wy + s[1] }); });
    // parapeito e armário baixo com livros
    rect(c, wx - 4, wy + wh + 2, ww + 8, 3, "#6b4226");
    rect(c, wx - 4, wy + wh + 2, ww + 8, 1, "#8a5a32");
    drawShelfUnit(c, x, w, wy + wh + 12, floorY, rng(11));
  }

  function cobweb(c, x, y, dir) {
    var col = "rgba(220,210,190,.35)";
    for (var i = 0; i < 16; i++) { rect(c, x + dir * i, y + i, 1, 1, col); }
    for (var j = 0; j < 20; j++) { rect(c, x + dir * j, y + Math.floor(j / 3), 1, 1, col); rect(c, x + dir * Math.floor(j / 3), y + j, 1, 1, col); }
    [5, 10, 15].forEach(function (k) {
      for (var t = 0; t <= k; t++) rect(c, x + dir * t, y + k - Math.round(t * 0.85), 1, 1, col);
    });
  }

  function stack(c, x, base, n, r, w0) {
    var y = base;
    for (var i = 0; i < n; i++) {
      var w = (w0 || 20) - i * 2, col = BOOK_COLS[Math.floor(r() * BOOK_COLS.length)];
      y -= 4;
      rect(c, x + i, y, w, 4, col);
      rect(c, x + i, y, w, 1, shade(col, 1.4));
      rect(c, x + i + w - 2, y + 1, 1, 2, "#efe2c0");
    }
    return y;
  }

  function candleBody(c, x, y) {
    rect(c, x - 2, y + 8, 7, 2, "#b8892c");
    rect(c, x - 2, y + 8, 7, 1, "#e0b050");
    rect(c, x, y, 3, 8, "#efe2c0");
    rect(c, x + 2, y, 1, 8, "#c9b48a");
    rect(c, x + 1, y - 1, 1, 1, "#2a1a10");
    rect(c, x + 1, y + 1, 1, 2, "#fff6d0");
  }

  // ── Partículas ───────────────────────────────────────
  function beamAt(y) {
    // limites horizontais do feixe de luar à altura y
    if (!win) return null;
    var y0 = win.y + win.h * 0.2, t = (y - y0) / (floorY - y0);
    if (t < 0 || t > 1) return null;
    return { a: win.x + t * 60, b: win.x + win.w + t * 95 };
  }

  function spawnDust(any) {
    var y = win ? win.y + 10 + Math.random() * (floorY - win.y - 10) : Math.random() * H;
    var lim = beamAt(y);
    var x = lim && !any ? lim.a + Math.random() * (lim.b - lim.a) : Math.random() * W;
    return { x: x, y: y, vx: (Math.random() - 0.3) * 0.04, vy: (Math.random() - 0.5) * 0.03, ph: Math.random() * 6.28 };
  }

  function burst(kind) {
    var n = reduced ? 8 : (kind === "correct" ? 46 : 26);
    for (var i = 0; i < n; i++) {
      var p;
      if (kind === "correct") {
        p = { x: Math.random() * W, y: floorY - Math.random() * 10, vx: (Math.random() - 0.5) * 0.4, vy: -0.5 - Math.random() * 1.1,
              g: 0.006, life: 90 + Math.random() * 60, col: Math.random() < 0.7 ? "#ffd23f" : "#fff6d0" };
      } else if (kind === "open") {
        p = { x: Math.random() * W, y: Math.random() * H * 0.3, vx: (Math.random() - 0.5) * 0.1, vy: 0.15 + Math.random() * 0.3,
              g: 0, life: 120 + Math.random() * 80, col: "rgba(230,215,180,.7)" };
      } else {
        p = { x: Math.random() * W, y: floorY - 2 - Math.random() * 6, vx: (Math.random() - 0.5) * 0.8, vy: -0.2 - Math.random() * 0.5,
              g: 0.01, life: 50 + Math.random() * 40, col: "rgba(170,150,130,.8)" };
      }
      p.max = p.life;
      bursts.push(p);
    }
  }

  // ── Ciclo de animação ────────────────────────────────
  var frame = 0, last = 0, running = true;

  function draw(now) {
    if (!running) return;
    requestAnimationFrame(draw);
    if (now - last < 33) return; // ~30 fps chegam para pixel art
    last = now;
    frame++;

    var sx = 0, sy = 0;
    if (shake > 0) { sx = (Math.random() < 0.5 ? -1 : 1); sy = (Math.random() < 0.5 ? -1 : 0); shake--; }

    ctx.setTransform(1, 0, 0, 1, sx, sy);
    ctx.drawImage(bg, 0, 0);

    // estrelas
    stars.forEach(function (s, i) { if ((frame + i * 17) % 90 < 70) rect(ctx, s.x, s.y, 1, 1, "#e8e4c8"); });

    // livro que abana de vez em quando
    if (!reduced && books.length) {
      if (now > wiggle.next) { wiggle.book = books[Math.floor(Math.random() * books.length)]; wiggle.until = now + 500; wiggle.next = now + 5000 + Math.random() * 6000; }
      if (wiggle.book && now < wiggle.until) {
        var b = wiggle.book;
        rect(ctx, b.x, b.y - 2, b.w, b.h + 2, "#1a0f0a");
        drawBook(ctx, b, Math.floor((now / 80) % 2) ? -2 : -1);
      }
    }

    // feixe de luar
    if (win) {
      ctx.fillStyle = "rgba(200,215,255,.055)";
      ctx.beginPath();
      ctx.moveTo(win.x, win.y + win.h * 0.2); ctx.lineTo(win.x + win.w, win.y + win.h * 0.2);
      ctx.lineTo(win.x + win.w + 95, floorY); ctx.lineTo(win.x + 60, floorY);
      ctx.closePath(); ctx.fill();
    }

    // pó a flutuar
    dust.forEach(function (p, i) {
      p.x += p.vx * (reduced ? 0.3 : 1); p.y += p.vy * (reduced ? 0.3 : 1) + Math.sin(now / 1800 + p.ph) * 0.02;
      var lim = beamAt(p.y);
      var inBeam = lim && p.x > lim.a && p.x < lim.b;
      if (p.x < -2 || p.x > W + 2 || p.y < 0 || p.y > floorY || (!inBeam && i < 50 && Math.random() < 0.01)) dust[i] = spawnDust(i >= 50);
      var a = (0.35 + 0.35 * Math.sin(now / 700 + p.ph)) * (inBeam ? 1 : 0.35);
      ctx.fillStyle = "rgba(255,240,200," + a.toFixed(2) + ")";
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    });

    // velas: chama e brilho
    candles.forEach(function (k, i) {
      var f = FLAMES[Math.floor(frame / 4 + k.phase + (i * 3)) % 4];
      var pulse = 1 + Math.sin(now / 260 + i) * 0.08 + (Math.random() - 0.5) * 0.05;
      ctx.globalCompositeOperation = "lighter";
      [26, 18, 11].forEach(function (rr, j) {
        ctx.fillStyle = "rgba(255,150,50," + (0.04 + j * 0.03) + ")";
        ctx.beginPath(); ctx.arc(k.x + 1, k.y - 3, rr * pulse, 0, 6.283); ctx.fill();
      });
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(f, k.x, k.y - 5);
    });

    // aranha pendurada
    var sl = 14 + Math.round(Math.sin(now / 1500) * 6);
    rect(ctx, spider.x, 0, 1, sl, "rgba(220,210,190,.35)");
    rect(ctx, spider.x - 1, sl, 3, 2, "#120a07");
    rect(ctx, spider.x - 2, sl + 1, 1, 1, "#120a07"); rect(ctx, spider.x + 2, sl + 1, 1, 1, "#120a07");

    drawCat(now);

    // explosões de partículas
    for (var j = bursts.length - 1; j >= 0; j--) {
      var p = bursts[j];
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--;
      if (p.life <= 0) { bursts.splice(j, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.4));
      rect(ctx, p.x, p.y, 1, 1, p.col);
    }
    ctx.globalAlpha = 1;

    // vinheta
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(-2, -2, W + 4, H + 4);
  }

  function drawCat(now) {
    var t = now - cat.since;
    var x = catPos.x, y = catPos.y;
    if (cat.state === "happy" && t > 4500) setCat("sleep");
    if (cat.state === "twitch" && t > 2500) setCat("sleep");
    if (cat.state === "startled" && t > 2200) setCat("sleep");

    var bottom = y + CAT_SLEEP.height; // assente na pilha de livros

    if (cat.state === "happy" || cat.state === "startled") {
      var jump = cat.state === "startled" ? Math.max(0, Math.round(6 - t / 60)) : (t < 400 ? Math.round(Math.sin(t / 400 * 3.14) * 3) : 0);
      var sx = x + 6, sy = bottom - CAT_SIT.height - jump;
      ctx.drawImage(CAT_SIT, sx, sy);
      if (cat.state === "happy") {
        for (var h = 0; h < 3; h++) {
          var ht = (t / 1000 + h * 0.45) % 1.5;
          if (t < 3800) { ctx.globalAlpha = Math.max(0, 1 - ht / 1.5); ctx.drawImage(HEART, sx - 2 + h * 6, sy - 6 - ht * 14); ctx.globalAlpha = 1; }
        }
      } else if (t < 1500) {
        ctx.drawImage(BANG, sx + 6, sy - 8);
      }
      return;
    }

    // A dormir: a cabeça fica parada, o dorso sobe e desce, a ponta da cauda mexe.
    var img = cat.state === "twitch" ? CAT_TWITCH : CAT_SLEEP;
    var breath = reduced ? 0 : (Math.sin(now / 900) > 0.2 ? 1 : 0);
    ctx.drawImage(img, 0, 0, 11, 11, x, y, 11, 11);                 // cabeça e patas
    ctx.drawImage(img, 11, 0, 21, 11, x + 11, y - breath, 21, 11);   // dorso
    if (breath) ctx.drawImage(img, 11, 10, 21, 1, x + 11, y + 10, 21, 1);
    ctx.drawImage(img, 0, 11, 32, 4, x, y + 11, 32, 4);              // cauda à frente
    if (!reduced && Math.floor(now / 500) % 6 === 1) {               // a ponta da cauda mexe
      rect(ctx, x + 1, y + 12, 1, 2, "#a4541f");
      rect(ctx, x, y + 12, 1, 2, "#2a160c");
      rect(ctx, x + 1, y + 14, 1, 1, "#2a160c");
    }

    if (cat.state !== "twitch" && !reduced) {
      var zt = (now / 1400) % 2;
      if (zt < 1.4) { ctx.globalAlpha = Math.max(0, 1 - zt / 1.4); ctx.drawImage(ZED, x - 2 - Math.round(zt * 3), y - 2 - Math.round(zt * 8)); ctx.globalAlpha = 1; }
    }
  }

  function setCat(s) { cat.state = s; cat.since = performance.now(); }

  // ── Tamanho ──────────────────────────────────────────
  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    scale = Math.max(2, Math.round(vh / 180));
    if (vw / scale < 160) scale = Math.max(2, Math.floor(vw / 160));
    W = Math.ceil(vw / scale); H = Math.ceil(vh / scale);
    canvas.width = W; canvas.height = H;
    canvas.style.width = W * scale + "px";
    canvas.style.height = H * scale + "px";
    ctx.imageSmoothingEnabled = false;
    buildBackground();
    dust = [];
    for (var i = 0; i < 70; i++) dust.push(spawnDust(i >= 50));
  }

  var resizeTimer;
  window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });
  document.addEventListener("visibilitychange", function () {
    running = !document.hidden;
    if (running) requestAnimationFrame(draw);
  });

  resize();
  requestAnimationFrame(draw);

  window.Scene = {
    fx: function (kind) {
      if (kind === "wrong" || kind === "fail") { if (!reduced) shake = kind === "fail" ? 12 : 7; burst("dust"); }
      else burst(kind);
    },
    cat: setCat
  };
})();
