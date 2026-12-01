// Interface de l'appli Hifz : routes, écrans, lecteur audio, objectifs, révisions.
(function () {
  'use strict';
  var $app = document.getElementById('app');
  var A = { arr: null, view: '', mapMode: 'juz', mapSel: null, brush: 2, testMode: false, surahCache: {}, authMode: 'login', readSession: {}, io: null, lastTimer: null };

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
  function toast(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2200);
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
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  function ic(n, size, color) {
    return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>';
  }

  // ---------- progression ----------
  function rebuildArr() { A.arr = Q.toArray(D().progress); }
  function logAdd(key, n) {
    var t = today(); var L = D().log[t] || (D().log[t] = { l: 0, r: 0 }); L[key] = (L[key] || 0) + n;
  }
  function firstFreeDue(counts, max) {
    var d = addDays(today(), 1);
    for (var i = 0; i < 400; i++) { if ((counts[d] || 0) < max) return d; d = addDays(d, 1); }
    return d;
  }
  // Change l'état d'une liste de versets (index globaux) et tient à jour révisions + journal
  function setStatus(list, val, opts) {
    var arr = A.arr, d = D(), learned = 0, touched = {}, t = today();
    var counts = {}; Object.keys(d.reviews).forEach(function (p) { var due = d.reviews[p].due; counts[due] = (counts[due] || 0) + 1; });
    list.forEach(function (gi) {
      var old = arr[gi]; if (old === val) return;
      arr[gi] = val; touched[Q.pageOf(gi)] = 1;
      if (val === 2) learned++;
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
    if (learned && (list.length <= 20 || opts && opts.log)) logAdd('l', learned);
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
    var info = { total: target.length, remainingList: remaining, remaining: remaining.length, done: target.length - remaining.length };
    if (goal.type === 'free') { info.per = Math.max(1, goal.perDay || 3); info.sessions = Math.ceil(info.remaining / info.per); }
    else {
      info.sessions = Math.max(1, sessionsBetween(today(), goal.deadline, goal.days));
      info.per = Math.max(1, Math.ceil(info.remaining / info.sessions));
      info.late = goal.deadline < today();
    }
    return info;
  }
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
      g.today = { date: t, list: info.remainingList.slice(0, info.per) };
      Store.save();
    }
    var list = g.today.list, done = list.filter(function (gi) { return A.arr[gi] === 2; }).length;
    return { list: list, done: done, finished: list.length > 0 && done === list.length, empty: list.length === 0 };
  }
  function nextSessions(goal, n) {
    var info = goalInfo(goal), q = info.remainingList, out = [], d = today(), k = 0;
    for (var i = 0; i < 60 && out.length < n && k < q.length; i++) {
      if (goal.type === 'free' || goal.days[wdIdx(d)]) { var part = q.slice(k, k + info.per); k += info.per; out.push({ date: d, label: labelRange(part) }); }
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
    var items = [['home', '#/home', 'Accueil'], ['read', '#/read', 'Lire'], ['map', '#/map', 'Carte'], ['goal', '#/goal', 'Programme'], ['review', '#/review', 'Révision'], ['user', '#/profile', 'Profil']];
    return '<nav class="tabs"><div class="in">' + items.map(function (it) {
      return '<a href="' + it[1] + '" class="' + (on === it[0] ? 'on' : '') + '">' + ic(it[0]) + it[2] + '</a>';
    }).join('') + '</div></nav>';
  }
  function mount(html, on) {
    if (A.io) { A.io.disconnect(); A.io = null; }
    $app.innerHTML = html + (on ? nav(on) : '');
    window.scrollTo(0, 0);
  }
  function bind(sel, ev, fn) { $app.querySelectorAll(sel).forEach(function (el) { el.addEventListener(ev, safe('Action', function (e) { fn(el, e); })); }); }

  // ---------- écran connexion ----------
  function viewAuth() {
    var signup = A.authMode === 'signup';
    mount('<div class="page" style="padding-top:48px;gap:22px">' +
      '<div class="col logo" style="align-items:center;gap:10px">' +
      '<svg width="68" height="68" viewBox="0 0 72 72" aria-hidden="true"><rect x="10" y="10" width="52" height="52" rx="6" fill="none" stroke="#D9B26F" stroke-width="2"/><rect x="10" y="10" width="52" height="52" rx="6" fill="none" stroke="#D9B26F" stroke-width="2" transform="rotate(45 36 36)"/><circle cx="36" cy="36" r="9" fill="#D9B26F"/></svg>' +
      '<div class="ar-name" style="font-size:30px;line-height:1">حفظ</div><h1>Hifz</h1>' +
      '<div class="muted" style="font-size:14px;text-align:center">Suis ta mémorisation du Coran, verset par verset.</div></div>' +
      '<form id="authf" class="col" style="gap:12px">' +
      (signup ? '<label class="field">Prénom<input type="text" id="aname" autocomplete="given-name"></label>' : '') +
      '<label class="field">E-mail<input type="email" id="aemail" autocomplete="email" required></label>' +
      '<label class="field">Mot de passe<input type="password" id="apw" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" required minlength="6"></label>' +
      '<div class="row between"><label class="check"><input type="checkbox" id="arem" checked>Se souvenir de moi</label>' +
      (signup ? '' : '<a href="#" id="forgot" class="small">Mot de passe oublié ?</a>') + '</div>' +
      '<button class="btn block" type="submit">' + (signup ? 'Créer mon compte' : 'Se connecter') + '</button></form>' +
      '<div class="row muted small"><hr class="sep" style="flex:1">ou<hr class="sep" style="flex:1"></div>' +
      '<button class="btn ghost block" id="google" type="button">Continuer avec Google</button>' +
      '<div class="muted" style="text-align:center;font-size:14px;margin-top:auto">' +
      (signup ? 'Déjà un compte ? <a href="#" id="swap">Se connecter</a>' : 'Pas encore de compte ? <a href="#" id="swap">Créer un compte</a>') + '</div></div>');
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
    return '<svg width="116" height="116" viewBox="0 0 120 120" role="img" aria-label="' + pct(p) + ' % du Coran"><circle cx="60" cy="60" r="50" fill="none" stroke="#24332B" stroke-width="10"/>' +
      (len > 0 ? '<circle cx="60" cy="60" r="50" fill="none" stroke="#D9B26F" stroke-width="10" stroke-dasharray="' + Math.max(len, 1).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 60 60)" stroke-linecap="round"/>' : '') +
      '<text x="60" y="60" text-anchor="middle" fill="#EEF2EE" font-family="Inter" font-size="' + (p >= 10 ? 22 : 24) + '" font-weight="700">' + pct(p) + '%</text>' +
      '<text x="60" y="78" text-anchor="middle" fill="#A3B1A9" font-family="Inter" font-size="11">du Coran</text></svg>';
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
      '<div class="pill">' + ic('flame', 16, '#D9B26F') + streak() + ' j</div></div>' +
      (Store.mode === 'local' ? '<div class="card small muted">Mode local : pas encore de Firebase configuré, tes données restent sur cet appareil.</div>' : '') +
      '<div class="card row" style="gap:16px">' + ring(main) +
      '<div class="col" style="gap:8px;flex:1"><div><div style="font-size:22px;font-weight:700">' + st.mem + ' <span class="muted" style="font-size:13px;font-weight:500">versets</span></div>' +
      '<div class="muted small">sur 6 236 · ' + pct(st.pages) + ' pages sur 604</div>' +
      '<div class="muted xs" style="margin-top:2px">' + (mode === 'pages' ? pct(st.pctVerses) + ' % en nombre de versets' : pct(st.pctPages) + ' % en pages') + '</div></div>' +
      '<div class="small row"><span class="sw" style="background:#D9B26F"></span>Mémorisé · ' + st.surahsDone + ' sourates</div>' +
      '<div class="small row"><span class="sw" style="background:#6B5A33"></span>En cours · ' + st.cours + ' versets</div></div></div>';

    h += '<h2>Aujourd\'hui</h2>';
    if (!d.goal) {
      h += '<a class="card link alt" href="#/goal"><div class="icon-box" style="background:rgba(217,178,111,.14)">' + ic('goal', 22, '#D9B26F') + '</div><div style="flex:1"><div style="font-weight:600">Fixe ton objectif</div><div class="muted small">L\'appli te calcule un programme jour par jour</div></div>' + ic('next', 18, '#A3B1A9') + '</a>';
    } else if (portion.rest) {
      h += '<div class="card alt"><div style="font-weight:600">Jour de repos</div><div class="muted small">Pas de nouveau verset aujourd\'hui, profites-en pour réviser.</div></div>';
    } else if (portion.empty) {
      h += '<div class="card alt"><div style="font-weight:600">Objectif atteint, ma shaa Allah</div><div class="muted small">Fixe-toi un nouvel objectif dans Programme.</div></div>';
    } else {
      var first = Q.sa(portion.list[0]);
      h += '<div class="card alt col" style="gap:12px"><div class="row" style="gap:14px"><div class="icon-box" style="background:rgba(217,178,111,.14)">' + ic(portion.finished ? 'check' : 'plus', 22, '#D9B26F') + '</div>' +
        '<div style="flex:1"><div class="muted small">Nouveau · ' + portion.list.length + ' verset' + (portion.list.length > 1 ? 's' : '') + (portion.finished ? ' · fait ✓' : '') + '</div>' +
        '<div style="font-weight:600;margin-top:2px">' + esc(labelRange(portion.list)) + '</div></div>' +
        '<div class="ar-name" style="font-size:22px">' + esc(Q.surahAr(first[0])) + '</div></div>' +
        '<div class="row"><a class="btn sm ghost" style="flex:1" href="#/s/' + first[0] + '/' + first[1] + '">Ouvrir et écouter</a>' +
        (portion.finished ? '' : '<button class="btn sm" style="flex:1" id="learned">' + ic('check', 16) + ' J\'ai appris</button>') + '</div></div>';
    }
    var rvDone = rv.doneToday.length;
    h += '<a class="card link alt" href="#/review"><div class="icon-box" style="background:rgba(78,201,148,.14)">' + ic('review', 22, '#4EC994') + '</div><div style="flex:1">' +
      '<div class="muted small">Révision · ' + (rv.list.length ? rv.list.length + ' page' + (rv.list.length > 1 ? 's' : '') + ' · ~' + rv.list.length * 4 + ' min' : (rvDone ? rvDone + ' faite' + (rvDone > 1 ? 's' : '') + ' ✓' : 'rien à réviser')) + '</div>' +
      '<div style="font-weight:600;margin-top:2px">' + (rv.list.length ? esc(rv.list.slice(0, 2).map(function (p) { return pageLabel(+p); }).join(' · ')) : (st.mem ? 'Tout est à jour' : 'Marque ce que tu connais déjà')) + '</div></div>' + ic('next', 18, '#A3B1A9') + '</a>';

    var rl = d.reading && d.reading.last;
    h += '<a class="card link alt" href="#/read' + (rl ? '/' + rl.s + '/' + rl.a : '') + '"><div class="icon-box" style="background:rgba(127,179,240,.14)">' + ic('book', 22, '#7FB3F0') + '</div><div style="flex:1">' +
      '<div class="muted small">Lecture' + (d.log[today()] && d.log[today()].rd ? ' · ' + d.log[today()].rd + ' versets lus aujourd\'hui' : '') + '</div>' +
      '<div style="font-weight:600;margin-top:2px">' + (rl ? 'Reprendre : ' + esc(Q.surahName(rl.s)) + ' · v. ' + rl.a : 'Lire le Coran') + '</div></div>' + ic('next', 18, '#A3B1A9') + '</a>';
    if (d.goal) {
      var gi = goalInfo(d.goal), gp = gi.total ? gi.done / gi.total * 100 : 0;
      h += '<a class="card col" href="#/goal" style="text-decoration:none;color:inherit;gap:10px"><div class="row between"><div style="font-size:14px;font-weight:600">Objectif · ' + esc(goalTitle(d.goal)) + '</div>' +
        '<div style="font-size:13px;color:#D9B26F;font-weight:600;white-space:nowrap">' + Math.round(gp) + ' %</div></div>' +
        '<div class="bar"><i style="width:' + gp + '%"></i></div>' +
        '<div class="muted small">' + (gi.late ? 'Date dépassée : mets à jour ta date' : gi.remaining + ' versets restants · ' + gi.per + ' / séance') + '</div></a>';
    }
    if (!st.mem && !st.cours) h += '<a class="btn ghost" href="#/map">Indiquer ce que je connais déjà</a>';
    h += '<div class="stats3"><div class="stat"><span class="muted xs">Juz complets</span><b>' + st.juzDone + '<span class="muted" style="font-size:12px"> / 30</span></b></div>' +
      '<div class="stat"><span class="muted xs">Hizb complets</span><b>' + st.hizbDone + '<span class="muted" style="font-size:12px"> / 60</span></b></div>' +
      '<div class="stat"><span class="muted xs">Cette semaine</span><b>+' + week + '<span class="muted" style="font-size:12px"> v.</span></b></div></div></div>';
    mount(h, 'home');
    bind('#learned', 'click', function () {
      setStatus(portion.list, 2, { log: true }); toast('Bravo ! ' + portion.list.length + ' versets ajoutés'); viewHome();
    });
  }
  function goalTitle(g) {
    if (g.type === 'juz') return 'Juz ' + g.juz.slice().sort(function (a, b) { return a - b; }).join(', ') + (g.deadline ? ' avant le ' + fmtDate(g.deadline, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    if (g.type === 'surahs') return Q.surahName(Math.min(g.from, g.to)) + ' → ' + Q.surahName(Math.max(g.from, g.to));
    if (g.type === 'all') return 'Coran complet';
    return 'Rythme libre · ' + g.perDay + ' v./jour';
  }

  // ---------- carte ----------
  function cellClass(r) { return r.mem === r.tot ? 'full' : (r.mem + r.cours) > 0 ? 'part' : ''; }
  function viewMap() {
    var mode = A.mapMode, st = Q.stats(A.arr);
    var h = '<div class="page"><div class="row between"><h1>Carte du Coran</h1><div class="muted small">' + pct(S().pct === 'pages' ? st.pctPages : st.pctVerses) + ' %</div></div>' +
      '<div class="seg">' + [['juz', 'Juz · 30'], ['hizb', 'Hizb · 60'], ['sour', 'Sourates · 114']].map(function (t) {
        return '<button data-mode="' + t[0] + '" class="' + (mode === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') + '</div>';
    var cells = [], cols, size;
    if (mode === 'juz') { cols = 6; size = 50; for (var j = 1; j <= 30; j++) cells.push({ n: j, r: Q.rangePct(A.arr, Q.juzRange(j)) }); }
    else if (mode === 'hizb') { cols = 10; size = 32; for (var hz = 1; hz <= 60; hz++) cells.push({ n: hz, r: Q.rangePct(A.arr, Q.hizbRange(hz)) }); }
    else { cols = 10; size = 32; for (var s = 1; s <= 114; s++) cells.push({ n: s, r: Q.rangePct(A.arr, Q.surahRange(s)) }); }
    if (mode === 'sour') h += '<input type="text" id="search" placeholder="Chercher une sourate (nom ou numéro)…">';
    h += '<div class="grid" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' + cells.map(function (c) {
      var p = Math.round(c.r.mem / c.r.tot * 100);
      return '<button class="cell ' + cellClass(c.r) + (A.mapSel === c.n ? ' sel' : '') + '" data-n="' + c.n + '" style="height:' + size + 'px;font-size:' + (mode === 'juz' ? 15 : 11) + 'px" aria-label="' + (mode === 'juz' ? 'Juz ' : mode === 'hizb' ? 'Hizb ' : 'Sourate ') + c.n + ', ' + p + ' %">' + c.n + '</button>';
    }).join('') + '</div>' +
      '<div class="legend"><span><i class="sw" style="background:#D9B26F"></i>Mémorisé</span><span><i class="sw" style="background:#6B5A33"></i>Partiel</span><span><i class="sw" style="background:#1C2822;border:1px solid #2A3A31"></i>À apprendre</span></div>';
    h += '<div id="detail"></div></div>';
    mount(h, 'map');
    bind('.seg button', 'click', function (el) { A.mapMode = el.dataset.mode; A.mapSel = null; viewMap(); });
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
  function renderDetail() {
    var n = A.mapSel, mode = A.mapMode, r = mode === 'juz' ? Q.juzRange(n) : Q.hizbRange(n);
    var rp = Q.rangePct(A.arr, r);
    var h = '<div class="card col" style="gap:12px"><div class="row between"><h2>' + (mode === 'juz' ? 'Juz ' : 'Hizb ') + n + '</h2><div class="muted small">' + rp.mem + ' / ' + rp.tot + ' versets</div></div>';
    Q.surahsInRange(r).forEach(function (s) {
      var sr = Q.surahRange(s), a = Math.max(sr[0], r[0]), b = Math.min(sr[1], r[1]);
      var x = Q.rangePct(A.arr, [a, b]), from = a - sr[0] + 1, to = b - sr[0] + 1, partial = from > 1 || to < Q.surahLen(s);
      h += '<a href="#/s/' + s + '/' + from + '" style="text-decoration:none;color:inherit" class="col"><div class="row between small" style="font-size:13px"><span>' + s + ' · ' + esc(Q.surahName(s)) + (partial ? ' <span class="muted">(' + from + '–' + to + ')</span>' : '') + '</span>' +
        '<span style="color:' + (x.mem === x.tot ? '#D9B26F' : '#A3B1A9') + '">' + x.mem + ' / ' + x.tot + (x.cours ? ' · ' + x.cours + ' en cours' : '') + '</span></div>' +
        '<div class="bar thin"><i style="width:' + (x.mem / x.tot * 100) + '%"></i><i class="p" style="width:' + (x.cours / x.tot * 100) + '%"></i></div></a>';
    });
    h += '<div class="row"><button class="btn sm ghost" id="markAll" style="flex:1">Tout marquer mémorisé</button><button class="btn sm ghost" id="clearAll" style="flex:1">Tout effacer</button></div></div>';
    var box = document.getElementById('detail'); box.innerHTML = h;
    var list = []; for (var i = r[0]; i <= r[1]; i++) list.push(i);
    box.querySelector('#markAll').onclick = safe('Marquer', function () { setStatus(list, 2); viewMap(); toast('Marqué comme mémorisé'); });
    box.querySelector('#clearAll').onclick = safe('Effacer', function () { if (confirm('Effacer la progression de ce ' + (mode === 'juz' ? 'juz' : 'hizb') + ' ?')) { setStatus(list, 0); viewMap(); } });
  }

  // ---------- lecteur audio (type Spotify, sans coupure) ----------
  // Plan = liste d'éléments { s, a, info, rec } joués à la suite.
  // Moteur Web Audio : chaque verset est décodé à l'avance, ses micro-silences de début/fin sont retirés,
  // puis il est programmé pile à la fin du précédent (précision à l'échantillon) -> enchaînement continu.
  // Le son passe par un lecteur <audio> (flux) pour garder la lecture en arrière-plan et les commandes de l'écran verrouillé.
  var AUDIO_CACHE = 'hifz-audio-v1';
  var P = { plan: [], idx: 0, playing: false, paused: false, pause: 0, loop: false, onVerseEnd: null, timer: null,
    ctx: null, out: null, media: null, gen: 0, schedIdx: 0, nextTime: 0, sources: [], scheduling: false, mem: {}, memKeys: [], dec: {}, decKeys: [] };
  window.__hifzPlayer = P; // pour le diagnostic
  function itemRec(it) { return it.rec || S().reciter; }
  function itemUrl(it) { return Q.audioUrl(itemRec(it), it.s, it.a); }
  function ensureCtx() {
    if (!P.ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) throw new Error('Ton navigateur ne gère pas Web Audio');
      P.ctx = new C();
      P.out = P.ctx.createGain();
      var direct = function () { try { P.out.disconnect(); } catch (e) {} P.out.connect(P.ctx.destination); P.media = null; };
      try {
        var dest = P.ctx.createMediaStreamDestination();
        P.out.connect(dest);
        P.media = new Audio(); P.media.srcObject = dest.stream;
        var pr = P.media.play(); if (pr && pr.catch) pr.catch(direct);
      } catch (e) { direct(); }
    }
    if (P.ctx.state === 'suspended') P.ctx.resume();
    if (P.media && P.media.paused) { var p2 = P.media.play(); if (p2 && p2.catch) p2.catch(function () {}); }
  }
  // fichier audio du verset : depuis le cache hors-ligne si téléchargé, sinon internet (petite mémoire pour les répétitions)
  function getBlob(it) {
    var url = itemUrl(it);
    if (P.mem[url]) return Promise.resolve(P.mem[url]);
    var fromCache = window.caches ? caches.open(AUDIO_CACHE).then(function (c) { return c.match(url); }) : Promise.resolve(null);
    return fromCache.then(function (res) {
      return res || fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' pour ' + url); return r; });
    }).then(function (r) { return r.blob(); }).then(function (b) {
      P.mem[url] = b; P.memKeys.push(url); if (P.memKeys.length > 12) delete P.mem[P.memKeys.shift()];
      return b;
    });
  }
  // retire le silence en début et fin de fichier (seuil ≈ -42 dB, on garde 15 ms de marge)
  function trimInfo(buf) {
    var ch = buf.getChannelData(0), sr = buf.sampleRate, n = ch.length, th = 0.008;
    var s = 0, maxS = Math.min(n, Math.floor(sr * 0.6));
    while (s < maxS && Math.abs(ch[s]) < th) s++;
    var e = n - 1, minE = Math.max(0, n - Math.floor(sr * 0.6));
    while (e > minE && Math.abs(ch[e]) < th) e--;
    var m = Math.floor(sr * 0.015);
    s = Math.max(0, s - m); e = Math.min(n, e + m);
    if (e - s < sr * 0.2) { s = 0; e = n; }
    return { buf: buf, start: s / sr, dur: (e - s) / sr };
  }
  function decodeItem(it) {
    var url = itemUrl(it);
    if (P.dec[url]) return Promise.resolve(P.dec[url]);
    return getBlob(it).then(function (b) { return b.arrayBuffer(); }).then(function (ab) {
      return new Promise(function (ok, ko) { P.ctx.decodeAudioData(ab, ok, function (e) { ko(e || new Error('Décodage audio impossible')); }); });
    }).then(function (buf) {
      var d = trimInfo(buf);
      P.dec[url] = d; P.decKeys.push(url); if (P.decKeys.length > 8) delete P.dec[P.decKeys.shift()];
      return d;
    });
  }
  // programme le prochain verset juste après le précédent (on garde toujours 1 verset d'avance)
  function scheduleNext() {
    if (!P.playing || P.scheduling) return;
    var i = P.schedIdx;
    if (i >= P.plan.length) { if (P.loop) i = 0; else return; }
    if (((i - P.idx + P.plan.length) % P.plan.length) > 1 && P.sources.length > 0) return;
    P.scheduling = true;
    var gen = P.gen;
    decodeItem(P.plan[i]).then(function (d) {
      P.scheduling = false;
      if (gen !== P.gen || !P.playing) return;
      var src = P.ctx.createBufferSource(); src.buffer = d.buf; src.connect(P.out);
      var when = Math.max(P.nextTime, P.ctx.currentTime + 0.04);
      src.start(when, d.start, d.dur);
      P.nextTime = when + d.dur + (P.pause || 0);
      var entry = { src: src, i: i, when: when, dur: d.dur };
      P.sources.push(entry);
      src.onended = safe('Audio', function () {
        if (gen !== P.gen) return;
        P.sources = P.sources.filter(function (x) { return x !== entry; });
        itemEnded(i);
      });
      P.schedIdx = i + 1;
      if (P.sources.length < 2) scheduleNext();
    }).catch(function (e) {
      P.scheduling = false;
      if (gen !== P.gen) return;
      var it = P.plan[i];
      showError('Audio', { message: 'Lecture impossible : ' + (it ? Q.surahName(it.s) + ' ' + it.a : '') + ' — ' + (e && e.message || e) + ' (connexion ? récitateur indisponible ?)' });
      stopAudio();
    });
  }
  function itemStarted(i) {
    if (!P.playing) return;
    var it = P.plan[i]; P.idx = i;
    highlight(it); playStatus(it.info || ''); updateMedia(); renderMini();
  }
  function itemEnded(i) {
    var it = P.plan[i];
    if (P.onVerseEnd && it) P.onVerseEnd(it.s, it.a);
    var next = i + 1;
    if (next >= P.plan.length) {
      if (!P.loop) { stopAudio(); playStatus('Terminé ✓'); return; }
      next = 0;
    }
    if (P.pause > 0) { clearTimeout(P.timer); P.timer = setTimeout(function () { itemStarted(next); }, P.pause * 1000); }
    else itemStarted(next);
    scheduleNext();
  }
  function startFrom(i) {
    P.gen++;
    P.sources.forEach(function (x) { try { x.src.onended = null; x.src.stop(); } catch (e) {} });
    P.sources = []; P.scheduling = false; clearTimeout(P.timer);
    P.idx = i; P.schedIdx = i; P.nextTime = 0;
    if (P.paused) { P.paused = false; P.ctx.resume(); }
    playStatus('Chargement…'); itemStarted(i); scheduleNext();
  }
  function playPlan(s, plan, opts) {
    stopAudio();
    if (!plan.length) return;
    try { ensureCtx(); } catch (e) { showError('Audio', e); return; }
    plan.forEach(function (it) { if (!it.s) it.s = s; });
    P.plan = plan; P.pause = (opts && opts.pause) || 0; P.loop = !!(opts && opts.loop);
    P.onVerseEnd = (opts && opts.onVerseEnd) || null; P.playing = true; P.paused = false;
    P.title = (opts && opts.title) || ''; P.tag = (opts && opts.tag) || '';
    startFrom(0); updatePlayBtn();
  }
  function stopAudio() {
    P.gen++;
    P.sources.forEach(function (x) { try { x.src.onended = null; x.src.stop(); } catch (e) {} });
    P.sources = []; P.scheduling = false; clearTimeout(P.timer);
    P.playing = false; P.paused = false; P.plan = []; P.onVerseEnd = null;
    if (P.ctx && P.ctx.state === 'suspended') P.ctx.resume();
    highlight(null); updatePlayBtn(); playStatus(''); renderMini();
    if (navigator.mediaSession) navigator.mediaSession.playbackState = 'none';
  }
  function togglePause() {
    if (!P.playing || !P.ctx) return;
    if (P.paused) { P.paused = false; P.ctx.resume(); if (P.media) P.media.play().catch(function () {}); }
    else { P.paused = true; P.ctx.suspend(); }
    renderMini(); updateMedia();
  }
  function jump(d) {
    if (!P.playing) return;
    var n = P.idx + d;
    // en mode répétition, on saute au prochain verset différent
    var a0 = P.plan[P.idx].a;
    while (n > 0 && n < P.plan.length - 1 && P.plan[n].a === a0) n += d;
    if (n < 0 || n >= P.plan.length) return;
    startFrom(n);
  }
  function playStatus(t) { var el = document.getElementById('repStatus'); if (el) el.textContent = t; }
  function highlight(it) {
    document.querySelectorAll('.verse.playing').forEach(function (v) { v.classList.remove('playing'); });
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
    if (P.playing) { P.plan.forEach(function (it) { delete it.rec; }); startFrom(P.idx); }
  }
  function reciterName(id) { var r = Q.RECITERS.filter(function (x) { return x.id === id; })[0]; return r ? r.name : id; }

  // Mini-lecteur fixe (reste visible quand on change de page) + contrôles écran verrouillé
  var mini = document.createElement('div'); mini.id = 'mini'; mini.hidden = true; document.body.appendChild(mini);
  mini.addEventListener('click', safe('Lecteur', function (e) {
    var b = e.target.closest('[data-m]'); if (!b) return;
    var m = b.dataset.m;
    if (m === 'pp') togglePause(); else if (m === 'prev') jump(-1); else if (m === 'next') jump(1); else if (m === 'stop') stopAudio();
    else if (m === 'open' && P.playing) { var it = P.plan[P.idx]; location.hash = '#/read/' + it.s + '/' + it.a; }
  }));
  function renderMini() {
    var on = P.playing && Store.data;
    mini.hidden = !on; document.body.classList.toggle('has-mini', !!on);
    if (!on) return;
    var it = P.plan[P.idx];
    mini.innerHTML = '<div class="in"><button class="mtitle" data-m="open" aria-label="Ouvrir le texte"><b>' + esc(Q.surahName(it.s)) + ' · verset ' + it.a + '</b>' +
      '<span>' + esc(reciterName(itemRec(it))) + (P.plan.length > 1 ? ' · ' + (P.idx + 1) + '/' + P.plan.length : '') + '</span></button>' +
      '<button class="iconbtn sm" data-m="prev" aria-label="Précédent">' + ic('back', 16) + '</button>' +
      '<button class="iconbtn" data-m="pp" aria-label="' + (P.paused ? 'Lecture' : 'Pause') + '" style="background:#D9B26F;color:#1A1408;border:0">' + ic(P.paused ? 'play' : 'pause', 18) + '</button>' +
      '<button class="iconbtn sm" data-m="next" aria-label="Suivant">' + ic('next', 16) + '</button>' +
      '<button class="iconbtn sm" data-m="stop" aria-label="Arrêter">' + ic('x', 15) + '</button></div>';
  }
  function updateMedia() {
    if (!navigator.mediaSession || !P.playing) return;
    var it = P.plan[P.idx];
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: Q.surahName(it.s) + ' · verset ' + it.a, artist: reciterName(itemRec(it)),
        album: P.title || 'Hifz', artwork: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] });
      navigator.mediaSession.playbackState = P.paused ? 'paused' : 'playing';
    } catch (e) {}
  }
  if (navigator.mediaSession) {
    var ms = navigator.mediaSession, act = function (n, f) { try { ms.setActionHandler(n, f); } catch (e) {} };
    act('play', function () { if (P.paused) togglePause(); });
    act('pause', function () { if (!P.paused) togglePause(); });
    act('previoustrack', function () { jump(-1); });
    act('nexttrack', function () { jump(1); });
    act('stop', stopAudio);
  }

  // ---------- téléchargements hors-ligne ----------
  function dlList() { try { return JSON.parse(localStorage.getItem('hifz:downloads') || '[]'); } catch (e) { return []; } }
  function dlSave(l) { localStorage.setItem('hifz:downloads', JSON.stringify(l)); }
  var DL = { running: false, cancel: false };
  function downloadRange(s, from, to, rec, onProgress) {
    if (!window.caches) return Promise.reject(new Error('Ton navigateur ne permet pas le stockage hors-ligne'));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    DL.running = true; DL.cancel = false;
    var total = to - from + 1, done = 0, bytes = 0, a = from;
    return Q.fetchSurah(s).catch(function () {}).then(function () { return caches.open(AUDIO_CACHE); }).then(function (cache) {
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
    var h = '<div class="page"><div class="seg"><button data-go="#/read">Lire</button><button class="on">Écouter hors-ligne</button></div>' +
      '<div class="card col"><h2>Télécharger pour écouter hors-ligne</h2>' +
      '<label class="field">Sourate<select id="dlS">' + (function () { var o = ''; for (var s = 1; s <= 114; s++) o += '<option value="' + s + '"' + (s === s0 ? ' selected' : '') + '>' + s + ' · ' + esc(Q.surahName(s)) + ' (' + Q.surahLen(s) + ' v.)</option>'; return o; })() + '</select></label>' +
      '<div class="row wrap" style="gap:8px"><span class="small muted">Versets</span><input class="mini" type="number" id="dlF" min="1" max="' + len0 + '" value="1"><span class="small muted">à</span><input class="mini" type="number" id="dlT" min="1" max="' + len0 + '" value="' + len0 + '"></div>' +
      '<label class="field">Récitateur<select id="dlR">' + Q.RECITERS.map(function (x) { return '<option value="' + x.id + '"' + (x.id === S().reciter ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn" id="dlGo">Télécharger</button><div class="bar" id="dlBar" hidden><i style="width:0%"></i></div><div class="muted small" id="dlMsg"></div></div>' +
      '<div class="row between"><h2>Ma bibliothèque</h2><span class="muted small" id="dlUse"></span></div>';
    if (!l.length) h += '<div class="empty">Aucun téléchargement pour l\'instant.<br>Une fois téléchargée, une sourate s\'écoute sans internet, écran verrouillé compris.</div>';
    l.forEach(function (x) {
      var full = x.from === 1 && x.to === Q.surahLen(x.s);
      h += '<div class="card row" style="padding:10px 14px"><button class="iconbtn" data-play="' + x.id + '" aria-label="Écouter" style="background:#D9B26F;color:#1A1408;border:0">' + ic('play', 16) + '</button>' +
        '<div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px">' + esc(Q.surahName(x.s)) + (full ? '' : ' · ' + x.from + '–' + x.to) + '</div>' +
        '<div class="muted xs">' + esc(reciterName(x.rec)) + ' · ' + (x.to - x.from + 1) + ' versets · ' + fmtMB(x.bytes) + '</div></div>' +
        '<button class="iconbtn sm" data-loop="' + x.id + '" aria-label="Écouter en boucle">' + ic('review', 15) + '</button>' +
        '<button class="iconbtn sm" data-del="' + x.id + '" aria-label="Supprimer">' + ic('x', 15) + '</button></div>';
    });
    h += '<div class="muted xs">Astuce : ↻ = en boucle. Le mini-lecteur reste en bas quand tu changes de page, et les boutons de l\'écran verrouillé marchent (pause, précédent, suivant).</div></div>';
    mount(h, 'read');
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
      '<label class="field">Récitateur<select id="dRec">' + Q.RECITERS.map(function (x) { return '<option value="' + x.id + '"' + (x.id === s.reciter ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<div class="row wrap" style="gap:4px 14px"><label class="check"><input type="checkbox" id="dTr"' + (s.translit ? ' checked' : '') + '>Phonétique</label>' +
      '<label class="check"><input type="checkbox" id="dFr"' + (s.trans ? ' checked' : '') + '>Traduction</label></div>' +
      '<label class="field">Style de phonétique<select id="dTrS"><option value="fr"' + (s.trStyle !== 'en' ? ' selected' : '') + '>Français (Qâlou soubhâna…)</option><option value="en"' + (s.trStyle === 'en' ? ' selected' : '') + '>Anglais (Qaaloo subhaana…)</option></select></label>' +
      '<label class="field"><span>Taille du texte arabe : <span id="dArV">' + s.arSize + '</span> px</span><input type="range" id="dAr" min="20" max="44" value="' + s.arSize + '"></label></div></details>';
  }
  function bindDisplay(rerender) {
    bind('#dRec', 'change', function (el) { changeReciter(el.value); document.getElementById('dRecName').textContent = reciterName(el.value) + ' ▾'; toast('Récitateur : ' + reciterName(el.value)); });
    bind('#dTr', 'change', function (el) { S().translit = el.checked; Store.save(); $app.querySelectorAll('.verse .tr').forEach(function (x) { x.hidden = !el.checked; }); });
    bind('#dFr', 'change', function (el) { S().trans = el.checked; Store.save(); $app.querySelectorAll('.verse .fr').forEach(function (x) { x.hidden = !el.checked; }); });
    bind('#dTrS', 'change', function (el) { S().trStyle = el.value; Store.save(); rerender(); });
    bind('#dAr', 'input', function (el) {
      S().arSize = +el.value; document.getElementById('dArV').textContent = el.value;
      $app.querySelectorAll('.verse .ar').forEach(function (x) { x.style.fontSize = el.value + 'px'; }); Store.save();
    });
  }
  function textBlock(v, masked) {
    return '<div class="ar' + (masked ? ' masked' : '') + '" style="font-size:' + S().arSize + 'px">' + esc(v.ar) + '</div>' +
      '<div class="tr"' + (S().translit ? '' : ' hidden') + '>' + esc(S().trStyle === 'en' ? v.tr : Q.frTranslit(v.tr)) + '</div>' +
      '<div class="fr"' + (S().trans ? '' : ' hidden') + '>' + esc(v.fr) + '</div>';
  }
  function basmala(s) { return s !== 1 && s !== 9 ? '<div class="ar" style="text-align:center;font-size:' + (S().arSize - 2) + 'px;color:#D9B26F">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : ''; }
  var CREDITS = '<div class="muted xs" style="text-align:center">Traduction : Muhammad Hamidullah (celle de Mawaqit) · Texte : alquran.cloud · Audio : everyayah.com</div>';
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
      '<label class="check" style="margin-left:auto"><input type="checkbox" id="tTest"' + (A.testMode ? ' checked' : '') + '>Mode test</label></div>' +
      displayPanel() +

      '<div class="card col" style="gap:10px"><div class="row between"><h2>Répéter</h2><button class="btn sm ghost" id="playAll" data-label="Écouter tout" data-tag="all:' + s + '"></button></div>' +
      '<div class="row wrap" style="gap:8px"><span class="small muted">Versets</span><input class="mini" type="number" id="pFrom" min="1" max="' + len + '" value="' + pf + '">' +
      '<span class="small muted">à</span><input class="mini" type="number" id="pTo" min="1" max="' + len + '" value="' + pt + '"></div>' +
      '<div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">' +
      '<label class="field">Chaque verset<select id="pEach">' + opts([1, 2, 3, 5, 7, 10, 20], S().repEach, function (n) { return '×' + n; }) + '</select></label>' +
      '<label class="field">La portion<select id="pAll">' + opts([1, 2, 3, 5, 10, 20], S().repAll, function (n) { return '×' + n; }) + '</select></label>' +
      '<label class="field">Pause<select id="pPause">' + opts([0, 1, 2, 3, 5], S().repPause, function (n) { return n + ' s'; }) + '</select></label></div>' +
      '<button class="btn" id="pGo" data-tag="rep:' + s + '"></button><div class="muted small" id="repStatus" aria-live="polite"></div>' +
      '<div class="muted xs">Ex. : versets 1 à 5, chaque verset ×3, la portion ×2 → 1,1,1,2,2,2…5,5,5 puis on recommence. Le bouton ' + '↻' + ' d\'un verset répète juste celui-là.</div></div>' +

      '<div class="card col" style="gap:10px"><div class="row between"><h2>Mes versets</h2><div class="muted small" id="ssum"></div></div>' +
      '<div class="seg" id="brush">' + [[2, 'Mémorisé'], [1, 'En cours'], [0, 'Effacer']].map(function (b) { return '<button data-b="' + b[0] + '" class="' + (A.brush === b[0] ? 'on' : '') + '">' + b[1] + '</button>'; }).join('') + '</div>' +
      '<div class="grid" id="chips" style="grid-template-columns:repeat(9,minmax(0,1fr));gap:5px"></div>' +
      '<div class="row wrap" style="gap:8px"><span class="small muted">Plage du</span><input class="mini" type="number" id="rFrom" min="1" max="' + len + '" value="1">' +
      '<span class="small muted">au</span><input class="mini" type="number" id="rTo" min="1" max="' + len + '" value="' + len + '">' +
      '<button class="btn sm ghost" id="rApply">Appliquer</button></div>' +
      '<div class="muted xs">Choisis un état puis touche des numéros, ou applique-le à une plage.</div></div>' +
      '<div id="verses" class="col"><div class="empty">Chargement du texte…</div></div></div>';
    mount(h, 'map');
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
      document.getElementById('verses').innerHTML = basmala(s) + html + CREDITS;
      syncHighlight();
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
        if (w) { w.n++; if (note) w.note = note; } else D().weak.push({ s: s, a: a, note: note, n: 1 });
        Store.save(); toast('Ajouté aux points faibles');
      }
    }));

    Q.fetchSurah(s).then(function (vs) {
      if (A.view !== 'surah:' + s) return;
      VS = vs; renderVerses(); renderChips();
      if (startA > 1) { var el = document.getElementById('v' + startA); if (el) el.scrollIntoView({ block: 'center' }); }
    }).catch(function (e) {
      showError('Chargement du texte', e);
      var box = document.getElementById('verses'); if (box) box.innerHTML = '<div class="empty">Texte indisponible (connexion ?). Le marquage et la répétition audio restent possibles au-dessus.</div>';
    });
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
    var h = '<div class="page"><div class="seg"><button class="on">Lire</button><button data-go="#/listen">Écouter hors-ligne</button></div><h1>Lire le Coran</h1>';
    if (rd.last) {
      h += '<a class="card link alt" href="#/read/' + rd.last.s + '/' + rd.last.a + '"><div class="icon-box" style="background:rgba(217,178,111,.14)">' + ic('book', 22, '#D9B26F') + '</div>' +
        '<div style="flex:1"><div class="muted small">Reprendre là où tu t\'es arrêté · ' + esc(fmtDate(rd.last.at)) + '</div><div style="font-weight:600;margin-top:2px">' + esc(Q.surahName(rd.last.s)) + ' · verset ' + rd.last.a + '</div></div>' +
        '<div class="ar-name" style="font-size:22px">' + esc(Q.surahAr(rd.last.s)) + '</div></a>';
    } else {
      h += '<a class="card link alt" href="#/read/1/1"><div class="icon-box" style="background:rgba(217,178,111,.14)">' + ic('book', 22, '#D9B26F') + '</div><div style="flex:1"><div style="font-weight:600">Commencer à lire</div><div class="muted small">Al-Fātiha · verset 1</div></div>' + ic('next', 18, '#A3B1A9') + '</a>';
    }
    h += '<div class="card col" style="gap:10px"><div class="row between"><h2>Khatma n°' + (k.n + 1) + '</h2><div style="font-size:13px;color:#D9B26F;font-weight:600;white-space:nowrap">' + pct(kp) + ' %</div></div>' +
      '<div class="bar"><i style="width:' + kp + '%"></i></div>' +
      '<div class="muted small">' + k.total + ' / 6 236 versets lus' + (k.start ? ' · commencée le ' + esc(fmtDate(k.start, { day: 'numeric', month: 'long' })) : '') + (k.n ? ' · ' + k.n + ' khatma' + (k.n > 1 ? 's' : '') + ' terminée' + (k.n > 1 ? 's' : '') : '') + '</div>' +
      '<button class="btn sm ghost" id="kReset" style="align-self:flex-start">Recommencer une khatma</button></div>' +
      '<div class="stats3"><div class="stat"><span class="muted xs">Aujourd\'hui</span><b>' + todayRd + '<span class="muted" style="font-size:12px"> v.</span></b></div>' +
      '<div class="stat"><span class="muted xs">7 jours</span><b>' + week + '<span class="muted" style="font-size:12px"> v.</span></b></div>' +
      '<div class="stat"><span class="muted xs">Lectures</span><b>' + total + '</b></div></div>' +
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
      '<a class="btn sm ghost" href="#/s/' + s + '/' + startA + '">' + ic('plus', 16) + ' Apprendre</a><span class="muted small" id="repStatus" style="margin-left:auto"></span></div>' +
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
      }).join('') + CREDITS;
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
    Q.fetchSurah(s).then(function (vs) {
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
    var g = A.draft || (A.draft = JSON.parse(JSON.stringify(D().goal || { type: 'juz', juz: [30], from: 78, to: 114, perDay: 3, order: 'end',
      deadline: addDays(today(), 90), days: [true, true, true, true, true, false, false] })));
    if (!g.juz) g.juz = [30];
    var info = goalInfo(g), saved = !!D().goal;
    var h = '<div class="page"><h1>Mon objectif</h1>' +
      '<div class="chips">' + [['juz', 'Des juz'], ['surahs', 'Des sourates'], ['all', 'Coran complet'], ['free', 'Rythme libre']].map(function (t) {
        return '<button class="chip' + (g.type === t[0] ? ' on' : '') + '" data-type="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>';
    if (g.type === 'juz') {
      h += '<div class="col" style="gap:8px"><div class="muted small">Choisis un ou plusieurs juz</div><div class="grid" style="grid-template-columns:repeat(10,minmax(0,1fr))">';
      for (var j = 1; j <= 30; j++) h += '<button class="cell' + (g.juz.indexOf(j) >= 0 ? ' full' : '') + '" data-juz="' + j + '" style="height:34px">' + j + '</button>';
      h += '</div></div>';
    } else if (g.type === 'surahs') {
      var opts = function (v) { var o = ''; for (var s = 1; s <= 114; s++) o += '<option value="' + s + '"' + (s === v ? ' selected' : '') + '>' + s + ' · ' + esc(Q.surahName(s)) + '</option>'; return o; };
      h += '<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><label class="field">De<select id="gFrom">' + opts(g.from) + '</select></label><label class="field">À<select id="gTo">' + opts(g.to) + '</select></label></div>';
    }
    h += '<div class="col" style="gap:8px"><div class="muted small">Ordre d\'apprentissage</div><div class="seg">' +
      '<button data-order="end" class="' + (g.order === 'end' ? 'on' : '') + '">De la fin (An-Nās →)</button><button data-order="start" class="' + (g.order === 'start' ? 'on' : '') + '">Du début</button></div></div>';
    if (g.type === 'free') h += '<label class="field">Versets par jour<input type="number" id="gPer" min="1" max="100" value="' + (g.perDay || 3) + '"></label>';
    else h += '<label class="field">Avant le<input type="date" id="gDate" value="' + g.deadline + '" min="' + today() + '"></label>';
    if (g.type !== 'free') {
      h += '<div class="col" style="gap:8px"><div class="muted small">Jours d\'apprentissage</div><div class="grid" style="grid-template-columns:repeat(7,minmax(0,1fr))">' +
        ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (l, i) { return '<button class="cell' + (g.days[i] ? ' full' : '') + '" data-day="' + i + '" style="height:44px;font-size:14px">' + l + '</button>'; }).join('') + '</div></div>';
    }
    h += '<div class="card col" style="gap:8px"><div class="muted small">Ton rythme</div>' +
      (info.remaining === 0 ? '<div style="font-weight:600">Tout est déjà mémorisé dans cet objectif ✓</div>' :
        '<div class="row" style="align-items:baseline;gap:8px"><div style="font-size:34px;font-weight:700;color:#D9B26F">' + info.per + '</div><div style="font-weight:600">versets par séance</div></div>' +
        '<div class="muted small" style="line-height:1.5">' + info.remaining + ' versets restants sur ' + info.total + ' · ' +
        (g.type === 'free' ? '≈ ' + info.sessions + ' jours pour finir' : info.sessions + ' séances d\'ici le ' + fmtDate(g.deadline, { day: 'numeric', month: 'long', year: 'numeric' })) +
        '. Si tu rates un jour, le programme se recalcule tout seul.</div>' +
        (info.per > 20 ? '<div class="small" style="color:#E8A08F">C\'est beaucoup par séance : recule la date ou ajoute des jours.</div>' : '')) +
      '<hr class="sep"><div class="row between muted small"><span>+ révision automatique</span><span>~' + (10 + info.per * 3) + ' min / séance</span></div></div>';
    var ns = nextSessions(g, 3);
    if (ns.length) h += '<h2>Prochaines séances</h2>' + ns.map(function (x) { return '<div class="card alt row" style="padding:10px 14px"><div class="muted small" style="width:70px">' + esc(fmtDate(x.date)) + '</div><div style="font-weight:600;font-size:14px;flex:1">' + esc(x.label) + '</div></div>'; }).join('');
    h += '<button class="btn block" id="gSave">' + (saved ? 'Mettre à jour l\'objectif' : 'Valider l\'objectif') + '</button>' +
      (saved ? '<button class="btn ghost block" id="gDel">Supprimer l\'objectif</button>' : '') + '</div>';
    mount(h, 'goal');
    var re = function () { viewGoal(); };
    bind('[data-type]', 'click', function (el) { g.type = el.dataset.type; re(); });
    bind('[data-juz]', 'click', function (el) { var j = +el.dataset.juz, i = g.juz.indexOf(j); if (i >= 0) { if (g.juz.length > 1) g.juz.splice(i, 1); } else g.juz.push(j); re(); });
    bind('[data-order]', 'click', function (el) { g.order = el.dataset.order; re(); });
    bind('[data-day]', 'click', function (el) { var i = +el.dataset.day; g.days[i] = !g.days[i]; if (!g.days.some(Boolean)) g.days[i] = true; re(); });
    bind('#gFrom', 'change', function (el) { g.from = +el.value; re(); });
    bind('#gTo', 'change', function (el) { g.to = +el.value; re(); });
    bind('#gDate', 'change', function (el) { if (el.value) { g.deadline = el.value < today() ? today() : el.value; re(); } });
    bind('#gPer', 'change', function (el) { g.perDay = Math.max(1, Math.min(100, +el.value || 3)); re(); });
    bind('#gSave', 'click', function () {
      g.createdAt = g.createdAt || today(); delete g.today;
      D().goal = JSON.parse(JSON.stringify(g)); A.draft = null; Store.save(); toast('Objectif enregistré'); location.hash = '#/home';
    });
    bind('#gDel', 'click', function () { if (confirm('Supprimer ton objectif ?')) { D().goal = null; A.draft = null; Store.save(); viewGoal(); } });
  }

  // ---------- révision ----------
  function viewReview() {
    var rv = dueReviews(), d = D();
    var total = rv.list.length + rv.doneToday.length;
    var h = '<div class="page"><div class="row between"><h1>Révision</h1><div class="muted small">' + rv.doneToday.length + ' / ' + total + '</div></div>' +
      '<div class="bar"><i style="background:#4EC994;width:' + (total ? rv.doneToday.length / total * 100 : 0) + '%"></i></div>';
    if (!Object.keys(d.reviews).length) h += '<div class="empty">Rien à réviser pour l\'instant.<br>Dès que tu marques des versets comme mémorisés, ils reviennent ici au bon moment (révision espacée par page du mushaf).</div>';
    else if (!rv.list.length) h += '<div class="card alt"><div style="font-weight:600">Tout est à jour ✓</div><div class="muted small">Prochaine révision : ' + esc(fmtDate(nextDue())) + '</div></div>';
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
        '<span style="color:#E8A08F;margin:0 8px">×' + w.n + '</span><button class="iconbtn sm" data-delweak="' + i + '" aria-label="Retirer">' + ic('x', 14) + '</button></div>';
    }).join('') : '<div class="muted small">Signale un verset avec le drapeau dans la lecture d\'une sourate.</div>') + '</div>';
    h += '<div class="col" style="gap:8px"><div class="muted small">5 dernières semaines</div>' + heatmap() + '</div></div>';
    mount(h, 'review');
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
      var c = d > today() ? 'transparent' : v === 0 ? '#1C2822' : v < 4 ? '#4A4128' : v < 10 ? '#8A7442' : '#D9B26F';
      h += '<i style="background:' + c + '" title="' + d + '"></i>';
    }
    return h + '</div>';
  }

  // ---------- profil ----------
  function viewProfile() {
    var d = D(), s = S(), st = Q.stats(A.arr);
    var h = '<div class="page"><div class="row between"><h1>Profil</h1><span class="row small muted"><span class="save-dot" id="sdot"></span><span id="stxt">Enregistré</span></span></div>' +
      '<div class="card col"><label class="field">Prénom<input type="text" id="pName" value="' + esc(d.profile.name) + '"></label>' +
      '<div class="muted small">' + (Store.mode === 'local' ? 'Mode local (données sur cet appareil)' : 'Connecté : ' + esc(Store.user.email || '')) + '</div></div>' +
      '<div class="stats3"><div class="stat"><span class="muted xs">Versets</span><b>' + st.mem + '</b></div><div class="stat"><span class="muted xs">Pages</span><b>' + pct(st.pages) + '</b></div><div class="stat"><span class="muted xs">Sourates</span><b>' + st.surahsDone + '</b></div></div>' +
      '<div class="card col"><h2>Réglages</h2>' +
      '<label class="field">Récitateur par défaut<select id="pRec">' + Q.RECITERS.map(function (x) { return '<option value="' + x.id + '"' + (x.id === s.reciter ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field">Pourcentage affiché<select id="pPct"><option value="pages"' + (s.pct === 'pages' ? ' selected' : '') + '>Par pages (plus fidèle)</option><option value="verses"' + (s.pct === 'verses' ? ' selected' : '') + '>Par nombre de versets</option></select></label>' +
      '<label class="field">Révisions max par jour (pages)<input type="number" id="pMax" min="1" max="40" value="' + s.maxReview + '"></label>' +
      '<label class="field"><span>Taille du texte arabe : <span id="arv">' + s.arSize + '</span> px</span><input type="range" id="pAr" min="20" max="44" value="' + s.arSize + '"></label>' +
      '<div class="ar" id="arPrev" style="font-size:' + s.arSize + 'px">ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ</div>' +
      '<label class="field">Style de la phonétique<select id="pTrS"><option value="fr"' + (s.trStyle !== 'en' ? ' selected' : '') + '>Français (Qâlou soubhâna…)</option><option value="en"' + (s.trStyle === 'en' ? ' selected' : '') + '>Anglais (Qaaloo subhaana…)</option></select></label>' +
      '<label class="check"><input type="checkbox" id="pTr"' + (s.translit ? ' checked' : '') + '>Afficher la phonétique</label>' +
      '<label class="check"><input type="checkbox" id="pFr"' + (s.trans ? ' checked' : '') + '>Afficher la traduction (Hamidullah)</label></div>' +
      '<div class="card col"><h2>Activité</h2>' + heatmap() + '</div>' +
      '<div class="card col"><h2>Données</h2><div class="row wrap"><button class="btn sm ghost" id="pExp">Exporter (JSON)</button><label class="btn sm ghost" style="cursor:pointer">Importer<input type="file" id="pImp" accept="application/json" hidden></label>' +
      '<button class="btn sm ghost" id="pReset" style="color:#E8A08F">Tout remettre à zéro</button></div></div>' +
      '<div class="card col small muted"><h2 style="color:#EEF2EE">Diagnostic</h2><div>Version : 5 (audio sans coupure)</div><div>Mode : ' + Store.mode + (Store.user ? ' · UID : ' + esc(Store.user.uid) : '') + '</div>' +
      '<div>Pages suivies en révision : ' + Object.keys(d.reviews).length + ' · Taille des données : ' + Math.round(JSON.stringify(d).length / 1024) + ' Ko</div></div>' +
      (Store.mode === 'firebase' ? '<button class="btn ghost block" id="pOut">Se déconnecter</button>' : '') + '</div>';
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
        Object.keys(obj).forEach(function (k) { d[k] = obj[k]; });
        rebuildArr(); Store.save(); toast('Import terminé'); viewProfile();
      }).catch(function (e) { showError('Import', e); });
    });
    bind('#pReset', 'click', function () {
      if (!confirm('Effacer TOUTE ta progression, ton objectif et tes révisions ? (irréversible)')) return;
      Store.resetData().then(function () { rebuildArr(); toast('Remis à zéro'); viewProfile(); });
    });
    bind('#pOut', 'click', function () { Store.signOut().catch(function (e) { showError('Déconnexion', e); }); });
  }

  // ---------- routeur ----------
  function route() {
    if (!Store.data) { stopAudio(); A.view = 'auth'; viewAuth(); return; }
    if (!A.arr) rebuildArr();
    var parts = (location.hash || '#/home').slice(2).split('/');
    var v = parts[0] || 'home';
    if (v !== 'goal') A.draft = null;
    if (v !== 'profile') Store.onSaveState = function () {};
    try {
      if (v === 's') { A.view = 'surah:' + (+parts[1]); A.sel = +parts[2] || null; viewSurah(+parts[1], +parts[2] || 1); }
      else if (v === 'read') {
        if (parts[1]) { A.view = 'read:' + (+parts[1]); viewReader(+parts[1], +parts[2] || 1); }
        else { A.view = 'read'; viewReadHome(); }
      }
      else if (v === 'listen') { A.view = 'listen'; viewListen(); }
      else if (v === 'map') { A.view = 'map'; viewMap(); }
      else if (v === 'goal') { A.view = 'goal'; viewGoal(); }
      else if (v === 'review') { A.view = 'review'; viewReview(); }
      else if (v === 'profile') { A.view = 'profile'; viewProfile(); }
      else { A.view = 'home'; viewHome(); }
    } catch (e) { showError('Affichage de « ' + v + ' »', e); }
  }
  window.addEventListener('hashchange', route);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function (e) { showError('Mode hors-ligne (service worker)', e); });
  }
  Store.init(function () { A.arr = null; route(); });
})();
