// Sylve, moteur 3D : le noyau.
// Outils et uniformes partagés par tous les modules du moteur (window.SylveGfx). À charger en premier.
// three.js r128 (UMD), script classique, aucune ressource externe.
(function () {
  'use strict';
  const T = window.THREE;
  const G = window.SylveGfx = window.SylveGfx || {};
  if (!T) return;
  G.T = T;

  // ---------- préférences ----------
  const PARAMS = new URLSearchParams(location.search);
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const rmForce = PARAMS.get('rm') === '1';
  let RM = mq.matches || rmForce;
  const ecouteursRM = [];
  if (mq.addEventListener) mq.addEventListener('change', e => { RM = e.matches || rmForce; ecouteursRM.forEach(f => f(RM)); });
  Object.defineProperty(G, 'RM', { get: () => RM, configurable: true });
  G.surRM = f => ecouteursRM.push(f);
  G.params = PARAMS;

  // ---------- uniformes partagés par les trois lots ----------
  const u = G.u = G.u || {};
  const uni = (k, v) => { if (!u[k]) u[k] = { value: v }; };
  uni('uTemps', 0); uni('uVent', new T.Vector2(1, .35)); uni('uSoleilDir', new T.Vector3(-.55, .5, .45).normalize());
  uni('uSoleilCouleur', new T.Color(1, .82, .6)); uni('uNuit', 0);
  uni('uSoleilVue', new T.Vector3(0, 1, 0));
  // uSoleilCouleur porte l'intensité du soleil (la flore l'attend ainsi) ; uSoleilTeinte est la même couleur ramenée entre 0 et 1 (effets)
  uni('uSoleilTeinte', new T.Color(1, .82, .6)); // direction du soleil dans le repère de la caméra (translucidité)

  // saison (poids de printemps, été, automne, hiver), vague de lumière (x, z, avancée 0..1, force) et sa couleur, pluie
  uni('uSaison', new T.Vector4(1, 0, 0, 0)); uni('uOnde', new T.Vector4(0, 0, 1, 0)); uni('uOndeC', new T.Color(1, .8, .4)); uni('uPluie', 0);

  // ---------- outils ----------
  function RNG(s) { let a = s >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  function h2(ix, iz) { let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
  function bruit(x, z) { const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); return lerp(lerp(h2(ix, iz), h2(ix + 1, iz), fx), lerp(h2(ix, iz + 1), h2(ix + 1, iz + 1), fx), fz); }
  function fbm2(x, z, o) { let a = .5, s = 0, n = 0; for (let i = 0; i < (o || 4); i++) { s += a * bruit(x, z); n += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; a *= .5; } return s / n; }
  // bruit ondulé de l'ancien moteur : il fixe le relief, on le garde tel quel
  const n2 = (x, z) => Math.sin(x * .7 + Math.sin(z * .5) * 1.3) * .5 + Math.sin(z * .9 + x * .3) * .35 + Math.sin((x + z) * 1.7) * .12;
  const CC = {};
  function C(hex) { if (CC[hex]) return CC[hex]; const c = new T.Color(hex).convertSRGBToLinear(); return (CC[hex] = [c.r, c.g, c.b]); }
  const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mulC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
  const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // canvas -> texture ; srgb = false pour des données (relief)
  const peinte = (c, srgb) => { const t = new T.CanvasTexture(c); if (srgb !== false) t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  // Variante de shader : pose ou retire un « #define » sur un matériau, qui n'est recompilé que si la valeur change.
  // Sert à l'usure des milieux : sans le define, le shader est mot pour mot celui d'un milieu en bon état (rien n'est payé, image identique).
  function variante(m, nom, oui) {
    if (!m) return; const d = m.defines || (m.defines = {});
    if ((nom in d) === !!oui) return;
    if (oui) d[nom] = 1; else delete d[nom];
    m.needsUpdate = true;
  }
  G.outils = {
    variante, RNG, clamp, lisse, lerp, h2, h3, bruit, fbm2, n2, C, mixC, mulC, toile, peinte,
    lin: h => new T.Color(h).convertSRGBToLinear(),
    easeIO: t => t < .5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2,
    easeOut: t => 1 - (1 - t) ** 3,
    easeBack: t => { const c = 1.9; return 1 + (c + 1) * ((t - 1) ** 3) + c * ((t - 1) ** 2); }
  };

  // ---------- GLSL commun ----------
  G.GLSL = {
    BRUIT: `
    float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x), f.y); }
    float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }
    float fbm3(vec2 p){ float a=.5, s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }`
  };
})();
