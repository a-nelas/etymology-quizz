// Efeitos sonoros 8-bit, sintetizados com a Web Audio API (sem ficheiros de áudio).
// Sfx.play(nome) · Sfx.muted() · Sfx.setMuted(bool) · Sfx.unlock()
(function () {
  "use strict";

  var ctx = null, master = null, noiseBuf = null;
  var muted = false;
  var lastPlay = {};

  // O AudioContext só é criado depois de um gesto do utilizador (regras de autoplay).
  function unlock() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    window.addEventListener(ev, unlock, { capture: true, passive: true });
  });

  function tone(type, freq, start, dur, vol, slideTo) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    var t = ctx.currentTime + start;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(start, dur, vol, filterType, freq, freqTo) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    var t = ctx.currentTime + start;
    s.buffer = noiseBuf;
    f.type = filterType; f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  var SOUNDS = {
    hover: function () { tone("square", 1760, 0, 0.03, 0.03); },
    select: function () { noise(0, 0.14, 0.25, "bandpass", 1800, 5000); noise(0.06, 0.1, 0.12, "highpass", 3000); },
    wrong: function () { tone("square", 196, 0, 0.12, 0.12); tone("square", 147, 0.13, 0.22, 0.12); },
    correct: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone("square", f, i * 0.08, 0.12, 0.09); });
      tone("triangle", 2093, 0.34, 0.5, 0.12);
      tone("triangle", 1568, 0.34, 0.5, 0.06);
    },
    fail: function () {
      [392, 349.23, 311.13, 261.63].forEach(function (f, i) { tone("square", f, i * 0.16, 0.18, 0.08); });
      tone("triangle", 130.81, 0.64, 0.45, 0.12);
    },
    open: function () { tone("triangle", 110, 0, 0.12, 0.25, 60); noise(0, 0.08, 0.12, "lowpass", 600); },
    close: function () { tone("triangle", 90, 0, 0.1, 0.22, 50); noise(0, 0.06, 0.1, "lowpass", 500); },
    type: function () { tone("square", 900 + Math.random() * 300, 0, 0.015, 0.015); },
    toggle: function () { tone("square", 880, 0, 0.06, 0.06); tone("square", 1318.5, 0.07, 0.08, 0.06); }
  };
  var MIN_GAP = { hover: 40, type: 45 };

  function play(name) {
    if (muted || !SOUNDS[name]) return;
    var now = performance.now();
    if (MIN_GAP[name] && now - (lastPlay[name] || 0) < MIN_GAP[name]) return;
    lastPlay[name] = now;
    if (!unlock()) return;
    try { SOUNDS[name](); } catch (e) { /* ignorar */ }
  }

  window.Sfx = {
    play: play,
    unlock: unlock,
    muted: function () { return muted; },
    setMuted: function (m) { muted = !!m; },
    hasContext: function () { return !!ctx; }
  };
})();
