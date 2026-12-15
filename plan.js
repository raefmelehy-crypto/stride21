/* Stride 21 — training plan engine (no DOM). Works in the browser and in Node for tests. */
(function (root) {
  'use strict';
  var DAY = 86400000;
  var HM = 21.1;

  function parseDate(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function iso(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function daysBetween(a, b) { return Math.round((b - a) / DAY); }
  function half(x) { return Math.round(x * 2) / 2; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* ---------- paces (seconds per km) ---------- */
  function paces(tenK) {
    if (!tenK) return null;
    var p10 = tenK / 10;
    var hmTime = tenK * Math.pow(HM / 10, 1.06);
    var pHM = hmTime / HM;
    return {
      tenK: tenK, p10: p10, hmTime: hmTime, pHM: pHM,
      easy: [p10 * 1.18, p10 * 1.30],
      long: [p10 * 1.18, p10 * 1.30],
      recovery: [p10 * 1.30, p10 * 1.42],
      tempo: [p10 * 1.03, p10 * 1.07],
      interval: [p10 * 0.96, p10 * 1.0],
      race: [pHM * 0.99, pHM * 1.01]
    };
  }

  /* ---------- long run ladder ---------- */
  function longRuns(N, L0) {
    var peak = L0 >= 19 ? 21 : 20;
    var L = new Array(N + 1);
    if (N === 1) { L[1] = HM; return { L: L, B: 0, peak: peak, reached: L0 }; }
    var taper = N >= 8 ? 1 : 0;
    var B = N - 1 - taper;
    var cut = {};
    if (B >= 6) for (var w = 4; w < B; w += 4) cut[w] = true;
    var nonCut = [];
    for (w = 1; w <= B; w++) if (!cut[w]) nonCut.push(w);
    // very long plans: hold the base first, then ramp over the last ~16 build weeks
    var rampFrom = Math.max(1, B - 15);
    var ramp = nonCut.filter(function (x) { return x >= rampFrom; });
    var k = ramp.length, v = L0, prev = L0, reached = L0;
    nonCut.forEach(function (x) { if (x < rampFrom) L[x] = half(L0); });
    nonCut = ramp;
    for (var i = 0; i < k; i++) {
      var ideal = k === 1 ? L0 : L0 + (peak - L0) * i / (k - 1);
      if (i === 0) v = L0;
      else v = Math.max(prev, Math.min(ideal, prev * 1.12, prev + 2));
      v = half(v);
      L[nonCut[i]] = v; prev = v; reached = Math.max(reached, v);
    }
    for (w = 1; w <= B; w++) if (cut[w]) L[w] = half(Math.max(8, L[w - 1] * 0.75));
    if (taper) L[B + 1] = half(clamp(reached * 0.65, 10, 14));
    L[N] = HM;
    return { L: L, B: B, peak: peak, reached: reached, cut: cut };
  }

  /* ---------- run slots by days since long run (0 = long-run day) ---------- */
  var SLOTS = {
    3: { 0: 'L', 3: 'Q1', 5: 'E' },
    4: { 0: 'L', 2: 'E', 3: 'Q1', 5: 'E' },
    5: { 0: 'L', 1: 'R', 2: 'E', 3: 'Q1', 5: 'Q2' },
    6: { 0: 'L', 1: 'R', 2: 'E', 3: 'Q1', 4: 'E', 5: 'Q2' }
  };

  function phaseOf(w, N, B, cut) {
    if (w === N) return 'race';
    if (w > B) return 'taper';
    if (cut && cut[w]) return 'cutback';
    var f = B <= 1 ? 1 : (w - 1) / (B - 1);
    if (f < 0.34) return 'base';
    if (f < 0.75) return 'build';
    return 'peak';
  }

  function workout(slot, w, N, B, L, phase, f) {
    var Lw = L[w];
    var easy = clamp(half(Lw * 0.42), 5, 9);
    var rec = clamp(half(Lw * 0.3), 4, 6);
    var x;
    if (phase === 'race') {
      return null; // handled separately
    }
    if (slot === 'L') return { type: 'long', km: Lw };
    if (slot === 'R') return { type: 'recovery', km: rec };
    if (slot === 'E') return { type: 'easy', km: easy, strides: phase !== 'base' || w > 1 };
    if (phase === 'taper') {
      if (slot === 'Q1') return { type: 'tempo', km: 2 + 3 + 1.5, tempoKm: 3 };
      return { type: 'easy', km: clamp(easy - 1, 4, 7), strides: true };
    }
    if (phase === 'cutback') {
      if (slot === 'Q1') return { type: 'fartlek', km: easy, reps: 6 };
      return { type: 'easy', km: clamp(easy - 1, 4, 8), strides: true };
    }
    if (slot === 'Q1') {
      if (w === 1) return { type: 'easy', km: easy, strides: true };
      if (w % 2 === 1) {
        x = half(3 + f * 5);
        return { type: 'tempo', km: half(2 + x + 1.5), tempoKm: x };
      }
      if (f < 0.34) return { type: 'interval', km: 2 + 4.8 + 1.5 + 1.5, reps: 6, rep: 800, rest: '٤٠٠ م هرولة' };
      if (f < 0.67) return { type: 'interval', km: 2 + 5 + 1.5 + 1.5, reps: 5, rep: 1000, rest: 'دقيقتان هرولة' };
      return { type: 'interval', km: 2 + 6.4 + 1.5 + 1.5, reps: 4, rep: 1600, rest: '٣ دقائق هرولة' };
    }
    // Q2
    if (w === 1) return { type: 'easy', km: easy, strides: true };
    if (f < 0.4) { x = 6 + Math.round(f / 0.4 * 4); return { type: 'hills', km: half(easy - 1 + x * 0.15), reps: x }; }
    if (f < 0.7) return { type: 'progress', km: easy + 1, fastKm: 2 + Math.round((f - 0.4) / 0.3 * 1) };
    x = half(4 + (f - 0.7) / 0.3 * 4);
    return { type: 'pace', km: half(2 + x + 1.5), paceKm: x };
  }

  function raceWeek(off, isRaceDay) {
    if (isRaceDay) return { type: 'race', km: HM };
    switch (off) {
      case 1: return { type: 'rest' };
      case 2: return { type: 'easy', km: 5, strides: true };
      case 3: return { type: 'pace', km: 6, paceKm: 2 };
      case 4: return { type: 'rest' };
      case 5: return { type: 'easy', km: 3.5, strides: true };
      default: return { type: 'rest' };
    }
  }

  /* p: {startDate, raceDate|null, currentLong, runsPerWeek, longDay, tenK|null} */
  function buildPlan(p) {
    var start = parseDate(p.startDate);
    var runs = clamp(parseInt(p.runsPerWeek, 10) || 5, 3, 6);
    var L0 = clamp(Number(p.currentLong) || 10, 5, 21);
    var race, longDay;
    if (p.raceDate) {
      race = parseDate(p.raceDate);
      if (race < addDays(start, 6)) race = addDays(start, 6);
      longDay = race.getDay();
    } else {
      longDay = typeof p.longDay === 'number' ? p.longDay : 5;
      race = addDays(start, 7 * 12 - 1);
      while (race.getDay() !== longDay) race = addDays(race, 1);
    }
    var total = daysBetween(start, race) + 1;
    var N = Math.ceil(total / 7);
    var lr = longRuns(N, L0);
    var L = lr.L, B = lr.B;
    var days = [];
    for (var i = 0; i < total; i++) {
      var date = addDays(start, i);
      var back = daysBetween(date, race);
      var w = N - Math.floor(back / 7);
      var off = (7 - (back % 7)) % 7;
      var phase = phaseOf(w, N, B, lr.cut);
      var f = B <= 1 ? 1 : clamp((w - 1) / (B - 1), 0, 1);
      var wo;
      if (phase === 'race') wo = raceWeek(off, back === 0);
      else {
        var slot = SLOTS[runs][off];
        wo = slot ? workout(slot, w, N, B, L, phase, f) : { type: 'rest' };
      }
      var strength = null;
      if (phase !== 'race' && (off === 2 || off === 4)) strength = off === 2 ? 'A' : 'B';
      if (phase === 'taper' && off === 4) strength = null;
      if (phase === 'race' && off === 2) strength = 'M';
      days.push({ date: iso(date), week: w, off: off, phase: phase, w: wo, strength: strength });
    }
    var weeks = [];
    for (w = 1; w <= N; w++) {
      var dd = days.filter(function (d) { return d.week === w; });
      var km = dd.reduce(function (s, d) { return s + (d.w && d.w.km ? d.w.km : 0); }, 0);
      weeks.push({ week: w, phase: dd.length ? dd[0].phase : '', long: L[w], km: Math.round(km * 10) / 10, start: dd.length ? dd[0].date : null, end: dd.length ? dd[dd.length - 1].date : null });
    }
    return {
      start: iso(start), race: iso(race), raceIsReal: !!p.raceDate, longDay: longDay,
      N: N, peak: lr.peak, reached: lr.reached, short: N < 8, days: days, weeks: weeks,
      paces: paces(p.tenK)
    };
  }

  var api = { buildPlan: buildPlan, paces: paces, longRuns: longRuns, iso: iso, parseDate: parseDate, addDays: addDays, daysBetween: daysBetween, HM: HM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PlanEngine = api;
})(this);
