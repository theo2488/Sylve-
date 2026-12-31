// Sylve, le jeu : montagne.
// Cinématique de la naissance de la montagne.
'use strict';

// ---------- cinématique de la montagne ----------
const STORY = [
  "Ta parcelle est devenue un paysage vivant. Mais aucune pelleteuse ne fait naître une montagne : seul le temps géologique en est capable.",
  "Remontons le temps. Sous la parcelle, deux plaques de la croûte terrestre se rapprochent, de quelques millimètres à quelques centimètres par an.",
  "Elles finissent par se percuter. Les roches se plissent, se fracturent et se soulèvent.",
  "Le relief monte très lentement, sur des millions d'années. Les Alpes sont nées ainsi, de la rencontre entre les plaques africaine et eurasienne.",
  "Le gel, l'eau et le vent sculptent les pentes. Les sapins, la myrtille et les fleurs d'altitude s'installent.",
  "Aujourd'hui. La montagne veille sur ta parcelle et protège ses pentes."
];
// Les temps du récit n'ont qu'une table, celle de la mise en scène (js/moteur/orogenese.js) : un texte de STORY par étape.
// Les nombres ci-dessous ne servent que si le moteur 3D n'est pas là.
const oroEtapes = () => (window.SylveGfx && SylveGfx.effets && SylveGfx.effets.etapesOrogenese) || [0, 2.6, 8, 12.5, 17, 21];
let cineAnnee = '', cineSortie = false;
function yearsAt(t) {
  const E = oroEtapes(), t0 = E[1], t1 = E[E.length - 1];
  if (t == null || t < t0 || t >= t1) return "Aujourd'hui";
  const k = (t - t0) / (t1 - t0), y = 100 * Math.pow(1 - k, 1.6);
  return y >= 1 ? `il y a ${fr(Math.round(y))} million${Math.round(y) > 1 ? 's' : ''} d'années` : "il y a quelques centaines de milliers d'années";
}
function startCine() {
  if (document.body.classList.contains('cine')) return;
  closeFiche(); toggleList(false); bioPop(false); shopOpen(false); setView('parcelle');
  const go = () => {
    document.body.classList.add('cine'); $('story').classList.add('on');
    document.querySelectorAll('.hud,.dock,.shop,.where,.domaine').forEach(el => { el.inert = true; });
    $('stTxt').textContent = STORY[0]; $('stYear').textContent = cineAnnee = "Aujourd'hui";
    // le compteur d'années suit l'horloge de la cinématique, image par image ; le texte n'est réécrit que s'il change
    const annee = t => { const a = yearsAt(t); if (a !== cineAnnee) $('stYear').textContent = cineAnnee = a; };
    SylveScene.orogeny({ beat: i => { const el = $('stTxt'); el.classList.add('swap'); setTimeout(() => { el.textContent = STORY[i]; el.classList.remove('swap'); }, 250); }, temps: annee, done: endCine });
    setTimeout(() => $('skip').focus(), 300);
  };
  if (SylveScene.current() !== 'ile') { visit('ile'); setTimeout(go, 1400); } else go();
}
function endCine() {
  $('stYear').textContent = cineAnnee = "Aujourd'hui";
  document.querySelectorAll('.hud,.dock,.shop,.where,.domaine').forEach(el => { el.inert = false; });
  setTimeout(() => { $('story').classList.remove('on'); document.body.classList.remove('cine'); }, 600);
  reveal('montagne');
}
// « Passer » : un court fondu au noir couvre la coupe, puis la vue d'ensemble revient (coupe franche en mouvement réduit)
function passerCine() {
  if (mythePasser()) return; // cinématique d'un animal mythique (js/jeu/mythes.js)
  if (nivPasser()) return; // mise en scène d'un niveau du hameau (js/jeu/niveaux.js)
  if (cineSortie || !document.body.classList.contains('cine')) return;
  if (RMq.matches) { SylveScene.skipOrogeny(); return; }
  cineSortie = true;
  const v = document.createElement('div'); v.setAttribute('aria-hidden', 'true');
  v.style.cssText = 'position:absolute;inset:0;background:#120d0a;opacity:0;pointer-events:none;transition:opacity .3s ease';
  $('stage').appendChild(v); void v.offsetWidth; v.style.opacity = '1';
  setTimeout(() => {
    SylveScene.skipOrogeny();
    v.style.transitionDuration = '.7s'; v.style.opacity = '0';
    setTimeout(() => { v.remove(); cineSortie = false; }, 750);
  }, 320);
}
$('skip').addEventListener('click', passerCine);
