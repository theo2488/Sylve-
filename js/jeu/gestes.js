// Sylve, le jeu : fermer un menu en le glissant vers le bas, au doigt ou au stylet.
// Même résultat sans le geste : le bouton de fermeture, la touche Échap ou l'onglet « Parcelle ».
'use strict';

// el : le panneau ; fermer : ce qui le ferme ; defile : sa zone qui défile (le geste ne part que si elle est tout en haut)
function glisserBas(el, fermer, defile) {
  let d = null, tire = false, fin = 0;
  const haut = () => { let n = d.cible; while (n && n !== el.parentNode) { if (n.scrollTop > 0) return false; n = n.parentNode; } return !defile || defile.scrollTop <= 0; };
  const pose = y => { el.style.translate = `0 ${y}px`; el.style.opacity = Math.max(.35, 1 - y / (el.offsetHeight * 1.2)); };
  const libre = () => { clearTimeout(fin); el.style.transition = ''; el.style.translate = ''; el.style.opacity = ''; };
  el.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || !el.classList.contains('on')) { d = null; return; }
    if (e.target.closest('input,select,textarea')) { d = null; return; }
    const t = e.touches[0]; d = { x: t.clientX, y: t.clientY, t: performance.now(), cible: e.target }; tire = false;
  }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!d) return;
    if (e.touches.length !== 1) { if (tire) { libre(); } d = null; tire = false; return; }
    const t = e.touches[0], dx = t.clientX - d.x, dy = t.clientY - d.y;
    if (!tire) {
      if (Math.hypot(dx, dy) < 10) return;
      // vers le bas seulement, et seulement si le contenu est déjà tout en haut : sinon c'est un défilement ordinaire
      if (dy <= 0 || Math.abs(dx) > dy || !haut()) { d = null; return; }
      tire = true; clearTimeout(fin); el.style.transition = 'none'; d.y = t.clientY; d.t = performance.now();
    }
    if (e.cancelable) e.preventDefault();
    pose(Math.max(0, t.clientY - d.y));
  }, { passive: false });
  const lache = e => {
    if (!d || !tire) { d = null; return; }
    const t = e.changedTouches[0], dy = Math.max(0, t.clientY - d.y), v = dy / Math.max(1, performance.now() - d.t);
    const part = e.type === 'touchend' && (dy > Math.min(130, el.offsetHeight * .3) || (v > .4 && dy > 30));
    d = null; tire = false;
    if (RMq.matches) { libre(); if (part) fermer(); return; }
    el.style.transition = 'translate var(--t-2) var(--e-out), opacity var(--t-2) var(--e-out)';
    if (!part) { el.style.translate = '0 0'; el.style.opacity = ''; fin = setTimeout(libre, MOUV.t2 + 30); return; }
    el.style.translate = `0 ${el.offsetHeight + 24}px`; el.style.opacity = 0;
    // le panneau a fini de sortir : il se ferme sans rejouer sa propre animation
    fin = setTimeout(() => { el.style.transition = 'none'; fermer(); requestAnimationFrame(() => requestAnimationFrame(libre)); }, MOUV.t2);
  };
  el.addEventListener('touchend', lache); el.addEventListener('touchcancel', lache);
}

glisserBas(fiche, () => { closeFiche(); announce('Fiche fermée.'); }, $('fB'));
glisserBas(shop, () => { shopOpen(false); announce('Pépinière fermée.'); }, $('shopList'));
glisserBas(list, () => toggleList(false), list);
glisserBas(acct, () => acctOpen(false), acct);
glisserBas($('biomes'), () => bioPop(false));
for (const v of document.querySelectorAll('.view')) glisserBas(v, () => { setView('parcelle'); announce('Retour à la parcelle.'); }, v);
