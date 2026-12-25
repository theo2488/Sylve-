// Sylve, le jeu : scène sans 3D.
'use strict';

// Remplaçant de SylveScene quand la 3D est indisponible : mêmes méthodes, sans affichage.
function flatScene() {
  const c = Object.assign({}, window.SYLVE_ECO.START); let mode = 'ile', oro = null;
  const noop = () => {};
  return {
    counts: () => Object.assign({}, c), current: () => mode, enter(m) { mode = m; },
    addPlant(id) { c[id] = (c[id] || 0) + 1; return true; },
    removePlant(id) { if (!c[id]) return false; c[id]--; return true; },
    unlock: noop, flyToBiome: noop, home: noop, setView: noop, clearSel: noop, setNight: noop, setInset: noop, highlight: noop,
    startWorks: noop, setWorks: noop, finishWorks: noop, focus: () => true, sample: () => null,
    oroTime: () => oro ? (performance.now() - oro.t0) / 1000 : null,
    orogeny(cbs) {
      oro = { t0: performance.now(), cbs };
      [0, 2.6, 8, 12.5, 17, 21].forEach((t, i) => setTimeout(() => { if (oro && cbs.beat) cbs.beat(i); }, t * 1000));
      oro.end = setTimeout(() => this.skipOrogeny(), 25000);
      return true;
    },
    skipOrogeny() { if (!oro) return; const cbs = oro.cbs; clearTimeout(oro.end); oro = null; if (cbs.done) cbs.done(); }
  };
}
