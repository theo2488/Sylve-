// Filet de sécurité de la sauvegarde : aucun champ de l'état ne doit se perdre en silence.
// La sauvegarde passe par deux listes blanches, migrate() (js/jeu/sauvegarde.js) et renew() (js/jeu/renouveau.js) :
// un champ ajouté seulement dans fresh() (js/jeu/etat.js) est enregistré, puis perdu au chargement ou au Renouveau suivant.
// Ce test ne connaît pas la liste des champs : il la lit dans le jeu, et échoue en nommant le chemin exact du champ perdu.
// Usage : npm install --no-save playwright && npx playwright install chromium && node tests/sauvegarde.js [dossier du site]
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const racine = path.resolve(process.argv[2] || path.join(__dirname, '..'));

// =====================================================================================================
// DÉCLARATIONS : à tenir à jour quand l'état du jeu change. Le test dit lui-même quand il le faut.
// Un chemin est une suite de clés séparées par des points (« enc.seen »). L'étoile remplace une clé quelconque,
// par exemple un milieu : « agr.*.memoire ». Un chemin déclaré vaut pour tout ce qu'il contient.
// =====================================================================================================

// Champs qui changent légitimement entre deux lectures : seuls la présence et le type sont vérifiés.
// La liste est courte parce que le test coupe l'horloge du jeu et fige la date (voir installer()) :
// la sève, le temps de jeu et les compteurs des aléas ne bougent donc pas pendant l'essai.
const CHANGE = [
  't' // horodatage de la sauvegarde, réécrit par snapshot() à chaque enregistrement
];

// Renouveau, 1 : champs qui DOIVENT survivre tels quels (lus dans renew()).
const SURVIT = [
  'terreau',   // Terreau (monnaie du Renouveau)
  'nodes',     // savoirs acquis
  'read',      // fiches lues
  'uid',       // identifiant du compte
  'fast',      // partie accélérée (hors classement)
  'mode',      // mode de jeu
  'enc.seen',  // collection d'animaux : nombre d'observations par espèce
  'enc.coll',  // bonus permanent de la collection
  'enc.pity',  // compteur de garantie des rencontres rares
  'agr.t',     // bilan écologique : temps de jeu actif cumulé, tous cycles confondus
  'agr.accueil', // horloge du domaine : hameau accueilli (0 ou 1) ; à 1, la saison du jeu est celle du domaine
  'agr.h',     // horloge du domaine : temps du domaine, jamais remis à zéro
  'agr.h0',    // horloge du domaine : sa valeur à l'accueil (première année agricole incomplète si elle dépasse 0)
  'agr.acc',   // la grande accélération imposée par le Kraken (ACC, js/economy.js) : elle ne s'efface pas en renouvelant
  'agr.dom',   // le domaine (hameau, greniers, territoires, jauges, situations, bilans) continue tel quel d'un cycle à l'autre
  'mythes',    // animaux mythiques vus ou en attente, idées étudiées et appliquées (js/jeu/mythes.js, js/jeu/arbres-idees.js)
  'plus'       // bagage d'une sauvegarde écrite par une version plus récente du jeu : champs inconnus, gardés tels quels (migrate())
];
// Renouveau, 2 : champs qui survivent en étant recalculés. a : état avant, gain : Humus gagné (humusGain()).
// Une fonction donne la valeur attendue d'un chemin exact. null : la règle appartient au jeu et le test ne la rejoue pas ;
// il vérifie seulement que le champ existe encore et n'est pas revenu à sa valeur de départ.
const RECALCULE = {
  life: (a) => a.life + a.total,                           // cumul de sève des cycles précédents
  humus: (a, gain) => a.humus + gain,                      // Humus à dépenser
  humusAll: (a, gain) => a.humusAll + gain,                // Humus gagné en tout
  runs: (a) => a.runs + 1,                                 // nombre de cycles
  rec: (a) => a.nodes.includes('greniers') ? a.rec : 0,    // les récoltes ne passent qu'avec le savoir « greniers »
  'agr.dur': (a) => a.agr.cyc,                             // bilan écologique : durée du cycle qui vient de se clore
  // milieux gardés ouverts par le hameau (partie d'essai : hameau de niveau 2, quatre milieux ouverts, tous gardés), compteurs du cycle remis à zéro
  unl: (a) => a.unl.filter((b, i) => i < 5),
  'agr.m': (a) => Object.fromEntries(a.unl.filter((b, i) => i < 5).map(b => [b, { ouv: 0, eq: 0, pest: 0, basc: 0 }])),
  'agr.mem': null,                                         // bilan écologique : mémoire de chaque milieu, mise à jour par agrBilan()
  'agr.pays': null                                         // note du pays au Renouveau (agrPays), calculée par agrBilan()
};
// Renouveau, 3 : champs remis à leur valeur de départ PAR CONCEPTION.
const REMIS_A_ZERO = [
  'seve', 'emerv', 'total', 'time',            // ressources et temps du cycle
  'bought', 'gifts', 'seen', 'proj',           // plantations, chantier (milieux ouverts : voir RECALCULE)
  'obj',                                       // objectifs du cycle
  'pest', 'pestT', 'rainT',                    // ravageurs, pluie d'été
  'tipT', 'tipA', 'deg',                       // basculement
  'enc.next', 'enc.pending', 'enc.buffs', 'enc.outings', // rencontre en cours, effets temporaires, prix des sorties
  'agr.cyc'                                    // bilan écologique : durée du cycle en cours (compteurs par milieu : voir RECALCULE)
];
// Tout champ qui n'est dans aucune de ces listes fait échouer le test : il faut décider de son sort au Renouveau.

// Champs que le chargement réécrit toujours à la même valeur (numéro de version d'un sous-état) :
// la sentinelle ne peut pas les faire varier, et le Renouveau doit les laisser tels quels.
const FIXES = [
  'agr.acc.on', // déduit au chargement : hameau accueilli ou non, sortie acquise ou non
  'agr.v' // version du bilan écologique
];

// Champs qui peuvent valoir null dans une partie en cours, en plus de ceux qui valent null dans une partie neuve.
const NULS_ADMIS = [
  'deg.*.left',   // milieu basculé dont la restauration n'est pas lancée
  'agr.mem.*.n'   // milieu qui n'a encore jamais reçu de note réelle
];

// Valeurs d'essai supplémentaires pour le cas « sentinelle », quand un champ n'accepte que des valeurs d'un catalogue
// que le test ne peut pas deviner. Exemple : { 'agr.*.outil': ['herse', 'faux'] }. Les identifiants de milieux, de plantes,
// d'animaux, de savoirs, d'objectifs et de modes sont essayés d'office.
const SENTINELLES = { 'agr.acc.fa': ['doser'], 'agr.acc.av.mare.met': ['mare-int'], 'mythes.att': ['vouivre'], 'mythes.piste': ['vouivre'], 'agr.dom.terres.friche.met': ['friche-int', 'friche-trad'], 'agr.dom.terres.prairie.met': ['prairie-int'], 'agr.dom.terres.mare.met': ['mare-int'], 'agr.dom.sav': ['paturage'], 'agr.dom.si.algues.ap': ['curer'], 'agr.dom.si.greniers.ap': ['emprises'] };

// Complément fusionné dans la partie avancée fabriquée par le test, pour donner un exemple plausible à un champ
// qui vaut null ou {} au départ, ou qu'un autre champ borne (le test ne peut pas inventer la forme de son contenu).
// ouverts : les milieux ouverts de la partie d'essai.
// Domaine en version 2, comme le jeu livré : neuf territoires et quatre produits de plus (tout fermé : node -r ./tests/ferme.js). La part « agr.suite » de la sauvegarde est contrôlée par tests/neuf-milieux.js ; foncier ouvert, « agr.parc » l'est par tests/cadastre.js.
const V2 = process.env.DOMAINE !== '1', FO = process.env.FONCIER !== '0', PROD2 = V2 ? { bo: 4.5, to: 1.5, ro: .5, ag: 2.5 } : {}, TERRES2 = V2 ? Object.fromEntries(['bocage', 'foret', 'ripisylve', 'tourbiere', 'marais', 'montagne'].map((b, i) => [b, Object.assign({ met: b === 'foret' ? 'foret-trad' : '', cr: b === 'foret' ? 1 : 0, dep: 900.5 + i, am: b === 'bocage' ? { talus: 800.5 } : {} }, { tourbiere: { tb: 80.5 }, marais: { dg: 1 }, montagne: { vu: 1 } }[b])])) : {};
const EXEMPLES = ouverts => ({
  mythes: { vus: { gevaudan: 2, kraken: 1 }, att: 'dodo', piste: 'taureau', q: { taureau: 12, kraken: 400 }, idees: { entraide: { on: 1, t: 4200.5 }, usage: { on: 0, t: 4100.5 } } },
  plus: { v: (C ? C.version : 3) + 2, haut: { futur: 12.5, hameau: { habitants: 7 } }, agr: { eau: 3.25, etat: 'essai' } },    // sauvegarde venue d'un code plus récent
  agr: {
    // domaine en cours de route : hameau de niveau 2, trois territoires réglés, deux situations, un bilan
    dom: { niv: 2, jet: 4, act: 900, ...(V2 ? { ac: 600 } : {}), viv: 12.5, vit: .5, couv: .5, plein: 1, ch: 4400.5, cue: 3, dort: 0, tr: 0, sav: ['rotation'], si: { algues: { p: 30.5, ap: 'rien' }, greniers: { p: 20.5, ap: 'rien' } },
      an: { n: 40, so: 2000.5, re: 2100.5, cu: 1900.5, va: 30.5, co: 31.5, pr: 9.5, pe: 1.5, gr: 3.5, la: 5.5, po: .75, cl: 0, jr: 2, ...PROD2 },
      bil: [{ an: 1, ok: 1, niv: 1, e: 50.5, so: 60.5, ap: 70.5, re: 65.5, cu: 50.5, co: .75, pr: 20.5, pe: 2.5, gr: 8.5, la: 10.5, po: 1.5, ...PROD2 }],
      terres: { friche: { met: 'friche-agro', cr: 1, dep: 1000.5, ja: 1, ban: 1 }, prairie: { met: 'prairie-trad', cr: 2, dep: 1100.5, ban: 0 }, mare: { met: 'mare-trad', cr: 1, dep: 1200.5, cur: 1300.5, cp: 0 }, ...TERRES2 },
      mil: Object.fromEntries((C ? C.milieux : []).map((b, i) => [b, { sol: 50.5 + i, aux: 52.5 + i, eau: 54.5 + i, pay: 48.5 + i, az: 20.5 + i, ph: 22.5 + i, te: 24.5 + i, vase: 1.5 + i }])) },
    acc: { on: 1, pal: 1, np: 2, el: 3, fa: ['mesurer', 'friche', 'prairie', 'mare'], av: { mare: { met: 'mare-trad', cr: 1, ja: 0 } }, re: 2, fe: 1 },
    t: 5000.5, cyc: 1800.25, dur: 900.5,
    pays: 61.5, accueil: 1, h: 4321.5, h0: 1350.25,                                                                              // hameau accueilli : l'horloge du domaine tourne (h0 ne dépasse jamais h)
    m: Object.fromEntries(ouverts.map((b, i) => [b, { ouv: 1800.25 - i, eq: 900.5 - i, pest: 60.25 + i, basc: 1 + i }])),       // eq et pest ne dépassent jamais ouv
    mem: Object.fromEntries(ouverts.map((b, i) => [b, { m: 55.5 + i, an: 1, prov: 0, n: i ? 48.5 + i : null }]))                 // le premier milieu n'a jamais été noté
  }
});

// Taille de la sauvegarde : le serveur refuse au-delà de 50 000 octets, le test garde une marge.
const TAILLE_MAX = 25000, TAILLE_SERVEUR = 50000;

// =====================================================================================================
// Outils communs au test et à la page (cette fonction est aussi injectée dans le navigateur : elle ne dépend de rien).
// =====================================================================================================
function communs() {
  const objet = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const lire = (o, ch) => { let x = o; for (const k of ch.split('.')) { if (x === null || typeof x !== 'object' || !(k in x)) return { la: false }; x = x[k]; } return { la: true, v: x }; };
  const poser = (o, ch, v) => { const ks = ch.split('.'); let x = o; for (const k of ks.slice(0, -1)) { if (x[k] === null || typeof x[k] !== 'object') x[k] = {}; x = x[k]; } x[ks[ks.length - 1]] = v; };
  // Feuilles d'un état : [chemin, valeur]. Un objet vide et un tableau sont des feuilles ;
  // avec « dedans », les éléments des tableaux sont parcourus aussi (tous, ou seulement les objets).
  const feuilles = (o, dedans, pre, out) => {
    out = out || []; pre = pre || '';
    for (const k of Object.keys(o)) {
      const v = o[k], ch = pre + k;
      if (objet(v) && Object.keys(v).length) feuilles(v, dedans, ch + '.', out);
      else {
        out.push([ch, v]);
        if (Array.isArray(v) && dedans) v.forEach((e, i) => { if (objet(e) && Object.keys(e).length) feuilles(e, dedans, ch + '.' + i + '.', out); else if (dedans === 'tout') out.push([ch + '.' + i, e]); });
      }
    }
    return out;
  };
  const egal = (a, b) => {
    if (a === b) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(k => k in b && egal(a[k], b[k]));
  };
  const type = v => v === null ? 'nul' : Array.isArray(v) ? 'tableau' : typeof v === 'object' ? 'objet' : typeof v === 'number' ? 'nombre' : typeof v === 'boolean' ? 'booléen' : typeof v === 'string' ? (v[0] === '§' ? 'invalide' : 'chaîne') : typeof v;
  // Copie transmissible d'un état : ce que JSON effacerait (NaN, Infinity, undefined) devient une marque visible, « §NaN ».
  const marquer = x => {
    if (typeof x === 'number') return Number.isFinite(x) ? x : '§' + x;
    if (x === undefined || typeof x === 'function' || typeof x === 'symbol') return '§' + typeof x;
    if (x === null || typeof x !== 'object') return x;
    if (Array.isArray(x)) return Array.from(x, marquer);
    const o = {}; for (const k of Object.keys(x)) o[k] = marquer(x[k]); return o;
  };
  // Un motif couvre un chemin s'il en est le début, l'étoile valant pour une clé quelconque.
  const couvre = (motif, ch) => { const m = motif.split('.'), c = ch.split('.'); return m.length <= c.length && m.every((s, i) => s === '*' || s === c[i]); };
  const copie = x => JSON.parse(JSON.stringify(x));
  return { objet, lire, poser, feuilles, egal, type, marquer, couvre, copie };
}
const O = communs();
const dire = v => { const s = JSON.stringify(v); return s === undefined ? String(v) : s.length > 90 ? s.slice(0, 87) + '…' : s; };
const lu = (o, ch) => { const r = O.lire(o, ch); return r.la ? dire(r.v) : 'absent'; };

// =====================================================================================================
// Ce qui est installé dans la page avant les scripts du jeu.
// =====================================================================================================
function installer(opt, communs) {
  const O = communs(), T = window.__sylveTest = { horloge: false };
  // L'horloge du jeu, la sauvegarde périodique et l'envoi en ligne passent tous par setInterval :
  // ils sont enregistrés normalement, mais ne s'exécutent que si le test rend la main (T.horloge).
  const vrai = window.setInterval;
  window.setInterval = (f, d, ...a) => vrai(() => { if (T.horloge) f(...a); }, d);
  // Date figée : aucun gain d'absence au rechargement, horodatage identique d'un enregistrement à l'autre.
  Date.now = () => opt.T0;
  // Hasard reproductible (décor, rencontres) : même tirage à chaque lancement.
  let g = 20261228;
  Math.random = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // Tutoriel passé ; la sauvegarde d'essai n'est posée qu'une fois, pas à chaque rechargement.
  try {
    localStorage.setItem('sylve-tuto', 'done');
    if (!localStorage.getItem('sylve-test-pose')) { localStorage.setItem('sylve-test-pose', '1'); if (opt.partie != null) localStorage.setItem(opt.cle, opt.partie); }
  } catch (e) { /* page sans stockage (about:blank) */ }

  T.pret = () => { const l = document.getElementById('load'); return !!l && (l.classList.contains('off') || l.hidden); };
  T.etat = () => O.marquer(G);
  T.brut = () => localStorage.getItem(opt.cle);
  T.octets = () => new TextEncoder().encode(localStorage.getItem(opt.cle) || '').length;
  // Remplace la sauvegarde avant un rechargement, sans que la page l'écrase en se fermant.
  T.remplacer = brut => { noSave = true; localStorage.setItem(opt.cle, brut); };
  T.catalogue = () => ({
    milieux: ORDER.slice(), plantes: D.plantes.map(p => ({ id: p.id, biome: p.biome })), animaux: D.animaux.map(a => ({ id: a.id, biome: a.biome })),
    savoirs: Object.keys(NODE), objectifs: Object.keys(GOALS), modes: Object.keys(MODES), plafond: CAP, renouveau: RENEW_AT, version: SAVE_V
  });
  const ids = () => [...new Set([].concat(ORDER, D.plantes.map(p => p.id), D.animaux.map(a => a.id), Object.keys(NODE), Object.keys(GOALS), Object.keys(MODES)))];
  // Valeurs d'essai d'un champ : reconnaissables, différentes de la valeur en place, de la plus anodine à la plus exotique.
  const candidats = (ch, v, plus) => {
    const decl = Object.keys(plus).filter(m => O.couvre(m, ch)).flatMap(m => plus[m]);
    let c = [];
    if (typeof v === 'number') c = [v + 1, v + .125, v - 1, v / 2, v + 1000].filter(x => x >= 0);
    else if (typeof v === 'boolean') c = [!v];
    else if (typeof v === 'string') c = ['sentinelle'].concat(ids());
    else if (Array.isArray(v)) {
      c = ['sentinelle'].concat(ids()).filter(x => !v.includes(x)).map(x => v.concat([x]));
      if (v.length && typeof v[0] === 'object') c.unshift(v.concat([O.copie(v[0])]));
      c.push(v.concat([7]));
      return decl.filter(x => !v.includes(x)).map(x => v.concat([x])).concat(c);
    }
    return decl.concat(c).filter(x => !O.egal(x, v));
  };
  // Sentinelle, champ par champ et sans toucher à la partie : la valeur d'essai est placée dans une copie de la sauvegarde,
  // qui passe par JSON puis par migrate(), exactement comme au chargement. « chemins » limite l'essai à certains champs.
  T.sentinelles = (plus, fixes, chemins) => {
    const base = O.copie(snapshot()), res = [];
    const passe = s => { try { return migrate(O.copie(s)); } catch (e) { return { '§erreur': String(e && e.message || e) }; } };
    for (const [ch, v] of O.feuilles(base, 'objets')) {
      if (ch === 'v' || ch.startsWith('agr.suite') || ch.startsWith('agr.parc') || (ch === 'agr.dom.bil' && DOMX.version > 1) || fixes.some(m => O.couvre(m, ch)) || (chemins && !chemins.includes(ch))) continue; // « v » : version écrite par snapshot(), hors de l'état
      const t = O.type(v), r = { ch, type: t, ok: false };
      res.push(r);
      if (t === 'nul' || t === 'objet') continue; // rien à essayer : au test de dire si c'est admis
      const c = candidats(ch, v, plus); r.essais = c.length;
      // valeur par défaut du champ : celle que le chargement lui donne quand la sauvegarde ne le contient pas
      const sans = O.copie(base), ks = ch.split('.'), parent = ks.length > 1 ? O.lire(sans, ks.slice(0, -1).join('.')).v : sans;
      if (!Array.isArray(parent)) { delete parent[ks[ks.length - 1]]; const d = O.lire(passe(sans) || {}, ch); if (d.la) r.defaut = O.marquer(d.v); }
      for (let i = 0; i < c.length && !r.ok; i++) {
        const s = O.copie(base); O.poser(s, ch, c[i]);
        const m = passe(s); if (m && m['§erreur']) r.erreur = m['§erreur'];
        const lue = m ? O.lire(m, ch) : { la: false }, obtenu = lue.la ? O.marquer(lue.v) : '§absent';
        if (lue.la && O.egal(obtenu, c[i])) { r.ok = true; r.envoye = c[i]; }
        else if (i === 0) { r.envoye = c[i]; r.obtenu = obtenu; }
      }
    }
    return res;
  };
  // Place des valeurs dans la partie en cours et rend l'état obtenu.
  T.poser = paires => { for (const [ch, v] of paires) O.poser(G, ch, v); return O.marquer(G); };
  // Partie complète, pour mesurer la plus grosse sauvegarde plausible, à partir de la partie en cours :
  // toute table tenue par milieu, par plante ou par animal est étendue au catalogue entier, tous les milieux sont ouverts,
  // tous les achats au plafond, tous les savoirs acquis, toutes les fiches lues, et chaque nombre à virgule prend sa forme la plus longue.
  T.complete = () => {
    const s = O.copie(snapshot()), pl = D.plantes.map(p => p.id), an = D.animaux.map(a => a.id), tous = (l, v) => Object.fromEntries(l.map(k => [k, typeof v === 'function' ? v(k) : v]));
    const etendre = o => {
      const ks = Object.keys(o);
      for (const L of [ORDER, pl, an]) if (ks.length && ks.every(k => L.includes(k))) for (const k of L) if (!(k in o)) o[k] = O.copie(o[ks[ks.length - 1]]);
      for (const k of Object.keys(o)) if (O.objet(o[k])) etendre(o[k]);
    };
    etendre(s);
    for (const [ch, v] of O.feuilles(s)) if (typeof v === 'number' && v % 1) O.poser(s, ch, 98765432.12345678); // un entier reste tel quel : ce peut être un rang dans une liste
    Object.assign(s, { unl: ORDER.slice(), seen: ORDER.slice(), proj: null, nodes: Object.keys(NODE), read: Object.keys(byId), uid: '01234567-89ab-cdef-0123-456789abcdef', bought: tous(pl, CAP), gifts: tous(pl, 60) });
    s.obj = Object.assign(s.obj || {}, { done: Object.keys(GOALS) });
    s.enc = Object.assign(s.enc || {}, { seen: tous(an, 9999), buffs: ORDER.concat(['pluie']).map(() => ({ b: ORDER.slice(), m: 2.5, until: 98765432.12345678 })) });
    return { brut: JSON.stringify(s), milieux: ORDER.length, plantes: pl.length, animaux: an.length };
  };
  T.renouveau = () => ({ possible: canRenew(), gain: humusGain() });
}

// =====================================================================================================
// Serveur du site (même méthode que tests/navigateur.js) et ouverture d'une page d'essai.
// =====================================================================================================
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serveur = http.createServer((q, r) => {
  const p = path.join(racine, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(racine) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const CLE = 'sylve-save-v1', T0 = 1798459200000; // date figée de tous les essais
const SEULS = process.env.CAS ? new RegExp(process.env.CAS, 'i') : null; // pour ne jouer que certains cas : CAS=renouveau node tests/sauvegarde.js
let nav = null, url = '';

// Ouvre le jeu avec une sauvegarde donnée (objet, texte brut, ou null pour une partie neuve). plat : sans 3D.
async function ouvrir(partie, plat) {
  const ctx = await nav.newContext({ viewport: { width: 1000, height: 640 } }), pg = await ctx.newPage(), err = [];
  pg.setDefaultTimeout(60000);
  pg.on('pageerror', e => err.push(e.message + ((e.stack || '').match(/\n\s*at ([^\n]+)/) ? ' [' + (e.stack.match(/\n\s*at ([^\n]+)/)[1]).replace(url, '') + ']' : '')));
  pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) err.push(m.text()); });
  pg.on('response', r => { if (r.status() === 404) err.push('404 ' + r.url()); });
  await pg.route(/supabase\.co/, r => r.abort()); // ni envoi ni récupération en ligne : le test ne touche jamais à la vraie base
  if (plat) await pg.route(/three\.min\.js|OrbitControls/, r => r.abort());
  const brut = partie == null ? null : typeof partie === 'string' ? partie : JSON.stringify(partie);
  await pg.addInitScript('(' + installer + ')(' + JSON.stringify({ cle: CLE, T0, partie: brut }) + ',' + communs + ')');
  const pret = async () => {
    try { await pg.waitForFunction(() => window.__sylveTest && window.__sylveTest.pret()); }
    catch (e) { throw new Error('le jeu ne finit pas de démarrer' + (err.length ? ' : ' + [...new Set(err)].join(' | ') : ' (' + e.message.split('\n')[0] + ')')); }
    if (!await pg.evaluate(() => typeof G === 'object' && typeof migrate === 'function' && typeof snapshot === 'function' && typeof saveLocal === 'function')) throw new Error('le jeu n’expose plus G, migrate(), snapshot() ou saveLocal() : le test doit être adapté');
  };
  const j = {
    pg, err, pret,
    fermer: () => ctx.close(),
    etat: () => pg.evaluate(() => window.__sylveTest.etat()),
    recharger: async () => { await pg.reload(); await pret(); },
    // Force l'écriture, vérifie qu'elle a eu lieu, recharge la page et rend le nouvel état.
    allerRetour: async () => {
      const ecrit = await pg.evaluate(() => { localStorage.removeItem('sylve-save-v1'); saveLocal(); return window.__sylveTest.brut(); });
      if (!ecrit) throw new Error('saveLocal() n’a rien écrit dans localStorage');
      await j.recharger(); return j.etat();
    },
    sansErreur: () => { if (err.length) throw new Error('erreur dans la console : ' + [...new Set(err)].join(' | ')); }
  };
  await pg.goto(url + '/?q=0'); await pret();
  return j;
}
// Ouvre une page, déroule l'essai, ferme toujours la page.
async function avec(partie, plat, f) { let j = null; try { j = await ouvrir(partie, plat); return await f(j); } finally { if (j) await j.fermer().catch(() => {}); } }

// Un échec porte la liste de tous les champs en cause, pas seulement le premier.
class Echec extends Error { constructor(titre, lignes) { super(titre); this.lignes = lignes || []; } }
const conclure = (titre, lignes) => { if (lignes.length) throw new Echec(lignes.length + ' ' + titre, lignes); };

// Compare deux états champ par champ. Rend les lignes d'écart. sens : ne signale pas les champs apparus après.
function ecarts(avant, apres, sens) {
  const l = [], vus = new Set();
  for (const [ch, v] of O.feuilles(avant)) {
    vus.add(ch);
    const r = O.lire(apres, ch);
    if (!r.la) l.push(`${ch} : présent avant (${dire(v)}), absent après`);
    else if (CHANGE.some(m => O.couvre(m, ch))) { if (O.type(v) !== O.type(r.v)) l.push(`${ch} : type attendu ${O.type(v)}, obtenu ${O.type(r.v)} (${dire(r.v)})`); }
    else if (!O.egal(v, r.v)) l.push(`${ch} : attendu ${dire(v)}, obtenu ${dire(r.v)}`);
  }
  if (!sens) for (const [ch, v] of O.feuilles(apres)) if (!vus.has(ch) && !O.lire(avant, ch).la) l.push(`${ch} : absent avant, apparu après (${dire(v)})`);
  return l;
}

// Partie avancée fabriquée à partir des catalogues du jeu : tous les champs connus y ont une valeur qui n'est pas celle de départ.
function partieAvancee(C, chantier) {
  const iR = C.milieux.indexOf(C.renouveau), unl = C.milieux.slice(0, Math.max(3, iR + 1)), pl = C.plantes.filter(p => unl.includes(p.biome)), an = C.animaux.filter(a => unl.includes(a.biome));
  const mode = C.modes.find(m => m !== NEUVE.mode) || C.modes[0];
  const p = {
    v: C.version, t: T0, seve: 9000000.5, rec: 3000000.25, emerv: 500.75, total: 400000000.5, time: 1234.5, life: 50000000.5, humus: 3, humusAll: 5, terreau: 2, runs: 2,
    bought: Object.fromEntries(pl.map((x, i) => [x.id, 5 + i % 7])), gifts: Object.fromEntries(pl.slice(0, 2).map((x, i) => [x.id, i + 1])),
    unl, seen: unl.slice(0, 2), proj: chantier && C.milieux[unl.length] ? { b: C.milieux[unl.length], p: .4 } : null,
    enc: { next: 77.5, pending: { id: an[0].id, r: 1 }, pity: 4, seen: { [an[0].id]: 2, [an[1].id]: 6 }, buffs: [{ b: [unl[1]], m: 2, until: 99999.5 }], outings: 3, coll: .0425 },
    obj: { s: 2, done: C.objectifs.slice(0, 1), obs: 5, sorties: 2 }, nodes: C.savoirs.slice(0, 3), read: [pl[0].id, an[0].id, unl[1]],
    pest: { id: pl[1].id, left: 55.5, dead: 3.25 }, pestT: 12.5, rainT: 7.25, uid: 'essai-sauvegarde', fast: true, mode, tipT: 30.5, tipA: 1,
    deg: { [unl[1]]: { left: null }, [unl[2]]: { left: 44.5 } }
  };
  const fusion = (a, b) => { for (const k of Object.keys(b)) { if (O.objet(b[k]) && O.objet(a[k])) fusion(a[k], b[k]); else a[k] = O.copie(b[k]); } return a; };
  return fusion(p, EXEMPLES(unl));
}

// =====================================================================================================
// Les cas.
// =====================================================================================================
let C = null, NEUVE = null; // catalogues du jeu et état d'une partie neuve (les valeurs par défaut), lus une fois

// Cas 1 et 6 : ce qui est en mémoire avant l'enregistrement est en mémoire après le rechargement.
// La partie d'essai elle-même doit d'abord se retrouver entière dans le jeu : un champ écarté à cette première lecture ne se verrait plus ensuite.
const allerRetourSimple = plat => { const posee = partieAvancee(C, true); return avec(posee, plat, async j => {
  if (await j.pg.evaluate(() => document.body.classList.contains('flat')) !== !!plat) throw new Error(plat ? 'la 3D a démarré alors qu’elle devait manquer' : 'la 3D n’a pas démarré');
  const avant = await j.etat(), apres = await j.allerRetour();
  delete posee.v; // version de la sauvegarde, écrite par snapshot() : elle ne fait pas partie de l'état
  conclure('champ(s) différent(s) après un enregistrement et un rechargement', ecarts(posee, avant, true).map(x => 'à la lecture de la partie d’essai, ' + x).concat(ecarts(avant, apres)));
  j.sansErreur();
  return O.feuilles(avant).length + ' champs comparés';
}); };

// Cas 2 : chaque champ reçoit une valeur d'essai et doit la retrouver. C'est ce cas qui attrape un oubli dans migrate().
const sentinelle = () => avec(partieAvancee(C, true), true, async j => {
  const depart = await j.pg.evaluate(() => window.__sylveTest.brut());
  const res = await j.pg.evaluate(([s, f]) => window.__sylveTest.sentinelles(s, f), [SENTINELLES, FIXES]), l = [];
  for (const r of res) {
    if (r.ok) continue;
    if (r.type === 'nul') { if (!NULS_ADMIS.some(m => O.couvre(m, r.ch))) l.push(`${r.ch} : vaut null dans la partie d’essai, impossible à vérifier (donner un exemple dans EXEMPLES, ou l’admettre dans NULS_ADMIS)`); }
    else if (r.type === 'objet') l.push(`${r.ch} : objet vide dans la partie d’essai, impossible à vérifier (donner un exemple dans EXEMPLES)`);
    else if (r.type === 'invalide' || !r.essais) l.push(`${r.ch} : valeur de type ${r.type} dans la partie d’essai, aucune valeur d’essai possible`);
    else {
      const perdu = r.obtenu === '§absent' ? 'le champ disparaît' : 'defaut' in r && O.egal(r.defaut, r.obtenu) ? 'le champ retombe à sa valeur par défaut' : 'le champ revient modifié';
      l.push(`${r.ch} : ${perdu} au chargement (envoyé ${dire(r.envoye)}, obtenu ${r.obtenu === '§absent' ? 'rien' : dire(r.obtenu)}, ${r.essais} valeur(s) essayée(s))${r.erreur ? ' ; migrate() a levé : ' + r.erreur : ''}. Est-il recopié par migrate() dans js/jeu/sauvegarde.js ? S’il l’est, une règle du chargement refuse ces valeurs : en proposer dans SENTINELLES, ou un point de départ plausible dans EXEMPLES`);
    }
  }
  // Puis en vrai : toutes les valeurs retenues sont placées dans la partie, enregistrées, et relues après rechargement.
  const bons = res.filter(r => r.ok && !CHANGE.some(m => O.couvre(m, r.ch)));
  const essai = async liste => {
    const attendu = await j.pg.evaluate(p => window.__sylveTest.poser(p), liste.map(r => [r.ch, r.envoye])), apres = await j.allerRetour();
    return liste.filter(r => !O.egal(O.lire(attendu, r.ch).v, O.lire(apres, r.ch).v)).map(r => ({ r, attendu: lu(attendu, r.ch), obtenu: lu(apres, r.ch) }));
  };
  let rates = await essai(bons), seuls = 0;
  // Deux valeurs d'essai peuvent se gêner (un chantier vers un milieu que l'autre valeur vient d'ouvrir) : un champ en cause est repris seul.
  if (rates.length <= 12) {
    const repris = [];
    for (const x of rates) {
      await j.pg.evaluate(b => window.__sylveTest.remplacer(b), depart); await j.recharger();
      repris.push(...await essai([x.r])); seuls++;
    }
    rates = repris;
  }
  for (const x of rates) l.push(`${x.r.ch} : perdu après un vrai rechargement (attendu ${x.attendu}, obtenu ${x.obtenu})`);
  conclure('champ(s) perdu(s) au chargement', l);
  j.sansErreur();
  return `${res.filter(r => r.ok).length} champs éprouvés un par un, ${bons.length} ensemble par un vrai rechargement` + (seuls ? `, ${seuls} repris seul(s)` : '');
});

// Cas 3 : à travers un Renouveau. Chaque champ est classé ; ce qui doit survivre survit, le reste revient à sa valeur de départ.
const renouveau = () => avec(partieAvancee(C, false), true, async j => {
  const l = [], listes = { SURVIT, RECALCULE: Object.keys(RECALCULE), REMIS_A_ZERO, FIXES, CHANGE };
  // Un champ qui doit survivre mais vaut encore sa valeur de départ ne prouverait rien : il reçoit d'abord une valeur d'essai.
  let avant = await j.etat();
  const ternes = O.feuilles(avant).filter(([ch, v]) => SURVIT.some(m => O.couvre(m, ch)) && O.lire(NEUVE, ch).la && O.egal(O.lire(NEUVE, ch).v, v)).map(x => x[0]);
  if (ternes.length) {
    const s = await j.pg.evaluate(([p, f, c]) => window.__sylveTest.sentinelles(p, f, c), [SENTINELLES, FIXES, ternes]);
    for (const r of s.filter(r => !r.ok)) l.push(`${r.ch} : déclaré dans SURVIT, mais aucune valeur d’essai ne passe le chargement (voir le cas « sentinelle »)`);
    avant = await j.pg.evaluate(p => window.__sylveTest.poser(p), s.filter(r => r.ok).map(r => [r.ch, r.envoye]));
  }
  const r = await j.pg.evaluate(() => window.__sylveTest.renouveau());
  if (!r.possible || !(r.gain >= 1)) throw new Error(`le Renouveau est impossible avec la partie d’essai (canRenew() = ${r.possible}, gain = ${r.gain}) : adapter partieAvancee()`);
  // Deux gestes séparés : le premier arme le bouton, qui reste inerte un instant ; le second, plus tard, confirme.
  // Deux appels coup sur coup (un double-clic) ne doivent donc rien lancer. La scène se passe d'un clic, puis la page se recharge seule.
  const dbl = await j.pg.evaluate(() => { renew(); renew(); return { scene: !document.getElementById('renouv').hidden, etat: renewEtat(), actif: document.getElementById('renewBtn').getAttribute('aria-disabled') }; });
  if (dbl.scene || dbl.etat !== 'attente' || dbl.actif !== 'true') l.push(`deux appels de renew() coup sur coup ne doivent qu’armer le bouton, inerte pendant l’attente (scène lancée : ${dbl.scene}, état : ${dbl.etat}, aria-disabled : ${dbl.actif})`);
  await j.pg.waitForFunction(() => renewEtat() === 'pret');
  await j.pg.evaluate(() => renew());
  await j.pg.waitForFunction(() => !document.getElementById('renouv').hidden && typeof document.getElementById('renouvPasse').onclick === 'function');
  await Promise.all([j.pg.waitForEvent('framenavigated'), j.pg.evaluate(() => document.getElementById('renouvPasse').click())]);
  await j.pg.waitForLoadState('load'); await j.pret();
  const apres = await j.etat();

  // 1. chaque champ, avant comme après, est classé une fois et une seule
  const tous = new Map();
  for (const e of [NEUVE, avant, apres]) for (const [ch] of O.feuilles(e)) tous.set(ch, 1);
  const nonClasses = new Set();
  for (const ch of tous.keys()) {
    const ou = Object.keys(listes).filter(n => listes[n].some(m => O.couvre(m, ch)));
    if (!ou.length) nonClasses.add(ch);
    else if (ou.length > 1 && !ou.includes('FIXES')) l.push( /* un champ fixe peut faire partie d'un ensemble qui survit */ `${ch} : classé à la fois dans ${ou.join(' et ')}`);
  }
  for (const ch of nonClasses) l.push(`${ch} : champ non classé. Survit-il au Renouveau ? L’ajouter à SURVIT (ou RECALCULE) ou à REMIS_A_ZERO, en tête de tests/sauvegarde.js, et le traiter dans renew() (js/jeu/renouveau.js) s’il doit survivre`);
  // 2. une déclaration qui ne désigne plus rien est signalée
  for (const n of Object.keys(listes)) for (const m of listes[n]) if (![...tous.keys()].some(ch => O.couvre(m, ch))) l.push(`${m} : déclaré dans ${n}, mais ce champ n’existe plus dans l’état`);
  // 3. chaque champ a le sort déclaré
  for (const ch of tous.keys()) {
    const a = O.lire(avant, ch), b = O.lire(apres, ch), n = O.lire(NEUVE, ch);
    if (SURVIT.some(m => O.couvre(m, ch))) {
      if (!a.la && b.la && !(n.la && O.egal(n.v, b.v))) l.push(`${ch} : doit survivre au Renouveau, absent avant, apparu après (${dire(b.v)})`);
      else if (a.la && !b.la) l.push(`${ch} : doit survivre au Renouveau, attendu ${dire(a.v)}, obtenu rien : est-il recopié par renew() ?`);
      else if (a.la && !O.egal(a.v, b.v)) l.push(`${ch} : doit survivre au Renouveau, attendu ${dire(a.v)}, obtenu ${dire(b.v)}${n.la && O.egal(n.v, b.v) ? ' (sa valeur par défaut)' : ''} : est-il recopié par renew() dans js/jeu/renouveau.js ?`);
    } else if (FIXES.some(m => O.couvre(m, ch))) {
      if (a.la && (!b.la || !O.egal(a.v, b.v))) l.push(`${ch} : champ fixe, attendu ${dire(a.v)}, obtenu ${b.la ? dire(b.v) : 'rien'}`);
    } else if (REMIS_A_ZERO.some(m => O.couvre(m, ch))) {
      if (!n.la && b.la) l.push(`${ch} : doit être remis à zéro au Renouveau, obtenu ${dire(b.v)} alors qu’une partie neuve ne l’a pas`);
      else if (n.la && !b.la) l.push(`${ch} : doit revenir à sa valeur de départ ${dire(n.v)} au Renouveau, obtenu rien`);
      else if (n.la && !O.egal(n.v, b.v)) l.push(`${ch} : doit revenir à sa valeur de départ au Renouveau, attendu ${dire(n.v)}, obtenu ${dire(b.v)}`);
    } else if (CHANGE.some(m => O.couvre(m, ch)) && a.la && (!b.la || O.type(a.v) !== O.type(b.v))) l.push(`${ch} : type attendu ${O.type(a.v)}, obtenu ${b.la ? O.type(b.v) : 'rien'}`);
  }
  // 4. les champs recalculés : valeur attendue quand le test connaît la règle, sinon présence et valeur autre que celle de départ
  for (const m of Object.keys(RECALCULE)) {
    const f = RECALCULE[m], b = O.lire(apres, m);
    if (f) {
      const v = f(avant, r.gain), proche = typeof v === 'number' && typeof b.v === 'number' ? Math.abs(b.v - v) <= 1e-9 * Math.max(1, Math.abs(v)) : O.egal(v, b.v);
      if (!b.la || !proche) l.push(`${m} : recalculé au Renouveau, attendu ${dire(v)}, obtenu ${b.la ? dire(b.v) : 'rien'}`);
    } else {
      const f2 = O.feuilles(apres).filter(([ch]) => O.couvre(m, ch));
      if (!f2.length) l.push(`${m} : recalculé au Renouveau, attendu un contenu, obtenu rien`);
      else if (f2.every(([ch, v]) => O.lire(NEUVE, ch).la && O.egal(O.lire(NEUVE, ch).v, v))) l.push(`${m} : recalculé au Renouveau, attendu un contenu tiré de ${lu(avant, m)}, obtenu la valeur de départ ${lu(apres, m)} : est-il traité par renew() dans js/jeu/renouveau.js ?`);
    }
  }
  conclure('champ(s) en défaut à travers le Renouveau', l);
  j.sansErreur();
  const n = m => [...tous.keys()].filter(ch => m.some(x => O.couvre(x, ch))).length;
  return `${n(SURVIT)} champs conservés, ${Object.keys(RECALCULE).length} recalculés, ${n(REMIS_A_ZERO)} remis à zéro, gain de ${r.gain} Humus`;
});

// Cas 4 bis : des valeurs aberrantes (nombre de cycles non entier, rencontre en attente mal formée, collection illisible,
// effets périmés) ne bloquent pas le démarrage, ne faussent pas la sève, et la partie est bien reprise (pas remplacée par une partie neuve).
const aberrante = () => avec(JSON.stringify({ v: 3, t: T0, seve: 9e6, rec: 3e6, emerv: 500, total: 4e8, time: 5000, bought: { trefle: 20, sauge: 15 }, unl: ['friche', 'prairie', 'mare', 'bocage'], humus: 3, humusAll: 3, runs: 1.5,
  deg: { prairie: { left: -5 } }, enc: { next: null, pending: { id: 'machaon', r: 99 }, pity: -3, seen: null, coll: 'x', outings: 'a', buffs: [{ b: ['prairie'], m: 2 }, { b: ['prairie'], m: 2, until: 10 }, { b: ['prairie', 'inconnu'], m: 2, until: 9000 }] } }), true, async j => {
  const l = defauts(await j.etat()).map(x => 'au chargement, ' + x);
  const e = await j.pg.evaluate(() => ({ seve: G.seve, runs: G.runs, pend: G.enc.pending, buffs: G.enc.buffs, coll: G.enc.coll }));
  if (!(e.seve >= 9e6)) l.push('la partie n’a pas été reprise (sève ' + e.seve + ', attendu au moins 9e6)');
  if (e.runs !== 1) l.push('runs : attendu 1 (arrondi), obtenu ' + e.runs);
  if (e.pend !== null) l.push('enc.pending : une rencontre de rareté inconnue devait être écartée');
  if (e.coll !== 0) l.push('enc.coll : attendu 0, obtenu ' + e.coll);
  if (e.buffs.length !== 1 || e.buffs[0].b.length !== 1) l.push('enc.buffs : seul l’effet encore en cours devait rester, sans milieu inconnu (obtenu ' + JSON.stringify(e.buffs) + ')');
  l.push(...defauts(await j.allerRetour()).map(x => 'après un enregistrement et un rechargement, ' + x));
  conclure('défaut(s) avec des valeurs aberrantes', l);
  j.sansErreur();
  return 'partie reprise, valeurs remises en forme, effets périmés effacés';
});

// Cas 4 : une sauvegarde ancienne, incomplète ou illisible donne une partie saine.
// Rend les lignes de défaut d'un état : clé de fresh() manquante, NaN, undefined, null inattendu, nombre négatif.
function defauts(e) {
  const l = [];
  for (const [ch, v] of O.feuilles(NEUVE)) {
    const r = O.lire(e, ch);
    if (!r.la) l.push(`${ch} : clé d’une partie neuve absente de l’état`);
    else if (v !== null && r.v !== null && O.type(v) !== O.type(r.v)) l.push(`${ch} : type attendu ${O.type(v)}, obtenu ${O.type(r.v)} (${dire(r.v)})`);
  }
  for (const [ch, v] of O.feuilles(e, 'tout')) {
    if (O.type(v) === 'invalide') l.push(`${ch} : valeur invalide ${v.slice(1)}`);
    else if (typeof v === 'number' && v < 0) l.push(`${ch} : nombre négatif ${v}`);
    else if (v === null && O.lire(NEUVE, ch).v !== null && !NULS_ADMIS.some(m => O.couvre(m, ch))) l.push(`${ch} : null inattendu`);
  }
  return l;
}
const ancienne = (brut, plat, corrompue) => avec(brut, plat, async j => {
  const l = defauts(await j.etat()).map(x => 'au chargement, ' + x);
  // L'horloge tourne quelques pas : un NaN né d'un champ manquant se propage dès le premier calcul de production.
  const t0 = await j.pg.evaluate(() => { window.__sylveTest.horloge = true; return G.time; });
  await j.pg.waitForFunction(t => !(G.time <= t + .5), t0);
  await j.pg.waitForFunction(() => document.getElementById('load').hidden);
  await j.pg.evaluate(() => { window.__sylveTest.horloge = false; });
  l.push(...defauts(await j.etat()).map(x => 'après quelques pas d’horloge, ' + x));
  const mise = await j.pg.evaluate(() => localStorage.getItem('sylve-save-corrupt'));
  if (corrompue && mise !== brut) l.push('la sauvegarde illisible n’a pas été mise de côté sous « sylve-save-corrupt »');
  if (!corrompue && mise !== null) l.push('la sauvegarde a été jugée illisible et mise de côté');
  l.push(...defauts(await j.allerRetour()).map(x => 'après un enregistrement et un rechargement, ' + x));
  conclure('défaut(s) dans l’état', l);
  j.sansErreur();
  return 'état sain au chargement, après quelques pas d’horloge et après un rechargement';
});

// Cas 4 ter : un temps du domaine énorme (sauvegarde abîmée ou retouchée) figeait la page à chaque ouverture, dès que le hameau était accueilli.
// La partie doit s'ouvrir, l'horloge du jeu tourner, et le temps du domaine revenir sous son plafond.
const domaineEnorme = h => avec(JSON.stringify({ v: 3, t: T0 - 7200000, seve: 1500, total: 2500, time: 400, bought: { [C.plantes[0].id]: 4 }, agr: { t: 900, cyc: 400, accueil: 1, h, h0: 0 } }), true, async j => {
  const l = defauts(await j.etat()).map(x => 'au chargement, ' + x);
  const a = await j.pg.evaluate(() => ({ h: G.agr.h, accueil: G.agr.accueil, max: AGR.hMax, seve: G.seve, pas: agrSousPas(G.agr.h, 7200).length }));
  if (a.accueil !== 1) l.push('agr.accueil : le hameau accueilli devait le rester, obtenu ' + a.accueil);
  if (!(a.h >= 0 && a.h <= a.max)) l.push(`agr.h : attendu un temps du domaine de 0 à ${a.max}, obtenu ${a.h}`);
  if (!(a.seve >= 1500)) l.push('la partie n’a pas été reprise (sève ' + a.seve + ')');
  if (!(a.pas > 0 && a.pas <= 17)) l.push('agrSousPas : 16 ou 17 sous-pas attendus pour deux heures de domaine, obtenu ' + a.pas);
  const t0 = await j.pg.evaluate(() => { window.__sylveTest.horloge = true; return G.time; });
  await j.pg.waitForFunction(t => !(G.time <= t + .5), t0);
  await j.pg.evaluate(() => { window.__sylveTest.horloge = false; });
  const b = await j.pg.evaluate(() => ({ h: G.agr.h, max: AGR.hMax, mise: localStorage.getItem('sylve-save-corrupt') }));
  if (!(b.h >= a.h && b.h <= b.max)) l.push(`agr.h après quelques pas d’horloge : attendu de ${a.h} à ${b.max}, obtenu ${b.h}`);
  if (b.mise !== null) l.push('la sauvegarde a été jugée illisible et mise de côté');
  l.push(...defauts(await j.allerRetour()).map(x => 'après un enregistrement et un rechargement, ' + x));
  conclure('défaut(s) avec un temps du domaine énorme', l);
  j.sansErreur();
  return `partie ouverte, horloge en marche, temps du domaine ramené à ${a.h}`;
});

// Cas 4 quater : une sauvegarde écrite par une version plus récente du jeu (retour à un ancien code, onglet resté ouvert pendant une mise à jour).
// Elle est chargée, pas mise de côté ; ses champs inconnus du premier niveau et de agr sont gardés tels quels dans G.plus, réécrits à
// l'enregistrement et relus au chargement suivant ; un code qui connaît la version du bagage le remet à sa place.
const versionRecente = () => {
  const futur = { hameau: { habitants: 12, maisons: [1, 2, 3] }, autre: 'x' }, futurAgr = { eau: { mare: .25 }, lot: 4 };
  const brut = JSON.stringify(Object.assign({ v: C.version + 4, t: T0, seve: 1500, total: 2500, time: 400, bought: { [C.plantes[0].id]: 4 }, agr: Object.assign({ t: 900, cyc: 400, accueil: 1, h: 5000.5, h0: 0 }, futurAgr) }, futur));
  return avec(brut, true, async j => {
    const l = defauts(await j.etat()).map(x => 'au chargement, ' + x), attendu = { v: C.version + 4, haut: futur, agr: futurAgr };
    const voir = async quand => {
      const e = await j.pg.evaluate(() => ({ plus: G.plus, seve: G.seve, h: G.agr.h, accueil: G.agr.accueil, mise: localStorage.getItem('sylve-save-corrupt') }));
      if (!O.egal(e.plus, attendu)) l.push(`${quand}, plus : attendu ${JSON.stringify(attendu)}, obtenu ${JSON.stringify(e.plus)}`);
      if (!(e.seve >= 1500) || e.h !== 5000.5 || e.accueil !== 1) l.push(`${quand}, les champs connus n’ont pas été repris (sève ${e.seve}, agr.h ${e.h}, agr.accueil ${e.accueil})`);
      if (e.mise !== null) l.push(quand + ', la sauvegarde a été jugée illisible et mise de côté');
    };
    await voir('au chargement');
    await j.allerRetour(); await voir('après un enregistrement et un rechargement');
    const ecrit = JSON.parse(await j.pg.evaluate(() => window.__sylveTest.brut()));
    if (ecrit.v !== C.version || !O.egal(ecrit.plus, attendu)) l.push(`sauvegarde réécrite : attendu v = ${C.version} et le bagage dans « plus », obtenu v = ${ecrit.v}, plus = ${JSON.stringify(ecrit.plus)}`);
    // le code qui connaît la version du bagage remet les champs à leur place, sans remplacer un champ présent
    const d = await j.pg.evaluate(v => ({
      remis: saveDeballe({ v, seve: 7, agr: { t: 1 }, plus: { v, haut: { seve: 5, zz: 1 }, agr: { t: 9, yy: 2 } } }),
      garde: saveDeballe({ v, seve: 7, plus: { v: v + 1, haut: { zz: 1 }, agr: {} } }),
      trop: migrate({ v: v + 1, seve: 9, gros: 'x'.repeat(SAVE_PLUS_MAX + 10) }),
      abime: [migrate({ v, plus: 'texte' }).plus, migrate({ v, plus: { v: 'a' } }).plus, migrate({ v: v + 1, plus: { v: v + 2, haut: [1], agr: 3 }, neuf: 1 }).plus]
    }), C.version);
    if (!O.egal(d.remis, { v: C.version, seve: 7, zz: 1, agr: { t: 1, yy: 2 } })) l.push('saveDeballe : bagage d’une version connue mal remis en place : ' + JSON.stringify(d.remis));
    if (!d.garde.plus || d.garde.zz !== undefined) l.push('saveDeballe : un bagage d’une version encore inconnue ne doit pas être déballé');
    if (!d.trop || d.trop.seve !== 9 || d.trop.plus !== null) l.push('un bagage trop lourd doit être abandonné sans empêcher le chargement : ' + JSON.stringify(d.trop && d.trop.plus).slice(0, 80));
    if (d.abime[0] !== null || d.abime[1] !== null || !O.egal(d.abime[2], { v: C.version + 2, haut: { neuf: 1 }, agr: {} })) l.push('bagage abîmé mal traité : ' + JSON.stringify(d.abime));
    conclure('défaut(s) avec une sauvegarde d’une version plus récente', l);
    j.sansErreur();
    return 'partie reprise, champs inconnus gardés tels quels (premier niveau et agr), réécrits et relus';
  });
};

// Cas 4 quinquies : la règle de docs/conception.md pour le passage à la version 4. Une partie en version 3 se lit telle quelle (pas de domaine) ;
// une partie en version 4 relue par le code de la version 3 y laisse son domaine dans le bagage « plus », et la version 4 le retrouve intact.
const versionQuatre = () => { const p4 = partieAvancee(C, false), dom = p4.agr.dom; return avec(JSON.stringify((() => { const s = O.copie(p4); delete s.agr.dom; return Object.assign(s, { v: 3, agr: Object.assign(s.agr, { h: 4400.5 }), plus: { v: 4, haut: {}, agr: { dom } } }); })()), true, async j => {
  const l = [], e = await j.etat(); if (C.version !== (FO ? 7 : V2 ? 6 : 5)) l.push('SAVE_V : ' + (FO ? 7 : V2 ? 6 : 5) + ' attendu, ' + C.version + ' trouvé (adapter ce cas)');
  const vu = O.copie(e.agr.dom); if (FO) { if (!vu.fo) l.push('agr.dom.fo : foncier neuf attendu'); delete vu.fo; } if (!O.egal(vu, dom)) l.push('agr.dom : le domaine laissé dans le bagage par la version 3 devait revenir intact, obtenu ' + dire(e.agr.dom)); if (e.plus !== null) l.push('plus : le bagage de la version 4 devait être déballé, obtenu ' + dire(e.plus));
  if (e.agr.h !== 4400.5) l.push('agr.h : le temps joué sous la version 3 devait être gardé, obtenu ' + e.agr.h);
  const d = await j.pg.evaluate(() => { const v3 = migrate({ v: 3, seve: 5, runs: 2, unl: ['friche', 'prairie'], agr: { t: 10, accueil: 0, h: 0, h0: 0 } }), sans = migrate({ v: 3, agr: { t: 10, accueil: 1, h: 900, h0: 0 } }); return { dom: v3.agr.dom, seve: v3.seve, unl: v3.unl.length, niv: sans.agr.dom && sans.agr.dom.niv, taille: JSON.stringify({ v: 4, haut: {}, agr: { dom: G.agr.dom } }).length, max: SAVE_PLUS_MAX }; });
  if (d.dom !== null || d.seve !== 5 || d.unl !== 2) l.push('partie en version 3 : lue telle quelle, sans domaine ; obtenu ' + JSON.stringify(d)); if (d.niv !== 1) l.push('hameau accueilli sans domaine : un domaine neuf était attendu, obtenu ' + d.niv);
  if (d.taille > d.max) l.push(`le domaine (${d.taille} caractères) ne tient pas dans le bagage d’un ancien code (${d.max})`);
  conclure('défaut(s) au passage de la version 3 à la version 4', l); j.sansErreur(); return `partie en version 3 lue sans domaine, domaine retrouvé intact après un passage par la version 3 (${d.taille} caractères sur ${d.max})`;
}); };

// Cas 4 sexies : version 5 (animaux mythiques et idées). Une partie en version 4 se lit sans rien ; une partie en version 5 relue par le code de la version 4
// y laisse « mythes » dans le bagage, et la version 5 le retrouve intact. Un contenu abîmé ne passe pas.
const versionCinq = () => { const p = partieAvancee(C, false), my = p.mythes, ac = p.agr.acc; delete p.mythes; delete p.agr.acc; p.agr.dom.terres.mare = { met: 'mare-trad', cr: 1, dep: 1200.5, cur: 0, cp: 0 }; return avec(JSON.stringify(Object.assign(p, { v: 4, plus: { v: 5, haut: { mythes: my }, agr: { acc: ac } } })), true, async j => {
  const l = [], e = await j.etat();
  if (!O.egal(e.mythes, my)) l.push('mythes : laissé dans le bagage par la version 4, il devait revenir intact, obtenu ' + dire(e.mythes)); if (e.plus !== null) l.push('plus : le bagage de la version 5 devait être déballé, obtenu ' + dire(e.plus));
  if (!O.egal(e.agr.acc, ac)) l.push('agr.acc : laissé dans le bagage par la version 4, il devait revenir intact, obtenu ' + dire(e.agr.acc));
  const t = await j.pg.evaluate(() => { const s = migrate({ v: 5, agr: { t: 10, accueil: 1, h: 900, h0: 0, dom: { terres: { friche: { met: 'friche-trad', cr: 1 } } }, acc: { on: 1, fa: ['mesurer'], av: { friche: { met: 'friche-trad', cr: 1, ja: 1 } } } } }).agr, bad = migrate({ v: 5, agr: { accueil: 1, h: 900, acc: { on: 9, pal: 'x', el: -3, fa: ['sortir', 'zz', 4], av: [1] } } }).agr; return { met: s.dom.terres.friche.met, av: s.acc.av.friche, bad: bad.acc, nul: migrate({ v: 5, agr: { acc: 'x' } }).agr.acc, att: migrate({ v: 5, agr: { acc: { on: 0 } } }).agr.acc.on }; });
  if (t.met !== 'friche-int' || !O.egal(t.av, { met: 'friche-trad', cr: 1, ja: 1 }) || t.bad.on !== 1 || t.bad.el !== 0 || t.bad.fa.length || t.nul !== null || t.att !== 0) l.push('agr.acc mal relu : ' + JSON.stringify(t));
  const d = await j.pg.evaluate(() => { const tout = {}; for (const id in IDEES_ECO.idees) tout[id] = { on: 1, t: 98765432.123 }; const v = {}; MYTHE_IDS.forEach(id => { v[id] = 9999; });
    const plein = migrate({ v: 5, mythes: { vus: v, att: 'gaia', idees: tout } }).mythes;
    return { v4: migrate({ v: 4, seve: 5 }).mythes, abime: migrate({ v: 5, mythes: { vus: { gevaudan: -1, inconnu: 3, dodo: 'x' }, att: 'machaon', idees: { entraide: 'oui', constructor: { on: 1 }, usage: { on: 7, t: -2 } } } }).mythes, texte: migrate({ v: 5, mythes: 'x' }).mythes,
      actives: Object.keys(IDEES_ECO.arbres).map(a => window.SYLVE_ECO.ideesActives(plein.idees, a).length), max: IDEES_ECO.max, taille: JSON.stringify(plein).length, bagage: SAVE_PLUS_MAX }; });
  if (!O.egal(d.v4, NEUVE.mythes) || !O.egal(d.texte, NEUVE.mythes)) l.push('version 4, ou contenu illisible : rien vu et rien étudié attendu, obtenu ' + JSON.stringify([d.v4, d.texte]));
  if (!O.egal(d.abime, { vus: {}, att: null, piste: null, q: {}, idees: { usage: { on: 0, t: 0 } } })) l.push('mythes abîmé mal remis en forme : ' + JSON.stringify(d.abime));
  if (d.actives.some(n => n !== d.max)) l.push('pas plus de ' + d.max + ' idées appliquées par arbre, obtenu ' + d.actives); if (d.taille > d.bagage / 2) l.push(`mythes (${d.taille} caractères) prend trop de place dans le bagage (${d.bagage})`);
  conclure('défaut(s) au passage de la version 4 à la version 5', l); j.sansErreur(); return `mythes retrouvé intact après un passage par la version 4 (${d.taille} caractères au plus)`;
}); };

// Cas 5 : la plus grosse sauvegarde plausible tient sous la limite du serveur. Sans 3D : la taille n'en dépend pas, et la page n'a pas à planter des milliers de pieds.
const taille = () => avec(partieAvancee(C, false), true, async j => {
  const c = await j.pg.evaluate(() => window.__sylveTest.complete());
  await j.pg.evaluate(b => window.__sylveTest.remplacer(b), c.brut); await j.recharger();
  const e = await j.allerRetour(), n = await j.pg.evaluate(() => window.__sylveTest.octets());
  // la partie relue doit être aussi complète que celle fabriquée, sinon la mesure ne vaut rien
  const l = [], compte = (ch, attendu) => { const v = O.lire(e, ch).v, k = Array.isArray(v) ? v.length : Object.keys(v || {}).length; if (k !== attendu) l.push(`${ch} : ${attendu} entrées attendues dans la partie complète, ${k} relues`); };
  compte('unl', c.milieux); compte('bought', c.plantes); compte('gifts', c.plantes); compte('enc.seen', c.animaux); compte('nodes', C.savoirs.length); compte('read', c.milieux + c.plantes + c.animaux);
  if (n > TAILLE_MAX) l.push(`sauvegarde de ${n} octets : au-dessus de la marge de ${TAILLE_MAX} octets (le serveur refuse au-delà de ${TAILLE_SERVEUR})`);
  conclure('défaut(s) sur la taille', l);
  j.sansErreur();
  return `${n} octets, pour une marge fixée à ${TAILLE_MAX} et une limite du serveur à ${TAILLE_SERVEUR}`;
});

(async () => {
  let rate = 0;
  const cas = async (nom, f) => {
    if (SEULS && NEUVE && !SEULS.test(nom)) return;
    const d = Date.now();
    try { const r = await f(); console.log(`réussi : ${nom} (${r}, ${((Date.now() - d) / 1000).toFixed(1)} s)`); }
    catch (e) { rate++; console.error(`ÉCHEC  : ${nom} : ${e.message}` + (e.lignes ? e.lignes.slice(0, 40).map(x => '\n    ' + x).join('') + (e.lignes.length > 40 ? `\n    … et ${e.lignes.length - 40} autre(s)` : '') : '')); }
  };
  try {
    await new Promise(f => serveur.listen(+process.env.PORT || 0, f));
    url = 'http://localhost:' + serveur.address().port;
    nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    // Partie neuve : donne les catalogues et les valeurs par défaut. Sans elle, aucun autre cas n'a de sens.
    await cas('partie neuve, lecture des valeurs par défaut', () => avec(null, true, async j => { C = await j.pg.evaluate(() => window.__sylveTest.catalogue()); NEUVE = await j.etat(); const l = defauts(NEUVE); conclure('défaut(s) dans une partie neuve', l); j.sansErreur(); return O.feuilles(NEUVE).length + ' champs'; }));
    if (!NEUVE) throw new Error('le jeu ne démarre pas : les autres cas ne peuvent pas être joués');
    const t = T0 - 7200000; // anciennes sauvegardes : deux heures d'absence, pour passer aussi par les gains hors ligne
    await cas('aller-retour simple', () => allerRetourSimple(false));
    await cas('sentinelle sur chaque champ', sentinelle);
    await cas('aller-retour par le Renouveau', renouveau);
    await cas('ancienne sauvegarde à champs manquants', () => ancienne(JSON.stringify({ v: 1, t, seve: 1500, total: 2500, bought: { [C.plantes[0].id]: 4 } }), true));
    await cas('ancienne sauvegarde, forme de tests/navigateur.js', () => ancienne(JSON.stringify({ v: 3, t, seve: 9e6, rec: 3e6, emerv: 500, total: 4e8, time: 100, bought: { trefle: 20, sauge: 15, roseau: 9 }, unl: ['friche', 'prairie', 'mare'], seen: [], humus: 3, humusAll: 3, runs: 1, nodes: [], mode: 'paisible' }), true));
    await cas('sauvegarde vide', () => ancienne('{}', true));
    await cas('sauvegarde corrompue', () => ancienne('{"v":3,"seve":12,"bought":{"tref', true, true));
    await cas('sauvegarde aux valeurs aberrantes', aberrante);
    await cas('temps du domaine énorme (1e300), hameau accueilli', () => domaineEnorme(1e300));
    await cas('temps du domaine énorme (5e18), hameau accueilli', () => domaineEnorme(5e18));
    await cas('sauvegarde d’une version plus récente', versionRecente);
    await cas('versions 3 et 4 : lecture, et retour par le code de la version 3', versionQuatre);
    await cas('versions 4 et 5 : animaux mythiques et idées', versionCinq);
    await cas('taille de la sauvegarde d’une partie complète', taille);
    await cas('aller-retour simple, sans 3D', () => allerRetourSimple(true));
  } catch (e) { rate++; console.error('ÉCHEC  : ' + e.message); }
  finally {
    // navigateur et serveur fermés dans tous les cas
    if (nav) await nav.close().catch(() => {});
    await new Promise(f => serveur.close(f));
  }
  process.exit(rate ? 1 : 0);
})();
