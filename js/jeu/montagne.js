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
let cineTimer = null;
function yearsAt(t) {
  if (t == null || t < 2.6 || t >= 21) return "Aujourd'hui";
  const k = (t - 2.6) / 18.4, y = 100 * Math.pow(1 - k, 1.6);
  return y >= 1 ? `il y a ${fr(Math.round(y))} million${Math.round(y) > 1 ? 's' : ''} d'années` : "il y a quelques centaines de milliers d'années";
}
function startCine() {
  if (document.body.classList.contains('cine')) return;
  closeFiche(); toggleList(false); bioPop(false); shopOpen(false); setView('parcelle');
  const go = () => {
    document.body.classList.add('cine'); $('story').classList.add('on');
    document.querySelectorAll('.hud,.dock,.shop,.where').forEach(el => { el.inert = true; });
    $('stTxt').textContent = STORY[0]; $('stYear').textContent = "Aujourd'hui";
    SylveScene.orogeny({ beat: i => { const el = $('stTxt'); el.classList.add('swap'); setTimeout(() => { el.textContent = STORY[i]; el.classList.remove('swap'); }, 250); }, done: endCine });
    clearInterval(cineTimer); cineTimer = setInterval(() => { $('stYear').textContent = yearsAt(SylveScene.oroTime()); }, 100);
    setTimeout(() => $('skip').focus(), 300);
  };
  if (SylveScene.current() !== 'ile') { visit('ile'); setTimeout(go, 1400); } else go();
}
function endCine() {
  clearInterval(cineTimer); $('stYear').textContent = "Aujourd'hui";
  document.querySelectorAll('.hud,.dock,.shop,.where').forEach(el => { el.inert = false; });
  setTimeout(() => { $('story').classList.remove('on'); document.body.classList.remove('cine'); }, 600);
  reveal('montagne');
}
$('skip').addEventListener('click', () => SylveScene.skipOrogeny());
