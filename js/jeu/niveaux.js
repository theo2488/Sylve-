// Sylve, le jeu : ouvrages et niveaux du hameau à l'écran, mises en scène de validation, bouton « Revoir ».
// FERMÉ pour les joueurs : rien de ce fichier n'agit tant que DOMAINE.version vaut 1 (js/economy.js) ; les ouvrages demandent en plus FONCIER.ouvert.
// Seul point d'envoi vers SylveScene.niveau et SylveScene.ouvrages : niveauxEnvoi(), appelé par hameauEnvoi() (js/jeu/domaine.js).
// La partie n'est jamais modifiée ici. Ce que le joueur a vu est retenu sur l'appareil, hors de la sauvegarde.
'use strict';

const NIV_TEXTES = { // recit : dit à la fin de la scène ; fixe : la phrase entière, pour l'image fixe (« moins d'animations ») et sans 3D
  1: { recit: 'Une fumée monte au bout du chemin. Ils sont chez eux.', fixe: 'La première fumée monte au bout du chemin. Deux maisons sont habitées.' },
  2: { recit: 'L’eau passe de main en main.', fixe: 'Le puits est creusé. L’eau passe de main en main jusqu’au potager.' },
  3: { recit: 'Chacun apporte sa planche : la table s’allonge sur la place.', fixe: 'Le four est chaud. Neuf maisons partagent une longue table, sur la place.' },
  4: { recit: 'La charpente est levée. Il a fallu toutes les mains.', fixe: 'La halle est debout. Onze maisons, et un toit commun.' },
  5: { recit: 'Ceux qui les ont plantés pensaient à d’autres qu’eux.', fixe: 'La route de la rive est bordée d’arbres. Quatorze maisons, et de l’ombre pour ceux qui viendront.' },
  6: { recit: 'Ce soir, chaque fenêtre est allumée, jusqu’à la rive.', fixe: 'Dix-sept maisons. Ce soir, chaque fenêtre est allumée, et les lanternes vont jusqu’à la rive.' }
};
const nivPermis = () => DOMX.version > 1;
const nivPlat = () => document.body.classList.contains('flat') || typeof SylveScene.sceneNiveau !== 'function';

// ---------- mémoire de l'appareil ----------
// { vu : le plus haut niveau dont la scène a été jouée ou n'est plus à jouer ; att : la scène qui attend un moment calme, ou 0 ; n, e : étape atteinte par le chantier suivant }
const NIV_KEY = 'sylve-niveaux'; let nivMem = null, nivNeuf = false;
function nivLire() {
  if (nivMem) return nivMem; let x = null; try { x = JSON.parse(localStorage.getItem(NIV_KEY)); } catch (e) { /* illisible */ }
  const ent = v => Number.isInteger(v) && v >= 0 && v <= 6 ? v : 0; nivNeuf = !saveObjet(x); return (nivMem = nivNeuf ? { vu: 0, att: 0, n: 0, e: 0 } : { vu: ent(x.vu), att: ent(x.att), n: ent(x.n), e: Math.min(3, ent(x.e)) });
}
const nivEcrire = x => { Object.assign(nivLire(), x); try { localStorage.setItem(NIV_KEY, JSON.stringify(nivMem)); } catch (e) { /* retenu le temps de la page */ } };

// ---------- ce que la 3D montre ----------
// L'étape du chantier suivant, de 0 à 3 : au tiers, aux deux tiers, prêt. Elle suit les conditions du niveau suivant et ne recule jamais.
let nivEtapeT = -1e9, nivDebut = true;
function nivEtape(d) {
  const m = nivLire(); if (m.n !== d.niv) nivEcrire({ n: d.niv, e: 0 }); if (m.e > 2 || performance.now() - nivEtapeT < 2000) return m.e; nivEtapeT = performance.now();
  let e = 0; if (d.fo && d.fo.c) e = 3; else { const K = domConditions(), L = K && K.conditions || []; if (L.length) { const p = L.reduce((s, c) => s + (c.ok ? 1 : Math.min(.98, Math.max(0, c.a / (c.faut || 1)))), 0) / L.length; e = K.pret ? 3 : p >= 2 / 3 ? 2 : p >= 1 / 3 ? 1 : 0; } }
  if (e > m.e) nivEcrire({ e }); return m.e;
}
let nivVu = '', ouvVu = '';
function niveauxEnvoi(net) {
  if (!nivPermis()) return; const d = domD(), m = nivLire();
  if (!d) { if (m.vu || m.att) nivEcrire({ vu: 0, att: 0, n: 0, e: 0 }); nivDebut = nivNeuf = false; if (nivVu) { nivVu = ''; scene3('niveau', null); } return; }
  // au chargement, un niveau déjà acquis n'est jamais rejoué d'office (joueur d'avant la mise à jour, autre appareil), sauf si sa scène attendait
  if (nivDebut) { nivDebut = false; if (m.att > d.niv) m.att = 0; nivEcrire({ vu: Math.max(m.vu, m.att ? m.att - 1 : d.niv) }); }
  if (d.niv > m.vu) { if (nivPlat()) nivEcrire({ vu: d.niv, att: 0 }); else if (m.att !== d.niv) nivEcrire({ att: d.niv }); } else if (m.att) nivEcrire({ att: 0 });
  // tant que la scène attend, le chantier reste tel que le joueur l'a laissé : elle l'achève
  const n = m.att ? m.att - 1 : d.niv, e = m.att ? 3 : nivEtape(d), age = d.niv > 5 ? 1 : .7 + .05 * Math.min(6, Math.max(0, d.plein)), cle = [n, e, d.niv === 5 ? age.toFixed(2) : 1, nivRameau === saison().id ? 1 : 0].join();
  if (cle !== nivVu) { nivVu = cle; scene3('niveau', n, e, { age, net: !!net, rameau: nivRameau === saison().id }); }
  const F = ECO.foncierOuvert() ? d.fo : null, L = F ? Object.keys(F.o).filter(id => F.o[id][0] > 0).map(id => id === 'saline' ? { id, n: 1, lieu: F.p.A5 && F.p.A5.b === 'marais' ? 'A5' : 'B1' } : { id, n: F.o[id][0] }) : [], kraken = G.mythes.piste === 'kraken', c2 = L.length ? JSON.stringify([L, kraken]) : '';
  if (c2 !== ouvVu) { ouvVu = c2; scene3('ouvrages', L, { net: !!net, kraken }); }
}
let nivRameau = ''; // la saison où la halle vient d'être levée : le rameau reste au faîte jusqu'à la suivante

// ---------- la mise en scène ----------
// nivJoue : la scène en cours { n, revoir, minuteries }, ou null.
let nivJoue = null; const NIV_GARDE = 24000;
const nivCalme = () => view === 'parcelle' && enqCalme() && !domUiOuvert() && !mytheJoue && !nivJoue && !G.mythes.att && $('conseil').hidden && !fiche.classList.contains('on') && !(petitEcran() && shop.classList.contains('on')) && $('tuto').hidden;
function nivTic() { if (nivPermis() && nivLire().att && SylveScene.current() === 'ile' && nivCalme()) nivLancer(nivMem.att, false); }
function nivLancer(n, revoir) {
  if (nivJoue || mytheJoue || busy || document.body.classList.contains('cine') || !NIV_TEXTES[n] || !domD() || domD().niv < n || nivPlat()) return false;
  const J = nivJoue = { n, revoir, minuteries: [] }; closeFiche(); toggleList(false); bioPop(false); shopOpen(false); domUiOuvrir(false); setView('parcelle');
  if (!revoir) { saveLocal(); nivEcrire({ vu: n, att: 0 }); if (n === 4) nivRameau = saison().id; niveauxEnvoi(true); } // tout est enregistré avant la première image : une page fermée au milieu ne la rejoue pas
  if (SylveScene.current() !== 'ile') { visit('ile'); J.minuteries.push(setTimeout(() => nivCine(J), MOUV.t4 + MOUV.t3 + 600)); } else nivCine(J);
  return true;
}
function nivCine(J) {
  if (nivJoue !== J) return; const M = NIV_TEXTES[J.n], def = window.SylveMythes && window.SylveMythes['niveau' + J.n], rm = RMq.matches; let part = false;
  $('stYear').textContent = domTexte('niveaux', J.n).nom; $('stTxt').textContent = rm ? M.fixe : '';
  try { part = SylveScene.sceneNiveau(J.n, { fin: () => nivFini(J) }); } catch (e) { console.warn(e); }
  if (nivJoue !== J) return; if (!part) { nivFini(J); return; }
  document.body.classList.add('cine'); $('story').classList.add('on'); mytheInerte(true);
  if (!rm) J.minuteries.push(setTimeout(() => { $('stTxt').textContent = M.recit; }, (def ? def.duree : 8) * 420));
  J.minuteries.push(setTimeout(() => $('skip').focus(), 300), setTimeout(nivPasser, NIV_GARDE));
}
// « Passer », Échap ou garde de temps : même résultat que la fin. Rend vrai s'il y avait une scène (passerCine(), js/jeu/montagne.js).
function nivPasser() { const J = nivJoue; if (!J) return false; try { SylveScene.mytheStop(); } catch (e) { console.warn(e); } nivFini(J); return true; }
function nivFini(J) {
  if (nivJoue !== J) return; nivJoue = null; J.minuteries.forEach(clearTimeout); mytheInerte(false); $('story').classList.remove('on'); document.body.classList.remove('cine');
  announce(NIV_TEXTES[J.n].fixe); if (J.revoir) { domUi.focus = 'revoir:' + J.n; domUiOuvrir(true, 'hameau'); } else setTimeout(() => $('t-parcelle').focus({ preventScroll: true }), 50);
}

// ---------- Domaine › Hameau ----------
// La phrase du niveau, et les scènes à revoir. Sans 3D, la phrase seule ; en version 1 du domaine, rien.
function nivSection(R) {
  if (!nivPermis()) return ''; const noms = [1, 2, 3, 4, 5, 6].filter(n => n <= R.niveau);
  return `<p class="dcalme">${esc(NIV_TEXTES[R.niveau].fixe)}</p>${nivPlat() ? '' : domUiPli('revoir', 'Revoir la naissance du village', `<p>Une courte scène par niveau atteint.</p><div class="dbts">${noms.map(n => domUiBtn('revoir', 'revoir:' + n, esc(domTexte('niveaux', n).nom), { plus: `data-v="${n}"` })).join('')}</div>`)}`;
}
