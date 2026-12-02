// Comptes + sauvegarde. Firebase si configuré (Auth + Firestore, 1 document par utilisateur),
// sinon mode local (localStorage). Toutes les erreurs remontent à l'écran.
(function () {
  var cfg = window.FIREBASE_CONFIG || {};
  var useFirebase = !!(cfg.apiKey && cfg.projectId && window.firebase);
  var auth = null, db = null, saveTimer = null;

  function defaults() {
    return {
      v: 1,
      profile: { name: '' },
      progress: {},          // { "68": "222111" } 0 rien · 1 en cours · 2 mémorisé
      goal: null,
      settings: { reciter: 'MaherAlMuaiqly128kbps', translit: true, trans: true, arSize: 28,
        pct: 'pages', maxReview: 6, order: 'end', trStyle: 'fr', repEach: 3, repAll: 1, repPause: 0, riwaya: 'hafs', arabic: '' },
      reviews: {},           // { "<page>": { due, interval, last } }
      learnedAt: {},         // { "<page>": "2026-12-01" } dernière fois qu'un verset de la page a été mémorisé
      log: {},               // { "2026-12-01": { l: versets appris, r: pages révisées } }
      weak: [],              // [{ s, a, note, n }]
      reading: { last: null, counts: {}, khatma: { n: 0, start: null, done: {}, total: 0 } }, // lecture libre
      createdAt: new Date().toISOString()
    };
  }
  function merge(d) {
    var base = defaults();
    d = d || {};
    Object.keys(base).forEach(function (k) { if (d[k] === undefined) d[k] = base[k]; });
    Object.keys(base.settings).forEach(function (k) { if (d.settings[k] === undefined) d.settings[k] = base.settings[k]; });
    return d;
  }

  var Store = {
    mode: useFirebase ? 'firebase' : 'local',
    user: null,
    data: null,
    saving: false,
    onSaveState: function () {},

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
        // garde une copie locale : l'appli s'ouvre aussi sans internet
        db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
      } catch (e) { showError('Initialisation Firebase (vérifie js/firebase-config.js)', e); cb(null); return; }

      auth.getRedirectResult().catch(function (e) { showError('Connexion Google', e); });
      auth.onAuthStateChanged(function (u) {
        if (!u) { Store.user = null; Store.data = null; cb(null); return; }
        Store.user = u;
        db.collection('users').doc(u.uid).get().then(function (snap) {
          Store.data = merge(snap.exists ? snap.data() : null);
          if (!Store.data.profile.name && u.displayName) Store.data.profile.name = u.displayName.split(' ')[0];
          if (!snap.exists) Store.saveNow();
          cb(u);
        }).catch(function (e) {
          showError('Lecture de tes données (règles Firestore publiées ?)', e);
          Store.data = merge(null); cb(u);
        });
      });
    },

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
      return Store.saveNow().then(function () { return auth.signOut(); });
    },

    save: function () {
      clearTimeout(saveTimer);
      Store.onSaveState('pending');
      saveTimer = setTimeout(Store.saveNow, 700);
    },
    saveNow: function () {
      clearTimeout(saveTimer); saveTimer = null;
      if (!Store.data) return Promise.resolve();
      if (!useFirebase) {
        try { localStorage.setItem('hifz:local', JSON.stringify(Store.data)); Store.onSaveState('ok'); }
        catch (e) { showError('Sauvegarde locale', e); Store.onSaveState('error'); }
        return Promise.resolve();
      }
      if (!Store.user) return Promise.resolve();
      Store.onSaveState('saving');
      var clean = JSON.parse(JSON.stringify(Store.data)); // retire les undefined (refusés par Firestore)
      return db.collection('users').doc(Store.user.uid).set(clean).then(function () {
        Store.onSaveState('ok');
      }).catch(function (e) { showError('Sauvegarde en ligne', e); Store.onSaveState('error'); });
    },
    resetData: function () { Store.data = merge(null); return Store.saveNow(); }
  };

  window.addEventListener('beforeunload', function () { if (saveTimer) Store.saveNow(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && saveTimer) Store.saveNow(); });
  window.Store = Store;
})();
