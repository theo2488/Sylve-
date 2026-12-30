// Sylve, le jeu : fiches.
// Fiches des milieux et des espèces, infobulle de survol.
'use strict';

// ---------- fiche ----------
const fiche = $('fiche'), fB = $('fB');
let ficheId = null;
// ce que la parcelle montre avant chaque chantier
const AVANT = {
  prairie: ['Champ labouré', 'La terre est nue entre deux cultures. Presque aucune fleur, donc presque aucun pollinisateur.'],
  mare: ['Mare comblée', 'Le creux a été rempli de terre et de gravats. L’eau n’y reste plus.'],
  bocage: ['Haie arrachée', 'Il ne reste que des souches, de vieux piquets et un fil détendu.'],
  foret: ['Coupe rase', 'Tous les arbres ont été coupés en une fois. Le sol est à découvert.'],
  ripisylve: ['Rivière canalisée', 'Le lit a été redressé entre deux berges de béton. L’eau file droit vers l’étang.'],
  tourbiere: ['Tourbière drainée', 'Des fossés évacuent l’eau. La tourbe sèche à l’air libre et perd son carbone.'],
  marais: ['Polder', 'Une digue coupe le marais de la mer. L’ancienne vase est devenue une pâture sèche.'],
  montagne: ['Simple plaine', 'De l’herbe à perte de vue. Rien n’annonce ce qui vient.']
};
const lockTxt = b => `Pour le révéler : « ${PROJ[b].t} ».`;
function lockedFiche(b) {
  const P = PROJ[b];
  return `<h2 id="fN">${esc(bName(b))}</h2><p class="latin">Aujourd’hui : ${esc(AVANT[b][0].toLowerCase())}</p>
    <div class="sec"><p>${esc(AVANT[b][1])}</p></div>
    <div class="sec"><p>${esc(lockTxt(b))}</p><p class="note">${esc(P.what)}</p></div>
    <div class="sec"><h3>Ce qui t'attend</h3><p>${esc(byId[b].signe)}. Ses plantes rapportent environ ${fr(TIER[b] / TIER.friche)} fois plus que celles de la friche.</p></div>
    <button class="go" type="button" data-proj="${b}">Voir le chantier</button>`;
}
function projFiche(b) {
  const P = PROJ[b], st = projState(b);
  let act = '';
  if (st === 'run') act = `<div class="bar" style="margin-top:.75rem"><i style="transform:scaleX(${G.proj.p.toFixed(3)});background:linear-gradient(90deg,#8fd05a,#c6e06a)"></i></div><p class="note">Travaux en cours : ${fr(G.proj.p * 100)} %</p>`;
  else if (st === 'hidden') act = `<p class="note">Ce chantier se lance à ${big(projSeuil(b))} sève récoltée depuis le début de la partie (${big(G.total)} pour l'instant). Il ne coûte rien.</p>`;
  else if (st === 'ready') act = `<button class="go" type="button" data-start="${b}" ${canStart(b) ? '' : 'disabled style="opacity:.5;cursor:not-allowed"'}>${P.cine ? 'Remonter le temps' : 'Lancer les travaux'}</button>`;
  else if (st === 'wait') act = `<p class="note">Termine d'abord le chantier précédent.</p>`;
  return `<h2 id="fN">${esc(P.t)}</h2><p class="latin">Pour révéler : ${esc(bName(b))}</p>
    <div class="sec"><h3>${P.cine ? 'Ce qui se passe' : 'Ce que tu fais'}</h3><p>${esc(P.what)}</p></div>
    <div class="sec"><h3>Pourquoi</h3><p>${esc(P.why)}</p></div>
    ${P.cine ? '' : `<div class="sec"><h3>Pour le lancer</h3><div class="gain"><div>Sève récoltée<b style="color:${SV.S}">${big(projSeuil(b))}</b></div><div>Coût<b>Aucun</b></div></div><p class="note">Durée des travaux : ${fr(projDur(b))} s.</p></div>`}
    ${act}`;
}
// ---------- fiche d'un milieu basculé ----------
// Ce que le milieu a subi, ce que cela change, comment le restaurer, et le bouton pour le faire ; pendant la restauration, où elle en est.
// Le bloc (#fBasc) est mis à jour sur place à chaque rafraîchissement des alertes (drawTip) : il apparaît si le milieu bascule fiche ouverte,
// suit le prix et le compte à rebours, et disparaît à la fin. Le texte n'est réécrit que s'il change : le bouton garde le focus.
function ficheBascule() {
  const el = $('fBasc'); if (!el) return;
  const b = el.dataset.b, d = G.deg[b];
  let h = '';
  if (d && d.left != null) {
    const k = Math.max(0, Math.min(1, 1 - d.left / tipDur()));
    h = `<h3>Restauration en cours</h3><p>Encore ${Math.ceil(Math.max(0, d.left))}&nbsp;s de travaux. L’aspect du milieu revient peu à peu ; sa production reste divisée par deux jusqu’à la fin.</p>
      <div class="bar"><i style="transform:scaleX(${k.toFixed(2)})"></i></div>`;
  } else if (d) {
    const c = restoreCost(), ok = G.rec >= c, sh = health().share, dom = AGR_ESP[b].reduce((m, id) => (sh[id] || 0) > (sh[m] || 0) ? id : m, AGR_ESP[b][0]);
    h = `<h3>Ce milieu a basculé</h3>
      <p>Une espèce a occupé plus de ${fr(TIP.share * 100)}&nbsp;% de son couvert pendant ${fr(TIP.time / 60)}&nbsp;min de jeu${(sh[dom] || 0) > DOM[0] ? ` (aujourd’hui, ${esc(byId[dom].nom)}&nbsp;: ${fr(sh[dom] * 100)}&nbsp;%)` : ''}. Depuis, sa production de sève et de récoltes est divisée par deux, et son aspect est dégradé.</p>
      <button class="go" type="button" data-restore="${b}" aria-disabled="${!ok}">Restaurer : ${big(c)} récoltes</button>
      ${ok ? '' : `<p class="note warn">Récoltes insuffisantes : tu en as ${big(G.rec)}.</p>`}
      <p class="note">Prix : ${fr(TIP.cure * idee('soins') / 60)}&nbsp;min de récoltes au rythme du moment (il suit la saison et les ravageurs). Travaux : ${fr(tipDur())}&nbsp;s. Varier ses plantes évite qu’il bascule de nouveau.</p>`;
  }
  if (el.dataset.h === h) return;
  // le bouton est remplacé quand son prix change : le focus qu'il portait lui est rendu
  const focus = el.contains(document.activeElement) && document.activeElement.matches('[data-restore]');
  el.dataset.h = h; el.innerHTML = h; el.hidden = !h;
  if (focus) { const nb = el.querySelector('[data-restore]') || $('fX'); nb.focus(); }
}
function openProject(b) {
  $('fK').textContent = 'Chantier'; fB.innerHTML = projFiche(b); fB.scrollTop = 0; ficheId = 'proj:' + b;
  fiche.classList.add('on'); inset(); onOpenFiche();
}
let ficheFrom = null;
function onOpenFiche() { // sur petit écran, la fiche remplace la pépinière au lieu de s'y superposer
  if (!fiche.contains(document.activeElement)) ficheFrom = document.activeElement;
  if (innerWidth <= 700 && shop.classList.contains('on')) shopOpen(false);
  if (petitEcran()) $('toast').classList.remove('on');
}
function openFiche(id, opts) {
  const o = byId[id]; if (!o) return;
  onOpenFiche();
  const b = o.kind === 'biome' ? o.id : o.biome, lk = !isOpen(b);
  const already = fiche.classList.contains('on');
  const render = () => {
    ficheId = id;
    if (lk) { $('fK').textContent = b === 'montagne' ? 'À découvrir' : 'À restaurer'; fB.innerHTML = lockedFiche(b); fB.classList.remove('swap'); return; }
    if (has('carnet') && !G.read.includes(id)) { G.read.push(id); const g = rates().C * SKILL.carnet; G.emerv += g; announce(`Carnet de terrain : +${big(g)} Émerveillement.`); }
    const n = counts[id] || 0, inScene = SylveScene.current();
    $('fK').textContent = o.kind === 'biome' ? 'Biome' : o.kind === 'plante' ? 'Plante · ' + bName(o.biome) : 'Animal · ' + bName(o.biome) + ' · ' + o.rarete;
    const rows = ['S', 'A', 'R', 'C'].map(q => `<div class="row"><span>${SN[q]}</span><span>${o[q]}/5</span><div class="b"><i style="--v:${o[q] / 5};background:${SV[q]}"></i></div></div>`).join('');
    let body = `<h2 id="fN">${esc(o.nom)}</h2>${o.latin ? `<p class="latin">${esc(o.latin)}</p>` : '<p class="latin">Milieu</p>'}
      ${o.kind === 'biome' ? `<div class="sec basc" id="fBasc" data-b="${id}" role="group" aria-label="État du milieu" hidden></div>` : ''}
      <div class="prof">${radar(o, 150)}<div class="rows">${rows}</div></div>`;
    if (o.kind !== 'biome') {
      // « Dans ta parcelle » : le chiffre de production() pour cette espèce, tout compris (paliers, concentration, ravageur, milieu basculé,
      // savoirs, effets temporaires, diversité, bonus permanents). Aucune formule ici : la fiche dit ce que la sève reçoit vraiment.
      const x = prodDetail()[id] || { S: 0, penalite: 1 }, pen = o.kind === 'plante' ? x.penalite : 1, y = yieldS(o) * 60;
      body += `<div class="sec"><h3>Ce qu'${o.kind === 'plante' ? 'elle' : 'il'} rapporte</h3><div class="gain">
        <div>Par ${o.kind === 'plante' ? 'pied' : 'individu'}, de base<b style="color:${SV.S}">+${num(y)} sève/min</b></div>
        <div>Dans ta parcelle (${n})<b style="color:${SV.S}">+${num(x.S * 60)} /min</b></div></div>
        <p class="note">Le second chiffre est ce que l’espèce apporte en ce moment, tous bonus et toutes pénalités compris.</p>
        ${o.kind === 'plante' ? `<p class="note">${esc(mileTxt(id))} Les pieds présents au départ produisent moitié moins que ceux que tu plantes.</p>` : ''}
        ${pen < 1 ? `<p class="note warn">Cette espèce domine son milieu : son rendement est réduit (×${fr(pen, 2)}).</p>` : ''}
        ${G.pest && G.pest.id === id ? `<p class="note warn">${esc(pestName(id))} : sa production est réduite tant que dure la pullulation.</p>` : ''}
        ${G.deg[o.biome] ? `<p class="note warn">${esc(bName(o.biome))} ${verbe(o.biome, 'a', 'ont')} basculé : la production de ses espèces est divisée par deux.</p>` : ''}
        ${o.kind === 'animal' ? `<p class="note">Quand tu l’observes : ${esc(ENC[id].txt)}.</p>` : ''}</div>`;
    } else {
      const pl = D.plantes.filter(p => p.biome === id), an = D.animaux.filter(a => a.biome === id);
      body += `<div class="sec"><h3>Service signature</h3><p>${esc(o.signe)}</p></div>
        <div class="sec"><h3>Perturbation qu'il amortit</h3><p>${esc(o.contre)}</p></div>
        <div class="sec"><h3>Espèces de ce milieu</h3><div class="tags">${pl.concat(an).map(p => `<button class="tag" type="button" data-open="${p.id}">${esc(p.nom)}</button>`).join('')}</div></div>`;
    }
    body += `<div class="sec"><h3>Écologie</h3><p>${esc(o.eco)}</p></div>`;
    if (o.kind === 'plante') {
      // rôle tiré du profil, tel que le calcule l'économie : rien d'annoncé qui ne soit codé
      const best = ['S', 'A', 'R', 'C'].reduce((m, q) => o[q] > o[m] ? q : m, 'S');
      const what = { S: 'beaucoup de sève', A: 'des récoltes, utiles aux chantiers', R: 'de la stabilité, qui freine les ravageurs', C: 'de l’Émerveillement, qui paie les sorties naturalistes' }[best];
      body += `<div class="sec"><h3>Rôle dans le jeu</h3><p>Son point fort (${SN[best]}) : elle apporte ${what}.</p></div>`;
      body += `<div class="sec"><h3>Sensible à</h3><p class="warn">${esc(pestName(id))}, si l’espèce dépasse la moitié du couvert de son milieu (un arbre compte pour quatre herbacées).</p></div>`;
    }
    const rf = D.ref && D.ref[id];
    if (rf) body += `<details class="sec nat"><summary>Fiche naturaliste et sources</summary>
      <dl><dt>Nom scientifique</dt><dd><i>${esc(rf[3])}</i></dd><dt>Famille</dt><dd>${esc(rf[2])}</dd>
      <dt>Protection, répartition, habitats</dt><dd>Voir la fiche de l’INPN, tenue à jour par le Muséum national d’Histoire naturelle.</dd></dl>
      <p class="srcs">Sources : <a href="https://inpn.mnhn.fr/espece/cd_nom/${rf[0]}" target="_blank" rel="noopener">INPN, fiche ${rf[0]}</a> · <a href="https://www.gbif.org/species/${rf[1]}" target="_blank" rel="noopener">GBIF</a> · nomenclature TAXREF (MNHN et OFB).</p></details>`;
    if (o.kind === 'biome') body += inScene === id ? `<button class="go" type="button" data-back="1">Revenir à la parcelle</button>` : `<button class="go" type="button" data-visit="${id}">Visiter ce milieu</button>`;
    else body += `<button class="go" type="button" data-go="${id}">${inScene === 'ile' ? 'Voir dans la parcelle' : 'Voir de près'}</button>`;
    fB.innerHTML = body; fB.scrollTop = 0; fB.classList.remove('swap'); ficheBascule();
  };
  if (already && ficheId !== id) { fB.classList.add('swap'); setTimeout(render, mouv('t2')); } else render();
  fiche.classList.add('on'); inset();
  if (opts && opts.focus) setTimeout(() => $('fX').focus(), 50);
}
function closeFiche() { fiche.classList.remove('on'); ficheId = null; SylveScene.clearSel(); inset(); }
$('fX').addEventListener('click', closeFiche);
fB.addEventListener('click', e => {
  const a = e.target.closest('[data-open]'), g = e.target.closest('[data-go]'), v = e.target.closest('[data-visit]'), bk = e.target.closest('[data-back]'), pj = e.target.closest('[data-proj]'), stt = e.target.closest('[data-start]');
  const rs = e.target.closest('[data-restore]');
  if (rs) { restore(rs.dataset.restore); ficheBascule(); return; }
  if (pj) { openProject(pj.dataset.proj); return; }
  if (stt && !stt.disabled) { startProject(stt.dataset.start); return; }
  if (a) { openFiche(a.dataset.open); if (view === 'parcelle') SylveScene.focus(a.dataset.open); }
  if (g) { setView('parcelle'); if (!SylveScene.focus(g.dataset.go)) visit(byId[g.dataset.go].biome, g.dataset.go); }
  if (v) visit(v.dataset.visit);
  if (bk) visit('ile');
});

// ---------- infobulle ----------
const tip = $('tip');
function onHover(h, x, y) {
  if (!h) { tip.classList.remove('on'); return; }
  const o = byId[h.id];
  if (h.locked) { $('tipN').textContent = AVANT[h.id][0]; $('tipK').textContent = h.id === 'montagne' ? 'Pour l’instant' : 'À restaurer · ' + o.nom; }
  else { $('tipN').textContent = o.nom; $('tipK').textContent = o.kind === 'biome' ? (G.deg[o.id] ? (G.deg[o.id].left != null ? 'Milieu en restauration' : 'Milieu basculé') + ' · voir la fiche' : 'Milieu · voir la fiche') : (o.kind === 'plante' ? '+' + num(yieldS(o) * 60) + ' sève/min' : 'Animal · ' + o.rarete) + ' · ' + bName(o.biome); }
  tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.classList.add('on');
}
