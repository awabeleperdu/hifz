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
  var auth = null, db = null, saveTimer = null, unsub = null;
  var DEEP = ['progress', 'reviews', 'learnedAt', 'log']; // comparés entrée par entrée
  var DELAY = window.HIFZ_SAVE_DELAY || 30000, MIN_GAP = 6000;                        // regroupement, et écart mini entre 2 écritures (règles : 5 s)
  var lastWrite = 0, writing = false, exists = false, failCount = 0;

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

    init: function (cb) {
      if (!useFirebase) {
        var raw = null;
        try { raw = localStorage.getItem('hifz:local'); } catch (e) {}
        Store.data = merge(raw ? JSON.parse(raw) : null);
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

      auth.getRedirectResult().catch(function (e) { showError('Connexion Google', e); });
      auth.onAuthStateChanged(function (u) {
        if (unsub) { unsub(); unsub = null; }
        if (!u) { Store.user = null; Store.data = null; Store.saved = null; cb(null); return; }
        Store.user = u;
        var ref = db.collection('users').doc(u.uid);
        ref.get().then(function (snap) {
          exists = snap.exists;
          var raw = snap.exists ? JSON.parse(JSON.stringify(snap.data(), function (k, v) { return k === 't' && v && v.seconds !== undefined ? undefined : v; })) : null;
          if (raw) delete raw.t;
          Store.saved = raw ? snapshotOf(raw) : {};         // ce qui est réellement en ligne
          Store.data = merge(raw ? JSON.parse(JSON.stringify(raw)) : null);
          if (!Store.data.profile.name && u.displayName) Store.data.profile.name = u.displayName.split(' ')[0];
          if (u.email && Store.data.profile.email !== u.email) { Store.data.profile.email = u.email; Store.saveSoon(); }
          if (!snap.exists) Store.saveSoon();
          Store.listen(ref);
          cb(u);
        }).catch(function (e) {
          showError('Lecture de tes données (connexion ? règles Firestore publiées ?)', e);
          Store.data = merge(null); Store.saved = {}; cb(u);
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
        if (changed) Store.onRemote();
      }, function (e) { if (e.code !== 'permission-denied' || Store.user) showError('Synchronisation', e); });
    },

    db: function () { return db; },
    signIn: function (email, pw, remember) {
      var P = firebase.auth.Auth.Persistence;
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
      var p = new firebase.auth.GoogleAuthProvider();
      return auth.signInWithPopup(p).catch(function (e) {
        if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return auth.signInWithRedirect(p);
        throw e;
      });
    },
    reset: function (email) { return auth.sendPasswordResetEmail(email); },
    signOut: function () {
      if (!useFirebase) return Promise.resolve();
      return Store.saveNow(true).then(function () { if (unsub) { unsub(); unsub = null; } return auth.signOut(); });
    },

    // à appeler après chaque modification : l'envoi est regroupé
    save: function () {
      if (!useFirebase) { Store.saveNow(); return; }
      Store.onSaveState('pending');
      if (!saveTimer) saveTimer = setTimeout(function () { saveTimer = null; Store.saveNow(); }, DELAY);
    },
    // modification importante (objectif, questionnaire…) : envoi dans ~2 s
    saveSoon: function () {
      if (!useFirebase) { Store.saveNow(); return; }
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
      if (writing) { Store.save(); return Promise.resolve(); }
      if (navigator.onLine === false) { Store.onSaveState('pending'); return Promise.resolve(); } // renvoyé au retour du réseau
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
      Store.saved = now; writing = true; lastWrite = Date.now();
      Store.onSaveState('saving');
      return op.then(function () {
        writing = false; exists = true; failCount = 0; Store.onSaveState('ok');
        if (Store.dirty()) Store.save();
      }).catch(function (e) {
        writing = false;
        // rien n'a été enregistré : on remet l'ancienne photo pour renvoyer ces changements
        Object.keys(sentKeys).forEach(function (k) { if (before[k] === undefined) delete Store.saved[k]; else Store.saved[k] = before[k]; });
        if (!exists) Store.saved = before;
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
      return db.collection('users').doc(u.uid).delete().then(function () { return u.delete(); }).catch(function (e) {
        if (e.code === 'auth/requires-recent-login') throw new Error('Par sécurité, déconnecte-toi puis reconnecte-toi, et relance la suppression (tes données en ligne sont déjà effacées).');
        throw e;
      });
    }
  };

  function flush() { if (useFirebase && Store.data && (saveTimer || Store.dirty())) Store.saveNow(true); }
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  window.addEventListener('online', function () { if (Store.dirty()) Store.saveSoon(); });
  window.Store = Store;
})();
