/* Stride 21 — delight layer: confetti, sounds, haptics, count-ups. */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['#ff6fb1', '#ff6fb1', '#ff8cc6', '#c9a7ff', '#ffffff', '#ddf247'];

  /* ---------- confetti (canvas, no library) ---------- */
  var cv = null, ctx = null, parts = [], raf = 0;
  function ensure() {
    if (cv) return;
    cv = document.createElement('canvas'); cv.className = 'fxcanvas'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv); ctx = cv.getContext('2d'); size();
    window.addEventListener('resize', size);
  }
  function size() {
    if (!cv) return; var d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * d; cv.height = innerHeight * d; cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    if (ctx) ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function burst(opts) {
    if (reduce) return; ensure(); if (!ctx) return;
    opts = opts || {};
    var n = opts.count || 120, x = opts.x != null ? opts.x : innerWidth / 2, y = opts.y != null ? opts.y : innerHeight * 0.35;
    var spread = opts.spread || 1;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = (4 + Math.random() * 9) * spread;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6 * spread, g: 0.32 + Math.random() * 0.12,
        w: 5 + Math.random() * 7, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .4,
        c: COLORS[(Math.random() * COLORS.length) | 0], life: 0, max: 90 + Math.random() * 70, shape: Math.random() < .3 ? 1 : 0
      });
    }
    if (!raf) raf = requestAnimationFrame(step);
  }
  function rain() { // gentle side cannons for big moments
    burst({ x: 0, y: innerHeight * .7, count: 80, spread: 1.2 });
    setTimeout(function () { burst({ x: innerWidth, y: innerHeight * .7, count: 80, spread: 1.2 }); }, 180);
    setTimeout(function () { burst({ count: 140 }); }, 420);
  }
  function step() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(function (p) { return p.life < p.max && p.y < innerHeight + 40; });
    parts.forEach(function (p) {
      p.life++; p.vx *= 0.985; p.vy = p.vy * 0.985 + p.g; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p.life / p.max * 0.9);
      ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      if (p.shape) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 6.3); ctx.fill(); }
      else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.life / 6)));
      ctx.restore();
    });
    raf = parts.length ? requestAnimationFrame(step) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  /* ---------- sounds: recorded voice cues + synthesized chimes ---------- */
  var cache = {}, actx = null, enabled = true;
  function audio(name) {
    if (!cache[name]) { cache[name] = new Audio('audio/' + name + '.mp3'); cache[name].preload = 'auto'; }
    return cache[name];
  }
  function voice(name) {
    if (!enabled) return;
    try {
      Object.keys(cache).forEach(function (k) { if (k !== name) { cache[k].pause(); } });
      var a = audio(name); a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function () { });
    } catch (e) { }
  }
  function chime(kind) {
    if (!enabled) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var notes = kind === 'tap' ? [880] : kind === 'badge' ? [659, 880, 1175, 1568] : [523, 659, 784, 1047];
      var t0 = actx.currentTime + 0.01;
      notes.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t = t0 + i * (kind === 'tap' ? 0 : 0.09);
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === 'tap' ? 0.05 : 0.14, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'tap' ? 0.09 : 0.45));
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.5);
      });
    } catch (e) { }
  }
  function haptic(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 30); } catch (e) { } }
  function preload() { ['finish', 'record', 'half', 'strength', 'start'].forEach(audio); }

  /* ---------- count-up numbers (Arabic digits) ---------- */
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function arNum(v, dec) { var s = v.toFixed(dec); if (document.documentElement.lang === 'en') return s; return s.replace(/[0-9]/g, function (d) { return AR[d]; }).replace('.', '٫'); }
  function countUp(el, to, dec, ms) {
    if (!el) return; dec = dec || 0;
    if (reduce) { el.textContent = arNum(to, dec); return; }
    var t0 = performance.now(); ms = ms || 1100;
    function f(now) {
      var k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = arNum(to * e, dec);
      if (k < 1) requestAnimationFrame(f);
    }
    el.textContent = arNum(to, dec);
    requestAnimationFrame(function (now) { t0 = now; f(now); });
  }

  window.FX = {
    reduce: reduce, burst: burst, rain: rain, voice: voice, chime: chime, haptic: haptic, countUp: countUp, preload: preload,
    setSound: function (on) { enabled = !!on; if (!on) Object.keys(cache).forEach(function (k) { cache[k].pause(); }); }
  };
})();
