// Calculs sur le Coran : index de versets, juz, hizb, pages, statistiques, texte et audio.
(function () {
  var D = window.QDATA;
  var N = 6236;
  var cum = [0]; // cum[s-1] = nb de versets avant la sourate s
  D.surahs.forEach(function (s) { cum.push(cum[cum.length - 1] + s[3]); });

  function g(s, a) { return cum[s - 1] + a; }            // (sourate, verset) -> index global 1..6236
  function sa(gi) {                                        // index global -> [sourate, verset]
    var lo = 1, hi = 114;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (cum[m - 1] < gi) lo = m; else hi = m - 1; }
    return [lo, gi - cum[lo - 1]];
  }
  function bucket(arr, gi) {                               // n° (1-based) du segment contenant gi
    var lo = 0, hi = arr.length - 1;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (arr[m] <= gi) lo = m; else hi = m - 1; }
    return lo + 1;
  }
  function segRange(arr, n) { return [arr[n - 1], n < arr.length ? arr[n] - 1 : N]; }

  // Longueur réelle de chaque verset, en lignes du mushaf de Médine (15 lignes = 1 page)
  var LINES = new Float32Array(N + 1);
  (function () {
    var raw = (window.QWEIGHTS || '').split(','), lpl = window.QLPL || 36.7;
    if (raw.length !== N) { for (var i = 1; i <= N; i++) LINES[i] = 604 * 15 / N; return; } // secours : longueur moyenne
    for (var k = 0; k < N; k++) LINES[k + 1] = parseInt(raw[k], 16) / lpl;
  })();

  var Q = {
    N: N, D: D, cum: cum, g: g, sa: sa,
    surahName: function (s) { return D.surahs[s - 1][1]; },
    surahAr: function (s) { return D.surahs[s - 1][0]; },
    surahLen: function (s) { return D.surahs[s - 1][3]; },
    pageOf: function (gi) { return bucket(D.pages, gi); },
    juzOf: function (gi) { return bucket(D.juz, gi); },
    hizbOf: function (gi) { return Math.ceil(bucket(D.hq, gi) / 4); },
    juzRange: function (j) { return segRange(D.juz, j); },
    pageRange: function (p) { return segRange(D.pages, p); },
    hizbRange: function (h) { return [D.hq[(h - 1) * 4], h < 60 ? D.hq[h * 4] - 1 : N]; },
    surahRange: function (s) { return [cum[s - 1] + 1, cum[s]]; },

    // progression : objet { "68": "2221110000…" } -> tableau d'états (0 rien, 1 en cours, 2 mémorisé)
    toArray: function (progress) {
      var arr = new Uint8Array(N + 1);
      Object.keys(progress || {}).forEach(function (k) {
        var s = +k, str = progress[k] || '', base = cum[s - 1];
        if (!s || s > 114) return;
        for (var i = 0; i < str.length && i < D.surahs[s - 1][3]; i++) arr[base + i + 1] = +str[i] || 0;
      });
      return arr;
    },
    fromArray: function (arr) {
      var out = {};
      for (var s = 1; s <= 114; s++) {
        var base = cum[s - 1], len = D.surahs[s - 1][3], str = '', any = false;
        for (var i = 1; i <= len; i++) { var v = arr[base + i]; str += v; if (v) any = true; }
        if (any) out[s] = str.replace(/0+$/, '');
      }
      return out;
    },
    lines: function (gi) { return LINES[gi]; },
    linesOf: function (list) { var s = 0; for (var i = 0; i < list.length; i++) s += LINES[list[i]]; return s; },
    linesRange: function (a, b) { var s = 0; for (var i = a; i <= b; i++) s += LINES[i]; return s; },
    // lignes mémorisées dans une plage
    linesMem: function (arr, a, b) { var s = 0; for (var i = a; i <= b; i++) if (arr[i] === 2) s += LINES[i]; return s; },
    // Découpe une liste de versets (dans l'ordre d'apprentissage) en séances d'environ `target` lignes,
    // comme dans les écoles coraniques : on ne coupe jamais un verset, une petite sourate s'apprend en entier
    // (pas à cheval sur deux jours), un verset très long reste seul, et on ne laisse pas un bout minuscule à part.
    split: function (list, target) {
      target = Math.max(0.25, target);
      // 1. unités : une petite sourate entière = 1 unité, sinon 1 verset = 1 unité
      var units = [], i = 0;
      while (i < list.length) {
        var j = i + 1, s0 = sa(list[i])[0];
        while (j < list.length && list[j] === list[j - 1] + 1 && sa(list[j])[0] === s0) j++;
        var grp = list.slice(i, j), gl = Q.linesOf(grp);
        if (gl <= target * 1.3) units.push({ v: grp, w: gl, s: s0, end: true });
        else grp.forEach(function (gi, k) { units.push({ v: [gi], w: LINES[gi], s: s0, end: k === grp.length - 1 }); });
        i = j;
      }
      // 2. on remplit chaque séance tant que ça rapproche de la cible ; on termine une sourate s'il n'en reste presque rien
      var out = [], cur = [], tot = 0, last = null;
      for (var u = 0; u < units.length; u++) {
        var x = units[u];
        var tail = 0, k2 = u; if (last && x.s === last.s && !last.end) { while (k2 < units.length && units[k2].s === last.s) { tail += units[k2].w; if (units[k2].end) break; k2++; } }
        if (!cur.length || Math.abs(tot + x.w - target) <= Math.abs(tot - target) || (tail && tail < target / 3)) { cur.push(x); tot += x.w; last = x; continue; }
        out.push({ u: cur, w: tot }); cur = [x]; tot = x.w; last = x;
      }
      if (cur.length) out.push({ u: cur, w: tot });
      // 3. une séance minuscule rejoint la précédente si ça reste raisonnable
      for (var m = out.length - 1; m > 0; m--) {
        if (out[m].w < target * 0.35 && out[m - 1].w + out[m].w <= target * 1.5) { out[m - 1].u = out[m - 1].u.concat(out[m].u); out[m - 1].w += out[m].w; out.splice(m, 1); }
      }
      return out.map(function (se) { var v = []; se.u.forEach(function (x) { v = v.concat(x.v); }); return v; });
    },
    // « ≈ 7 lignes », « ≈ ½ page », « ≈ 1 page ½ »
    fmtLines: function (x) {
      if (x < 1) return 'moins d\'une ligne';
      if (x < 13.5) { var l = Math.round(x); return '≈ ' + l + ' ligne' + (l > 1 ? 's' : '') + (l === 7 || l === 8 ? ' (½ page)' : ''); }
      var p = Math.round(x / 15 * 2) / 2, ent = Math.floor(p);
      return '≈ ' + (ent ? ent + ' page' + (ent > 1 ? 's' : '') : '') + (p % 1 ? (ent ? ' ½' : '½ page') : '');
    },
    count: function (arr, a, b, val) { var n = 0; for (var i = a; i <= b; i++) if (arr[i] === val) n++; return n; },

    stats: function (arr) {
      var mem = 0, cours = 0;
      for (var i = 1; i <= N; i++) { if (arr[i] === 2) mem++; else if (arr[i] === 1) cours++; }
      var pages = 0;
      for (var p = 1; p <= 604; p++) {
        var r = Q.pageRange(p), tl = Q.linesRange(r[0], r[1]); pages += tl ? Q.linesMem(arr, r[0], r[1]) / tl : 0;
      }
      var surahsDone = 0;
      for (var s = 1; s <= 114; s++) { var sr = Q.surahRange(s); if (Q.count(arr, sr[0], sr[1], 2) === sr[1] - sr[0] + 1) surahsDone++; }
      var juzDone = 0, hizbDone = 0;
      for (var j = 1; j <= 30; j++) { var jr = Q.juzRange(j); if (Q.count(arr, jr[0], jr[1], 2) === jr[1] - jr[0] + 1) juzDone++; }
      for (var h = 1; h <= 60; h++) { var hr = Q.hizbRange(h); if (Q.count(arr, hr[0], hr[1], 2) === hr[1] - hr[0] + 1) hizbDone++; }
      return { mem: mem, cours: cours, pages: pages, pctPages: pages / 604 * 100, pctVerses: mem / N * 100,
        surahsDone: surahsDone, juzDone: juzDone, hizbDone: hizbDone };
    },
    rangePct: function (arr, r) {
      var tot = r[1] - r[0] + 1;
      return { mem: Q.count(arr, r[0], r[1], 2), cours: Q.count(arr, r[0], r[1], 1), tot: tot };
    },
    surahsInRange: function (r) {
      var a = sa(r[0])[0], b = sa(r[1])[0], out = [];
      for (var s = a; s <= b; s++) out.push(s);
      return out;
    },

    // Récitateurs (audio verset par verset, everyayah.com)
    RECITERS: [
      { id: 'MaherAlMuaiqly128kbps', name: 'Maher Al-Muaiqly', ar: 'ماهر المعيقلي', k: 102 },
      { id: 'Nasser_Alqatami_128kbps', name: 'Nasser Al-Qatami', ar: 'ناصر القطامي', k: 86 },
      { id: 'Alafasy_128kbps', name: 'Mishary Alafasy', ar: 'مشاري العفاسي', k: 123 },
      { id: 'Yasser_Ad-Dussary_128kbps', name: 'Yasser Ad-Dossari', ar: 'ياسر الدوسري', k: 92 },
      { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'Abderrahman As-Soudais', ar: 'عبد الرحمن السديس', k: 54 },
      { id: 'Saood_ash-Shuraym_128kbps', name: 'Saoud Ash-Shuraym', ar: 'سعود الشريم', k: 31 },
      { id: 'Ghamadi_40kbps', name: 'Saad Al-Ghamdi', ar: 'سعد الغامدي', k: 30 },
      { id: 'Abu_Bakr_Ash-Shaatree_128kbps', name: 'Abou Bakr Ash-Shatri', ar: 'أبو بكر الشاطري', k: 4 },
      { id: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', name: 'Ahmed Al-Ajmi', ar: 'أحمد العجمي', k: 5 },
      { id: 'Hani_Rifai_192kbps', name: 'Hani Ar-Rifai', ar: 'هاني الرفاعي', k: 'hani' },
      { id: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps', name: 'Khalid Al-Qahtani', ar: 'خالد القحطاني', k: 21 },
      { id: 'Fares_Abbad_64kbps', name: 'Fares Abbad', ar: 'فارس عباد', k: 81 },
      { id: 'Abdul_Basit_Murattal_192kbps', name: 'Abdul Basit (murattal)', ar: 'عبد الباسط عبد الصمد', k: 51 },
      { id: 'Minshawy_Murattal_128kbps', name: 'Al-Minshawi (murattal)', ar: 'محمد صديق المنشاوي', k: 112 },
      { id: 'Husary_128kbps', name: 'Al-Husary', ar: 'محمود خليل الحصري', k: 118 },
      { id: 'Husary_Muallim_128kbps', name: 'Al-Husary (mode enseignement)', ar: 'محمود خليل الحصري', k: 118 },
      { id: 'Muhammad_Ayyoub_128kbps', name: 'Muhammad Ayyoub', ar: 'محمد أيوب', k: 'ayyoub' },
      { id: 'Abdullah_Basfar_192kbps', name: 'Abdullah Basfar', ar: 'عبد الله بصفر', k: 60 },
      // Warsh 'an Nafi' (numérotation identique à celle de l'appli)
      { id: 'warsh/warsh_ibrahim_aldosary_128kbps', name: 'Ibrahim Ad-Dossari (Warsh)', r: 'warsh', ar: 'إبراهيم الدوسري', k: 178 },
      { id: 'warsh/warsh_yassin_al_jazaery_64kbps', name: 'Yassin Al-Jazaïri (Warsh)', r: 'warsh', ar: 'ياسين الجزائري', k: 'yassin' }
    ],
    // récitateurs verset par verset de la lecture choisie (Qalun : aucun → on garde ceux en Hafs)
    recitersFor: function (riw) {
      var l = Q.RECITERS.filter(function (x) { return (x.r || 'hafs') === (riw || 'hafs'); });
      return l.length ? l : Q.RECITERS.filter(function (x) { return !x.r; });
    },
    // phonétique « à la française » à partir de la translittération anglaise (oo→ou, ee→î, aa→â, u→ou, sh→ch, j→dj)
    frTranslit: function (t) {
      var cap = function (m, r) { return m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase() ? r.charAt(0).toUpperCase() + r.slice(1) : r; };
      return t
        .replace(/oo+/gi, function (m) { return cap(m, '\u0001'); })
        .replace(/u/g, 'ou').replace(/U/g, 'Ou')
        .replace(/\u0001/g, 'ou').replace(/\u0001/gi, 'Ou')
        .replace(/ee+/gi, function (m) { return cap(m, 'î'); })
        .replace(/aa+/gi, function (m) { return cap(m, 'â'); })
        .replace(/sh/gi, function (m) { return cap(m, 'ch'); })
        .replace(/j/gi, function (m) { return cap(m, 'dj'); });
    },
    // secours si everyayah ne répond pas (lu directement par le lecteur, numéro de verset global)
    ALT: { 'Alafasy_128kbps': 'ar.alafasy', 'MaherAlMuaiqly128kbps': 'ar.mahermuaiqly', 'Husary_128kbps': 'ar.husary', 'Minshawy_Murattal_128kbps': 'ar.minshawi',
      'Abdurrahmaan_As-Sudais_192kbps': 'ar.abdurrahmaansudais', 'Saood_ash-Shuraym_128kbps': 'ar.saoodshuraym', 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net': 'ar.ahmedajamy',
      'Abdul_Basit_Murattal_192kbps': 'ar.abdulbasitmurattal', 'Abu_Bakr_Ash-Shaatree_128kbps': 'ar.shaatree', 'Hani_Rifai_192kbps': 'ar.hanirifai',
      'Muhammad_Ayyoub_128kbps': 'ar.muhammadayyoub', 'Abdullah_Basfar_192kbps': 'ar.abdullahbasfar' },
    altAudioUrl: function (folder, s, a) {
      var ed = Q.ALT[folder]; if (!ed) return null;
      return 'https://cdn.islamic.network/quran/audio/128/' + ed + '/' + g(s, a) + '.mp3';
    },
    audioUrl: function (folder, s, a) {
      var p = function (n) { return ('00' + n).slice(-3); };
      return 'https://everyayah.com/data/' + folder + '/' + p(s) + p(a) + '.mp3';
    },

    // Stockage du texte sur l'appareil (cache « hifz-text-v1 » : bien plus de place que localStorage, limité à ~5 Mo)
    _mem: {},
    tget: function (key) {
      if (Q._mem[key]) return Promise.resolve(Q._mem[key]);
      var old = null;
      try { old = localStorage.getItem(key); } catch (e) {}
      if (old) { // ancien emplacement : on déplace vers le cache
        try { var v0 = JSON.parse(old); Q._mem[key] = v0; Q.tput(key, v0).then(function () { try { localStorage.removeItem(key); } catch (e) {} }); return Promise.resolve(v0); } catch (e) {}
      }
      if (!window.caches) return Promise.resolve(null);
      return caches.open('hifz-text-v1').then(function (c) { return c.match('https://hifz.local/t/' + encodeURIComponent(key)); })
        .then(function (r) { return r ? r.json() : null; })
        .then(function (v) { if (v) Q._mem[key] = v; return v; })
        .catch(function () { return null; });
    },
    tput: function (key, v) {
      Q._mem[key] = v;
      if (!window.caches) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} return Promise.resolve(); }
      return caches.open('hifz-text-v1').then(function (c) {
        return c.put('https://hifz.local/t/' + encodeURIComponent(key), new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } }));
      }).catch(function (e) { showError('Enregistrement du texte sur l\'appareil', e); });
    },
    tcached: function (key) { return Q.tget(key).then(function (v) { return !!v; }); },

    // Texte : arabe (uthmani), traduction Hamidullah (celle de Mawaqit), phonétique
    // Tajwid en couleurs (Hafs) : texte balisé d'alquran.cloud, ex. « [q[د] » = qalqala
    fetchTajweed: function (s) {
      var key = 'qtaj:' + s;
      return Q.tget(key).then(function (hit) { return hit || fetch('https://api.alquran.cloud/v1/surah/' + s + '/quran-tajweed').then(function (r) {
        if (!r.ok) throw new Error('Tajwid de la sourate ' + s + ' indisponible (HTTP ' + r.status + ')'); return r.json();
      }).then(function (j) {
        var out = j.data.ayahs.map(function (x, i) {
          var tx = x.text;
          if (i === 0 && s !== 1 && s !== 9 && /^بِسْمِ/.test(tx)) { var k = tx.indexOf('رَّحِيمِ'); if (k > 0 && k < 200) { var sp = tx.indexOf(' ', k); if (sp > 0) tx = tx.slice(sp + 1); } }
          return tx;
        });
        Q.tput(key, out);
        return out;
      }); });
    },
    // Texte complet sans voyelles (pour comparer les versets entre eux), gardé en cache sur l'appareil
    loadAllText: function () {
      if (Q._all) return Promise.resolve(Q._all);
      var url = 'https://api.alquran.cloud/v1/quran/quran-simple-clean';
      var get = window.caches ? caches.open('hifz-data-v1').then(function (c) {
        return c.match(url).then(function (hit) {
          return hit || fetch(url).then(function (r) { if (!r.ok) throw new Error('Texte complet indisponible (HTTP ' + r.status + ')'); c.put(url, r.clone()); return r; });
        });
      }) : fetch(url);
      return get.then(function (r) { return r.json(); }).then(function (j) {
        var all = [null];
        j.data.surahs.forEach(function (su) {
          su.ayahs.forEach(function (a, i) {
            var w = a.text.split(/\s+/).filter(Boolean);
            if (i === 0 && su.number !== 1 && su.number !== 9 && w[0] === 'بسم') w = w.slice(4);
            all.push(w);
          });
        });
        if (all.length !== N + 1) throw new Error('Texte complet incomplet (' + (all.length - 1) + ' versets)');
        Q._all = all; return all;
      });
    },
    // index des expressions de 4 mots -> versets
    buildSimilar: function () {
      if (Q._sim) return Promise.resolve(Q._sim);
      return Q.loadAllText().then(function (all) {
        var idx = {};
        for (var gi = 1; gi < all.length; gi++) {
          var w = all[gi];
          for (var k = 0; k + 4 <= w.length; k++) {
            var key = w[k] + ' ' + w[k + 1] + ' ' + w[k + 2] + ' ' + w[k + 3];
            var l = idx[key] || (idx[key] = []);
            if (l[l.length - 1] !== gi) l.push(gi);
          }
        }
        Q._sim = idx; return idx;
      });
    },
    // versets qui partagent au moins une expression de 4 mots (les plus proches d'abord)
    similarTo: function (gi) {
      var all = Q._all, idx = Q._sim; if (!all || !idx) return [];
      var w = all[gi], cand = {};
      for (var k = 0; k + 4 <= w.length; k++) {
        var l = idx[w[k] + ' ' + w[k + 1] + ' ' + w[k + 2] + ' ' + w[k + 3]];
        if (!l || l.length > 40) continue; // expressions trop banales
        l.forEach(function (o) { if (o !== gi) cand[o] = (cand[o] || 0) + 1; });
      }
      return Object.keys(cand).filter(function (o) { return cand[o] >= 2 || w.length <= 6; }).map(function (o) { return { g: +o, n: cand[o] + 3 }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
    },
    arDigits: function (n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); },

    // Warsh / Qalun : texte arabe de fawazahmed0/quran-api (numérotation alignée sur celle de l'appli), le reste (traduction, pages) d'alquran.cloud
    fetchSurah: function (s, riw) {
      if (riw === 'warsh' || riw === 'qalun') {
        var k2 = 'qtext3:' + s + ':' + riw;
        var ed = riw === 'warsh' ? 'ara-quranwarsh' : 'ara-quranqaloon';
        return Q.tget(k2).then(function (hit2) { return hit2 || Promise.all([Q.fetchSurah(s), fetch('https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/' + ed + '/' + s + '.json').then(function (r) {
          if (!r.ok) throw new Error('Texte ' + riw + ' de la sourate ' + s + ' indisponible (HTTP ' + r.status + ')'); return r.json();
        })]).then(function (res) {
          var base = res[0], vs = res[1].chapter;
          if (vs.length !== base.length) throw new Error('Texte ' + riw + ' : nombre de versets différent (' + vs.length + ' / ' + base.length + ')');
          var out = base.map(function (v, i) { return { a: v.a, ar: vs[i].text, fr: v.fr, tr: '', page: v.page }; });
          Q.tput(k2, out);
          return out;
        }); });
      }
      var key = 'qtext3:' + s;
      var url = 'https://api.alquran.cloud/v1/surah/' + s + '/editions/quran-uthmani,fr.hamidullah,en.transliteration';
      // secours si alquran.cloud ne répond pas : quran-api (jsdelivr), sans phonétique
      var fallback = function (err) {
        var base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/';
        var get = function (ed) { return fetch(base + ed + '/' + s + '.json').then(function (r) { if (!r.ok) throw err; return r.json(); }); };
        return Promise.all([get('ara-quranuthmanihaf'), get('fra-muhammadhamidul')]).then(function (res) {
          var ar = res[0].chapter, fr = res[1].chapter;
          var res2 = ar.map(function (x, i) {
            var t = x.text;
            if (i === 0 && s !== 1 && s !== 9) { var parts = t.split(' '); if (parts.length > 4 && /^بِسْمِ/.test(parts[0])) t = parts.slice(4).join(' '); }
            return { a: x.verse, ar: t, fr: fr[i] ? fr[i].text : '', tr: '', page: Q.pageOf(g(s, x.verse)) };
          });
          res2._fb = true;
          return res2;
        });
      };
      return Q.tget(key).then(function (hit) { return hit || fetch(url).then(function (r) {
        if (!r.ok) throw new Error('Texte de la sourate ' + s + ' indisponible (HTTP ' + r.status + ')');
        return r.json();
      }).then(function (j) {
        var ed = j.data;
        var ar = ed[0].ayahs, fr = ed[1].ayahs, tr = ed[2].ayahs;
        var out = ar.map(function (x, i) {
          var t = x.text;
          // le 1er verset (sauf Al-Fatiha et At-Tawba) commence par la basmala dans ce texte : on la sépare
          if (i === 0 && s !== 1 && s !== 9) {
            var parts = t.split(' ');
            if (parts.length > 4 && /^بِسْمِ/.test(parts[0])) t = parts.slice(4).join(' ');
          }
          return { a: x.numberInSurah, ar: t, fr: fr[i].text, tr: tr[i].text, page: x.page };
        });
        return out;
      }, function (err) { return fallback(err); }).then(function (out) {
        if (out._fb) return out; // version de secours : pas mise en cache (on retentera alquran.cloud)
        Q.tput(key, out);
        return out;
      }); });
    },

    // Télécharge tout le texte (114 sourates + texte complet pour les versets similaires) pour lire sans connexion.
    // Ne retélécharge pas ce qui est déjà sur l'appareil. onStep(fait, total)
    textAll: { running: false, done: 0, total: 114, ok: false, err: null },
    downloadAllText: function (riw, onStep) {
      var st = Q.textAll;
      if (st.running) return st.promise;
      st.running = true; st.err = null; st.done = 0;
      var tick = function () { try { onStep && onStep(st.done, st.total); } catch (e) {} };
      var one = function (s) {
        var keys = ['qtext3:' + s]; if (riw === 'warsh' || riw === 'qalun') keys.push('qtext3:' + s + ':' + riw);
        return Promise.all(keys.map(Q.tcached)).then(function (h) {
          if (h.every(Boolean)) return;
          return Q.fetchSurah(s, riw).then(function (out) { if (out && out._fb) throw new Error('alquran.cloud ne répond pas'); });
        }).then(function () { st.done++; tick(); });
      };
      var next = 1;
      var worker = function () { // 3 sourates à la fois
        if (next > 114) return Promise.resolve();
        var s = next++;
        return one(s).then(worker);
      };
      st.promise = Promise.all([worker(), worker(), worker()]).then(function () {
        return Q.loadAllText().catch(function () {});
      }).then(function () {
        st.running = false; st.ok = true;
        try { localStorage.setItem('hifz:textAll', riw || 'hafs'); } catch (e) {}
        tick(); return true;
      }, function (e) {
        st.running = false; st.err = e; tick(); throw e;
      });
      return st.promise;
    }
  };
  window.Q = Q;
})();
