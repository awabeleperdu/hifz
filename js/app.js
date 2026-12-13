// Interface de l'appli Hifz : routes, écrans, lecteur audio, objectifs, révisions.
(function () {
  'use strict';
  var $app = document.getElementById('app');
  var A = { arr: null, view: '', mapMode: 'quick', mapSel: null, brush: 2, testMode: false, surahCache: {}, authMode: 'login', readSession: {}, io: null, lastTimer: null };

  // ---------- utilitaires ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dstr(new Date()); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return dstr(d); }
  function parseD(s) { return new Date(s + 'T12:00:00'); }
  function wdIdx(s) { return (parseD(s).getDay() + 6) % 7; } // 0 = lundi
  function fmtDate(s, opt) { return parseD(s).toLocaleDateString('fr-FR', opt || { weekday: 'short', day: 'numeric', month: 'short' }); }
  function pct(x) { return (Math.round(x * 10) / 10).toString().replace('.', ','); }
  function D() { return Store.data; }
  function S() { return Store.data.settings; }
  function toastAction(msg, label, fn) {
    var tt = document.getElementById('toast'); tt.innerHTML = '';
    var sp = document.createElement('span'); sp.textContent = msg + ' ';
    var b = document.createElement('button'); b.textContent = label; b.className = 'toast-act';
    b.onclick = safe('Annuler', function () { tt.hidden = true; fn(); });
    tt.appendChild(sp); tt.appendChild(b); tt.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { tt.hidden = true; }, 5000);
  }
  function toast(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, v); return true; } catch (e) {
      try { Object.keys(localStorage).forEach(function (x) { if (x.indexOf('qtext3:') === 0 || x.indexOf('qtaj:') === 0) localStorage.removeItem(x); }); localStorage.setItem(k, v); return true; }
      catch (e2) { showError('Stockage du téléphone plein', e2); return false; }
    }
  }
  function safe(where, fn) { return function () { try { return fn.apply(this, arguments); } catch (e) { showError(where, e); } }; }
  var ICON = {
    home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    map: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    review: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="m15 6-6 6 6 6"/>', next: '<path d="m9 6 6 6-6 6"/>',
    play: '<path d="M7 4v16l13-8z" fill="currentColor"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>', check: '<path d="m5 12 5 5L20 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    read: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
    down: '<path d="M12 4v12"/><path d="m6 11 6 6 6-6"/><path d="M5 20h14"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    heartf: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/>',
    shuffle: '<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4l5 5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h9"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    up: '<path d="m6 14 6-6 6 6"/>',
    learn: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/><path d="M22 9v6"/>',
    listen: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5h2A4.5 4.5 0 0 0 21 11c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5V14"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/>',
    data: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    share: '<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    dots: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".6" fill="currentColor"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    gauge: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-6"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  function ic(n, size, color) {
    return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor"' + (color ? ' style="color:' + color + '"' : '') + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>';
  }

  // ---------- thèmes ----------
  var THEMES = [['nuit', 'Nuit', '#0E1512', '#D9B26F', '#16201B', '#EDE6D6'], ['clair', 'Clair', '#F5F2EA', '#8C5E14', '#FFFFFF', '#1F2420'], ['sable', 'Sable', '#F1E7D2', '#8A5A14', '#F8F0DE', '#2B2215'],
    ['bleu', 'Nuit bleue', '#0D1220', '#E2B96F', '#141B2D', '#E6E9F2'], ['noir', 'Noir (OLED)', '#000000', '#D9B26F', '#0B0B0B', '#EDE6D6'],
    ['rose', 'Rose', '#FBF1F3', '#B4546E', '#FFFFFF', '#3A1E27'], ['prune', 'Prune', '#1A1018', '#E8A3B8', '#24161F', '#F3E4EA']];
  // aperçu miniature d'un thème (faux écran d'accueil)
  function themePreview(x, on) {
    var bg = x[2], ac = x[3], cd = x[4], tx = x[5];
    return '<button class="tprev' + (on ? ' on' : '') + '" data-thp="' + x[0] + '" style="--b:' + bg + ';--a:' + ac + ';--c:' + cd + ';--t:' + tx + '" aria-label="Thème ' + x[1] + '">' +
      '<span class="tp-scr"><span class="tp-h">Salam</span>' +
      '<span class="tp-card"><svg viewBox="0 0 36 36" width="30" height="30"><circle cx="18" cy="18" r="14" fill="none" stroke="' + tx + '" stroke-opacity=".15" stroke-width="5"/><circle cx="18" cy="18" r="14" fill="none" stroke="' + ac + '" stroke-width="5" stroke-dasharray="55 88" transform="rotate(-90 18 18)"/></svg><span class="tp-lines"><i></i><i style="width:60%"></i></span></span>' +
      '<span class="tp-ar">بِسْمِ ٱللَّهِ</span><span class="tp-btn"></span><span class="tp-nav"><i></i><i></i><i></i><i></i></span></span>' +
      '<b>' + x[1] + (on ? ' ✓' : '') + '</b></button>';
  }
  function themeGrid(sel) { return '<div class="tgrid">' + THEMES.map(function (x) { return themePreview(x, x[0] === sel); }).join('') + '</div>'; }
  function viewThemePick() {
    var sel = S().theme || 'nuit';
    mount('<div class="page" style="padding-top:24px"><h1 style="text-align:center">Choisis ton thème</h1><p class="muted" style="text-align:center;margin:0">Touche un aperçu pour l\'essayer. Tu pourras le changer plus tard dans Profil › Apparence.</p>' +
      themeGrid(sel) + '<button class="btn" id="tpOk">Continuer avec « ' + esc((THEMES.filter(function (x) { return x[0] === sel; })[0] || THEMES[0])[1]) + ' »</button></div>', null);
    bind('[data-thp]', 'click', function (el) { S().theme = el.dataset.thp; applyTheme(el.dataset.thp); viewThemePick(); });
    bind('#tpOk', 'click', function () { D().profile.themeOk = true; Store.saveSoon(); route(); });
  }
  function applyTheme(th) {
    var x = THEMES.filter(function (y) { return y[0] === th; })[0] || THEMES[0];
    document.documentElement.setAttribute('data-theme', x[0]);
    try { localStorage.setItem('hifz:theme', x[0]); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', x[2]);
  }
  try { applyTheme(localStorage.getItem('hifz:theme') || 'nuit'); } catch (e) {}
  function isStandalone() { return !!(window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); }
  function isIOS() { var ua = navigator.userAgent || ''; return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); A.bip = e; });
  window.addEventListener('appinstalled', function () { A.bip = null; try { localStorage.setItem('hifz:installSeen', '1'); } catch (e) {} toast('Appli installée ✓'); });

  // ---------- progression ----------
  function rebuildArr() { A.arr = Q.toArray(D().progress); }
  function logAdd(key, n) {
    var t = today(); var L = D().log[t] || (D().log[t] = { l: 0, r: 0 }); L[key] = Math.round(((L[key] || 0) + n) * 10) / 10;
  }
  function firstFreeDue(counts, max) {
    var d = addDays(today(), 1);
    for (var i = 0; i < 400; i++) { if ((counts[d] || 0) < max) return d; d = addDays(d, 1); }
    return d;
  }
  // Change l'état d'une liste de versets (index globaux) et tient à jour révisions + journal
  function setStatus(list, val, opts) {
    var arr = A.arr, d = D(), learned = 0, learnedL = 0, touched = {}, t = today();
    var counts = {}; Object.keys(d.reviews).forEach(function (p) { var due = d.reviews[p].due; counts[due] = (counts[due] || 0) + 1; });
    list.forEach(function (gi) {
      var old = arr[gi]; if (old === val) return;
      arr[gi] = val; touched[Q.pageOf(gi)] = 1;
      if (val === 2) { learned++; learnedL += Q.lines(gi); }
    });
    Object.keys(touched).forEach(function (p) {
      var r = Q.pageRange(+p), has = Q.count(arr, r[0], r[1], 2) > 0;
      if (has) {
        if (val === 2) d.learnedAt[p] = t;
        if (!d.reviews[p]) {
          var due = firstFreeDue(counts, Math.max(1, S().maxReview));
          counts[due] = (counts[due] || 0) + 1;
          d.reviews[p] = { due: due, interval: 1, last: null };
        } else if (val === 2) { d.reviews[p].interval = 1; }
      } else { delete d.reviews[p]; delete d.learnedAt[p]; }
    });
    d.progress = Q.fromArray(arr);
    // une grosse plage d'un coup = ce que tu connaissais déjà : pas compté comme « appris aujourd'hui »
    if (learned && !(opts && opts.nolog) && (list.length <= 20 || opts && opts.log)) { logAdd('l', learned); logAdd('ll', Math.round(learnedL * 10) / 10); }
    Store.save();
  }

  // ---------- objectif / programme ----------
  function goalTarget(goal) { // liste ordonnée des index globaux visés
    var surahs = [];
    if (goal.type === 'juz') {
      var set = {};
      goal.juz.forEach(function (j) { Q.surahsInRange(Q.juzRange(j)).forEach(function (s) { set[s] = 1; }); });
      var ranges = goal.juz.map(Q.juzRange);
      var inJuz = function (gi) { return ranges.some(function (r) { return gi >= r[0] && gi <= r[1]; }); };
      surahs = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
      if (goal.order === 'end') surahs.reverse();
      var out = [];
      surahs.forEach(function (s) { var r = Q.surahRange(s); for (var i = r[0]; i <= r[1]; i++) if (inJuz(i)) out.push(i); });
      return out;
    }
    if (goal.type === 'surahs') { var a = Math.min(goal.from, goal.to), b = Math.max(goal.from, goal.to); for (var s = a; s <= b; s++) surahs.push(s); }
    else { for (var s2 = 1; s2 <= 114; s2++) surahs.push(s2); }
    if (goal.order === 'end') surahs.reverse();
    var res = [];
    surahs.forEach(function (s) { var r = Q.surahRange(s); for (var i = r[0]; i <= r[1]; i++) res.push(i); });
    return res;
  }
  function sessionsBetween(from, to, days) {
    var n = 0, d = from;
    for (var i = 0; i < 3000 && d <= to; i++) { if (days[wdIdx(d)]) n++; d = addDays(d, 1); }
    return n;
  }
  function goalInfo(goal) {
    var target = goalTarget(goal), arr = A.arr;
    var remaining = target.filter(function (gi) { return arr[gi] !== 2; });
    var info = { total: target.length, remainingList: remaining, remaining: remaining.length, done: target.length - remaining.length,
      totLines: Q.linesOf(target), remLines: Q.linesOf(remaining) };
    // la charge se compte en LIGNES du mushaf (longueur réelle des versets), jamais en nombre de versets
    if (goal.type === 'free') { info.lines = goalLines(goal); info.chunks = Q.split(remaining, info.lines); info.sessions = info.chunks.length; }
    else {
      info.sessions = Math.max(1, sessionsBetween(today(), goal.deadline, goal.days));
      info.lines = info.remLines / info.sessions;
      info.chunks = Q.split(remaining, info.lines);
      info.late = goal.deadline < today();
    }
    info.avgVerses = info.chunks.length ? Math.round(info.remaining / info.chunks.length) : 0;
    return info;
  }
  // rythme libre : lignes par jour (anciens objectifs en versets/jour convertis, 1 verset ≈ 1,45 ligne en moyenne)
  var LINE_CHOICES = [3, 5, 7, 10, 15, 30];
  function goalLines(g) {
    if (g.lines) return g.lines;
    var v = (g.perDay || 3) * 1.45; // ancien objectif en versets/jour : choix le plus proche
    return LINE_CHOICES.reduce(function (a, b) { return Math.abs(b - v) < Math.abs(a - v) ? b : a; });
  }
  function nf(n) { return Math.round(n).toLocaleString('fr-FR'); }
  // point de départ du plan (pour savoir si on est en avance ou en retard)
  function goalBase(g, info) {
    return { date: today(), doneL: Math.round((info.totLines - info.remLines) * 10) / 10, per: Math.round((g.type === 'free' ? goalLines(g) : info.lines) * 10) / 10 };
  }
  // compare ce qui est appris à ce que le plan prévoyait à cette date (en séances)
  function goalStatus(g, info) {
    if (!g.base || !g.base.per || !info.remaining || info.late) return null;
    var days = g.type === 'free' ? [true, true, true, true, true, true, true] : g.days, y = addDays(today(), -1);
    var n = g.base.date <= y ? sessionsBetween(g.base.date, y, days) : 0;
    // la séance d'aujourd'hui compte dans le plan dès qu'elle est faite (leçon finie, ou autant de lignes apprises)
    var lt = D().log[today()], doneToday = (g.today && g.today.date === today() && g.today.list.length && g.today.list.every(function (gi) { return A.arr[gi] === 2; })) || (lt && (lt.ll || 0) >= g.base.per * 0.8);
    if (doneToday && (g.type === 'free' || g.days[wdIdx(today())])) n++;
    var diff = (info.totLines - info.remLines - g.base.doneL - g.base.per * n) / g.base.per;
    return { ahead: diff >= 1 ? Math.floor(diff) : 0, behind: diff <= -1 ? Math.floor(-diff) : 0, per0: g.base.per };
  }
  function goalStatusHtml(g, info, st) {
    if (!st) return '';
    if (st.ahead) return '<div class="gstat ok">↑ ' + st.ahead + ' séance' + (st.ahead > 1 ? 's' : '') + ' d\'avance' + (g.type === 'free' ? '' : ' · les prochaines leçons sont plus légères') + '</div>';
    if (st.behind) return '<div class="gstat late">↓ ' + st.behind + ' séance' + (st.behind > 1 ? 's' : '') + ' de retard' +
      (g.type !== 'free' && info.lines > st.per0 + 0.4 ? ' · la leçon passe de ' + Q.fmtLines(st.per0).replace('≈ ', '') + ' à ' + Q.fmtLines(info.lines).replace('≈ ', '') + ' pour finir à temps' : '') + '</div>';
    return '<div class="gstat ok">✓ Dans les temps</div>';
  }
  // une séance d'un seul verset beaucoup plus long que prévu
  function longVerse(list, target) { return list.length === 1 && Q.lines(list[0]) > Math.max(target * 1.5, 4); }
  function labelRange(list) { // [gi...] -> "Al-Qalam 29 – 31 · Al-Haqqa 1"
    var parts = [], cur = null;
    list.forEach(function (gi) {
      var x = Q.sa(gi);
      if (cur && cur.s === x[0] && x[1] === cur.b + 1) cur.b = x[1];
      else { cur = { s: x[0], a: x[1], b: x[1] }; parts.push(cur); }
    });
    return parts.map(function (p) { return Q.surahName(p.s) + ' ' + p.a + (p.b > p.a ? ' – ' + p.b : ''); }).join(' · ');
  }
  // portion du jour, figée pour la journée
  function todayPortion() {
    var g = D().goal; if (!g) return null;
    var t = today();
    if (g.type !== 'free' && !g.days[wdIdx(t)]) return { rest: true };
    if (!g.today || g.today.date !== t) {
      var info = goalInfo(g);
      g.today = { date: t, list: info.chunks[0] || [], lines: Math.round(info.lines * 10) / 10 };
      Store.save();
    }
    var list = g.today.list, done = list.filter(function (gi) { return A.arr[gi] === 2; }).length;
    return { list: list, done: done, finished: list.length > 0 && done === list.length, empty: list.length === 0, lines: Q.linesOf(list), long: longVerse(list, g.today.lines || 7) };
  }
  function nextSessions(goal, n) {
    var info = goalInfo(goal), ch = info.chunks, out = [], d = today(), k = 0;
    for (var i = 0; i < 60 && out.length < n && k < ch.length; i++) {
      if (goal.type === 'free' || goal.days[wdIdx(d)]) { var part = ch[k++]; out.push({ date: d, label: labelRange(part), lines: Q.linesOf(part), long: longVerse(part, info.lines) }); }
      d = addDays(d, 1);
    }
    return out;
  }

  // ---------- révisions ----------
  function pageLabel(p) {
    var r = Q.pageRange(p), list = [];
    for (var i = r[0]; i <= r[1]; i++) if (A.arr[i] === 2) list.push(i);
    return labelRange(list);
  }
  function dueReviews() {
    var t = today(), rv = D().reviews;
    var due = Object.keys(rv).filter(function (p) { return rv[p].due <= t; });
    due.sort(function (a, b) { return rv[a].due < rv[b].due ? -1 : rv[a].due > rv[b].due ? 1 : rv[a].interval - rv[b].interval; });
    var doneToday = Object.keys(rv).filter(function (p) { return rv[p].last === t; });
    return { list: due.slice(0, Math.max(1, S().maxReview)), totalDue: due.length, doneToday: doneToday };
  }
  function kindOf(rv) { return rv.interval < 7 ? 'Récent' : rv.interval < 30 ? 'À consolider' : 'Ancien'; }
  function rate(p, q) {
    var r = D().reviews[p]; if (!r) return;
    if (q === 3) r.interval = Math.min(60, Math.max(2, Math.round(r.interval * 2.3)));
    else if (q === 2) r.interval = Math.min(60, Math.max(1, Math.round(r.interval * 1.3)));
    else r.interval = 1;
    r.last = today(); r.due = addDays(today(), r.interval);
    logAdd('r', 1); Store.save();
  }
  function streak() {
    var L = D().log, d = today(), n = 0;
    var act = function (x) { return L[x] && ((L[x].l || 0) + (L[x].r || 0) + (L[x].rd || 0)) > 0; };
    if (!act(d)) d = addDays(d, -1);
    while (act(d) && n < 3650) { n++; d = addDays(d, -1); }
    return n;
  }

  // ---------- rendu général ----------
  function nav(on) {
    var items = [['home', '#/home', 'Accueil'], ['learn', '#/map', 'Apprendre'], ['read', '#/read', 'Lire'], ['listen', '#/listen', 'Écouter'], ['user', '#/profile', 'Profil']];
    return '<nav class="tabs"><div class="in">' + items.map(function (it) {
      return '<a href="' + it[1] + '" class="' + (on === it[0] ? 'on' : '') + '">' + ic(it[0]) + it[2] + '</a>';
    }).join('') + '</div></nav>';
  }
  function learnTabs(on) {
    return '<div class="seg">' + [['map', '#/map', 'Sourates'], ['goal', '#/goal', 'Objectif'], ['review', '#/review', 'Révision'], ['stats', '#/stats', 'Stats']].map(function (x) {
      return '<button data-go="' + x[1] + '" class="' + (on === x[0] ? 'on' : '') + '">' + x[2] + '</button>';
    }).join('') + '</div>';
  }
  // Astuces affichées une seule fois (bouton « Compris »), réaffichables dans Profil › Aide
  function hintsSeen() { try { return JSON.parse(localStorage.getItem('hifz:hints') || '[]'); } catch (e) { return []; } }
  function hint(k, html) {
    if (hintsSeen().indexOf(k) >= 0) return '';
    return '<div class="hint" data-hint="' + k + '"><div class="hint-ic">' + ic('help', 18) + '</div><div class="hint-tx">' + html + '</div><button class="hint-x" data-hintx="' + k + '">Compris</button></div>';
  }
  function mount(html, on) {
    if (A.io) { A.io.disconnect(); A.io = null; }
    document.body.classList.remove('np-open');
    $app.innerHTML = html + (on ? nav(on) : '');
    renderMini();
    try { hydrateCovers(); } catch (e) {}
    window.scrollTo(0, 0);
  }
  function bind(sel, ev, fn) { $app.querySelectorAll(sel).forEach(function (el) { el.addEventListener(ev, safe('Action', function (e) { fn(el, e); })); }); }

  // ---------- écran connexion ----------
  function viewAuth() {
    var signup = A.authMode === 'signup';
    mount('<div class="page" style="padding-top:48px;gap:22px">' +
      '<div class="col logo" style="align-items:center;gap:10px">' +
      '<svg width="76" height="76" viewBox="0 0 72 72" aria-hidden="true"><g transform="translate(0,-3)"><g fill="none" style="stroke:var(--gold)" stroke-width="3" stroke-linecap="round"><path d="M25 47 L47 59"/><path d="M47 47 L25 59"/></g><g style="fill:var(--gold)"><path d="M34.8 23.5 C29 19.5 21.5 18.6 14.5 19.6 L14.5 44 C21.5 43 29 44 34.8 48 Z"/><path d="M37.2 23.5 C43 19.5 50.5 18.6 57.5 19.6 L57.5 44 C50.5 43 43 44 37.2 48 Z"/></g><g stroke="#0E1512" stroke-width="1.5" stroke-linecap="round" opacity=".5"><path d="M19 27 C23 26.4 27 26.8 30.5 28.3"/><path d="M19 32 C23 31.4 27 31.8 30.5 33.3"/><path d="M19 37 C23 36.4 27 36.8 30.5 38.3"/><path d="M53 27 C49 26.4 45 26.8 41.5 28.3"/><path d="M53 32 C49 31.4 45 31.8 41.5 33.3"/><path d="M53 37 C49 36.4 45 36.8 41.5 38.3"/></g></g></svg>' +
      '<div class="ar-name" style="font-size:30px;line-height:1">حفظ</div><h1>Hifz</h1>' +
      '<div class="muted" style="font-size:14px;text-align:center">Suis ta mémorisation du Coran, verset par verset.</div></div>' +
      '<form id="authf" class="col" style="gap:12px">' +
      (signup ? '<label class="field">Prénom<input type="text" id="aname" autocomplete="given-name"></label>' : '') +
      '<label class="field">E-mail<input type="email" id="aemail" autocomplete="email" required></label>' +
      '<label class="field">Mot de passe<input type="password" id="apw" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" required minlength="6"></label>' +
      '<div class="row between"><label class="check"><input type="checkbox" id="arem" checked>Se souvenir de moi</label>' +
      (signup ? '' : '<a href="#" id="forgot" class="small">Mot de passe oublié ?</a>') + '</div>' +
      (signup ? '<label class="check" style="align-items:flex-start;font-size:13px;line-height:1.45"><input type="checkbox" id="acons" required style="margin-top:2px">' +
        '<span>J\'accepte la <a href="#/privacy">politique de confidentialité</a> et l\'enregistrement de mes données de pratique (progression, école, lecture).</span></label>' : '') +
      '<button class="btn block" type="submit">' + (signup ? 'Créer mon compte' : 'Se connecter') + '</button></form>' +
      '<div class="row muted small"><hr class="sep" style="flex:1">ou<hr class="sep" style="flex:1"></div>' +
      '<button class="btn ghost block" id="google" type="button">Continuer avec Google</button>' +
      '<div class="muted" style="text-align:center;font-size:14px;margin-top:auto">' +
      (signup ? 'Déjà un compte ? <a href="#" id="swap">Se connecter</a>' : 'Pas encore de compte ? <a href="#" id="swap">Créer un compte</a>') +
      '<div style="margin-top:10px"><a href="#/privacy" class="small">Confidentialité et sources</a></div></div></div>');
    var errMsg = function (e) {
      var m = { 'auth/invalid-credential': 'E-mail ou mot de passe incorrect.', 'auth/wrong-password': 'Mot de passe incorrect.',
        'auth/user-not-found': 'Aucun compte avec cet e-mail.', 'auth/email-already-in-use': 'Cet e-mail a déjà un compte.',
        'auth/weak-password': 'Mot de passe trop court (6 caractères minimum).', 'auth/invalid-email': 'E-mail invalide.',
        'auth/operation-not-allowed': 'Cette méthode de connexion n\'est pas activée dans la console Firebase (Authentication › Sign-in method).',
        'auth/unauthorized-domain': 'Ce domaine n\'est pas autorisé : ajoute-le dans Firebase › Authentication › Paramètres › Domaines autorisés.' }[e.code];
      showError('Connexion', m ? { message: m + ' (' + e.code + ')' } : e);
    };
    bind('#authf', 'submit', function (el, e) {
      e.preventDefault();
      var em = document.getElementById('aemail').value.trim(), pw = document.getElementById('apw').value;
      if (signup) { if (!document.getElementById('acons').checked) { toast('Coche la case de consentement'); return; } lsSet('hifz:preconsent', new Date().toISOString()); }
      var p = signup ? Store.signUp(em, pw, (document.getElementById('aname').value || '').trim())
        : Store.signIn(em, pw, document.getElementById('arem').checked);
      p.catch(errMsg);
    });
    bind('#google', 'click', function () { Store.google().catch(errMsg); });
    bind('#swap', 'click', function (el, e) { e.preventDefault(); A.authMode = signup ? 'login' : 'signup'; viewAuth(); });
    bind('#forgot', 'click', function (el, e) {
      e.preventDefault();
      var em = document.getElementById('aemail').value.trim();
      if (!em) { toast('Écris ton e-mail d\'abord'); return; }
      Store.reset(em).then(function () { toast('E-mail de réinitialisation envoyé'); }).catch(errMsg);
    });
  }

  // ---------- accueil ----------
  function ring(p) {
    var C = 2 * Math.PI * 50, len = Math.max(0, Math.min(100, p)) / 100 * C;
    return '<svg width="116" height="116" viewBox="0 0 120 120" role="img" aria-label="' + pct(p) + ' % du Coran"><circle cx="60" cy="60" r="50" fill="none" style="stroke:var(--line)" stroke-width="10"/>' +
      (len > 0 ? '<circle cx="60" cy="60" r="50" fill="none" style="stroke:var(--gold)" stroke-width="10" stroke-dasharray="' + Math.max(len, 1).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 60 60)" stroke-linecap="round"/>' : '') +
      '<text x="60" y="60" text-anchor="middle" style="fill:var(--text)" font-family="Inter" font-size="' + (p >= 10 ? 22 : 24) + '" font-weight="700">' + pct(p) + '%</text>' +
      '<text x="60" y="78" text-anchor="middle" style="fill:var(--muted)" font-family="Inter" font-size="11">du Coran</text></svg>';
  }
  function viewHome() {
    var st = Q.stats(A.arr), d = D(), mode = S().pct;
    var main = mode === 'pages' ? st.pctPages : st.pctVerses;
    var name = d.profile.name ? ', ' + esc(d.profile.name) : '';
    var portion = todayPortion(), rv = dueReviews();
    var week = 0; for (var i = 0; i < 7; i++) { var L = d.log[addDays(today(), -i)]; if (L) week += L.l || 0; }
    var h = '<div class="page">' +
      '<div class="row between"><div><div class="muted" style="font-size:13px">' + esc(fmtDate(today(), { weekday: 'long', day: 'numeric', month: 'long' })) + '</div>' +
      '<h1 style="margin-top:2px">Salam' + name + '</h1></div>' +
      '<div class="pill">' + ic('flame', 16, 'var(--gold)') + streak() + ' j</div></div>' +
      iosBanner() +
      (Store.mode === 'local' ? '<div class="card small muted">Mode local : pas encore de Firebase configuré, tes données restent sur cet appareil.</div>' : '') +
      '<div class="card row" style="gap:16px">' + ring(main) +
      '<div class="col" style="gap:8px;flex:1"><div><div style="font-size:22px;font-weight:700">' + st.mem + ' <span class="muted" style="font-size:13px;font-weight:500">versets</span></div>' +
      '<div class="muted small">sur 6 236 · ' + pct(st.pages) + ' pages sur 604</div>' +
      '<div class="muted xs" style="margin-top:2px">' + (mode === 'pages' ? pct(st.pctVerses) + ' % en nombre de versets' : pct(st.pctPages) + ' % en pages') + '</div></div>' +
      '<div class="small row"><span class="sw" style="background:var(--gold)"></span>Mémorisé · ' + st.surahsDone + ' sourates</div>' +
      '<div class="small row"><span class="sw" style="background:var(--partial)"></span>En cours · ' + st.cours + ' versets</div></div></div>';

    var known = st.mem + st.cours > 0, starter = !known || !d.goal;
    if (starter) {
      var stp = function (done, n, href, title, sub) {
        return '<a class="card link alt" href="' + href + '"' + (done ? ' style="opacity:.6"' : '') + '><div class="stepn' + (done ? ' done' : '') + '">' + (done ? ic('check', 18) : n) + '</div><div style="flex:1"><div style="font-weight:600">' + title + '</div><div class="muted small">' + sub + '</div></div>' + ic('next', 18, 'var(--muted)') + '</a>';
      };
      h += '<h2>Pour bien démarrer</h2>' +
        stp(known, 1, '#/map', 'Indique ce que tu connais déjà', known ? st.mem + ' versets notés' : 'Un toucher par sourate : « Je connais »') +
        stp(!!d.goal, 2, '#/goal', 'Fixe ton objectif', 'L\'appli te calcule tes versets de chaque jour');
    }
    h += '<h2>Aujourd\'hui</h2>';
    if (!d.goal) {
      if (!starter) h += '<a class="card link alt" href="#/goal"><div class="icon-box" style="background:var(--gold-soft)">' + ic('goal', 22, 'var(--gold)') + '</div><div style="flex:1"><div style="font-weight:600">Fixe ton objectif</div><div class="muted small">L\'appli te calcule un programme jour par jour</div></div>' + ic('next', 18, 'var(--muted)') + '</a>';
    } else if (false) {
      h += '<a class="card link alt" href="#/goal"><div class="icon-box" style="background:var(--gold-soft)">' + ic('goal', 22, 'var(--gold)') + '</div><div style="flex:1"><div style="font-weight:600">Fixe ton objectif</div><div class="muted small">L\'appli te calcule un programme jour par jour</div></div>' + ic('next', 18, 'var(--muted)') + '</a>';
    } else if (portion.rest) {
      h += '<div class="card alt"><div style="font-weight:600">Jour de repos</div><div class="muted small">Pas de nouveau verset aujourd\'hui, profites-en pour réviser.</div></div>';
    } else if (portion.empty) {
      h += '<div class="card alt"><div style="font-weight:600">Objectif atteint, ma shaa Allah</div><div class="muted small">Fixe-toi un nouvel objectif dans Apprendre › Objectif.</div></div>';
    } else {
      var first = Q.sa(portion.list[0]);
      h += '<div class="card alt col" style="gap:12px"><div class="row" style="gap:14px"><div class="icon-box" style="background:var(--gold-soft)">' + ic(portion.finished ? 'check' : 'plus', 22, 'var(--gold)') + '</div>' +
        '<div style="flex:1"><div class="muted small">Nouveau · ' + Q.fmtLines(portion.lines) + ' · ' + portion.list.length + ' verset' + (portion.list.length > 1 ? 's' : '') + (portion.finished ? ' · fait ✓' : '') + '</div>' +
        '<div style="font-weight:600;margin-top:2px">' + esc(labelRange(portion.list)) + '</div>' +
        (portion.long && !portion.finished ? '<div class="muted xs" style="margin-top:4px">Verset long : prends 2 ou 3 jours s\'il le faut. Il restera ta leçon du jour tant que tu ne l\'as pas marqué appris.</div>' : '') + '</div>' +
        '<div class="ar-name" style="font-size:22px">' + esc(Q.surahAr(first[0])) + '</div></div>' +
        '<div class="row"><a class="btn sm ghost" style="flex:1" href="#/s/' + first[0] + '/' + first[1] + '">Ouvrir et écouter</a>' +
        (portion.finished ? '<button class="btn sm" style="flex:1" id="nextLesson">' + ic('next', 16) + ' Leçon suivante</button>' : '<button class="btn sm" style="flex:1" id="learned">' + ic('check', 16) + ' J\'ai appris</button>') + '</div>' +
        (portion.finished ? '<div class="muted xs">Fait pour aujourd\'hui. Tu peux prendre de l\'avance : les prochaines leçons seront plus légères.</div>' : '') + '</div>';
    }
    var rvDone = rv.doneToday.length;
    if (known) h += '<a class="card link alt" href="#/review"><div class="icon-box" style="background:var(--green-soft)">' + ic('review', 22, 'var(--green)') + '</div><div style="flex:1">' +
      '<div class="muted small">Révision · ' + (rv.list.length ? rv.list.length + ' page' + (rv.list.length > 1 ? 's' : '') + ' · ~' + rv.list.length * 4 + ' min' : (rvDone ? rvDone + ' faite' + (rvDone > 1 ? 's' : '') + ' ✓' : 'rien à réviser')) + '</div>' +
      '<div style="font-weight:600;margin-top:2px">' + (rv.list.length ? esc(rv.list.slice(0, 2).map(function (p) { return pageLabel(+p); }).join(' · ')) : (st.mem ? 'Tout est à jour' : 'Marque ce que tu connais déjà')) + '</div></div>' + ic('next', 18, 'var(--muted)') + '</a>';

    var rl = d.reading && d.reading.last;
    h += '<a class="card link alt" href="#/read' + (rl ? '/' + rl.s + '/' + rl.a : '') + '"><div class="icon-box" style="background:var(--blue-soft)">' + ic('book', 22, 'var(--blue)') + '</div><div style="flex:1">' +
      '<div class="muted small">Lecture' + (d.log[today()] && d.log[today()].rd ? ' · ' + d.log[today()].rd + ' versets lus aujourd\'hui' : '') + '</div>' +
      '<div style="font-weight:600;margin-top:2px">' + (rl ? 'Reprendre : ' + esc(Q.surahName(rl.s)) + ' · v. ' + rl.a : 'Lire le Coran') + '</div></div>' + ic('next', 18, 'var(--muted)') + '</a>';
    if (d.goal) {
      var gi = goalInfo(d.goal), gp = gi.total ? gi.done / gi.total * 100 : 0;
      if (!d.goal.base) { d.goal.base = goalBase(d.goal, gi); Store.save(); }
      var gst = goalStatus(d.goal, gi);
      h += '<a class="card col" href="#/goal" style="text-decoration:none;color:inherit;gap:10px"><div class="row between"><div style="font-size:14px;font-weight:600">Objectif · ' + esc(goalTitle(d.goal)) + '</div>' +
        '<div style="font-size:13px;color:var(--gold);font-weight:600;white-space:nowrap">' + Math.round(gp) + ' %</div></div>' +
        '<div class="bar"><i style="width:' + gp + '%"></i></div>' +
        '<div class="row between" style="align-items:baseline"><div><b style="font-size:18px">' + nf(gi.done) + '</b><span class="muted small"> / ' + nf(gi.total) + ' versets connus</span></div>' +
        '<div class="muted small">reste ' + nf(gi.remaining) + '</div></div>' +
        '<div class="muted small">' + (gi.late ? 'Date dépassée : mets à jour ta date' : gi.remaining ? 'Reste ' + Q.fmtLines(gi.remLines) + ' · ' + Q.fmtLines(gi.lines) + ' par séance' : 'Objectif atteint ✓') + '</div>' +
        goalStatusHtml(d.goal, gi, gst) + '</a>';
    }
    if (known) h += '<div class="stats3"><div class="stat"><span class="muted xs">Juz complets</span><b>' + st.juzDone + '<span class="muted" style="font-size:12px"> / 30</span></b></div>' +
      '<div class="stat"><span class="muted xs">Hizb complets</span><b>' + st.hizbDone + '<span class="muted" style="font-size:12px"> / 60</span></b></div>' +
      '<div class="stat"><span class="muted xs">Cette semaine</span><b>+' + week + '<span class="muted" style="font-size:12px"> v.</span></b></div></div>';
    h += '</div>';
    mount(h, 'home');
    bind('#iosX', 'click', function () { lsSet('hifz:iosTip', '1'); var b = document.getElementById('iosTip'); if (b) b.remove(); });
    bind('#nextLesson', 'click', function () {
      var g = D().goal; if (!g) return;
      var info = goalInfo(g);
      if (!info.chunks.length) { toast('Objectif terminé, ma shaa Allah'); return; }
      g.today = { date: today(), list: info.chunks[0], lines: Math.round(info.lines * 10) / 10 }; Store.save(); viewHome();
    });
    bind('#learned', 'click', function () {
      setStatus(portion.list, 2, { log: true }); toast('Bravo ! ' + portion.list.length + ' versets ajoutés'); viewHome();
    });
  }
  function goalTitle(g) {
    if (g.type === 'juz') return 'Juz ' + g.juz.slice().sort(function (a, b) { return a - b; }).join(', ') + (g.deadline ? ' avant le ' + fmtDate(g.deadline, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    if (g.type === 'surahs') return Q.surahName(Math.min(g.from, g.to)) + ' → ' + Q.surahName(Math.max(g.from, g.to));
    if (g.type === 'all') return 'Coran complet';
    return 'À mon rythme · ' + Q.fmtLines(goalLines(g)).replace('≈ ', '') + ' / jour';
  }

  // ---------- carte ----------
  function cellClass(r) { return r.mem === r.tot ? 'full' : (r.mem + r.cours) > 0 ? 'part' : ''; }
  function viewMap() {
    var mode = A.mapMode || 'quick', st = Q.stats(A.arr);
    var h = '<div class="page">' + learnTabs('map') + '<div class="row between"><h1>' + (mode === 'quick' ? 'Ce que je connais' : 'Carte du Coran') + '</h1><div class="muted small">' + pct(S().pct === 'pages' ? st.pctPages : st.pctVerses) + ' %</div></div>' +
      '<div class="seg">' + [['quick', 'Mes sourates'], ['juz', 'Juz'], ['hizb', 'Hizb']].map(function (t) {
        return '<button data-mode="' + t[0] + '" class="' + (mode === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') + '</div>';
    if (mode === 'quick') { viewQuick(h, st); return; }
    var cells = [], cols, size;
    if (mode === 'juz') { cols = 6; size = 50; for (var j = 1; j <= 30; j++) cells.push({ n: j, r: Q.rangePct(A.arr, Q.juzRange(j)) }); }
    else if (mode === 'hizb') { cols = 10; size = 32; for (var hz = 1; hz <= 60; hz++) cells.push({ n: hz, r: Q.rangePct(A.arr, Q.hizbRange(hz)) }); }
    else { cols = 10; size = 32; for (var s = 1; s <= 114; s++) cells.push({ n: s, r: Q.rangePct(A.arr, Q.surahRange(s)) }); }
    if (mode === 'sour') h += '<input type="text" id="search" placeholder="Chercher une sourate (nom ou numéro)…">';
    h += '<div class="grid" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' + cells.map(function (c) {
      var p = Math.round(c.r.mem / c.r.tot * 100);
      return '<button class="cell ' + cellClass(c.r) + (A.mapSel === c.n ? ' sel' : '') + '" data-n="' + c.n + '" style="height:' + size + 'px;font-size:' + (mode === 'juz' ? 15 : 11) + 'px" aria-label="' + (mode === 'juz' ? 'Juz ' : mode === 'hizb' ? 'Hizb ' : 'Sourate ') + c.n + ', ' + p + ' %">' + c.n + '</button>';
    }).join('') + '</div>' +
      '<div class="legend"><span><i class="sw" style="background:var(--gold)"></i>Mémorisé</span><span><i class="sw" style="background:var(--partial)"></i>Partiel</span><span><i class="sw" style="background:var(--card);border:1px solid var(--line2)"></i>À apprendre</span></div>';
    if (RIW() !== 'hafs') h += '<div class="muted xs">Juz, hizb et pages suivent le découpage du mushaf de Médine (Hafs). Dans un mushaf ' + RIW_NAME[RIW()] + ' maghrébin, les limites de hizb peuvent différer légèrement, et les huitièmes (thumun) ne sont pas affichés.</div>';
    h += '<div id="detail"></div></div>';
    mount(h, 'learn');
    bind('.seg button[data-mode]', 'click', function (el) { A.mapMode = el.dataset.mode; A.mapSel = null; viewMap(); });
    bind('.cell', 'click', function (el) {
      var n = +el.dataset.n;
      if (mode === 'sour') { location.hash = '#/s/' + n; return; }
      A.mapSel = n;
      $app.querySelectorAll('.cell.sel').forEach(function (c) { c.classList.remove('sel'); }); el.classList.add('sel');
      renderDetail();
    });
    bind('#search', 'input', function (el) {
      var q = el.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      $app.querySelectorAll('.cell').forEach(function (c) {
        var n = +c.dataset.n, nm = Q.surahName(n).toLowerCase().replace(/[^a-z0-9]/g, '');
        c.style.opacity = !q || String(n) === q || nm.indexOf(q) >= 0 ? '1' : '.2';
      });
    });
    if (A.mapSel) renderDetail();
  }
  function quickRow(s) {
    var sr = Q.surahRange(s), r = Q.rangePct(A.arr, sr), full = r.mem === r.tot, part = !full && (r.mem + r.cours) > 0, open = A.qOpen === s;
    var h = '<div class="card qrow2' + (open ? ' open' : '') + '" data-s="' + s + '" data-q="' + esc((s + ' ' + Q.surahName(s)).toLowerCase()) + '">' +
      '<div class="row" style="gap:10px"><a href="#/s/' + s + '" class="qname"><b>' + s + ' · ' + esc(Q.surahName(s)) + '</b><span class="muted xs qsub">' + (full ? 'Connue en entier' : part || open ? r.mem + ' / ' + r.tot + ' versets connus' : r.tot + ' versets') + '</span></a>' +
      '<span class="ar-name" style="font-size:19px">' + esc(Q.surahAr(s)) + '</span></div>' +
      '<div class="qbtns"><button class="qb' + (full ? ' on' : '') + '" data-qk="all" data-s="' + s + '">' + ic('check', 15) + ' Je connais</button>' +
      '<button class="qb' + (part || open ? ' on2' : '') + '" data-qk="part" data-s="' + s + '">En partie' + (open ? ' ▴' : ' ▾') + '</button>' +
      ((full || part) ? '<button class="qb x" data-qk="none" data-s="' + s + '" aria-label="Effacer ' + esc(Q.surahName(s)) + '">✕</button>' : '') + '</div>';
    if (open) {
      h += '<div class="muted xs">Touche les versets que tu <b>ne connais pas</b> (ils passent en gris). Retouche pour corriger.</div><div class="qvs">';
      for (var g = sr[0]; g <= sr[1]; g++) h += '<button class="qv s' + (A.arr[g] === 2 ? 2 : 0) + '" data-qk="v" data-s="' + s + '" data-g="' + g + '">' + (g - sr[0] + 1) + '</button>';
      h += '</div><button class="btn sm ghost" data-qk="part" data-s="' + s + '">Terminé</button>';
    }
    return h + '</div>';
  }
  // Liste rapide : « Je connais » / « En partie » (on retire les versets inconnus) ; « tout le juz » ; annuler
  function viewQuick(head, st) {
    var arr = A.arr, start = {};
    for (var s = 1; s <= 114; s++) { var j = Q.juzOf(Q.surahRange(s)[0]); (start[j] = start[j] || []).push(s); }
    var h = head;
    if (!st.mem && !st.cours) h += '<div class="card small" style="line-height:1.55;border-color:var(--gold)"><b>Indique ce que tu connais déjà.</b><br>Fais défiler et touche <b>Je connais</b> sur chaque sourate apprise. Si tu ne la connais pas en entier, touche <b>En partie</b> puis les versets que tu ne connais pas.</div>';
    h += '<input type="text" id="qSearch" placeholder="Chercher une sourate (nom ou numéro)…"><div class="col" style="gap:14px" id="qList">';
    for (var jz = 30; jz >= 1; jz--) {
      var jr = Q.rangePct(arr, Q.juzRange(jz)), full = jr.mem === jr.tot;
      h += '<div class="qgroup" data-juz="' + jz + '"><div class="row between qhead"><div><b>Juz ' + jz + '</b> <span class="muted xs">' + Math.round(jr.mem / jr.tot * 100) + ' %</span></div>' +
        '<button class="btn sm ' + (full ? 'ghost' : '') + '" data-qjuz="' + jz + '">' + (full ? 'Effacer le juz' : ic('check', 14) + ' Tout le juz') + '</button></div><div class="col" style="gap:6px">';
      (start[jz] || []).forEach(function (s) { h += quickRow(s); });
      h += '</div></div>';
    }
    h += '</div></div>';
    mount(h, 'learn');
    bind('.seg button[data-mode]', 'click', function (el) { A.mapMode = el.dataset.mode; A.mapSel = null; viewMap(); });
    var apply = function (list, val, label) {
      var before = list.map(function (g) { return A.arr[g]; });
      setStatus(list, val, { nolog: true });
      var y = window.scrollY; viewMap(); window.scrollTo(0, y);
      toastAction(label, 'Annuler', function () {
        [2, 1, 0].forEach(function (v) { var l2 = list.filter(function (g, i) { return before[i] === v; }); if (l2.length) setStatus(l2, v, { nolog: true }); });
        var y2 = window.scrollY; viewMap(); window.scrollTo(0, y2);
      });
    };
    var rng = function (r) { var l = []; for (var g = r[0]; g <= r[1]; g++) l.push(g); return l; };
    var refreshRow = function (s) {
      var old = $app.querySelector('.qrow2[data-s="' + s + '"]'); if (!old) return;
      var tmp = document.createElement('div'); tmp.innerHTML = quickRow(s); old.replaceWith(tmp.firstChild);
      var jz = Q.juzOf(Q.surahRange(s)[0]), g = $app.querySelector('.qgroup[data-juz="' + jz + '"]');
      if (g) { var jr = Q.rangePct(A.arr, Q.juzRange(jz)); g.querySelector('.qhead .muted').textContent = Math.round(jr.mem / jr.tot * 100) + ' %'; }
      var tot = $app.querySelector('.row.between .muted.small'); if (tot) { var s2 = Q.stats(A.arr); tot.textContent = pct(S().pct === 'pages' ? s2.pctPages : s2.pctVerses) + ' %'; }
    };
    var setRow = function (s, val, label) {
      var list = rng(Q.surahRange(s)), before = list.map(function (g) { return A.arr[g]; });
      setStatus(list, val, { nolog: true }); refreshRow(s);
      if (label) toastAction(label, 'Annuler', function () {
        [2, 1, 0].forEach(function (v) { var l2 = list.filter(function (g, i) { return before[i] === v; }); if (l2.length) setStatus(l2, v, { nolog: true }); });
        refreshRow(s);
      });
    };
    if (!A.qBound) A.qBound = true, $app.addEventListener('click', safe('Marquage', function (e) {
      var b = e.target.closest('[data-qk]'); if (!b || !$app.contains(b) || A.view !== 'map') return;
      var s = +b.dataset.s, k = b.dataset.qk, r = Q.surahRange(s), x = Q.rangePct(A.arr, r);
      if (k === 'all') { A.qOpen = A.qOpen === s ? null : A.qOpen; setRow(s, x.mem === x.tot ? 0 : 2, x.mem === x.tot ? Q.surahName(s) + ' retirée' : Q.surahName(s) + ' : je connais ✓'); }
      else if (k === 'part') {
        if (A.qOpen === s) { A.qOpen = null; refreshRow(s); return; }
        A.qOpen = s;
        if (!x.mem && !x.cours) setRow(s, 2); else refreshRow(s); // on part de « tout connu », tu retires ce que tu ne connais pas
      } else if (k === 'none') { A.qOpen = A.qOpen === s ? null : A.qOpen; setRow(s, 0, Q.surahName(s) + ' effacée'); }
      else if (k === 'v') {
        var g = +b.dataset.g, v = A.arr[g] === 2 ? 0 : 2; setStatus([g], v, { nolog: true });
        b.className = 'qv s' + v; refreshCount(s);
      }
    }));
    var refreshCount = function (s) {
      var row = $app.querySelector('.qrow2[data-s="' + s + '"]'); if (!row) return;
      var x = Q.rangePct(A.arr, Q.surahRange(s));
      row.querySelector('.qsub').textContent = x.mem + ' / ' + x.tot + ' versets connus';
      row.querySelector('[data-qk="all"]').classList.toggle('on', x.mem === x.tot);
    };
    bind('[data-qjuz]', 'click', function (el) {
      var j = +el.dataset.qjuz, r = Q.juzRange(j), x = Q.rangePct(A.arr, r);
      if (x.mem === x.tot) { if (confirm('Effacer tout le juz ' + j + ' ?')) apply(rng(r), 0, 'Juz ' + j + ' effacé'); }
      else apply(rng(r), 2, 'Juz ' + j + ' mémorisé ✓');
    });
    bind('#qSearch', 'input', function (el) {
      var q = el.value.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
      $app.querySelectorAll('#qList .qrow2').forEach(function (c) { c.style.display = !q || c.dataset.q.replace(/[^a-z0-9 ]/g, '').indexOf(q) >= 0 ? '' : 'none'; });
      $app.querySelectorAll('#qList .qgroup').forEach(function (g) { g.style.display = [].some.call(g.querySelectorAll('.qrow2'), function (c) { return c.style.display !== 'none'; }) ? '' : 'none'; });
    });
  }
  function renderDetail() {
    var n = A.mapSel, mode = A.mapMode, r = mode === 'juz' ? Q.juzRange(n) : Q.hizbRange(n);
    var rp = Q.rangePct(A.arr, r);
    var h = '<div class="card col" style="gap:12px"><div class="row between"><h2>' + (mode === 'juz' ? 'Juz ' : 'Hizb ') + n + '</h2><div class="muted small">' + rp.mem + ' / ' + rp.tot + ' versets</div></div>';
    Q.surahsInRange(r).forEach(function (s) {
      var sr = Q.surahRange(s), a = Math.max(sr[0], r[0]), b = Math.min(sr[1], r[1]);
      var x = Q.rangePct(A.arr, [a, b]), from = a - sr[0] + 1, to = b - sr[0] + 1, partial = from > 1 || to < Q.surahLen(s);
      h += '<a href="#/s/' + s + '/' + from + '" style="text-decoration:none;color:inherit" class="col"><div class="row between small" style="font-size:13px"><span>' + s + ' · ' + esc(Q.surahName(s)) + (partial ? ' <span class="muted">(' + from + '–' + to + ')</span>' : '') + '</span>' +
        '<span style="color:' + (x.mem === x.tot ? 'var(--gold)' : 'var(--muted)') + '">' + x.mem + ' / ' + x.tot + (x.cours ? ' · ' + x.cours + ' en cours' : '') + '</span></div>' +
        '<div class="bar thin"><i style="width:' + (x.mem / x.tot * 100) + '%"></i><i class="p" style="width:' + (x.cours / x.tot * 100) + '%"></i></div></a>';
    });
    h += '<div class="row"><button class="btn sm ghost" id="markAll" style="flex:1">Tout marquer mémorisé</button><button class="btn sm ghost" id="clearAll" style="flex:1">Tout effacer</button></div></div>';
    var box = document.getElementById('detail'); box.innerHTML = h;
    var list = []; for (var i = r[0]; i <= r[1]; i++) list.push(i);
    box.querySelector('#markAll').onclick = safe('Marquer', function () { setStatus(list, 2); viewMap(); toast('Marqué comme mémorisé'); });
    box.querySelector('#clearAll').onclick = safe('Effacer', function () { if (confirm('Effacer la progression de ce ' + (mode === 'juz' ? 'juz' : 'hizb') + ' ?')) { setStatus(list, 0); viewMap(); } });
  }

  // ---------- lecteur audio (type Spotify) ----------
  // Plan = liste d'éléments { s, a, info, rec } joués à la suite.
  // Double tampon : pendant qu'un verset joue, le suivant est déjà téléchargé et chargé dans un 2e lecteur
  // -> plus de blanc de chargement entre deux versets. Les versets téléchargés (hors-ligne) sont lus depuis le cache.
  var AUDIO_CACHE = 'hifz-audio-v1';
  var P = { plan: [], idx: 0, playing: false, paused: false, pause: 0, onVerseEnd: null, timer: null,
    els: [new Audio(), new Audio()], cur: 0, pre: { idx: -1, url: null }, urls: [] };
  P.els.forEach(function (el, i) {
    el.preload = 'auto';
    el.addEventListener('ended', safe('Audio', function () { if (i === P.cur) onEnded(); }));
    el.addEventListener('timeupdate', function () { if (i === P.cur) sleepCheck(); });
    el.addEventListener('error', function () {
      if (i !== P.cur || !P.playing || !el.getAttribute('src')) return;
      var it = P.plan[P.idx];
      showError('Audio', { message: 'Lecture impossible : ' + (it ? Q.surahName(it.s) + ' ' + it.a : '') + ' (connexion ? récitateur indisponible pour ce verset ?)' });
      stopAudio();
    });
  });
  window.__hifzPlayer = P; // pour le diagnostic
  var SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAACgAABMsAOzs7Ozs7Ozs7UVFRUVFRUVFRUWdnZ2dnZ2dnZ2d9fX19fX19fX19kpKSkpKSkpKSkqioqKioqKioqKi+vr6+vr6+vr6+1NTU1NTU1NTU1Orq6urq6urq6ur/////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDBgAAAAAAAATL+A9CeQAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
  function unlockAudio() {
    var els = P.els.concat(window.__hifzSP ? [window.__hifzSP.el] : []);
    els.forEach(function (el) {
      if (el._unlocked || !el.paused || el.getAttribute('src')) return;
      el.muted = true; el.src = SILENT;
      var pr = el.play();
      var done = function () { try { el.pause(); } catch (e) {} el.removeAttribute('src'); el.muted = false; el._unlocked = true; };
      if (pr && pr.then) pr.then(done, function () { el.muted = false; }); else done();
    });
  }
  ['touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function once() { unlockAudio(); }, { capture: true, passive: true }); });
  function itemRec(it) { return it.rec || S().reciter; }
  function itemUrl(it) { return Q.audioUrl(itemRec(it), it.s, it.a); }
  // renvoie une URL locale (blob) du verset : depuis le cache hors-ligne si téléchargé, sinon depuis internet
  function blobUrlFor(it) {
    var url = itemUrl(it);
    P.mem = P.mem || {}; P.memKeys = P.memKeys || [];
    if (P.mem[url]) { var u0 = URL.createObjectURL(P.mem[url]); P.urls.push(u0); if (P.urls.length > 8) URL.revokeObjectURL(P.urls.shift()); return Promise.resolve(u0); }
    var fromCache = window.caches ? caches.open(AUDIO_CACHE).then(function (c) { return c.match(url); }) : Promise.resolve(null);
    return fromCache.then(function (res) {
      return res || fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' pour ' + url); return r; });
    }).then(function (r) { return r.blob(); }).catch(function (e) {
      var alt = Q.altAudioUrl(itemRec(it), it.s, it.a);
      if (!alt) throw e;
      return { altUrl: alt };
    }).then(function (b) {
      if (b && b.altUrl) return b.altUrl; // secours : URL directe (pas de mise en mémoire)
      P.mem[url] = b; P.memKeys.push(url); if (P.memKeys.length > 12) delete P.mem[P.memKeys.shift()];
      var u = URL.createObjectURL(b); P.urls.push(u);
      if (P.urls.length > 8) URL.revokeObjectURL(P.urls.shift());
      return u;
    });
  }
  // iPhone, ou écran éteint : on garde un seul lecteur (iOS / arrière-plan bloquent le démarrage d'un 2e lecteur)
  function singleMode() { return isIOS() || document.hidden; }
  function preloadNext() {
    if (singleMode()) { preloadBlobOnly(); return; }
    var n = P.idx + 1;
    if (n >= P.plan.length) return;
    var myPlan = P.plan, other = P.els[1 - P.cur];
    P.pre = { idx: n, url: null, plan: myPlan };
    blobUrlFor(P.plan[n]).then(function (u) {
      if (P.plan !== myPlan || P.pre.idx !== n) return;
      other.src = u; other.load(); P.pre.url = u;
    }).catch(function () { /* on réessaiera au moment de jouer */ });
  }
  // en mode « un seul lecteur », on prépare quand même le fichier suivant en mémoire (démarrage plus rapide)
  function preloadBlobOnly() {
    var n = P.idx + 1; if (n >= P.plan.length) return;
    var myPlan = P.plan;
    P.pre = { idx: n, url: null, plan: myPlan, blobOnly: true };
    blobUrlFor(P.plan[n]).then(function (u) { if (P.plan === myPlan && P.pre.idx === n) P.pre.url = u; }).catch(function () {});
  }
  function startEl(el, it) {
    el.playbackRate = el.defaultPlaybackRate = S().rate || 1;
    var p = el.play();
    if (p && p.catch) p.catch(function (e) { if (e.name !== 'AbortError') showError('Lecture audio', e); });
    highlight(it); playStatus(it.info || ''); updateMedia(); renderMini();
    preloadNext();
  }
  function playCurrent() {
    if (!P.playing) return;
    var it = P.plan[P.idx], myPlan = P.plan, myIdx = P.idx;
    P.paused = false;
    if (P.pre.idx === P.idx && P.pre.url && P.pre.plan === P.plan) {
      if (P.pre.blobOnly || singleMode()) { // même lecteur, fichier déjà en mémoire
        var u1 = P.pre.url; P.pre = { idx: -1, url: null };
        var el1 = P.els[P.cur]; el1.src = u1; startEl(el1, it); return;
      }
      P.els[P.cur].pause(); P.cur = 1 - P.cur; P.pre = { idx: -1, url: null }; // déjà chargé dans l'autre lecteur : on bascule
      startEl(P.els[P.cur], it); return;
    }
    P.pre = { idx: -1, url: null };
    playStatus('Chargement…'); renderMini();
    blobUrlFor(it).then(function (u) {
      if (P.plan !== myPlan || P.idx !== myIdx || !P.playing) return;
      var el = P.els[P.cur]; el.src = u; startEl(el, it);
    }).catch(function (e) { showError('Audio', e); stopAudio(); });
  }
  function onEnded() {
    var it = P.plan[P.idx];
    if (P.onVerseEnd && it) P.onVerseEnd(it.s, it.a);
    if (P.idx + 1 >= P.plan.length) {
      if (P.loop && P.plan.length) { P.idx = 0; P.pre = { idx: -1, url: null }; playCurrent(); return; }
      stopAudio(); playStatus('Terminé ✓'); return;
    }
    P.idx++;
    if (P.pause > 0) { clearTimeout(P.timer); P.timer = setTimeout(playCurrent, P.pause * 1000); }
    else playCurrent();
  }
  function playPlan(s, plan, opts) {
    if (SP.active) spStop(); // coupe l'écoute de sourate complète
    stopAudio();
    if (!plan.length) return;
    plan.forEach(function (it) { if (!it.s) it.s = s; });
    P.plan = plan; P.idx = 0; P.pause = (opts && opts.pause) || 0; P.loop = !!(opts && opts.loop);
    P.onVerseEnd = (opts && opts.onVerseEnd) || null; P.playing = true; P.title = (opts && opts.title) || ''; P.tag = (opts && opts.tag) || '';
    playCurrent(); updatePlayBtn();
  }
  function stopAudio() {
    P.playing = false; P.paused = false; clearTimeout(P.timer);
    P.els.forEach(function (el) { try { el.pause(); } catch (e) {} });
    P.plan = []; P.onVerseEnd = null; P.pre = { idx: -1, url: null };
    highlight(null); updatePlayBtn(); playStatus(''); renderMini();
    if (navigator.mediaSession) navigator.mediaSession.playbackState = 'none';
  }
  function togglePause() {
    if (!P.playing) return;
    var el = P.els[P.cur];
    if (P.paused) { P.paused = false; el.play(); } else { P.paused = true; el.pause(); clearTimeout(P.timer); }
    renderMini(); updateMedia();
  }
  function jump(d) {
    if (!P.playing) return;
    var n = P.idx + d;
    if (n < 0 || n >= P.plan.length) return;
    // en mode répétition, on saute au prochain verset différent
    var a0 = P.plan[P.idx].a;
    while (n > 0 && n < P.plan.length - 1 && P.plan[n].a === a0) n += d;
    P.els[P.cur].pause(); P.idx = n; P.pre = { idx: -1, url: null }; playCurrent();
  }
  function playStatus(t) { var el = document.getElementById('repStatus'); if (el) el.textContent = t; }
  function highlight(it) {
    document.querySelectorAll('.verse.playing').forEach(function (v) { v.classList.remove('playing'); });
    if (it && A.view && A.view.indexOf('mushaf:') === 0) {
      document.querySelectorAll('.mv.on').forEach(function (v) { v.classList.remove('on'); });
      var mv = document.querySelector('.mv[data-s="' + it.s + '"][data-a="' + it.a + '"]'); if (mv) mv.classList.add('on');
      return;
    }
    if (!it || !A.view || (A.view !== 'surah:' + it.s && A.view !== 'read:' + it.s)) return;
    var v = document.getElementById('v' + it.a);
    if (v) { v.classList.add('playing'); v.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
  function syncHighlight() { if (P.playing) highlight(P.plan[P.idx]); }
  function updatePlayBtn() {
    var b = document.getElementById('playAll');
    if (b) b.innerHTML = (isMine(b) ? ic('stop', 16) + ' Stop' : ic('play', 16) + ' ' + (b.dataset.label || 'Écouter'));
    var r = document.getElementById('pGo');
    if (r) r.innerHTML = (isMine(r) ? ic('stop', 16) + ' Arrêter' : ic('review', 16) + ' Lancer la répétition');
  }
  function isMine(btn) { return P.playing && btn && P.tag === btn.dataset.tag; }
  function tagged(btn, start) { // bouton : arrête sa propre lecture, sinon lance la sienne (même si autre chose joue)
    if (isMine(btn)) stopAudio(); else start();
  }
  function simplePlan(from, to) { var out = []; for (var a = from; a <= to; a++) out.push({ a: a, info: 'Verset ' + a }); return out; }
  function repeatPlan(from, to, each, all) {
    var out = [];
    for (var r = 1; r <= all; r++) for (var a = from; a <= to; a++) for (var k = 1; k <= each; k++)
      out.push({ a: a, info: (all > 1 ? 'Tour ' + r + '/' + all + ' · ' : '') + 'verset ' + a + (each > 1 ? ' · ' + k + '/' + each : '') });
    return out;
  }
  function changeReciter(id) {
    S().reciter = id; Store.save();
    if (P.playing) { P.plan.forEach(function (it) { delete it.rec; }); P.els[P.cur].pause(); P.pre = { idx: -1, url: null }; playCurrent(); }
  }
  function RIW() { return (Store.data && S().riwaya) || 'hafs'; }
  var RIW_NAME = { hafs: 'Hafs \'an \'Asim', warsh: 'Warsh \'an Nafi\'', qalun: 'Qalun \'an Nafi\'' };
  function reciterName(id) { var r = Q.RECITERS.filter(function (x) { return x.id === id; })[0]; return r ? r.name : id; }

  // ---------- Écouter : sourates complètes façon Spotify (source : mp3quran.net, gratuit, 244 récitateurs) ----------
  var NICE = { 102: 'Maher Al-Muaiqly', 86: 'Nasser Al-Qatami', 12: 'Idris Abkar', 92: 'Yasser Ad-Dossari', 123: 'Mishary Alafasy',
    30: 'Saad Al-Ghamdi', 31: 'Saoud Ash-Shuraym', 54: 'Abderrahman As-Soudais', 51: 'Abdul Basit Abdus-Samad', 118: 'Mahmoud Khalil Al-Husary',
    112: 'Muhammad Siddiq Al-Minshawi', 4: 'Abou Bakr Ash-Shatri', 5: 'Ahmed Al-Ajmi', 60: 'Abdullah Basfar', 21: 'Khalid Al-Qahtani',
    62: 'Abdullah Al-Juhany', 253: 'Islam Sobhi', 81: 'Fares Abbad', 178: 'Ibrahim Ad-Dossari' };
  var FAV_DEFAULT = [102, 86, 12, 92, 123, 30];
  var SURAH_CACHE = 'hifz-surah-v1';
  var RC = null;
  function loadReciters() {
    if (RC) return Promise.resolve(RC);
    try { var c = JSON.parse(localStorage.getItem('hifz:reciters2') || 'null'); if (c && Date.now() - c.t < 7 * 864e5) { RC = c.list; return Promise.resolve(RC); } } catch (e) {}
    var get = function (lang) {
      return fetch('https://www.mp3quran.net/api/v3/reciters?language=' + lang).then(function (r) {
        if (!r.ok) throw new Error('Liste des récitateurs indisponible (HTTP ' + r.status + ')'); return r.json();
      });
    };
    return Promise.all([get('fr'), get('ar')]).then(function (res) {
      var ar = {}; res[1].reciters.forEach(function (r) { ar[r.id] = r.name; });
      RC = res[0].reciters.map(function (r) {
        return { id: r.id, name: NICE[r.id] || r.name, ar: ar[r.id] || '',
          moshaf: r.moshaf.map(function (m) { return { id: m.id, name: m.name, server: m.server, list: m.surah_list.split(',').map(Number) }; }) };
      }).sort(function (a, b) { return a.name.localeCompare(b.name, 'fr'); });
      try { localStorage.setItem('hifz:reciters2', JSON.stringify({ t: Date.now(), list: RC })); } catch (e) {}
      return RC;
    });
  }
  function rcById(id) { return RC ? RC.filter(function (r) { return r.id === id; })[0] : null; }
  var RIW_RE = { warsh: /warsh|ورش/i, qalun: /qalun|qaloon|kalon|قالون/i };
  function defMoshaf(r) {
    if (RIW_RE[RIW()]) { var mr = r.moshaf.filter(function (x) { return RIW_RE[RIW()].test(x.name); })[0]; if (mr) return mr; }
    var m = r.moshaf.filter(function (x) { return /hafs/i.test(x.name) && /psalmodi|murattal|مرتل/i.test(x.name); })[0]
      || r.moshaf.filter(function (x) { return /hafs/i.test(x.name); })[0] || r.moshaf[0];
    return m;
  }
  function moshafFor(r) { var id = A.moshaf && A.moshaf[r.id]; return r.moshaf.filter(function (m) { return m.id === id; })[0] || defMoshaf(r); }
  function LS() {
    var d = D(); if (!d.listen) d.listen = {};
    var l = d.listen;
    if (!l.fav) l.fav = FAV_DEFAULT.slice(); if (!l.playlists) l.playlists = []; if (!l.recent) l.recent = []; if (!l.pos) l.pos = {};
    return l;
  }
  function mkTrack(r, m, s) { return { r: r.id, m: m.id, s: s, u: m.server, rn: r.name }; }
  function trackUrl(t) { return t.u + ('00' + t.s).slice(-3) + '.mp3'; }
  function trackKey(t) { return t.r + ':' + t.m + ':' + t.s; }
  function fmtT(sec) { sec = Math.max(0, Math.floor(sec || 0)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); }
  function avatar(name, size) {
    var ini = name.split(/[\s-]+/).filter(function (w) { return w && !/^(al|el|ad|as|ash|an|ar|abu|abou|bin|ibn)$/i.test(w); }).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    return '<div class="avatar" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size / 2.6) + 'px">' + esc(ini) + '</div>';
  }

  // Minuteur de mise en veille : coupe le son après X minutes (ou à la fin de la sourate), avec un fondu
  var SLEEP = { end: 0, track: false, fading: false };
  function sleepLeft() { return SLEEP.end ? Math.max(0, SLEEP.end - Date.now()) : 0; }
  function sleepLabel() { if (SLEEP.track) return 'fin de sourate'; var l = sleepLeft(); return l ? fmtT(l / 1000) : ''; }
  function setSleep(min) {
    SLEEP.end = 0; SLEEP.track = false;
    if (min === 'track') SLEEP.track = true; else if (min > 0) SLEEP.end = Date.now() + min * 60000;
    toast(min === 'track' ? 'Arrêt à la fin de la sourate' : min > 0 ? 'Arrêt dans ' + min + ' min' : 'Minuteur désactivé');
    sleepUi();
  }
  function sleepUi() {
    var lbl = sleepLabel();
    document.querySelectorAll('[data-sleep-lbl]').forEach(function (el) { el.textContent = lbl ? lbl : 'Minuteur'; });
    var ms = document.getElementById('miniSleep'); if (ms) ms.textContent = lbl ? '⏾ ' + lbl : '';
  }
  function sleepCheck() {
    if (!SLEEP.end || SLEEP.fading) return;
    if (Date.now() < SLEEP.end) { sleepUi(); return; }
    SLEEP.fading = true;
    var el = SP.active ? SP.el : P.els[P.cur], v0 = el.volume, k = 0;
    var f = setInterval(function () {
      k++; try { el.volume = Math.max(0, v0 * (1 - k / 16)); } catch (e) {}
      if (k >= 16) {
        clearInterval(f);
        if (SP.active) SP.el.pause(); else if (P.playing && !P.paused) togglePause();
        try { el.volume = v0; } catch (e) {}
        SLEEP.end = 0; SLEEP.fading = false; sleepUi(); toast('Minuteur : lecture mise en pause');
      }
    }, 400);
  }
  setInterval(sleepCheck, 1000);
  window.__hifzSleep = SLEEP; // diagnostic
  function sleepSheet() {
    var old = document.getElementById('sheet'); if (old) old.remove();
    var sh = document.createElement('div'); sh.id = 'sheet';
    sh.innerHTML = '<div class="sheet-in"><div class="row between"><h2>Minuteur de mise en veille</h2><button class="iconbtn sm" data-x="1" aria-label="Fermer">' + ic('x', 15) + '</button></div>' +
      '<div class="muted small">La lecture se met en pause toute seule, avec un fondu, même écran éteint.</div>' +
      '<div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">' + [5, 10, 15, 20, 30, 45, 60, 90].map(function (m) { return '<button class="btn ghost" data-min="' + m + '">' + m + ' min</button>'; }).join('') +
      (SP.active ? '<button class="btn ghost" data-min="track">Fin de sourate</button>' : '') + '</div>' +
      (SLEEP.end || SLEEP.track ? '<button class="btn block" data-min="0" style="background:var(--red);color:var(--on-accent)">Désactiver (' + esc(sleepLabel()) + ')</button>' : '') + '</div>';
    document.body.appendChild(sh);
    sh.addEventListener('click', safe('Minuteur', function (e) {
      if (e.target === sh || e.target.closest('[data-x]')) { sh.remove(); return; }
      var b = e.target.closest('[data-min]'); if (!b) return;
      setSleep(b.dataset.min === 'track' ? 'track' : +b.dataset.min); sh.remove();
    }));
  }

  // Pochette générée (nom de la sourate en arabe) pour l'écran verrouillé, les notifications et la page « en cours »
  var ART = {};
  // ---- pochettes générées : une identité visuelle unique par récitateur (couleurs + motif + nom calligraphié) ----
  var PALETTES = [['#0F3D3E', '#1F6F6B', '#E9C77B'], ['#123524', '#2E6B4A', '#E7D49A'], ['#14213D', '#2A3F7A', '#F2C879'], ['#3B0D17', '#7A2335', '#F1C98A'],
    ['#2B1338', '#5B2A6E', '#EBC6E0'], ['#3A2208', '#8A5A1A', '#F6DFA8'], ['#1E2A2E', '#46606A', '#E3D3B0'], ['#2A2E12', '#5C6B26', '#EEE3A6'],
    ['#1A1440', '#3E3394', '#D9D2FF'], ['#3A1A0C', '#8C3B1E', '#F5C9A0'], ['#0E2A1F', '#1F5A43', '#BFE8D2'], ['#3A1426', '#8A3A5E', '#F7CFDF']];
  var PAL_FIX = { 102: 0, 86: 3, 12: 2, 92: 5, 123: 1, 30: 4, 31: 6, 54: 7, 51: 9, 118: 10, 112: 8, 4: 11, 178: 6, 5: 9, 60: 1, 21: 3, 81: 10 };
  function hashStr(x) { var h = 7; x = String(x); for (var i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) >>> 0; return h; }
  function palFor(key) { return PALETTES[PAL_FIX[key] !== undefined ? PAL_FIX[key] : hashStr(key) % PALETTES.length]; }
  var COVERS = {}, fontsP = null;
  function coverFonts() {
    if (!fontsP) fontsP = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('120px "Amiri"'), document.fonts.load('700 30px Inter'), document.fonts.load('30px Inter')]).catch(function () {}) : Promise.resolve();
    return fontsP;
  }
  // o = { key, ar (nom arabe du récitateur), name (nom latin), surahAr?, line? }  -> image PNG (data URL)
  function drawCover(o, size) {
    var id = [o.key, o.ar, o.name, o.surahAr || '', o.line || '', size].join('|');
    if (COVERS[id]) return Promise.resolve(COVERS[id]);
    return coverFonts().then(function () {
      var pal = palFor(o.key), S = size, c = document.createElement('canvas'); c.width = c.height = S;
      var x = c.getContext('2d'), h = hashStr(o.key);
      var g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, pal[1]); g.addColorStop(1, pal[0]);
      x.fillStyle = g; x.fillRect(0, 0, S, S);
      // motif géométrique propre au récitateur (étoile à 6, 8, 10 ou 12 branches)
      var n = [6, 8, 10, 12][h % 4], cx = S * (0.5 + ((h >> 3) % 3 - 1) * 0.12), cy = S * (o.surahAr ? 0.42 : 0.4);
      x.save(); x.translate(cx, cy); x.strokeStyle = pal[2];
      for (var ring = 0; ring < 3; ring++) {
        var R = S * (0.22 + ring * 0.16); x.globalAlpha = 0.16 - ring * 0.04; x.lineWidth = Math.max(1, S / 120);
        x.beginPath();
        for (var k = 0; k <= n * 2; k++) { var a = Math.PI * k / n + (h % 7) * 0.1, rr = k % 2 ? R * 0.62 : R; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        x.closePath(); x.stroke();
      }
      x.restore(); x.globalAlpha = 1;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      var fit = function (txt, px, maxW, weight, fam) { var f = px; x.font = (weight || '') + ' ' + f + 'px ' + fam; while (x.measureText(txt).width > maxW && f > 8) { f -= Math.max(1, Math.round(px / 20)); x.font = (weight || '') + ' ' + f + 'px ' + fam; } };
      if (o.surahAr) { // pochette d'une piste : récitateur en haut, sourate au centre
        x.fillStyle = pal[2]; x.globalAlpha = 0.9;
        if (o.ar) { fit(o.ar, S * 0.085, S * 0.8, '', '"Amiri"'); x.direction = 'rtl'; x.fillText(o.ar, S / 2, S * 0.13); x.direction = 'ltr'; }
        x.globalAlpha = 1; fit(o.surahAr, S * 0.28, S * 0.84, '', '"Amiri"'); x.direction = 'rtl'; x.fillText(o.surahAr, S / 2, S * 0.45); x.direction = 'ltr';
        x.fillStyle = '#FFFFFF'; fit(o.line || '', S * 0.06, S * 0.86, '700', 'Inter, sans-serif'); x.fillText(o.line || '', S / 2, S * 0.78);
        x.globalAlpha = 0.8; fit(o.name, S * 0.045, S * 0.86, '', 'Inter, sans-serif'); x.fillText(o.name, S / 2, S * 0.86); x.globalAlpha = 1;
      } else { // pochette d'un récitateur
        x.fillStyle = pal[2];
        if (o.ar) { fit(o.ar, S * 0.2, S * 0.84, '', '"Amiri"'); x.direction = 'rtl'; x.fillText(o.ar, S / 2, S * 0.42); x.direction = 'ltr'; }
        else { fit(o.name, S * 0.12, S * 0.84, '700', 'Inter, sans-serif'); x.fillText(o.name, S / 2, S * 0.42); }
        if (S >= 120) { x.fillStyle = '#FFFFFF'; x.globalAlpha = 0.9; fit(o.name, S * 0.075, S * 0.86, '700', 'Inter, sans-serif'); x.fillText(o.name, S / 2, S * 0.8); x.globalAlpha = 1; }
      }
      var u = c.toDataURL('image/png'); COVERS[id] = u; return u;
    });
  }
  function rcInfo(r) { return { key: r.id, ar: r.ar, name: r.name }; }
  function trackRec(t) { var r = rcById(t.r); return r ? rcInfo(r) : { key: t.r, ar: '', name: t.rn }; }
  function verseRec(it) {
    var r = Q.RECITERS.filter(function (y) { return y.id === itemRec(it); })[0] || { id: itemRec(it), name: reciterName(itemRec(it)) };
    return { key: r.k !== undefined ? r.k : r.id, ar: r.ar || '', name: r.name };
  }
  // pochette de piste (écran verrouillé + page « en cours »)
  function makeArt(s, line, rec) {
    return drawCover({ key: rec.key, ar: rec.ar, name: rec.name, surahAr: Q.surahAr(s), line: line }, 512);
  }
  function mediaArt(s, line, rec, apply) {
    var base = [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }];
    makeArt(s, line, rec).then(function (u) { apply([{ src: u, sizes: '512x512', type: 'image/png' }].concat(base)); }).catch(function () {});
    return base;
  }
  // <img> de récitateur rempli à l'affichage (les listes longues ne dessinent que ce qui est visible)
  function coverImg(r, size, cls) { return '<img class="cover ' + (cls || '') + '" data-cover="' + r.id + '" data-size="' + size + '" width="' + size + '" height="' + size + '" alt="">'; }
  var coverIO = null;
  function hydrateCovers() {
    var imgs = $app.querySelectorAll('img[data-cover]:not([src])');
    if (!imgs.length) return;
    var fill = function (im) {
      var r = rcById(+im.dataset.cover) || { id: +im.dataset.cover, ar: '', name: NICE[+im.dataset.cover] || '' };
      var sz = Math.min(512, (+im.dataset.size || 64) * 2);
      drawCover(rcInfo(r), sz).then(function (u) { im.src = u; }).catch(function () {});
    };
    if (!('IntersectionObserver' in window)) { imgs.forEach(fill); return; }
    if (coverIO) coverIO.disconnect();
    coverIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { coverIO.unobserve(e.target); fill(e.target); } }); }, { rootMargin: '300px' });
    imgs.forEach(function (im) { coverIO.observe(im); });
  }

  // Lecteur de sourates complètes (un fichier par sourate : aucune coupure)
  var SP = { el: new Audio(), q: [], idx: 0, active: false, repeat: 'off', blobUrl: null, seekTo: 0, lastSave: 0, title: '' };
  SP.el.preload = 'auto'; window.__hifzSP = SP;
  SP.el.addEventListener('loadedmetadata', function () { if (SP.seekTo) { try { SP.el.currentTime = SP.seekTo; } catch (e) {} SP.seekTo = 0; } spTick(); });
  SP.el.addEventListener('timeupdate', function () {
    spTick(); sleepCheck();
    if (SP.active && Date.now() - SP.lastSave > 30000 && SP.el.currentTime > 5) {
      SP.lastSave = Date.now(); LS().pos[trackKey(SP.q[SP.idx])] = Math.floor(SP.el.currentTime); Store.save();
    }
  });
  SP.el.addEventListener('play', function () { spUi(); });
  SP.el.addEventListener('pause', function () { spSavePos(); spUi(); });
  SP.el.addEventListener('ended', safe('Lecteur', function () {
    if (!SP.active) return;
    delete LS().pos[trackKey(SP.q[SP.idx])];
    if (SLEEP.track) { SLEEP.track = false; sleepUi(); SP.el.currentTime = 0; spUi(); toast('Minuteur : fin de la sourate'); return; }
    if (SP.repeat === 'one') { SP.el.currentTime = 0; SP.el.play(); return; }
    if (SP.idx + 1 < SP.q.length) { SP.idx++; spLoad(true); }
    else if (SP.repeat === 'all') { SP.idx = 0; spLoad(true); }
    else { SP.el.currentTime = 0; spUi(); }
  }));
  SP.el.addEventListener('error', function () {
    if (!SP.active || !SP.el.getAttribute('src')) return;
    var t = SP.q[SP.idx];
    showError('Écoute', { message: 'Impossible de lire ' + Q.surahName(t.s) + ' (' + t.rn + ') — connexion ? Fichier : ' + trackUrl(t) });
    spUi();
  });
  function spPlay(queue, startIdx, opts) {
    if (!queue.length) return;
    stopAudio(); // coupe le lecteur verset par verset
    var q = queue.slice();
    if (opts && opts.shuffle) {
      for (var i = q.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), z = q[i]; q[i] = q[j]; q[j] = z; }
      startIdx = 0;
    }
    SP.q = q; SP.idx = startIdx || 0; SP.active = true; SP.title = (opts && opts.title) || '';
    spLoad(true, opts && opts.resume);
  }
  function spLoad(autoplay, resume) {
    var t = SP.q[SP.idx], url = trackUrl(t), l = LS();
    SP.seekTo = resume ? (l.pos[trackKey(t)] || 0) : 0;
    if (SP.blobUrl) { URL.revokeObjectURL(SP.blobUrl); SP.blobUrl = null; }
    var go = function (src) {
      SP.el.src = src; SP.el.playbackRate = SP.el.defaultPlaybackRate = S().rate || 1;
      if (autoplay) { var p = SP.el.play(); if (p && p.catch) p.catch(function (e) { if (e.name !== 'AbortError' && e.name !== 'NotAllowedError') showError('Écoute', e); }); }
      spUi();
    };
    var hit = window.caches ? caches.open(SURAH_CACHE).then(function (c) { return c.match(url); }) : Promise.resolve(null);
    hit.then(function (res) {
      if (!res) return go(url);
      return res.blob().then(function (b) { SP.blobUrl = URL.createObjectURL(b); go(SP.blobUrl); });
    }).catch(function () { go(url); });
    l.recent = [t].concat(l.recent.filter(function (x) { return trackKey(x) !== trackKey(t); })).slice(0, 12);
    l.last = t; Store.save();
    updateMediaSP();
  }
  function spSavePos() {
    if (!SP.active || !SP.q[SP.idx]) return;
    var ct = SP.el.currentTime || 0, du = SP.el.duration || 0;
    var k = trackKey(SP.q[SP.idx]), l = LS();
    if (ct > 10 && (!du || ct < du - 10)) l.pos[k] = Math.floor(ct); else delete l.pos[k];
    var pk = Object.keys(l.pos); if (pk.length > 1500) pk.slice(0, pk.length - 1200).forEach(function (x) { delete l.pos[x]; }); // limite des règles
    Store.save();
  }
  function spToggle() { if (!SP.active) return; if (SP.el.paused) SP.el.play().catch(function (e) { showError('Écoute', e); }); else SP.el.pause(); }
  function spNext(d) {
    if (!SP.active) return;
    if (d < 0 && SP.el.currentTime > 5) { SP.el.currentTime = 0; return; } // comme Spotify : « précédent » revient d'abord au début
    var n = SP.idx + d;
    if (n < 0) n = SP.repeat === 'all' ? SP.q.length - 1 : 0;
    if (n >= SP.q.length) { if (SP.repeat === 'all') n = 0; else return; }
    spSavePos(); SP.idx = n; spLoad(true);
  }
  function spStop() {
    if (!SP.active) return;
    spSavePos(); SP.active = false;
    try { SP.el.pause(); SP.el.removeAttribute('src'); SP.el.load(); } catch (e) {}
    renderMini(); if (A.view === 'now') viewNow();
    if (navigator.mediaSession) navigator.mediaSession.playbackState = 'none';
  }
  function spTick() {
    var du = SP.el.duration || 0, ct = SP.el.currentTime || 0;
    var bar = document.getElementById('miniBar'); if (bar) bar.style.width = (du ? ct / du * 100 : 0) + '%';
    var sk = document.getElementById('npSeek'); if (sk && !sk.dataset.drag) { sk.max = Math.floor(du) || 0; sk.value = Math.floor(ct); spSeekFill(); }
    var a = document.getElementById('npCur'); if (a) a.textContent = fmtT(ct);
    var b = document.getElementById('npDur'); if (b) b.textContent = du ? fmtT(du) : '--:--';
    if (navigator.mediaSession && navigator.mediaSession.setPositionState && du && isFinite(du)) {
      try { navigator.mediaSession.setPositionState({ duration: du, position: Math.min(ct, du), playbackRate: SP.el.playbackRate || 1 }); } catch (e) {}
    }
  }
  function spUi() {
    renderMini(); updateMediaSP();
    var pp = document.getElementById('npPlay'); if (pp) pp.innerHTML = ic(SP.el.paused ? 'play' : 'pause', 28);
    if (A.view === 'now' && SP.active && document.getElementById('npTitle') && +document.getElementById('npTitle').dataset.k !== SP.idx) viewNow();
  }
  function updateMediaSP() {
    if (!navigator.mediaSession || !SP.active) return;
    var t = SP.q[SP.idx];
    try {
      var meta = { title: Q.surahName(t.s) + ' · ' + Q.surahAr(t.s), artist: t.rn, album: SP.title || 'Hifz' };
      var k0 = trackKey(t);
      meta.artwork = mediaArt(t.s, Q.surahName(t.s), trackRec(t), function (aw) { if (SP.active && trackKey(SP.q[SP.idx]) === k0) { meta.artwork = aw; try { navigator.mediaSession.metadata = new MediaMetadata(meta); } catch (e) {} } });
      navigator.mediaSession.metadata = new MediaMetadata(meta);
      navigator.mediaSession.playbackState = SP.el.paused ? 'paused' : 'playing';
    } catch (e) {}
  }

  // Mini-lecteur fixe (verset par verset OU sourate complète) + contrôles écran verrouillé
  var mini = document.createElement('div'); mini.id = 'mini'; mini.hidden = true; document.body.appendChild(mini);
  mini.addEventListener('click', safe('Lecteur', function (e) {
    var b = e.target.closest('[data-m]'); if (!b) return;
    var m = b.dataset.m;
    if (m === 'sleep') { sleepSheet(); return; }
    if (SP.active) {
      if (m === 'pp') spToggle(); else if (m === 'prev') spNext(-1); else if (m === 'next') spNext(1); else if (m === 'stop') spStop();
      else if (m === 'open') location.hash = '#/listen/now';
      return;
    }
    if (m === 'pp') togglePause(); else if (m === 'prev') jump(-1); else if (m === 'next') jump(1); else if (m === 'stop') stopAudio();
    else if (m === 'open' && P.playing) { var it = P.plan[P.idx]; location.hash = '#/read/' + it.s + '/' + it.a; }
  }));
  function renderMini() {
    var sp = SP.active && Store.data, on = sp || (P.playing && Store.data);
    mini.hidden = !on || A.view === 'now'; document.body.classList.toggle('has-mini', !!on && A.view !== 'now');
    if (!on) return;
    var title, sub, paused;
    if (sp) { var t = SP.q[SP.idx]; title = Q.surahName(t.s); sub = t.rn + (SP.q.length > 1 ? ' · ' + (SP.idx + 1) + '/' + SP.q.length : ''); paused = SP.el.paused; }
    else { var it = P.plan[P.idx]; title = Q.surahName(it.s) + ' · verset ' + it.a; sub = reciterName(itemRec(it)) + (P.plan.length > 1 ? ' · ' + (P.idx + 1) + '/' + P.plan.length : ''); paused = P.paused; }
    mini.innerHTML = '<div class="in">' + (sp ? '<div class="mbar"><i id="miniBar"></i></div>' : '') +
      '<button class="mtitle" data-m="open" aria-label="Ouvrir"><b>' + esc(title) + '</b><span>' + esc(sub) + ' <em id="miniSleep" class="msleep">' + (sleepLabel() ? '⏾ ' + esc(sleepLabel()) : '') + '</em></span></button>' +
      '<button class="iconbtn sm" data-m="sleep" aria-label="Minuteur de mise en veille">' + ic('moon', 15) + '</button>' +
      '<button class="iconbtn sm" data-m="prev" aria-label="Précédent">' + ic('back', 16) + '</button>' +
      '<button class="iconbtn" data-m="pp" aria-label="' + (paused ? 'Lecture' : 'Pause') + '" style="background:var(--gold);color:var(--gold-ink);border:0">' + ic(paused ? 'play' : 'pause', 18) + '</button>' +
      '<button class="iconbtn sm" data-m="next" aria-label="Suivant">' + ic('next', 16) + '</button>' +
      '<button class="iconbtn sm" data-m="stop" aria-label="Arrêter">' + ic('x', 15) + '</button></div>';
    if (sp) spTick();
  }
  function updateMedia() {
    if (!navigator.mediaSession || !P.playing) return;
    var it = P.plan[P.idx];
    try {
      var meta2 = { title: Q.surahName(it.s) + ' · verset ' + it.a, artist: reciterName(itemRec(it)), album: P.title || 'Hifz' };
      meta2.artwork = mediaArt(it.s, Q.surahName(it.s) + ' · verset ' + it.a, verseRec(it), function (aw) { if (P.playing && P.plan[P.idx] === it) { meta2.artwork = aw; try { navigator.mediaSession.metadata = new MediaMetadata(meta2); } catch (e) {} } });
      navigator.mediaSession.metadata = new MediaMetadata(meta2);
      navigator.mediaSession.playbackState = P.paused ? 'paused' : 'playing';
    } catch (e) {}
  }
  if (navigator.mediaSession) {
    var ms = navigator.mediaSession, act = function (n, f) { try { ms.setActionHandler(n, f); } catch (e) {} };
    act('play', function () { if (SP.active) SP.el.play(); else if (P.paused) togglePause(); });
    act('pause', function () { if (SP.active) SP.el.pause(); else if (!P.paused) togglePause(); });
    act('previoustrack', function () { if (SP.active) spNext(-1); else jump(-1); });
    act('nexttrack', function () { if (SP.active) spNext(1); else jump(1); });
    act('stop', function () { if (SP.active) spStop(); else stopAudio(); });
    act('seekto', function (d) { if (SP.active && d.seekTime != null) SP.el.currentTime = d.seekTime; });
    act('seekbackward', function (d) { if (SP.active) SP.el.currentTime = Math.max(0, SP.el.currentTime - (d.seekOffset || 10)); });
    act('seekforward', function (d) { if (SP.active) SP.el.currentTime = SP.el.currentTime + (d.seekOffset || 10); });
  }

  // Téléchargement de sourates complètes
  function sdlList() { try { return JSON.parse(localStorage.getItem('hifz:surahdl') || '[]'); } catch (e) { return []; } }
  function sdlSave(l) { lsSet('hifz:surahdl', JSON.stringify(l)); }
  function isDl(t) { var k = trackKey(t); return sdlList().some(function (x) { return trackKey(x.t) === k; }); }
  var SDL = { key: null, pct: 0 };
  function downloadSurah(t, onProg) {
    if (!window.caches) return Promise.reject(new Error('Ton navigateur ne permet pas le stockage hors-ligne'));
    if (SDL.key) return Promise.reject(new Error('Un téléchargement est déjà en cours, attends qu\'il finisse'));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    var url = trackUrl(t); SDL.key = trackKey(t); SDL.pct = 0;
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' sur ' + url);
      var total = +r.headers.get('Content-Length') || 0;
      if (!r.body || !r.body.getReader) return r.blob();
      var reader = r.body.getReader(), chunks = [], got = 0;
      function pump() {
        return reader.read().then(function (x) {
          if (x.done) return new Blob(chunks, { type: 'audio/mpeg' });
          chunks.push(x.value); got += x.value.length;
          if (total) { SDL.pct = Math.floor(got / total * 100); onProg(SDL.pct); }
          return pump();
        });
      }
      return pump();
    }).then(function (blob) {
      return caches.open(SURAH_CACHE).then(function (c) { return c.put(url, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } })); }).then(function () {
        var l = sdlList().filter(function (x) { return trackKey(x.t) !== trackKey(t); });
        l.unshift({ t: t, bytes: blob.size, at: today() }); sdlSave(l); SDL.key = null;
      });
    }, function (e) { SDL.key = null; throw e; });
  }
  function deleteSurahDl(t) {
    return caches.open(SURAH_CACHE).then(function (c) { return c.delete(trackUrl(t)); }).then(function () {
      sdlSave(sdlList().filter(function (x) { return trackKey(x.t) !== trackKey(t); }));
    });
  }
  function dlButton(t) {
    var k = trackKey(t);
    if (SDL.key === k) return '<button class="iconbtn sm" data-dl="' + esc(k) + '" aria-label="Téléchargement en cours" style="font-size:10px;font-weight:700;color:var(--gold)">' + SDL.pct + '%</button>';
    if (isDl(t)) return '<button class="iconbtn sm" data-undl="' + esc(k) + '" aria-label="Téléchargé (toucher pour supprimer)" style="color:var(--green)">' + ic('check', 15) + '</button>';
    return '<button class="iconbtn sm" data-dl="' + esc(k) + '" aria-label="Télécharger">' + ic('down', 15) + '</button>';
  }
  // branche les boutons ▶ / + / ⬇ d'une liste de pistes (tracks = tableau, index dans data-i)
  function bindTracks(tracks, title, rerender) {
    bind('[data-tp]', 'click', function (el) { spPlay(tracks, +el.dataset.tp, { title: title }); });
    bind('[data-add]', 'click', function (el) { pickPlaylist(tracks[+el.dataset.add]); });
    bind('[data-dl]', 'click', function (el) {
      var t = tracks.filter(function (x) { return trackKey(x) === el.dataset.dl; })[0]; if (!t || SDL.key) return;
      el.textContent = '0%';
      downloadSurah(t, function (p) { el.textContent = p + '%'; }).then(function () { toast('Téléchargé : ' + Q.surahName(t.s)); rerender(); })
        .catch(function (e) { showError('Téléchargement', e); rerender(); });
    });
    bind('[data-undl]', 'click', function (el) {
      var t = tracks.filter(function (x) { return trackKey(x) === el.dataset.undl; })[0]; if (!t) return;
      if (!confirm('Supprimer ' + Q.surahName(t.s) + ' (' + t.rn + ') de l\'appareil ?')) return;
      deleteSurahDl(t).then(rerender).catch(function (e) { showError('Suppression', e); });
    });
  }
  function trackRow(t, i, extra) {
    var playing = SP.active && trackKey(SP.q[SP.idx]) === trackKey(t);
    var pos = LS().pos[trackKey(t)];
    return '<div class="card row track' + (playing ? ' active' : '') + '" style="padding:8px 10px 8px 12px;gap:10px">' +
      '<button class="tmain" data-tp="' + i + '"><span class="tnum">' + t.s + '</span><span style="min-width:0;flex:1"><b>' + esc(Q.surahName(t.s)) + '</b>' +
      '<span class="muted xs">' + esc(t.rn) + ' · ' + Q.surahLen(t.s) + ' v.' + (pos ? ' · reprise ' + fmtT(pos) : '') + '</span></span>' +
      '<span class="ar-name" style="font-size:19px">' + esc(Q.surahAr(t.s)) + '</span></button>' +
      (extra || '') + '<button class="iconbtn sm" data-add="' + i + '" aria-label="Ajouter à une playlist">' + ic('plus', 15) + '</button>' + dlButton(t) + '</div>';
  }
  function pickPlaylist(t) {
    var l = LS(), old = document.getElementById('sheet'); if (old) old.remove();
    var sh = document.createElement('div'); sh.id = 'sheet';
    sh.innerHTML = '<div class="sheet-in"><div class="row between"><h2>Ajouter « ' + esc(Q.surahName(t.s)) + ' » à…</h2><button class="iconbtn sm" data-x="1" aria-label="Fermer">' + ic('x', 15) + '</button></div>' +
      l.playlists.map(function (p, i) { return '<button class="btn ghost block" data-pl="' + i + '" style="justify-content:flex-start">' + esc(p.name) + ' <span class="muted small">· ' + p.items.length + '</span></button>'; }).join('') +
      '<button class="btn block" data-new="1">' + ic('plus', 16) + ' Nouvelle playlist</button></div>';
    document.body.appendChild(sh);
    sh.addEventListener('click', safe('Playlist', function (e) {
      if (e.target === sh || e.target.closest('[data-x]')) { sh.remove(); return; }
      var b = e.target.closest('[data-pl],[data-new]'); if (!b) return;
      var p;
      if (b.dataset.new) {
        var name = prompt('Nom de la playlist :', 'Ma playlist'); if (!name) return;
        p = { id: 'p' + Date.now(), name: name.trim().slice(0, 40), items: [] }; l.playlists.push(p);
      } else p = l.playlists[+b.dataset.pl];
      p.items.push(t); Store.save(); sh.remove(); toast('Ajouté à « ' + p.name + ' »');
    }));
  }
  function listenTabs() { return ''; }

  function viewListenHome() {
    var l = LS();
    var draw = function () {
      var h = '<div class="page">' + listenTabs() + '<h1>Écouter le Coran</h1>' +
        hint('listen', 'Touche un <b>récitateur</b>, puis « Tout lire » ou une sourate. Le lecteur reste en bas de l\'écran pendant que tu navigues ; touche-le pour l\'agrandir.');
      if (l.last) {
        var lt = l.last, lp = l.pos[trackKey(lt)];
        h += '<button class="card link alt" id="resume" style="text-align:left;width:100%">' + coverImg({ id: lt.r }, 48, 'rc-thumb') +
          '<div style="flex:1;min-width:0"><div class="muted small">' + (lp ? 'Reprendre à ' + fmtT(lp) : 'Réécouter') + '</div><div style="font-weight:600;margin-top:2px">' + esc(Q.surahName(lt.s)) + ' · ' + esc(lt.rn) + '</div></div>' +
          '<div class="ar-name" style="font-size:22px">' + esc(Q.surahAr(lt.s)) + '</div></button>';
      }
      h += '<div class="row between"><h2>Récitateurs favoris</h2><a href="#/listen/reciters" class="small">Tous les récitateurs ›</a></div><div class="rc-grid">' +
        l.fav.map(function (id) {
          var r = rcById(id), name = r ? r.name : (NICE[id] || 'Récitateur ' + id);
          return '<a class="rc-card" href="#/listen/r/' + id + '">' + coverImg({ id: id }, 96, 'rc-cover') + '<b>' + esc(name) + '</b></a>';
        }).join('') + '</div>';
      h += '<div class="row between"><h2>Mes playlists</h2><button class="btn sm ghost" id="newPl">' + ic('plus', 15) + ' Nouvelle</button></div>';
      if (!l.playlists.length) h += '<div class="muted small">Crée une playlist, puis ajoute des sourates avec le bouton + depuis la page d\'un récitateur.</div>';
      l.playlists.forEach(function (p) {
        h += '<a class="card row" href="#/listen/p/' + p.id + '" style="text-decoration:none;color:inherit;padding:10px 14px"><div class="icon-box" style="background:var(--line)">' + ic('list', 20, 'var(--gold)') + '</div>' +
          '<div style="flex:1"><b style="font-size:14px">' + esc(p.name) + '</b><div class="muted xs">' + p.items.length + ' sourate' + (p.items.length > 1 ? 's' : '') + '</div></div>' + ic('next', 16, 'var(--muted)') + '</a>';
      });
      var dl = sdlList();
      if (dl.length) {
        var tot = dl.reduce(function (a, x) { return a + (x.bytes || 0); }, 0);
        h += '<div class="row between"><h2>Téléchargées</h2><span class="muted small">' + fmtMB(tot) + '</span></div><div class="col" style="gap:6px" id="dlRows">' +
          dl.map(function (x, i) { return trackRow(x.t, i); }).join('') + '</div>';
      }
      if (l.recent.length) h += '<h2>Écoutées récemment</h2><div class="col" style="gap:6px" id="recRows">' + l.recent.slice(0, 6).map(function (t, i) { return trackRow(t, 'r' + i); }).join('') + '</div>';
      h += '<a class="btn ghost block" href="#/listen/portions">' + ic('down', 16) + ' Télécharger des versets pour apprendre sans internet</a>' +
        '<div class="muted xs" style="text-align:center">Sourates complètes : mp3quran.net · Une sourate = un fichier, donc aucune coupure.</div></div>';
      mount(h, 'listen');
      bind('[data-go]', 'click', function (el) { location.hash = el.dataset.go; });
      bind('#resume', 'click', function () { spPlay([l.last], 0, { resume: true }); });
      bind('#newPl', 'click', function () {
        var name = prompt('Nom de la playlist :', 'Ma playlist'); if (!name) return;
        var p = { id: 'p' + Date.now(), name: name.trim().slice(0, 40), items: [] }; l.playlists.push(p); Store.save(); location.hash = '#/listen/p/' + p.id;
      });
      var dlT = sdlList().map(function (x) { return x.t; });
      // les deux listes ont leurs propres index : on branche chacune sur son tableau
      var recT = l.recent.slice(0, 6);
      $app.querySelectorAll('#recRows [data-tp]').forEach(function (b) { b.dataset.tp = b.dataset.tp.replace('r', ''); b.dataset.list = 'rec'; });
      $app.querySelectorAll('#recRows [data-add]').forEach(function (b) { b.dataset.add = b.dataset.add.replace('r', ''); b.dataset.list = 'rec'; });
      bind('[data-tp]', 'click', function (el) { var arr = el.dataset.list === 'rec' ? recT : dlT; spPlay(arr, +el.dataset.tp, { title: el.dataset.list === 'rec' ? 'Récents' : 'Téléchargées', resume: true }); });
      bind('[data-add]', 'click', function (el) { var arr = el.dataset.list === 'rec' ? recT : dlT; pickPlaylist(arr[+el.dataset.add]); });
      var all = dlT.concat(recT);
      bind('[data-dl]', 'click', function (el) {
        var t = all.filter(function (x) { return trackKey(x) === el.dataset.dl; })[0]; if (!t || SDL.key) return;
        downloadSurah(t, function (p) { el.textContent = p + '%'; }).then(function () { toast('Téléchargé'); draw(); }).catch(function (e) { showError('Téléchargement', e); draw(); });
      });
      bind('[data-undl]', 'click', function (el) {
        var t = all.filter(function (x) { return trackKey(x) === el.dataset.undl; })[0]; if (!t) return;
        if (!confirm('Supprimer ' + Q.surahName(t.s) + ' (' + t.rn + ') de l\'appareil ?')) return;
        deleteSurahDl(t).then(draw).catch(function (e) { showError('Suppression', e); });
      });
    };
    draw();
    if (!RC) loadReciters().then(function () { if (A.view === 'listen') draw(); }).catch(function (e) { showError('Récitateurs (connexion ?)', e); });
  }

  function viewReciters() {
    mount('<div class="page"><div class="row"><a href="#/listen" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a><h1 style="font-size:21px">Récitateurs</h1></div><div class="empty">Chargement de la liste…</div></div>', 'listen');
    loadReciters().then(function (list) {
      if (A.view !== 'reciters') return;
      var l = LS();
      var h = '<div class="page"><div class="row"><a href="#/listen" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a><h1 style="font-size:21px">Récitateurs <span class="muted" style="font-size:14px">(' + list.length + ')</span></h1></div>' +
        '<input type="text" id="rcSearch" placeholder="Chercher (ex. Abkar, Maher, القطامي)…">' +
        (RIW_RE[RIW()] ? '<label class="check"><input type="checkbox" id="rcRiw"' + (A.rcAll ? '' : ' checked') + '>Seulement ceux qui récitent en ' + RIW_NAME[RIW()] + '</label>' : '') +
        '<div class="col" style="gap:6px" id="rcList">' +
        list.filter(function (r) { return A.rcAll || !RIW_RE[RIW()] || r.moshaf.some(function (m) { return RIW_RE[RIW()].test(m.name); }); }).map(function (r) {
          var fav = l.fav.indexOf(r.id) >= 0, m = defMoshaf(r);
          return '<div class="card row" data-q="' + esc((r.name + ' ' + r.ar).toLowerCase()) + '" style="padding:8px 10px;gap:10px">' +
            '<a href="#/listen/r/' + r.id + '" class="row" style="flex:1;min-width:0;text-decoration:none;color:inherit;gap:10px">' + coverImg(r, 44, 'rc-thumb') +
            '<span style="min-width:0"><b style="font-size:14px;display:block">' + esc(r.name) + '</b><span class="muted xs">' + esc(r.ar) + ' · ' + m.list.length + ' sourates</span></span></a>' +
            '<button class="iconbtn sm" data-fav="' + r.id + '" aria-label="' + (fav ? 'Retirer des favoris' : 'Ajouter aux favoris') + '" style="color:' + (fav ? 'var(--gold)' : 'var(--muted)') + '">' + ic(fav ? 'heartf' : 'heart', 16) + '</button></div>';
        }).join('') + '</div></div>';
      mount(h, 'listen');
      bind('#rcRiw', 'change', function (el) { A.rcAll = !el.checked; viewReciters(); });
      bind('#rcSearch', 'input', function (el) {
        var q = el.value.trim().toLowerCase();
        $app.querySelectorAll('#rcList [data-q]').forEach(function (c) { c.style.display = !q || c.dataset.q.indexOf(q) >= 0 ? '' : 'none'; });
      });
      bind('[data-fav]', 'click', function (el) {
        var id = +el.dataset.fav, i = l.fav.indexOf(id);
        if (i >= 0) l.fav.splice(i, 1); else l.fav.push(id);
        Store.save(); var on = i < 0;
        el.style.color = on ? 'var(--gold)' : 'var(--muted)'; el.innerHTML = ic(on ? 'heartf' : 'heart', 16); toast(on ? 'Ajouté aux favoris' : 'Retiré des favoris');
      });
    }).catch(function (e) { showError('Récitateurs (connexion ?)', e); });
  }

  function viewReciter(rid) {
    mount('<div class="page"><div class="row"><a href="#/listen" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a></div><div class="empty">Chargement…</div></div>', 'listen');
    loadReciters().then(function () {
      if (A.view !== 'r:' + rid) return;
      var r = rcById(rid); if (!r) { showError('Récitateur', { message: 'Introuvable (id ' + rid + ')' }); return; }
      var draw = function () {
        var m = moshafFor(r), l = LS(), fav = l.fav.indexOf(r.id) >= 0;
        var tracks = m.list.slice().sort(function (a, b) { return a - b; }).map(function (s) { return mkTrack(r, m, s); });
        var h = '<div class="page"><div class="row"><a href="#/listen" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a></div>' +
          '<div class="col" style="align-items:center;gap:8px;text-align:center">' + coverImg(r, 180, 'rc-hero') + '<h1>' + esc(r.name) + '</h1>' +
          (r.ar ? '<div class="ar-name" style="font-size:22px">' + esc(r.ar) + '</div>' : '') + '<div class="muted small">' + tracks.length + ' sourates</div></div>' +
          (r.moshaf.length > 1 ? '<label class="field">Récitation<select id="msh">' + r.moshaf.map(function (x) { return '<option value="' + x.id + '"' + (x.id === m.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.list.length + ')</option>'; }).join('') + '</select></label>' : '') +
          '<div class="row"><button class="btn" id="playAllR" style="flex:1">' + ic('play', 16) + ' Tout lire</button><button class="btn ghost" id="shuf" style="flex:1">' + ic('shuffle', 16) + ' Aléatoire</button>' +
          '<button class="iconbtn" id="favR" aria-label="Favori" style="color:' + (fav ? 'var(--gold)' : 'var(--muted)') + '">' + ic(fav ? 'heartf' : 'heart', 18) + '</button></div>' +
          hint('reciter', 'Touche une sourate pour l\'écouter. ' + ic('plus', 13) + ' l\'ajoute à une playlist, ' + ic('down', 13) + ' la télécharge pour l\'écouter sans internet.') +
          '<input type="text" id="sSearch" placeholder="Chercher une sourate…"><div class="col" style="gap:6px" id="tList">' +
          tracks.map(function (t, i) { return trackRow(t, i).replace('class="card row track', 'data-q="' + esc((t.s + ' ' + Q.surahName(t.s)).toLowerCase()) + '" class="card row track'); }).join('') + '</div></div>';
        mount(h, 'listen');
        var title = r.name;
        bindTracks(tracks, title, draw);
        bind('#playAllR', 'click', function () { spPlay(tracks, 0, { title: title }); });
        bind('#shuf', 'click', function () { spPlay(tracks, 0, { title: title + ' (aléatoire)', shuffle: true }); });
        bind('#msh', 'change', function (el) { A.moshaf = A.moshaf || {}; A.moshaf[r.id] = +el.value; draw(); });
        bind('#favR', 'click', function () { var i = l.fav.indexOf(r.id); if (i >= 0) l.fav.splice(i, 1); else l.fav.push(r.id); Store.save(); draw(); });
        bind('#sSearch', 'input', function (el) {
          var q = el.value.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
          $app.querySelectorAll('#tList [data-q]').forEach(function (c) { c.style.display = !q || c.dataset.q.replace(/[^a-z0-9 ]/g, '').indexOf(q) >= 0 ? '' : 'none'; });
        });
      };
      draw();
    }).catch(function (e) { showError('Récitateurs (connexion ?)', e); });
  }

  function viewPlaylist(pid) {
    var l = LS(), p = l.playlists.filter(function (x) { return x.id === pid; })[0];
    if (!p) { location.hash = '#/listen'; return; }
    var draw = function () {
      var h = '<div class="page"><div class="row"><a href="#/listen" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a>' +
        '<h1 style="font-size:21px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis">' + esc(p.name) + '</h1><button class="iconbtn sm" id="plRen" aria-label="Renommer">' + ic('edit', 15) + '</button></div>' +
        '<div class="muted small">' + p.items.length + ' sourate' + (p.items.length > 1 ? 's' : '') + '</div>' +
        '<div class="row"><button class="btn" id="plPlay" style="flex:1"' + (p.items.length ? '' : ' disabled') + '>' + ic('play', 16) + ' Lire</button><button class="btn ghost" id="plShuf" style="flex:1"' + (p.items.length ? '' : ' disabled') + '>' + ic('shuffle', 16) + ' Aléatoire</button></div>';
      if (!p.items.length) h += '<div class="empty">Playlist vide.<br>Va sur un récitateur et appuie sur + à côté d\'une sourate.<br><a href="#/listen/reciters">Voir les récitateurs</a></div>';
      h += '<div class="col" style="gap:6px">' + p.items.map(function (t, i) {
        return trackRow(t, i, '<button class="iconbtn sm" data-up="' + i + '" aria-label="Monter"' + (i ? '' : ' disabled') + '>' + ic('up', 14) + '</button>' +
          '<button class="iconbtn sm" data-rm="' + i + '" aria-label="Retirer">' + ic('x', 14) + '</button>').replace('<button class="iconbtn sm" data-add="' + i + '" aria-label="Ajouter à une playlist">' + ic('plus', 15) + '</button>', '');
      }).join('') + '</div><button class="btn ghost block" id="plDel" style="color:var(--red-t)">Supprimer la playlist</button></div>';
      mount(h, 'listen');
      bindTracks(p.items, p.name, draw);
      bind('#plPlay', 'click', function () { spPlay(p.items, 0, { title: p.name }); });
      bind('#plShuf', 'click', function () { spPlay(p.items, 0, { title: p.name, shuffle: true }); });
      bind('[data-up]', 'click', function (el) { var i = +el.dataset.up; if (!i) return; var z = p.items[i]; p.items[i] = p.items[i - 1]; p.items[i - 1] = z; Store.save(); draw(); });
      bind('[data-rm]', 'click', function (el) { p.items.splice(+el.dataset.rm, 1); Store.save(); draw(); });
      bind('#plRen', 'click', function () { var n = prompt('Nouveau nom :', p.name); if (n) { p.name = n.trim().slice(0, 40); Store.save(); draw(); } });
      bind('#plDel', 'click', function () { if (!confirm('Supprimer la playlist « ' + p.name + ' » ?')) return; l.playlists = l.playlists.filter(function (x) { return x !== p; }); Store.save(); location.hash = '#/listen'; });
    };
    draw();
  }

  function viewNow() {
    if (!SP.active) {
      mount('<div class="page"><div class="row"><a href="#/listen" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a></div><div class="empty">Rien en cours de lecture.<br><a href="#/listen">Choisir une sourate</a></div></div>', 'listen');
      return;
    }
    var t = SP.q[SP.idx], rep = { off: 'Répéter', all: 'Tout', one: 'Une' }[SP.repeat], rate = S().rate || 1;
    var nx = SP.q[SP.idx + 1] || (SP.repeat === 'all' && SP.q.length > 1 ? SP.q[0] : null), pv = SP.q[SP.idx - 1];
    var h = '<div class="player" id="player"><img class="pl-bg" id="plBg" alt="" src="icon-512.png"><div class="pl-shade"></div>' +
      '<div class="pl-in">' +
      '<div class="pl-top"><button class="pl-ib" id="npClose" aria-label="Réduire le lecteur">' + ic('chev', 28) + '</button>' +
      '<div class="pl-ctx"><span>En lecture</span><b>' + esc(SP.title || t.rn) + '</b></div>' +
      '<button class="pl-ib" id="npAdd" aria-label="Ajouter à une playlist">' + ic('plus', 22) + '</button></div>' +
      '<div class="pl-stage" id="plStage"><div class="pl-art" id="plArt"><img id="npArt" alt="" src="icon-512.png"></div>' +
      '<div class="pl-peek l">' + (pv ? '‹ ' + esc(Q.surahName(pv.s)) : '') + '</div><div class="pl-peek r">' + (nx ? esc(Q.surahName(nx.s)) + ' ›' : '') + '</div></div>' +
      '<div class="pl-meta"><div style="min-width:0;flex:1"><div class="pl-title" id="npTitle" data-k="' + SP.idx + '">' + esc(Q.surahName(t.s)) + '</div>' +
      '<div class="pl-sub">' + esc(t.rn) + ' · ' + Q.surahLen(t.s) + ' versets</div></div><div class="pl-ar">' + esc(Q.surahAr(t.s)) + '</div></div>' +
      '<div class="pl-seek"><input type="range" id="npSeek" class="seek" min="0" max="0" value="0" aria-label="Position">' +
      '<div class="row between"><span id="npCur">0:00</span><span id="npDur">--:--</span></div></div>' +
      '<div class="pl-ctrl">' +
      '<button class="pl-ib" id="npBack" aria-label="Reculer de 10 secondes"><span class="skip">−10</span></button>' +
      '<button class="pl-ib big" id="npPrev" aria-label="Sourate précédente">' + ic('back', 30) + '</button>' +
      '<button class="pl-play" id="npPlay" aria-label="Lecture / pause">' + ic(SP.el.paused ? 'play' : 'pause', 32) + '</button>' +
      '<button class="pl-ib big" id="npNext" aria-label="Sourate suivante">' + ic('next', 30) + '</button>' +
      '<button class="pl-ib" id="npFwd" aria-label="Avancer de 10 secondes"><span class="skip">+10</span></button></div>' +
      '<div class="pl-tools">' +
      '<button id="npSleep" class="' + (SLEEP.end || SLEEP.track ? 'on' : '') + '">' + ic('moon', 20) + '<span data-sleep-lbl>' + (sleepLabel() || 'Veille') + '</span></button>' +
      '<button id="npRate" class="' + (rate !== 1 ? 'on' : '') + '">' + ic('gauge', 20) + '<span>' + String(rate).replace('.', ',') + '×</span></button>' +
      '<button id="npRep" class="' + (SP.repeat !== 'off' ? 'on' : '') + '">' + ic('review', 20) + '<span>' + rep + '</span></button>' +
      '<button id="npText">' + ic('book', 20) + '<span>Texte</span></button>' +
      (SP.q.length > 1 ? '<button id="npQueue">' + ic('list', 20) + '<span>' + (SP.idx + 1) + '/' + SP.q.length + '</span></button>' : '') + '</div>' +
      (localStorage.getItem('hifz:swipeTip') ? '' : '<div class="pl-tip">Glisse l\'image vers la droite → sourate suivante, vers la gauche ← précédente, vers le bas pour réduire.</div>') +
      '</div></div>';
    mount(h, null);
    document.body.classList.add('np-open');
    renderMini(); spTick();
    makeArt(t.s, Q.surahName(t.s), trackRec(t)).then(function (u) {
      var im = document.getElementById('npArt'), bg = document.getElementById('plBg'); if (im) im.src = u; if (bg) bg.src = u;
    }).catch(function () {});
    var sk = document.getElementById('npSeek');
    sk.addEventListener('input', function () { sk.dataset.drag = '1'; document.getElementById('npCur').textContent = fmtT(+sk.value); spSeekFill(); });
    sk.addEventListener('change', function () { delete sk.dataset.drag; SP.el.currentTime = +sk.value; });
    var close = function () { history.length > 1 ? history.back() : (location.hash = '#/listen'); };
    bind('#npClose', 'click', close);
    bind('#npPlay', 'click', spToggle);
    bind('#npPrev', 'click', function () { spNext(-1); });
    bind('#npNext', 'click', function () { spNext(1); });
    bind('#npBack', 'click', function () { SP.el.currentTime = Math.max(0, SP.el.currentTime - 10); });
    bind('#npFwd', 'click', function () { SP.el.currentTime = Math.min(SP.el.duration || 0, SP.el.currentTime + 10); });
    bind('#npRep', 'click', function () { SP.repeat = { off: 'all', all: 'one', one: 'off' }[SP.repeat]; viewNow(); toast({ off: 'Répétition coupée', all: 'Répéter toute la liste', one: 'Répéter cette sourate' }[SP.repeat]); });
    bind('#npRate', 'click', function () {
      var rates = [0.75, 1, 1.25, 1.5], r = rates[(rates.indexOf(S().rate || 1) + 1) % rates.length];
      S().rate = r; Store.save(); SP.el.playbackRate = SP.el.defaultPlaybackRate = r; P.els.forEach(function (e) { e.playbackRate = e.defaultPlaybackRate = r; }); viewNow();
    });
    bind('#npSleep', 'click', sleepSheet);
    bind('#npText', 'click', function () { location.hash = '#/read/' + t.s + '/1'; });
    bind('#npAdd', 'click', function () { pickPlaylist(SP.q[SP.idx]); });
    bind('#npQueue', 'click', queueSheet);
    // gestes : droite = suivante, gauche = précédente, bas = réduire
    var stage = document.getElementById('plStage'), art = document.getElementById('plArt'), x0 = null, y0 = 0, dx = 0, dy = 0, axis = null;
    var reset = function () { art.style.transition = 'transform .25s ease, opacity .25s'; art.style.transform = ''; art.style.opacity = ''; };
    stage.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = dy = 0; axis = null; art.style.transition = 'none'; }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      if (x0 === null) return; dx = e.touches[0].clientX - x0; dy = e.touches[0].clientY - y0;
      if (!axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (axis === 'x') { art.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 40 + 'deg)'; art.style.opacity = 1 - Math.min(.5, Math.abs(dx) / 600); }
      else if (axis === 'y' && dy > 0) art.style.transform = 'translateY(' + dy * .6 + 'px) scale(' + (1 - Math.min(.15, dy / 2000)) + ')';
    }, { passive: true });
    stage.addEventListener('touchend', function () {
      if (x0 === null) return; x0 = null;
      try { localStorage.setItem('hifz:swipeTip', '1'); } catch (e) {}
      if (axis === 'x' && Math.abs(dx) > 70) {
        var d = dx > 0 ? 1 : -1;
        if ((d > 0 && !nx) || (d < 0 && !pv && SP.el.currentTime <= 5)) { reset(); toast(d > 0 ? 'C\'est la dernière sourate de la liste' : 'C\'est la première sourate'); return; }
        art.style.transition = 'transform .2s ease-in, opacity .2s'; art.style.transform = 'translateX(' + (d * 120) + '%) rotate(' + d * 8 + 'deg)'; art.style.opacity = 0;
        if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
        setTimeout(function () { spNext(d); if (A.view === 'now') viewNow(); }, 180);
      } else if (axis === 'y' && dy > 110) close();
      else reset();
    });
  }
  function queueSheet() {
    var ov = document.createElement('div'); ov.className = 'sheet-ov';
    ov.innerHTML = '<div class="sheet col" style="gap:8px;max-height:75vh;overflow:auto"><div class="row between"><b>À suivre</b><button class="iconbtn sm" data-x aria-label="Fermer">' + ic('x', 16) + '</button></div>' +
      SP.q.map(function (x, i) {
        return '<button class="card row qrow' + (i === SP.idx ? ' active' : '') + '" data-qi="' + i + '" style="padding:8px 12px;text-align:left;width:100%"><span class="tnum">' + (i + 1) + '</span><span style="flex:1;min-width:0"><b style="font-size:14px">' + esc(Q.surahName(x.s)) + '</b><span class="muted xs" style="display:block">' + esc(x.rn) + '</span></span>' + (i === SP.idx ? ic('pause', 14, 'var(--gold)') : '') + '</button>';
      }).join('') + '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', safe('À suivre', function (e) {
      if (e.target === ov || e.target.closest('[data-x]')) { ov.remove(); return; }
      var b = e.target.closest('[data-qi]'); if (!b) return;
      ov.remove(); spSavePos(); SP.idx = +b.dataset.qi; spLoad(true); viewNow();
    }));
    var act = ov.querySelector('.qrow.active'); if (act) act.scrollIntoView({ block: 'center' });
  }
  function spSeekFill() {
    var sk = document.getElementById('npSeek'); if (!sk) return;
    var p = sk.max > 0 ? (sk.value / sk.max * 100) : 0;
    sk.style.setProperty('--fill', p + '%');
  }

  // ---------- téléchargements hors-ligne ----------
  function dlList() { try { return JSON.parse(localStorage.getItem('hifz:downloads') || '[]'); } catch (e) { return []; } }
  function dlSave(l) { lsSet('hifz:downloads', JSON.stringify(l)); }
  var DL = { running: false, cancel: false };
  function downloadRange(s, from, to, rec, onProgress) {
    if (!window.caches) return Promise.reject(new Error('Ton navigateur ne permet pas le stockage hors-ligne'));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    DL.running = true; DL.cancel = false;
    var total = to - from + 1, done = 0, bytes = 0, a = from;
    return Q.fetchSurah(s, RIW()).catch(function () {}).then(function () { return caches.open(AUDIO_CACHE); }).then(function (cache) {
      function next() {
        if (DL.cancel) throw new Error('Téléchargement annulé');
        if (a > to) return;
        var url = Q.audioUrl(rec, s, a); a++;
        return cache.match(url).then(function (hit) {
          if (hit) return hit.clone().blob().then(function (b) { bytes += b.size; });
          return fetch(url).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status + ' sur ' + url);
            var c = r.clone(); return cache.put(url, r).then(function () { return c.blob(); }).then(function (b) { bytes += b.size; });
          });
        }).then(function () { done++; onProgress(done, total, bytes); return next(); });
      }
      return next();
    }).then(function () {
      DL.running = false;
      var l = dlList().filter(function (x) { return !(x.s === s && x.from === from && x.to === to && x.rec === rec); });
      l.unshift({ id: Date.now(), s: s, from: from, to: to, rec: rec, at: today(), bytes: bytes });
      dlSave(l);
    }, function (e) { DL.running = false; throw e; });
  }
  function deleteDownload(id) {
    var l = dlList(), item = l.filter(function (x) { return x.id === id; })[0];
    if (!item) return Promise.resolve();
    var rest = l.filter(function (x) { return x.id !== id; });
    var keep = {};
    rest.forEach(function (x) { for (var a = x.from; a <= x.to; a++) keep[Q.audioUrl(x.rec, x.s, a)] = 1; });
    return caches.open(AUDIO_CACHE).then(function (cache) {
      var ps = [];
      for (var a = item.from; a <= item.to; a++) { var u = Q.audioUrl(item.rec, item.s, a); if (!keep[u]) ps.push(cache.delete(u)); }
      return Promise.all(ps);
    }).then(function () { dlSave(rest); });
  }
  function fmtMB(b) { return (b / 1048576).toFixed(b > 104857600 ? 0 : 1).replace('.', ',') + ' Mo'; }
  function viewListen() {
    var l = dlList(), s0 = A.dlS || 67, len0 = Q.surahLen(s0);
    var h = '<div class="page"><div class="row"><a href="#/listen" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a><h1 style="font-size:20px">Portions verset par verset</h1></div>' +
      '<div class="card col"><h2>Télécharger pour écouter hors-ligne</h2>' +
      '<label class="field">Sourate<select id="dlS">' + (function () { var o = ''; for (var s = 1; s <= 114; s++) o += '<option value="' + s + '"' + (s === s0 ? ' selected' : '') + '>' + s + ' · ' + esc(Q.surahName(s)) + ' (' + Q.surahLen(s) + ' v.)</option>'; return o; })() + '</select></label>' +
      '<div class="row wrap" style="gap:8px"><span class="small muted">Versets</span><input class="mini" type="number" id="dlF" min="1" max="' + len0 + '" value="1"><span class="small muted">à</span><input class="mini" type="number" id="dlT" min="1" max="' + len0 + '" value="' + len0 + '"></div>' +
      '<label class="field">Récitateur<select id="dlR">' + Q.recitersFor(RIW()).map(function (x) { return '<option value="' + x.id + '"' + (x.id === S().reciter ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn" id="dlGo">Télécharger</button><div class="bar" id="dlBar" hidden><i style="width:0%"></i></div><div class="muted small" id="dlMsg"></div></div>' +
      '<div class="row between"><h2>Ma bibliothèque</h2><span class="muted small" id="dlUse"></span></div>';
    if (!l.length) h += '<div class="empty">Aucun téléchargement pour l\'instant.<br>Une fois téléchargée, une sourate s\'écoute sans internet, écran verrouillé compris.</div>';
    l.forEach(function (x) {
      var full = x.from === 1 && x.to === Q.surahLen(x.s);
      h += '<div class="card row" style="padding:10px 14px"><button class="iconbtn" data-play="' + x.id + '" aria-label="Écouter" style="background:var(--gold);color:var(--gold-ink);border:0">' + ic('play', 16) + '</button>' +
        '<div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">' + esc(Q.surahName(x.s)) + (full ? '' : ' · ' + x.from + '–' + x.to) + '</div>' +
        '<div class="muted xs">' + esc(reciterName(x.rec)) + ' · ' + (x.to - x.from + 1) + ' versets · ' + fmtMB(x.bytes) + '</div></div>' +
        '<button class="iconbtn sm" data-loop="' + x.id + '" aria-label="Écouter en boucle">' + ic('review', 15) + '</button>' +
        '<button class="iconbtn sm" data-del="' + x.id + '" aria-label="Supprimer">' + ic('x', 15) + '</button></div>';
    });
    h += '<div class="muted xs">Astuce : ↻ = en boucle. Le mini-lecteur reste en bas quand tu changes de page, et les boutons de l\'écran verrouillé marchent (pause, précédent, suivant).</div></div>';
    mount(h, 'listen');
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (e) {
      var el = document.getElementById('dlUse'); if (el) el.textContent = fmtMB(e.usage || 0) + ' utilisés';
    }).catch(function () {});
    bind('[data-go]', 'click', function (el) { location.hash = el.dataset.go; });
    bind('#dlS', 'change', function (el) {
      A.dlS = +el.value; var n = Q.surahLen(A.dlS);
      var f = document.getElementById('dlF'), t = document.getElementById('dlT'); f.max = t.max = n; f.value = 1; t.value = n;
    });
    bind('#dlGo', 'click', function (btn) {
      if (DL.running) { DL.cancel = true; return; }
      var s = +document.getElementById('dlS').value, n = Q.surahLen(s);
      var f = Math.max(1, Math.min(n, +document.getElementById('dlF').value || 1)), t = Math.max(1, Math.min(n, +document.getElementById('dlT').value || n));
      if (f > t) { var z = f; f = t; t = z; }
      var rec = document.getElementById('dlR').value, bar = document.getElementById('dlBar'), msg = document.getElementById('dlMsg');
      bar.hidden = false; btn.textContent = 'Annuler';
      downloadRange(s, f, t, rec, function (d, tot, by) {
        bar.firstChild.style.width = (d / tot * 100) + '%'; msg.textContent = d + ' / ' + tot + ' versets · ' + fmtMB(by);
      }).then(function () { toast('Téléchargé : ' + Q.surahName(s)); viewListen(); })
        .catch(function (e) { btn.textContent = 'Télécharger'; if (e.message === 'Téléchargement annulé') msg.textContent = 'Annulé (les versets déjà téléchargés sont gardés).'; else showError('Téléchargement', e); });
    });
    var playDl = function (id, loop) {
      var x = dlList().filter(function (y) { return y.id === id; })[0]; if (!x) return;
      var plan = simplePlan(x.from, x.to); plan.forEach(function (it) { it.rec = x.rec; });
      playPlan(x.s, plan, { loop: loop, onVerseEnd: markRead, title: 'Hifz · ' + Q.surahName(x.s) });
      toast(loop ? 'Lecture en boucle' : 'Lecture : ' + Q.surahName(x.s));
    };
    bind('[data-play]', 'click', function (el) { playDl(+el.dataset.play, false); });
    bind('[data-loop]', 'click', function (el) { playDl(+el.dataset.loop, true); });
    bind('[data-del]', 'click', function (el) {
      if (!confirm('Supprimer ce téléchargement de l\'appareil ?')) return;
      deleteDownload(+el.dataset.del).then(viewListen).catch(function (e) { showError('Suppression', e); });
    });
  }

  // ---------- panneau Affichage (partagé lecture + apprentissage) ----------
  function displayPanel() {
    var s = S();
    return '<details class="card" id="disp"><summary class="row between" style="cursor:pointer"><h2>Affichage</h2><span class="muted small" id="dRecName">' + esc(reciterName(s.reciter)) + ' ▾</span></summary>' +
      '<div class="col" style="margin-top:12px">' +
      '<label class="field">Récitateur<select id="dRec">' + Q.recitersFor(RIW()).map(function (x) { return '<option value="' + x.id + '"' + (x.id === s.reciter ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      (RIW() === 'hafs' ? '<div class="row wrap" style="gap:4px 14px"><label class="check"><input type="checkbox" id="dTr"' + (s.translit ? ' checked' : '') + '>Phonétique</label>' +
      '<label class="check"><input type="checkbox" id="dFr"' + (s.trans ? ' checked' : '') + '>Traduction</label></div>' +
      '<div class="muted xs">La phonétique est une simple aide : elle ne rend pas exactement les lettres arabes (ع ح ق ض…) ni le tajwid, et ne remplace pas l\'apprentissage avec un enseignant.</div>' :
      '<label class="check"><input type="checkbox" id="dFr"' + (s.trans ? ' checked' : '') + '>Traduction</label><div class="muted xs">Lecture ' + RIW_NAME[RIW()] + ' : pas de phonétique (elle suit la prononciation de Hafs).</div>') +
      (RIW() !== 'hafs' ? '' : '<label class="field">Style de phonétique<select id="dTrS"><option value="fr"' + (s.trStyle !== 'en' ? ' selected' : '') + '>Français (Qâlou soubhâna…)</option><option value="en"' + (s.trStyle === 'en' ? ' selected' : '') + '>Anglais (Qaaloo subhaana…)</option></select></label>') +
      (RIW() === 'hafs' ? '<label class="check"><input type="checkbox" id="dTj"' + (s.tajweed ? ' checked' : '') + '>Couleurs du tajwid</label>' + (s.tajweed ? tajLegend() : '') : '') +
      '<label class="check"><input type="checkbox" id="dSim"' + (s.similar !== false ? ' checked' : '') + '>Signaler les versets qui se ressemblent</label>' +
      '<label class="field"><span>Taille du texte arabe : <span id="dArV">' + s.arSize + '</span> px</span><input type="range" id="dAr" min="20" max="44" value="' + s.arSize + '"></label></div></details>';
  }
  function bindDisplay(rerender) {
    bind('#dRec', 'change', function (el) { changeReciter(el.value); document.getElementById('dRecName').textContent = reciterName(el.value) + ' ▾'; toast('Récitateur : ' + reciterName(el.value)); });
    bind('#dTr', 'change', function (el) { S().translit = el.checked; Store.save(); $app.querySelectorAll('.verse .tr').forEach(function (x) { x.hidden = !el.checked; }); });
    bind('#dFr', 'change', function (el) { S().trans = el.checked; Store.save(); $app.querySelectorAll('.verse .fr').forEach(function (x) { x.hidden = !el.checked; }); });
    bind('#dTrS', 'change', function (el) { S().trStyle = el.value; Store.save(); rerender(); });
    bind('#dTj', 'change', function (el) { S().tajweed = el.checked; Store.save(); route(); });
    bind('#dSim', 'change', function (el) { S().similar = el.checked; Store.save(); route(); });
    bind('#dAr', 'input', function (el) {
      S().arSize = +el.value; document.getElementById('dArV').textContent = el.value;
      $app.querySelectorAll('.verse .ar').forEach(function (x) { x.style.fontSize = el.value + 'px'; }); Store.save();
    });
  }
  function tajOn() { return RIW() === 'hafs' && S().tajweed; }
  function tajHtml(tx) {
    var out = '', re = /\[([a-z])(?::\d+)?\[([^\]]*)\]/g, m, last = 0;
    while ((m = re.exec(tx))) { out += esc(tx.slice(last, m.index)) + '<span class="tj-' + m[1] + '">' + esc(m[2]) + '</span>'; last = re.lastIndex; }
    return out + esc(tx.slice(last));
  }
  function arHtml(v) { return tajOn() && v.tj ? tajHtml(v.tj) : esc(v.ar); }
  // versets d'une sourate (+ tajwid si activé)
  function loadVerses(s) {
    return Q.fetchSurah(s, RIW()).then(function (vs) {
      if (!tajOn()) return vs;
      return Q.fetchTajweed(s).then(function (tj) {
        if (tj.length === vs.length) vs = vs.map(function (v, i) { var c = {}; for (var k in v) c[k] = v[k]; c.tj = tj[i]; return c; });
        return vs;
      }).catch(function (e) { showError('Tajwid', e); return vs; });
    });
  }
  var TJ_LEGEND = [['n', 'Madd 2'], ['p', 'Madd 2-4-6'], ['o', 'Madd 4-5'], ['m', 'Madd 6'], ['q', 'Qalqala'], ['g', 'Ghunna'], ['f', 'Ikhfa'], ['c', 'Ikhfa shafawi'], ['a', 'Idgham (ghunna)'], ['u', 'Idgham (sans)'], ['w', 'Idgham shafawi'], ['i', 'Iqlab'], ['h', 'Non prononcé']];
  function tajLegend() { return '<div class="tj-legend">' + TJ_LEGEND.map(function (x) { return '<span class="tj-' + x[0] + '">■ ' + x[1] + '</span>'; }).join('') + '</div>'; }
  function textBlock(v, masked) {
    return '<div class="ar' + (masked ? ' masked' : '') + '" style="font-size:' + S().arSize + 'px">' + arHtml(v) + '</div>' +
      (RIW() !== 'hafs' || !v.tr ? '' : '<div class="tr"' + (S().translit ? '' : ' hidden') + '>' + esc(S().trStyle === 'en' ? v.tr : Q.frTranslit(v.tr)) + '</div>') +
      '<div class="fr"' + (S().trans ? '' : ' hidden') + '>' + esc(v.fr) + '</div>';
  }
  function basmala(s) { return s !== 1 && s !== 9 ? '<div class="ar" style="text-align:center;font-size:' + (S().arSize - 2) + 'px;color:var(--gold)">' + (RIW() === 'hafs' ? 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' : 'بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ') + '</div>' : ''; }
  function credits() { return '<div class="muted xs" style="text-align:center">Lecture : ' + RIW_NAME[RIW()] + ' · Traduction : Muhammad Hamidullah (celle de Mawaqit) · Texte : ' + (RIW() === 'hafs' ? 'alquran.cloud' : 'quran-api (fawazahmed0)') + ' · Audio : everyayah.com</div>'; }
  function opts(list, val, fmt) { return list.map(function (n) { return '<option value="' + n + '"' + (n === val ? ' selected' : '') + '>' + fmt(n) + '</option>'; }).join(''); }

  // ---------- sourate : apprentissage (marquage + répétition) ----------
  function viewSurah(s, startA) {
    if (!(s >= 1 && s <= 114)) { location.hash = '#/map'; return; }
    var len = Q.surahLen(s), r = Q.surahRange(s);
    var first = Q.juzOf(r[0]), last = Q.juzOf(r[1]);
    var pf = Math.min(startA || 1, len), pt = Math.min(len, pf + 4);
    var h = '<div class="page' + (A.testMode ? ' hide-ar' : '') + '" id="spage">' +
      '<div class="row"><a href="#/map" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a>' +
      '<div style="flex:1;min-width:0"><div style="font-size:19px;font-weight:700">' + s + ' · ' + esc(Q.surahName(s)) + '</div>' +
      '<div class="muted small">' + len + ' versets · Juz ' + first + (last !== first ? '–' + last : '') + ' · ' + (Q.D.surahs[s - 1][4] === 'M' ? 'mecquoise' : 'médinoise') + '</div></div>' +
      '<div class="ar-name" style="font-size:28px">' + esc(Q.surahAr(s)) + '</div></div>' +
      '<div class="row wrap"><a class="btn sm ghost" href="#/read/' + s + '/' + (startA || 1) + '">' + ic('book', 16) + ' Mode lecture</a>' +
      '<label class="check" style="margin-left:auto"><input type="checkbox" id="tTest"' + (A.testMode ? ' checked' : '') + '>Me tester (cacher l\'arabe)</label></div>' +
      hint('surah', '<b>Pour apprendre :</b> choisis tes versets puis « Lancer la répétition ». Touche le <b>numéro</b> d\'un verset pour le marquer en cours ou mémorisé.') +
      displayPanel() +

      '<div class="card col" style="gap:10px"><div class="row between"><h2>Apprendre une portion</h2><button class="btn sm ghost" id="playAll" data-label="Écouter tout" data-tag="all:' + s + '"></button></div>' +
      '<div class="row wrap" style="gap:8px"><span class="small muted">Versets</span><input class="mini" type="number" id="pFrom" min="1" max="' + len + '" value="' + pf + '">' +
      '<span class="small muted">à</span><input class="mini" type="number" id="pTo" min="1" max="' + len + '" value="' + pt + '"></div>' +
      '<details class="fold"><summary>Réglages <span class="muted xs" id="repSum">(chaque verset ×' + S().repEach + ', portion ×' + S().repAll + ')</span></summary>' +
      '<div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px">' +
      '<label class="field">Chaque verset<select id="pEach">' + opts([1, 2, 3, 5, 7, 10, 20], S().repEach, function (n) { return '×' + n; }) + '</select></label>' +
      '<label class="field">La portion<select id="pAll">' + opts([1, 2, 3, 5, 10, 20], S().repAll, function (n) { return '×' + n; }) + '</select></label>' +
      '<label class="field">Pause<select id="pPause">' + opts([0, 1, 2, 3, 5], S().repPause, function (n) { return n + ' s'; }) + '</select></label></div>' +
      '<div class="muted xs" style="margin-top:6px">Ex. : versets 1 à 5, chaque verset ×3, la portion ×2 → 1,1,1,2,2,2…5,5,5 puis on recommence. Le bouton ↻ d\'un verset répète juste celui-là.</div></details>' +
      '<button class="btn" id="pGo" data-tag="rep:' + s + '"></button><div class="muted small" id="repStatus" aria-live="polite"></div></div>' +

      '<details class="card fold col" style="gap:10px"><summary><b>Marquer mes versets</b> <span class="muted small" id="ssum"></span></summary>' +
      '<div class="seg" id="brush">' + [[2, 'Mémorisé'], [1, 'En cours'], [0, 'Effacer']].map(function (b) { return '<button data-b="' + b[0] + '" class="' + (A.brush === b[0] ? 'on' : '') + '">' + b[1] + '</button>'; }).join('') + '</div>' +
      '<div class="grid" id="chips" style="grid-template-columns:repeat(9,minmax(0,1fr));gap:5px"></div>' +
      '<div class="row wrap" style="gap:8px"><span class="small muted">Plage du</span><input class="mini" type="number" id="rFrom" min="1" max="' + len + '" value="1">' +
      '<span class="small muted">au</span><input class="mini" type="number" id="rTo" min="1" max="' + len + '" value="' + len + '">' +
      '<button class="btn sm ghost" id="rApply">Appliquer</button></div>' +
      '<div class="muted xs">Choisis un état puis touche des numéros, ou applique-le à une plage. Tu peux aussi toucher le numéro d\'un verset dans le texte.</div></details>' +
      '<div id="verses" class="col"><div class="empty">Chargement du texte…</div></div></div>';
    mount(h, 'learn');
    updatePlayBtn();
    var VS = null;
    var renderChips = function () {
      var c = '', m = 0, k = 0;
      for (var a = 1; a <= len; a++) {
        var v = A.arr[r[0] + a - 1]; if (v === 2) m++; else if (v === 1) k++;
        c += '<button class="cell ' + (v === 2 ? 'full' : v === 1 ? 'part' : '') + '" data-a="' + a + '" style="height:34px">' + a + '</button>';
      }
      document.getElementById('chips').innerHTML = c;
      document.getElementById('ssum').textContent = m + ' mémorisés · ' + k + ' en cours';
      document.querySelectorAll('.verse .badge').forEach(function (b) { b.className = 'badge s' + A.arr[r[0] + (+b.dataset.a) - 1]; });
    };
    var readRange = function () {
      var f = Math.max(1, Math.min(len, +document.getElementById('pFrom').value || 1));
      var t = Math.max(1, Math.min(len, +document.getElementById('pTo').value || f));
      return [Math.min(f, t), Math.max(f, t)];
    };
    var launchRepeat = function () {
      var rg = readRange();
      S().repEach = +document.getElementById('pEach').value; S().repAll = +document.getElementById('pAll').value; S().repPause = +document.getElementById('pPause').value; Store.save();
      playPlan(s, repeatPlan(rg[0], rg[1], S().repEach, S().repAll), { pause: S().repPause, tag: 'rep:' + s });
    };
    var renderVerses = function () {
      if (!VS) return;
      var html = VS.map(function (v) {
        var st = A.arr[r[0] + v.a - 1];
        return '<div class="verse" id="v' + v.a + '"><div class="row between"><button class="badge s' + st + '" data-a="' + v.a + '" data-act="cycle" aria-label="Changer l\'état du verset ' + v.a + '">' + v.a + '</button>' +
          '<div class="row" style="gap:6px"><span class="muted xs">p. ' + v.page + '</span>' +
          '<button class="iconbtn sm" data-act="weak" data-a="' + v.a + '" aria-label="Signaler un point faible">' + ic('flag', 16) + '</button>' +
          '<button class="iconbtn sm" data-act="rep1" data-a="' + v.a + '" aria-label="Répéter ce verset">' + ic('review', 15) + '</button>' +
          '<button class="iconbtn sm" data-act="play1" data-a="' + v.a + '" aria-label="Écouter ce verset">' + ic('play', 14) + '</button></div></div>' +
          textBlock(v, A.testMode) + '</div>';
      }).join('');
      document.getElementById('verses').innerHTML = basmala(s) + html + credits();
      syncHighlight();
      if (S().similar !== false) addSimilar(s, r[0]);
    };
    renderChips();
    bindDisplay(renderVerses);
    document.getElementById('chips').addEventListener('click', safe('Marquage', function (e) {
      var b = e.target.closest('.cell'); if (!b) return;
      setStatus([r[0] + (+b.dataset.a) - 1], A.brush); renderChips();
    }));
    bind('#brush button', 'click', function (el) { A.brush = +el.dataset.b; $app.querySelectorAll('#brush button').forEach(function (x) { x.classList.toggle('on', x === el); }); });
    bind('#rApply', 'click', function () {
      var f = Math.max(1, Math.min(len, +document.getElementById('rFrom').value || 1)), t = Math.max(1, Math.min(len, +document.getElementById('rTo').value || len));
      var list = []; for (var a = Math.min(f, t); a <= Math.max(f, t); a++) list.push(r[0] + a - 1);
      setStatus(list, A.brush); renderChips(); toast('Versets ' + Math.min(f, t) + ' à ' + Math.max(f, t) + ' mis à jour');
    });
    bind('#tTest', 'change', function (el) {
      A.testMode = el.checked; document.getElementById('spage').classList.toggle('hide-ar', el.checked);
      $app.querySelectorAll('.verse .ar').forEach(function (x) { x.classList.toggle('masked', el.checked); });
    });
    bind('#playAll', 'click', function (el) { tagged(el, function () { playPlan(s, simplePlan(A.sel || startA || 1, len), { tag: 'all:' + s }); }); });
    bind('#pGo', 'click', function (el) { tagged(el, launchRepeat); });
    document.getElementById('verses').addEventListener('click', safe('Verset', function (e) {
      var ar = e.target.closest('.ar.masked'); if (ar) { ar.classList.remove('masked'); return; }
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = +b.dataset.a, gi = r[0] + a - 1;
      A.sel = a;
      if (b.dataset.act === 'play1') { if (P.playing && P.tag === 'v:' + s + ':' + a) stopAudio(); else playPlan(s, simplePlan(a, a), { tag: 'v:' + s + ':' + a }); }
      else if (b.dataset.act === 'rep1') { document.getElementById('pFrom').value = a; document.getElementById('pTo').value = a; launchRepeat(); }
      else if (b.dataset.act === 'cycle') { var nv = A.arr[gi] === 0 ? 1 : A.arr[gi] === 1 ? 2 : 0; setStatus([gi], nv); renderChips(); }
      else if (b.dataset.act === 'weak') {
        var note = prompt('Point faible sur ' + Q.surahName(s) + ' ' + a + ' (note facultative, ex. « confondu avec… ») :', '');
        if (note === null) return;
        var w = D().weak.filter(function (x) { return x.s === s && x.a === a; })[0];
        if (w) { w.n++; if (note) w.note = note.slice(0, 200); } else { D().weak.push({ s: s, a: a, note: (note || '').slice(0, 200), n: 1 }); if (D().weak.length > 500) D().weak.splice(0, D().weak.length - 500); }
        Store.save(); toast('Ajouté aux points faibles');
      }
    }));

    loadVerses(s).then(function (vs) {
      if (A.view !== 'surah:' + s) return;
      VS = vs; renderVerses(); renderChips();
      if (startA > 1) { var el = document.getElementById('v' + startA); if (el) el.scrollIntoView({ block: 'center' }); }
    }).catch(function (e) {
      showError('Chargement du texte', e);
      var box = document.getElementById('verses'); if (box) box.innerHTML = '<div class="empty">Texte indisponible (connexion ?). Le marquage et la répétition audio restent possibles au-dessus.</div>';
    });
  }

  // ajoute « ≈ N versets proches » sous chaque verset concerné
  function addSimilar(s, base) {
    Q.buildSimilar().then(function () {
      if (A.view !== 'surah:' + s) return;
      document.querySelectorAll('#verses .verse').forEach(function (el) {
        var a = +el.id.slice(1), list = Q.similarTo(base + a - 1);
        if (!list.length || el.querySelector('.simbox')) return;
        var known = list.filter(function (x) { return A.arr[x.g] === 2; }).length;
        var box = document.createElement('div'); box.className = 'simbox';
        box.innerHTML = '<button class="simchip' + (known ? ' warn' : '') + '">≈ ' + list.length + ' verset' + (list.length > 1 ? 's' : '') + ' proche' + (list.length > 1 ? 's' : '') + (known ? ' · dont ' + known + ' que tu connais' : '') + '</button><div class="simlist" hidden>' +
          list.map(function (x) {
            var sa2 = Q.sa(x.g), words = Q._all[x.g];
            return '<a href="#/s/' + sa2[0] + '/' + sa2[1] + '" class="simrow"><b>' + esc(Q.surahName(sa2[0])) + ' ' + sa2[0] + ':' + sa2[1] + '</b>' + (A.arr[x.g] === 2 ? ' <span class="simk">tu le connais</span>' : '') +
              '<span class="ar" style="font-size:18px;line-height:1.7;display:block">' + esc(words.slice(0, 14).join(' ')) + (words.length > 14 ? '…' : '') + '</span></a>';
          }).join('') + '<div class="muted xs">Versets qui partagent une même expression (calcul automatique) : attention aux confusions.</div></div>';
        box.querySelector('.simchip').onclick = function () { var l = box.querySelector('.simlist'); l.hidden = !l.hidden; };
        el.appendChild(box);
      });
    }).catch(function (e) { showError('Versets similaires (connexion ?)', e); });
  }

  // ---------- vue mushaf (page par page) ----------
  function viewMushaf(p) {
    p = Math.max(1, Math.min(604, p || 1));
    var r = Q.pageRange(p), surahs = Q.surahsInRange(r);
    var h = '<div class="page mushaf-page"><div class="row"><a href="#/read" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a>' +
      '<div style="flex:1;min-width:0;text-align:center"><b>' + surahs.map(function (s) { return esc(Q.surahName(s)); }).join(' · ') + '</b><div class="muted xs">Juz ' + Q.juzOf(r[0]) + ' · Hizb ' + Q.hizbOf(r[0]) + '</div></div>' +
      '<button class="iconbtn" id="mPlay" aria-label="Écouter la page">' + ic('play', 18) + '</button></div>' +
      '<div class="mushaf" id="mText"><div class="empty">Chargement de la page…</div></div>' +
      '<div class="row between"><button class="btn sm ghost" id="mNext"' + (p >= 604 ? ' disabled' : '') + '>' + ic('back', 16) + ' Page suivante</button>' +
      '<label class="row small muted" style="gap:6px">Page <input class="mini" type="number" id="mGo" min="1" max="604" value="' + p + '"></label>' +
      '<button class="btn sm ghost" id="mPrev"' + (p <= 1 ? ' disabled' : '') + '>Précédente ' + ic('next', 16) + '</button></div>' +
      '<div class="muted xs" style="text-align:center">Glisse vers la droite pour la page suivante (sens de lecture du mushaf). Touche un verset pour l\'écouter. Le texte suit le contenu exact des pages du mushaf de Médine, sans sa mise en lignes.</div></div>';
    mount(h, 'read');
    var rd = RD(); rd.lastPage = p; Store.save();
    var enter = Date.now();
    var go = function (n) {
      if (Date.now() - enter > 15000) for (var g = r[0]; g <= r[1]; g++) { var x = Q.sa(g); markRead(x[0], x[1]); } // page lue
      location.hash = '#/mushaf/' + n;
    };
    bind('#mNext', 'click', function () { if (p < 604) go(p + 1); });
    bind('#mPrev', 'click', function () { if (p > 1) go(p - 1); });
    bind('#mGo', 'change', function (el) { var n = Math.max(1, Math.min(604, +el.value || p)); if (n !== p) go(n); });
    var box = document.getElementById('mText'), x0 = null, y0 = null;
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx > 0 && p < 604) go(p + 1); else if (dx < 0 && p > 1) go(p - 1); }
    }, { passive: true });
    Promise.all(surahs.map(loadVerses)).then(function (lists) {
      if (A.view !== 'mushaf:' + p) return;
      var html = '';
      surahs.forEach(function (s, k) {
        var sr = Q.surahRange(s);
        lists[k].forEach(function (v) {
          var gi = sr[0] + v.a - 1; if (gi < r[0] || gi > r[1]) return;
          if (v.a === 1) html += '<div class="msurah"><span class="ar-name">سورة ' + esc(Q.surahAr(s)) + '</span><span class="muted xs">' + esc(Q.surahName(s)) + ' · ' + Q.surahLen(s) + ' versets</span></div>' +
            (s !== 1 && s !== 9 ? '<div class="mbasmala">' + (RIW() === 'hafs' ? 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' : 'بِسْمِ اِ۬للَّهِ اِ۬لرَّحْمَٰنِ اِ۬لرَّحِيمِ') + '</div>' : '');
          html += '<span class="mv" data-s="' + s + '" data-a="' + v.a + '">' + arHtml(v) + ' <span class="mnum">﴿' + Q.arDigits(v.a) + '﴾</span></span> ';
        });
      });
      box.innerHTML = '<div class="mtext" style="font-size:' + Math.max(20, S().arSize - 2) + 'px">' + html + '</div><div class="mfoot">' + Q.arDigits(p) + '</div>';
    }).catch(function (e) { showError('Page du mushaf', e); box.innerHTML = '<div class="empty">Page indisponible (connexion ?).</div>'; });
    box.addEventListener('click', safe('Mushaf', function (e) {
      var v = e.target.closest('.mv'); if (!v) return;
      box.querySelectorAll('.mv.on').forEach(function (x) { x.classList.remove('on'); }); v.classList.add('on');
      playPlan(+v.dataset.s, simplePlan(+v.dataset.a, +v.dataset.a), { onVerseEnd: markRead, tag: 'mv' });
    }));
    bind('#mPlay', 'click', function () {
      var plan = []; for (var g = r[0]; g <= r[1]; g++) { var x = Q.sa(g); plan.push({ s: x[0], a: x[1], info: Q.surahName(x[0]) + ' ' + x[1] }); }
      playPlan(plan[0].s, plan, { onVerseEnd: markRead, tag: 'mpage:' + p, title: 'Page ' + p });
    });
  }

  // ---------- statistiques et prévision ----------
  function viewStats() {
    var L = D().log, st = Q.stats(A.arr), t0 = today(), i;
    var days = []; for (i = 89; i >= 0; i--) days.push(addDays(t0, -i));
    var mem = new Array(90), cur = st.mem;
    for (i = 89; i >= 0; i--) { mem[i] = Math.max(0, cur); cur -= (L[days[i]] && L[days[i]].l) || 0; }
    var l28 = 0, r28 = 0, rd28 = 0;
    // lignes apprises (les anciens jours sans ce chiffre : 1 verset ≈ 1,45 ligne)
    for (i = 0; i < 28; i++) { var x = L[addDays(t0, -i)]; if (x) { l28 += x.ll != null ? x.ll : (x.l || 0) * 1.45; r28 += x.r || 0; rd28 += x.rd || 0; } }
    var rate = l28 / 28;
    var ds = Object.keys(L).sort(), best = 0, run = 0, prev = null;
    ds.forEach(function (d) { var a = L[d]; if (!a || !((a.l || 0) + (a.r || 0) + (a.rd || 0))) return; run = prev && addDays(prev, 1) === d ? run + 1 : 1; prev = d; if (run > best) best = run; });
    var totR = 0, totRd = 0; ds.forEach(function (d) { totR += L[d].r || 0; totRd += L[d].rd || 0; });
    var when = function (rem) {
      if (!rem) return 'terminé ✓';
      if (!rate) return 'pas encore de rythme (apprends quelques versets cette semaine)';
      rem = Math.max(0, rem);
      var n = Math.ceil(rem / rate), d = addDays(t0, n);
      return fmtDate(d, { day: 'numeric', month: 'long', year: 'numeric' }) + ' <span class="muted">(' + (n > 365 ? (n / 365).toFixed(1).replace('.', ',') + ' ans' : n + ' jours') + ')</span>';
    };
    // courbe 90 jours
    var W = 340, H = 130, mx = Math.max(1, Math.max.apply(null, mem)), mn = Math.min.apply(null, mem);
    if (mx === mn) mn = Math.max(0, mx - 1);
    var pts = mem.map(function (v, k) { return [k / 89 * (W - 10) + 5, H - 18 - (v - mn) / (mx - mn) * (H - 34)]; });
    var path = pts.map(function (q, k) { return (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    var area = path + ' L' + pts[89][0].toFixed(1) + ' ' + (H - 18) + ' L' + pts[0][0].toFixed(1) + ' ' + (H - 18) + ' Z';
    var chart = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="Versets mémorisés sur 90 jours">' +
      '<path d="' + area + '" style="fill:var(--gold-soft)"/><path d="' + path + '" style="fill:none;stroke:var(--gold);stroke-width:2.5;stroke-linejoin:round"/>' +
      '<text x="5" y="12" style="fill:var(--muted);font-size:10px">' + mx + '</text><text x="5" y="' + (H - 4) + '" style="fill:var(--muted);font-size:10px">' + esc(fmtDate(days[0], { day: 'numeric', month: 'short' })) + '</text>' +
      '<text x="' + (W - 5) + '" y="' + (H - 4) + '" text-anchor="end" style="fill:var(--muted);font-size:10px">aujourd\'hui</text></svg>';
    var bars = function (key, color, label) {
      var vals = []; for (var k = 29; k >= 0; k--) { var y = L[addDays(t0, -k)]; vals.push((y && y[key]) || 0); }
      var m2 = Math.max(1, Math.max.apply(null, vals)), bw = 340 / 30;
      return '<div class="col" style="gap:4px"><div class="row between small"><span>' + label + '</span><span class="muted">' + vals.reduce(function (a, b) { return a + b; }, 0) + ' sur 30 j</span></div>' +
        '<svg viewBox="0 0 340 50" class="chart sm" aria-hidden="true">' + vals.map(function (v, k) { var hh = v / m2 * 46; return '<rect x="' + (k * bw + 1).toFixed(1) + '" y="' + (48 - hh).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + Math.max(v ? 2 : 0, hh).toFixed(1) + '" rx="2" style="fill:' + color + '"/>'; }).join('') + '</svg></div>';
    };
    if (!st.mem && !st.cours && !ds.length) {
      mount('<div class="page">' + learnTabs('stats') + '<h1>Statistiques</h1><div class="card col" style="gap:10px;text-align:center;align-items:center;padding:22px"><div class="tour-ic" style="width:64px;height:64px">' + ic('gauge', 30, 'var(--gold)') + '</div><b>Pas encore de statistiques</b>' +
        '<div class="muted small" style="line-height:1.55">Tes courbes et la date à laquelle tu finiras ton objectif apparaîtront dès que tu auras noté ou appris tes premiers versets.</div><a class="btn" href="#/map">Indiquer ce que je connais</a></div></div>', 'learn');
      return;
    }
    var h = '<div class="page">' + learnTabs('stats') + '<h1>Statistiques</h1>' +
      '<div class="stats3"><div class="stat"><span class="muted xs">Mémorisés</span><b>' + st.mem + '<span class="muted" style="font-size:12px"> v.</span></b></div>' +
      '<div class="stat"><span class="muted xs">Rythme (28 j)</span><b>' + (rate >= 10 ? Math.round(rate) : rate.toFixed(1).replace('.', ',')) + '<span class="muted" style="font-size:12px"> lignes/j</span></b></div>' +
      '<div class="stat"><span class="muted xs">Meilleure série</span><b>' + best + '<span class="muted" style="font-size:12px"> j</span></b></div></div>' +
      '<div class="card col"><h2>Progression · 90 jours</h2>' + chart + '<div class="muted xs">Les sourates marquées d\'un coup (ce que tu connaissais déjà) comptent dans le point de départ.</div></div>' +
      '<div class="card col"><h2>À ce rythme…</h2>';
    var g = D().goal;
    if (g) {
      var gi = goalInfo(g);
      h += '<div class="frow"><span>Objectif · ' + esc(goalTitle(g)) + '</span><b>' + (gi.remaining ? when(gi.remLines) : when(0)) + '</b></div>';
      if (g.deadline && gi.remaining && rate) { var nd = addDays(t0, Math.ceil(gi.remLines / rate)); h += '<div class="small" style="color:' + (nd <= g.deadline ? 'var(--green)' : 'var(--red-t)') + '">' + (nd <= g.deadline ? 'Tu es dans les temps pour le ' : 'Attention : en retard sur ta date du ') + esc(fmtDate(g.deadline, { day: 'numeric', month: 'long' })) + '</div>'; }
    }
    var inProg = []; for (var j = 1; j <= 30; j++) { var jR = Q.juzRange(j), jr = Q.rangePct(A.arr, jR); if (jr.mem && jr.mem < jr.tot) { var jl = Q.linesRange(jR[0], jR[1]), jm = Q.linesMem(A.arr, jR[0], jR[1]); inProg.push({ j: j, p: jm / jl, rem: jl - jm }); } }
    inProg.sort(function (a, b) { return b.p - a.p; }).slice(0, 3).forEach(function (x) { h += '<div class="frow"><span>Juz ' + x.j + ' <span class="muted">(' + Math.round(x.p * 100) + ' %)</span></span><b>' + when(x.rem) + '</b></div>'; });
    h += '<div class="frow"><span>Coran complet</span><b>' + (st.mem >= Q.N ? when(0) : when(Q.linesRange(1, Q.N) - Q.linesMem(A.arr, 1, Q.N))) + '</b></div><div class="muted xs">Calculé sur la longueur réelle des versets (en lignes du mushaf), pas sur leur nombre.</div></div>' +
      '<div class="card col" style="gap:14px"><h2>Activité · 30 jours</h2>' + bars('l', 'var(--gold)', 'Versets appris') + bars('r', 'var(--green)', 'Pages révisées') + bars('rd', 'var(--blue)', 'Versets lus') + '</div>' +
      '<div class="stats3"><div class="stat"><span class="muted xs">Juz complets</span><b>' + st.juzDone + '</b></div><div class="stat"><span class="muted xs">Révisions</span><b>' + totR + '</b></div><div class="stat"><span class="muted xs">Khatmas</span><b>' + RD().khatma.n + '</b></div></div></div>';
    mount(h, 'learn');
  }

  // ---------- lecture libre (marque-page, compteur par verset, khatma) ----------
  function RD() {
    var d = D();
    if (!d.reading) d.reading = {};
    var rd = d.reading;
    if (!rd.counts) rd.counts = {};
    if (!rd.khatma) rd.khatma = { n: 0, start: today(), done: {}, total: 0 };
    if (!rd.khatma.done) rd.khatma.done = {};
    return rd;
  }
  function readCount(s, a) { var c = RD().counts[s]; return c ? (c[a - 1] || 0) : 0; }
  function markRead(s, a) {
    var key = s + ':' + a;
    if (A.readSession[key]) return;
    A.readSession[key] = 1;
    var rd = RD(), len = Q.surahLen(s);
    var c = rd.counts[s]; if (!c) { c = rd.counts[s] = []; }
    while (c.length < len) c.push(0);
    c[a - 1]++;
    var k = rd.khatma, str = k.done[s] || '';
    while (str.length < len) str += '0';
    if (str[a - 1] !== '1') { str = str.slice(0, a - 1) + '1' + str.slice(a); k.total++; }
    k.done[s] = str;
    logAdd('rd', 1);
    if (k.total >= Q.N) {
      k.n++; k.done = {}; k.total = 0; k.start = today();
      toast('Khatma terminée, ma shaa Allah ! (' + k.n + ')');
    }
    Store.save();
    var el = document.getElementById('c' + a); if (el) el.textContent = 'lu ×' + c[a - 1];
  }
  function viewReadHome() {
    var rd = RD(), k = rd.khatma, L = D().log, t = today();
    var todayRd = (L[t] && L[t].rd) || 0, week = 0, total = 0;
    for (var i = 0; i < 7; i++) { var x = L[addDays(t, -i)]; if (x) week += x.rd || 0; }
    Object.keys(rd.counts).forEach(function (s) { rd.counts[s].forEach(function (n) { total += n; }); });
    var kp = k.total / Q.N * 100;
    var h = '<div class="page"><h1>Lire le Coran</h1>' + hint('read', 'Lis comme tu veux : l\'appli retient <b>où tu t\'es arrêté</b> et compte tes lectures. Le <b>mode mushaf</b> affiche le Coran page par page.');
    if (rd.last) {
      h += '<a class="card link alt" href="#/read/' + rd.last.s + '/' + rd.last.a + '"><div class="icon-box" style="background:var(--gold-soft)">' + ic('book', 22, 'var(--gold)') + '</div>' +
        '<div style="flex:1"><div class="muted small">Reprendre là où tu t\'es arrêté · ' + esc(fmtDate(rd.last.at)) + '</div><div style="font-weight:600;margin-top:2px">' + esc(Q.surahName(rd.last.s)) + ' · verset ' + rd.last.a + '</div></div>' +
        '<div class="ar-name" style="font-size:22px">' + esc(Q.surahAr(rd.last.s)) + '</div></a>';
    } else {
      h += '<a class="card link alt" href="#/read/1/1"><div class="icon-box" style="background:var(--gold-soft)">' + ic('book', 22, 'var(--gold)') + '</div><div style="flex:1"><div style="font-weight:600">Commencer à lire</div><div class="muted small">Al-Fātiha · verset 1</div></div>' + ic('next', 18, 'var(--muted)') + '</a>';
    }
    h += '<div class="card col" style="gap:10px"><div class="row between"><h2>Khatma n°' + (k.n + 1) + '</h2><div style="font-size:13px;color:var(--gold);font-weight:600;white-space:nowrap">' + pct(kp) + ' %</div></div>' +
      '<div class="bar"><i style="width:' + kp + '%"></i></div>' +
      '<div class="muted small">' + k.total + ' / 6 236 versets lus' + (k.start ? ' · commencée le ' + esc(fmtDate(k.start, { day: 'numeric', month: 'long' })) : '') + (k.n ? ' · ' + k.n + ' khatma' + (k.n > 1 ? 's' : '') + ' terminée' + (k.n > 1 ? 's' : '') : '') + '</div>' +
      '<button class="btn sm ghost" id="kReset" style="align-self:flex-start">Recommencer une khatma</button></div>' +
      '<div class="stats3"><div class="stat"><span class="muted xs">Aujourd\'hui</span><b>' + todayRd + '<span class="muted" style="font-size:12px"> v.</span></b></div>' +
      '<div class="stat"><span class="muted xs">7 jours</span><b>' + week + '<span class="muted" style="font-size:12px"> v.</span></b></div>' +
      '<div class="stat"><span class="muted xs">Lectures</span><b>' + total + '</b></div></div>' +
      '<a class="card link" href="#/mushaf/' + (rd.lastPage || 1) + '"><div class="icon-box" style="background:var(--gold-soft)">' + ic('book', 22, 'var(--gold)') + '</div><div style="flex:1"><div style="font-weight:600">Mode mushaf</div><div class="muted small">Page par page' + (rd.lastPage ? ' · reprendre page ' + rd.lastPage : ' · 604 pages') + '</div></div>' + ic('next', 18, 'var(--muted)') + '</a>' +
      '<input type="text" id="rsearch" placeholder="Chercher une sourate (nom ou numéro)…">' +
      '<div class="col" style="gap:6px" id="rlist">';
    for (var s = 1; s <= 114; s++) {
      var len = Q.surahLen(s), done = (k.done[s] || '').split('').filter(function (c) { return c === '1'; }).length;
      h += '<a class="card row" data-s="' + s + '" href="#/read/' + s + '/1" style="text-decoration:none;color:inherit;padding:10px 14px">' +
        '<div class="badge' + (done === len ? ' s2' : done ? ' s1' : '') + '">' + s + '</div><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">' + esc(Q.surahName(s)) + '</div>' +
        '<div class="muted xs">' + len + ' versets' + (done ? ' · ' + done + ' lus' : '') + '</div></div><div class="ar-name" style="font-size:20px">' + esc(Q.surahAr(s)) + '</div></a>';
    }
    h += '</div></div>';
    mount(h, 'read');
    bind('[data-go]', 'click', function (el) { location.hash = el.dataset.go; });
    bind('#kReset', 'click', function () {
      if (!confirm('Recommencer une nouvelle khatma à zéro ? (le nombre de lectures par verset est conservé)')) return;
      var kk = RD().khatma; kk.done = {}; kk.total = 0; kk.start = today(); Store.save(); viewReadHome();
    });
    bind('#rsearch', 'input', function (el) {
      var q = el.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      $app.querySelectorAll('#rlist [data-s]').forEach(function (c) {
        var n = +c.dataset.s, nm = Q.surahName(n).toLowerCase().replace(/[^a-z0-9]/g, '');
        c.style.display = !q || String(n) === q || nm.indexOf(q) >= 0 ? '' : 'none';
      });
    });
  }
  function viewReader(s, startA) {
    if (!(s >= 1 && s <= 114)) { location.hash = '#/read'; return; }
    var len = Q.surahLen(s);
    startA = Math.max(1, Math.min(len, startA || 1));
    var h = '<div class="page">' +
      '<div class="row"><a href="#/read" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a>' +
      '<div style="flex:1;min-width:0"><div style="font-size:19px;font-weight:700">' + s + ' · ' + esc(Q.surahName(s)) + '</div><div class="muted small">' + len + ' versets · lecture</div></div>' +
      '<div class="ar-name" style="font-size:28px">' + esc(Q.surahAr(s)) + '</div></div>' +
      '<div class="row wrap"><button class="btn sm" id="playAll" data-label="Écouter d\'ici" data-tag="read:' + s + '"></button>' +
      '<a class="btn sm ghost" href="#/s/' + s + '/' + startA + '">' + ic('plus', 16) + ' Apprendre</a><a class="btn sm ghost" href="#/mushaf/' + Q.pageOf(Q.g(s, startA)) + '">' + ic('book', 16) + ' Mushaf</a><span class="muted small" id="repStatus" style="margin-left:auto"></span></div>' +
      displayPanel() +
      '<div id="verses" class="col"><div class="empty">Chargement du texte…</div></div>' +
      '<div class="row" style="justify-content:space-between">' +
      (s > 1 ? '<a class="btn sm ghost" href="#/read/' + (s - 1) + '/1">' + ic('back', 16) + ' ' + esc(Q.surahName(s - 1)) + '</a>' : '<span></span>') +
      (s < 114 ? '<a class="btn sm" href="#/read/' + (s + 1) + '/1">' + esc(Q.surahName(s + 1)) + ' ' + ic('next', 16) + '</a>' : '') + '</div>' +
      '<div class="muted xs" style="text-align:center">Un verset compte comme lu quand il reste affiché ~1,5 s à l\'écran, ou quand son audio se termine.</div></div>';
    mount(h, 'read');
    updatePlayBtn();
    var VS = null, visible = {};
    var current = function () { var ks = Object.keys(visible).map(Number); return ks.length ? Math.min.apply(null, ks) : startA; };
    var saveLast = function () { RD().last = { s: s, a: current(), at: today() }; Store.save(); };
    var timers = {};
    var renderVerses = function () {
      if (!VS) return;
      document.getElementById('verses').innerHTML = basmala(s) + VS.map(function (v) {
        var n = readCount(s, v.a);
        return '<div class="verse" id="v' + v.a + '" data-a="' + v.a + '"><div class="row between"><span class="badge">' + v.a + '</span>' +
          '<div class="row" style="gap:6px"><span class="muted xs" id="c' + v.a + '">' + (n ? 'lu ×' + n : '') + '</span>' +
          '<button class="iconbtn sm" data-act="play1" data-a="' + v.a + '" aria-label="Écouter ce verset">' + ic('play', 14) + '</button></div></div>' +
          textBlock(v, false) + '</div>';
      }).join('') + credits();
      if (A.io) A.io.disconnect();
      A.io = new IntersectionObserver(function (entries) {
        var vh = window.innerHeight || 800;
        entries.forEach(function (en) {
          var a = +en.target.dataset.a;
          var seen = en.isIntersecting && (en.intersectionRatio >= 0.6 || en.intersectionRect.height >= vh * 0.5);
          if (en.isIntersecting) visible[a] = 1; else delete visible[a];
          if (seen) { if (!timers[a]) timers[a] = setTimeout(function () { delete timers[a]; markRead(s, a); }, 1500); }
          else { clearTimeout(timers[a]); delete timers[a]; }
        });
        clearTimeout(A.lastTimer); A.lastTimer = setTimeout(saveLast, 1200);
      }, { threshold: [0, 0.3, 0.6, 1] });
      document.querySelectorAll('#verses .verse').forEach(function (el) { A.io.observe(el); });
      syncHighlight();
    };
    bindDisplay(renderVerses);
    bind('#playAll', 'click', function (el) { tagged(el, function () { playPlan(s, simplePlan(current(), len), { onVerseEnd: markRead, tag: 'read:' + s, title: 'Hifz · ' + Q.surahName(s) }); }); });
    document.getElementById('verses').addEventListener('click', safe('Verset', function (e) {
      var b = e.target.closest('[data-act="play1"]'); if (!b) return;
      var a = +b.dataset.a;
      if (P.playing && P.tag === 'v:' + s + ':' + a) stopAudio(); else playPlan(s, simplePlan(a, a), { onVerseEnd: markRead, tag: 'v:' + s + ':' + a });
    }));
    loadVerses(s).then(function (vs) {
      if (A.view !== 'read:' + s) return;
      VS = vs; renderVerses();
      if (startA > 1) { var el = document.getElementById('v' + startA); if (el) el.scrollIntoView({ block: 'start' }); }
    }).catch(function (e) {
      showError('Chargement du texte', e);
      var box = document.getElementById('verses'); if (box) box.innerHTML = '<div class="empty">Texte indisponible (connexion ?).</div>';
    });
  }

  // ---------- objectif ----------
  function viewGoal() {
    var g = A.draft || (A.draft = JSON.parse(JSON.stringify(D().goal || { type: 'juz', juz: [30], from: 78, to: 114, lines: 5, order: 'end',
      deadline: addDays(today(), 90), days: [true, true, true, true, true, false, false] })));
    if (!g.juz) g.juz = [30];
    var info = goalInfo(g), saved = !!D().goal;
    var sec = function (n, title) { return '<div class="gsec"><span class="stepn sm">' + n + '</span>' + title + '</div>'; };
    var cur = D().goal, cgi = cur ? goalInfo(cur) : null;
    if (cur && !cur.base) { cur.base = goalBase(cur, cgi); Store.save(); }
    var summary = cur ? '<div class="card col" style="gap:8px"><div class="muted small">Objectif en cours · ' + esc(goalTitle(cur)) + '</div>' +
      '<div class="row between" style="align-items:baseline"><div><b style="font-size:26px;color:var(--gold)">' + nf(cgi.done) + '</b><span class="muted"> / ' + nf(cgi.total) + ' versets connus</span></div><b>' + (cgi.total ? Math.round(cgi.done / cgi.total * 100) : 0) + ' %</b></div>' +
      '<div class="bar"><i style="width:' + (cgi.total ? cgi.done / cgi.total * 100 : 0) + '%"></i></div>' +
      '<div class="muted small">' + (cgi.remaining ? 'Il te reste <b>' + nf(cgi.remaining) + ' versets</b> (' + Q.fmtLines(cgi.remLines) + ')' + (cur.deadline && cur.type !== 'free' ? ' d\'ici le ' + esc(fmtDate(cur.deadline, { day: 'numeric', month: 'long', year: 'numeric' })) : '') : 'Tout est mémorisé ✓') + '</div>' +
      goalStatusHtml(cur, cgi, goalStatus(cur, cgi)) + '<div class="muted xs">Modifie ton objectif ci-dessous si besoin.</div></div>' : '';
    var h = '<div class="page">' + learnTabs('goal') + '<h1>Mon objectif</h1>' + summary +
      hint('goal', 'Choisis ce que tu veux apprendre et pour quand : l\'appli calcule tes versets de chaque jour. Tu les retrouves sur l\'<b>Accueil</b>, dans « Aujourd\'hui ».') +
      sec(1, 'Qu\'est-ce que tu veux apprendre ?') +
      '<div class="chips">' + [['juz', 'Des juz'], ['surahs', 'Des sourates'], ['all', 'Tout le Coran'], ['free', 'À mon rythme']].map(function (t) {
        return '<button class="chip' + (g.type === t[0] ? ' on' : '') + '" data-type="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>';
    if (g.type === 'juz') {
      h += '<div class="col" style="gap:8px"><div class="muted small">Touche un ou plusieurs juz</div><div class="grid" style="grid-template-columns:repeat(10,minmax(0,1fr))">';
      for (var j = 1; j <= 30; j++) h += '<button class="cell' + (g.juz.indexOf(j) >= 0 ? ' full' : '') + '" data-juz="' + j + '" style="height:34px">' + j + '</button>';
      h += '</div></div>';
    } else if (g.type === 'surahs') {
      var opts = function (v) { var o = ''; for (var s = 1; s <= 114; s++) o += '<option value="' + s + '"' + (s === v ? ' selected' : '') + '>' + s + ' · ' + esc(Q.surahName(s)) + '</option>'; return o; };
      h += '<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><label class="field">De<select id="gFrom">' + opts(g.from) + '</select></label><label class="field">À<select id="gTo">' + opts(g.to) + '</select></label></div>';
    }
    if (g.type === 'free') h += '<div class="muted small">Pas de date : tu choisis juste combien tu apprends par jour.</div>';
    h += sec(2, 'Dans quel ordre ?') + '<div class="col" style="gap:8px"><div class="seg">' +
      '<button data-order="end" class="' + (g.order === 'end' ? 'on' : '') + '">De la fin (An-Nās →)</button><button data-order="start" class="' + (g.order === 'start' ? 'on' : '') + '">Du début</button></div></div>';
    if (g.type === 'free') {
      var gl = goalLines(g);
      h += sec(3, 'Combien par jour ?') + '<div class="chips">' + [[3, '3 lignes'], [5, '5 lignes'], [7, '½ page'], [10, '10 lignes'], [15, '1 page'], [30, '2 pages']].map(function (x) {
        return '<button class="chip' + (gl === x[0] ? ' on' : '') + '" data-lines="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="muted xs">Une page du mushaf de Médine = 15 lignes. Les versets ne sont jamais coupés : la leçon s\'arrête à la fin d\'un verset.</div>';
    }
    else h += sec(3, 'Pour quand ?') + '<label class="field">Je veux avoir fini avant le<input type="date" id="gDate" value="' + g.deadline + '" min="' + today() + '"></label>';
    if (g.type !== 'free') {
      h += sec(4, 'Quels jours tu apprends ?') + '<div class="col" style="gap:8px"><div class="grid" style="grid-template-columns:repeat(7,minmax(0,1fr))">' +
        ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (l, i) { return '<button class="cell' + (g.days[i] ? ' full' : '') + '" data-day="' + i + '" style="height:44px;font-size:14px">' + l + '</button>'; }).join('') + '</div></div>';
    }
    h += '<div class="card col" style="gap:8px;border-color:var(--gold)"><div class="muted small">Résultat</div>' +
      (info.remaining === 0 ? '<div style="font-weight:600">Tout est déjà mémorisé dans cet objectif ✓</div>' :
        (function () {
          var L = info.lines, big = L < 13.5 ? (L < 1 ? '< 1' : String(Math.round(L))) : String(Math.round(L / 15 * 2) / 2).replace('.5', ' ½'), unit = L < 13.5 ? (Math.round(L) > 1 ? 'lignes par séance' : 'ligne par séance') : (L >= 22.5 ? 'pages par séance' : 'page par séance');
          return '<div class="row" style="align-items:baseline;gap:8px"><div style="font-size:34px;font-weight:700;color:var(--gold)">' + big + '</div><div style="font-weight:600">' + unit + '</div></div>' +
            '<div class="muted small">soit ' + info.avgVerses + ' verset' + (info.avgVerses > 1 ? 's' : '') + ' en moyenne : moins dans les sourates aux longs versets, plus dans les courtes.</div>';
        })() +
        '<div class="muted small" style="line-height:1.5">Il te reste ' + Q.fmtLines(info.remLines).replace('≈ ', '≈ ') + ' (' + info.remaining + ' versets) · ' +
        (g.type === 'free' ? '≈ ' + info.sessions + ' jours pour finir' : info.sessions + ' séances d\'ici le ' + fmtDate(g.deadline, { day: 'numeric', month: 'long', year: 'numeric' })) +
        '. Les versets ne sont jamais coupés. Si tu rates un jour, le programme se recalcule tout seul.</div>' +
        (info.lines > 15.5 ? '<div class="small" style="color:var(--red-t)">Plus d\'une page par séance, c\'est beaucoup : recule la date ou ajoute des jours.</div>' : '')) +
      '<hr class="sep"><div class="row between muted small"><span>+ révision automatique</span><span>~' + Math.round(10 + info.lines * 3) + ' min / séance</span></div></div>';
    var ns = nextSessions(g, 3);
    if (ns.length) h += '<h2>Prochaines séances</h2>' + ns.map(function (x) { return '<div class="card alt row" style="padding:10px 14px"><div class="muted small" style="width:70px">' + esc(fmtDate(x.date)) + '</div><div style="flex:1"><div style="font-weight:600;font-size:14px">' + esc(x.label) + '</div><div class="muted xs">' + Q.fmtLines(x.lines) + (x.long ? ' · verset long, prends le temps qu\'il faut' : '') + '</div></div></div>'; }).join('');
    h += '<button class="btn block" id="gSave">' + (saved ? 'Mettre à jour l\'objectif' : 'Valider l\'objectif') + '</button>' +
      (saved ? '<button class="btn ghost block" id="gDel">Supprimer l\'objectif</button>' : '') + '</div>';
    mount(h, 'learn');
    var re = function () { viewGoal(); };
    bind('[data-type]', 'click', function (el) { g.type = el.dataset.type; re(); });
    bind('[data-juz]', 'click', function (el) { var j = +el.dataset.juz, i = g.juz.indexOf(j); if (i >= 0) { if (g.juz.length > 1) g.juz.splice(i, 1); } else g.juz.push(j); re(); });
    bind('[data-order]', 'click', function (el) { g.order = el.dataset.order; re(); });
    bind('[data-day]', 'click', function (el) { var i = +el.dataset.day; g.days[i] = !g.days[i]; if (!g.days.some(Boolean)) g.days[i] = true; re(); });
    bind('#gFrom', 'change', function (el) { g.from = +el.value; re(); });
    bind('#gTo', 'change', function (el) { g.to = +el.value; re(); });
    bind('#gDate', 'change', function (el) { if (el.value) { g.deadline = el.value < today() ? today() : el.value; re(); } });
    bind('[data-lines]', 'click', function (el) { g.lines = +el.dataset.lines; re(); });
    bind('#gSave', 'click', function () {
      g.createdAt = g.createdAt || today(); delete g.today; if (g.type === 'free') g.lines = goalLines(g);
      g.base = goalBase(g, goalInfo(g)); // le plan repart d'aujourd'hui
      D().goal = JSON.parse(JSON.stringify(g)); A.draft = null; Store.saveSoon(); toast('Objectif enregistré'); location.hash = '#/home';
    });
    bind('#gDel', 'click', function () { if (confirm('Supprimer ton objectif ?')) { D().goal = null; A.draft = null; Store.save(); viewGoal(); } });
  }

  // ---------- révision ----------
  function viewReview() {
    var rv = dueReviews(), d = D();
    var total = rv.list.length + rv.doneToday.length;
    var h = '<div class="page">' + learnTabs('review') + '<div class="row between"><h1>Révision</h1><div class="muted small">' + rv.doneToday.length + ' / ' + total + '</div></div>' +
      '<div class="bar"><i style="background:var(--green);width:' + (total ? rv.doneToday.length / total * 100 : 0) + '%"></i></div>';
    if (!Object.keys(d.reviews).length) {
      h += '<div class="card col" style="gap:10px;text-align:center;align-items:center;padding:22px"><div class="tour-ic" style="width:64px;height:64px">' + ic('review', 30, 'var(--gold)') + '</div><b>Rien à réviser pour l\'instant</b>' +
        '<div class="muted small" style="line-height:1.55">Les sourates que tu connais reviendront ici au bon moment pour ne pas les oublier.</div>' +
        '<a class="btn" href="#/map">Indiquer ce que je connais</a></div></div>';
      mount(h, 'learn'); return;
    }
    h += hint('review', 'Chaque jour, l\'appli te propose des pages que tu connais. <b>Récite de mémoire</b>, puis note-toi : plus c\'est fluide, plus la page reviendra tard.');
    if (!rv.list.length) h += '<div class="card alt"><div style="font-weight:600">Tout est à jour ✓</div><div class="muted small">Prochaine révision : ' + esc(fmtDate(nextDue())) + '</div></div>';
    rv.list.forEach(function (p, i) {
      var r = d.reviews[p], active = i === 0;
      h += '<div class="card' + (active ? ' active' : '') + ' col" style="gap:12px"><div class="row" style="gap:12px">' +
        '<div class="badge' + (active ? ' s2' : '') + '" style="border-radius:50%;width:36px">' + (i + 1) + '</div><div style="flex:1;min-width:0">' +
        '<div class="muted xs" style="text-transform:uppercase;letter-spacing:.06em">' + kindOf(r) + ' · page ' + p + '</div>' +
        '<div style="font-weight:600;margin-top:2px">' + esc(pageLabel(+p)) + '</div>' +
        '<div class="muted small">' + (r.last ? 'Dernière révision ' + esc(fmtDate(r.last)) : 'Jamais révisée') + '</div></div>' +
        '<a class="iconbtn sm" href="#/s/' + Q.sa(firstMem(+p))[0] + '/' + Q.sa(firstMem(+p))[1] + '" aria-label="Ouvrir le texte">' + ic('eye', 16) + '</a></div>' +
        '<div class="muted small">Récite de mémoire, puis note-toi :</div>' +
        '<div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button class="btn sm green" data-p="' + p + '" data-q="3">Fluide</button>' +
        '<button class="btn sm amber" data-p="' + p + '" data-q="2">Hésitations</button><button class="btn sm red" data-p="' + p + '" data-q="1">À revoir</button></div></div>';
    });
    if (rv.totalDue > rv.list.length) h += '<div class="muted small">+ ' + (rv.totalDue - rv.list.length) + ' page(s) en retard, reportées (max ' + S().maxReview + ' / jour, réglable dans Profil).</div>';
    h += '<div class="card col" style="gap:10px"><h2>Points faibles</h2>' + (d.weak.length ? d.weak.map(function (w, i) {
      return '<div class="row between" style="font-size:13px"><a href="#/s/' + w.s + '/' + w.a + '" style="color:inherit;text-decoration:none;flex:1">' + esc(Q.surahName(w.s)) + ' · v. ' + w.a + (w.note ? ' <span class="muted">— ' + esc(w.note) + '</span>' : '') + '</a>' +
        '<span style="color:var(--red-t);margin:0 8px">×' + w.n + '</span><button class="iconbtn sm" data-delweak="' + i + '" aria-label="Retirer">' + ic('x', 14) + '</button></div>';
    }).join('') : '<div class="muted small">Signale un verset avec le drapeau dans la lecture d\'une sourate.</div>') + '</div>';
    h += '<div class="col" style="gap:8px"><div class="muted small">5 dernières semaines</div>' + heatmap() + '</div></div>';
    mount(h, 'learn');
    bind('[data-q]', 'click', function (el) { rate(el.dataset.p, +el.dataset.q); viewReview(); });
    bind('[data-delweak]', 'click', function (el) { d.weak.splice(+el.dataset.delweak, 1); Store.save(); viewReview(); });
  }
  function firstMem(p) { var r = Q.pageRange(p); for (var i = r[0]; i <= r[1]; i++) if (A.arr[i] === 2) return i; return r[0]; }
  function nextDue() { var rv = D().reviews, m = null; Object.keys(rv).forEach(function (p) { if (!m || rv[p].due < m) m = rv[p].due; }); return m || today(); }
  function heatmap() {
    var L = D().log, h = '<div class="heat">';
    var start = addDays(today(), -(wdIdx(today()) + 28)); // 5 semaines, alignées sur le lundi
    for (var i = 0; i < 35; i++) {
      var d = addDays(start, i), x = L[d], v = x ? (x.l || 0) + (x.r || 0) * 3 + Math.ceil((x.rd || 0) / 5) : 0;
      var c = d > today() ? 'transparent' : v === 0 ? 'var(--card)' : v < 4 ? 'var(--heat1)' : v < 10 ? 'var(--partial2)' : 'var(--gold)';
      h += '<i style="background:' + c + '" title="' + d + '"></i>';
    }
    return h + '</div>';
  }

  // ---------- profil ----------
  // ---------- profil (rangé par catégories) ----------
  var PROFILE_CATS = [
    ['account', 'user', 'Mon compte', 'Prénom, connexion, suppression'],
    ['practice', 'learn', 'Ma pratique', 'École, lecture (riwaya), récitateur, révisions'],
    ['appearance', 'palette', 'Apparence', 'Thème, taille de l\'arabe, phonétique, traduction'],
    ['data', 'data', 'Mes données', 'Exporter, importer, remettre à zéro'],
    ['help', 'help', 'Aide', 'Tuto, installer l\'appli, confidentialité'],
    ['about', 'info', 'À propos', 'Version, diagnostic']
  ];
  function viewProfile(cat) {
    var d = D(), s = S();
    var saveLine = '<span class="row small muted"><span class="save-dot" id="sdot"></span><span id="stxt">Enregistré</span></span>';
    var h;
    if (!cat) {
      var st = Q.stats(A.arr), nm = d.profile.name || 'Mon profil';
      h = '<div class="page"><div class="row between"><h1>Profil</h1>' + saveLine + '</div>' +
        '<div class="card row" style="gap:14px">' + avatar(nm, 56) + '<div style="flex:1;min-width:0"><div style="font-size:18px;font-weight:700">' + esc(nm) + '</div>' +
        '<div class="muted small" style="overflow:hidden;text-overflow:ellipsis">' + (Store.mode === 'local' ? 'Mode local (cet appareil)' : esc(Store.user.email || '')) + '</div>' +
        '<div class="muted xs">' + RIW_NAME[RIW()] + (d.profile.madhhab && d.profile.madhhab !== 'private' && d.profile.madhhab !== 'unknown' ? ' · ' + ({ maliki: 'Malikite', hanafi: 'Hanafite', shafii: 'Chafiite', hanbali: 'Hanbalite' }[d.profile.madhhab] || '') : '') + '</div></div></div>' +
        '<div class="stats3"><div class="stat"><span class="muted xs">Versets</span><b>' + st.mem + '</b></div><div class="stat"><span class="muted xs">Pages</span><b>' + pct(st.pages) + '</b></div><div class="stat"><span class="muted xs">Série</span><b>' + streak() + ' j</b></div></div>' +
        '<div class="col" style="gap:8px">' + PROFILE_CATS.concat(A.isAdmin ? [['admin', 'shield', 'Administration', 'Utilisateurs, consommation, accès']] : []).map(function (c) {
          return '<a class="card link" href="' + (c[0] === 'admin' ? '#/admin' : '#/profile/' + c[0]) + '" style="padding:12px 14px"><div class="icon-box" style="background:var(--gold-soft);width:40px;height:40px">' + ic(c[1], 19, 'var(--gold)') + '</div>' +
            '<div style="flex:1;min-width:0"><div style="font-weight:600">' + c[2] + '</div><div class="muted xs">' + c[3] + '</div></div>' + ic('next', 16, 'var(--muted)') + '</a>';
        }).join('') + '</div>' +
        (Store.mode === 'firebase' ? '<button class="btn ghost block" id="pOut">Se déconnecter</button>' : '') + '</div>';
    } else {
      var c = PROFILE_CATS.filter(function (x) { return x[0] === cat; })[0];
      if (!c) { location.hash = '#/profile'; return; }
      h = '<div class="page"><div class="row"><a href="#/profile" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a><h1 style="font-size:21px;flex:1">' + c[2] + '</h1>' + saveLine + '</div>';
      if (cat === 'account') {
        h += '<div class="card col"><label class="field">Prénom<input type="text" id="pName" value="' + esc(d.profile.name) + '"></label>' +
          '<div class="muted small">' + (Store.mode === 'local' ? 'Mode local : tes données restent sur cet appareil.' : 'Connecté avec : ' + esc(Store.user.email || '')) + '</div></div>' +
          (Store.mode === 'firebase' ? '<button class="btn ghost block" id="pOut">Se déconnecter</button>' : '') +
          '<div class="card col"><h2>Zone sensible</h2><div class="muted small">Efface définitivement ton compte, ta progression, tes playlists et tes téléchargements sur cet appareil.</div>' +
          '<button class="btn ghost block" id="pDelAcc" style="color:var(--red-t)">Supprimer mon compte et mes données</button></div>';
      } else if (cat === 'practice') {
        h += '<div class="card col">' +
          '<label class="field">École juridique<select id="pMad">' + [['maliki', 'Malikite'], ['hanafi', 'Hanafite'], ['shafii', 'Chafiite'], ['hanbali', 'Hanbalite'], ['unknown', 'Je ne sais pas'], ['private', 'Je préfère ne pas le dire']].map(function (x) { return '<option value="' + x[0] + '"' + (d.profile.madhhab === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' +
          '<label class="field">Lecture (riwaya)<select id="pRiw">' + ['hafs', 'warsh', 'qalun'].map(function (x) { return '<option value="' + x + '"' + (RIW() === x ? ' selected' : '') + '>' + RIW_NAME[x] + '</option>'; }).join('') + '</select></label>' +
          '<div class="muted xs">La lecture change le texte arabe, les récitateurs proposés et la phonétique (seulement en Hafs).</div>' +
          '<label class="field">Récitateur pour apprendre (verset par verset)<select id="pRec">' + Q.recitersFor(RIW()).map(function (x) { return '<option value="' + x.id + '"' + (x.id === s.reciter ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label></div>' +
          '<div class="card col"><label class="field">Révisions max par jour (pages)<input type="number" id="pMax" min="1" max="40" value="' + s.maxReview + '"></label>' +
          '<div class="muted xs">Les pages en retard au-delà de ce nombre sont reportées aux jours suivants.</div></div>' +
          '<button class="btn ghost block" id="pRedo">Refaire le questionnaire de départ</button>';
      } else if (cat === 'appearance') {
        h += '<div class="card col"><h2>Thème</h2><div class="theme-grid">' + THEMES.map(function (x) {
          return '<button class="theme-opt' + ((s.theme || 'nuit') === x[0] ? ' on' : '') + '" data-theme-pick="' + x[0] + '" style="background:' + x[2] + '">' +
            '<span class="tw" style="background:' + x[4] + '"><i style="background:' + x[3] + '"></i><i style="background:' + x[3] + ';opacity:.45"></i></span><b style="color:' + x[3] + '">' + x[1] + '</b></button>';
        }).join('') + '</div></div>' +
          '<div class="card col"><h2>Texte</h2>' +
          '<label class="field"><span>Taille du texte arabe : <span id="arv">' + s.arSize + '</span> px</span><input type="range" id="pAr" min="20" max="44" value="' + s.arSize + '"></label>' +
          '<div class="ar" id="arPrev" style="font-size:' + s.arSize + 'px">' + (RIW() === 'hafs' ? 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ' : 'اَ۬لْحَمْدُ لِلهِ رَبِّ اِ۬لْعَٰلَمِينَ') + '</div>' +
          '<label class="check"><input type="checkbox" id="pFr"' + (s.trans ? ' checked' : '') + '>Afficher la traduction (Hamidullah)</label>' +
          (RIW() === 'hafs' ? '<label class="check"><input type="checkbox" id="pTr"' + (s.translit ? ' checked' : '') + '>Afficher la phonétique</label>' +
            '<label class="field">Style de la phonétique<select id="pTrS"><option value="fr"' + (s.trStyle !== 'en' ? ' selected' : '') + '>Français (Qâlou soubhâna…)</option><option value="en"' + (s.trStyle === 'en' ? ' selected' : '') + '>Anglais (Qaaloo subhaana…)</option></select></label>' +
            '<div class="muted xs">La phonétique est une aide : elle ne rend pas exactement les lettres arabes ni le tajwid.</div>' : '<div class="muted xs">Pas de phonétique en ' + RIW_NAME[RIW()] + '.</div>') + '</div>' +
          '<div class="card col"><label class="field">Pourcentage affiché<select id="pPct"><option value="pages"' + (s.pct === 'pages' ? ' selected' : '') + '>Par pages (plus fidèle)</option><option value="verses"' + (s.pct === 'verses' ? ' selected' : '') + '>Par nombre de versets</option></select></label></div>';
      } else if (cat === 'learning') {
        location.replace('#/profile/practice'); return;
      } else if (cat === 'data') {
        h += '<div class="card col"><h2>Sauvegarde</h2><div class="muted small">Un fichier avec toute ta progression, à garder ou à réimporter.</div><div class="row wrap"><button class="btn sm ghost" id="pExp">Exporter (JSON)</button><label class="btn sm ghost" style="cursor:pointer">Importer<input type="file" id="pImp" accept="application/json" hidden></label></div></div>' +
          '<div class="card col"><h2>Coran hors-ligne</h2><div class="muted small" id="pTxt">' + textAllLine() + '</div><button class="btn sm ghost" id="pTxtGo" style="align-self:flex-start">Vérifier / reprendre</button></div>' +
          '<div class="card col"><h2>Sur cet appareil</h2><div class="muted small" id="pUse">Calcul de l\'espace utilisé…</div></div>' +
          '<div class="card col"><h2>Recommencer</h2><div class="muted small">Efface progression, objectif, révisions et lecture (garde ton compte et tes réglages).</div><button class="btn sm ghost" id="pReset" style="color:var(--red-t);align-self:flex-start">Tout remettre à zéro</button></div>';
      } else if (cat === 'help') {
        h += '<a class="card link" href="#/tour"><div class="icon-box" style="background:var(--gold-soft)">' + ic('help', 20, 'var(--gold)') + '</div><div style="flex:1"><b>Revoir le tuto</b><div class="muted xs">Comment marche l\'appli, en 3 écrans</div></div>' + ic('next', 16, 'var(--muted)') + '</a>' +
          '<button class="card link" id="pHints" style="width:100%;text-align:left"><div class="icon-box" style="background:var(--gold-soft)">' + ic('help', 20, 'var(--gold)') + '</div><div style="flex:1"><b>Réafficher les astuces</b><div class="muted xs">Les petites explications en haut des écrans</div></div></button>' +
          '<a class="card link" href="#/install"><div class="icon-box" style="background:var(--gold-soft)">' + ic('phone', 20, 'var(--gold)') + '</div><div style="flex:1"><b>Installer l\'appli sur mon téléphone</b><div class="muted xs">Android et iPhone</div></div>' + ic('next', 16, 'var(--muted)') + '</a>' +
          '<a class="card link" href="#/privacy"><div class="icon-box" style="background:var(--gold-soft)">' + ic('shield', 20, 'var(--gold)') + '</div><div style="flex:1"><b>Confidentialité et sources</b><div class="muted xs">Données, droits, crédits</div></div>' + ic('next', 16, 'var(--muted)') + '</a>';
      } else if (cat === 'about') {
        h += '<div class="card col small" style="line-height:1.6"><div class="ar-name" style="font-size:28px">حفظ</div><b>Hifz</b><div class="muted">Suivi de mémorisation, lecture et écoute du Coran.</div></div>' +
          '<div class="card col small muted"><h2 style="color:var(--text)">Diagnostic</h2><div>Version : 22 (Coran et démarrage hors-ligne)</div><div>École : ' + esc(d.profile.madhhab || '—') + ' · Lecture : ' + RIW_NAME[RIW()] + '</div>' +
          '<div>Mode : ' + Store.mode + (Store.user ? ' · UID : ' + esc(Store.user.uid) : '') + '</div><div>Appli installée : ' + (isStandalone() ? 'oui' : 'non') + '</div>' +
          '<div>Pages suivies en révision : ' + Object.keys(d.reviews).length + ' · Taille des données : ' + Math.round(JSON.stringify(d).length / 1024) + ' Ko</div></div>' +
          (Store.mode === 'firebase' && !A.isAdmin ? '<a href="#/admin" class="muted xs" style="text-align:center">Accès administrateur</a>' : '');
      }
      h += '</div>';
    }
    mount(h, 'user');
    Store.onSaveState = function (st2) {
      var dot = document.getElementById('sdot'), tx = document.getElementById('stxt'); if (!dot) return;
      dot.className = 'save-dot ' + st2; tx.textContent = { pending: 'Modifié…', saving: 'Enregistrement…', ok: 'Enregistré', error: 'Erreur' }[st2];
    };
    bind('#pName', 'change', function (el) { d.profile.name = el.value.trim(); Store.save(); });
    bind('#pRec', 'change', function (el) { s.reciter = el.value; Store.save(); });
    bind('#pPct', 'change', function (el) { s.pct = el.value; Store.save(); });
    bind('#pMax', 'change', function (el) { s.maxReview = Math.max(1, Math.min(40, +el.value || 6)); Store.save(); });
    bind('#pAr', 'input', function (el) { s.arSize = +el.value; document.getElementById('arv').textContent = el.value; document.getElementById('arPrev').style.fontSize = el.value + 'px'; Store.save(); });
    bind('#pTrS', 'change', function (el) { s.trStyle = el.value; Store.save(); });
    bind('#pTr', 'change', function (el) { s.translit = el.checked; Store.save(); });
    bind('#pFr', 'change', function (el) { s.trans = el.checked; Store.save(); });
    bind('[data-theme-pick]', 'click', function (el) { s.theme = el.dataset.themePick; applyTheme(s.theme); Store.save(); viewProfile('appearance'); });
    bind('#pExp', 'click', function () {
      var blob = new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hifz-sauvegarde-' + today() + '.json'; a.click();
    });
    bind('#pImp', 'change', function (el) {
      var f = el.files[0]; if (!f) return;
      f.text().then(function (txt) {
        var obj = JSON.parse(txt);
        if (!obj.progress) throw new Error('Fichier non reconnu (pas de champ « progress »)');
        if (!confirm('Remplacer toutes tes données par ce fichier ?')) return;
        Object.keys(obj).forEach(function (k) { if (k !== 't') d[k] = obj[k]; });
        rebuildArr(); Store.saveSoon(); toast('Import terminé'); viewProfile('data');
      }).catch(function (e) { showError('Import', e); });
    });
    bind('#pReset', 'click', function () {
      if (!confirm('Effacer TOUTE ta progression, ton objectif et tes révisions ? (irréversible)')) return;
      Store.resetData().then(function () { rebuildArr(); toast('Remis à zéro'); viewProfile('data'); });
    });
    bind('#pMad', 'change', function (el) { d.profile.madhhab = el.value; Store.save(); });
    bind('#pRiw', 'change', function (el) {
      s.riwaya = el.value;
      setTimeout(function () { autoTextDownload(false); }, 1500); // texte de cette lecture pour le hors-ligne
      var l = Q.recitersFor(el.value); if (!l.some(function (x) { return x.id === s.reciter; })) s.reciter = l[0].id;
      if (el.value !== 'hafs') s.translit = false;
      Store.save(); toast('Lecture : ' + RIW_NAME[el.value]); viewProfile('practice');
    });
    bind('#pDelAcc', 'click', function () { deleteAccountFlow(); });
    bind('#pRedo', 'click', function () { A.ob = null; location.hash = '#/welcome'; });
    bind('#pTxtGo', 'click', function () { autoTextDownload(true); });
    bind('#pHints', 'click', function () { try { localStorage.removeItem('hifz:hints'); } catch (e) {} toast('Les astuces vont réapparaître'); });
    bind('#pOut', 'click', function () { Store.signOut().catch(function (e) { showError('Déconnexion', e); }); });
    var use = document.getElementById('pUse');
    if (use) {
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (e) {
        use.textContent = fmtMB(e.usage || 0) + ' utilisés (textes, audio téléchargé, copie hors-ligne) · ' + dlList().length + ' portion(s) et ' + sdlList().length + ' sourate(s) téléchargée(s).';
      }).catch(function () { use.textContent = 'Indisponible sur ce navigateur.'; });
      else use.textContent = 'Indisponible sur ce navigateur.';
    }
  }

  // ---------- installer l'appli ----------
  function viewInstall(first) {
    var tab = A.instTab || (isIOS() ? 'ios' : 'android');
    var step = function (n, txt, icon) { return '<div class="istep"><span class="inum">' + n + '</span><div style="flex:1">' + txt + '</div>' + (icon ? '<span class="iicon">' + icon + '</span>' : '') + '</div>'; };
    var h = '<div class="page" style="' + (first ? 'padding-top:32px' : '') + '">' +
      (first ? '' : '<div class="row"><a href="#/profile/help" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a></div>') +
      '<div class="col" style="align-items:center;text-align:center;gap:8px"><img src="icon.svg" alt="" width="72" height="72" style="border-radius:18px"><h1>Installe Hifz sur ton téléphone</h1>' +
      '<div class="muted small" style="line-height:1.55">Une icône sur l\'écran d\'accueil, en plein écran comme une vraie appli, qui marche aussi hors-ligne. Aucun store, rien à payer.</div></div>';
    if (isStandalone()) {
      h += '<div class="card" style="text-align:center"><b>C\'est déjà installé ✓</b><div class="muted small">Tu utilises Hifz comme une appli.</div></div>';
    } else {
      h += '<div class="seg"><button data-itab="android" class="' + (tab === 'android' ? 'on' : '') + '">Android</button><button data-itab="ios" class="' + (tab === 'ios' ? 'on' : '') + '">iPhone / iPad</button></div>';
      if (tab === 'android') {
        h += (A.bip ? '<button class="btn block" id="iNow">' + ic('down', 18) + ' Installer maintenant</button><div class="muted xs" style="text-align:center">Ou à la main :</div>' : '') +
          '<div class="card col" style="gap:12px">' + step(1, 'Ouvre <b>awabeleperdu.github.io/hifz</b> dans <b>Chrome</b>.', ic('phone', 20)) +
          step(2, 'Touche le menu <b>⋮</b> en haut à droite.', ic('dots', 20)) +
          step(3, 'Choisis <b>« Installer l\'application »</b> (ou « Ajouter à l\'écran d\'accueil »).', ic('down', 20)) +
          step(4, 'Confirme : l\'icône <b>Hifz</b> apparaît sur ton écran d\'accueil.', '<img src="icon.svg" alt="" width="24" height="24" style="border-radius:6px">') + '</div>';
      } else {
        h += '<div class="card col" style="gap:12px">' + step(1, 'Ouvre <b>awabeleperdu.github.io/hifz</b> dans <b>Safari</b> (pas dans Chrome, Instagram ou WhatsApp).', ic('phone', 20)) +
          step(2, 'Touche le bouton <b>Partager</b> (le carré avec une flèche), en bas de l\'écran.', ic('share', 20)) +
          step(3, 'Fais défiler et choisis <b>« Sur l\'écran d\'accueil »</b>.', ic('plus', 20)) +
          step(4, 'Touche <b>« Ajouter »</b> en haut à droite : l\'icône <b>Hifz</b> apparaît.', '<img src="icon.svg" alt="" width="24" height="24" style="border-radius:6px">') + '</div>' +
          '<div class="muted xs" style="line-height:1.5">Important sur iPhone : sans installation, iOS peut effacer tes téléchargements après quelques jours sans visite.</div>';
      }
    }
    h += first ? '<div class="row"><button class="btn ghost" id="iLater" style="flex:1">Plus tard</button><button class="btn" id="iDone" style="flex:1">Continuer</button></div>' : '';
    h += '</div>';
    mount(h, first ? null : 'user');
    bind('[data-itab]', 'click', function (el) { A.instTab = el.dataset.itab; viewInstall(first); });
    bind('#iNow', 'click', function () {
      if (!A.bip) return;
      A.bip.prompt();
      A.bip.userChoice.then(function (r) { if (r && r.outcome === 'accepted') { try { localStorage.setItem('hifz:installSeen', '1'); } catch (e) {} } A.bip = null; viewInstall(first); }).catch(function (e) { showError('Installation', e); });
    });
    var next = function () { try { localStorage.setItem('hifz:installSeen', '1'); } catch (e) {} route(); };
    bind('#iLater', 'click', next); bind('#iDone', 'click', next);
  }

  // ---------- tuto ----------
  var TOUR = [
    ['logo', 'Bienvenue sur Hifz', 'Mémoriser, réviser, lire et écouter le Coran, au même endroit. 3 écrans et c\'est parti.'],
    ['learn', 'Les 4 onglets', '<b>Apprendre</b> : ce que tu connais, ton programme et tes révisions.<br><b>Lire</b> : le Coran, page par page ou verset par verset.<br><b>Écouter</b> : les sourates complètes, comme une appli de musique.<br><b>Profil</b> : tes réglages.'],
    ['check', 'Première étape', 'On commence par indiquer les sourates que tu connais déjà : un toucher sur « Je connais » et c\'est noté. Ensuite, fixe ton objectif dans Apprendre › Programme.']
  ];
  function viewTour() {
    var i = A.tourI || 0, sl = TOUR[i], last = i === TOUR.length - 1;
    var art = sl[0] === 'logo' ? '<img src="icon.svg" alt="" width="96" height="96" style="border-radius:24px">' : '<div class="tour-ic">' + ic(sl[0], 46, 'var(--gold)') + '</div>';
    var h = '<div class="page tour"><div class="row between"><div class="obdots">' + TOUR.map(function (x, k) { return '<i class="' + (k <= i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<button class="btn sm ghost" id="tSkip">Passer</button></div>' +
      '<div class="col tour-body">' + art + '<h1>' + sl[1] + '</h1><p class="muted" style="line-height:1.75;margin:0;font-size:15px;text-align:left">' + sl[2] + '</p></div>' +
      '<div class="row">' + (i ? '<button class="btn ghost" id="tPrev" style="flex:1">Précédent</button>' : '') + '<button class="btn" id="tNext" style="flex:2">' + (last ? 'C\'est parti' : 'Suivant') + '</button></div></div>';
    mount(h, null);
    var end = function () { var st0 = Q.stats(A.arr); A.tourI = 0; D().profile.tour = true; Store.saveSoon(); if (!st0.mem && !st0.cours) { A.mapMode = 'quick'; location.hash = '#/map'; } else location.hash = '#/home'; route(); };
    bind('#tSkip', 'click', end);
    bind('#tPrev', 'click', function () { A.tourI = i - 1; viewTour(); });
    bind('#tNext', 'click', function () { if (last) end(); else { A.tourI = i + 1; viewTour(); } });
  }

  // ---------- questionnaire de première connexion ----------
  var OB_STEPS = ['theme', 'name', 'madhhab', 'riwaya', 'goal'];
  function obRiw(o) { return o.riwaya === 'warsh' || o.riwaya === 'qalun' ? o.riwaya : 'hafs'; }
  function viewWelcome() {
    var d = D();
    var o = A.ob || (A.ob = { i: 0, name: d.profile.name || '', madhhab: d.profile.madhhab || '', riwaya: S().riwaya || '', arabic: S().arabic || '', goal: d.profile.goal || '', reciter: '' });
    var step = OB_STEPS[o.i], last = o.i === OB_STEPS.length - 1;
    var ch = function (key, val, title, sub) {
      return '<button class="obc' + (o[key] === val ? ' on' : '') + '" data-k="' + key + '" data-v="' + esc(val) + '"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</button>';
    };
    var body = '';
    if (step === 'theme') {
      body = '<div class="ar-name" style="font-size:30px;text-align:center">السلام عليكم</div><h1 style="text-align:center">Bienvenue ! Choisis ton thème</h1>' +
        '<p class="muted small" style="text-align:center;margin:0">Touche un aperçu pour l\'essayer.</p>' + themeGrid(S().theme || 'nuit');
    } else if (step === 'name') {
      body = '<h1>Comment tu t\'appelles ?</h1>' +
        '<p class="muted" style="line-height:1.6;margin:0">3 petites questions et c\'est parti. Tout se change plus tard dans Profil.</p>' +
        '<label class="field">Ton prénom (facultatif)<input type="text" id="obName" value="' + esc(o.name) + '" autocomplete="given-name"></label>' +
        '<label class="check"><input type="checkbox" id="obNoAr"' + (o.arabic === 'none' ? ' checked' : '') + '>Je ne lis pas encore l\'arabe (afficher la phonétique)</label>';
    } else if (step === 'madhhab') {
      body = '<h1>Quelle école juridique suis-tu ?</h1><p class="muted small" style="margin:0">Le madhhab. Ça sert à adapter les conseils et les réglages par défaut.</p>' +
        ch('madhhab', 'maliki', 'Malikite', 'Maghreb, Afrique de l\'Ouest…') + ch('madhhab', 'hanafi', 'Hanafite', 'Turquie, sous-continent indien…') +
        ch('madhhab', 'shafii', 'Chafiite', 'Égypte, Asie du Sud-Est, Yémen…') + ch('madhhab', 'hanbali', 'Hanbalite', 'Péninsule arabique…') +
        ch('madhhab', 'unknown', 'Je ne sais pas', '') + ch('madhhab', 'private', 'Je préfère ne pas le dire', 'Aucune information enregistrée');
    } else if (step === 'riwaya') {
      body = '<h1>Dans quelle lecture apprends-tu ?</h1><p class="muted small" style="margin:0">La riwaya. Toutes sont authentiques, mais il vaut mieux mémoriser dans une seule.</p>' +
        ch('riwaya', 'hafs', 'Hafs \'an \'Asim', 'La plus répandue dans le monde (mushaf de Médine)') +
        ch('riwaya', 'warsh', 'Warsh \'an Nafi\'', 'Maroc, Algérie, Afrique de l\'Ouest') +
        ch('riwaya', 'qalun', 'Qalun \'an Nafi\'', 'Libye, une partie de la Tunisie') +
        ch('riwaya', 'unknown', 'Je ne sais pas', 'On part sur Hafs, modifiable dans Profil');
      if (o.madhhab === 'maliki') body += '<div class="card small" style="line-height:1.55;border-color:var(--partial)">Astuce : beaucoup de malikites du Maghreb apprennent en <b>Warsh</b>. Pour reconnaître un mushaf Warsh : écriture maghrébine où le <span class="ar-name">ف</span> a un point <b>en dessous</b> et le <span class="ar-name">ق</span> un seul point au-dessus, et Al-Fātiha lit « <span class="ar-name">مَلِكِ</span> » (sans alif) au verset 4. Demande à ton enseignant en cas de doute.</div>';
    } else if (step === 'arabic') {
      body = '<h1>Tu lis l\'arabe ?</h1>' + ch('arabic', 'fluent', 'Oui, couramment', '') + ch('arabic', 'slow', 'Oui, mais lentement', '') + ch('arabic', 'none', 'Pas encore', '');
      if (o.arabic === 'none') body += '<div class="card small muted" style="line-height:1.55">' + (obRiw(o) === 'hafs'
        ? 'On affichera la phonétique en aide, à côté du texte arabe. Attention : elle ne rend pas exactement les lettres (ع ح ق ض…) ni le tajwid. Apprendre à lire l\'arabe avec un enseignant reste le mieux, et tu pourras la désactiver ensuite.'
        : 'La phonétique n\'existe pas pour ' + RIW_NAME[obRiw(o)] + ' (elle suit Hafs). Tu t\'appuieras sur l\'audio verset par verset et la traduction.') + '</div>';
    } else if (step === 'goal') {
      body = '<h1>Ce que tu veux surtout faire</h1>' + ch('goal', 'memorize', 'Mémoriser', 'Objectif + programme jour par jour') + ch('goal', 'revise', 'Réviser ce que je connais', 'Marquer mes sourates, révision espacée') +
        ch('goal', 'read', 'Lire régulièrement', 'Marque-page, khatma') + ch('goal', 'listen', 'Écouter', 'Sourates complètes, playlists');
    } else {
      var list = Q.recitersFor(obRiw(o));
      if (!o.reciter || !list.some(function (x) { return x.id === o.reciter; })) o.reciter = list[0].id;
      body = '<h1>Ton récitateur pour apprendre</h1><p class="muted small" style="margin:0">Audio verset par verset (' + RIW_NAME[obRiw(o)] + ').' +
        (o.riwaya === 'qalun' ? ' Il n\'existe pas d\'audio verset par verset en Qalun : ce sont des récitations en Hafs, utilise-les surtout pour suivre.' : '') +
        ' Pour l\'écoute de sourates complètes, tu auras 244 récitateurs (dont Idris Abkar).</p>' +
        list.map(function (x) { return ch('reciter', x.id, esc(x.name), ''); }).join('');
    }
    var canNext = step === 'name' || step === 'theme' || !!o[step];
    var h = '<div class="page" style="padding-top:28px">' +
      '<div class="row between"><div class="obdots">' + OB_STEPS.map(function (x, i) { return '<i class="' + (i <= o.i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<button class="btn sm ghost" id="obSkip">Passer</button></div>' + body +
      '<div class="row" style="margin-top:8px">' + (o.i ? '<button class="btn ghost" id="obBack" style="flex:1">Retour</button>' : '') +
      '<button class="btn" id="obNext" style="flex:2"' + (canNext ? '' : ' disabled') + '>' + (last ? 'C\'est parti' : 'Continuer') + '</button></div></div>';
    mount(h, null);
    bind('.obc', 'click', function (el) { o[el.dataset.k] = el.dataset.v; if (!last) o.i++; viewWelcome(); });
    bind('[data-thp]', 'click', function (el) { S().theme = el.dataset.thp; applyTheme(el.dataset.thp); viewWelcome(); });
    bind('#obNoAr', 'change', function (el) { o.arabic = el.checked ? 'none' : ''; });
    bind('#obName', 'input', function (el) { o.name = el.value; });
    bind('#obBack', 'click', function () { o.i--; viewWelcome(); });
    bind('#obNext', 'click', function () { if (last) obFinish(o); else { o.i++; viewWelcome(); } });
    bind('#obSkip', 'click', function () { obFinish(o); });
  }
  function obFinish(o) {
    var d = D(), s = S(), riw = obRiw(o);
    if (o.name && o.name.trim()) d.profile.name = o.name.trim().slice(0, 30);
    d.profile.madhhab = o.madhhab || 'unknown'; d.profile.goal = o.goal || ''; d.profile.themeOk = true;
    s.riwaya = riw; s.arabic = o.arabic || '';
    s.translit = riw === 'hafs' && o.arabic === 'none';
    s.trans = true;
    var list = Q.recitersFor(riw);
    s.reciter = list.some(function (x) { return x.id === o.reciter; }) ? o.reciter : list[0].id;
    d.onboarded = true; A.ob = null; Store.saveSoon();
    if (riw !== 'hafs') { // favoris d'écoute : récitateurs disponibles dans cette lecture
      loadReciters().then(function (rc) {
        var pref = [178, 118, 51, 92, 30, 12, 102, 86];
        var ok = rc.filter(function (r) { return r.moshaf.some(function (m) { return RIW_RE[riw].test(m.name); }); });
        ok.sort(function (a, b) { var ia = pref.indexOf(a.id), ib = pref.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
        if (ok.length) { LS().fav = ok.slice(0, 6).map(function (r) { return r.id; }); Store.save(); }
      }).catch(function () {});
    }

    var target = { memorize: '#/map', revise: '#/map', read: '#/read', listen: '#/listen' }[o.goal] || '#/home';
    if (location.hash === target) route(); else location.hash = target;
  }

  // ---------- administration ----------
  // Sécurité : tout est vérifié par les règles Firestore (e-mail vérifié + mot de passe admin contrôlé côté serveur).
  // L'adresse du super-admin n'est écrite que dans les règles Firestore (pas dans ce code public) :
  // l'appli le reconnaît en lisant superCheck/<email>, autorisé seulement pour lui.
  function admIsSuper() {
    return Store.db().collection('superCheck').doc(admEmail()).get().then(function () { return true; }, function () { return false; });
  }
  var ADM = { users: null, admins: null, tab: 'over', open: null };
  function sha256Hex(s) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('Chiffrement indisponible (ouvre l\'appli en https)'));
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function admEmail() { return (Store.user && Store.user.email || '').toLowerCase(); }
  function admHash(pw) { return sha256Hex('hifz-admin|' + admEmail() + '|' + pw); }
  function admCheck() {
    A.isAdmin = false;
    if (Store.mode !== 'firebase' || !Store.user || !Store.user.email) return;
    if (!Store.user.emailVerified) return;
    Store.db().collection('admins').doc(admEmail()).get().then(function (d) {
      return d.exists || admIsSuper();
    }).then(function (ok) { if (ok) { A.isAdmin = true; if (A.view === 'profile') route(); } }).catch(function () {});
  }
  function admErr(e) {
    return e && e.code === 'permission-denied' ? 'Refusé (mot de passe incorrect, session expirée ou accès retiré).' : esc((e && (e.code || e.message)) || String(e));
  }
  // ouvre (ou renouvelle) la session admin : le serveur vérifie le mot de passe
  function admOpen(h) {
    return Store.db().collection('adminSessions').doc(Store.user.uid).set({ email: admEmail(), h: h, t: firebase.firestore.FieldValue.serverTimestamp() });
  }
  // demande le mot de passe admin avant une action sensible
  function admPwSheet(title, fn) {
    var ov = document.createElement('div'); ov.className = 'sheet-ov';
    ov.innerHTML = '<form class="sheet col" style="gap:10px"><b>' + esc(title) + '</b><div class="muted xs">Retape ton mot de passe admin pour confirmer.</div>' +
      '<input type="password" id="admPw2" autocomplete="current-password" placeholder="Mot de passe admin" required><div class="small" id="admPwE" style="color:var(--red-t)"></div>' +
      '<div class="row"><button type="button" class="btn ghost" id="admPwC" style="flex:1">Annuler</button><button class="btn" style="flex:1">Confirmer</button></div></form>';
    document.body.appendChild(ov);
    var close = function () { ov.remove(); };
    ov.querySelector('#admPwC').onclick = close;
    ov.querySelector('#admPw2').focus();
    ov.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var btn = ov.querySelector('button:not(.ghost)'); btn.disabled = true;
      admHash(ov.querySelector('#admPw2').value).then(function (h) { return admOpen(h); }).then(function () { close(); return fn(); })
        .catch(function (e) { btn.disabled = false; ov.querySelector('#admPwE').innerHTML = admErr(e); });
    };
  }
  function viewAdmin() {
    var head = '<div class="page"><div class="row"><a href="#/profile" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a><h1 style="font-size:21px;flex:1">Administration</h1></div>';
    var box = function (inner) { if (A.view === 'admin') mount(head + inner + '</div>', 'user'); };
    var u = Store.mode === 'firebase' && firebase.auth().currentUser;
    if (!u) return box('<div class="card">Indisponible en mode local : connecte-toi avec ton compte.</div>');
    if (!u.emailVerified) {
      box('<div class="card col" style="gap:10px;line-height:1.55"><b>Vérifie d\'abord ton adresse e-mail</b><div class="small muted">Par sécurité, l\'administration n\'est accessible qu\'avec une adresse vérifiée (' + esc(u.email || '') + '). Avec la connexion Google, c\'est automatique.</div>' +
        '<button class="btn" id="aVer">Envoyer l\'e-mail de vérification</button><button class="btn ghost" id="aVer2">J\'ai cliqué sur le lien</button></div>');
      bind('#aVer', 'click', function () { u.sendEmailVerification().then(function () { toast('E-mail envoyé à ' + u.email); }).catch(function (e) { showError('Vérification e-mail', e); }); });
      bind('#aVer2', 'click', function () { u.reload().then(function () { return u.getIdToken(true); }).then(function () { admCheck(); viewAdmin(); }).catch(function (e) { showError('Vérification e-mail', e); }); });
      return;
    }
    box('<div class="empty">Vérification de l\'accès…</div>');
    var db = Store.db(), email = admEmail();
    Promise.all([db.collection('admins').doc(email).get(), db.collection('adminSessions').doc(u.uid).get(), admIsSuper()]).then(function (r) {
      var me = r[0].exists ? r[0].data() : null, ss = r[1].exists ? r[1].data() : null, sup = r[2];
      if (!me && !sup) return box('<div class="card">Accès refusé : ce compte n\'est pas administrateur.</div>');
      ADM.role = sup ? 'super' : 'admin';
      if (!me || !me.pwh) return admSetPw(box, !me);
      var ok = ss && ss.email === email && ss.t && ss.t.toMillis() > Date.now() - 12 * 3600e3 + 120e3;
      if (!ok) return admLogin(box);
      admPanel(box);
    }).catch(function (e) { showError('Administration', e); box('<div class="card">Impossible de vérifier l\'accès : ' + admErr(e) + '<br><span class="muted xs">Les règles Firestore de la v15 sont-elles publiées ?</span></div>'); });
  }
  function admSetPw(box, create) {
    box('<form class="card col" id="aSet" style="gap:10px"><b>Choisis ton mot de passe admin</b><div class="small muted" style="line-height:1.5">Il est différent de ton mot de passe de connexion et te sera demandé pour ouvrir l\'administration et pour donner ou retirer un accès. Au moins 10 caractères. Il n\'est jamais stocké en clair.</div>' +
      '<input type="password" id="aP1" autocomplete="new-password" placeholder="Mot de passe admin" minlength="10" required><input type="password" id="aP2" autocomplete="new-password" placeholder="Confirme" minlength="10" required>' +
      '<div class="small" id="aE" style="color:var(--red-t)"></div><button class="btn">Enregistrer</button></form>');
    bind('#aSet', 'submit', function (f, e) {
      e.preventDefault();
      var p1 = document.getElementById('aP1').value, p2 = document.getElementById('aP2').value, E = document.getElementById('aE');
      if (p1.length < 10) { E.textContent = 'Au moins 10 caractères.'; return; }
      if (p1 !== p2) { E.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
      var ref = Store.db().collection('admins').doc(admEmail()), at = firebase.firestore.FieldValue.serverTimestamp(), h;
      admHash(p1).then(function (x) { h = x; return sha256Hex(h); }).then(function (pwh) {
        return create ? ref.set({ role: 'super', pwh: pwh, at: at }) : ref.update({ pwh: pwh, at: at });
      }).then(function () { return admOpen(h); }).then(function () { toast('Mot de passe admin enregistré'); viewAdmin(); })
        .catch(function (e) { showError('Mot de passe admin', e); E.innerHTML = admErr(e); });
    });
  }
  function admLogin(box) {
    box('<form class="card col" id="aLog" style="gap:10px"><b>Mot de passe admin</b><div class="small muted">La session reste ouverte 12 h sur cet appareil.</div>' +
      '<input type="password" id="aP" autocomplete="current-password" placeholder="Mot de passe admin" required><div class="small" id="aE" style="color:var(--red-t)"></div><button class="btn">Ouvrir</button></form>');
    bind('#aLog', 'submit', function (f, e) {
      e.preventDefault(); var E = document.getElementById('aE');
      admHash(document.getElementById('aP').value).then(admOpen).then(function () { ADM.users = null; viewAdmin(); }).catch(function (e) { E.innerHTML = admErr(e); });
    });
  }
  function ago(ms) {
    if (!ms) return '—';
    var m = (Date.now() - ms) / 60000;
    if (m < 2) return 'à l\'instant'; if (m < 60) return 'il y a ' + Math.round(m) + ' min';
    if (m < 1440) return 'il y a ' + Math.round(m / 60) + ' h'; if (m < 60 * 24 * 60) return 'il y a ' + Math.round(m / 1440) + ' j';
    return new Date(ms).toLocaleDateString('fr-FR');
  }
  function admLoadUsers() {
    return Store.db().collection('users').get({ source: 'server' }).then(function (q) {
      // un compte aux données bizarres ne doit pas casser tout le panneau : chaque fiche est lue à part
      ADM.users = q.docs.map(function (doc) {
        var d = doc.data() || {}, arr, st, gt = 'aucun';
        try { arr = Q.toArray(d.progress && typeof d.progress === 'object' ? d.progress : {}); st = Q.stats(arr); } catch (e) { arr = Q.toArray({}); st = Q.stats(arr); }
        try { if (d.goal && typeof d.goal === 'object') gt = goalTitle(d.goal); } catch (e) { gt = 'illisible'; }
        var kh = d.reading && d.reading.khatma ? +d.reading.khatma.n || 0 : 0;
        return { id: doc.id, d: d, st: st, gt: gt, kh: kh, last: d.t && d.t.toMillis ? d.t.toMillis() : 0, created: typeof d.createdAt === 'string' ? Date.parse(d.createdAt) || 0 : 0, size: JSON.stringify(d).length, arr: arr };
      }).sort(function (a, b) { return b.last - a.last; });
      ADM.loadedAt = Date.now();
    });
  }
  function admPanel(box) {
    var tabs = [['over', 'Résumé'], ['users', 'Utilisateurs']].concat(ADM.role === 'super' ? [['admins', 'Accès']] : []).concat([['secu', 'Sécurité']]);
    if (!tabs.some(function (x) { return x[0] === ADM.tab; })) ADM.tab = 'over';
    var seg = '<div class="seg">' + tabs.map(function (x) { return '<button data-atab="' + x[0] + '" class="' + (ADM.tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var go = function (inner) { box(seg + inner); bind('[data-atab]', 'click', function (el) { ADM.tab = el.dataset.atab; admPanel(box); }); };
    if ((ADM.tab === 'over' || ADM.tab === 'users') && !ADM.users) {
      go('<div class="empty">Chargement des comptes…</div>');
      admLoadUsers().then(function () { admPanel(box); }).catch(function (e) { showError('Liste des comptes', e); go('<div class="card">Lecture impossible : ' + admErr(e) + '</div>'); });
      return;
    }
    var refresh = '<button class="btn sm ghost" id="aRef">Actualiser</button>';
    var bindRef = function () { bind('#aRef', 'click', function () { ADM.users = null; ADM.admins = null; admPanel(box); }); };
    if (ADM.tab === 'over') {
      var U = ADM.users, now = Date.now(), H = 3600e3;
      var act = function (h) { return U.filter(function (x) { return x.last > now - h * H; }).length; };
      var size = U.reduce(function (a, x) { return a + x.size; }, 0) + U.length * 200;
      var mem = U.reduce(function (a, x) { return a + x.st.mem; }, 0);
      var a1 = act(24), a7 = act(24 * 7), a30 = act(24 * 30), n30 = U.filter(function (x) { return x.created > now - 30 * 24 * H; }).length;
      var riw = {}; U.forEach(function (x) { var r = String((x.d.settings && x.d.settings.riwaya) || 'hafs').slice(0, 12); riw[r] = (riw[r] || 0) + 1; });
      var top = {}; U.forEach(function (x) { for (var s = 1; s <= 114; s++) { var rr = Q.rangePct(x.arr, Q.surahRange(s)); if (rr.mem === rr.tot) top[s] = (top[s] || 0) + 1; } });
      var topL = Object.keys(top).sort(function (a, b) { return top[b] - top[a]; }).slice(0, 5);
      var estR = a1 * 6 + U.length, estW = a1 * 15; // estimation grossière
      var bar = function (v, max, label, val) { var p = Math.min(100, v / max * 100); return '<div class="col" style="gap:4px"><div class="row between small"><span>' + label + '</span><span class="muted">' + val + '</span></div><div class="bar"><i style="width:' + Math.max(p, v ? 1 : 0).toFixed(1) + '%;background:' + (p > 80 ? 'var(--red-t)' : 'var(--gold)') + '"></i></div></div>'; };
      var kb = function (b) { return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(b / 1024)) + ' Ko'; };
      go('<div class="row between"><span class="muted xs">Données lues ' + ago(ADM.loadedAt) + ' (' + U.length + ' lectures)</span>' + refresh + '</div>' +
        '<div class="stats3"><div class="stat"><span class="muted xs">Comptes</span><b>' + U.length + '</b></div><div class="stat"><span class="muted xs">Actifs 24 h</span><b>' + a1 + '</b></div><div class="stat"><span class="muted xs">Actifs 7 j</span><b>' + a7 + '</b></div></div>' +
        '<div class="stats3"><div class="stat"><span class="muted xs">Actifs 30 j</span><b>' + a30 + '</b></div><div class="stat"><span class="muted xs">Nouveaux 30 j</span><b>' + n30 + '</b></div><div class="stat"><span class="muted xs">Versets mémorisés</span><b>' + mem + '</b></div></div>' +
        '<div class="card col" style="gap:12px"><h2>Base de données (plan gratuit)</h2>' +
        bar(size, 1073741824, 'Stockage', kb(size) + ' / 1 Go') +
        bar(estR, 50000, 'Lectures aujourd\'hui (estimation)', '≈ ' + estR + ' / 50 000') +
        bar(estW, 20000, 'Écritures aujourd\'hui (estimation)', '≈ ' + estW + ' / 20 000') +
        '<div class="muted xs" style="line-height:1.5">Le stockage est calculé à partir des comptes. Firebase ne donne pas les compteurs exacts de lectures/écritures à une appli sans serveur : ce sont des estimations à partir des utilisateurs actifs. Chiffres exacts :</div>' +
        '<a class="btn sm ghost" target="_blank" rel="noopener" href="https://console.firebase.google.com/project/hifz-4ae99/firestore/databases/-default-/usage">Ouvrir la consommation dans Firebase</a></div>' +
        '<div class="card col small" style="gap:6px"><h2>Utilisation</h2><div>Lecture choisie : ' + Object.keys(riw).map(function (k) { return esc(k) + ' ' + riw[k]; }).join(' · ') + '</div>' +
        '<div>Progression moyenne : ' + (U.length ? Math.round(mem / U.length) : 0) + ' versets par compte</div>' +
        (topL.length ? '<div>Sourates les plus mémorisées : ' + topL.map(function (s) { return esc(Q.surahName(+s)) + ' (' + top[s] + ')'; }).join(', ') + '</div>' : '') + '</div>');
      bindRef(); return;
    }
    if (ADM.tab === 'users') {
      var h = '<div class="row between"><input type="text" id="aQ" placeholder="Chercher (nom, e-mail)…" style="flex:1">' + refresh + '</div><div class="muted xs">Le nom et l\'e-mail sont ceux enregistrés par l\'appli de chaque personne (ils ne sont pas vérifiés un par un).</div><div class="col" style="gap:6px" id="aUL">';
      ADM.users.forEach(function (x) {
        var p = x.d.profile || {}, open = ADM.open === x.id, g = x.d.goal;
        h += '<div class="card col auser" data-q="' + esc(((p.name || '') + ' ' + (p.email || '')).toLowerCase()) + '" style="gap:6px;padding:10px 12px">' +
          '<button class="row between aurow" data-uid="' + esc(x.id) + '" style="background:none;border:0;color:inherit;padding:0;text-align:left;width:100%"><div style="min-width:0;flex:1"><b>' + esc(p.name || 'Sans nom') + '</b><div class="muted xs" style="overflow:hidden;text-overflow:ellipsis">' + esc(p.email || x.id) + '</div></div>' +
          '<div style="text-align:right"><b>' + pct(x.st.pctVerses) + ' %</b><div class="muted xs">' + ago(x.last) + '</div></div></button>';
        if (open) h += '<div class="small col" style="gap:3px;border-top:1px solid var(--line);padding-top:8px">' +
          '<div>Versets : ' + x.st.mem + ' mémorisés, ' + x.st.cours + ' en cours · juz complets : ' + x.st.juzDone + '</div>' +
          '<div>Inscrit : ' + (x.created ? new Date(x.created).toLocaleDateString('fr-FR') : '—') + ' · dernière activité : ' + ago(x.last) + '</div>' +
          '<div>Lecture : ' + esc((x.d.settings && x.d.settings.riwaya) || 'hafs') + ' · objectif : ' + esc(x.gt) + '</div>' +
          '<div>Khatmas : ' + x.kh + ' · taille : ' + Math.round(x.size / 1024 * 10) / 10 + ' Ko</div>' +
          '<button class="btn sm ghost" data-adel="' + esc(x.id) + '" style="color:var(--red-t);align-self:flex-start;margin-top:6px">Supprimer les données de ce compte</button></div>';
        h += '</div>';
      });
      go(h + '</div>' + (ADM.users.length ? '' : '<div class="empty">Aucun compte.</div>'));
      bindRef();
      bind('.aurow', 'click', function (el) { ADM.open = ADM.open === el.dataset.uid ? null : el.dataset.uid; var y = window.scrollY; admPanel(box); window.scrollTo(0, y); });
      bind('#aQ', 'input', function (el) { var q = el.value.trim().toLowerCase(); $app.querySelectorAll('.auser').forEach(function (c) { c.style.display = !q || c.dataset.q.indexOf(q) >= 0 ? '' : 'none'; }); });
      bind('[data-adel]', 'click', function (el) {
        var id = el.dataset.adel;
        if (!confirm('Supprimer la progression enregistrée en ligne pour ce compte ?\n\nAttention : si la personne a encore l\'appli sur son téléphone, sa copie peut être renvoyée. Pour bloquer un compte, désactive-le dans la console Firebase › Authentication.')) return;
        admPwSheet('Supprimer les données', function () {
          return Store.db().collection('users').doc(id).delete().then(function () { ADM.users = ADM.users.filter(function (x) { return x.id !== id; }); toast('Données supprimées'); admPanel(box); });
        });
      });
      return;
    }
    if (ADM.tab === 'admins') {
      if (!ADM.admins) {
        go('<div class="empty">Chargement…</div>');
        Store.db().collection('admins').get({ source: 'server' }).then(function (q) { ADM.admins = q.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); admPanel(box); })
          .catch(function (e) { showError('Liste des admins', e); go('<div class="card">Lecture impossible : ' + admErr(e) + '</div>'); });
        return;
      }
      var hh = '<form class="card col" id="aAdd" style="gap:8px"><b>Donner l\'accès admin</b><input type="email" id="aEm" placeholder="adresse e-mail" required><button class="btn">Autoriser</button>' +
        '<div class="muted xs" style="line-height:1.5">La personne se connecte à Hifz avec cette adresse (vérifiée, la connexion Google est la plus simple), va dans Profil › Administration et choisit son propre mot de passe admin. Elle voit les comptes et la consommation, mais ne peut pas donner d\'accès.</div></form><div class="col" style="gap:6px">';
      ADM.admins.forEach(function (x) {
        hh += '<div class="card row between" style="padding:10px 12px"><div style="min-width:0"><b>' + esc(x.id) + '</b><div class="muted xs">' + (x.role === 'super' ? 'super-admin' : 'admin · ' + (x.pwh ? 'mot de passe choisi' : 'pas encore connecté')) + '</div></div>' +
          (x.role === 'super' ? '' : '<button class="btn sm ghost" data-arm="' + esc(x.id) + '" style="color:var(--red-t)">Retirer</button>') + '</div>';
      });
      go(hh + '</div>');
      bind('#aAdd', 'submit', function (f, e) {
        e.preventDefault();
        var em = document.getElementById('aEm').value.trim().toLowerCase();
        if (!/^[^@\/ ]+@[^@\/ ]+\.[^@\/ ]+$/.test(em)) { toast('Adresse e-mail invalide'); return; }
        if (em === admEmail()) { toast('C\'est déjà toi'); return; }
        admPwSheet('Autoriser ' + em, function () {
          return Store.db().collection('admins').doc(em).set({ role: 'admin', by: admEmail(), at: firebase.firestore.FieldValue.serverTimestamp() }).then(function () { ADM.admins = null; toast(em + ' est autorisé'); admPanel(box); });
        });
      });
      bind('[data-arm]', 'click', function (el) {
        var em = el.dataset.arm;
        admPwSheet('Retirer l\'accès de ' + em, function () {
          return Store.db().collection('admins').doc(em).delete().then(function () { ADM.admins = null; toast('Accès retiré'); admPanel(box); });
        });
      });
      return;
    }
    // sécurité
    go('<form class="card col" id="aChg" style="gap:8px"><b>Changer mon mot de passe admin</b><input type="password" id="aN1" autocomplete="new-password" placeholder="Nouveau (10 caractères min.)" minlength="10" required><input type="password" id="aN2" autocomplete="new-password" placeholder="Confirme" minlength="10" required><div class="small" id="aE" style="color:var(--red-t)"></div><button class="btn">Changer</button></form>' +
      '<div class="card col" style="gap:8px"><b>Session</b><div class="small muted">Ouverte 12 h sur cet appareil. Ferme-la si tu prêtes ton téléphone.</div><button class="btn ghost" id="aClose">Fermer la session admin</button></div>');
    bind('#aChg', 'submit', function (f, e) {
      e.preventDefault();
      var p1 = document.getElementById('aN1').value, p2 = document.getElementById('aN2').value, E = document.getElementById('aE');
      if (p1.length < 10) { E.textContent = 'Au moins 10 caractères.'; return; }
      if (p1 !== p2) { E.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
      admPwSheet('Mot de passe actuel', function () {
        var h; return admHash(p1).then(function (x) { h = x; return sha256Hex(h); }).then(function (pwh) {
          return Store.db().collection('admins').doc(admEmail()).update({ pwh: pwh, at: firebase.firestore.FieldValue.serverTimestamp() });
        }).then(function () { return admOpen(h); }).then(function () { toast('Mot de passe admin changé'); admPanel(box); });
      });
    });
    bind('#aClose', 'click', function () {
      Store.db().collection('adminSessions').doc(Store.user.uid).delete().then(function () { ADM.users = null; ADM.admins = null; toast('Session fermée'); location.hash = '#/profile'; })
        .catch(function (e) { showError('Fermer la session', e); });
    });
  }

  // ---------- RGPD ----------
  function viewConsent() {
    var h = '<div class="page" style="padding-top:40px"><h1>Avant de continuer</h1>' +
      '<p class="muted" style="line-height:1.6;margin:0">Hifz enregistre ta progression (versets, révisions, lecture, écoute) et, si tu le choisis, ton école juridique et ta lecture. ' +
      'Comme il s\'agit d\'une appli de pratique religieuse, ces données sont considérées comme <b>sensibles</b> (RGPD) : on a besoin de ton accord explicite.</p>' +
      '<div class="card small" style="line-height:1.6">Elles servent uniquement à faire fonctionner l\'appli, ne sont ni vendues, ni partagées, ni utilisées pour de la publicité. Tu peux les exporter ou tout supprimer à tout moment depuis Profil.</div>' +
      '<a href="#/privacy">Lire la politique de confidentialité</a>' +
      '<button class="btn block" id="cOk">J\'accepte</button><button class="btn ghost block" id="cNo">Je refuse (supprimer mon compte)</button></div>';
    mount(h, null);
    bind('#cOk', 'click', function () { D().consent = { at: new Date().toISOString(), v: 1 }; Store.saveSoon(); route(); });
    bind('#cNo', 'click', function () { deleteAccountFlow(); });
  }
  function deleteAccountFlow() {
    var w = prompt('Ça efface définitivement ton compte, ta progression, tes playlists et tes téléchargements sur cet appareil. Écris SUPPRIMER pour confirmer :', '');
    if (w === null) return;
    if (w.trim().toUpperCase() !== 'SUPPRIMER') { toast('Suppression annulée'); return; }
    stopAudio(); spStop();
    Store.deleteAccount().then(function () {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('hifz:') === 0 || k.indexOf('qtext3:') === 0 || k.indexOf('qtaj:') === 0) localStorage.removeItem(k); });
      var done = function () { alert('Ton compte et tes données ont été supprimés.'); location.hash = ''; location.reload(); };
      if (window.caches) caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('hifz-audio') === 0 || k.indexOf('hifz-surah') === 0 || k.indexOf('hifz-data') === 0 || k.indexOf('hifz-text') === 0; }).map(function (k) { return caches.delete(k); })); }).then(done, done);
      else done();
    }).catch(function (e) { showError('Suppression du compte', e); });
  }
  function viewPrivacy() {
    var back = Store.data ? '#/profile' : '#/home';
    var h = '<div class="page"><div class="row"><a href="' + back + '" class="iconbtn" aria-label="Retour">' + ic('back', 20) + '</a><h1 style="font-size:21px">Confidentialité et sources</h1></div>' +
      '<div class="card col small" style="line-height:1.6;gap:8px"><h2>Ce qui est enregistré</h2>' +
      '<div>• Ton e-mail (ou compte Google) et ton prénom, pour te connecter.</div>' +
      '<div>• Ta progression : versets mémorisés, objectif, révisions, points faibles, lecture (marque-page, khatma), écoute (favoris, playlists, positions).</div>' +
      '<div>• Tes réglages : école juridique (ou « je préfère ne pas le dire »), lecture (riwaya), récitateur, affichage.</div>' +
      '<div>• L\'administrateur de l\'appli peut voir ton e-mail, ton prénom et ta progression (gestion des comptes et statistiques d\'utilisation). Il ne voit jamais ton mot de passe.</div>' +
      '<div>Rien d\'autre : pas de localisation, pas de contacts, pas de publicité, pas de pistage.</div></div>' +
      '<div class="card col small" style="line-height:1.6;gap:8px"><h2>Où et pourquoi</h2>' +
      '<div>Les données sont stockées chez Google Firebase (base de données en Europe, région eur3 ; connexion via Firebase Authentication). Elles servent uniquement à faire fonctionner l\'appli et à synchroniser tes appareils. Base légale : ton consentement explicite (données liées à la pratique religieuse, art. 9 RGPD).</div>' +
      '<div>Les téléchargements hors-ligne restent sur ton appareil.</div></div>' +
      '<div class="card col small" style="line-height:1.6;gap:8px"><h2>Tes droits</h2>' +
      '<div>Accès et portabilité : Profil › Exporter (JSON). Modification : directement dans l\'appli. Effacement : Profil › Supprimer mon compte et mes données (immédiat et définitif). Tu peux aussi saisir la CNIL (cnil.fr).</div>' +
      '<div>Contact : [ADRESSE E-MAIL DE CONTACT À COMPLÉTER]</div></div>' +
      '<div class="card col small" style="line-height:1.6;gap:8px"><h2>Services tiers</h2>' +
      '<div>Pour afficher le texte et jouer l\'audio, ton appareil contacte directement ces services (ils voient ton adresse IP, comme pour n\'importe quel site) :</div>' +
      '<div>• Texte et traduction : api.alquran.cloud ; texte Warsh/Qalun : quran-api de fawazahmed0 (via cdn.jsdelivr.net).</div>' +
      '<div>• Audio verset par verset : everyayah.com (secours : cdn.islamic.network). Sourates complètes : mp3quran.net.</div>' +
      '<div>• Polices : Google Fonts. Code Firebase : gstatic.com.</div></div>' +
      '<div class="card col small" style="line-height:1.6;gap:8px"><h2>Sources et crédits</h2>' +
      '<div>Traduction française : Muhammad Hamidullah. Texte arabe : Tanzil (via alquran.cloud). Récitations : voir les récitateurs dans l\'appli. Ces ressources sont utilisées gratuitement à des fins non commerciales ; elles restent la propriété de leurs auteurs.</div></div></div>';
    mount(h, Store.data ? 'user' : null);
  }
  function iosBanner() {
    var ua = navigator.userAgent || '', ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var standalone = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (!ios || standalone || localStorage.getItem('hifz:iosTip') || !localStorage.getItem('hifz:installSeen')) return '';
    return '<div class="card col small" id="iosTip" style="line-height:1.55;border-color:var(--partial)"><div class="row between"><b>Sur iPhone : installe l\'appli</b><button class="iconbtn sm" id="iosX" aria-label="Fermer">' + ic('x', 14) + '</button></div>' +
      '<div class="muted"><a href="#/install">Voir comment faire</a> : dans Safari, bouton Partager puis « Sur l\'écran d\'accueil ». Sinon, iOS peut effacer tes téléchargements et ton cache après quelques jours sans visite, et l\'audio en arrière-plan est moins fiable.</div></div>';
  }

  // ---------- texte du Coran téléchargé automatiquement (lecture sans connexion) ----------
  function textAllLine() {
    var st = Q.textAll;
    if (st.running) return 'Téléchargement du texte : ' + st.done + ' / 114 sourates…';
    if (st.err) return 'Téléchargement interrompu (' + esc(st.err.message || String(st.err)) + '). Il reprendra tout seul avec internet.';
    var ok = null; try { ok = localStorage.getItem('hifz:textAll'); } catch (e) {}
    if (ok === RIW()) return 'Les 114 sourates (arabe, traduction, phonétique) sont sur ton téléphone : la lecture marche sans connexion. ✓';
    return 'Le texte des 114 sourates se télécharge tout seul dès que tu as internet (environ 5 à 10 Mo).';
  }
  function autoTextDownload(manual) {
    if (navigator.onLine === false) { if (manual) toast('Pas de connexion : réessaie avec internet'); return; }
    var ok = null; try { ok = localStorage.getItem('hifz:textAll'); } catch (e) {}
    if (ok === RIW() && !manual) return;
    var upd = function () { var el = document.getElementById('pTxt'); if (el) el.textContent = textAllLine(); };
    Q.downloadAllText(RIW(), upd).then(function () { upd(); if (manual || ok !== RIW()) toast('Coran disponible hors-ligne ✓'); }, function (e) { upd(); if (manual) showError('Téléchargement du texte du Coran', e); });
    upd();
  }

  // ---------- hors-ligne sans aucune donnée sur l'appareil ----------
  function viewOfflineWait() {
    mount('<div class="page" style="padding-top:64px;gap:18px;align-items:center;text-align:center">' +
      '<img src="icon.svg" alt="" width="72" height="72" style="border-radius:18px"><h1>Pas de connexion</h1>' +
      '<div class="muted" style="font-size:15px;max-width:340px">Hifz n\'a pas encore été gardé sur cet appareil. Ouvre-le une fois avec internet : ensuite, il s\'ouvrira aussi sans réseau.</div>' +
      '<button class="btn" id="offRetry" type="button">Réessayer</button>' +
      '<div class="muted small">La page se recharge toute seule dès que le réseau revient.</div></div>');
    bind('#offRetry', 'click', function () { location.reload(); });
  }
  window.addEventListener('offline', function () { if (Store.data) toast('Hors connexion — tes changements seront envoyés au retour du réseau'); });
  window.addEventListener('online', function () { if (Store.data) toast('Connexion retrouvée ✓'); });

  // ---------- routeur ----------
  function route() {
    if ((location.hash || '').indexOf('#/privacy') === 0) { A.view = 'privacy'; viewPrivacy(); return; }
    if (!Store.data && Store.offlineWait && Store.user) { A.view = 'offline'; viewOfflineWait(); return; }
    if (!Store.data) { stopAudio(); spStop(); A.view = 'auth'; viewAuth(); return; }
    if (!A.arr) rebuildArr();
    var parts = (location.hash || '#/home').slice(2).split('/');
    var v = parts[0] || 'home';
    if (!D().consent) {
      var pre = localStorage.getItem('hifz:preconsent');
      if (pre) { D().consent = { at: pre, v: 1 }; localStorage.removeItem('hifz:preconsent'); Store.saveSoon(); }
      else { A.view = 'consent'; viewConsent(); return; }
    }
    if (!D().onboarded || v === 'welcome') { A.view = 'welcome'; try { viewWelcome(); } catch (e) { showError('Questionnaire', e); } return; }
    applyTheme(S().theme);
    if (!D().profile.themeOk && v !== 'install' && v !== 'tour' && v !== 'privacy') { A.view = 'themepick'; viewThemePick(); return; }
    if (!isStandalone() && !localStorage.getItem('hifz:installSeen') && v !== 'install' && v !== 'tour') { A.view = 'install1'; viewInstall(true); return; }
    if (!D().profile.tour && v !== 'tour' && v !== 'install') { A.view = 'tour'; viewTour(); return; }
    if (v !== 'goal') A.draft = null;
    if (v !== 'profile') Store.onSaveState = function () {};
    try {
      if (v === 's') { A.view = 'surah:' + (+parts[1]); A.sel = +parts[2] || null; viewSurah(+parts[1], +parts[2] || 1); }
      else if (v === 'read') {
        if (parts[1]) { A.view = 'read:' + (+parts[1]); viewReader(+parts[1], +parts[2] || 1); }
        else { A.view = 'read'; viewReadHome(); }
      }
      else if (v === 'mushaf') { A.view = 'mushaf:' + Math.max(1, Math.min(604, +parts[1] || 1)); viewMushaf(+parts[1] || 1); }
      else if (v === 'stats') { A.view = 'stats'; viewStats(); }
      else if (v === 'admin') { A.view = 'admin'; viewAdmin(); }
      else if (v === 'listen') {
        var sub = parts[1] || '';
        if (sub === 'reciters') { A.view = 'reciters'; viewReciters(); }
        else if (sub === 'r') { A.view = 'r:' + (+parts[2]); viewReciter(+parts[2]); }
        else if (sub === 'p') { A.view = 'p:' + parts[2]; viewPlaylist(parts[2]); }
        else if (sub === 'now') { A.view = 'now'; viewNow(); }
        else if (sub === 'portions') { A.view = 'portions'; viewListen(); }
        else { A.view = 'listen'; viewListenHome(); }
      }
      else if (v === 'map') { A.view = 'map'; viewMap(); }
      else if (v === 'goal') { A.view = 'goal'; viewGoal(); }
      else if (v === 'review') { A.view = 'review'; viewReview(); }
      else if (v === 'profile') { A.view = parts[1] ? 'profile:' + parts[1] : 'profile'; viewProfile(parts[1]); }
      else if (v === 'install') { A.view = 'install'; viewInstall(false); }
      else if (v === 'tour') { A.view = 'tour'; A.tourI = 0; viewTour(); }
      else { A.view = 'home'; viewHome(); }
    } catch (e) { showError('Affichage de « ' + v + ' »', e); }
  }
  window.addEventListener('hashchange', route);
  $app.addEventListener('click', function (e) {
    var hx = e.target.closest('[data-hintx]');
    if (hx) {
      var l = hintsSeen(); if (l.indexOf(hx.dataset.hintx) < 0) l.push(hx.dataset.hintx);
      try { localStorage.setItem('hifz:hints', JSON.stringify(l)); } catch (er) {}
      var box = hx.closest('.hint'); if (box) box.remove(); return;
    }
    var b = e.target.closest('button[data-go]'); if (b && location.hash !== b.dataset.go) location.hash = b.dataset.go;
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function (e) { showError('Mode hors-ligne (service worker)', e); });
  }
  Store.onRemote = function () {
    rebuildArr();
    if (['home', 'map', 'goal', 'review', 'profile', 'listen', 'read', 'stats'].indexOf(A.view) >= 0) route();
    else toast('Mis à jour depuis un autre appareil');
  };
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  Store.onAuthReady = function () { admCheck(); };
  Store.init(function () {
    A.arr = null; admCheck(); route();
    if (Store.data) setTimeout(function () { autoTextDownload(false); }, 4000);
  });
  window.addEventListener('online', function () { if (Store.data) setTimeout(function () { autoTextDownload(false); }, 3000); });
})();
