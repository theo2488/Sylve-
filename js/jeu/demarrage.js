// Sylve, le jeu : demarrage.
// Démarrage : charge la partie, lance la scène et l'interface.
'use strict';

// ---------- démarrage ----------
function start() {
  const saved = loadLocal();
  if (saved) G = saved;
  const away = saved && saved.t ? (Date.now() - saved.t) / 1000 : 0;
  G.unl.forEach(b => unlocked.add(b));
  if (innerWidth > 1100) shopOpen(true);
  let flat = !window.THREE || !THREE.OrbitControls;
  if (!flat) {
    try { SylveScene.init($('scene'), { hover: onHover, pick: h => { toggleList(false); openFiche(h.id); }, suivi: onSuivi, parcelle: id => { if (foncVisible()) planOuvrir(id); } }, [...unlocked]);
      SylveScene.inconnus(id => byId[id].rarete === 'Légendaire' && !G.enc.seen[id]); // un légendaire n'entre dans l'image qu'une fois rencontré
      // la migration du crapaud commence à la fin de l'hiver
      SylveScene.avanceeSaison(() => G.agr.accueil ? agrHorloge(G.agr.h).part : G.time % SEASON_T / SEASON_T); }
    catch (err) { console.error(err); flat = true; }
  }
  // Sans 3D (WebGL absent ou bibliothèque non chargée), le jeu reste entièrement jouable.
  if (flat) { window.SylveScene = flatScene(); document.body.classList.add('flat'); }
  for (const id in G.bought) for (let i = 0; i < G.bought[id]; i++) SylveScene.addPlant(id);
  for (const id in G.gifts) for (let i = 0; i < G.gifts[id]; i++) SylveScene.addPlant(id); // pieds offerts par le chevreuil
  if (G.proj) SylveScene.startWorks(G.proj.b);
  counts = SylveScene.counts();
  usureEnvoi(false, true); // aspect des milieux déjà basculés dans la sauvegarde : posé tel quel, sous l'écran de chargement
  if ((G.total > 2000 || G.runs) && tutoStep === 0) tutoStep = TUTO.length; // joueur déjà avancé : pas de guide
  conseilConnus(); // ce que le joueur sait déjà faire n'a pas besoin de conseil
  offline(away);
  buildHerb(); buildMythes(); buildTree(); buildList(); buildChips(); buildShop(); draw(); drawEnc(); drawPest(); tutoTick();
  if (G.runs && G.total < 1 && Object.keys(NODE).some(id => nodeState(id) === 'dispo')) setTimeout(() => toast('Un nouveau cycle commence', `Tu as ${fr(G.humus)} Humus à dépenser dans l’arbre des savoirs.`, 'Ouvrir l’arbre', () => setView('arbre')), 900);
  if (loadLocal.broken) setTimeout(() => toast('Sauvegarde illisible', 'Elle a été mise de côté sur cet appareil et une nouvelle partie commence.', 'Compris', null), 1200);
  $('encBtn').addEventListener('click', () => { const m = $('encBtn').dataset.mode; if (m === 'mythe') mytheVoir(); else if (m === 'obs') observe(); else outing(); });
  $('pestBtn').addEventListener('click', cure);
  $('tipBtn').addEventListener('click', restore);
  domUiLancer(); accRappel();
  placerAlertes();
  setTimeout(() => $('load').classList.add('off'), 250);
  setTimeout(() => { $('load').hidden = true; }, 250 + MOUV.t4 * 2); // retiré aussi de l'arbre d'accessibilité
  if (flat) setTimeout(() => toast('Mode sans 3D', "Ton navigateur n'affiche pas la 3D : la pépinière, les chantiers, l'herbier, la liste et le hameau restent jouables.", 'Compris', null), 900);
  lancerHorloge(); lancerSauvegarde(); lancerSuivi();
  cloudInit();
}
start();
