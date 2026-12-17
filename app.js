/* Stride 21 — app UI. Data stays on this device (localStorage). */
(function () {
  'use strict';
  var LANG = (function () { try { return localStorage.getItem('stride21-lang') === 'en' ? 'en' : 'ar'; } catch (e) { return 'ar'; } })();
  var EN = window.I18N_EN || {};
  var VERSION = 2;
  function tr(s) {
    if (LANG !== 'en') return s;
    var e = EN[s]; if (e != null) return e;
    return String(s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/٫/g, '.');
  }
  var P = window.PlanEngine, C = (LANG === 'en' && window.ContentEN) ? window.ContentEN : window.Content;
  document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl';
  var KEY = 'stride21-v1';
  var $app = document.getElementById('app');
  var $modal = document.getElementById('modal');
  var $toast = document.getElementById('toast');

  var state = load();
  var plan = null, dayMap = {};
  var view = 'today';
  var setupFrom = null;
  var deferredInstall = null;
  var resetArmed = false;

  /* ---------------- storage ---------------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { toast(tr('تعذّر الحفظ على هذا الجهاز')); }
  }
  function rebuild() {
    if (!state || !state.profile) { plan = null; dayMap = {}; return; }
    plan = P.buildPlan(state.profile);
    dayMap = {};
    plan.days.forEach(function (d) { dayMap[d.date] = d; });
  }

  /* ---------------- formatting ---------------- */
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(x) { if (LANG === 'en') return String(x); return String(x).replace(/[0-9]/g, function (d) { return AR[d]; }).replace(/\./g, '٫'); }
  function toEn(s) {
    return String(s == null ? '' : s)
      .replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); })
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٫,]/g, '.').replace(/[：]/g, ':').trim();
  }
  function num(s) { var n = parseFloat(toEn(s)); return isFinite(n) ? n : NaN; }
  function kmTxt(x) { return ar(Math.round(x * 10) / 10); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return ar(h ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s));
  }
  function fmtPace(spk) { if (!spk || !isFinite(spk)) return '--'; var s = Math.round(spk); return ar(Math.floor(s / 60) + ':' + pad(s % 60)); }
  function parseDur(str) {
    str = toEn(str); if (!str) return NaN;
    var parts = str.split(':').map(function (x) { return parseFloat(x); });
    if (parts.some(function (x) { return !isFinite(x) || x < 0; })) return NaN;
    if (parts.length === 1) return parts[0] * 60;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return NaN;
  }
  function todayISO() { return P.iso(new Date()); }
  var WD = [tr('الأحد'), tr('الاثنين'), tr('الثلاثاء'), tr('الأربعاء'), tr('الخميس'), tr('الجمعة'), tr('السبت')];
  function mins(n) { if (LANG === 'en') return n + (n === 1 ? ' minute' : ' minutes'); return ar(n) + (n >= 3 && n <= 10 ? tr(' دقائق') : tr(' دقيقة')); }
  var SHORT = [tr('أحد'), tr('اثنين'), tr('ثلاثاء'), tr('أربعاء'), tr('خميس'), tr('جمعة'), tr('سبت')];
  var MONTHS = [tr('يناير'), tr('فبراير'), tr('مارس'), tr('أبريل'), tr('مايو'), tr('يونيو'), tr('يوليو'), tr('أغسطس'), tr('سبتمبر'), tr('أكتوبر'), tr('نوفمبر'), tr('ديسمبر')];
  function dLabel(iso, withDay) {
    var d = P.parseDate(iso);
    return (withDay === false ? '' : WD[d.getDay()] + ' ') + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()];
  }
  function daysWord(n) { if (LANG === 'en') return n + (n === 1 ? ' day' : ' days'); return n === 1 ? tr('يوم واحد') : n === 2 ? tr('يومان') : ar(n) + (n >= 3 && n <= 10 ? tr(' أيام') : tr(' يومًا')); }

  /* ---------------- workout text ---------------- */
  function describe(wo) {
    var T = C.TYPES[wo.type] || C.TYPES.rest, L = [], pz = plan && plan.paces, pace = null;
    switch (wo.type) {
      case 'long':
        L.push(kmTxt(wo.km) + tr(' كم متواصلة بسرعة مريحة'));
        if (wo.km >= 14) L.push(tr('خذي ماءً معك، ولا بأس بمشي دقيقة للشرب كل ٣ إلى ٤ كم'));
        if (wo.km >= 16) L.push(tr('جربي وقود السباق (جل أو تمر) كل ٣٠ إلى ٤٠ دقيقة'));
        pace = pz && pz.long; break;
      case 'easy':
        L.push(kmTxt(wo.km) + tr(' كم سهلة'));
        if (wo.strides) L.push(C.STRIDES);
        pace = pz && pz.easy; break;
      case 'recovery':
        L.push(kmTxt(wo.km) + tr(' كم بطيئة جدًا')); L.push(tr('لو الرجلان متعبتان جدًا، استبدليها بمشي ٣٠ دقيقة'));
        pace = pz && pz.recovery; break;
      case 'tempo':
        L.push(tr('إحماء ٢ كم سهلة')); L.push(kmTxt(wo.tempoKm) + tr(' كم بإيقاع التمبو')); L.push(tr('تبريد ١٫٥ كم سهلة'));
        pace = pz && pz.tempo; break;
      case 'interval':
        L.push(tr('إحماء ٢ كم سهلة ثم الإحماء الحركي')); L.push(ar(wo.reps) + ' × ' + ar(wo.rep) + tr(' م بسرعة التكرارات'));
        L.push(tr('بين كل تكرار: ') + tr(wo.rest)); L.push(tr('تبريد ١٫٥ كم سهلة'));
        pace = pz && pz.interval; break;
      case 'hills':
        L.push(tr('إحماء ٢ كم سهلة')); L.push(ar(wo.reps) + tr(' × ٦٠ ثانية طلوع بمجهود قوي'));
        L.push(tr('النزول مشيًا أو هرولة هو الراحة')); L.push(tr('تبريد سهل حتى يكتمل ') + kmTxt(wo.km) + tr(' كم تقريبًا'));
        L.push(tr('لا يوجد طلوع قريب؟ كوبري مشاة أو منحدر جراج، أو جهاز المشي بميل ٥ إلى ٦٪'));
        break;
      case 'progress':
        L.push(kmTxt(wo.km) + tr(' كم: أول ') + kmTxt(wo.km - wo.fastKm) + tr(' كم سهلة'));
        L.push(tr('آخر ') + kmTxt(wo.fastKm) + tr(' كم بسرعة السباق'));
        pace = pz && pz.race; break;
      case 'pace':
        L.push(tr('إحماء ٢ كم سهلة')); L.push(kmTxt(wo.paceKm) + tr(' كم بسرعة السباق')); L.push(tr('تبريد سهل'));
        pace = pz && pz.race; break;
      case 'fartlek':
        L.push(kmTxt(wo.km) + tr(' كم سهلة')); L.push(tr('خلالها ') + ar(wo.reps) + tr(' دفعات: دقيقة أسرع ثم دقيقتان سهلتان'));
        pace = pz && pz.easy; break;
      case 'race':
        L.push(tr('المسافة ٢١٫١ كم')); L.push(tr('أول ٣ كم أبطأ قليلًا من سرعة السباق'));
        L.push(tr('اشربي في كل محطة مياه، والوقود كما جربتِ في التدريب'));
        if (pz) L.push(tr('الزمن المتوقع حسب زمن الـ١٠ كم: حوالي ') + fmtDur(pz.hmTime));
        pace = pz && pz.race; break;
      default:
        L.push(tr('راحة كاملة أو مشي خفيف')); L.push(tr('إطالات وحركة ١٠ دقائق إن رغبتِ'));
    }
    var paceText = pace ? fmtPace(pace[1]) + tr(' إلى ') + fmtPace(pace[0]) + tr(' دقيقة لكل كم') : null;
    return { title: T.name, tag: T.tag, km: wo.km || 0, lines: L, effort: T.effort, pace: paceText };
  }

  /* ---------------- stats ---------------- */
  function logsOn(iso) { return state.logs.filter(function (l) { return l.date === iso; }); }
  function hasLog(iso) { return state.logs.some(function (l) { return l.date === iso; }); }
  function longest() { return state.logs.reduce(function (m, l) { return Math.max(m, l.km || 0); }, 0); }
  function totalKm() { return state.logs.reduce(function (s, l) { return s + (l.km || 0); }, 0); }
  function weekOf(iso) { var d = dayMap[iso]; return d ? d.week : null; }
  function streak() {
    if (!state.logs.length) return 0;
    var n = 0, d = new Date();
    for (var i = 0; i < 500; i++) {
      var iso = P.iso(d);
      if (iso < plan.start) break;
      var pd = dayMap[iso];
      var ok = hasLog(iso) || (pd && pd.w.type === 'rest' && i > 0);
      if (!ok && i === 0) { d = P.addDays(d, -1); continue; }
      if (!ok) break;
      n++; d = P.addDays(d, -1);
    }
    return n;
  }

  /* ---------------- badges ---------------- */
  var BADGES = [
    { id: 'first', n: tr('١'), t: tr('أول خطوة'), d: tr('سجّلتِ أول جري في الخطة'), ok: function () { return state.logs.length >= 1; } },
    { id: 'l12', n: tr('١٢'), t: tr('أبعد من العادة'), d: tr('جري ١٢ كم أو أكثر'), ok: function () { return longest() >= 12; } },
    { id: 'l15', n: tr('١٥'), t: tr('نصف الطريق وزيادة'), d: tr('جري ١٥ كم أو أكثر'), ok: function () { return longest() >= 15; } },
    { id: 'l18', n: tr('١٨'), t: tr('على الأبواب'), d: tr('جري ١٨ كم أو أكثر'), ok: function () { return longest() >= 18; } },
    { id: 'l21', n: tr('٢١'), t: tr('نصف ماراثون'), d: tr('جري ٢١٫١ كم كاملة'), ok: function () { return longest() >= 21.05; } },
    { id: 's7', n: tr('٧'), t: tr('أسبوع التزام'), d: tr('سلسلة التزام ٧ أيام'), ok: function () { return streak() >= 7; } },
    { id: 's21', n: tr('٢١'), t: tr('عادة ثابتة'), d: tr('سلسلة التزام ٢١ يومًا'), ok: function () { return streak() >= 21; } },
    { id: 't50', n: tr('٥٠'), t: tr('خمسون كيلو'), d: tr('مجموع جري ٥٠ كم'), ok: function () { return totalKm() >= 50; } },
    { id: 't100', n: tr('١٠٠'), t: tr('نادي المئة'), d: tr('مجموع جري ١٠٠ كم'), ok: function () { return totalKm() >= 100; } },
    { id: 't250', n: tr('٢٥٠'), t: tr('ماكينة جري'), d: tr('مجموع جري ٢٥٠ كم'), ok: function () { return totalKm() >= 250; } },
    { id: 'g5', n: tr('٥'), t: tr('رجلين حديد'), d: tr('٥ تمارين قوة منفذة'), ok: function () { return strengthDone() >= 5; } },
    { id: 'g15', n: tr('١٥'), t: tr('قوة ثابتة'), d: tr('١٥ تمرين قوة منفذ'), ok: function () { return strengthDone() >= 15; } }
  ];
  function strengthDone() { return Object.keys(state.checks || {}).filter(function (k) { return state.checks[k] && /:s$/.test(k); }).length; }
  function earnedNow() { return BADGES.filter(function (b) { try { return b.ok(); } catch (e) { return false; } }).map(function (b) { return b.id; }); }
  function newBadges() {
    if (!plan) return [];
    var have = state.badges || (state.badges = {}), fresh = [];
    earnedNow().forEach(function (id) { if (!have[id]) { have[id] = todayISO(); fresh.push(id); } });
    if (fresh.length) save();
    return fresh;
  }
  function medal(b, on, big) {
    return '<div class="medal' + (on ? ' on' : '') + (big ? ' big' : '') + '"><div class="mface"><b>' + b.n + '</b></div>' +
      (big ? '' : '<span class="mt">' + b.t + '</span>') + '</div>';
  }
  function showBadges(ids) {
    if (!ids.length) return;
    var bs = ids.map(function (id) { return BADGES.filter(function (b) { return b.id === id; })[0]; });
    setTimeout(function () {
      openModal(tr('<div class="unlock"><p class="kicker">شارة جديدة</p>') + medal(bs[0], true, true) + '<h2>' + bs[0].t + '</h2><p class="muted">' + bs[0].d + '</p>' +
        (bs.length > 1 ? tr('<p class="small">ومعها ') + (bs.length - 1 === 1 ? tr('شارة أخرى') : ar(bs.length - 1) + tr(' شارات أخرى')) + tr(' في صفحة التقدم</p>') : '') +
        tr('<button class="btn big" data-act="close">يلا نكمل</button></div>'));
      if (window.FX) { FX.chime('badge'); FX.rain(); FX.haptic([30, 60, 30]); }
    }, 1400);
  }
  function soundOn() { return state && state.sound !== false; }

  /* ---------------- shell ---------------- */
  var ICONS = {
    today: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.5"/>',
    plan: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    gym: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
    progress: '<path d="M4 19h16"/><path d="M6 15l4-4 3 3 5-6"/>',
    sound: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 10l4 4M20 10l-4 4"/>',
    more: '<circle cx="5.5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18.5" cy="12" r="1.5"/>'
  };
  function icon(name) { return '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true">' + ICONS[name] + '</svg>'; }

  function render() {
    closeModal();
    if (!state || !state.profile) {
      $app.innerHTML = state && state.step === 'setup' ? setupHTML() : welcomeHTML();
      bindSetup();
      return;
    }
    rebuild();
    if (state.seenV !== VERSION) { state.seenV = VERSION; save(); setTimeout(showWhatsNew, 700); }
    var tabs = [['today', tr('اليوم')], ['plan', tr('الخطة')], ['gym', tr('التمارين')], ['progress', tr('التقدم')], ['more', tr('المزيد')]];
    var body = view === 'plan' ? planHTML() : view === 'gym' ? gymHTML() : view === 'progress' ? progressHTML() : view === 'more' ? moreHTML() : todayHTML();
    $app.innerHTML = '<main class="screen">' + body + '</main>' +
      '<nav class="tabbar">' + tabs.map(function (t) {
        return '<button class="tab' + (view === t[0] ? ' on' : '') + '" data-tab="' + t[0] + '">' + icon(t[0]) + '<span>' + t[1] + '</span></button>';
      }).join('') + '</nav>';
    if (view === 'plan') {
      var cur = $app.querySelector('details.current');
      if (cur) setTimeout(function () { cur.scrollIntoView({ block: 'start' }); window.scrollBy(0, -12); }, 30);
    } else window.scrollTo(0, 0);
    animateIn();
  }
  function animateIn() {
    var bar = $app.querySelector('.ring .bar');
    if (bar) {
      var full = bar.getAttribute('data-to');
      if (window.FX && !FX.reduce) {
        bar.setAttribute('stroke-dasharray', '0 400');
        requestAnimationFrame(function () { requestAnimationFrame(function () { bar.setAttribute('stroke-dasharray', full); }); });
      }
      var lb = $app.querySelector('.ring [data-count]');
      if (lb && window.FX) FX.countUp(lb, parseFloat(lb.dataset.count), parseFloat(lb.dataset.count) % 1 ? 1 : 0);
    }
  }

  /* ---------------- welcome & setup ---------------- */
  function isIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isStandalone() { return window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
  function inAppBrowser() { return /FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(navigator.userAgent); }

  function welcomeHTML() {
    var tip = '';
    if (isIOS() && !isStandalone()) {
      tip = tr('<div class="note"><b>نصيحة قبل البداية:</b> ثبّتي التطبيق على الشاشة الرئيسية أولًا ثم افتحيه من الأيقونة، لأن بيانات Safari لا تنتقل إلى الأيقونة. ') +
        tr('<button class="link" data-act="install">كيف أثبّته؟</button></div>');
    }
    return '<section class="welcome">' + '<div class="wtop"><span class="vpill">' + tr('الإصدار ٢') + '</span>' + langBtn('langpill') + '</div>' +
      '<div class="art"><img src="hero.webp" alt="" width="960" height="1200" onerror="this.onerror=null;this.src=\'hero.jpg\'"><span class="spark s1"></span><span class="spark s2"></span><span class="spark s3"></span></div>' +
      tr('<p class="kicker">هدية لخطوتك القادمة</p>') +
      tr('<h1>من ١٠ كم اليوم<br>إلى <span class="neon">٢١٫١ كم</span> يوم السباق</h1>') +
      tr('<p class="lead">خطة تتدرج معك أسبوعًا بأسبوع: تمرين كل يوم، ومؤقت للجري، وتمارين قوة، ومتابعة لتقدمك حتى خط النهاية.</p>') +
      tr('<ul class="feat"><li>خطة مبنية على مستواك وتاريخ سباقك</li><li>تمرين اليوم واضح بخطواته وسرعته</li><li>بياناتك تبقى على هاتفك فقط</li></ul>') +
      tip +
      tr('<button class="btn big" data-act="start-setup">يلا نبدأ</button>') +
      '</section>';
  }

  function setupHTML() {
    var p = (state && state.profile) || setupFrom || {};
    var runs = p.runsPerWeek || 5, ld = typeof p.longDay === 'number' ? p.longDay : 5;
    var tenK = p.tenK ? toEn(fmtDur(p.tenK)) : '';
    return '<section class="setup">' +
      (state && state.profile ? tr('<button class="back" data-act="cancel-setup">رجوع</button>') : '') +
      '<h2>' + (state && state.profile ? tr('تعديل الخطة') : tr('أسئلة قليلة وتجهز خطتك')) + '</h2>' +
      '<form id="setup" novalidate>' +
      field(tr('اسمك'), '<input name="name" autocomplete="given-name" maxlength="30" value="' + esc(p.name || '') + tr('" placeholder="الاسم الأول">')) +
      field(tr('أطول مسافة تجرينها الآن (كم)'), '<input name="currentLong" inputmode="decimal" value="' + esc(p.currentLong != null ? p.currentLong : 10) + '">') +
      field(tr('زمن الـ١٠ كم (اختياري)'), '<input name="tenK" inputmode="numeric" dir="ltr" value="' + esc(tenK) + tr('" placeholder="مثل 62:30">'), tr('يساعدنا على حساب سرعة كل تمرين. اتركيه فارغًا إن لم تعرفيه.')) +
      field(tr('كم يومًا تجرين في الأسبوع؟'), '<div class="seg" data-name="runsPerWeek">' + [3, 4, 5, 6].map(function (n) {
        return '<button type="button" data-v="' + n + '" class="' + (n === runs ? 'on' : '') + '">' + ar(n) + '</button>';
      }).join('') + '</div>', tr('الأيام الباقية راحة أو تمارين قوة. ستة أيام هي الحد الأعلى، يوم راحة واحد على الأقل ضروري.')) +
      field(tr('تاريخ نصف الماراثون (اختياري)'), '<input type="date" name="raceDate" value="' + esc(p.raceDate || '') + '">', tr('بدون تاريخ نصنع خطة ١٢ أسبوعًا تنتهي بأول ٢١٫١ كم لك.')) +
      '<div id="longDayWrap">' + field(tr('يوم الجري الطويل'), '<select name="longDay">' + WD.map(function (n, i) {
        return '<option value="' + i + '"' + (i === ld ? ' selected' : '') + '>' + n + '</option>';
      }).join('') + '</select>', tr('مع تحديد تاريخ السباق يصبح يوم السباق هو يوم الجري الطويل تلقائيًا.')) + '</div>' +
      field(tr('تاريخ بداية الخطة'), '<input type="date" name="startDate" value="' + esc(p.startDate || todayISO()) + '">') +
      '<p class="err" id="setupErr" hidden></p>' +
      '<button class="btn big" type="submit">' + (state && state.profile ? tr('حفظ الخطة') : tr('اصنعي خطتي')) + '</button>' +
      '</form></section>';
  }
  function field(label, input, hint) {
    if (input.indexOf('class="seg') >= 0) return '<div class="field"><span class="lbl">' + label + '</span>' + input + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
    return '<label class="field"><span class="lbl">' + label + '</span>' + input + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</label>';
  }
  function bindSetup() {
    var f = document.getElementById('setup');
    if (!f) return;
    f.querySelectorAll('.seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        b.parentNode.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
      });
    });
    var rd = f.elements.raceDate, wrap = document.getElementById('longDayWrap');
    function syncLD() { wrap.style.opacity = rd.value ? '.45' : '1'; f.elements.longDay.disabled = !!rd.value; }
    rd.addEventListener('change', syncLD); syncLD();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = document.getElementById('setupErr');
      function fail(m) { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: 'center' }); }
      var name = f.elements.name.value.trim();
      var cl = num(f.elements.currentLong.value);
      var tk = f.elements.tenK.value.trim() ? parseDur(f.elements.tenK.value) : null;
      var runs = parseInt(f.querySelector('.seg .on').dataset.v, 10);
      var start = f.elements.startDate.value || todayISO();
      var race = rd.value || null;
      if (!name) return fail(tr('اكتبي اسمك من فضلك.'));
      if (!(cl >= 3 && cl <= 30)) return fail(tr('أطول مسافة يجب أن تكون رقمًا بين ٣ و٣٠ كم.'));
      if (tk !== null && !(tk >= 1800 && tk <= 6000)) return fail(tr('زمن الـ١٠ كم يكتب بالدقائق والثواني، مثل 62:30.'));
      if (race && P.daysBetween(P.parseDate(start), P.parseDate(race)) < 21) return fail(tr('تاريخ السباق يجب أن يكون بعد بداية الخطة بثلاثة أسابيع على الأقل.'));
      var prof = { name: name, currentLong: Math.round(cl * 10) / 10, tenK: tk, runsPerWeek: runs, raceDate: race, longDay: parseInt(f.elements.longDay.value, 10), startDate: start };
      var isNew = !state || !state.profile;
      if (isNew) state = { v: 1, seenV: VERSION, profile: prof, logs: [], checks: {}, created: new Date().toISOString() };
      else { state.profile = prof; delete state.step; }
      save(); view = 'today'; render();
      toast(isNew ? tr('خطتك جاهزة. بالتوفيق!') : tr('تم تحديث الخطة، وسجلّك محفوظ كما هو'));
      if (isNew && window.FX) { setTimeout(function () { FX.rain(); FX.chime('badge'); FX.haptic(30); }, 250); }
    });
  }

  /* ---------------- today ---------------- */
  function greeting() { var h = new Date().getHours(); return h < 12 ? tr('صباح الخير') : tr('مساء الخير'); }
  function ring(frac, val, sub) {
    var r = 52, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac)), da = (c * f).toFixed(1) + ' ' + c.toFixed(1);
    var ticks = [10, 15, 21.1].map(function (k) {
      var a = (k / P.HM) * 2 * Math.PI - Math.PI / 2;
      return '<circle class="tick' + (val >= k - 0.05 ? ' hit' : '') + '" cx="' + (60 + r * Math.cos(a)).toFixed(1) + '" cy="' + (60 + r * Math.sin(a)).toFixed(1) + '" r="3"/>';
    }).join('');
    return '<div class="ring' + (f >= 1 ? ' full' : '') + '"><svg viewBox="0 0 120 120"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9a7ff"/><stop offset="1" stop-color="#ff6fb1"/></linearGradient></defs>' +
      '<circle cx="60" cy="60" r="' + r + '" class="track"/>' +
      '<circle cx="60" cy="60" r="' + r + '" class="bar" stroke="url(#rg)" stroke-dasharray="' + da + '" data-to="' + da + '" transform="rotate(-90 60 60)"/>' + ticks + '</svg>' +
      '<div class="ringtxt"><b data-count="' + (Math.round(val * 10) / 10) + '">' + kmTxt(val) + '</b><span>' + sub + '</span></div></div>';
  }
  function workoutCard(d, opts) {
    var w = describe(d.w), done = hasLog(d.date), isToday = d.date === todayISO();
    var html = '<article class="card wo ' + d.w.type + (done ? ' done' : '') + '">' +
      '<div class="row between"><span class="chip">' + C.PHASES[d.phase] + tr('، الأسبوع ') + ar(d.week) + '</span>' +
      (done ? tr('<span class="chip ok">تم</span>') : '') + '</div>' +
      '<h3>' + w.title + (w.km ? ' <span class="km">' + kmTxt(w.km) + tr(' كم</span>') : '') + '</h3>' +
      '<ul class="steps">' + w.lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>' +
      '<p class="effort">' + w.effort + '</p>' +
      (w.pace ? tr('<p class="pace">السرعة المقترحة: <b>') + w.pace + '</b></p>' : '');
    if (d.strength) {
      var s = C.STRENGTH[d.strength], sk = d.date + ':s', sd = !!state.checks[sk];
      html += '<div class="sub row between"><span>+ ' + s.name + ' (' + mins(s.mins) + ')</span>' +
        '<span class="row gap"><button class="mini" data-act="routine" data-id="' + d.strength + tr('">افتحي</button>') +
        '<button class="mini' + (sd ? ' on' : '') + '" data-act="check" data-key="' + sk + '">' + (sd ? tr('تم') : tr('علّمي تم')) + '</button></span></div>';
    }
    if (opts && opts.actions && d.w.type !== 'rest') {
      html += '<div class="row gap acts">' +
        (isToday ? tr('<button class="btn" data-act="timer">ابدئي المؤقت</button>') : '') +
        '<button class="btn ghost" data-act="log" data-date="' + d.date + '">' + (done ? tr('سجّلي جريًا آخر') : tr('سجّلي الجري')) + '</button></div>';
    }
    if (done) {
      html += logsOn(d.date).map(function (l) {
        return tr('<p class="logline">سجّلتِ ') + kmTxt(l.km) + tr(' كم في ') + fmtDur(l.sec) + (l.sec && l.km ? ' (' + fmtPace(l.sec / l.km) + tr(' لكل كم)') : '') + '</p>';
      }).join('');
    }
    return html + '</article>';
  }

  function langBtn(cls) {
    return '<button class="' + cls + '" data-act="lang" lang="' + (LANG === 'en' ? 'ar' : 'en') + '" aria-label="' + (LANG === 'en' ? 'العربية' : 'English') + '">' + (LANG === 'en' ? 'ع' : 'EN') + '</button>';
  }
  var CHEERS = [
    ['كل كيلو اليوم يقرّبك من الـ٢١٫١.', 'Every km today brings you closer to 21.1.'],
    ['البطء ليس ضعفًا، الاستمرار هو السر.', 'Slow isn\u2019t weak. Showing up is the secret.'],
    ['أنتِ أقوى من أول يوم بدأتِ فيه.', 'You\u2019re stronger than the day you started.'],
    ['الجري السهل اليوم هو سرعتك يوم السباق.', 'Today\u2019s easy run is your race day speed.'],
    ['خطوة صغيرة كل يوم تصنع مسافة كبيرة.', 'Small steps every day add up to a big distance.'],
    ['جسمك يتذكر كل تمرين، حتى الأيام الصعبة.', 'Your body remembers every workout, even the hard days.'],
    ['يوم الراحة جزء من الخطة، استمتعي به.', 'Rest days are part of the plan. Enjoy them.'],
    ['خط النهاية ينتظرك، وأنتِ في الطريق إليه.', 'The finish line is waiting, and you\u2019re on your way.']
  ];
  function cheer() {
    var n = Math.floor(Date.now() / 86400000);
    return CHEERS[n % CHEERS.length][LANG === 'en' ? 1 : 0];
  }
  function weekBar(d) {
    if (!d) return '';
    var wk = plan.weeks.filter(function (x) { return x.week === d.week; })[0];
    if (!wk || !wk.km) return '';
    var dates = {}; plan.days.forEach(function (x) { if (x.week === d.week) dates[x.date] = 1; });
    var got = state.logs.reduce(function (s, l) { return s + (dates[l.date] ? (l.km || 0) : 0); }, 0);
    var pc = Math.min(100, Math.round(got / wk.km * 100));
    return '<section class="card wkbar"><div class="row between"><b>' + tr('هذا الأسبوع') + '</b><span class="muted small">' + kmTxt(got) + tr(' من ') + kmTxt(wk.km) + tr(' كم') + '</span></div>' +
      '<div class="bar' + (pc >= 100 ? ' full' : '') + '"><i style="width:' + pc + '%"></i></div></section>';
  }
  function showWhatsNew() {
    openModal('<div class="unlock whatsnew"><p class="kicker"><span class="vpill">' + tr('الإصدار ٢') + '</span></p><h2>' + tr('الجديد في Stride 21') + '</h2><ul class="steps">' +
      '<li>' + tr('ألوان جديدة بالوردي والبنفسجي') + '</li>' +
      '<li>' + tr('عربي وEnglish: غيّري اللغة من زر EN أعلى الشاشة أو من «المزيد»') + '</li>' +
      '<li>' + tr('شريط يوضح مسافة الأسبوع في صفحة اليوم') + '</li>' +
      '<li>' + tr('جملة تشجيع جديدة كل يوم') + '</li></ul>' +
      '<p class="muted small">' + tr('خطتك وسجلّك محفوظان كما هما.') + '</p>' +
      '<button class="btn big" data-act="close">' + tr('يلا نكمل') + '</button></div>');
  }

  function todayHTML() {
    var t = todayISO(), d = dayMap[t], name = esc(state.profile.name);
    var daysLeft = P.daysBetween(P.parseDate(t), P.parseDate(plan.race));
    var lg = longest(), base = state.profile.currentLong;
    var best = Math.max(lg, base);
    var top = '<header class="hello"><div class="hart" aria-hidden="true"></div><div><p class="muted">' + greeting() + '</p><h1>' + name + '</h1></div>' +
      '<span class="hbtns">' + langBtn('iconbtn langbtn') +
      '<button class="iconbtn" data-act="sound" aria-label="' + (soundOn() ? tr('كتم الصوت') : tr('تشغيل الصوت')) + '">' + icon(soundOn() ? 'sound' : 'mute') + '</button></span></header>' +
      '<p class="cheer">' + cheer() + '</p>';
    if (!isStandalone() && !state.hideInstall) {
      top += tr('<div class="banner"><span>ثبّتي التطبيق على الشاشة الرئيسية ليفتح كتطبيق عادي.</span>') +
        tr('<span class="row gap"><button class="mini" data-act="install">كيف؟</button><button class="mini ghost" data-act="hide-install" aria-label="إخفاء">×</button></span></div>');
    }
    var hero = '<section class="card hero">' + ring(best / P.HM, best, tr('من ٢١٫١ كم')) +
      '<div class="herotxt">' + (daysLeft > 0 ? '<p class="big">' + daysWord(daysLeft) + tr('</p><p class="muted">على ') + (plan.raceIsReal ? tr('نصف الماراثون') : tr('أول ٢١٫١ كم لك')) + '</p>' :
        daysLeft === 0 ? tr('<p class="big neon">اليوم!</p><p class="muted">يوم الـ٢١٫١ كم</p>') : tr('<p class="big">مبروك</p><p class="muted">انتهت الخطة</p>')) +
      tr('<p class="muted small">أطول جري لكِ: ') + kmTxt(best) + tr(' كم</p>') +
      '<p class="streak' + (streak() >= 3 ? ' hot' : '') + tr('"><span class="flame"></span>سلسلة الالتزام: <b>') + ar(streak()) + '</b></p></div></section>';
    hero += weekBar(d);
    var main;
    if (!d && t < plan.start) {
      main = tr('<h2 class="sec">خطتك تبدأ ') + dLabel(plan.start) + '</h2>' + workoutCard(dayMap[plan.start], {});
    } else if (!d) {
      main = tr('<section class="card"><h3>أحسنتِ، الخطة اكتملت</h3><p>لو عندك سباق جديد، ضعي تاريخه من «المزيد» ثم «تعديل الخطة»، وسجلّك يبقى كما هو.</p>') +
        '<button class="btn ghost" data-act="log" data-date="' + t + tr('">سجّلي جريًا</button></section>');
    } else {
      main = tr('<h2 class="sec">تمرين اليوم</h2>') + workoutCard(d, { actions: true });
      if (d.w.type === 'rest') main += tr('<p class="center muted small">جريتِ اليوم رغم ذلك؟ <button class="link" data-act="log" data-date="') + t + tr('">سجّليه</button></p>');
      var tm = dayMap[P.iso(P.addDays(P.parseDate(t), 1))];
      if (tm) {
        var tw = describe(tm.w);
        main += tr('<p class="next">غدًا: <b>') + tw.title + '</b>' + (tw.km ? tr('، ') + kmTxt(tw.km) + tr(' كم') : '') + '</p>';
      }
      main += weekStrip(d.week);
    }
    var tip = C.TIPS[(P.daysBetween(P.parseDate(plan.start), P.parseDate(t)) % C.TIPS.length + C.TIPS.length) % C.TIPS.length];
    main += '<section class="card tip"><h4>' + tip.t + '</h4><p>' + tip.b + '</p></section>';
    return top + hero + main;
  }

  function weekStrip(w) {
    var dd = plan.days.filter(function (x) { return x.week === w; }), t = todayISO();
    return '<div class="strip">' + dd.map(function (x) {
      var dn = P.parseDate(x.date).getDay(), done = hasLog(x.date), rest = x.w.type === 'rest';
      var cls = (x.date === t ? ' now' : '') + (done ? ' done' : rest ? ' rest' : x.date < t ? ' miss' : '');
      return '<button class="sd' + cls + '" data-act="day" data-date="' + x.date + '"><span>' + SHORT[dn] + '</span><b>' +
        (rest ? tr('راحة') : kmTxt(x.w.km)) + '</b></button>';
    }).join('') + '</div>';
  }

  /* ---------------- plan ---------------- */
  function planHTML() {
    var t = todayISO(), curW = (dayMap[t] || {}).week || (t < plan.start ? 1 : plan.N);
    var head = tr('<h1 class="title">خطتك</h1><section class="card">') +
      '<p>' + ar(plan.N) + tr(' أسبوعًا، من ') + dLabel(plan.start, false) + tr(' إلى ') + dLabel(plan.race, false) + '</p>' +
      tr('<p class="muted small">أطول جري قبل السباق: ') + kmTxt(plan.reached) + tr(' كم، ثم أسبوع تهدئة، ثم الـ٢١٫١ كم كاملة يوم السباق. أسابيع التخفيف مقصودة.</p>') +
      (plan.short ? tr('<p class="warn small">الوقت المتاح أقل من ٨ أسابيع، لذلك الخطة مضغوطة. استمعي لجسمك جيدًا، ولا مانع من المشي في أجزاء من السباق.</p>') : '') +
      '</section>';
    var weeks = plan.weeks.map(function (wk) {
      var dd = plan.days.filter(function (x) { return x.week === wk.week; });
      var doneRuns = dd.filter(function (x) { return x.w.type !== 'rest' && hasLog(x.date); }).length;
      var runs = dd.filter(function (x) { return x.w.type !== 'rest'; }).length;
      return '<details class="week' + (wk.week === curW ? ' current' : '') + (wk.end < t ? ' past' : '') + '"' + (wk.week === curW ? ' open' : '') + '>' +
        tr('<summary><span><b>الأسبوع ') + ar(wk.week) + tr('</b>، ') + C.PHASES[wk.phase] + '</span>' +
        tr('<span class="muted small">الطويل ') + kmTxt(wk.long) + tr(' كم، المجموع ') + kmTxt(wk.km) + tr(' كم، نُفّذ ') + ar(doneRuns) + tr(' من ') + ar(runs) + '</span></summary>' +
        dd.map(function (x) {
          var w = describe(x.w), done = hasLog(x.date);
          return '<button class="dayrow' + (x.date === t ? ' now' : '') + (done ? ' done' : '') + '" data-act="day" data-date="' + x.date + '">' +
            '<span class="dname">' + dLabel(x.date) + '</span>' +
            '<span class="dwo"><i class="dot ' + x.w.type + '"></i>' + w.title + (w.km ? tr('، ') + kmTxt(w.km) + tr(' كم') : '') + (x.strength && x.strength !== 'M' ? tr(' + قوة') : '') + '</span>' +
            '<span class="dst">' + (done ? '✓' : '') + '</span></button>';
        }).join('') + '</details>';
    }).join('');
    return head + weeks;
  }

  /* ---------------- gym ---------------- */
  function gymHTML() {
    var list = [['warm', C.WARMUP], ['A', C.STRENGTH.A], ['B', C.STRENGTH.B], ['cool', C.COOLDOWN], ['M', C.STRENGTH.M]];
    return tr('<h1 class="title">التمارين</h1><p class="muted">تمارين القوة مرتان في الأسبوع تقلل الإصابات وتحافظ على شكل الجري في آخر الكيلومترات.</p>') +
      list.map(function (x) {
        return '<button class="card tile" data-act="routine" data-id="' + x[0] + '"><b>' + x[1].name + '</b><span class="muted small">' + ar(x[1].items.length) + tr(' تمارين، حوالي ') + mins(x[1].mins) + '</span></button>';
      }).join('');
  }
  function routineById(id) { return id === 'warm' ? C.WARMUP : id === 'cool' ? C.COOLDOWN : C.STRENGTH[id]; }

  /* ---------------- progress ---------------- */
  function progressHTML() {
    var t = todayISO(), cw = (dayMap[t] || {}).week;
    var weekKm = state.logs.filter(function (l) { return cw && weekOf(l.date) === cw; }).reduce(function (s, l) { return s + l.km; }, 0);
    var pastRuns = plan.days.filter(function (x) { return x.date <= t && x.w.type !== 'rest'; });
    var doneRuns = pastRuns.filter(function (x) { return hasLog(x.date); }).length;
    var stats = [
      [tr('أطول جري'), kmTxt(longest()) + tr(' كم')], [tr('مجموع المسافة'), kmTxt(totalKm()) + tr(' كم')],
      [tr('هذا الأسبوع'), kmTxt(weekKm) + tr(' كم')], [tr('سلسلة الالتزام'), ar(streak()) + ' ' + (streak() === 1 ? tr('يوم') : tr('أيام'))],
      [tr('تمارين منفذة'), ar(doneRuns) + tr(' من ') + ar(pastRuns.length)], [tr('عدد مرات الجري'), ar(state.logs.length)]
    ];
    var recent = state.logs.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 40);
    var have = state.badges || {}, got = BADGES.filter(function (b) { return have[b.id]; }).length;
    var badges = tr('<section class="card"><div class="row between"><h3>الشارات</h3><span class="chip">') + ar(got) + tr(' من ') + ar(BADGES.length) + '</span></div>' +
      '<div class="medals">' + BADGES.map(function (b) { return '<button class="mbtn" data-act="badge" data-id="' + b.id + '">' + medal(b, !!have[b.id]) + '</button>'; }).join('') + '</div></section>';
    return tr('<h1 class="title">التقدم</h1>') + badges +
      '<section class="stats">' + stats.map(function (s) { return '<div class="stat"><span class="muted small">' + s[0] + '</span><b>' + s[1] + '</b></div>'; }).join('') + '</section>' +
      tr('<section class="card"><h3>الجري الطويل أسبوعًا بأسبوع</h3>') + chartSVG() +
      tr('<p class="legend small"><span class="lg tgt"></span>المخطط <span class="lg act"></span>ما جريتِه <span class="lg goal"></span>٢١٫١ كم</p></section>') +
      tr('<section class="card"><div class="row between"><h3>سجل الجري</h3><button class="mini" data-act="log" data-date="') + t + tr('">+ إضافة</button></div>') +
      (recent.length ? recent.map(function (l) {
        return '<div class="logrow"><div><b>' + kmTxt(l.km) + tr(' كم</b>، ') + fmtDur(l.sec) + (l.km && l.sec ? tr('، ') + fmtPace(l.sec / l.km) + tr('/كم') : '') +
          '<br><span class="muted small">' + dLabel(l.date) + tr('، ') + C.FEEL[(l.feel || 3) - 1] + (l.pain ? tr('، ألم') : '') + (l.note ? tr('، ') + esc(l.note) : '') + '</span></div>' +
          '<button class="mini ghost" data-act="del-log" data-id="' + l.id + tr('" aria-label="حذف">حذف</button></div>');
      }).join('') : tr('<p class="muted">لا يوجد جري مسجل بعد. أول تسجيل يبدأ الرسم البياني.</p>')) +
      '</section>';
  }
  function chartSVG() {
    var W = 340, H = 190, pl = 30, pr = 10, pt = 12, pb = 26, N = plan.N, maxY = 22;
    function x(w) { return pl + (N === 1 ? 0 : (w - 1) / (N - 1)) * (W - pl - pr); }
    function y(v) { return pt + (1 - v / maxY) * (H - pt - pb); }
    var tgt = plan.weeks.map(function (wk) { return x(wk.week).toFixed(1) + ',' + y(wk.long).toFixed(1); }).join(' ');
    var act = {};
    state.logs.forEach(function (l) { var w = weekOf(l.date); if (w) act[w] = Math.max(act[w] || 0, l.km); });
    var dots = Object.keys(act).map(function (w) {
      return '<circle cx="' + x(+w).toFixed(1) + '" cy="' + y(Math.min(maxY, act[w])).toFixed(1) + '" r="4.5" class="act"/>';
    }).join('');
    var grid = [0, 5, 10, 15, 20].map(function (v) {
      return '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/><text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" class="ax" text-anchor="end">' + ar(v) + '</text>';
    }).join('');
    var step = N > 16 ? 4 : N > 8 ? 2 : 1, xl = '';
    for (var w = 1; w <= N; w += step) xl += '<text x="' + x(w) + '" y="' + (H - 8) + '" class="ax" text-anchor="middle">' + ar(w) + '</text>';
    var cw = (dayMap[todayISO()] || {}).week;
    var now = cw ? '<line x1="' + x(cw) + '" x2="' + x(cw) + '" y1="' + pt + '" y2="' + (H - pb) + '" class="now"/>' : '';
    return '<div class="chart" dir="ltr"><svg viewBox="0 0 ' + W + ' ' + H + tr('" role="img" aria-label="رسم الجري الطويل">') + grid + now +
      '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(21.1) + '" y2="' + y(21.1) + '" class="goal"/>' +
      '<polyline points="' + tgt + '" class="tgt"/>' + dots + xl + '</svg></div>';
  }

  /* ---------------- more ---------------- */
  function moreHTML() {
    var p = state.profile, pz = plan.paces;
    var paceRows = pz ? [[tr('سهل وطويل'), pz.easy], [tr('استشفاء'), pz.recovery], [tr('تمبو'), pz.tempo], [tr('تكرارات'), pz.interval], [tr('سرعة السباق'), pz.race]].map(function (r) {
      return '<div class="row between prow"><span>' + r[0] + '</span><b>' + fmtPace(r[1][1]) + tr(' إلى ') + fmtPace(r[1][0]) + '</b></div>';
    }).join('') + tr('<p class="muted small">دقيقة لكل كم. الزمن المتوقع لنصف الماراثون الآن: حوالي ') + fmtDur(pz.hmTime) + tr('، ويتحسن مع التدريب.</p>') :
      tr('<p class="muted small">أضيفي زمن الـ١٠ كم من «تعديل الخطة» لتظهر سرعات كل تمرين. بدونه، اعتمدي على وصف المجهود في كل تمرين.</p>');
    return tr('<h1 class="title">المزيد</h1>') +
      '<section class="card"><h3>' + esc(p.name) + '</h3><p class="muted small">' + ar(p.runsPerWeek) + tr(' أيام جري في الأسبوع، البداية ') + dLabel(p.startDate, false) +
      tr('، ') + (p.raceDate ? tr('السباق ') + dLabel(p.raceDate) : tr('الهدف ') + dLabel(plan.race)) + '</p>' +
      tr('<button class="btn ghost" data-act="edit">تعديل الخطة</button></section>') +
      '<section class="card"><h3>' + (LANG === 'en' ? 'Language · اللغة' : 'اللغة · Language') + '</h3><div class="seg langseg">' +
      '<button type="button" data-act="lang" data-v="ar" lang="ar" class="' + (LANG === 'ar' ? 'on' : '') + '">العربية</button>' +
      '<button type="button" data-act="lang" data-v="en" lang="en" class="' + (LANG === 'en' ? 'on' : '') + '">English</button></div></section>' +
      tr('<section class="card"><div class="row between"><div><h3>الصوت والاحتفالات</h3><p class="muted small">صوت تشجيع ونغمة عند إنهاء التمرين وفتح الشارات</p></div>') +
      '<button class="toggle' + (soundOn() ? ' on' : '') + '" data-act="sound" aria-pressed="' + soundOn() + '"><span></span></button></div></section>' +
      tr('<section class="card"><h3>سرعاتك</h3>') + paceRows + '</section>' +
      tr('<section class="card"><h3>نصائح مهمة</h3>') + C.TIPS.map(function (t) { return '<details class="tipd"><summary>' + t.t + '</summary><p>' + t.b + '</p></details>'; }).join('') + '</section>' +
      tr('<section class="card"><h3>التثبيت والنسخ الاحتياطي</h3>') +
      tr('<p class="muted small">بياناتك محفوظة على هذا الهاتف فقط. خذي نسخة احتياطية كل فترة، أو قبل تغيير الهاتف.</p>') +
      tr('<div class="row gap wrap"><button class="btn ghost" data-act="install">طريقة التثبيت</button><button class="btn ghost" data-act="export">حفظ نسخة احتياطية</button>') +
      tr('<button class="btn ghost" data-act="import">استرجاع نسخة</button></div><input type="file" id="importFile" accept="application/json,.json" hidden></section>') +
      tr('<section class="card"><h3>للأمان</h3><p class="small">هذه الخطة إرشادية عامة وليست بديلًا عن رأي طبي. لو ظهر ألم في الصدر أو دوخة أو ضيق نفس غير معتاد أثناء الجري، توقفي فورًا واطلبي المساعدة.</p>') +
      '<button class="btn danger" data-act="reset">' + (resetArmed ? tr('اضغطي مرة ثانية لمسح كل شيء') : tr('مسح كل البيانات')) + '</button></section>' +
      '<p class="center small ver"><span class="vpill">' + tr('الإصدار ٢') + '</span> <button class="link" data-act="whatsnew">' + tr('ما الجديد؟') + '</button></p>' +
      tr('<p class="center muted small">Stride 21، صُنع كهدية، بلا إعلانات وبلا حسابات</p>');
  }

  /* ---------------- modals ---------------- */
  function openModal(html) {
    $modal.innerHTML = tr('<div class="sheet" role="dialog" aria-modal="true"><button class="close" data-act="close" aria-label="إغلاق">×</button>') + html + '</div>';
    $modal.hidden = false; document.body.classList.add('locked');
  }
  function closeModal() { if (!$modal.hidden) { $modal.hidden = true; $modal.innerHTML = ''; document.body.classList.remove('locked'); } }

  function dayModal(iso) {
    var d = dayMap[iso]; if (!d) return;
    var html = '<p class="muted">' + dLabel(iso) + '</p>' + workoutCard(d, { actions: iso <= todayISO() });
    if (['tempo', 'interval', 'hills', 'pace', 'progress'].indexOf(d.w.type) >= 0) html += tr('<p class="small muted">قبل هذا التمرين: <button class="link" data-act="routine" data-id="warm">الإحماء الحركي</button></p>');
    openModal(html);
  }

  function routineModal(id) {
    var r = routineById(id); if (!r) return;
    openModal('<h2>' + r.name + '</h2><p class="muted">' + r.intro + '</p><ol class="routine">' + r.items.map(function (it) {
      return '<li><label><input type="checkbox"><span><b>' + it[0] + '</b> <span class="neon">' + it[1] + '</span><br><span class="muted small">' + it[2] + '</span></span></label></li>';
    }).join('') + '</ol>');
  }

  function installModal() {
    var ios = isIOS(), html = tr('<h2>ثبّتي Stride 21 على هاتفك</h2>');
    if (ios) {
      if (inAppBrowser() || !/Safari/.test(navigator.userAgent) || /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)) {
        html += tr('<p class="note">أنتِ الآن داخل متصفح تطبيق آخر. افتحي الرابط في Safari أولًا (من زر المشاركة أو النقاط الثلاث اختاري «فتح في Safari»).</p>');
      }
      html += tr('<ol class="howto"><li>افتحي الرابط في <b>Safari</b></li><li>اضغطي زر المشاركة (المربع والسهم للأعلى) أسفل الشاشة</li>') +
        tr('<li>اختاري <b>إضافة إلى الشاشة الرئيسية</b> (Add to Home Screen)</li><li>اضغطي <b>إضافة</b>، ثم افتحي التطبيق من الأيقونة الجديدة</li></ol>') +
        tr('<p class="muted small">مهم: البيانات التي تسجلينها داخل Safari لا تنتقل إلى الأيقونة. إن كنتِ بدأتِ في Safari، احفظي نسخة احتياطية من «المزيد» واسترجعيها داخل التطبيق المثبت.</p>');
    } else {
      if (deferredInstall) html += tr('<button class="btn big" data-act="do-install">تثبيت الآن</button>');
      html += tr('<ol class="howto"><li>افتحي الرابط في <b>Chrome</b></li><li>اضغطي النقاط الثلاث أعلى الشاشة</li><li>اختاري <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b></li></ol>');
    }
    openModal(html);
  }

  function logModal(iso, pre) {
    var d = dayMap[iso], planned = d && d.w.km ? d.w.km : '';
    pre = pre || {};
    var kmv = pre.km != null ? pre.km : planned;
    openModal(tr('<h2>تسجيل جري</h2><form id="logf" novalidate>') +
      field(tr('التاريخ'), '<input type="date" name="date" value="' + esc(iso) + '" max="' + todayISO() + '">') +
      '<div class="two">' + field(tr('المسافة (كم)'), '<input name="km" inputmode="decimal" value="' + esc(kmv) + '">') +
      field(tr('الزمن'), '<input name="dur" dir="ltr" inputmode="numeric" placeholder="55:30" value="' + esc(pre.sec ? toEn(fmtDur(pre.sec)) : '') + '">') + '</div>' +
      tr('<span class="hint">الزمن بالدقائق والثواني (55:30) أو بالساعات (1:52:10).</span>') +
      tr('<div class="field"><span class="lbl">إحساسك</span><div class="seg feel">') + C.FEEL.map(function (f, i) {
        return '<button type="button" data-v="' + (i + 1) + '" class="' + (i === 3 ? 'on' : '') + '">' + f + '</button>';
      }).join('') + '</div></div>' +
      tr('<label class="check"><input type="checkbox" name="pain"> شعرتُ بألم (ليس مجرد تعب)</label>') +
      field(tr('ملاحظة (اختياري)'), tr('<input name="note" maxlength="120" placeholder="الطقس، الحذاء، المكان...">')) +
      tr('<p class="err" id="logErr" hidden></p><button class="btn big" type="submit">حفظ</button></form>'));
    var f = document.getElementById('logf');
    f.querySelectorAll('.seg button').forEach(function (b) {
      b.addEventListener('click', function () { f.querySelectorAll('.seg button').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = document.getElementById('logErr');
      var km = num(f.elements.km.value), sec = f.elements.dur.value.trim() ? parseDur(f.elements.dur.value) : 0;
      if (!(km > 0 && km <= 60)) { err.textContent = tr('اكتبي المسافة بالكيلومتر، مثل 10 أو 12.5'); err.hidden = false; return; }
      if (isNaN(sec)) { err.textContent = tr('اكتبي الزمن مثل 55:30 أو 1:52:10، أو اتركيه فارغًا.'); err.hidden = false; return; }
      var date = f.elements.date.value || todayISO();
      var pain = f.elements.pain.checked;
      var dd = dayMap[date];
      state.logs.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: date, km: Math.round(km * 100) / 100, sec: Math.round(sec),
        feel: parseInt(f.querySelector('.seg .on').dataset.v, 10), pain: pain, note: f.elements.note.value.trim().slice(0, 120), type: dd ? dd.w.type : null });
      var prevBest = longestBefore(date, km);
      save(); render();
      var fresh = newBadges();
      if (pain) openModal(tr('<h2>سلامتك أولًا</h2><p>الألم الحقيقي إشارة لا يصح تجاهلها.</p><ul class="steps"><li>خذي يومين راحة أو مشي خفيف بدل الجري</li>') +
        tr('<li>لو الألم يزيد مع الجري أو يجعلك تعرجين، أو استمر أكثر من يومين، استشيري طبيبًا أو أخصائي علاج طبيعي</li>') +
        tr('<li>عند العودة، ابدئي بجري سهل أقصر ولا تعوّضي ما فات</li></ul><button class="btn" data-act="close">فهمت</button>'));
      else {
        var big = km >= 21.05, rec = km > prevBest;
        toast(big ? tr('نصف ماراثون كامل! فخورين بيكِ') : rec ? tr('رقم جديد لأطول جري لكِ. برافو!') : tr('تم الحفظ. أحسنتِ'));
        if (window.FX) {
          if (big) { FX.rain(); FX.voice('half'); } else if (rec) { FX.burst({ count: 170 }); FX.voice('record'); } else { FX.burst(); FX.voice('finish'); }
          FX.haptic([20, 40, 20]);
        }
        showBadges(fresh);
        return;
      }
      showBadges(fresh);
    });
  }
  function longestBefore(date, km) {
    var others = state.logs.slice(0, -1).reduce(function (m, l) { return Math.max(m, l.km); }, state.profile.currentLong);
    return others;
  }

  /* ---------------- run timer ---------------- */
  var T = null;
  function haversine(a, b) {
    var R = 6371000, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function timerElapsed() { return T ? T.acc + (T.running ? Date.now() - T.since : 0) : 0; }
  function openTimer() {
    var d = dayMap[todayISO()], w = d ? describe(d.w) : null;
    T = { running: false, acc: 0, since: 0, dist: 0, last: null, laps: [], samples: [], watch: null, wake: null, voice: true, kmSaid: 0, gps: 'off', tick: null };
    openModal('<div class="timer"><p class="muted">' + (w ? w.title + (w.km ? tr('، ') + kmTxt(w.km) + tr(' كم') : '') : tr('جري حر')) + '</p>' +
      tr('<div class="clock" id="tClock">٠:٠٠</div>') +
      tr('<div class="tstats"><div><span class="muted small">المسافة</span><b id="tDist">٠٫٠٠</b><span class="small">كم</span></div>') +
      tr('<div><span class="muted small">متوسط السرعة</span><b id="tAvg">--</b><span class="small">د/كم</span></div>') +
      tr('<div><span class="muted small">السرعة الآن</span><b id="tCur">--</b><span class="small">د/كم</span></div></div>') +
      tr('<p class="small muted" id="tGps">المسافة تُحسب من GPS. اتركي الشاشة مفتوحة أثناء الجري.</p>') +
      tr('<div class="row gap center tbtns"><button class="btn big" id="tStart" data-act="t-start">ابدئي</button>') +
      tr('<button class="btn ghost" id="tLap" data-act="t-lap" disabled>لفة</button><button class="btn ghost" id="tEnd" data-act="t-end" disabled>إنهاء وحفظ</button></div>') +
      tr('<label class="check small"><input type="checkbox" id="tVoice" checked> إعلان صوتي كل كيلومتر</label>') +
      '<ol class="laps" id="tLaps"></ol></div>');
    $modal.querySelector('.close').dataset.act = 't-close';
  }
  function say(text) {
    if (!T || !T.voice || !('speechSynthesis' in window)) return;
    try { var u = new SpeechSynthesisUtterance(text); u.lang = LANG === 'en' ? 'en-US' : 'ar-EG'; u.rate = 1; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { }
  }
  function startGps() {
    if (!('geolocation' in navigator)) { setGps(tr('هذا المتصفح لا يدعم GPS، اكتبي المسافة يدويًا عند الحفظ.')); return; }
    T.watch = navigator.geolocation.watchPosition(function (pos) {
      if (!T) return;
      var c = pos.coords, p = { lat: c.latitude, lon: c.longitude, t: pos.timestamp || Date.now() };
      if (c.accuracy > 35) { setGps(tr('إشارة GPS ضعيفة (') + ar(Math.round(c.accuracy)) + tr(' م)...')); return; }
      setGps(tr('GPS يعمل ✓'));
      if (!T.running) { T.last = null; return; }
      if (T.last) {
        var dm = haversine(T.last, p), dt = Math.max(1, (p.t - T.last.t) / 1000);
        if (dm < 2) return;
        if (dm / dt > 8) { T.last = p; return; }
        T.dist += dm;
      }
      T.last = p;
      T.samples.push({ t: timerElapsed(), d: T.dist });
      while (T.samples.length > 2 && T.samples[0].t < timerElapsed() - 30000) T.samples.shift();
      var k = Math.floor(T.dist / 1000);
      if (k > T.kmSaid) { T.kmSaid = k; say(tr('كيلو ') + k + tr('، الوقت ') + Math.floor(timerElapsed() / 60000) + tr(' دقيقة')); }
    }, function (err) {
      setGps(err.code === 1 ? tr('لم يُسمح بالموقع. يمكنك كتابة المسافة يدويًا عند الحفظ.') : tr('GPS غير متاح الآن.'));
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  }
  function setGps(t) { var el = document.getElementById('tGps'); if (el) el.textContent = t; }
  function wake() {
    if (T && T.running && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then(function (l) { if (T) T.wake = l; }).catch(function () { });
  }
  function tickTimer() {
    if (!T) return;
    var el = timerElapsed(), km = T.dist / 1000;
    var c = document.getElementById('tClock'); if (!c) return;
    c.textContent = fmtDur(el / 1000);
    document.getElementById('tDist').textContent = ar(km.toFixed(2));
    document.getElementById('tAvg').textContent = km > 0.05 ? fmtPace(el / 1000 / km) : '--';
    var s = T.samples;
    if (s.length > 1) { var dd = s[s.length - 1].d - s[0].d, dt = (s[s.length - 1].t - s[0].t) / 1000; document.getElementById('tCur').textContent = dd > 20 ? fmtPace(dt / (dd / 1000)) : '--'; }
  }
  function timerAct(act) {
    if (!T) return;
    if (act === 't-start') {
      T.voice = document.getElementById('tVoice').checked;
      if (!T.running) {
        T.running = true; T.since = Date.now(); T.last = null;
        if (T.watch === null) { startGps(); if (soundOn() && window.FX) FX.voice('start'); else say(tr('بدأنا. بالتوفيق')); } else say(tr('استكمال'));
        if (!T.tick) T.tick = setInterval(tickTimer, 250);
        wake();
        document.getElementById('tStart').textContent = tr('إيقاف مؤقت');
        document.getElementById('tLap').disabled = false; document.getElementById('tEnd').disabled = false;
      } else {
        T.acc += Date.now() - T.since; T.running = false; T.last = null;
        if (T.wake) { T.wake.release().catch(function () { }); T.wake = null; }
        document.getElementById('tStart').textContent = tr('استكملي');
      }
      tickTimer();
    } else if (act === 't-lap') {
      var prev = T.laps.length ? T.laps[T.laps.length - 1] : { t: 0, d: 0 };
      var cur = { t: timerElapsed(), d: T.dist };
      T.laps.push(cur);
      var li = document.createElement('li');
      li.textContent = tr('لفة ') + ar(T.laps.length) + ': ' + fmtDur((cur.t - prev.t) / 1000) + tr('، ') + ar(((cur.d - prev.d) / 1000).toFixed(2)) + tr(' كم');
      document.getElementById('tLaps').prepend(li);
    } else if (act === 't-end') {
      var sec = timerElapsed() / 1000, km = T.dist / 1000;
      stopTimer();
      logModal(todayISO(), { sec: sec, km: km > 0.2 ? Math.round(km * 100) / 100 : null });
    } else if (act === 't-close') {
      if (T.running || timerElapsed() > 0) {
        if (!T.confirmClose) { T.confirmClose = true; toast(tr('المؤقت يعمل. اضغطي × مرة ثانية للإغلاق بدون حفظ')); return; }
      }
      stopTimer(); closeModal();
    }
  }
  function stopTimer() {
    if (!T) return;
    if (T.watch !== null && navigator.geolocation) navigator.geolocation.clearWatch(T.watch);
    if (T.tick) clearInterval(T.tick);
    if (T.wake) T.wake.release().catch(function () { });
    T = null;
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { wake(); tickTimer(); } });

  /* ---------------- backup ---------------- */
  function exportData() {
    var blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
    var name = 'stride21-backup-' + todayISO() + '.json';
    try {
      var file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Stride 21 backup' }).catch(function () { });
        return;
      }
    } catch (e) { }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function importData(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var s = JSON.parse(r.result);
        if (!s || !s.profile || !Array.isArray(s.logs)) throw new Error('bad');
        s.checks = s.checks || {}; state = s; save(); view = 'today'; render(); toast(tr('تم استرجاع النسخة الاحتياطية'));
      } catch (e) { toast(tr('الملف غير صالح')); }
    };
    r.readAsText(file);
  }

  /* ---------------- toast ---------------- */
  var toastT = null;
  function toast(msg) {
    $toast.textContent = msg; $toast.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { $toast.hidden = true; }, 2800);
  }

  /* ---------------- events ---------------- */
  document.addEventListener('click', function (e) {
    var tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { view = tabBtn.dataset.tab; resetArmed = false; render(); return; }
    var el = e.target.closest('[data-act]');
    if (!el) { if (e.target === $modal) { if (T) timerAct('t-close'); else closeModal(); } return; }
    var a = el.dataset.act;
    if (a.indexOf('t-') === 0) return timerAct(a);
    switch (a) {
      case 'start-setup': state = state || {}; state.step = 'setup'; render(); break;
      case 'cancel-setup': delete state.step; render(); break;
      case 'edit': state.step = 'setup'; setupFrom = state.profile; $app.innerHTML = setupHTML(); bindSetup(); window.scrollTo(0, 0); break;
      case 'install': installModal(); break;
      case 'do-install': if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; closeModal(); } break;
      case 'hide-install': state.hideInstall = true; save(); render(); break;
      case 'close': closeModal(); break;
      case 'day': dayModal(el.dataset.date); break;
      case 'routine': routineModal(el.dataset.id); break;
      case 'check':
        var wasOpen = !$modal.hidden, dk = el.dataset.key.split(':')[0];
        state.checks[el.dataset.key] = !state.checks[el.dataset.key]; save();
        var nowOn = state.checks[el.dataset.key], rect = el.getBoundingClientRect();
        render();
        if (wasOpen) dayModal(dk);
        if (nowOn && window.FX) { FX.burst({ x: rect.left + rect.width / 2, y: rect.top, count: 60, spread: .7 }); FX.voice('strength'); FX.haptic(25); showBadges(newBadges()); }
        break;
      case 'lang':
        var to = el.dataset.v || (LANG === 'en' ? 'ar' : 'en');
        if (to === LANG) break;
        try { localStorage.setItem('stride21-lang', to); } catch (e) { }
        location.reload(); break;
      case 'whatsnew': showWhatsNew(); break;
      case 'sound':
        state.sound = !soundOn(); save(); if (window.FX) { FX.setSound(state.sound); if (state.sound) FX.chime('tap'); }
        render(); toast(state.sound ? tr('الصوت شغال') : tr('الصوت مكتوم'));
        break;
      case 'badge':
        var bb = BADGES.filter(function (b) { return b.id === el.dataset.id; })[0], hv = (state.badges || {})[bb.id];
        openModal('<div class="unlock">' + medal(bb, !!hv, true) + '<h2>' + bb.t + '</h2><p class="muted">' + bb.d + '</p>' +
          '<p class="small">' + (hv ? tr('حصلتِ عليها ') + dLabel(hv) : tr('لم تُفتح بعد. كل خطوة تقربك منها.')) + tr('</p><button class="btn" data-act="close">تمام</button></div>'));
        if (hv && window.FX) FX.burst({ count: 50, spread: .6 });
        break;
      case 'log': logModal(el.dataset.date || todayISO()); break;
      case 'timer': openTimer(); break;
      case 'del-log':
        if (el.dataset.armed) { state.logs = state.logs.filter(function (l) { return l.id !== el.dataset.id; }); save(); render(); toast(tr('تم الحذف')); }
        else { el.dataset.armed = '1'; el.textContent = tr('تأكيد؟'); }
        break;
      case 'export': exportData(); break;
      case 'import': document.getElementById('importFile').click(); break;
      case 'reset':
        if (!resetArmed) { resetArmed = true; render(); }
        else { localStorage.removeItem(KEY); state = null; resetArmed = false; view = 'today'; render(); }
        break;
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'importFile' && e.target.files[0]) importData(e.target.files[0]);
    if (e.target.id === 'tVoice' && T) T.voice = e.target.checked;
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$modal.hidden) { if (T) timerAct('t-close'); else closeModal(); } });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });

  /* ---------------- boot ---------------- */
  if (state && state.step === 'setup' && state.profile) delete state.step;
  if (window.FX) { FX.setSound(soundOn()); }
  if (state && state.profile && !state.badges) { rebuild(); state.badges = {}; earnedNow().forEach(function (id) { state.badges[id] = todayISO(); }); save(); }
  render();
  if (window.FX && state && state.profile) setTimeout(FX.preload, 1500);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  // refresh "today" when the app is reopened on a new day
  var lastDay = todayISO();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && todayISO() !== lastDay && $modal.hidden) { lastDay = todayISO(); render(); }
  });
})();
