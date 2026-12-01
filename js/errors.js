// Affiche toute erreur directement à l'écran (utile sur téléphone, sans console).
(function () {
  function show(msg) {
    var box = document.getElementById('errbox');
    if (!box) { alert(msg); return; }
    box.hidden = false;
    var line = document.createElement('div');
    line.textContent = '⚠ ' + msg;
    box.appendChild(line);
    if (!box.querySelector('button')) {
      var b = document.createElement('button');
      b.textContent = 'Fermer';
      b.onclick = function () { box.hidden = true; box.innerHTML = ''; };
      box.prepend(b);
    }
  }
  window.showError = function (where, err) {
    var m = (err && (err.message || err.code)) || String(err);
    show(where + ' : ' + m);
  };
  window.addEventListener('error', function (e) {
    show((e.message || 'Erreur') + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    show('Promesse rejetée : ' + ((r && (r.message || r.code)) || r));
  });
})();
