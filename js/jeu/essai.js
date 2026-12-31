// Sylve, le jeu : la fenêtre de la partie d'essai (js/essai.js). N'existe que si l'adresse contient ?essai=1.
'use strict';
const ESSAI = window.SYLVE_ESSAI || null;
// Un village de niveau 3, neuf milieux ouverts, quelques cultures et de quoi acheter : le point de départ de la mise à jour.
function essaiVillage() {
  const t = (met, cr) => ({ met, cr, dep: 0, am: {} });
  return { v: 5, seve: 5e9, rec: 1e9, emerv: 5000, total: 6e8, life: 1e12, time: 4000, bought: Object.fromEntries(D.plantes.map(p => [p.id, 25])), unl: [...ORDER], seen: [...ORDER], humus: 5000, humusAll: 9000, runs: 3, mode: 'exigeant', t: Date.now(),
    agr: { t: 9000, cyc: 100, accueil: 1, h: 7300, h0: 0, mem: {}, dom: { niv: 3, sav: [], viv: 100, couv: 1, vit: 1, plein: 1, act: 0, jet: 25, si: {}, mil: {}, terres: { friche: t('friche-agro', 2), prairie: t('prairie-agro', 2), mare: t('mare-trad', 1) } } } };
}
function essaiPartir(s) { noSave = true; ESSAI.vider(); try { localStorage.setItem('sylve-tuto', 'done'); localStorage.setItem('sylve-hameau-vu', '1'); if (s) localStorage.setItem(SAVE_KEY, typeof s === 'string' ? s : JSON.stringify(s)); else localStorage.removeItem('sylve-tuto'); } catch (e) { /* rien */ } location.reload(); }
function essaiVoir() { usureEnvoi(true); if (domUiOuvert()) domUiDessine(); draw(); }
const ESSAI_FAIRE = {
  village() { essaiPartir(essaiVillage()); },
  copie() { const s = ESSAI.vraie(); if (s) essaiPartir(s); },
  jetons() { const d = domD(); if (d && d.fo) { d.fo.g += 20; essaiVoir(); return '20 jetons ajoutés.'; } return 'Il faut d’abord un village.'; },
  seve() { G.seve += Math.max(1e9, rates().S * 3600); draw(); return 'Une heure de sève ajoutée.'; },
  niveau() { const d = domD(); if (!d) return 'Il faut d’abord un village.'; if (d.niv > 5) return 'Le village est déjà au niveau 6.'; d.niv++; d.plein = 0; if (d.fo) d.fo.c = 0; essaiVoir(); return `Niveau ${d.niv} : ferme cette fenêtre et attends un moment calme pour voir la scène.`; },
  annee() { const d = domD(); if (!d) return 'Il faut d’abord un village.'; for (let i = 0; i < 4; i++) { const h = G.agr.h; G.agr.h += SEASON_T; domEvenements(ECO.domAvance(G.agr, domCtx(), h, G.agr.h)); } essaiVoir(); return 'Une année du village est passée.'; },
  quitter() { location.href = location.pathname; }
};
if (ESSAI) {
  document.body.insertAdjacentHTML('beforeend', `<button type="button" id="essaiBtn" aria-haspopup="dialog">Essai</button><dialog class="mecran" id="essaiEcran" aria-labelledby="essaiN"><h2 id="essaiN" tabindex="-1">Partie d’essai</h2><p>La prochaine mise à jour, en avance. Ta vraie partie et le classement ne sont pas touchés.</p><p id="essaiDit" role="status"></p>
    ${[['village', 'Commencer avec un village de niveau 3'], ['copie', 'Commencer avec une copie de ma partie'], ['jetons', 'Ajouter 20 jetons'], ['seve', 'Ajouter une heure de sève'], ['niveau', 'Monter le village d’un niveau'], ['annee', 'Faire passer une année'], ['quitter', 'Revenir au vrai jeu']].map(([k, t]) => `<button class="go alt" type="button" data-essai="${k}"${k === 'copie' && !ESSAI.vraie() ? ' disabled' : ''}>${t}</button>`).join('')}<button class="go" type="button" id="essaiX">Fermer</button></dialog>`);
  $('essaiBtn').addEventListener('click', () => { $('essaiDit').textContent = ''; $('essaiEcran').showModal(); $('essaiN').focus(); });
  $('essaiX').addEventListener('click', () => $('essaiEcran').close());
  $('essaiEcran').addEventListener('click', e => { const b = e.target.closest('[data-essai]'); if (b) { const t = ESSAI_FAIRE[b.dataset.essai](); if (t) $('essaiDit').textContent = t; } });
}
