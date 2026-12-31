// Sylve, le jeu : arbres.
// Arbre des savoirs et arbre de classement.
'use strict';

// ---------- arbre des savoirs ----------
// Chaque nœud s'achète avec l'Humus du Renouveau ; il faut le nœud précédent de sa branche.
// Un pivot demande les deux premiers nœuds des deux branches qu'il relie.
// Les effets sont chiffrés dans SKILL (js/economy.js) ; les textes ci-dessous les décrivent, y compris ceux qui touchent aux ravageurs.
const BRANCHES = {
  C: ['Culturel', 12.5], S: ['Soutien', 37.5], A: ['Récoltes', 62.5], R: ['Régulation', 87.5]
};
const SAVOIRS = {
  floraison: ['Floraison', 'Les rencontres sont plus fréquentes : 30 % d’attente en moins.'],
  oeil: ['Œil de naturaliste', 'Les bonus laissés par les animaux durent deux fois plus longtemps, et une rencontre rare est garantie toutes les 20 rencontres au lieu de 40.'],
  carnet: ['Carnet de terrain', 'L’Émerveillement est doublé, et le prix des sorties naturalistes monte de 12 % à chaque fois au lieu de 25 %. Chaque fiche ouverte pour la première fois rapporte 1 min d’Émerveillement.'],
  grand_herbier: ['Grand herbier', 'Le bonus de sève des animaux observés est triplé.'],
  humus_vivant: ['Humus vivant', 'La friche, la prairie et la mare produisent deux fois plus de sève. Idéal pour repartir vite après un Renouveau.'],
  mycorhize: ['Réseau mycorhizien', 'Chaque espèce de plante présente augmente toute la sève de 1 %.'],
  dormance: ['Dormance', 'Hors ligne, la parcelle produit à 50 % pendant 12 h, au lieu de 25 % pendant 8 h.'],
  succession: ['Succession rapide', 'Les chantiers demandent 30 % de sève récoltée en moins et durent deux fois moins longtemps.'],
  recolte: ['Récolte raisonnée', 'Les récoltes augmentent de 50 %.'],
  pepiniere: ['Pépinière', 'Les plantes coûtent 20 % de sève en moins.'],
  pluie: ['Pluie d’été', 'Toutes les 20 min de jeu, une averse multiplie la sève par 5 pendant 1 min.'],
  greniers: ['Greniers', 'Les récoltes sont conservées au Renouveau : tu as de quoi soigner et restaurer dès le début du cycle suivant.'],
  auxiliaires: ['Auxiliaires', 'Chaque point d’Équilibre ajoute 0,3 % de sève. Les pullulations sont 30 % moins probables.'],
  genie: ['Génie écologique', 'Le bonus de diversité augmente de moitié. Les pullulations durent deux fois moins longtemps.'],
  seuils: ['Régénération naturelle', 'Les pieds présents au départ produisent autant que ceux que tu plantes. La concentration ne pénalise qu’à partir de 5 points de plus.'],
  resilience: ['Résilience', 'Chaque palier d’espèce multiplie par 1,6 au lieu de 1,5. Une pullulation fait perdre 40 % de production en moins.'],
  sciences: ['Sciences participatives', 'Chaque espèce animale observée augmente la sève de 3 %.'],
  agroforesterie: ['Agroforesterie', 'Les arbres et arbustes donnent deux fois plus de récoltes.'],
  haies: ['Haies productives', 'La haie, la forêt et la ripisylve produisent 25 % de sève en plus.'],
  mare_peda: ['Mare pédagogique', 'Les rencontres rares, épiques et légendaires sont deux fois plus probables.']
};
const RANG_Y = [73, 54, 35, 16], PIV_POS = { sciences: [25, 47], agroforesterie: [50, 47], haies: [75, 47], mare_peda: [50, 27.5] };
const NODE = {};
for (const id in SAVOIRS) SAVOIRS[id][1] = SAVOIRS[id][1].replace(/ (%|:)/g, '\u00a0$1');
for (const k in TREE_IDS) TREE_IDS[k].forEach((id, j) => { NODE[id] = { id, nom: SAVOIRS[id][0], d: SAVOIRS[id][1], cost: NODE_COST[j], need: j ? [TREE_IDS[k][j - 1]] : [], br: BRANCHES[k][0], col: SV[k], x: BRANCHES[k][1], y: RANG_Y[j] }; });
for (const id in PIVOT_IDS) { const [p, q] = PIVOT_IDS[id]; NODE[id] = { id, piv: true, nom: SAVOIRS[id][0], d: SAVOIRS[id][1], cost: PIVOT_COST, need: TREE_IDS[p].slice(0, 2).concat(TREE_IDS[q].slice(0, 2)), br: 'pivot ' + BRANCHES[p][0] + ' et ' + BRANCHES[q][0], col: '#f2b33d', x: PIV_POS[id][0], y: PIV_POS[id][1] }; }
const nodeState = id => has(id) ? 'got' : NODE[id].need.every(has) ? (G.humus >= NODE[id].cost ? 'dispo' : 'need') : 'lock';
let treeSel = null;
// le premier savoir achetable, du moins cher au plus cher
const treePremier = () => Object.keys(NODE).filter(id => nodeState(id) === 'dispo').sort((x, y) => NODE[x].cost - NODE[y].cost)[0];
// Terreau achetable : assez d'Humus pour la couche suivante, et au moins un savoir acquis.
const terreauOk = () => G.nodes.length > 0 && G.humus >= terreauCost(G.terreau);
const couches = n => `${fr(n)} Humus`;
function buildTree() {
  const n = G.nodes.length, tout = Object.keys(NODE).length;
  // feuillage : il s'épaissit à chaque savoir acquis
  let svg = `<svg class="ramure" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g class="houppier" style="opacity:${(.10 + .5 * n / tout).toFixed(2)}">${[[50, 24, 30, 22], [24, 34, 23, 24], [76, 34, 23, 24], [36, 15, 20, 14], [64, 15, 20, 14], [50, 46, 34, 20]].map(e => `<ellipse cx="${e[0]}" cy="${e[1]}" rx="${e[2]}" ry="${e[3]}"/>`).join('')}</g>`;
  svg += '<path class="tronc" d="M46.6 100 C48.4 92 48.6 88 48.7 82 L51.3 82 C51.4 88 51.6 92 53.4 100 Z"/>';
  const lien = (x0, y0, x1, y1, st, col, w) => { const my = (y0 + y1) / 2; return `<path class="lien ${st}" d="M${x0} ${y0} C${x0} ${my} ${x1} ${my} ${x1} ${y1}" style="stroke:${st === 'lock' ? '#5b4a35' : col};stroke-width:${w}" vector-effect="non-scaling-stroke"/>`; };
  for (const k in TREE_IDS) TREE_IDS[k].forEach((id, j) => { const N = NODE[id], P = j ? NODE[TREE_IDS[k][j - 1]] : null; svg += lien(P ? P.x : 50, P ? P.y : 84, N.x, N.y, nodeState(id), N.col, 7 - j); });
  for (const id in PIVOT_IDS) PIVOT_IDS[id].forEach(k => { const N = NODE[id], P = NODE[TREE_IDS[k][1]]; svg += id === 'mare_peda' ? `<path class="lien fin ${nodeState(id)}" d="M${P.x} ${P.y} C${P.x} 30 ${50 + (P.x > 50 ? 30 : -30)} 27.5 50 27.5" style="stroke:${nodeState(id) === 'lock' ? '#5b4a35' : N.col};stroke-width:2.5" vector-effect="non-scaling-stroke"/>` : lien(P.x, P.y, N.x, N.y, 'fin ' + nodeState(id), nodeState(id) === 'lock' ? '#5b4a35' : N.col, 2.5); });
  svg += '</svg>';
  const LAB = { got: 'acquis', dispo: 'à acquérir', need: 'Humus insuffisant', lock: 'verrouillé' };
  let h = Object.keys(NODE).map(id => {
    const N = NODE[id], st = nodeState(id);
    return `<button class="node ${st}${N.piv ? ' piv' : ''}" type="button" style="left:${N.x}%;top:${N.y}%;color:${N.col}" data-n="${id}" aria-pressed="${id === treeSel}" aria-label="${esc(N.nom)}, ${esc(N.br)}, ${LAB[st]}${st === 'got' ? '' : ', ' + N.cost + ' Humus'}"><span class="rond">${st === 'got' ? '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#1f3326" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' : N.cost}</span><span class="nomn">${esc(N.nom)}</span></button>`;
  }).join('');
  h += Object.keys(BRANCHES).map(k => `<span class="blab" style="left:${BRANCHES[k][1]}%;color:${SV[k]}">${BRANCHES[k][0]}</span>`).join('');
  h += `<button class="node core got${terreauOk() ? ' dispo' : ''}" type="button" style="left:50%;top:92%" data-n="terreau" aria-pressed="${treeSel === 'terreau'}" aria-label="Terreau, profondeur ${G.terreau}, ${!G.nodes.length ? 'demande un premier savoir' : terreauOk() ? 'couche à ajouter' : 'Humus insuffisant'}, ${couches(terreauCost(G.terreau))}"><span class="rond"><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20v-8M12 13c-4 0-7-3-7-7 4 0 7 3 7 7zM12 11c0-4 3-6 6-6 0 4-3 6-6 6z" fill="#1f3326" stroke="#1f3326" stroke-width="1.6" stroke-linecap="round"/></svg></span><span class="nomn">Terreau · ${couches(terreauCost(G.terreau))}</span></button>`;
  $('tree').innerHTML = svg + h;
  if (!treeSel) { treeSel = treePremier() || 'terreau'; const b = $('tree').querySelector(`[data-n="${treeSel}"]`); if (b) b.setAttribute('aria-pressed', 'true'); }
  info(treeSel); drawRenew(); drawHumusTab(); buildIdees();
}
const manque = c => `Il manque ${couches(Math.ceil(c - G.humus))}`;
// La ligne du terreau reste sous le détail de n'importe quel savoir. Avant, le bouton n'existait qu'une fois le terreau choisi dans l'arbre :
// il s'ouvrait seul pour un joueur sans savoir à acquérir, et jamais pour les autres.
function terreauLigne() {
  const c = terreauCost(G.terreau), ici = treeSel === 'terreau';
  $('terreauL').hidden = ici; if (ici) return;
  const t = `Terreau : ${terreauOk() ? `une couche · ${couches(c)}` : !G.nodes.length ? 'acquiers d’abord un savoir' : `${manque(c).replace('Il', 'il')} (coût ${fr(c)})`}`;
  $('terreauL').innerHTML = terreauOk() ? `<button class="tag" type="button" data-buy-node="terreau">${t}</button>` : `<p class="note">${t}</p>`;
}
function info(id) {
  treeSel = id; terreauLigne();
  if (id === 'terreau') {
    const c = terreauCost(G.terreau), ok = terreauOk();
    $('ninfo').innerHTML = `<b>Terreau</b> <small class="nst">Profondeur ${G.terreau}</small><p>Le sol qui nourrit l’arbre. Chaque couche ajoute ${fr(TERREAU * 100)} % de sève pour toujours, sans limite.${G.terreau ? ` Aujourd’hui : +${fr(G.terreau * TERREAU * 100)} %.` : ''}</p><button class="go" type="button" data-buy-node="terreau" ${ok ? '' : 'disabled'}>${G.nodes.length ? ok ? `Ajouter une couche · ${couches(c)}` : manque(c) + ` (coût ${fr(c)})` : 'Acquiers d’abord un savoir'}</button>`;
    return;
  }
  const N = NODE[id], st = nodeState(id), need = N.need.filter(x => !has(x)).map(x => NODE[x].nom);
  $('ninfo').innerHTML = `<b>${esc(N.nom)}</b> <small class="nst">${esc(N.br)} · ${st === 'got' ? 'acquis' : N.cost + ' Humus'}</small><p>${esc(N.d)}</p>` +
    (st === 'got' ? '' : st === 'lock' ? `<p class="note">Il faut d’abord : ${esc(need.join(', '))}.</p>` : `<button class="go" type="button" data-buy-node="${id}" ${st === 'dispo' ? '' : 'disabled'}>${st === 'dispo' ? `Acquérir · ${N.cost} Humus` : manque(N.cost)}</button>`);
}
// Seul un clic (ou Entrée) choisit un savoir : au survol, la sélection changeait en route vers le bouton « Acquérir ».
$('tree').addEventListener('click', e => {
  const n = e.target.closest('.node'); if (!n) return;
  $('tree').querySelectorAll('.node').forEach(x => x.setAttribute('aria-pressed', x === n));
  info(n.dataset.n);
  if (e.detail === 0) { const b = $('ninfo').querySelector('.go:not([disabled])'); if (b) b.focus(); } // au clavier, on arrive droit sur le bouton
});
$('ninfoC').addEventListener('click', e => {
  const b = e.target.closest('[data-buy-node]'); if (!b || b.disabled) return; const ligne = $('terreauL').contains(b);
  const id = b.dataset.buyNode;
  if (id === 'terreau') { const c = terreauCost(G.terreau); if (!terreauOk()) return; G.humus -= c; G.terreau++; announce(`Terreau, profondeur ${G.terreau} : +${fr(G.terreau * TERREAU * 100)} % de sève.`); }
  else { if (nodeState(id) !== 'dispo') return; G.humus -= NODE[id].cost; G.nodes.push(id); announce(`${NODE[id].nom} acquis.`); }
  saveLocal(); buildTree(); buildShop(); draw();
  const nb = $('tree').querySelector(`[data-n="${id}"]`); if (nb) { nb.classList.add('neuf'); ((ligne && $('terreauL').querySelector('button')) || nb).focus({ preventScroll: true }); celebrer(id === 'terreau' ? 1 : 3, nb.querySelector('.rond')); }
});
$('renewBtn').addEventListener('click', renew);
// point doré sur l'onglet : il reste de l'Humus pour un savoir accessible ou, à défaut, pour une couche de terreau (sans nombre : il se lisait comme des messages non lus)
function drawHumusTab() {
  const n = Object.keys(NODE).filter(id => nodeState(id) === 'dispo').length, el = $('humusTab'), t = n ? `${n} savoir${n > 1 ? 's' : ''} à acquérir` : terreauOk() ? 'une couche de terreau à ajouter' : '';
  el.hidden = !t; el.title = t; $('t-arbre').setAttribute('aria-label', t ? 'Arbre, ' + t : 'Arbre');
}

// ---------- arbre de classement ----------
// Les joueurs sont posés sur un arbre : plus la sève récoltée en tout est grande, plus la branche est haute.
// Le classement montre les scores inscrits sur le serveur. Quand celui du joueur est en retard sur sa partie (rattrapage,
// refus, serveur muet : voir sendScore dans compte.js), la place est celle du score inscrit, et une phrase le dit sous son total.
// Quinze paliers : une graine devient un arbre, puis l'arbre devient une forêt. Seuils calés sur des parties simulées (docs/conception.md) ;
// les cinq d'origine gardent leur nom et leur seuil : personne ne redescend.
const PALIERS = [['Graine', 0], ['Germe', 250], ['Plantule', 3000], ['Jeune plant', 6e4], ['Arbrisseau', 1.2e6], ['Baliveau', 3e7], ['Arbre', 3e8], ['Arbre remarquable', 1e10],
  ['Arbre vénérable', 5e11], ['Bosquet', 1e13], ['Bois', 1.5e14], ['Forêt', 1e15], ['Massif forestier', 5e15], ['Vieille forêt', 2e16], ['Canopée', 1e17]];
// Un palier franchi en jouant se dit une fois. Au chargement, rien : on part du palier où l'on est.
let palierLa = -1;
function palierMaj() {
  const i = palierDe(score(G)); if (palierLa >= 0 && i > palierLa && i > 1) toast(`Nouveau palier : ${PALIERS[i][0]}`, PALIERS[i + 1] ? `Prochain : ${PALIERS[i + 1][0]}, dès ${court(PALIERS[i + 1][1])} sève.` : 'C’est la plus haute branche.', 'Voir', () => { setView('arbre'); setTreeTab('rang'); }, 2);
  palierLa = i;
}
const court = x => x >= 1e18 ? fr0(x / 1e18) + ' Tn' : x >= 1e15 ? fr0(x / 1e15) + ' Brd' : x >= 1e12 ? fr0(x / 1e12) + ' Bn' : x >= 1e9 ? fr0(x / 1e9) + ' Md' : x >= 1e6 ? fr0(x / 1e6) + ' M' : x >= 1e4 ? fr0(x / 1e3) + ' k' : fr(Math.floor(x)), fr0 = x => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 }).replace(/\u202f/g, '\u00a0');
const palierDe = x => PALIERS.reduce((m, p, i) => x >= p[1] ? i : m, 0), PAR_PALIER = 8;
let treeTab = 'savoirs', rankData = null, rankAt = 0;
function setTreeTab(k) {
  treeTab = k; $('treeTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tt === k));
  $('vTree').classList.toggle('rang', k === 'rang'); $('vTree').classList.toggle('idee', !!D.idees[k]);
  $('hTree').textContent = k === 'rang' ? 'Arbre des naturalistes' : D.idees[k] ? D.idees[k].nom : 'Arbre des savoirs';
  if (D.idees[k]) buildIdees(); // arbres d'idées (js/jeu/arbres-idees.js)
  if (k === 'rang') drawRank(true);
}
$('treeTabs').addEventListener('click', e => { const b = e.target.closest('[data-tt]'); if (b) setTreeTab(b.dataset.tt); });
async function drawRank(charger) {
  const moi = score(G), u = cloudOn && Cloud.user(), i0 = palierDe(moi);
  if (charger && cloudOn && Date.now() - rankAt > 20000) {
    rankAt = Date.now(); $('rankMsg').textContent = 'Chargement du classement…';
    try {
      if (u) await pushCloud();
      // le score inscrit n'est relu que s'il peut différer du score réel ; la place se compte alors à partir de lui
      const classe = u && scoreNote(null) && Cloud.rankedScore ? await Cloud.rankedScore().catch(() => null) : null;
      const [rows, place, prof] = await Promise.all([Cloud.leaderboard(50), Cloud.rank(classe != null ? classe : moi), u ? Cloud.profile() : null]);
      rankData = { rows, place, pseudo: prof && prof.pseudo, classe };
    } catch (e) { console.warn(e); rankData = null; rankAt = 0; $('rankMsg').textContent = 'Classement indisponible pour le moment.'; }
  }
  const R = rankData, lignes = PALIERS.map(() => []), note = u ? scoreNote(R ? R.classe : null) : '', ref = note && R && R.classe != null ? R.classe : moi;
  let vu = false;
  if (R) R.rows.forEach((r, i) => { const m = !!R.pseudo && r.pseudo === R.pseudo; vu = vu || m; lignes[palierDe(r.total)].push({ n: i + 1, p: r.pseudo, t: r.total, j: r.jetons, m }); });
  if (!vu) { const L = lignes[i0], k = L.findIndex(x => x.t <= moi); L.splice(k < 0 ? L.length : k, 0, { n: R && u ? R.place.devant + 1 : null, p: 'Toi', t: moi, j: domJetons(), m: true }); }
  $('rankTree').innerHTML = PALIERS.map((p, i) => {
    const L = lignes[i], mi = L.findIndex(x => x.m), V = L.slice(0, PAR_PALIER); if (mi >= PAR_PALIER) V[PAR_PALIER - 1] = L[mi];
    const seul = !L.length && i !== i0 && i !== i0 + 1; // branche vide et lointaine : une ligne
    return `<li class="etage e${i}${i === i0 ? ' ici' : ''}${seul ? ' mince' : ''}"><h3>${p[0]}<small>${i ? 'dès ' + court(p[1]) + ' sève' : 'premiers pas'}</small></h3>${seul ? '' : '<div class="feuilles">'}${V.map(x => `<span class="feuille${x.m ? ' moi' : ''}${x.n === 1 ? ' tete' : ''}">${x.n ? `<i>${fr(x.n)}</i>` : ''}<b>${esc(x.p)}</b><small>${court(x.t)}${x.j > 0 ? ' · ' + jetonsTxt(x.j) : ''}</small></span>`).join('') || (seul ? '' : '<span class="vide">Branche libre</span>')}${L.length > V.length ? `<span class="vide">et ${L.length - V.length} autres</span>` : ''}${seul ? '' : '</div>'}</li>`;
  }).reverse().join('');
  const nx = PALIERS[i0 + 1], dev = R && R.rows.filter(r => r.total > ref && r.pseudo !== R.pseudo).pop();
  $('rankMe').innerHTML = `<b>${u && R ? `${fr(R.place.devant + 1)}${R.place.devant ? 'e' : 're'} place sur ${fr(Math.max(R.place.total, R.place.devant + 1))}` : PALIERS[i0][0]}</b>
    <p>${big(moi)} sève récoltée en tout, tous cycles compris.</p>${domJetons() ? `<p>${jetonsTxt(domJetons())} du hameau.</p>` : ''}${note ? `<p class="note">${esc(note)}</p>` : ''}
    ${nx ? `<div class="bar"><i style="transform:scaleX(${Math.max(.02, Math.min(1, (moi - PALIERS[i0][1]) / (nx[1] - PALIERS[i0][1]))).toFixed(3)});background:var(--gold)"></i></div><p class="note">Encore ${big(nx[1] - moi)} sève pour devenir ${nx[0]}.</p>` : '<p class="note">Tu es sur la plus haute branche.</p>'}
    ${moi >= 1e12 ? '<p class="note">Bn : billion, mille milliards. Brd : billiard, un million de milliards.</p>' : ''}
    ${dev ? `<p class="note">Juste devant toi : ${esc(dev.pseudo)}, à ${big(dev.total - ref)} sève.</p>` : ''}
    ${u ? '' : `<button class="go" type="button" id="rankLogin">${cloudOn ? 'Me connecter pour être classé' : 'Voir mon compte'}</button>`}`;
  if (R) $('rankMsg').textContent = R.rows.length ? '' : 'Aucun joueur classé pour l’instant : la cime est libre.';
  else if (!cloudOn) $('rankMsg').textContent = 'Le classement en ligne n’est pas joignable. Voici ta propre hauteur.';
  $('rankList').innerHTML = R && R.rows.length ? R.rows.slice(0, 10).map((r, i) => `<li${R.pseudo === r.pseudo ? ' class="moi"' : ''}><span>${i + 1}. ${esc(r.pseudo)}</span>${lbValeur(court(r.total), r)}</li>`).join('') : '';
  $('rankTop').hidden = !(R && R.rows.length);
}
$('rankMe').addEventListener('click', e => { if (e.target.id === 'rankLogin') acctOpen(true); });
