// Sylve, le jeu : mythes.
// Les sept animaux mythiques : tirage, rencontre (cinématique du moteur, ou écran illustré), explosion de la production, page de l'herbier et fiches.
// Règles et nombres : MYTHES (js/economy.js). Textes, sources et dessins : js/data-mythes.js. État : G.mythes (js/jeu/etat.js).
'use strict';

const MYT = D.mythes, MYTHE_ECO = window.SYLVE_ECO.MYTHES, MYTHE_IDS = window.SYLVE_ECO.MYTHE_IDS;
const mytheVu = id => (G.mythes.vus[id] || 0) > 0;
const mytheDessin = (id, classe) => `<svg class="mdessin ${classe || ''}" viewBox="0 0 160 120" style="color:${MYT[id].col}" aria-hidden="true">${MYT[id].dessin}</svg>`;

// ---------- le tirage ----------
// L'état de la partie sous la forme attendue par mythePret() (js/economy.js).
const mytheContexte = () => ({ ouverts: [...unlocked], saison: saison().id, achats: G.bought, vus: G.enc.seen, pluie: has('pluie') && G.time > SKILL.pluie[0] ? G.rainT : null,
  sain: !G.pest && !Object.keys(G.deg).length, sante: health(), mythes: G.mythes.vus, milieuDe: id => byId[id].biome });
// Appelé par encTick() à chaque rencontre spontanée, jamais par une sortie payée. Vrai si un mythique prend la place de la rencontre.
// Il attend alors aussi longtemps qu'il faut, même jeu fermé et même à travers un Renouveau : une absence ne fait rien rater.
function mytheVient() {
  const id = window.SYLVE_ECO.mytheTirage(mytheContexte(), Math.random()); if (!id) return false;
  G.mythes.att = id; drawEnc(); saveLocal();
  $('encLive').textContent = 'Rencontre mythique. Elle t’attend, prends ton temps.';
  return true;
}
// Le bouton des rencontres quand un mythique attend (appelé par drawEnc). Il ne dit pas encore qui.
function mytheBouton(b, classe) {
  const id = G.mythes.att; if (!id) { if (b.dataset.mode === 'mythe') b.dataset.mode = ''; return false; }
  b.dataset.mode = 'mythe'; classe('encb mythe');
  const h = `<span aria-hidden="true">✦</span> Rencontre mythique · ${esc(bName(MYTHE_ECO.animaux[id].b))}`; if (drawEnc.h !== h || !b.firstElementChild) { drawEnc.h = h; b.innerHTML = h; }
  b.setAttribute('aria-label', `Voir la rencontre mythique, dans le milieu ${bName(MYTHE_ECO.animaux[id].b)}`); notifier('encBtn', 'mythe:' + id); return true;
}

// ---------- la rencontre ----------
// mytheJoue : la scène en cours { id, revoir, fin, minuteries, ecran }, ou null. La rencontre n'est acquise (mytheAcquis) qu'une fois la scène finie ou passée :
// une page fermée au milieu laisse le mythique en attente.
let mytheJoue = null;
const MYTHE_GARDE = 30000, MYTHE_FONDU = 250; // la scène du moteur dure 20 s au plus : au-delà de 30 s, on la clôt nous-mêmes
function mytheVoir() { if (G.mythes.att) mytheLancer(G.mythes.att, false); }
function mytheLancer(id, revoir) {
  if (mytheJoue || busy || document.body.classList.contains('cine') || !MYT[id]) return;
  const de = document.activeElement; mytheJoue = { id, revoir, de, minuteries: [], ecran: false };
  closeFiche(); toggleList(false); bioPop(false); shopOpen(false); domUiOuvrir(false);
  if (RMq.matches || document.body.classList.contains('flat') || typeof SylveScene.mythe !== 'function') { mytheEcran(); return; }
  setView('parcelle');
  if (SylveScene.current() !== 'ile') { visit('ile'); mytheJoue.minuteries.push(setTimeout(mytheCine, MOUV.t4 + MOUV.t3 + 600)); } else mytheCine();
}
const MYTHE_HORS = '.hud,.dock,.shop,.where,.domaine,.view,.toast';
const mytheInerte = oui => document.querySelectorAll(MYTHE_HORS).forEach(el => { el.inert = oui; });
// La cinématique du moteur, sous le bandeau de récit de la montagne (#story) : même garde, même bouton « Passer », même Échap.
function mytheCine() {
  const J = mytheJoue, M = MYT[J.id]; let part = false;
  $('stTxt').textContent = M.recit[0]; $('stYear').textContent = M.nom;
  try { part = SylveScene.mythe(J.id, { fin: () => mytheFini(J) }) !== false; } catch (e) { console.warn(e); }
  if (mytheJoue !== J) return;                     // la scène s'est finie aussitôt
  if (!part) { mytheEcran(); return; }             // le moteur ne peut pas la jouer : l'écran illustré
  document.body.classList.add('cine'); $('story').classList.add('on'); mytheInerte(true);
  const def = window.SylveMythes && window.SylveMythes[J.id], pas = (def && def.duree > 0 ? def.duree : 15) * 1000 / M.recit.length;
  M.recit.forEach((t, i) => { if (i) J.minuteries.push(setTimeout(() => { const el = $('stTxt'); el.classList.add('swap'); J.minuteries.push(setTimeout(() => { el.textContent = t; el.classList.remove('swap'); }, MYTHE_FONDU)); }, pas * i)); });
  J.minuteries.push(setTimeout(() => $('skip').focus(), 300), setTimeout(mythePasser, MYTHE_GARDE));
}
// « Passer », Échap, ou garde de temps. Rend vrai s'il y avait une scène mythique (passerCine(), js/jeu/montagne.js).
function mythePasser() {
  const J = mytheJoue; if (!J) return false; if (J.ecran) { mytheFini(J); return true; }
  try { if (SylveScene.mytheStop) SylveScene.mytheStop(); } catch (e) { console.warn(e); }
  mytheFini(J); return true; // sans effet si le moteur a déjà appelé fin
}
function mytheFini(J) {
  if (mytheJoue !== J) return; mytheJoue = null; J.minuteries.forEach(clearTimeout);
  if (J.ecran) $('mytheEcran').close();
  else { mytheInerte(false); $('stTxt').classList.remove('swap'); $('story').classList.remove('on'); document.body.classList.remove('cine'); }
  if (J.revoir) { openMythe(J.id); setTimeout(() => $('fX').focus(), 50); return; }
  mytheAcquis(J.id); setTimeout(() => { const b = $('encBtn'); (!b.hidden && b.offsetParent ? b : $('t-parcelle')).focus({ preventScroll: true }); }, 50);
}
// Sans 3D, ou en mouvements réduits : un écran illustré, le récit en entier, un bouton.
function mytheEcran() {
  const J = mytheJoue, M = MYT[J.id]; J.ecran = true;
  $('mytheDessin').innerHTML = mytheDessin(J.id); $('mytheN').textContent = M.nom; $('mytheO').textContent = M.origine;
  $('mytheT').innerHTML = M.recit.map(t => `<p>${esc(t)}</p>`).join(''); $('mytheOk').textContent = J.revoir ? 'Fermer' : 'Continuer';
  $('mytheEcran').showModal(); $('mytheEcran').scrollTop = 0; $('mytheOk').focus();
}
$('mytheOk').addEventListener('click', () => mythePasser());
$('mytheEcran').addEventListener('cancel', e => { e.preventDefault(); mythePasser(); });

const mytheFois = m => '×' + fr(m, m < 10 && m % 1 ? 1 : 0);
const mytheDuree = d => d >= 60 ? `${fr(Math.floor(d / 60))} min${d % 60 >= 1 ? ` ${fr(Math.floor(d % 60))} s` : ''}` : `${fr(d)} s`;
// La rencontre est acquise : l'explosion part, la première fois ajoute un bonus durable et ouvre parfois un arbre d'idées.
function mytheAcquis(id) {
  if (G.mythes.att !== id) return;
  const M = MYTHE_ECO.animaux[id], x = window.SYLVE_ECO.mytheExplosion(id, seveCalme(rates()) * 60), premiere = !mytheVu(id);
  G.mythes.att = null; G.mythes.vus[id] = (G.mythes.vus[id] || 0) + 1;
  G.enc.buffs = G.enc.buffs.filter(b => b.until > G.time && !b.my).concat([{ b: ORDER.slice(), m: x.m, until: G.time + x.d, my: 1 }]);
  saveLocal(); drawEnc(); draw(); buildMythes(); if (treeTab !== 'rang') buildIdees();
  toast(MYT[id].nom, `Toute la parcelle produit ${mytheFois(x.m)} pendant ${mytheDuree(x.d)}.${premiere ? ` Première rencontre : +${fr(M.coll * 100)} % de sève pour toujours.` : ''}`, 'Fiche', () => openMythe(id), 3);
  if (premiere && id === 'kraken') accKraken(); // l'arbre obligatoire (js/jeu/acceleration.js)
  else if (premiere && MYT[id].arbre) toast('Un arbre d’idées s’ouvre', `« ${D.idees[id].nom} », pour ${D.idees[id].pour}. Il t’attend dans la page Arbre.`, 'Ouvrir', () => { setView('arbre'); setTreeTab(id); }, 2);
}
// Le rappel de l'explosion en cours, sous la sève (appelé par draw()).
function mytheRappel() {
  const x = mytheEnCours(), el = $('mytheR'), t = x ? `${mytheFois(x.m)}, ${mytheDuree(Math.max(1, Math.ceil(x.until - G.time)))}` : '';
  if (el.hidden === !!x) { el.hidden = !x; el.closest('.chip').classList.toggle('explose', !!x); } if (el.textContent !== t) el.textContent = t;
}

// ---------- l'herbier : une page à part ----------
let herbPage = 'especes';
function setHerbPage(p) {
  herbPage = p; $('vHerb').classList.toggle('mythique', p === 'mythes'); $('hHerb').textContent = p === 'mythes' ? 'Animaux mythiques' : 'Herbier';
  $('herbPages').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.hp === p)); if (p === 'mythes') buildMythes();
}
$('herbPages').addEventListener('click', e => { const b = e.target.closest('[data-hp]'); if (b) setHerbPage(b.dataset.hp); });
function buildMythes() {
  const n = MYTHE_IDS.filter(mytheVu).length;
  $('mythesTxt').textContent = `${n ? `${n} sur ${MYTHE_IDS.length} rencontré${n > 1 ? 's' : ''}` : 'Aucun rencontré'}. Des animaux de légende, un par milieu, hors de la collection naturaliste. Chacun attend un moment précis, puis beaucoup de chance : une rencontre sur ${fr(Math.round(1 / MYTHE_ECO.chance))}, quand tout est réuni. Rien ne presse et rien ne s’achète : le moment revient toujours, et un animal arrivé t’attend.`;
  $('mythesListe').innerHTML = MYTHE_IDS.map(id => {
    const M = MYT[id], v = mytheVu(id), b = MYTHE_ECO.animaux[id].b;
    return `<li class="mcarte${v ? ' vu' : ''}">${mytheDessin(id, v ? '' : 'ombre')}<div><h3>${v ? esc(M.nom) : 'Inconnu'}</h3><p class="mlieu">${esc(bName(b))}${v ? ` · vu ${fr(G.mythes.vus[id])} fois` : ''}</p><p class="mindice">${esc(M.indice)}</p>${v ? `<button class="tag" type="button" data-mythe="${id}" aria-label="Fiche : ${esc(M.nom)}">Voir la fiche</button>` : ''}</div></li>`;
  }).join('');
}
$('mythesListe').addEventListener('click', e => { const b = e.target.closest('[data-mythe]'); if (b) { openMythe(b.dataset.mythe); setTimeout(() => $('fX').focus(), 50); } });

// ---------- fiche ----------
const srcLien = s => `<a href="${esc(s.lien)}" target="_blank" rel="noopener">${esc(s.src)}</a>${s.relu === 'oui' ? '' : ' <span class="nonrelu">(source pas encore relue)</span>'}`;
function openMythe(id) {
  if (!mytheVu(id)) return; onOpenFiche();
  const M = MYT[id], E = MYTHE_ECO.animaux[id];
  $('fK').textContent = 'Animal mythique · ' + bName(E.b); ficheId = 'mythe:' + id; fB.classList.remove('swap');
  fB.innerHTML = `<h2 id="fN">${esc(M.nom)}</h2><p class="latin">${esc(M.origine)}</p>${mytheDessin(id)}
    <div class="sec mrecit"><h3>La rencontre</h3>${M.recit.map(t => `<p>${esc(t)}</p>`).join('')}<button class="go" type="button" data-mythe-revoir="${id}">Revoir la rencontre</button></div>
    <div class="sec"><h3>Le mythe</h3><p>${esc(M.mythe)}</p><p class="srcs">${M.mytheSrc.length > 1 ? 'Sources' : 'Source'} : ${M.mytheSrc.map(srcLien).join(' · ')}</p></div>
    <div class="sec msait"><h3>Ce que l’on sait</h3>${M.sait.map(f => `<p>${esc(f.t)}</p><p class="srcs">Source : ${srcLien(f)}</p>`).join('')}</div>
    <div class="sec"><h3>Dans le jeu</h3><p>À chaque rencontre, toute la parcelle produit ${mytheFois(E.m)} pendant ${mytheDuree(E.d)}. La première a ajouté ${fr(E.coll * 100)} % de sève pour toujours.</p>
      <p class="note">Quand la production est déjà très forte, l’explosion est moins intense et dure plus longtemps, pour rester dans ce que le classement accepte. Elle remplace les autres bonus temporaires tant qu’elle est la plus forte, et ne compte ni pendant ton absence, ni dans le gain des rencontres.</p>
      ${M.arbre ? `<button class="go alt" type="button" data-mythe-arbre="${id}">Ouvrir l’arbre « ${esc(D.idees[id].nom)} »</button>` : ''}</div>`;
  fB.scrollTop = 0; fiche.classList.add('on'); inset();
}
fB.addEventListener('click', e => {
  const r = e.target.closest('[data-mythe-revoir]'), a = e.target.closest('[data-mythe-arbre]');
  if (r) mytheLancer(r.dataset.mytheRevoir, true); if (a) { closeFiche(); setView('arbre'); setTreeTab(a.dataset.mytheArbre); }
});
