// Comptes + sauvegarde. Firebase si configuré (Auth + Firestore, 1 document par utilisateur),
// sinon mode local (localStorage). Toutes les erreurs remontent à l'écran.
//
// Sauvegarde en ligne :
// - on n'envoie QUE ce qui a changé (champ par champ, et entrée par entrée pour progress/reviews/learnedAt/log)
//   -> deux appareils ouverts en même temps ne s'écrasent plus ;
// - les changements sont regroupés (1 envoi toutes les ~30 s au plus, + à la fermeture / mise en arrière-plan)
//   -> beaucoup moins d'écritures Firestore ;
// - l'appli écoute le document : un changement fait sur un autre appareil arrive tout seul.
(function () {
  var cfg = window.FIREBASE_CONFIG || {};
  var useFirebase = !!(cfg.apiKey && cfg.projectId && window.firebase);
  var fbMissing = !!(cfg.apiKey && cfg.projectId && !window.firebase); // scripts Firebase pas chargés (pas de réseau, pas encore en cache)
  var auth = null, db = null, saveTimer = null, unsub = null;
  var DEEP = ['progress', 'reviews', 'learnedAt', 'log']; // comparés entrée par entrée
  var DELAY = window.HIFZ_SAVE_DELAY || 30000, MIN_GAP = 6000;                        // regroupement, et écart mini entre 2 écritures (règles : 5 s)
  var lastWrite = 0, writing = false, exists = false, failCount = 0, inflightBefore = null, backupTimer = null;

  function defaults() {
    return {
      v: 1,
      profile: { name: '' },
      progress: {},          // { "68": "222111" } 0 rien · 1 en cours · 2 mémorisé
      goal: null,
      settings: { reciter: 'MaherAlMuaiqly128kbps', translit: false, trans: true, arSize: 28,
        pct: 'pages', maxReview: 6, order: 'end', trStyle: 'fr', repEach: 3, repAll: 1, repPause: 0, riwaya: 'hafs', arabic: '', theme: 'nuit', rate: 1, tajweed: false, similar: true },
      reviews: {},           // { "<page>": { due, interval, last } }
      learnedAt: {},         // { "<page>": "2026-12-01" } dernière fois qu'un verset de la page a été mémorisé
      log: {},               // { "2026-12-01": { l: versets appris, r: pages révisées, rd: versets lus } }
      weak: [],              // [{ s, a, note, n }]
      reading: { last: null, counts: {}, khatma: { n: 0, start: null, done: {}, total: 0 } }, // lecture libre
      createdAt: new Date().toISOString()
    };
  }
  function merge(d) {
    var base = defaults();
    d = d || {};
    delete d.t;
    Object.keys(base).forEach(function (k) { if (d[k] === undefined) d[k] = base[k]; });
    Object.keys(base.settings).forEach(function (k) { if (d.settings[k] === undefined) d.settings[k] = base.settings[k]; });
    return d;
  }
  function J(x) { return JSON.stringify(x === undefined ? null : x); }
  // photo de ce qui est enregistré en ligne : { champ: json } et pour DEEP { champ: { entrée: json } }
  function snapshotOf(d) {
    var s = {};
    Object.keys(d).forEach(function (k) {
      if (k === 't') return;
      if (DEEP.indexOf(k) >= 0 && d[k] && typeof d[k] === 'object') { s[k] = {}; Object.keys(d[k]).forEach(function (e) { s[k][e] = J(d[k][e]); }); }
      else s[k] = J(d[k]);
    });
    return s;
  }
  // Copie sur l'appareil de tes données + de ce qui est en ligne (toujours tenue à jour) :
  // - les changements pas encore envoyés (hors-ligne, appli fermée trop tôt…) sont réappliqués à la prochaine ouverture, puis envoyés ;
  // - sans internet, l'appli s'ouvre avec cette copie si Firebase n'a rien en mémoire.
  function pendKey() { return Store.user && Store.user.uid ? 'hifz:pend:' + Store.user.uid : null; }
  function backupNow() {
    clearTimeout(backupTimer); backupTimer = null;
    var k = pendKey(); if (!useFirebase || !k || !Store.data || !Store.saved) return;
    try {
      localStorage.setItem(k, JSON.stringify({ d: Store.data, s: writing && inflightBefore ? inflightBefore : Store.saved, ex: exists, at: Date.now() }));
    } catch (e) { /* stockage plein : la sauvegarde en ligne reste la référence */ }
  }
  function readCopy(uid) {
    try { var c = JSON.parse(localStorage.getItem('hifz:pend:' + uid) || 'null'); return c && c.d && c.s ? c : null; } catch (e) { return null; }
  }
  function useCopy(c) {
    exists = c.ex !== undefined ? c.ex : Object.keys(c.s).length > 0;
    Store.saved = c.s; Store.data = merge(c.d);
  }
  function backupSoon() { if (!backupTimer) backupTimer = setTimeout(backupNow, 1500); }
  // réapplique les changements locaux non envoyés (même logique que l'envoi : seulement ce qui avait changé)
  function applyPending(d, ld, ls) {
    var n = 0, keys = {};
    Object.keys(ld).concat(Object.keys(ls)).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      if (k === 't') return;
      if (DEEP.indexOf(k) >= 0 && ld[k] && typeof ld[k] === 'object') {
        var base = ls[k] && typeof ls[k] === 'object' ? ls[k] : {}, ek = {};
        if (!d[k] || typeof d[k] !== 'object') d[k] = {};
        Object.keys(ld[k]).concat(Object.keys(base)).forEach(function (e) { ek[e] = 1; });
        Object.keys(ek).forEach(function (e) {
          var lj = Object.prototype.hasOwnProperty.call(ld[k], e) ? J(ld[k][e]) : undefined;
          if (lj === base[e]) return;
          if (lj === undefined) delete d[k][e]; else d[k][e] = ld[k][e];
          n++;
        });
      } else {
        var lj2 = J(ld[k]);
        if (lj2 === ls[k]) return;
        if (ld[k] === undefined) delete d[k]; else d[k] = ld[k];
        n++;
      }
    });
    return n;
  }
  function pruneLog(d) { // garde ~3 ans de journal (limite de taille)
    var ks = Object.keys(d.log || {}).sort();
    if (ks.length > 1100) ks.slice(0, ks.length - 1100).forEach(function (k) { delete d.log[k]; });
  }

  var Store = {
    mode: useFirebase ? 'firebase' : 'local',
    user: null,
    data: null,
    saved: null,
    onSaveState: function () {},
    onRemote: function () {},
    onAuthReady: function () {},

    init: function (cb) {
      if (fbMissing) {
        Store.mode = 'firebase'; Store.user = { uid: '?', email: '' }; Store.offlineWait = true;
        cb(Store.user); return;
      }
      if (!useFirebase) {
        var raw = null;
        try { raw = localStorage.getItem('hifz:local'); } catch (e) {}
        var parsed = null;
        try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { showError('Données locales illisibles (copie gardée sous hifz:local-corrompu)', e); try { localStorage.setItem('hifz:local-corrompu', raw); } catch (e2) {} }
        Store.data = merge(parsed);
        Store.user = { uid: 'local', email: 'mode local' };
        cb(Store.user);
        return;
      }
      try {
        firebase.initializeApp(cfg);
        auth = firebase.auth();
        db = firebase.firestore();
        if (window.HIFZ_EMU) { auth.useEmulator('http://127.0.0.1:9099'); db.useEmulator('127.0.0.1', 8081); } // tests locaux uniquement
        // garde une copie locale : l'appli s'ouvre aussi sans internet
        db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
      } catch (e) { showError('Initialisation Firebase (vérifie js/firebase-config.js)', e); cb(null); return; }

      // Démarrage immédiat avec la copie du téléphone (sans attendre Firebase, qui peut mettre 10 à 30 s
      // à abandonner quand il n'y a pas de réseau) ; la connexion est confirmée ensuite en arrière-plan.
      var booted = false;
      try {
        var last = localStorage.getItem('hifz:lastuid'), lc = last && !localStorage.getItem('hifz:noremember') ? readCopy(last) : null;
        if (lc) {
          useCopy(lc);
          Store.user = { uid: last, email: (lc.d.profile && lc.d.profile.email) || '', emailVerified: false };
          Store.authPending = true; booted = true;
          cb(Store.user);
        }
      } catch (e) { showError('Ouverture avec la copie du téléphone', e); }

      auth.getRedirectResult().catch(function (e) { if (e.code !== 'auth/network-request-failed') showError('Connexion Google', e); });
      auth.onAuthStateChanged(function (u) {
        if (unsub) { unsub(); unsub = null; }
        var wasBooted = booted; booted = false;
        if (wasBooted && u && Store.user && u.uid === Store.user.uid) {
          // déjà ouvert avec la copie : on branche juste la synchro
          Store.user = u; Store.authPending = false;
          try { localStorage.setItem('hifz:lastuid', u.uid); } catch (e) {}
          Store.listen(db.collection('users').doc(u.uid));
          if (Store.dirty()) Store.saveSoon();
          Store.onAuthReady();
          return;
        }
        Store.authPending = false;
        if (!u) { Store.user = null; Store.data = null; Store.saved = null; cb(null); return; }
        Store.user = u;
        try { if (!localStorage.getItem('hifz:noremember')) localStorage.setItem('hifz:lastuid', u.uid); } catch (e) {}
        var ref = db.collection('users').doc(u.uid);
        Store.offlineWait = false;
        var copy0 = readCopy(u.uid);
        if (copy0) { // copie sur l'appareil : ouverture immédiate, la synchro rattrape le reste
          useCopy(copy0);
          Store.listen(ref);
          if (Store.dirty()) Store.saveSoon();
          cb(u);
          return;
        }
        ref.get().then(function (snap) {
          // hors-ligne, Firebase peut répondre « pas de document » juste parce qu'il ne l'a pas en mémoire :
          // surtout ne pas repartir d'un compte vide (il écraserait ta progression en ligne au retour du réseau)
          if (!snap.exists && snap.metadata && snap.metadata.fromCache) { var off = new Error('pas de connexion'); off.code = 'unavailable'; throw off; }
          exists = snap.exists;
          var raw = snap.exists ? JSON.parse(JSON.stringify(snap.data(), function (k, v) { return k === 't' && v && v.seconds !== undefined ? undefined : v; })) : null;
          if (raw) delete raw.t;
          Store.saved = raw ? snapshotOf(raw) : {};         // ce qui est réellement en ligne
          Store.data = merge(raw ? JSON.parse(JSON.stringify(raw)) : null);
          if (!Store.data.profile.name && u.displayName) Store.data.profile.name = u.displayName.split(' ')[0];
          if (u.email && Store.data.profile.email !== u.email) { Store.data.profile.email = u.email; Store.saveSoon(); }
          if (!snap.exists) Store.saveSoon();
          try { // changements faits sur cet appareil et jamais envoyés
            var pk = 'hifz:pend:' + u.uid, pend = JSON.parse(localStorage.getItem(pk) || 'null');
            if (pend && pend.d && pend.s && Date.now() - (pend.at || 0) < 30 * 864e5) { if (applyPending(Store.data, pend.d, pend.s)) Store.saveSoon(); }
            else if (pend) localStorage.removeItem(pk);
          } catch (e) { showError('Reprise des changements hors-ligne', e); }
          Store.listen(ref);
          backupSoon();
          cb(u);
        }).catch(function (e) {
          var offline = navigator.onLine === false || e.code === 'unavailable' || /offline|connexion/i.test(e.message || '');
          var copy = null;
          try { copy = JSON.parse(localStorage.getItem('hifz:pend:' + u.uid) || 'null'); } catch (e2) {}
          if (copy && copy.d && copy.s) {
            // pas de réseau : on reprend la copie de l'appareil ; seuls les changements faits ensuite seront envoyés
            exists = copy.ex !== undefined ? copy.ex : Object.keys(copy.s).length > 0;
            Store.saved = copy.s; Store.data = merge(copy.d);
            Store.listen(ref); // se met à jour tout seul quand le réseau revient
            if (!offline) showError('Lecture de tes données en ligne (copie de l\'appareil utilisée)', e);
            cb(u);
          } else {
            // rien sur l'appareil : on n'invente pas un compte vide, on attend le réseau
            Store.data = null; Store.saved = null; Store.offlineWait = true;
            if (!offline) showError('Lecture de tes données (connexion ? règles Firestore publiées ?)', e);
            cb(u);
          }
        });
      });
    },

    // changements venus d'un autre appareil
    listen: function (ref) {
      unsub = ref.onSnapshot(function (snap) {
        if (!snap.exists || snap.metadata.hasPendingWrites || !Store.data) return;
        exists = true;
        var remote = snap.data(), d = Store.data, sv = Store.saved, changed = false;
        Object.keys(remote).forEach(function (k) {
          if (k === 't') return;
          if (DEEP.indexOf(k) >= 0 && remote[k] && typeof remote[k] === 'object') {
            var svk = sv[k] && typeof sv[k] === 'object' ? sv[k] : (sv[k] = {});
            if (!d[k] || typeof d[k] !== 'object') d[k] = {};
            var all = {};
            Object.keys(remote[k]).concat(Object.keys(svk)).forEach(function (e) { all[e] = 1; });
            Object.keys(all).forEach(function (e) {
              var rj = remote[k].hasOwnProperty(e) ? J(remote[k][e]) : undefined;
              if (rj === svk[e]) return;                              // pas changé côté serveur
              var localDirty = J(d[k][e]) !== (svk[e] === undefined ? J(undefined) : svk[e]);
              if (!localDirty) { if (rj === undefined) delete d[k][e]; else d[k][e] = remote[k][e]; changed = true; }
              if (rj === undefined) delete svk[e]; else svk[e] = rj;
            });
          } else {
            var r = J(remote[k]);
            if (r === sv[k]) return;
            if (J(d[k]) === sv[k] || sv[k] === undefined) { d[k] = remote[k]; changed = true; }
            sv[k] = r;
          }
        });
        backupSoon();
        if (changed) Store.onRemote();
      }, function (e) { if (e.code !== 'permission-denied' || Store.user) showError('Synchronisation', e); });
    },

    db: function () { return db; },
    signIn: function (email, pw, remember) {
      var P = firebase.auth.Auth.Persistence;
      try { if (remember) localStorage.removeItem('hifz:noremember'); else localStorage.setItem('hifz:noremember', '1'); } catch (e) {}
      return auth.setPersistence(remember ? P.LOCAL : P.SESSION).then(function () {
        return auth.signInWithEmailAndPassword(email, pw);
      });
    },
    signUp: function (email, pw, name) {
      return auth.createUserWithEmailAndPassword(email, pw).then(function (c) {
        if (name) return c.user.updateProfile({ displayName: name });
      });
    },
    google: function () {
      try { localStorage.removeItem('hifz:noremember'); } catch (e) {}
      var p = new firebase.auth.GoogleAuthProvider();
      return auth.signInWithPopup(p).catch(function (e) {
        if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return auth.signInWithRedirect(p);
        throw e;
      });
    },
    reset: function (email) { return auth.sendPasswordResetEmail(email); },
    signOut: function () {
      if (!useFirebase) return Promise.resolve();
      return Store.saveNow(true).then(function () {
        if (unsub) { unsub(); unsub = null; }
        try { localStorage.removeItem('hifz:lastuid'); if (!Store.dirty()) localStorage.removeItem(pendKey()); } catch (e) {}
        return auth.signOut();
      });
    },

    // à appeler après chaque modification : l'envoi est regroupé
    save: function () {
      if (!useFirebase) { Store.saveNow(); return; }
      Store.onSaveState('pending'); backupSoon();
      if (!saveTimer) saveTimer = setTimeout(function () { saveTimer = null; Store.saveNow(); }, DELAY);
    },
    // modification importante (objectif, questionnaire…) : envoi dans ~2 s
    saveSoon: function () {
      if (!useFirebase) { Store.saveNow(); return; }
      backupSoon();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () { saveTimer = null; Store.saveNow(); }, 2000);
    },
    dirty: function () {
      if (!Store.data || !Store.saved) return false;
      var now = snapshotOf(Store.data), sv = Store.saved;
      return Object.keys(now).some(function (k) {
        if (DEEP.indexOf(k) >= 0 && typeof now[k] === 'object') {
          var a = now[k], b = sv[k] || {};
          return Object.keys(a).some(function (e) { return a[e] !== b[e]; }) || Object.keys(b).some(function (e) { return !(e in a); });
        }
        return now[k] !== sv[k];
      });
    },
    saveNow: function (force) {
      clearTimeout(saveTimer); saveTimer = null;
      if (!Store.data) return Promise.resolve();
      if (!useFirebase) {
        try { localStorage.setItem('hifz:local', JSON.stringify(Store.data)); Store.onSaveState('ok'); }
        catch (e) { showError('Sauvegarde locale', e); Store.onSaveState('error'); }
        return Promise.resolve();
      }
      if (!Store.user || !Store.saved) return Promise.resolve();
      if (Store.authPending) { Store.onSaveState('pending'); backupNow(); return Promise.resolve(); } // envoyé dès que la connexion est confirmée
      if (writing) { Store.save(); return Promise.resolve(); }
      if (navigator.onLine === false) { Store.onSaveState('pending'); backupNow(); return Promise.resolve(); } // gardé sur l'appareil, renvoyé au retour du réseau
      var wait = lastWrite + MIN_GAP - Date.now();
      if (wait > 0 && !force) { saveTimer = setTimeout(function () { saveTimer = null; Store.saveNow(); }, wait); return Promise.resolve(); }

      pruneLog(Store.data);
      var clean = JSON.parse(JSON.stringify(Store.data)); // retire les undefined (refusés par Firestore)
      var now = snapshotOf(clean), sv = Store.saved, FV = firebase.firestore.FieldValue, FP = firebase.firestore.FieldPath;
      var ref = db.collection('users').doc(Store.user.uid), op, args = [], sentKeys = {};
      if (!exists) {
        clean.t = FV.serverTimestamp();
        op = ref.set(clean);
      } else {
        Object.keys(now).forEach(function (k) {
          if (DEEP.indexOf(k) >= 0 && typeof now[k] === 'object' && sv[k] && typeof sv[k] === 'object') {
            var a = now[k], b = sv[k];
            Object.keys(a).forEach(function (e) { if (a[e] !== b[e]) { args.push(new FP(k, e), clean[k][e]); sentKeys[k] = 1; } });
            Object.keys(b).forEach(function (e) { if (!(e in a)) { args.push(new FP(k, e), FV.delete()); sentKeys[k] = 1; } });
          } else if (now[k] !== sv[k]) { args.push(new FP(k), clean[k]); sentKeys[k] = 1; }
        });
        Object.keys(sv).forEach(function (k) { if (!(k in now)) { args.push(new FP(k), FV.delete()); sentKeys[k] = 1; } });
        if (!args.length) { Store.onSaveState('ok'); return Promise.resolve(); }
        args.push(new FP('t'), FV.serverTimestamp());
        op = ref.update.apply(ref, args);
      }
      var before = Store.saved;
      inflightBefore = before; Store.saved = now; writing = true; lastWrite = Date.now();
      Store.onSaveState('saving');
      return op.then(function () {
        writing = false; inflightBefore = null; exists = true; failCount = 0; Store.onSaveState('ok');
        backupNow();
        if (Store.dirty()) Store.save();
      }).catch(function (e) {
        writing = false;
        // rien n'a été enregistré : on remet l'ancienne photo pour renvoyer ces changements
        Object.keys(sentKeys).forEach(function (k) { if (before[k] === undefined) delete Store.saved[k]; else Store.saved[k] = before[k]; });
        if (!exists) Store.saved = before;
        inflightBefore = null; backupNow();
        failCount++;
        Store.onSaveState('error');
        if (e.code === 'not-found') { exists = false; }
        if (failCount >= 3 || (e.code !== 'permission-denied' && e.code !== 'unavailable' && e.code !== 'not-found')) showError('Sauvegarde en ligne (nouvel essai automatique)', e);
        if (failCount < 8) { saveTimer = setTimeout(function () { saveTimer = null; Store.saveNow(); }, MIN_GAP * failCount); }
      });
    },
    resetData: function () {
      var keep = { onboarded: Store.data.onboarded, consent: Store.data.consent, profile: Store.data.profile };
      Store.data = merge(null); Object.keys(keep).forEach(function (k) { if (keep[k] !== undefined) Store.data[k] = keep[k]; });
      return Store.saveNow(true);
    },
    // RGPD : supprime le document puis le compte
    deleteAccount: function () {
      if (!useFirebase) { localStorage.removeItem('hifz:local'); Store.data = merge(null); return Promise.resolve(); }
      clearTimeout(saveTimer); saveTimer = null;
      var u = auth.currentUser; if (!u) return Promise.reject(new Error('Pas connecté'));
      if (unsub) { unsub(); unsub = null; }
      clearTimeout(backupTimer); backupTimer = null;
      return db.collection('users').doc(u.uid).delete().then(function () { try { localStorage.removeItem('hifz:pend:' + u.uid); localStorage.removeItem('hifz:lastuid'); } catch (e) {} return u.delete(); }).catch(function (e) {
        if (e.code === 'auth/requires-recent-login') {
          // les données en ligne sont effacées : on déconnecte pour qu'elles ne soient pas renvoyées depuis la mémoire
          Store.data = null; Store.saved = null;
          try { localStorage.removeItem('hifz:pend:' + u.uid); } catch (e2) {}
          return auth.signOut().then(function () { throw new Error('Tes données en ligne sont effacées. Par sécurité, reconnecte-toi puis relance « Supprimer mon compte » pour effacer aussi le compte de connexion.'); });
        }
        throw e;
      });
    }
  };

  function flush() {
    if (!useFirebase || !Store.data || !(saveTimer || Store.dirty())) return;
    backupNow();
    var wait = lastWrite + MIN_GAP - Date.now();
    if (wait > 0) { clearTimeout(saveTimer); saveTimer = setTimeout(function () { saveTimer = null; Store.saveNow(); }, wait); }
    else Store.saveNow(true);
  }
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  window.addEventListener('online', function () {
    if (Store.offlineWait) { location.reload(); return; }
    if (Store.dirty()) Store.saveSoon();
  });
  window.Store = Store;
})();
