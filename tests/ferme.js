// Joue un essai avec tout fermé : le jeu d'avant le 1er janvier 2027 (trois territoires, niveaux 1 à 3, ni ouvrages ni parcelles). Même principe que tests/version2.js.
// C'est ce que les joueurs retrouveraient si l'on remettait DOMAINE.version à 1 et FONCIER.ouvert à 0 : ce retour en arrière doit rester possible.
//   node -r ./tests/ferme.js tests/sauvegarde.js      un essai existant
//   node tests/ferme.js [port = 8004]                 sert le jeu ainsi, sur cet ordinateur
'use strict';
process.env.DOMAINE = '1'; process.env.FONCIER = '0'; const L = require('./version2.js');
if (require.main === module) L.servir(+process.argv[2] || 8004, 'tout fermé');
