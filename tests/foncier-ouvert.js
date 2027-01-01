// Joue un essai avec tout ouvert (domaine en version 2, ouvrages, parcelles et actions), même si les interrupteurs de js/economy.js sont refermés. Même principe que tests/version2.js.
//   node -r ./tests/foncier-ouvert.js tests/guide.js      un essai existant
//   node tests/foncier-ouvert.js [port = 8003]            sert le jeu ainsi, sur cet ordinateur
'use strict';
process.env.DOMAINE = '2'; process.env.FONCIER = '1'; const L = require('./version2.js');
if (require.main === module) L.servir(+process.argv[2] || 8003, 'tout ouvert');
