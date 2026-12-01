# Hifz — suivi de mémorisation du Coran

Appli web (PWA) pour suivre sa mémorisation : % du Coran connu, versets, juz/hizb/sourates, objectifs avec programme automatique, révision espacée, lecture verset par verset avec phonétique, traduction Muhammad Hamidullah et 18 récitateurs (dont Maher Al-Muaiqly et Nasser Al-Qatami).

- Site : https://awabeleperdu.github.io/hifz/
- Backend : Firebase (Auth e-mail + Google, Firestore — 1 document par utilisateur, règles dans `firestore.rules`)
- Texte & traduction : api.alquran.cloud · Audio : everyayah.com

Fichiers : `index.html`, `css/style.css`, `js/app.js` (interface), `js/store.js` (comptes/sauvegarde), `js/quran.js` (calculs, texte, audio), `js/data.js` (métadonnées), `js/firebase-config.js`, `js/errors.js` (erreurs affichées à l'écran).
