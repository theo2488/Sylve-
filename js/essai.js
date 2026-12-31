// Sylve : partie d'essai de la prochaine mise à jour (adresse du jeu suivie de ?essai=1), pour la jouer sur un vrai appareil avant de l'ouvrir à tous.
// Sans ce paramètre, ce fichier ne fait rien. Avec lui, dans cet onglet seulement :
//   - les interrupteurs DOMAINE.version et FONCIER.ouvert sont allumés ;
//   - tout ce que le jeu garde sur l'appareil porte un autre nom (« essai: »…) : la vraie partie n'est ni lue, ni modifiée ;
//   - il n'y a ni compte, ni classement : rien n'est envoyé.
// Se charge après economy.js et avant cloud.js. La fenêtre et ses raccourcis sont dans js/jeu/essai.js.
(function () {
  'use strict';
  if (!/[?&]essai=1(&|$)/.test(location.search)) return;
  const E = window.SYLVE_ECO; E.domVersion(2); E.FONCIER.ouvert = 1;
  window.SYLVE_CONFIG = Object.assign({}, window.SYLVE_CONFIG, { supabaseUrl: '', supabaseAnonKey: '', enquete: '' });
  const P = Storage.prototype, lire = P.getItem, poser = P.setItem, oter = P.removeItem, nom = k => /^sylve-/.test(k) ? 'essai:' + k : k;
  P.getItem = function (k) { return lire.call(this, nom(String(k))); };
  P.setItem = function (k, v) { return poser.call(this, nom(String(k)), v); };
  P.removeItem = function (k) { return oter.call(this, nom(String(k))); };
  window.SYLVE_ESSAI = {
    vraie() { try { return lire.call(localStorage, 'sylve-save-v1'); } catch (e) { return null; } }, // la vraie partie, en lecture seule
    vider() { try { for (const k of Object.keys(localStorage)) if (k.startsWith('essai:')) oter.call(localStorage, k); } catch (e) { /* rien */ } }
  };
})();
