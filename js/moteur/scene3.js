// Sylve, moteur 3D, lot 1 : les scènes et la façade window.SylveScene.
// Un « monde » = l'île complète ('ile') ou la scène d'un milieu ('mare', 'foret'…).
// Ce fichier assemble le terrain, l'eau, la flore (window.SylveFlore), la faune (window.SylveFaune)
// et les effets (window.SylveEffets), gère la caméra, la sélection et la qualité automatique.
// Même interface que l'ancien moteur, que celui-ci a remplacé.
(function () {
  'use strict';
  const T = window.THREE, D = window.SYLVE, G = window.SylveGfx;
  if (!T || !D || !G || !G.creerRendu) return;
  const { RNG, clamp, lisse, lerp, fbm2, easeIO, easeOut, easeBack } = G.outils, u = G.u;
  const WATER_Y = G.WATER_Y, CENTERS = G.CENTERS;
  const BIO = {}, BIOMES = {};
  D.biomes.forEach(b => { BIOMES[b.id] = 1; });
  D.plantes.concat(D.animaux).forEach(o => { BIO[o.id] = o.biome; });

  // ---------- état ----------
  let rendu, renderer, scene, camera, controls, ciel, cb = {};
  const worlds = {}, extra = {};
  let R = null;
  let flight = null, dernGeste = -9, night = false, insetPx = 0, insetCur = 0;
  let brume0 = 0, frameN = 0, lastHit = 0, veiled = false, quality = 2, qFixe = false, perfT = 0, perfN = 0, perfS = 0, besoin = 6, temps = 0;
  const homeDir = new T.Vector3(.5, .62, .78).normalize();
  const demande = n => { besoin = Math.max(besoin, n || 3); };

  // ---------- lots 2 et 3 : interfaces du contrat, avec remplaçants si un lot manque ou échoue ----------
  let Flore = null, Faune = null, Effets = null, floreS = null, fauneS = null, effetsS = null;
  const avert = (quoi, e) => { if (window.console) console.warn('Sylve : ' + quoi + ' indisponible, remplaçant utilisé.', e || ''); };
  const secFlore = () => floreS || (floreS = G.remplacants.flore(), floreS.init(T, { qualite: quality }), floreS);
  const secFaune = () => fauneS || (fauneS = G.remplacants.faune(), fauneS.init(T, { qualite: quality }), fauneS);
  const secEffets = () => effetsS || (effetsS = G.remplacants.effets(), effetsS.init(T, { qualite: quality }), effetsS);
  // Les effets du lot 3 attendent une couleur de soleil entre 0 et 1, la flore du lot 2 une couleur qui porte l'intensité.
  // Les effets lisent l'uniforme à leur création : on leur présente la teinte pendant cet appel seulement.
  function avecTeinte(f) { const c = u.uSoleilCouleur; u.uSoleilCouleur = u.uSoleilTeinte; try { return f(); } finally { u.uSoleilCouleur = c; } }
  function brancher() {
    const essai = (nom, o, ok, sec) => { if (!o || !ok(o)) return sec(); try { if (o.init) o.init(T, { qualite: quality, mouvementReduit: G.params.get('rm') === '1' }); return o; } catch (e) { avert(nom, e); return sec(); } };
    Flore = essai('la flore', window.SylveFlore, o => o.geometrie && o.materiau && o.especes, secFlore);
    Faune = essai('la faune', window.SylveFaune, o => o.creer, secFaune);
    Effets = avecTeinte(() => essai('les effets', window.SylveEffets, o => o.chantier || o.orogenese || o.ambiance, secEffets));
  }
  // appelle un effet du lot 3 ; en cas d'absence ou d'erreur, celui du remplaçant
  function fx(nom, a, b) {
    if (Effets[nom]) { try { const r = avecTeinte(() => Effets[nom](a, b)); if (r && r.objet) return r; } catch (e) { avert('effet « ' + nom + ' »', e); } }
    return secEffets()[nom](a, b);
  }
  // Tout ce qu'il faut pour instancier une espèce : fiche, géométries des deux niveaux de détail, matériaux.
  const FL = {}, HL = new Map();
  function surligne(m, force) { // copie d'un matériau, éclairée de l'intérieur (survol et mise en évidence)
    const k = m.uuid + '|' + force; if (HL.has(k)) return HL.get(k);
    let h = m;
    try {
      h = m.clone(); h.onBeforeCompile = m.onBeforeCompile;
      if (m.customProgramCacheKey !== T.Material.prototype.customProgramCacheKey) h.customProgramCacheKey = m.customProgramCacheKey;
      if (h.emissive) { h.emissive = new T.Color(1, .8, .42); h.emissiveIntensity = force; }
      if (h.color && force > .3) h.color = h.color.clone().multiplyScalar(1.25);
      h.userData = { force };
    } catch (e) { h = m; }
    HL.set(k, h); return h;
  }
  function floreDe(id) {
    if (FL[id]) return FL[id];
    const lire = F => {
      const def = F.especes[id]; if (!def) throw new Error('espèce inconnue : ' + id);
      const g = [F.geometrie(id, 0), F.geometrie(id, 1)], mat = F.materiau(id);
      if (!g[0] || !g[1] || !mat || !g[0].attributes.position) throw new Error('modèle incomplet : ' + id);
      g.forEach(x => { if (!x.boundingSphere) x.computeBoundingSphere(); });
      let ombre = null;
      if (F.materiauOmbre) { try { ombre = F.materiauOmbre(id); } catch (e) { ombre = null; } }
      if (!ombre && mat.map && mat.alphaTest > 0) ombre = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: mat.map, alphaTest: mat.alphaTest, side: T.DoubleSide });
      const tri = x => (x.index ? x.index.count : x.attributes.position.count) / 3;
      const D = Object.assign({ type: 'herbe', hauteur: .4, emprise: .2, rayonClic: .25 }, def);
      if (F.fonte && (D.type === 'arbre' || D.type === 'arbuste')) g.push(F.geometrie(id, 2)); // troisième niveau, très léger ; la flore de secours n'en a pas
      return { def: D, g, mat, ombre, tris: g.map(tri), matHL: surligne(mat, .55), matGlow: surligne(mat, .28) };
    };
    try { FL[id] = lire(Flore); } catch (e) { avert('plante « ' + id + ' »', e); FL[id] = lire(secFlore()); }
    varianteDe(FL[id]); culturesDe(FL[id]); // une espèce qui arrive pendant qu'un milieu est usé prend la variante en cours
    return FL[id];
  }
  let HB = null;
  function herbeDeFond() {
    if (HB) return HB;
    const lire = F => { const a = F.herbe(0), b = F.herbe(1); if (!a || !b || !a.geometrie || !b.geometrie) throw new Error('herbe'); const tri = x => (x.index ? x.index.count : x.attributes.position.count) / 3; return { g: [a.geometrie, b.geometrie], mat: [a.materiau, b.materiau], tris: [tri(a.geometrie), tri(b.geometrie)], F }; };
    try { HB = lire(Flore); } catch (e) { avert("l'herbe de fond", e); HB = lire(secFlore()); }
    HB.de = b => [0, 1].map(l => HB.F.herbe(l, b).geometrie); // la touffe d'un milieu : mêmes sommets, sa propre ligne de saison (saisons.js)
    return HB;
  }
  function teinteSol(b) { try { const c = HB.F.solTeinte(b); if (c && c.isColor) return c; } catch (e) { /* remplaçant ci-dessous */ } return secFlore().solTeinte(b); }

  // ---------- monde courant : raccourcis ----------
  const locked = b => !!(R.bvis[b] && R.bvis[b].t < 1);
  const grow = (r, bt) => G.RM ? 1 : Math.max(0, easeBack(clamp((r.introT - bt) / .75, 0, 1)));
  // Pousse d'un pied : la hauteur part en premier, la largeur suit (x de 0 à 1).
  const pousseY = x => x >= 1 ? 1 : x <= 0 ? 0 : Math.max(0, easeBack(x)), pousseL = x => x >= 1 ? 1 : pousseY(clamp(x * 1.3 - .3, 0, 1));
  // Ouverture d'un milieu : la végétation gagne le terrain depuis le chantier, derrière le front du sol (rg = rang du pied, 0 au chantier, 1 au bord).
  const ouvre = (v, rg) => !v ? 1 : G.RM ? (v.t ? 1 : 0) : v.v >= 1 ? 1 : v.v <= 0 ? 0 : clamp(v.v * 1.9 - rg * .75 - .12, 0, 1);
  const visOf = (r, b) => { const v = r.bvis[b]; if (!v) return 1; return G.RM ? (v.t ? 1 : 0) : Math.max(0, easeBack(clamp(v.v, 0, 1))); };
  // achats groupés : les pieds lèvent l'un après l'autre
  const birth = (r, d) => r.building ? 1.1 + d * .045 : (r.dernNaiss = Math.max(r.introT, Math.min((r.dernNaiss || 0) + .07, r.introT + .9)));

  // ---------- usure des milieux : l'état d'un milieu (bon, moyen, médiocre, mauvais) montré sans un triangle de plus ----------
  // USURE[milieu] : la cible demandée par le jeu, gardée par le moteur pour tous les mondes (un milieu visité est reconstruit à chaque visite).
  // r.us[milieu] : les valeurs du moment dans un monde ; elles rejoignent la cible en 1,5 s, puis plus rien ne bouge.
  // Le sol est repeint par paliers de 1/16 (terrain.usure), l'herbe et les plantes par paliers de 1/24 ; l'eau suit en continu (deux uniformes).
  const USURE = {}, US_CLES = ['sol', 'veg', 'vert', 'trouble'], US_DUREE = 1.5, US_EAU = { mare: 'mare', ripisylve: 'riviere', tourbiere: 'tourbe' };
  const plageUs = (x, z) => G.terrain.plage(x, z);
  // usure locale : les plages gagnent de proche en proche, comme sur le sol
  const usLocale = G.terrain.usLocale;
  // usure locale d'un pied, telle que majEspece l'a posée (0 si le milieu va bien) : la copie surlignée au survol la reprend
  const usurePied = (r, s, it) => { const U = r.us[s.bio]; return U && U.vq > 0 && it.pl >= 0 ? usLocale(U.vq, it.pl) : 0; };
  // Ligneux : la variante « USURE » de leurs matériaux (flore.js) n'est active que tant qu'un milieu au moins porte une végétation usée,
  // dans le monde r ou dans un autre ; sinon leurs shaders sont exactement ceux d'avant. Appelée quand un palier de végétation change.
  let floreUsee = false;
  const US_LIGNEUX = { bocage: 1, foret: 1, ripisylve: 1, montagne: 1 }; // les milieux qui portent des arbres ou des arbustes
  function varianteFlore(r, amorce) { // amorce : la variante est posée avant que l'usure ne commence
    let use = !!amorce;
    for (const b in US_LIGNEUX) if (r.us[b] && r.us[b].vq > 0) use = true;
    for (const k in worlds) { const us = worlds[k].us; for (const b in US_LIGNEUX) if (us[b] && us[b].vq > 0) use = true; }
    if (use === floreUsee) return; floreUsee = use;
    for (const id in FL) varianteDe(FL[id]);
  }
  function varianteDe(F) { // le matériau, ses deux copies surlignées et celui des ombres ; la flore de secours n'a pas de variante
    if (!F.mat.userData || !F.mat.userData.usure) return;
    for (const m of [F.mat, F.matHL, F.matGlow, F.ombre]) G.outils.variante(m, 'USURE', floreUsee);
  }
  function poseUsure(r, b) {
    const U = r.us[b]; if (!U) return;
    if (r.terrain.usure(b, U.sol)) demande();
    const vq = Math.round(U.veg * 24) / 24, sq = Math.round(U.sol * 24) / 24;
    if (vq !== U.vq || sq !== U.sq) {
      const plantes = vq !== U.vq; if (plantes && G.saisons) G.saisons.usure(D.plantes.filter(q => q.biome === b).map(q => q.id).concat('herbe:' + b), vq); U.vq = vq; U.sq = sq; if (r.herbes[b]) r.herbes[b].sale = true;
      if (plantes) varianteFlore(r);
      if (plantes) for (let i = 0; i < r.liste.length; i++) { const s = r.liste[i]; if (s.kind === 'plante' && s.bio === b) s.sale = true; }
    }
    if (US_EAU[b]) r.eau.usure(US_EAU[b], U.vert, U.trouble);
    if (b === 'marais' && r.decor && r.decor.usure) r.decor.usure(U.vert, U.trouble);
  }
  // Changer de variante fait compiler des programmes (six dans la même image pour la ripisylve : un à-coup possible sur téléphone). Une
  // variante posée à l'usure 0 ne change pas l'image : on les pose donc une à une, toutes les US_PAUSE images, avant que la transition ne
  // commence. Rien n'est compilé d'avance au chargement. Une fois compilés, les programmes restent : revenir ou rebasculer ne coûte plus rien.
  const US_PAUSE = 3, US_ETAPES = 4;
  function amorcer(r) { // vrai quand toutes les variantes utiles aux cibles demandées sont en place
    if (r.usEtape >= US_ETAPES) return true;
    if (r.usAttente-- > 0) return false;
    let veg = false, sol = false; for (const b in r.us) { const c = USURE[b]; if (c && c.veg > 0 && US_LIGNEUX[b]) veg = true; if (c && c.sol > 0) sol = true; }
    const e = r.usEtape++; r.usAttente = US_PAUSE - 1;
    if (e === 0) { if (veg) amorceFlore(true); }
    else if (e === 1) {
      for (const b in r.us) {
        const c = USURE[b]; if (!c || !(c.vert > 0 || c.trouble > 0)) continue;
        if (US_EAU[b]) r.eau.variante(US_EAU[b], true);
        if (b === 'marais' && r.decor && r.decor.variante) r.decor.variante(true);
      }
    }
    else if (e === 2) { if (sol) r.terrain.variante(true); }
    else if (veg) varianteFlore(r, true); // les ombres en dernier : leur passe ne tourne qu'une image sur deux ou quatre
    return false;
  }
  function amorceFlore(oui) { // les matériaux des ligneux, sans celui des ombres
    for (const id in FL) {
      const F = FL[id]; if (!F.mat.userData || !F.mat.userData.usure) continue;
      for (const m of [F.mat, F.matHL, F.matGlow]) G.outils.variante(m, 'USURE', oui || floreUsee);
    }
  }
  // fin d'une transition : chaque variante est gardée si l'état la demande encore, retirée sinon
  function rangerVariantes(r) {
    varianteFlore(r); amorceFlore(false); r.terrain.variante();
    for (const b in US_EAU) r.eau.variante(US_EAU[b]);
    if (r.decor && r.decor.variante) r.decor.variante();
  }
  // à la création d'un monde : chaque milieu prend tout de suite l'état mémorisé
  function semerUsure(r) {
    r.us = {}; r.usSale = false;
    for (const b in r.bvis) if (r.geo.ile || b === r.mode) { const c = USURE[b], U = r.us[b] = { sol: 0, veg: 0, vert: 0, trouble: 0, vq: 0, sq: 0 }; if (c) { for (const k of US_CLES) U[k] = c[k]; poseUsure(r, b); } }
  }
  // transition : vrai UNIQUEMENT tant qu'une valeur n'a pas rejoint sa cible
  function majUsure(r, dt) {
    if (!r.usSale) return false;
    if (!amorcer(r)) return true;
    let bouge = false; const pas = G.RM ? 9 : dt / US_DUREE;
    for (const b in r.us) {
      const U = r.us[b], c = USURE[b]; let ici = false;
      for (let i = 0; i < 4; i++) { const k = US_CLES[i], cible = c ? c[k] : 0, d = cible - U[k]; if (d !== 0) { U[k] = Math.abs(d) <= pas ? cible : U[k] + Math.sign(d) * pas; ici = true; } }
      if (ici) { poseUsure(r, b); bouge = true; }
    }
    if (!bouge) { r.usSale = false; rangerVariantes(r); }
    return bouge;
  }
  function definirUsure(b, etat) {
    if (!BIOMES[b]) return false;
    const e = etat || {}, n01 = v => { v = +v; return v > 0 ? Math.min(1, v) : 0; }, c = USURE[b] || (USURE[b] = { sol: 0, veg: 0, vert: 0, trouble: 0 });
    let vert = 0, trouble = 0;
    if (e.eau != null && typeof e.eau === 'object') { vert = n01(e.eau.vert); trouble = n01(e.eau.trouble); }
    else { const x = n01(e.eau); vert = Math.min(1, x * 1.5); trouble = clamp(x * 3 - 2, 0, 1); } // un seul nombre : l'eau verdit d'abord (verte et opaque aux deux tiers), puis se trouble
    c.sol = n01(e.sol); c.veg = n01(e.vegetation); c.vert = vert; c.trouble = trouble;
    for (const k in worlds) {
      const r = worlds[k], U = r.us && r.us[b]; if (!U) continue;
      if (e.net || G.RM || r !== R) { for (const q of US_CLES) U[q] = c[q]; poseUsure(r, b); } // sans transition : demandé, « moins d'animations », ou monde qu'on ne voit pas
      else if (!r.usSale) { r.usSale = true; r.usEtape = r.usAttente = 0; }
    }
    demande(6); return true;
  }

  // ---------- pratiques agricoles : friche, prairie, mare (agraire.js) ----------
  // PRAT[milieu] : l'état demandé par le jeu, gardé pour tous les mondes, comme l'usure. r.agr n'existe que si un monde en montre une.
  const PRAT = {};
  function agraireDe(r) { if (!r.agr && G.agraire) { try { r.agr = G.agraire(r, { qualite: quality }); } catch (e) { avert('les pratiques agricoles', e); } } return r.agr; }
  // Bocage, forêt, ripisylve : même contrat, dans agraire-bois.js ; r.agb suit les mêmes règles que r.agr.
  let boisVu = false; // vrai dès la première pratique du bois : avant, rien n'est appelé
  const auBois = b => !!G.agraireBois && G.agraireBois.MILIEUX.indexOf(b) >= 0;
  function boisDe(r) { if (!r.agb && G.agraireBois) { boisVu = true; try { r.agb = G.agraireBois(r, { qualite: quality, flore: floreDe }); } catch (e) { avert('les pratiques du bois', e); } } return r.agb; }
  const pratiqueDe = (r, b) => auBois(b) ? boisDe(r) : agraireDe(r);
  function majBois(r, dt) {
    const a = r.agb, oui = !!a && a.actif(); if (!oui) { rendu.cultures(cultive); if (G.agraireBois) G.agraireBois.eteindre(r); if (a) { r.agb = null; a.liberer(); for (const s of r.liste) s.sale = true; for (const b in r.herbes) r.herbes[b].sale = true; demande(); } return false; }
    rendu.cultures(true); a.afficher(); const bouge = a.maj(dt, camL), q = a.sales();
    if (q) for (const b in q) { if (r.herbes[b]) r.herbes[b].sale = true; for (const s of r.liste) if (s.kind === 'plante' && s.bio === b) s.sale = true; }
    return bouge;
  }
  function definirPratique(b, etat) {
    if (!auBois(b)) if (!G.agraire || G.agraire.MILIEUX.indexOf(b) < 0) return false;
    if (etat) PRAT[b] = { methode: etat.methode, emprise: etat.emprise, saison: etat.saison, betail: etat.betail, amenagements: (etat.amenagements || []).slice() }; else delete PRAT[b]; compterCultures();
    for (const k in worlds) { const r = worlds[k]; if ((r.geo.ile || r.mode === b) && ((auBois(b) ? r.agb : r.agr) || etat || r.agrFile)) { if (r === R && !G.RM && !(etat && etat.net)) { const F = r.agrFile || (r.agrFile = []); if (F.indexOf(b) < 0) F.push(b); continue; } /* à vue : un milieu par image, voir filePratiques */ const a = pratiqueDe(r, b); if (a) a.definir(b, PRAT[b] || null, !!(etat && etat.net) || r !== R); } }
    demande(6); return true;
  }
  function semerPratiques(r) { for (const b in PRAT) if (r.geo.ile || r.mode === b) { const a = pratiqueDe(r, b); if (a) a.definir(b, PRAT[b], true); } }
  // Une pratique posée à vue coûte cher : relevé des milieux, texture repeinte, objets, et la première fois quatre familles de shaders à compiler.
  // Tout est étalé : les variantes d'abord, une toutes les US_PAUSE images (sans culture elles ne changent pas l'image), puis un milieu par image.
  const EAUX = ['tourbiere', 'marais', 'montagne']; // agraire-eau.js
  let amorceC = 0, amorceN = 0; // étape en cours (0 : aucune) et images d'attente
  function filePratiques(r) { // vrai tant que rien n'est encore à montrer
    const F = r.agrFile, oui = true;
    if (!cultive && F.some(q => !auBois(q))) { // le bois seul n'a pas besoin de ces variantes
      if (amorceN-- > 0) return true;
      const e = amorceC++; amorceN = US_PAUSE - 1;
      if (e === 0) { // le sol n'est compilé qu'une fois : un milieu d'eau passe en premier s'il y en a un, avec sa propre variante
        F.sort((p, q) => auBois(p) - auBois(q)); // le bois passe après : les variantes préparées ici restent en place
        const i = F.findIndex(q => EAUX.indexOf(q) >= 0); if (i > 0) F.unshift(F.splice(i, 1)[0]);
        if (i >= 0) G.outils.variante(r.terrain.dessus.material, 'AGREAU', oui); r.terrain.cultures(oui); return true;
      }
      if (e === 1) { for (const id in FL) culturesDe(FL[id], oui); return true; }
      if (e === 2) { if (HB) for (const m of HB.mat) if (m.userData.cultures) G.outils.variante(m, 'AGRAIRE', oui); return true; }
      if (e === 3) { rendu.cultures(oui); return true; }
    }
    const b = F.shift(); if (!F.length) r.agrFile = null; const a = pratiqueDe(r, b); if (a) a.definir(b, PRAT[b] || null, false); return false;
  }
  // un geste ou un changement de monde n'attend pas la file : le milieu demandé (ou tous) passe tout de suite
  function viderFile(r, b) { const F = r.agrFile; if (!F) return; for (const q of F.slice()) if (!b || q === b) { F.splice(F.indexOf(q), 1); const a = pratiqueDe(r, q); if (a) a.definir(q, PRAT[q] || null, !b); } if (!F.length) r.agrFile = null; }
  let cultive = false; // variantes « cultures » du sol et de la composition en place
  function culturesDe(F, oui) { if (F.mat.userData && F.mat.userData.cultures) for (const m of [F.mat, F.matHL, F.matGlow]) G.outils.variante(m, 'AGRAIRE', oui || cultive); }
  function majPratiques(r, dt) {
    if (r.agrFile && filePratiques(r)) return true;
    const a = r.agr, oui = !!a && a.actif();
    if (a && !oui) { a.maj(0); r.agr = null; a.liberer(); for (const s of r.liste) s.sale = true; for (const b in r.herbes) r.herbes[b].sale = true; demande(); }
    if (oui !== cultive || amorceC) { cultive = oui; amorceC = amorceN = 0; r.terrain.cultures(oui); for (const id in FL) culturesDe(FL[id]); if (HB) for (const m of HB.mat) if (m.userData.cultures) G.outils.variante(m, 'AGRAIRE', oui); }
    rendu.cultures(oui || !!r.agb); // sans effet si rien ne change ; la qualité a pu créer la composition entre-temps
    if (!oui) return false;
    a.afficher(); const bouge = a.maj(dt), q = a.sales();
    if (q) for (const b in q) { if (r.herbes[b]) r.herbes[b].sale = true; for (const s of r.liste) if (s.kind === 'plante' && s.bio === b) s.sale = true; }
    return bouge;
  }

  // ---------- le hameau, dans la plaine au bord de la parcelle (hameau.js) ----------
  // HAM : l'état demandé par le jeu. r.ham n'existe que sur la parcelle, et seulement tant qu'il y a quelque chose à montrer.
  let HAM = null;
  function definirHameau(etat) {
    if (!G.hameau || !worlds.ile) return false;
    const e = etat || {}, n01 = (v, d) => v == null || isNaN(+v) ? d : clamp(+v, 0, 1), niveau = clamp(Math.floor(+e.niveau) || 0, 0, 6), avant = HAM ? HAM.niveau : 0, r = worlds.ile, net = !!e.net || G.RM || R !== r;
    HAM = { niveau, saison: e.saison == null ? null : ((Math.floor(+e.saison) || 0) % 4 + 4) % 4, nuit: n01(e.nuit === true ? 1 : e.nuit, null), vitalite: n01(e.vitalite, 1), sommeil: !!e.sommeil };
    if (!r.ham && niveau) { try { r.ham = G.hameau(r, { qualite: quality }); } catch (x) { avert('le hameau', x); return false; } }
    if (r.ham) { r.ham.definir(hameauDe(), net); if (net) rangerHameau(r); }
    // le cadrage d'accueil fait place au hameau : repris si la caméra est encore en train d'arriver
    if (R === r && !avant !== !niveau) { if (r.introT < .5 && flight) intro(true); if (r.ham || !niveau) ombR = 0; }
    demande(6); return true;
  }
  const hameauDe = () => ({ niveau: HAM.niveau, saison: HAM.saison == null ? saisonC : HAM.saison, nuit: HAM.nuit == null ? u.uNuit.value : HAM.nuit, vitalite: HAM.vitalite, sommeil: HAM.sommeil });
  function rangerHameau(r) { if (r.ham && r.ham.vide()) { r.ham.liberer(); r.ham = null; r.lodPos.set(1e9, 0, 0); } }
  function majHameau(r, dt) {
    const h = r.ham, s = h.sphere, dx = s.x - camL.x, dy = s.y - camL.y, dz = s.z - camL.z; h.visible(dansLeChamp(s.x, s.y, s.z, s.r, dx * dx + dy * dy + dz * dz));
    const ch = h.maj(dt, HAM.nuit == null ? u.uNuit.value : HAM.nuit); if (ch) ombresSales = true; rangerHameau(r); return ch;
  }

  // ---------- les parcelles et la seconde rivière (parcelles.js) : rien n'existe tant que le jeu n'appelle pas SylveScene.foncier() ----------
  function definirFoncier(etat) {
    const r = worlds.ile; if (!G.parcelles || !r || !r.decor || !r.decor.pays) return false;
    if (!r.parc) { try { r.parc = G.parcelles(r, { qualite: quality, flore: floreDe }); if (r.ouv) r.ouv.refaire(); } catch (x) { avert('les parcelles', x); return false; } }
    if (r.parc.definir(etat && etat.parcelles || {})) { r.lodPos.set(1e9, 0, 0); demande(6); } return true;
  }

  // ---------- ouvrages et niveaux du hameau (ouvrages.js, niveaux.js) : rien n'existe tant que le jeu n'en demande pas ----------
  let OUV = null, NIVO = null; // la liste demandée ; { n, etape, o }
  function batiDe() { const r = worlds.ile; if (!r || !G.ouvrages) return null; if (!r.ouv) { try { r.ouv = G.ouvrages(r, { qualite: quality, change: () => { for (const s of r.liste) s.sale = true; for (const b in r.herbes) r.herbes[b].sale = true; r.lodPos.set(1e9, 0, 0); } }); r.ouv.saison(saisonC); } catch (e) { avert('les ouvrages', e); return null; } } return r.ouv; }
  function rangerBati() { const r = worlds.ile; if (r.ouv && !OUV && !NIVO && r.ouv.vide() && !(mythes && mythes.actif)) { r.ouv.liberer(); r.ouv = null; r.lodPos.set(1e9, 0, 0); } }
  // ce que le bâti ajoute est repris à l'herbe de fond (qualité 0), aux ligneux lointains ensuite : l'image garde son budget
  const placeBati = r => !r.ouv || quality ? 0 : Math.min(9000, r.ouv.poids() + (HAM && HAM.niveau > 3 ? 900 : 0));

  // ---------- placement (règles de buildPlants et spot de l'ancien moteur) ----------
  function spot(r, biome, test, minD, essais) {
    const tk = r.taken;
    const p = r.geo.lieu(r.rnd, biome, (x, z, h) => {
      if (test ? !test(x, z, h) : h < WATER_Y + .1) return false;
      if (minD) for (let i = 0; i < tk.length; i++) if (Math.hypot(tk[i][0] - x, tk[i][1] - z) < minD + tk[i][2]) return false;
      return true;
    }, essais);
    if (p && minD) tk.push([p.x, p.z, minD * .5]);
    return p;
  }
  function spOf(r, id, kind) {
    let s = r.species[id]; if (s) return s;
    s = r.species[id] = { id, kind: kind || 'plante', bio: BIO[id], inst: [], count: 0, glowT: 0, glow: 0, sale: true, animFin: 0, lods: null, prox: null, cap: 0, n0: 0, montre: [false, false, false] };
    r.liste.push(s);
    if (s.kind === 'plante') { s.F = floreDe(id); s.def = s.F.def; }
    return s;
  }
  // Tailles sur la parcelle. La haie est tenue basse : depuis la vue d'ensemble, on voit la prairie derrière elle.
  const TAILLE = { haie: 1.1, ligneux: 1.35, herbe: 1.45 };
  // Massifs : sur la grande parcelle, les herbacées poussent par taches propres à chaque espèce, au lieu de se disperser en pieds isolés.
  const enMassif = (r, id, b, test, essais) => {
    if (!r.geo.ile) return spot(r, b, test, 0, essais);
    let k = 0; for (let i = 0; i < id.length; i++) k = k * 7 + id.charCodeAt(i) & 255;
    return spot(r, b, (x, z, h) => (test ? test(x, z, h) : h >= WATER_Y + .1) && fbm2(x * .24 + k, z * .24 + k * .37, 2) > .56, 0, 500) || spot(r, b, test, 0, essais);
  };
  const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _v = new T.Vector3();
  function ajoute(r, s, p) {
    const ty = s.def.type, rnd = r.rnd, ligneux = ty === 'arbre' || ty === 'arbuste';
    // la parcelle est vaste et vue de loin : ses plantes sont un peu plus grandes, sans qu'il y en ait davantage (leur nombre règle la production)
    const sc = (ligneux ? lerp(.85, 1.15, rnd()) : .8 + rnd() * .45) * (r.geo.ile ? TAILLE[s.bio === 'bocage' ? 'haie' : ligneux ? 'ligneux' : 'herbe'] : 1), incl = ty === 'arbre' ? .03 : ty === 'arbuste' ? .05 : ty === 'flottante' || s.id === 'lierre' ? 0 : .11;
    _e.set((rnd() - .5) * 2 * incl, p.yaw != null ? p.yaw : rnd() * 6.283, (rnd() - .5) * 2 * incl, 'YXZ'); _m4.makeRotationFromEuler(_e);
    const e = _m4.elements, k = .88 + rnd() * .24, d = Math.hypot(p.x, p.z), bt = birth(r, d);
    const it = { x: p.x, y: p.y, z: p.z, sc, k: 0, ky: 0, kl: 0, ub: 0, vu: 1, rg: r.terrain.avant ? r.terrain.avant.rang(p.x, p.z, s.bio) : 0, m: [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]], tint: [k, k, k * (.94 + rnd() * .12)], d, bt, pl: -1 };
    if (r.geo.ile) { it.dm = r.geo.mtDelta(p.x, p.z); if (it.dm > .004) { it.yH = p.y; it.y = p.y - it.dm * (1 - r.terrain.mtK); } }
    if (ligneux) { // chaque arbre a son port et sa nuance, tirés de sa position (le hasard du placement n'est pas touché)
      const h = q => { const v = Math.sin(p.x * 127.1 + p.z * 311.7 + q * 74.7) * 43758.5453; return v - Math.floor(v); }, l = .84 + h(1) * .34, ht = .86 + h(2) * .32, m = it.m, chaud = h(3);
      for (let j = 0; j < 3; j++) { m[j] *= l; m[3 + j] *= ht; m[6 + j] *= l * (.92 + h(4) * .16); }
      it.tint = [k * (.84 + chaud * .36), k * (.94 + chaud * .1), k * (1.06 - chaud * .3)];
    }
    s.inst.push(it); s.count++; s.sale = true; s.animFin = Math.max(s.animFin, bt + 1);
    if (s.lods && s.inst.length > s.cap) { monter(r, s, s.cap * 2); monterOmbres(r); }
    return it;
  }
  // Un maillage instancié par espèce et par niveau : proche, lointain et, pour les ligneux, très lointain (une quinzaine de cartes).
  // Le reflet de la mare a sa propre doublure (s.prox), réduite aux pieds qui s'y voient. Les ombres sont portées par des silhouettes communes
  // à plusieurs espèces (r.ombres). Ces deux passes ne dessinent donc jamais les modèles détaillés.
  const libere = (r, s) => { if (s.lods) s.lods.forEach(im => { r.grp.remove(im); im.dispose(); }); if (s.prox) { r.grp.remove(s.prox); s.prox.dispose(); } s.lods = s.prox = null; };
  function instancie(r, g, mat, cap) {
    const im = new T.InstancedMesh(g, mat, cap);
    im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.instanceColor.setUsage(T.DynamicDrawUsage);
    im.count = 0; im.visible = false; im.frustumCulled = false; r.grp.add(im); return im;
  }
  function monter(r, s, cap) {
    libere(r, s); s.cap = cap;
    const mk = l => { const im = instancie(r, s.F.g[l], s.F.mat, cap); im.receiveShadow = true; im.userData.sp = s; return im; };
    s.lods = s.F.g.map((g, l) => mk(l));
    if (quality > 0 && r.geo.pond && (estLigneux(s) || (s.bio === 'mare' && s.def.type !== 'flottante'))) {
      s.prox = instancie(r, modeleReflet(s), s.F.mat, cap); s.prox.layers.set(1); s.prox.receiveShadow = true; s.prox.userData.sp = s;
    }
    s.sale = true;
  }
  // qualité 1 : le miroir est petit (512 x 320), les silhouettes des ombres y suffisent
  const modeleReflet = s => quality === 1 && Flore.fonte && estLigneux(s) ? Flore.geometrie(s.id, 3) : s.F.g[s.F.g.length - 1];
  const estLigneux = s => s.def.type === 'arbre' || s.def.type === 'arbuste';
  // ---------- ombres des plantes : quatre silhouettes pour toutes les espèces, donc quatre appels de dessin au plus ----------
  // Chaque pied y prend la hauteur et l'emprise de son espèce ; l'usure (rangée dans le bleu de la teinte) y clairsème les feuilles comme à l'image.
  const SILHOUETTES = { arbre: ['chene', 3], arbuste: ['noisetier', 3], conifere: ['sapin', 3], herbe: ['roseau', 3] };
  const silhouetteDe = s => s.id === 'sapin' ? 'conifere' : s.def.type === 'arbre' ? 'arbre' : s.def.type === 'arbuste' ? 'arbuste' : s.def.hauteur > .55 ? 'herbe' : null;
  function monterOmbres(r) {
    if (r.ombres) for (const k in r.ombres) { const o = r.ombres[k]; if (o.im) { r.grp.remove(o.im); o.im.dispose(); } }
    r.ombres = {}; if (quality === 0) return;
    for (const s of r.liste) {
      if (s.kind !== 'plante') continue; const k = s.sil = silhouetteDe(s); if (!k) continue;
      const o = r.ombres[k] || (r.ombres[k] = { cap: 0, n: 0, im: null, F: floreDe(SILHOUETTES[k][0]) }); o.cap += s.cap;
      s.silL = s.def.emprise / o.F.def.emprise; s.silH = s.def.hauteur / o.F.def.hauteur;
    }
    for (const k in r.ombres) {
      const o = r.ombres[k], id = SILHOUETTES[k][0], g = Flore.fonte ? Flore.geometrie(id, SILHOUETTES[k][1]) : o.F.g[1], im = o.im = instancie(r, g, o.F.mat, o.cap);
      im.layers.set(2); im.castShadow = true; if (o.F.ombre) im.customDepthMaterial = o.F.ombre;
    }
    r.omSale = true;
  }
  function majOmbres(r, cam) {
    r.omSale = false; if (quality === 0 || !r.ombres) return;
    const S = u.uSoleilDir.value, sy = Math.max(.25, S.y);
    for (const k in r.ombres) r.ombres[k].n = 0;
    for (const s of r.liste) {
      if (s.kind !== 'plante' || !s.sil || !s.inst.length) continue;
      const o = r.ombres[s.sil], e = o.im.instanceMatrix.array, c = o.im.instanceColor.array, lig = estLigneux(s), H = s.def.hauteur, em = s.def.emprise;
      if (r.bvis[s.bio] && r.bvis[s.bio].v <= 0 && r.bvis[s.bio].t <= 0) continue;
      for (let i = 0; i < s.inst.length; i++) {
        const it = s.inst[i], ky = it.ky * it.vu, kl = it.kl * it.vu; if (!(ky > .002)) continue;
        // l'ombre s'étend à l'opposé du soleil : on garde le pied si lui ou son ombre peut se voir
        const h = H * ky * 1.2, L = h / sy, x = it.x - S.x * L * .5, z = it.z - S.z * L * .5, dx = it.x - cam.x, dy = it.y - cam.y, dz = it.z - cam.z;
        if (!dansLeChamp(x, it.y + h * .3, z, L * .55 + em * kl, dx * dx + dy * dy + dz * dz)) continue;
        const w = o.n++, q = w * 16, m = it.m, a = kl * s.silL, b = ky * s.silH;
        e[q] = m[0] * a; e[q + 1] = m[1] * a; e[q + 2] = m[2] * a; e[q + 3] = 0; e[q + 4] = m[3] * b; e[q + 5] = m[4] * b; e[q + 6] = m[5] * b; e[q + 7] = 0;
        e[q + 8] = m[6] * a; e[q + 9] = m[7] * a; e[q + 10] = m[8] * a; e[q + 11] = 0; e[q + 12] = it.x; e[q + 13] = it.y; e[q + 14] = it.z; e[q + 15] = 1;
        c[w * 3] = c[w * 3 + 1] = 1; c[w * 3 + 2] = 1 + (lig ? it.ub : 0);
      }
    }
    for (const k in r.ombres) { const o = r.ombres[k]; envoie(o.im, o.n); o.im.visible = o.n > 0; }
  }
  // ---------- reflet de la mare : un pied n'y figure que si son image, vue de la caméra, tombe sur l'eau ----------
  // La caméra du miroir voit le pied à travers le plan d'eau : on cherche où ce rayon traverse le plan, pour le pied de la plante puis pour sa cime.
  const MIR = { oui: false, y: 0, x: 0, z: 0, r: 0 };
  function dansLeReflet(x, y, z, h, ray, cam) {
    const yc = cam.y - MIR.y; if (yc < .1) return false;
    const y0 = Math.max(.02, y - MIR.y), y1 = Math.max(y0, y + h - MIR.y), t0 = yc / (yc + y0), t1 = yc / (yc + y1);
    const ax = cam.x + (x - cam.x) * t0, az = cam.z + (z - cam.z) * t0, bx = cam.x + (x - cam.x) * t1, bz = cam.z + (z - cam.z) * t1;
    // distance du centre de la mare au segment, dans un repère où la mare est ronde (elle est 1,25 fois plus large en x)
    const ex = (bx - ax) / 1.25, ez = bz - az, fx = (MIR.x - ax) / 1.25, fz = MIR.z - az, l2 = ex * ex + ez * ez, k = l2 > 1e-6 ? clamp((fx * ex + fz * ez) / l2, 0, 1) : 0, R2 = MIR.r + ray + .9;
    const gx = fx - ex * k, gz = fz - ez * k; return gx * gx + gz * gz < R2 * R2;
  }

  function semerPlantes(r) {
    const g = r.geo, isle = g.ile, F = isle ? 1 : 2.3, N = n => Math.round(n * F), has = b => isle || g.mode === b, rnd = r.rnd, rr = (a, b) => a + (b - a) * rnd();
    const PL = r.place;
    const large = (b, test, d) => () => spot(r, b, test, d, 500) || spot(r, b, test, d * .6, 400) || spot(r, b, test, d * .3, 300) || spot(r, b, test);
    const sem = (id, n, placer) => { PL[id] = placer; const s = spOf(r, id); for (let i = 0; i < n; i++) { const p = placer(); if (p) ajoute(r, s, p); } };
    if (has('friche')) { const f = id => () => enMassif(r, id, 'friche'); sem('polytric', N(26), f('polytric')); sem('trefle', N(22), f('trefle')); sem('pissenlit', N(22), f('pissenlit')); sem('ortie', N(16), f('ortie')); }
    if (has('prairie')) { const f = id => () => enMassif(r, id, 'prairie'); sem('dactyle', N(26), f('dactyle')); sem('luzerne', N(18), f('luzerne')); sem('sauge', N(20), f('sauge')); sem('marguerite', N(24), f('marguerite')); sem('coquelicot', N(26), f('coquelicot')); }
    if (has('mare')) {
      const bank = (lo, hi) => () => spot(r, 'mare', (x, z) => { const d = g.dPond(x, z); return d > lo && d < hi; });
      sem('roseau', N(22), bank(2.3, 3.4)); sem('massette', N(14), bank(2.4, 3.3)); sem('iris', N(14), bank(2.6, 3.6));
      // nénuphars : espacés tant qu'il reste de la place, serrés ensuite
      const pad = () => { const p = spot(r, 'mare', (x, z) => g.dPond(x, z) < 2.3, .42, 200) || spot(r, 'mare', (x, z) => g.dPond(x, z) < 2.3); return p && { x: p.x, y: WATER_Y + .012, z: p.z }; };
      sem('nenuphar', N(13), pad);
    }
    if (has('bocage')) {
      const hk = ['aubepine', 'noisetier', 'sureau', 'prunellier'];
      const hedgeSpot = () => {
        for (let k = 0; k < 60; k++) {
          const row = g.rows[Math.floor(rnd() * g.rows.length)], x = rr(g.hx0, g.hx1), z = g.hedgeZ(x) + row + rr(-.2, .2);
          if (g.sdBox(x, z) > -.8 || g.dPath(x, z) < .7 || r.taken.some(t => Math.hypot(t[0] - x, t[1] - z) < .75)) continue;
          r.taken.push([x, z, .4]); return { x, y: g.height(x, z), z };
        }
        return null;
      };
      hk.forEach(id => { PL[id] = hedgeSpot; spOf(r, id); });
      let k = 0;
      g.rows.forEach((row, ri) => {
        for (let x = g.hx0 + ri * .4; x < g.hx1; x += 1.15 * g.ech) {
          const z = g.hedgeZ(x) + row + rr(-.15, .15);
          if (g.sdBox(x, z) > -.8 || g.dPath(x, z) < .7) continue;
          ajoute(r, spOf(r, hk[k++ % 4]), { x, y: g.height(x, z), z }); r.taken.push([x, z, .6]);
        }
      });
    }
    if (has('foret')) {
      const clear = (x, z) => Math.hypot(x - g.clear.x, z - g.clear.z) > 1.5;
      sem('chene', N(7), large('foret', (x, z, h) => h > -.2 && clear(x, z), 1.7));
      sem('hetre', N(5), large('foret', (x, z, h) => h > -.2 && clear(x, z), 1.6));
      // le lierre tapisse le pied des chênes
      const tronc = floreDe('chene').def.rayonTronc || (Flore.simple ? .2 : .3);
      const ivy = () => { const oaks = spOf(r, 'chene').inst; if (!oaks.length) return null; const o = oaks[Math.floor(rnd() * oaks.length)], a = rnd() * 6.283, d = tronc * o.sc + rr(.12, .5), x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; return { x, y: g.height(x, z), z }; };
      sem('lierre', N(20), ivy);
      sem('ail', N(22), () => enMassif(r, 'ail', 'foret', (x, z, h) => h > -.2 && clear(x, z)));
    }
    if (has('ripisylve')) {
      const wet = (x, z, h) => g.dStream(x, z) > .75 && h > WATER_Y + .05 && (isle || g.dStream(x, z) < 4.5);
      sem('saule', N(4), large('ripisylve', wet, 1.4)); sem('aulne', N(4), large('ripisylve', wet, 1.3)); sem('peuplier', N(3), large('ripisylve', wet, 1.3));
      sem('reine', N(16), () => enMassif(r, 'reine', 'ripisylve', wet));
    }
    if (has('montagne')) {
      const hm = g.hm; // étages de la montagne, à son échelle
      sem('sapin', N(9), large('montagne', (x, z, h) => h > .6 * hm && h < 3.9 * hm, 1.1 * hm));
      sem('myrtille', N(5), large('montagne', (x, z, h) => h > .2 * hm && h < 1.6 * hm, .8));
      sem('gentiane', N(12), () => spot(r, 'montagne', (x, z, h) => h > 1.3 * hm && h < 2.8 * hm));
      sem('arnica', N(14), () => spot(r, 'montagne', (x, z, h) => h > 1.2 * hm && h < 2.7 * hm));
    }
    if (has('tourbiere')) {
      const peat = id => () => enMassif(r, id, 'tourbiere', (x, z, h) => h > WATER_Y);
      sem('sphaigne', N(26), peat('sphaigne')); sem('linaigrette', N(22), peat('linaigrette')); sem('canneberge', N(12), peat('canneberge')); sem('drosera', N(12), peat('drosera'));
    }
    if (has('marais')) { // étagement par la salinité et l'inondation : scirpe côté terre, salicorne côté eau
      const ou = (r0, r1, h0, h1, c) => () => spot(r, 'marais', (x, z, h) => { const s = g.rive(x, z); return s > r0 && s < r1 && h > h0 && h < h1 && (!c || g.dChenal(x, z) < c); }) || spot(r, 'marais', (x, z, h) => h > G.EAU + .03);
      sem('scirpe', N(22), ou(6, 8.2, -.6, 1)); sem('obione', N(20), ou(6.6, 10, -.38, 1, 1.5)); sem('salicorne', N(26), ou(8, 11.2, -.42, 1)); sem('limonium', N(18), ou(6.8, 9.6, -.34, 1));
    }
    r.liste.forEach(s => { if (s.kind === 'plante') { s.n0 = s.inst.length; monter(r, s, s.n0 + 88); } });
    reglerModeles();
    monterOmbres(r);
  }

  // ---------- herbe de fond : touffes instanciées par milieu, denses seulement près de la caméra ----------
  const HERBE_N = { ile: [16000, 32000, 50000], milieu: [5000, 9000, 14000] };
  function semerHerbe(r) {
    const g = r.geo, isle = g.ile, total = (isle ? HERBE_N.ile : HERBE_N.milieu)[quality], rnd = RNG(isle ? 77 : 170 + r.mode.length * 7), hb = herbeDeFond();
    const L = {}, jaune = [1.35, 1.2, .72];
    let n = 0;
    for (let k = 0; k < total * 4 && n < total; k++) {
      const x = lerp(-g.W + .3, g.W - .3, rnd()), z = lerp(-g.DP + .3, g.DP - .3, rnd());
      if (g.sdBox(x, z) > -.22) continue;
      const h = g.height(x, z); if (h < WATER_Y + .04 && g.rive(x, z) < 5) continue;
      const b = g.biomeAt(x, z), dp = g.dPath(x, z); if (dp < .42) continue;
      let dens = 1, s = 1, sy = 1, ton = fbm2(x * .35 + 50, z * .35 + 9, 3);
      if (b === 'friche') { const nu = lisse(.38, .62, fbm2(x * .45 + 20, z * .45 + 4, 3)); dens = isle ? .95 - nu * .5 : .8 - nu * .66; s = .62 + rnd() * .35; sy = .8 + rnd() * .5; ton = clamp(ton * 1.3 - .25 + nu * .3, 0, 1); }
      else if (b === 'prairie') { s = .95 + rnd() * .5; sy = 1 + rnd() * .55; }
      else if (b === 'mare') { const pr = 1 - lisse(WATER_Y + .1, WATER_Y + .7, h); s = 1 + rnd() * .45 + pr * .3; sy = 1.1 + rnd() * .5; if (h < WATER_Y + .1) dens = .45; }
      else if (b === 'foret') { dens = .5; s = .7 + rnd() * .4; sy = .8 + rnd() * .4; }
      else if (b === 'ripisylve') { dens = g.dStream(x, z) < .75 ? .25 : .95; s = .95 + rnd() * .45; sy = 1 + rnd() * .5; }
      else if (b === 'tourbiere') { dens = .32; s = .7 + rnd() * .4; sy = 1 + rnd() * .6; }
      else if (b === 'marais') { dens = h < G.EAU + .1 ? 0 : isle ? .36 : .2; s = .62 + rnd() * .4; sy = .8 + rnd() * .5; }
      else if (b === 'montagne') { if (h > 2.4 * g.hm || g.matiere(x, z, h).roche > .3) { if (!isle) continue; s = -1; } dens = s < 0 ? .8 : .8 - lisse(1.2, 2.4, h / g.hm) * .4; s = (.6 + rnd() * .35) * s; sy = .7 + rnd() * .4; }
      else { dens = .9; s = .9 + rnd() * .4; }
      if (dp < .7) dens *= .4;
      dens *= lerp(.3, 1, lisse(.2, 3, -g.sdBox(x, z))); // l'herbe s'éclaircit au bord : la parcelle se fond dans le pays
      if (rnd() > dens) continue;
      const c = teinteSol(b), kk = .84 + rnd() * .32, t = clamp(ton * 1.7 - .5 + (rnd() - .5) * .35, 0, 1) * (b === 'foret' ? .3 : .55);
      (L[b] = L[b] || []).push(x, h - .012, z, rnd() * 6.283, (rnd() - .5) * .22, (rnd() - .5) * .22, s, sy, c.r * lerp(1, jaune[0], t) * kk, c.g * lerp(1, jaune[1], t) * kk, c.b * lerp(1, jaune[2], t) * kk);
      n++;
    }
    r.herbeN = n;
    for (const b in L) {
      // rangement par carrés de 3 unités : un carré hors champ est écarté d'un seul test
      const A0 = L[b], m = A0.length / 11, ordre = Array.from({ length: m }, (_, i) => i), cle = i => Math.floor((A0[i * 11] + 60) / 3) * 64 + Math.floor((A0[i * 11 + 2] + 60) / 3);
      ordre.sort((i, j) => cle(i) - cle(j) || i - j);
      const A = new Float32Array(m * 11), carres = []; let kc = -1;
      ordre.forEach((o, i) => {
        for (let j = 0; j < 11; j++) A[i * 11 + j] = A0[o * 11 + j];
        const k = cle(o), y = A[i * 11 + 1]; if (k !== kc) { kc = k; carres.push({ i0: i, i1: i, x: Math.floor((A[i * 11] + 60) / 3) * 3 - 58.5, z: Math.floor((A[i * 11 + 2] + 60) / 3) * 3 - 58.5, y0: y, y1: y }); }
        const c = carres[carres.length - 1]; c.i1 = i + 1; c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y);
      });
      const M0 = new Float32Array(m * 16), col = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) {
        const o = i * 11; _e.set(A[o + 4], A[o + 3], A[o + 5], 'YXZ'); _q.setFromEuler(_e);
        _m4.compose(_p.set(A[o], A[o + 1], A[o + 2]), _q, _v.set(Math.abs(A[o + 6]), Math.abs(A[o + 6]) * A[o + 7], Math.abs(A[o + 6]))); M0.set(_m4.elements, i * 16);
        col[i * 3] = A[o + 8]; col[i * 3 + 1] = A[o + 9]; col[i * 3 + 2] = A[o + 10];
      }
      // terres abîmées : une part des touffes, jaunie, y pousse déjà ; elle verdit et suit le sol pendant la restauration
      const av = isle && b !== 'friche' && r.terrain.avant, hv = av && av.herbe[b], garde = new Uint8Array(m), dy = new Float32Array(m), dm = new Float32Array(m), rg = new Float32Array(m);
      if (isle) for (let i = 0; i < m; i++) { const o = i * 11, x = A[o], z = A[o + 2]; dm[i] = g.mtDelta(x, z); if (hv) { garde[i] = A[o + 6] < 0 ? 2 : (i * .754877) % 1 < hv[0] ? 1 : 0; if (!garde[i] && g.sdBox(x, z) > -4) { const m = av.matiere(x, z, b); if (m && m.w < .5) garde[i] = 1; } /* au bord, l'herbe du pays déborde sur la terre abîmée */ dy[i] = av.dh(x, z, b); rg[i] = av.rang(x, z, b); } }
      const gb = hb.de(b), mk = (l, cap) => { const im = new T.InstancedMesh(gb[l], hb.mat[l], Math.max(1, cap)); im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(Math.max(1, cap) * 3), 3); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; r.grp.add(im); return im; };
      const moy = [0, 0, 0]; for (let i = 0; i < m * 3; i++) moy[i % 3] += col[i] / Math.max(1, m); // teinte moyenne du milieu : l'herbe usée s'y ramène
      r.herbes[b] = { moy, pl: null, garde, dy, dm, rg, sec: hv ? hv[1] : 0, n: m, carres, M0, col, im: [mk(0, m), mk(1, m)], sale: true, montre: [false, false] };
    }
  }
  // ---------- champ de la caméra, avec une marge : les listes ne sont refaites que lorsqu'elle a assez bougé ----------
  const PLANS = new Float32Array(24);
  function dansLeChamp(x, y, z, rayon, d2) {
    const m = -(rayon + .8 + Math.sqrt(d2) * .07);
    for (let i = 0; i < 24; i += 4) if (PLANS[i] * x + PLANS[i + 1] * y + PLANS[i + 2] * z + PLANS[i + 3] < m) return false;
    return true;
  }
  const envoie = (im, n) => { // n'envoie à la carte graphique que la partie utile des tableaux
    im.count = n; if (!n) return;
    im.instanceMatrix.updateRange.count = n * 16; im.instanceColor.updateRange.count = n * 3; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
  };
  // budgets de triangles de l'herbe (lointain, proche) et distances de détail selon la qualité
  const HERBE_TRI = [[32500, 0], [61000, 77000], [130000, 130000]];
  const D_HERBE = [0, 10, 14], D_PLANTE = { arbre: [0, 14, 19], arbuste: [0, 12, 17], herbe: [0, 9, 13], flottante: [0, 20, 28] }, MAX0 = { arbre: 14, arbuste: 18, herbe: 60, flottante: 95 };
  // ---------- portée des niveaux de détail : les pieds les plus proches d'abord, dans la limite d'un budget de triangles ----------
  // D_PLANTE et D_LOIN sont les distances les plus grandes ; quand trop de pieds s'y trouvent, la portée se resserre autour de la caméra.
  // Les pieds hors du champ ne pèsent rien dans ce compte ; leur poids croît peu à peu à l'approche du bord, pour que rien ne saute quand on tourne.
  // Les distances où un modèle se simplifie suivent la taille de la parcelle (UL) : à cadrage égal, le détail reste le même qu'avant l'agrandissement.
  const UL = (G.ECH || 1.4) / 1.4, D_LOIN = [16 * UL, 24 * UL, 32 * Math.min(UL, 1.25)], // en qualité 2, un peu moins loin : le total reste sous celui de l'ancienne carte
     PROCHE_LIG = [0, 38000, 58000], PROCHE_HERBE = [0, 24000, 44000], LOIN_LIG = [18000, 42000, 56000];
  // Qualités basse et moyenne : les objets, le bétail et les houppiers des six milieux d'agraire-bois.js et d'agraire-eau.js paient leur place. Chaque milieu en culture retire
  // un peu d'herbe de fond et rapproche les arbres très simplifiés : l'image reste sous 125 000 et 300 000 triangles (docs/moteur.md). Sans eux (version 1 du domaine), rien ne change.
  const PLACE_PRAT = [{ herbe: 1900, lig: 1000 }, { herbe: 3900, lig: 900 }, { herbe: 0, lig: 0 }];
  let enCulture = 0; // milieux du bois et de l'eau en culture, sur la parcelle
  function compterCultures() {
    let n = 0; if (quality < 2) for (const b in PRAT) if (auBois(b) || EAUX.indexOf(b) >= 0) n++;
    if (n === enCulture) return; enCulture = n; for (const k in worlds) { const r = worlds[k]; for (const s of r.liste) s.sale = true; for (const b in r.herbes) r.herbes[b].sale = true; r.lodPos.set(1e9, 0, 0); }
  }
  const TR = 64, T0L = new Float32Array(TR), T0H = new Float32Array(TR), T1L = new Float32Array(TR), PORTEE = { lig: 1, herbe: 1, loin: 1 };
  function part(t, budget) { // part de la distance maximale (0 à 1) à laquelle le budget est épuisé
    let s = 0; for (let i = 0; i < TR; i++) { if (s + t[i] > budget) return (i + (budget - s) / t[i]) / TR; s += t[i]; } return 1;
  }
  function majPortees(r, cam) {
    T0L.fill(0); T0H.fill(0); T1L.fill(0);
    const tf = Math.tan(camera.fov * Math.PI / 360), demi = Math.atan(tf * Math.hypot(1, camera.aspect)), c1 = Math.cos(demi + .17), c0 = Math.cos(demi + .6), V = r.lodDir; // demi-angle du champ, en diagonale
    const pese = (s, D, D0, t, cout) => { // ajoute à t le coût des pieds situés entre D0 et D
      for (let i = 0; i < s.inst.length; i++) {
        const it = s.inst[i], dx = it.x - cam.x, dy = it.y - cam.y, dz = it.z - cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= D || d < D0 || it.ec === 1) continue;
        const w = d < 3 ? 1 : clamp(((dx * V.x + dy * V.y + dz * V.z) / d - c0) / (c1 - c0), 0, 1); if (w > 0) t[Math.floor(d / D * TR)] += cout * w;
      }
    };
    const vue = s => s.kind === 'plante' && !(r.bvis[s.bio] && r.bvis[s.bio].v <= 0), D0de = s => (D_PLANTE[s.def.type] || D_PLANTE.herbe)[quality];
    for (const s of r.liste) if (vue(s) && D0de(s)) pese(s, D0de(s), 0, estLigneux(s) ? T0L : T0H, s.F.tris[0]);
    PORTEE.lig = part(T0L, PROCHE_LIG[quality]); PORTEE.herbe = part(T0H, PROCHE_HERBE[quality]);
    for (const s of r.liste) if (vue(s) && s.lods.length > 2) pese(s, D_LOIN[quality], D0de(s) * PORTEE.lig, T1L, s.F.tris[1]); // sans les pieds déjà pris par le modèle proche
    PORTEE.loin = part(T1L, LOIN_LIG[quality] - enCulture * PLACE_PRAT[quality].lig);
    // la fonte finit un peu avant le changement de modèle : les listes ne sont refaites que tous les 0,6 unité
    if (Flore.fonte) { const f = Math.max(2, PORTEE.loin * D_LOIN[quality]) - .7; Flore.fonte.value.set(f * .82, f); }
  }
  // Herbacées lointaines, quand elles sont nombreuses : une part des pieds s'efface en rétrécissant, les autres s'élargissent d'autant.
  // Ils comptent toujours, et on peut toujours les viser. [début, fin, part gardée] ; jamais moins de CLAIR_MIN pieds par espèce.
  const CLAIR = [[15, 38, .34], [21, 48, .6], [28, 60, .8]].map(a => [a[0] * UL, a[1] * UL, a[2]]), CLAIR_MIN = 36, CLAIR_TAPIS = [.68, .85, .95]; // tapis (nénuphars, sphaigne, canneberge) : ils couvrent leur milieu, on en garde davantage
  // au loin les touffes passent sous le pixel : on en garde une part, un peu élargie, pour la même couverture
  const ECLAIRCIE = [[18, 40, .5], [22, 46, .56], [26, 52, .7]].map(a => [a[0] * UL, a[1] * UL, a[2]]);
  const ECART = { r: 0, x: 1e9, z: 0 };
  function majHerbe(r, cam, force) {
    const hb = HB, DD = r.ouv && r.ouv.dedans, base = Math.min(1, (HERBE_TRI[quality][0] - enCulture * PLACE_PRAT[quality].herbe - placeBati(r)) / hb.tris[1] / Math.max(1, r.herbeN)), [e0d, e1d, pMin] = ECLAIRCIE[quality];
    let reste = Math.floor(HERBE_TRI[quality][1] / hb.tris[0]); const dn = D_HERBE[quality], dn2 = dn * dn;
    for (const b in r.herbes) {
      const H = r.herbes[b], v = r.bvis[b], anime = v && v.sale;
      if (!H.sale && !force && !anime) continue;
      H.sale = false;
      const vr = !v ? 1 : G.RM ? (v.t ? 1 : 0) : v.v, a0 = H.im[0], a1 = H.im[1], av = r.avant[b];
      const ferme = r.geo.ile && H.sec > 0, tk = r.terrain.mtK, fh = ferme && av ? av.h : 1, fc = ferme && av ? av.c : 1;
      // usure : la couleur suit la végétation ; la densité suit la végétation ou le sol (un sol nu porte moins d'herbe)
      const US = r.us[b], uv = US ? US.vq : 0, ud = US ? Math.max(US.vq, US.sq * .8) : 0, moy = H.moy;
      if (ud > 0 && !H.pl) { const pl = H.pl = new Float32Array(H.n); for (let i = 0; i < H.n; i++) pl[i] = plageUs(H.M0[i * 16 + 12], H.M0[i * 16 + 14]); }
      if (vr <= 0 && !ferme) { a0.count = a1.count = 0; H.montre[0] = H.montre[1] = false; continue; }
      const e0 = a0.instanceMatrix.array, e1 = a1.instanceMatrix.array, c0 = a0.instanceColor.array, c1 = a1.instanceColor.array, M0 = H.M0, col = H.col;
      const AG = auBois(b) ? r.agb : r.agr, ag = AG && vr >= 1 ? AG.herbe(b, H) : null, LU = ag && AG.LU; // cultures : touffes reteintes, retaillées et alignées
      let n0 = 0, n1 = 0;
      for (const q of H.carres) {
        const cy = (q.y0 + q.y1) / 2, qx = q.x - cam.x, qy = cy - cam.y, qz = q.z - cam.z, q2 = qx * qx + qy * qy + qz * qz;
        if (!dansLeChamp(q.x, cy, q.z, 2.3 + (q.y1 - q.y0) / 2, q2)) continue;
        const part = base * (1 - (1 - pMin) * lisse(e0d, e1d, Math.sqrt(q2))), gr = Math.min(1.7, Math.pow(part, -.5));
        for (let i = q.i0; i < q.i1; i++) {
          const g1 = H.garde[i], vb = vr >= 1 ? 1 : pousseY(ouvre(v, H.rg[i])), v1 = Math.min(1, vb); if (g1 === 2 ? v1 >= 1 : !g1 && vb <= .001) continue; // 2 : herbe de la plaine, avant la montagne
          const sec = fc < 1 ? H.sec * (1 - r.terrain.front(fc, H.rg[i])) : 0; // la touffe verdit quand le sol sous elle se restaure
          const vk = g1 === 2 ? 1 - v1 : g1 && vb < 1 ? Math.max(.72, vb) : vb, o = i * 16, dx = M0[o + 12] - cam.x, dy = M0[o + 13] - cam.y, dz = M0[o + 14] - cam.z, pres = reste > 0 && dx * dx + dy * dy + dz * dz < dn2;
          if (!pres && (i * .618034) % 1 > part) continue; if (DD && DD(M0[o + 12], M0[o + 14])) continue; // sous un ouvrage
          let kl = 1, kh = 1, ul = 0;
          if (ud > 0) { // touffes qui disparaissent une à une (elles rétrécissent d'abord), herbe de plus en plus rase
            const dl = usLocale(ud, H.pl[i]); kl = clamp(((i * .381966) % 1 - lisse(.62, 1, dl) * .58 + .07) / .07, 0, 1); if (kl <= .01) continue;
            kh = 1 - .42 * lisse(0, .6, dl); ul = uv > 0 ? usLocale(uv, H.pl[i]) : 0;
          }
          const cu = ag !== null && AG.touffe(b, ag, i, col); if (cu) { if (LU.k <= .01) continue; kl *= LU.k; kh *= LU.ky / LU.k; }
          if (ECART.r > 0) { const ex = M0[o + 12] - ECART.x, ez = M0[o + 14] - ECART.z, ed = ex * ex + ez * ez; if (ed < 2.6) kh *= .2 + .8 * lisse(.5, 2.6, ed); } // l'herbe s'ouvre autour d'un petit animal suivi
          const e = pres ? e0 : e1, c = pres ? c0 : c1, w = (pres ? n0 : n1), p = w * 16, k = (pres ? vk : vk * gr) * kl, ky = (pres ? vk : vk * Math.sqrt(gr)) * kl * kh;
          for (let j = 0; j < 12; j++) e[p + j] = M0[o + j] * (j > 3 && j < 8 ? ky : k);
          e[p + 3] = e[p + 7] = e[p + 11] = 0; e[p + 12] = M0[o + 12]; e[p + 13] = M0[o + 13] + (fh < 1 ? H.dy[i] * (1 - r.terrain.front(fh, H.rg[i])) : 0) - H.dm[i] * (1 - tk); e[p + 14] = M0[o + 14]; e[p + 15] = 1;
          c[w * 3] = col[i * 3]; c[w * 3 + 1] = col[i * 3 + 1]; c[w * 3 + 2] = col[i * 3 + 2];
          if (cu) { c[w * 3] = LU.r; c[w * 3 + 1] = LU.g; c[w * 3 + 2] = LU.b; e[p + 12] += LU.x; e[p + 14] += LU.z; }
          if (sec > 0) { c[w * 3] *= 1 + sec * .75; c[w * 3 + 1] *= 1 + sec * .12; c[w * 3 + 2] *= 1 - sec * .35; }
          if (ul > 0 && cu) { // culture usée : ternie et un peu brunie, le motif reste
            const q = w * 3, gr = (c[q] * .3 + c[q + 1] * .6 + c[q + 2] * .1), x = ul * .55, s = 1 - ul * .14; c[q] = (c[q] + (gr * 1.18 - c[q]) * x) * s; c[q + 1] = (c[q + 1] + (gr * .98 - c[q + 1]) * x) * s; c[q + 2] = (c[q + 2] + (gr * .62 - c[q + 2]) * x) * s;
          } else if (ul > 0) { // d'abord uniforme, terne et un peu olive (« moyen » : un vert fatigué, sans alarme), puis jaunie
            const un = Math.min(1, ul * 3) * .9, j = lisse(.5, 1, ul), ol = lisse(.02, .28, ul), q = w * 3, gris = (moy[0] * .3 + moy[1] * .6 + moy[2] * .1) * un * .5, k1 = 1 - un * .5;
            c[q] = ((c[q] + (moy[0] - c[q]) * un) * k1 + gris * .92) * (1 + ol * .36) * (1 + j * 1.25);
            c[q + 1] = ((c[q + 1] + (moy[1] - c[q + 1]) * un) * k1 + gris * .96) * (1 + j * .5);
            c[q + 2] = ((c[q + 2] + (moy[2] - c[q + 2]) * un) * k1 + gris * .62) * (1 - ol * .34) * (1 - j * .25);
          }
          if (cu && cultive && AG === r.agr && hb.mat[0].userData.cultures) c[w * 3 + 2] += 4; // relu par flore.js : moins d'ocre et de neige sur les cultures
          if (pres) { n0++; reste--; } else n1++;
        }
      }
      envoie(a0, n0); envoie(a1, n1); H.montre[0] = n0 > 0; H.montre[1] = n1 > 0;
    }
  }
  // répartit les pieds d'une espèce entre le niveau proche et le niveau lointain, avec pousse et dévoilement
  function majEspece(r, s, cam, contenu) { // contenu : la liste ou la taille des pieds a changé, pas seulement la caméra
    s.sale = false;
    const v = r.bvis[s.bio], vr = !v ? 1 : G.RM ? (v.t ? 1 : 0) : v.v, a0 = s.lods[0], a1 = s.lods[1];
    const px = s.prox; if (contenu) ombresSales = true; r.omSale = true;
    if (vr <= 0) { a0.count = a1.count = 0; if (px) px.visible = false; for (const it of s.inst) it.k = it.ky = 0; s.montre[0] = s.montre[1] = s.montre[2] = false; return; }
    const ty = s.def.type, lig = ty === 'arbre' || ty === 'arbuste', dl = (D_PLANTE[ty] || D_PLANTE.herbe)[quality] * (lig ? PORTEE.lig : PORTEE.herbe), d2 = dl * dl, max0 = lig ? s.cap : MAX0[ty] || 40;
    const a2 = s.lods[2] || a1, df = Flore.fonte && a2 !== a1 ? Math.max(2, PORTEE.loin * D_LOIN[quality]) : 1e6, df2 = df * df;
    const e0 = a0.instanceMatrix.array, e1 = a1.instanceMatrix.array, e2 = a2.instanceMatrix.array, c0 = a0.instanceColor.array, c1 = a1.instanceColor.array, c2 = a2.instanceColor.array;
    const ep = px && px.instanceMatrix.array, cp = px && px.instanceColor.array, H = s.def.hauteur, ray = Math.max(H * .6, s.def.emprise || .3);
    let n0 = 0, n1 = 0, n2 = 0, np = 0, tr = 1, tg = 1, tb = 1, ub = 0; // tr, tg, tb : teinte de l'usure, multipliée à celle du pied ; ub : palier d'usure rangé dans le bleu
    const DD = r.ouv && r.ouv.dedans, US = r.us[s.bio], uv = US ? US.vq : 0, AGR = auBois(s.bio) ? r.agb : r.agr, AG = AGR && vr >= 1 ? AGR : null;
    const [cl0, cl1, clp] = CLAIR[quality], pMin = lig ? 1 : Math.max(H < .12 ? CLAIR_TAPIS[quality] : clp, Math.min(1, CLAIR_MIN / Math.max(1, s.inst.length)));
    // ligneux : le matériau de la flore lit lui-même l'usure (feuillage gris-brun et clairsemé, bois intact) ; le matériau de secours, non : simple teinte
    const pal = lig && s.F.mat.userData ? s.F.mat.userData.usure | 0 : 0;
    const ecrit = (e, c, w, it, k, ky) => { // k : largeur, ky : hauteur
      const q = w * 16, m = it.m;
      e[q] = m[0] * k; e[q + 1] = m[1] * k; e[q + 2] = m[2] * k; e[q + 3] = 0; e[q + 4] = m[3] * ky; e[q + 5] = m[4] * ky; e[q + 6] = m[5] * ky; e[q + 7] = 0;
      e[q + 8] = m[6] * k; e[q + 9] = m[7] * k; e[q + 10] = m[8] * k; e[q + 11] = 0; e[q + 12] = it.x; e[q + 13] = it.y; e[q + 14] = it.z; e[q + 15] = 1;
      c[w * 3] = it.tint[0] * tr; c[w * 3 + 1] = it.tint[1] * tg; c[w * 3 + 2] = it.tint[2] * tb + ub;
    };
    for (let i = 0; i < s.inst.length; i++) {
      const it = s.inst[i], xn = G.RM ? 1 : (r.introT - it.bt) / .9, xo = vr >= 1 ? 1 : ouvre(v, it.rg); let ky = it.sc * pousseY(xn) * pousseY(xo), k = it.sc * pousseL(xn) * pousseL(xo); it.k = it.ky = ky; it.kl = k; it.ub = 0; it.vu = 1;
      if (ky <= .002) continue;
      if (DD && DD(it.x, it.z, lig)) { it.ky = 0; continue; } // sous un ouvrage : le pied compte toujours, il ne se voit plus
      if (it.ec) { const q = 1 - it.ec; it.ky = ky *= q; it.kl = k *= q; if (q <= .02) { it.ky = 0; continue; } } // pied écarté pour la durée d'une cinématique (mythes.js)
      if (uv > 0) { // plante usée : ternie, brunie, un peu affaissée ; aucun pied n'est retiré ni déplacé
        if (it.pl < 0) it.pl = plageUs(it.x, it.z);
        const ul = usLocale(uv, it.pl), j = lisse(.25, 1, ul);
        if (pal) { tr = tg = tb = 1; ub = 4 * Math.round(ul * pal); ky *= 1 - ul * .06; }
        else if (lig) { tr = 1 - ul * .22; tg = 1 - ul * .42; tb = 1 - ul * .5; ky *= 1 - ul * .06; } // secours : gris-brun sombre, sans jaune
        else { tr = (1 - ul * .3) * (1 + j * .55); tg = (1 - ul * .3) * (1 - j * .14); tb = (1 - ul * .3) * (1 - j * .6); ky *= 1 - ul * .24; }
        it.ky = ky; it.ub = ub;
      } else { tr = tg = tb = 1; ub = 0; }
      it.af = 1; if (AG !== null && AG.pied(s.bio, it, s)) { const q = AG.PL; it.af = q.k; k *= q.k; ky *= q.k; it.ky = ky; it.kl = k; tr *= q.r; tg *= q.g; tb *= q.b; if (cultive && q.sol && s.F.mat.userData && s.F.mat.userData.cultures) ub = 4; } // plante prise dans une parcelle : plus petite, teintée ; ni retirée ni déplacée
      const dx = it.x - cam.x, dy = it.y - cam.y, dz = it.z - cam.z, dd = dx * dx + dy * dy + dz * dz;
      if (pMin < 1 && dd > cl0 * cl0) { // herbacée lointaine : son rang (fixe) décide si elle s'efface
        const pa = 1 - (1 - pMin) * lisse(cl0, cl1, Math.sqrt(dd)), f = clamp((pa - (i * .618034) % 1) / .08 + 1 - (1 - pa) / (1 - pMin) , 0, 1); it.vu = f; if (f <= .02) { it.vu = 0; continue; }
        const g = Math.min(1.4, Math.pow(pa, H < .12 ? -.6 : -.42)); k *= f * g; ky *= f * Math.sqrt(g);
      }
      if (px && MIR.oui && dansLeReflet(it.x, it.y, it.z, H * ky * 1.15, (s.def.emprise || .3) * k, cam)) ecrit(ep, cp, np++, it, k, ky);
      if (!dansLeChamp(it.x, it.y + H * k * .5, it.z, ray * k * 1.3, dd)) continue;
      if (n0 < max0 && dd < d2) ecrit(e0, c0, n0++, it, k, ky); else if (dd < df2) ecrit(e1, c1, n1++, it, k, ky); else ecrit(e2, c2, n2++, it, k, ky);
    }
    // pieds qui meurent : ils brunissent, s'affaissent, puis disparaissent
    if (s.mourants) for (let i = s.mourants.length - 1; i >= 0; i--) {
      const it = s.mourants[i], x = (r.introT - it.mort) / 1.1; tr = tg = tb = 1; ub = 0;
      if (x >= 1 || n1 >= s.cap) { s.mourants.splice(i, 1); continue; }
      const f = easeIO(x), w = n1++; ecrit(e1, c1, w, it, it.sc * (1 - f * .35), it.sc * (1 - f) * (1 - f * .5));
      c1[w * 3] = it.tint[0] * (1 + f * .25); c1[w * 3 + 1] = it.tint[1] * (1 - f * .3); c1[w * 3 + 2] = it.tint[2] * (1 - f * .6);
    }
    envoie(a0, n0); envoie(a1, n1); if (a2 !== a1) envoie(a2, n2); if (px) { envoie(px, np); px.visible = np > 0; } s.montre[0] = n0 > 0; s.montre[1] = n1 > 0; s.montre[2] = n2 > 0;
  }

  // ---------- animaux ----------
  const VOLANTS = { machaon: 1, paon: 1, azure: 1, nacre: 1, apollon: 1, bourdon: 1 }, SAUTEURS = { grenouille: 1 }, PERCHEURS = { mesange: 1, rougegorge: 1, chardonneret: 1, pic: 1, martin: 1 };
  function ciblesPour(r, id, x, z, b) { // b : le milieu où l'animal se trouve (à défaut, le sien)
    const genre = VOLANTS[id] ? 'herbe' : SAUTEURS[id] ? 'flottante' : PERCHEURS[id] ? 'ligneux' : null, L = []; if (!genre) return L;
    for (const sp of r.liste) {
      if (sp.kind !== 'plante' || sp.bio !== (b || BIO[id])) continue;
      const ty = sp.def.type, lig = ty === 'arbre' || ty === 'arbuste'; if (genre === 'ligneux' ? !lig : ty !== genre) continue;
      for (const it of sp.inst) { const d = Math.hypot(it.x - x, it.z - z); if (d < (lig ? 1.6 : ty === 'flottante' ? 1.1 : 1.9)) L.push({ x: it.x, y: it.y + (ty === 'flottante' ? .03 : sp.def.hauteur * it.sc * (lig ? .92 : .85)), z: it.z, d }); }
    }
    return L.sort((a, b) => a.d - b.d).slice(0, 8);
  }
  let NON_VU = null; // f(id) : vrai si le joueur n'a pas encore rencontré cet animal rare ; il n'est alors ni dessiné, ni visable
  function animal(r, id, x, y, z, yaw, graine) {
    // l'animal reçoit la surface où il peut se tenir (l'eau de la mare comprise) et des cibles réelles : fleurs, nénuphars, branches de son milieu
    const s = spOf(r, id, 'animal'), g = r.geo, opt = { hauteurSol: (px, pz) => { const h = r.terrain.hauteur(px, pz); return g.pond && g.dPond(px, pz) < 2.6 ? Math.max(h, WATER_Y) : h; }, graine, cibles: ciblesPour(r, id, x, z) };
    const it = { sp: s, opt, variante: !!(Faune.especes && Faune.especes.variantes || Faune.variantes || []).includes(id), hv: 0, hvv: 0, ht: 0, x, y, z, yaw };
    incarner(r, it);
    s.inst.push(it); s.count++; r.animaux.push(it);
    return it;
  }
  // construit le corps d'un animal et le pose à sa place
  function incarner(r, it) {
    const s = it.sp, id = s.id; let a = null;
    try { a = Faune.creer(id, it.opt); } catch (e) { avert('animal « ' + id + ' »', e); }
    if (!a || !a.objet) a = secFaune().creer(id, it.opt);
    const o = a.objet; o.position.set(it.x, it.y, it.z); if (it.yaw != null) o.rotation.y = it.yaw;
    it.a = a; it.o = o; it.corps = a.corps || o; it.s0 = o.scale.x || 1; it.rc = a.rayonClic || .4; it.om = undefined;
    it.ombre = []; if (!it.variante || it.rc > .6) o.traverse(m => { if (m.isMesh && m.castShadow) it.ombre.push(m); }); // les petites déclinaisons ne portent pas d'ombre
    r.grp.add(o);
    if (a.materiaux && !s.mats) s.mats = a.materiaux.filter(m => m && m.emissive);
  }
  // Qualité abaissée à 0 en cours de partie : les animaux sont refaits avec les modèles légers, à la même place et avec la même graine.
  let fauneFine = true; // faux quand la faune a été préparée pour la qualité 0
  function allegerFaune() {
    if (!fauneFine || quality > 0 || Faune === fauneS) return; fauneFine = false;
    const vieux = new Set();
    for (const k in worlds) for (const it of worlds[k].animaux) { worlds[k].grp.remove(it.o); it.o.traverse(m => { if (m.isMesh) { vieux.add(m.geometry); [].concat(m.material).forEach(x => vieux.add(x)); } }); it.sp.mats = null; }
    try { Faune.init(T, { qualite: 0, mouvementReduit: G.params.get('rm') === '1' }); } catch (e) { avert('la faune', e); Faune = secFaune(); }
    for (const k in worlds) for (const it of worlds[k].animaux) incarner(worlds[k], it);
    vieux.forEach(x => x.dispose());
  }
  // Déplacements entre milieux voisins (mobilite.js) ; sans ce module ou sans données, chaque animal reste autour de son point de pose.
  let partSaison = () => null;
  function mobiliser(r) { r.mob = null; if (!G.mobilite || !D.mobilite || Faune === fauneS) return; try { r.mob = G.mobilite(r, { faune: D.mobilite, usure: b => { const c = USURE[b]; return c ? Math.max(c.sol, c.veg) : 0; }, cibles: (id, x, z, b) => ciblesPour(r, id, x, z, b), saison: () => saisonC, part: () => partSaison() }); r.mob.surFin(m => { finSuivi(m); }); } catch (e) { avert('les déplacements des animaux', e); r.mob = null; } }
  function majMobilite(r, dt) { if (r.mob) try { r.mob.maj(dt, CTX); } catch (e) { avert('les déplacements des animaux', e); r.mob = null; } }
  // Suivi d'un animal par la caméra. PISTE : { it, t } ; t = temps restant (cadrage d'une rencontre), ou Infinity quand le joueur a demandé à le suivre.
  let PISTE = null, piA = 0;
  const lieuDe = (it, v) => { it.corps.getWorldPosition(v); v.y += .3; return v; };
  function finSuivi(motif) { const joueur = PISTE && PISTE.t === Infinity; PISTE = null; if (joueur) { if (R.sel && R.sel.it) R.sel = null; if (cb.suivi) cb.suivi(null, motif || 'geste'); } }
  function lacher(motif) { if (!PISTE) return; if (PISTE.t === Infinity && R.mob && R.mob.suivi()) R.mob.suivre(null, motif); else finSuivi(motif); }
  // Un animal suivi, bas sur pattes, disparaîtrait dans l'herbe : les touffes se couchent autour de lui et devant la caméra. Relu tous les 0,2 unité, dans son milieu seulement.
  function ecarterHerbe(it) {
    const oui = !!it && it.rc < .6 && it.mob && it.mob.F.k < 4; if (!oui && !ECART.r) return; const h = R.herbes, sale = (x, z) => { if (!R.geo.ile) { for (const b in h) h[b].sale = true; return; } for (const q of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) { const b = R.geo.biomeAt(x + q[0], z + q[1]); if (h[b]) h[b].sale = true; } };
    if (!oui) { ECART.r = 0; sale(ECART.x, ECART.z); ECART.x = 1e9; return; }
    lieuDe(it, _v); const dx = camera.position.x - _v.x, dz = camera.position.z - _v.z, l = Math.hypot(dx, dz) || 1, x = _v.x + dx / l * .5, z = _v.z + dz / l * .5;
    if (Math.hypot(x - ECART.x, z - ECART.z) < .2) return; if (ECART.x < 1e8) sale(ECART.x, ECART.z); ECART.r = 1; ECART.x = x; ECART.z = z; sale(x, z);
  }
  function majPiste(dt) {
    ecarterHerbe(PISTE && PISTE.it);
    const P = PISTE; if (!P) { piA = 0; return; } if (R.animaux.indexOf(P.it) < 0) { PISTE = null; return; } if ((P.t -= dt) <= 0) { PISTE = null; return; }
    lieuDe(P.it, _v); if (flight) { flight.q1.copy(_v); return; }
    piA = Math.min(1, piA + dt * .8); const k = G.RM ? 1 : 1 - Math.exp(-dt * 3.2 * piA), c = controls.target; _p.set(c.x, c.y, c.z).lerp(_v, k).sub(c); c.add(_p); camera.position.add(_p); // la caméra garde son angle et sa distance
  }

  function poserAnimaux(r) {
    const g = r.geo, isle = g.ile, has = b => isle || g.mode === b, sol = (x, z) => g.height(x, z);
    if (has('prairie')) {
      const mc = isle ? { x: 1.4 * g.unite, z: -2.8 * g.unite } : { x: 0, z: 0 };
      animal(r, 'machaon', mc.x, sol(mc.x, mc.z), mc.z, null, 1);
      for (let b = 0; b < (isle ? 2 : 3); b++) { const c = isle ? { x: (-4.2 + b * 7) * g.unite, z: (-3.6 + b * 2.2) * g.unite } : { x: -3 + b * 3, z: -2 + b * 2 }; animal(r, 'bourdon', c.x, sol(c.x, c.z), c.z, null, 2 + b); }
    }
    if (has('mare')) {
      animal(r, 'libellule', g.POND.x, WATER_Y, g.POND.z, null, 5);
      const pads = spOf(r, 'nenuphar').inst, p = pads[0] || { x: g.POND.x, z: g.POND.z };
      animal(r, 'grenouille', p.x, WATER_Y + .02, p.z, r.rnd() * 6.28, 6);
    }
    if (has('bocage')) {
      const x = (g.walk[0] + g.walk[1]) / 2, z = g.hedgeZ(x) + g.rows[0] + 1.05;
      animal(r, 'herisson', x, sol(x, z), z, Math.PI / 2, 7);
      const perch = ['aubepine', 'noisetier', 'sureau', 'prunellier'].map(id => spOf(r, id)).filter(s => s.inst.length).map(s => ({ it: s.inst[0], h: s.def.hauteur }))[0];
      if (perch) animal(r, 'mesange', perch.it.x, perch.it.y + perch.h * perch.it.sc * .92, perch.it.z, null, 8); else animal(r, 'mesange', x, sol(x, z) + 1, z, null, 8);
    }
    if (has('foret')) { const c = g.clear; animal(r, 'chevreuil', c.x, sol(c.x, c.z), c.z, .6, 9); }
    // déclinaisons légères : au sol sur un point libre de leur milieu, ou perchées sur un arbre
    const rn = RNG(isle ? 611 : 733), pose = (id, b, test, dy) => { if (!has(b)) return; const p = g.lieu(rn, b, test); if (p) animal(r, id, p.x, p.y + (dy || 0), p.z, rn() * 6.28, 20 + Math.floor(rn() * 90)); };
    const perche = (id, b, sur) => { if (!has(b)) return; const s = r.species[sur], i = s && s.inst[s.inst.length - 1]; if (i) animal(r, id, i.x, i.y + s.def.hauteur * i.sc * .8, i.z, null, 31); else pose(id, b); };
    pose('paon', 'friche'); pose('chardonneret', 'friche'); pose('azure', 'prairie');
    pose('crapaud', 'mare', (x, z, h) => h > WATER_Y + .15); perche('rougegorge', 'bocage', 'sureau');
    perche('pic', 'foret', 'hetre'); pose('cerf', 'foret', (x, z, h) => h > -.2 && Math.hypot(x - g.clear.x, z - g.clear.z) < 3.2 && Math.hypot(x - g.clear.x, z - g.clear.z) > 1.1);
    perche('martin', 'ripisylve', 'saule'); pose('calopteryx', 'ripisylve', (x, z) => g.dStream(x, z) < 1.1);
    pose('pelodyte', 'marais', (x, z, h) => g.rive(x, z) < 8.5 && h > -.36); pose('avocette', 'marais', (x, z, h) => h > -.56 && h < -.38); pose('leste', 'marais', (x, z, h) => g.rive(x, z) < 9 && h > -.4);
    pose('rousse', 'tourbiere'); pose('nacre', 'tourbiere'); pose('chamois', 'montagne', (x, z, h) => h > g.hm && h < 2.6 * g.hm); pose('apollon', 'montagne', (x, z, h) => h > .8 * g.hm && h < 2.4 * g.hm);
    pose('lynx', 'foret', (x, z, h) => h > -.2 && Math.hypot(x - g.clear.x, z - g.clear.z) < 4.5 && Math.hypot(x - g.clear.x, z - g.clear.z) > 1.8); // en dernier : les autres gardent leur place
  }

  // ---------- terres abîmées : l'état de départ des milieux fermés, puis leur restauration ----------
  // r.avant[b] : c = couleurs restaurées, h = relief restauré (0 à 1), o = objets posés sur la terre abîmée
  function regleAvant(r, b, net) {
    const a = r.avant[b], bouge = r.terrain.restaurer(b, a.c, a.h, net);
    if (a.c < 1 && !a.o && a.o !== null) { try { a.o = G.avantObjets(b, r.geo, r.terrain.hauteurAvant); } catch (e) { avert('la terre abîmée « ' + b + ' »', e); a.o = null; } if (a.o) r.grp.add(a.o.objet); }
    if (a.o) { a.o.regler(1 - easeIO(clamp(Math.max(a.c * 1.4, a.h * 1.5), 0, 1))); if (a.c >= 1) { r.grp.remove(a.o.objet); a.o.liberer(); a.o = null; } }
    if (bouge) { ombresSales = true; if (r.herbes[b]) r.herbes[b].sale = true; }
  }
  function majAvant(r, dt) {
    let actif = false;
    for (const b in r.avant) {
      const a = r.avant[b], v = r.bvis[b], w = r.works && r.works.b === b && !r.works.ending ? r.works : null;
      const ch = v.t ? 1 : w && (b === 'mare' || b === 'marais') ? w.p * .85 : 0, cc = v.t ? 1 : 0;
      if (a.c === cc && a.h === ch) continue;
      if (v.t && v.delay > 0) continue;
      const pas = G.RM ? 9 : dt; actif = true;
      a.h = a.h < ch ? Math.min(ch, a.h + pas / 1.4) : ch; a.c = a.c < cc ? Math.min(cc, a.c + pas / 3) : cc;
      regleAvant(r, b);
    }
    return actif;
  }

  // ---------- emprise des milieux : cadrage, élimination hors champ ----------
  function zoner(r) {
    const g = r.geo, pts = {}, rnd = r.rnd;
    for (let x = -g.W + .4; x < g.W; x += 1.35 * g.ech) for (let z = -g.DP + .4; z < g.DP; z += 1.35 * g.ech) {
      const jx = x + lerp(-.45, .45, rnd()), jz = z + lerp(-.45, .45, rnd());
      if (g.sdBox(jx, jz) > -.3 || g.rive(jx, jz) > 12.6) continue; // l'eau libre de l'étang ne compte pas
      const b = g.biomeAt(jx, jz); (pts[b] = pts[b] || []).push({ x: jx, z: jz, r: 1.15 });
    }
    r.bbox = {}; r.sph = {}; 
    for (const b in pts) {
      const bb = r.bbox[b] = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
      pts[b].forEach(p => { bb.x0 = Math.min(bb.x0, p.x); bb.x1 = Math.max(bb.x1, p.x); bb.z0 = Math.min(bb.z0, p.z); bb.z1 = Math.max(bb.z1, p.z); });
      const haut = b === 'montagne' ? 3.5 * g.hm : 1.5;
      r.sph[b] = { c: new T.Vector3((bb.x0 + bb.x1) / 2, haut, (bb.z0 + bb.z1) / 2), r: Math.hypot(bb.x1 - bb.x0, bb.z1 - bb.z0) / 2 + 5 + haut, vu: true };
    }
  }

  // ---------- anneaux au sol et copie surlignée (survol, sélection) ----------
  function anneau(couleur, k) {
    const m = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, uniforms: { uCol: { value: couleur }, uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: 'varying vec2 vUv; uniform vec3 uCol; uniform float uA; void main(){ float r = length( vUv - .5 ) * 2.; float a = smoothstep( 1., .97, r ) * smoothstep( ' + k.toFixed(2) + ', ' + (k + .06).toFixed(2) + ', r ) * .8 + smoothstep( 1., .2, r ) * .10; gl_FragColor = vec4( uCol, a * uA );\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'
    }));
    m.visible = false; m.renderOrder = 3; m.frustumCulled = false; return m;
  }

  function makeWorld(mode) {
    const g = G.geo(mode), isle = g.ile, rnd = RNG(isle ? 11 : 97 + mode.length * 13);
    const r = { mode, geo: g, rnd, grp: new T.Group(), species: {}, liste: [], animaux: [], herbes: {}, herbeN: 0, bvis: {}, taken: [], place: {}, works: null, sel: null, introT: 0, building: true, lodPos: new T.Vector3(1e9, 0, 0), lodDir: new T.Vector3(), avant: {} };
    r.terrain = G.terrain.creer(g, { qualite: quality, rnd }); r.grp.add(r.terrain.objet);
    r.eau = G.eau.creer(g, r.terrain, { qualite: quality }); r.grp.add(r.eau.objet);
    D.biomes.forEach(b => { r.bvis[b.id] = { v: isle ? 0 : 1, t: isle ? 0 : 1, delay: 0 }; });
    semerPlantes(r); semerHerbe(r); poserAnimaux(r); zoner(r); mobiliser(r);
    r.hoverRing = anneau(new T.Color(1.9, 1.7, 1.2), .88); r.selRing = anneau(new T.Color(1.9, 1.9, 1.9), .9); r.grp.add(r.hoverRing, r.selRing);
    r.surb = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial()); r.surb.visible = false; r.surb.matrixAutoUpdate = false; r.surb.frustumCulled = false; r.grp.add(r.surb);
    const sol = (x, z) => Math.max(r.terrain.hauteur(x, z), WATER_Y);
    r.decor = G.decor.creer(g, { qualite: quality, renderer, materiauSol: G.terrain.materiauSol, terrain: r.terrain, vue: PAYSAGE }); r.grp.add(r.decor.objet);
    const dedans = (x, z) => g.sdBox(x, z) < -.4;
    r.ambiance = fx('ambiance', { emprise: { x0: -g.W, x1: g.W, z0: -g.DP, z1: g.DP, y0: .3, y1: 4.8 }, hauteurSol: sol, dedans, geo: g }); r.grp.add(r.ambiance.objet);
    r.signes = G.signes ? G.signes(g) : null; if (r.signes) r.grp.add(r.signes.objet);
    semerUsure(r);
    r.building = false; r.eau.pondT = r.eau.pondK = 1; r.eau.streamT = r.eau.streamK = 1; r.eau.peatT = r.eau.peatK = 1;
    return r;
  }

  // ---------- interaction : rayon de la souris contre des volumes de clic élargis, puis contre le sol ----------
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let hov = null, pend = null, down = null;
  const keyOf = h => !h ? '' : h.biome ? 'b:' + h.biome : h.sp.id + ':' + (h.sp.kind === 'animal' ? h.sp.inst.indexOf(h.it) : h.idx);
  function surface(x, z) {
    let h = R.terrain.hauteur(x, z);
    const m = R.eau.mare; if (m && m.visible && R.geo.dPond(x, z) < 3.4) h = Math.max(h, m.position.y);
    return h;
  }
  function toucheSol(o, d) {
    const g = R.geo, haut = 9.6 * g.hm, bas = -1.6;
    if (d.y >= 0 && o.y > haut) return null;
    let t = d.y < 0 && o.y > haut ? (haut - o.y) / d.y : 0, tp = t;
    const fin = Math.min(260, d.y < 0 ? (bas - o.y) / d.y : 260);
    for (; t <= fin; t += .2) {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (g.sdBox(x, z) < 0 && o.y + d.y * t <= surface(x, z)) {
        let a = tp, b = t;
        for (let i = 0; i < 7; i++) { const m = (a + b) / 2, mx = o.x + d.x * m, mz = o.z + d.z * m; if (g.sdBox(mx, mz) < 0 && o.y + d.y * m <= surface(mx, mz)) b = m; else a = m; }
        return b;
      }
      tp = t;
    }
    return null;
  }
  function sphere(o, d, cx, cy, cz, rad) { // distance le long du rayon, ou -1
    const ox = cx - o.x, oy = cy - o.y, oz = cz - o.z, tca = ox * d.x + oy * d.y + oz * d.z; if (tca < 0) return -1;
    const d2 = ox * ox + oy * oy + oz * oz - tca * tca, r2 = rad * rad; if (d2 > r2) return -1;
    return tca - Math.sqrt(r2 - d2);
  }
  function hitAt(cx, cy) {
    const rc = renderer.domElement.getBoundingClientRect();
    ndc.set((cx - rc.left) / rc.width * 2 - 1, -(cy - rc.top) / rc.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin.clone().sub(R.grp.position), d = ray.ray.direction;
    const tSol = toucheSol(o, d), px = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, rc.height);
    let best = null, tBest = tSol == null ? 1e9 : tSol + .12;
    for (const s of R.liste) {
      if (locked(s.bio)) continue;
      if (s.kind === 'plante') {
        const def = s.def, petit = def.type === 'herbe' || def.type === 'flottante';
        for (let i = 0; i < s.inst.length; i++) {
          const it = s.inst[i]; if (!(it.k > .3)) continue;
          const ox = it.x - o.x, oy = it.y - o.y, oz = it.z - o.z, tca = ox * d.x + oy * d.y + oz * d.z; if (tca < 0) continue;
          const H = def.hauteur * it.k, rad = Math.max((def.rayonClic || def.emprise || .25) * it.k, petit ? Math.min(.4, tca * px * 9) : 0);
          const d2 = ox * ox + oy * oy + oz * oz - tca * tca; if (d2 > (H + rad) * (H + rad)) continue;
          const y0 = Math.min(rad * .8, H * .5), y1 = Math.max(H - rad * .8, H * .5), n = Math.max(1, Math.ceil((y1 - y0) / rad) + 1);
          for (let k = 0; k < n; k++) { const t = sphere(o, d, it.x, it.y + (n > 1 ? lerp(y0, y1, k / (n - 1)) : (y0 + y1) / 2), it.z, rad); if (t >= 0 && t < tBest) { tBest = t; best = { sp: s, it, idx: i }; } }
        }
      } else if (visOf(R, s.bio) > .5) for (const it of s.inst) {
        if (it.kc < .4 || NON_VU && NON_VU(it.sp.id)) continue; // caché dans son abri, ou jamais rencontré
        it.corps.getWorldPosition(_v).sub(R.grp.position);
        const dist = _v.distanceTo(o), t = sphere(o, d, _v.x, _v.y, _v.z, Math.max(it.rc * it.o.scale.x / it.s0, Math.min(.6, dist * px * 13)));
        if (t >= 0 && t < tBest) { tBest = t; best = { sp: s, it }; }
      }
    }
    if (best) { best.point = o.clone().addScaledVector(d, tBest); return best; }
    if (tSol == null) return null;
    const p = o.clone().addScaledVector(d, tSol), b = R.geo.biomeAt(p.x, p.z);
    return { biome: b, locked: locked(b), point: p };
  }
  function anchorOf(h) {
    if (!h) return null;
    if (h.biome) return h.point;
    if (h.sp.kind === 'animal') { h.it.corps.getWorldPosition(_v).sub(R.grp.position); return { x: _v.x, y: surface(_v.x, _v.z), z: _v.z }; }
    return h.it;
  }
  function setHover(h, cx, cy) {
    const k = keyOf(h), changed = k !== keyOf(hov);
    if (changed) {
      if (hov && hov.sp) { hov.sp.glowT = 0; if (hov.sp.kind === 'animal') hov.it.ht = 0; }
      hov = h; R.surb.visible = false;
      if (h && h.sp) { h.sp.glowT = 1; if (h.sp.kind === 'animal') h.it.ht = 1; }
      renderer.domElement.style.cursor = h ? 'pointer' : 'grab'; demande();
    }
    if (h) { const a = anchorOf(h); R.hoverRing.position.set(a.x, Math.max(a.y || 0, h.biome ? -9 : WATER_Y) + .04, a.z); R.hoverRing.userData.r = h.biome ? 1.7 * R.geo.unite : h.sp.kind === 'animal' ? Math.max(.4, h.it.rc * 1.1) : Math.max(.3, (h.sp.def.emprise || .25) * h.it.sc * 1.35); }
    if (cb.hover) cb.hover(h ? (h.biome ? { id: h.biome, kind: 'biome', locked: h.locked } : { id: h.sp.id, kind: h.sp.kind }) : null, cx, cy);
  }
  // Après une observation, la caméra revient d'elle-même là où elle était. Tout geste du joueur (souris, doigt, molette, clavier) l'annule.
  let retour = null, vueAvant = null; const ATTENTE = 5;
  const vueActuelle = () => { const p = camera.position.clone(), q = controls.target.clone(); if (flight) { const F = flight, d = Math.exp(F.l1), a = F.a0 + F.da, c = Math.cos(F.e1); q.copy(F.q1); p.set(q.x + Math.sin(a) * c * d, q.y + Math.sin(F.e1) * d, q.z + Math.cos(a) * c * d); } return { p, q, m: R.mode }; };
  function majRetour(dt) {
    if (!retour || flight || oro) return; if (retour.v.m !== R.mode) { retour = null; return; }
    retour.t -= dt; if (retour.t > 0) { demande(1); return; }
    const v = retour.v; retour = null; const d = v.p.clone().sub(v.q); select(null); flyTo(v.q, d.length(), d, 2.4);
  }
  // un geste qui reprend la main sur la caméra : tout ce qui touche l'image, et les touches du clavier hors des boutons et de la lecture d'une fiche
  const gesteDeScene = e => e.type === 'keydown' ? !/^(Tab|Shift|Control|Alt|Meta)$/.test(e.key) && !(e.target.closest && e.target.closest('button,a,summary,.fiche')) || e.key === 'Escape' : e.target === renderer.domElement;
  function onMove(e) { if (!mythes || !mythes.actif) pend = e; }
  function onDown(e) { if (mythes && mythes.actif) return; down = { x: e.clientX, y: e.clientY }; dernGeste = clock.elapsedTime; if (flight && !oro && R.introT > 3 && !G.RM) { flight = null; controls.enabled = true; } } // un geste reprend la main sur un vol de caméra
  function onUp(e) {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null;
    const h = hitAt(e.clientX, e.clientY);
    if (!h) { const id = R.parc && cb.parcelle ? R.parc.touche(ray.ray.origin.clone().sub(R.grp.position), ray.ray.direction) : null; if (id) cb.parcelle(id); return; } // une terre autour du domaine
    const a = anchorOf(h), p = { x: a.x, y: a.y || 0, z: a.z };
    select(p, h.biome ? 2.6 * R.geo.unite : h.sp.kind === 'animal' ? 1 : Math.max(.5, (h.sp.def.emprise || .3) * 2.2)); if (h.sp && h.sp.kind === 'animal') R.sel.it = h.it;
    if (cb.pick) cb.pick(h.biome ? { id: h.biome, kind: 'biome', locked: h.locked } : { id: h.sp.id, kind: h.sp.kind });
    const t = new T.Vector3(p.x, p.y + .5, p.z);
    flyTo(controls.target.clone().lerp(t, .35), camera.position.distanceTo(controls.target), null, .9);
  }
  function select(a, size) {
    demande();
    if (!a) { R.sel = null; return; }
    R.sel = { a, size: size || 1 };
    R.selRing.position.set(a.x, Math.max(a.y || 0, WATER_Y) + .05, a.z);
  }

  // ---------- caméra ----------
  function flyTo(target, dist, dir, dur) {
    const tg = target.clone(); retour = null; lacher('vol'); // tout autre vol remplace le retour prévu et le suivi d'un animal
    const d = (dir ? dir.clone() : camera.position.clone().sub(controls.target)).normalize();
    const pos = tg.clone().addScaledVector(d, dist);
    demande(4);
    if (G.RM) { controls.target.copy(tg); camera.position.copy(pos); controls.update(); return; }
    const o0 = camera.position.clone().sub(controls.target), d0 = Math.max(.1, o0.length()), a0 = Math.atan2(o0.x, o0.z), a1 = Math.atan2(d.x, d.z); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    flight = { t: 0, dur: dur || 1.6, q0: controls.target.clone(), q1: tg, l0: Math.log(d0), l1: Math.log(dist), a0, da, e0: Math.asin(clamp(o0.y / d0, -1, 1)), e1: Math.asin(clamp(d.y, -1, 1)), recul: clamp(tg.distanceTo(controls.target) / 12, 0, 1), debut: clock.elapsedTime };
  }
  // Cadrage : sur l'île, la caméra englobe seulement les milieux débloqués.
  function frameBox() {
    if (!R.geo.ile || !R.bbox) return null;
    const bb = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; let any = false, mt = false;
    for (const b in R.bbox) if (R.bvis[b] && R.bvis[b].t) { const q = R.bbox[b]; any = true; if (b === 'montagne') mt = true; bb.x0 = Math.min(bb.x0, q.x0); bb.x1 = Math.max(bb.x1, q.x1); bb.z0 = Math.min(bb.z0, q.z0); bb.z1 = Math.max(bb.z1, q.z1); }
    if (!any) return null;
    bb.mt = mt; return bb;
  }
  // la caméra du joueur va jusqu'aux ouvrages bâtis hors du domaine, le port compris ; sans eux, ses bornes sont celles d'avant
  function bornes(r, bb) { const e = bb && r.ouv && r.ouv.etendue(); return e ? Object.assign(bb, { x0: Math.min(bb.x0, e.x0 - 1), x1: Math.max(bb.x1, e.x1 - 3), z0: Math.min(bb.z0, e.z0 + 3), z1: Math.max(bb.z1, e.z1 - 3) }) : bb; }
  const HAM_VUE0 = [[-3, 6, 1.08], [-5, 5, 1.25]], HAM_VUE4 = [[-4, 12, 1.24], [-6, 10, 1.38]], hamVue = i => (HAM.niveau > 3 ? HAM_VUE4 : HAM_VUE0)[i], // à partir du niveau 4, le village est plus grand : on recule encore
    parHameau = () => !!(R.geo.ile && R.ham && HAM && HAM.niveau); // [décalage x, décalage z, recul], écran large puis écran en hauteur
  const friche = bb => bb ? clamp((bb.x0 + 2) / 11, 0, 1) : 0; // 1 quand seule la friche, à l'opposé du hameau, est ouverte : on recule et on décale davantage
  const homeT = () => {
    const bb = frameBox();
    // ampleur : 0 au début de la partie, 1 quand toute la parcelle est ouverte. On vise alors plus près de la caméra : les champs montent dans l'image, l'étang y prend moins de place.
    const haut = camera.aspect < .8, V = haut ? PORTRAIT : LARGE, ampleur = bb ? clamp((bb.x1 - bb.x0 - 21) / 37, 0, 1) : 0, k = haut ? lerp(1, -5, ampleur) : bb ? lerp(2.2, -6, ampleur) : 0, dx = haut ? 3 * ampleur : 0;
    const h = parHameau() ? hamVue(+haut) : null; // le hameau, devant la parcelle, entre dans l'image
    if (bb) return new T.Vector3((bb.x0 + bb.x1) / 2 - V.x * k + dx + (h ? h[0] - 8 * friche(bb) : 0), bb.mt ? 1 : .2, (bb.z0 + bb.z1) / 2 - V.z * k + (h ? h[1] : 0));
    return new T.Vector3(0, R.geo.mode === 'montagne' ? 1.6 : .3, 0);
  };
  // Écran en hauteur (téléphone tenu droit) : on regarde l'île dans sa longueur et on recule juste assez pour que sa largeur tienne.
  const PAYSAGE = new T.Vector3(.40, .36, .84).normalize(), PORTRAIT = new T.Vector3(.46, .62, .68).normalize(), VISITE = new T.Vector3(.36, .62, .76).normalize(), LARGE = new T.Vector3(.36, .60, .80).normalize(); // LARGE : la parcelle vue d'un écran large, un peu plus en plongée
  const homeDist = () => homeDist0() * (parHameau() ? hamVue(+(camera.aspect < .8))[2] * (1 + (camera.aspect < .8 ? .05 : .3) * friche(frameBox())) : 1);
  const homeDist0 = () => {
    const bb = frameBox(), el = renderer.domElement.parentElement, vrai = (el.clientWidth - insetPx) / (el.clientHeight || 1), asp = Math.max(.5, vrai);
    homeDir.copy(vrai < .8 ? R.geo.ile ? PORTRAIT : VISITE : R.geo.ile ? LARGE : PAYSAGE);
    if (vrai < .8 && bb) {
      const c = homeT(), dr = new T.Vector3(homeDir.z, 0, -homeDir.x).normalize(), v = new T.Vector3(), k = Math.tan(camera.fov * Math.PI / 360) * vrai; let D = 15;
      for (const x of [bb.x0, bb.x1]) for (const z of [bb.z0, bb.z1]) { v.set(x, 0, z).sub(c); D = Math.max(D, v.dot(homeDir) + Math.abs(v.dot(dr)) / k); }
      return clamp(D * .52, 15, 80); // le décor continue : inutile de montrer toute la largeur
    }
    if (vrai < .8 && !R.geo.ile) return R.geo.home * 1.65; // visite, téléphone tenu droit : on s'approche, les bords débordent un peu et le milieu remplit la place libre
    if (bb) { const w = bb.x1 - bb.x0 + 3, d = bb.z1 - bb.z0 + 3, need = Math.max(w / Math.min(asp, 1.8), d * 1.2) * .77 + 2; return clamp(need, 14, R.geo.home * Math.max(1, 1.55 / asp)); }
    return R.geo.home * Math.max(1, 1.55 / asp);
  };
  function intro(fromFar) {
    controls.target.copy(homeT());
    const d = homeDist();
    camera.position.copy(homeT()).addScaledVector(homeDir, d * (fromFar ? 1.9 : 1.5)).add(new T.Vector3(fromFar ? -10 : -6, fromFar ? 10 : 6, 0));
    flight = null;
    flyTo(homeT(), d, homeDir, fromFar ? 2.8 : 2.2);
  }
  function applyInset() {
    const el = renderer.domElement.parentElement, w = el.clientWidth, h = el.clientHeight;
    const dy = w / h < .8 ? Math.round(h * .14) : 0; // téléphone tenu droit : le haut de l'écran est pris par les bandeaux, l'image descend d'autant
    if (insetCur > .5 || dy) camera.setViewOffset(w + insetCur, h, insetCur, -dy, w, h); else camera.clearViewOffset();
    if (R) R.lodPos.set(1e9, 0, 0);
  }
  function resize() {
    const el = renderer.domElement.parentElement, w = el.clientWidth || 2, h = el.clientHeight || 2;
    const avant = camera.aspect < .8, change = R && R === worlds.ile && avant !== (w / h < .8);
    rendu.taille(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); applyInset(); demande(4);
    if (change) { const d = homeDist(); flyTo(homeT(), d, homeDir, 1.2); } // l'écran vient de pivoter : on recadre
  }

  // ---------- relief de la montagne (0 = plaine, 1 = montagne) ----------
  function setMountain(k) {
    const r = worlds.ile; if (!r) return;
    if (k !== r.terrain.mtK) r.liste.forEach(s => { if (s.kind === 'plante') s.inst.forEach(it => { if (it.yH != null) { it.y = it.yH - it.dm * (1 - k); s.sale = true; } }); });
    for (const b in r.herbes) r.herbes[b].sale = true;
    r.terrain.definirMontagne(k); r.eau.definirMontagne(k); if (r.decor) r.decor.definirMontagne(k); demande();
  }

  // ---------- chantiers ----------
  function retireChantier(r) { const w = r.works; if (!w) return; r.grp.remove(w.ch.objet); if (w.ch.liberer) { try { w.ch.liberer(); } catch (e) { /* rien */ } } r.works = null; }
  function startWorks(b) {
    const r = worlds.ile, c = CENTERS[b]; if (!r || !c) return;
    retireChantier(r);
    const arbres = b === 'foret' ? r.species.chene.inst.concat(r.species.hetre.inst).map(i => ({ x: i.x, y: i.y, z: i.z })) : [];
    const g = r.geo; let trace;
    if (b === 'ripisylve') trace = g.STREAM.slice(0, 7).map(p => [p[0], p[1]]);
    if (b === 'marais') trace = g.CHENAUX[0].map(p => [p[0], p[1]]);
    if (b === 'bocage') { trace = []; for (let x = g.hx0 + .4; x <= g.hx1; x += 1.2) trace.push([x, g.hedgeZ(x)]); }
    const ch = fx('chantier', b, { x: c[0], z: c[1], hauteurSol: (x, z) => r.terrain.hauteur(x, z, true), trace, geo: g, arbres, niveauEau: WATER_Y, creuse: true, breche: G.BRECHE });
    r.works = { b, ch, p: 0, fade: 1, ending: false }; r.grp.add(ch.objet); demande();
  }

  // ---------- cinématique : la naissance de la montagne ----------
  let oro = null, mythes = null; // mythes : cadre des cinématiques des animaux mythiques (mythes.js)
  const BEATS = (G.effets && G.effets.etapesOrogenese) || [0, 2.6, 8, 12.5, 17, 21]; // la table est dans orogenese.js ; les nombres ne servent que si les effets manquent
  function startOrogeny(cbs) {
    const r = worlds.ile, MT = r.geo.MT;
    oro = { t: 0, fx: null, beat: -1, cbs: cbs || {}, unlocked: false, shake: 0, sx: null, sz: 0, mtVu: false, sol: u.uSoleilDir.value.clone(), rail: null };
    oro.fx = fx('orogenese', { centre: { x: MT.x, y: 0, z: MT.z }, definirMontagne: k => { oro.mtVu = true; setMountain(k); }, secousse: (f, x, z) => { oro.shake = f || 0; oro.sx = x == null ? null : x; oro.sz = z || 0; }, hauteurSol: (x, z) => r.terrain.hauteur(x, z), profondeur: -15.5, geo: r.geo }); // les plaques passent loin sous la parcelle
    r.grp.add(oro.fx.objet);
    setMountain(0);
    // rail de caméra : six poses clés (une par temps du récit), lissées ; créé une fois, évalué à chaque image dans stepOrogeny.
    // Départ de la vue du moment ; travelling bas le long de la parcelle ; contre-plongée au choc ; montée en arc autour du sommet.
    // Écran en hauteur : chaque pose recule de 70 % pour que le massif tienne dans la largeur.
    flight = null;
    const haut = camera.aspect < .8, P = [camera.position.clone()], Q = [controls.target.clone()];
    const eU = r.geo.unite, cle = (px, py, pz, tx, ty, tz) => { const q = new T.Vector3(tx, ty, tz).multiplyScalar(eU), p = new T.Vector3(px, py, pz).multiplyScalar(eU); // poses écrites en unités de carte
      if (haut) { p.sub(q).multiplyScalar(1.7).add(q); p.y = Math.max(p.y, py + 1.5); } P.push(p); Q.push(q); };
    cle(-10, 6, 19, 2, .8, -2);
    const mx = MT.x / eU, mz = MT.z / eU;
    cle(8, 7.4, 18.5, mx - 1, 2.4, mz); // assez haut pour voir le pied du massif par-dessus la haie
    cle(mx - 11, 7.6, mz + 16, mx, 3, mz);
    cle(mx - 2, 9, mz + 21, mx, 3.8, mz);
    cle(mx + 9, 11.5, mz + 20, mx - 1, 3.2, mz);
    oro.rail = { p: new T.CatmullRomCurve3(P), q: new T.CatmullRomCurve3(Q), P, Q };
  }
  function endOrogeny() {
    if (!oro) return;
    const done = oro.cbs.done, r = worlds.ile;
    if (oro.fx.terminer) { try { oro.fx.terminer(); } catch (e) { /* rien */ } }
    r.grp.remove(oro.fx.objet); if (oro.fx.liberer) { try { oro.fx.liberer(); } catch (e) { /* rien */ } }
    setMountain(1);
    if (!oro.unlocked) { r.bvis.montagne.t = 1; r.bvis.montagne.delay = 0; }
    r.grp.position.x = r.grp.position.z = 0;
    oro = null; ciel.soleilLibre(null);
    if (R === worlds.ile) flyTo(homeT(), homeDist(), homeDir, G.RM ? .1 : 2.2);
    if (done) done();
  }
  function stepOrogeny(t, dt) {
    const o = oro, RM = G.RM, r = worlds.ile; o.t += dt; // même durée avec ou sans mouvement réduit
    o.mtVu = false;
    try { o.fx.maj(t, dt); } catch (e) { avert("l'orogenèse", e); }
    if (!oro) return; // la mise en scène a pu demander la fin
    if (o.fx.temps != null) o.t = o.fx.temps; // une seule horloge : celle de la mise en scène
    const T0 = o.t, N = BEATS.length - 1;
    if (!o.mtVu) setMountain(easeIO(clamp((T0 - BEATS[2]) / 9, 0, 1)));
    let b = 0; for (let i = N; i >= 0; i--) if (T0 >= BEATS[i]) { b = i; break; }
    if (o.beat < b) { o.beat = b; if (o.cbs.beat) o.cbs.beat(b); }
    if (o.cbs.temps) o.cbs.temps(T0);
    // secousse : décalages de bruit lissé fournis par la mise en scène (à défaut, un tremblement simple)
    const shake = RM ? 0 : clamp(o.shake, 0, .4);
    if (o.sx == null) { r.grp.position.x = Math.sin(t * 43) * shake; r.grp.position.z = Math.cos(t * 37) * shake; }
    else { r.grp.position.x = RM ? 0 : clamp(o.sx, -.4, .4); r.grp.position.z = RM ? 0 : clamp(o.sz, -.4, .4); }
    // soleil : une seule lente course des ombres, aller puis retour, sur toute la séquence (aucun clignotement)
    const TS = BEATS[N] - .5;
    if (!RM && T0 < TS) {
      const k = T0 / TS, a = Math.sin(k * Math.PI * 2) * 1.05, bas = Math.sin(k * Math.PI), ca = Math.cos(a), sa = Math.sin(a), s = o.sol;
      ciel.soleilLibre(_v.set(s.x * ca - s.z * sa, s.y * (1 - .3 * bas * bas), s.x * sa + s.z * ca), 1 - .18 * bas * bas, 1 - .1 * bas * bas);
    } else if (!o.jour) { o.jour = true; ciel.soleilLibre(null); }
    if (T0 >= BEATS[4] && !o.unlocked) { o.unlocked = true; r.bvis.montagne.t = 1; r.bvis.montagne.delay = .3; }
    // caméra : jusqu'au retour, elle suit le rail sans jamais s'arrêter ; en mouvement réduit, un plan fixe par temps du récit
    if (T0 >= BEATS[N]) { if (!o.home) { o.home = true; flyTo(homeT(), homeDist(), homeDir, RM ? .1 : 3); } }
    else {
      const ra = o.rail;
      if (RM) { camera.position.copy(ra.P[b]); controls.target.copy(ra.Q[b]); camera.lookAt(controls.target); }
      else {
        const f = (T0 - BEATS[b]) / (BEATS[b + 1] - BEATS[b]), k = (b + f * .45 + f * f * (3 - 2 * f) * .55) / N; // ralentit aux poses clés sans s'y arrêter
        flight = null; ra.p.getPoint(k, camera.position); ra.q.getPoint(k, controls.target); camera.lookAt(controls.target);
      }
    }
    if (T0 >= 25) endOrogeny();
  }

  // ---------- achats : ajouter ou retirer une plante dans un monde ----------
  function addIn(r, id) {
    const s = r.species[id];
    if (!s || s.kind !== 'plante' || (r.bvis[s.bio] && r.bvis[s.bio].t < 1)) return false;
    const ty = s.def.type, herbe = ty === 'herbe' || ty === 'flottante';
    if (herbe && s.inst.length >= s.n0 + 80) return false;
    const p = (r.place[id] && r.place[id]()) || spot(r, s.bio);
    if (!p) return false;
    ajoute(r, s, p); demande(); return true;
  }
  // Retire le dernier pied ajouté d'une espèce (mort de plantes en mode Exigeant).
  function removeIn(r, id) {
    const s = r.species[id]; if (!s || s.kind !== 'plante' || s.count <= 0 || !s.inst.length) return false;
    const it = s.inst.pop(); s.count--; s.sale = true;
    if (!G.RM && r === R) { it.mort = r.introT; (s.mourants = s.mourants || []).push(it); s.animFin = Math.max(s.animFin, r.introT + 1.3); }
    if (hov && hov.it === it) { hov = null; r.surb.visible = false; }
    demande(); return true;
  }

  let ravageC = null; const this_ravage = id => window.SylveScene.ravage(id);
  // ---------- changement de monde ----------
  function enterWorld(mode) {
    if (R && R.mode === mode) return;
    if (mythes) mythes.stop();
    if (hov) setHover(null);
    lacher('monde');
    if (R) {
      viderFile(R);
      scene.remove(R.grp);
      const old = R.mode;
      if (old !== 'ile') { // on ne garde en mémoire que l'île ; un milieu se reconstruit à la visite suivante
        if (R.mob) R.mob.liberer(); R.terrain.liberer(); R.eau.liberer(); if (R.decor) R.decor.liberer();
        R.liste.forEach(s => libere(R, s)); for (const k in R.ombres) R.ombres[k].im.dispose();
        // géométries propres à ce monde : anneaux, pollen et rayons, pluie, essaim et halo (les matériaux sont laissés : leurs programmes resservent)
        [R.hoverRing, R.selRing, R.ambiance && R.ambiance.objet, R.signes && R.signes.objet].forEach(o => { if (o) o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); });
        for (const b in R.herbes) R.herbes[b].im.forEach(im => im.dispose());
        if (R.agr) { R.agr.liberer(); R.agr = null; } if (R.agb) { R.agb.liberer(); R.agb = null; }
        delete worlds[old];
      }
    }
    let r = worlds[mode];
    if (!r) { // reconstruit le milieu, puis rejoue les plants achetés pendant les visites précédentes
      r = worlds[mode] = makeWorld(mode);
      const e = extra[mode] || {};
      for (const id in e) for (let i = 0; i < Math.min(e[id], 80); i++) addIn(r, id);
    }
    R = r; scene.add(R.grp); if (!r.geo.ile) semerPratiques(r);
    R.introT = 0; R.sel = null; R.lodPos.set(1e9, 0, 0);
    R.liste.forEach(s => { if (s.kind !== 'plante') return; s.animFin = 0; s.inst.forEach(it => { it.bt = 1.1 + it.d * .045; s.animFin = Math.max(s.animFin, it.bt + .8); }); s.sale = true; });
    cadrerOmbres(true);
    if (ravageC) this_ravage(ravageC);
    intro(false); demande(6);
  }

  // ---------- qualité ----------
  // Qualité basse : les ligneux perdent leurs dernières houppes (elles sont rangées de la plus utile à la moins utile).
  function reglerModeles() { for (const id in FL) for (const g of FL[id].g) if (g.userData.bas) g.setDrawRange(0, quality === 0 ? g.userData.bas : Infinity); }
  function appliquerQualite(q) {
    quality = clamp(q, 0, rendu.qMax);
    rendu.definirQualite(quality); cadrerOmbres(true); ciel.qualite();
    if (quality === 0) for (const k in worlds) worlds[k].eau.sansReflet();
    reglerModeles(); allegerFaune(); compterCultures();
    for (const k in worlds) { const r = worlds[k]; r.terrain.qualite(quality); monterOmbres(r); if (r.agr) r.agr.qualite(quality); if (r.agb) r.agb.qualite(quality); if (r.ham) r.ham.qualite(quality); if (r.parc) r.parc.qualite(quality); if (r.ouv) r.ouv.qualite(quality); for (const s of r.liste) if (s.prox) { if (quality) s.prox.geometry = modeleReflet(s); else { r.grp.remove(s.prox); s.prox.dispose(); s.prox = null; } }
      r.lodPos.set(1e9, 0, 0); if (r.ambiance) r.ambiance.objet.visible = quality > 0; }
    scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    demande(6);
  }
  // Qualité automatique. Si l'image met plus de 22 ms en moyenne pendant deux mesures de suite (un à-coup isolé ne compte pas), on réduit
  // d'abord la définition, puis le niveau de qualité. Quand l'image redevient fluide assez longtemps, on remonte d'un cran, dans l'ordre inverse.
  // Un cran remonté puis reperdu double l'attente avant le prochain essai : un appareil trop juste ne fait pas la navette.
  const ECHELLES = [1, .82, .67], FLUIDE = .0178, AUTO = { lent: 0, bon: 0, attente: 10, depuis: 1e9, qHaut: null, essaisQ: 0 };
  function autoQuality(raw) {
    if (qFixe || (mythes && mythes.actif)) return;
    perfT += raw; if (perfT < 4) return; // laisse passer le chargement
    perfS += raw; perfN++;
    if (perfS < 2) return;
    const avg = perfS / perfN, dure = perfS; perfS = 0; perfN = 0; AUTO.depuis += dure; if (AUTO.qHaut === null) AUTO.qHaut = quality;
    const i = ECHELLES.indexOf(rendu.echelle());
    if (avg > .022) {
      AUTO.bon = 0; if (++AUTO.lent < 2) return;
      AUTO.lent = 0; if (AUTO.depuis < 20) AUTO.attente = Math.min(600, AUTO.attente * 2);
      AUTO.depuis = 1e9;
      if (i < ECHELLES.length - 1) { rendu.echelle(ECHELLES[i + 1]); perfT = 3; demande(6); return; }
      if (quality === 0) return;
      rendu.echelle(quality === 2 ? .82 : 1); perfT = 2; appliquerQualite(quality - 1); return;
    }
    AUTO.lent = 0; if (avg > FLUIDE) { AUTO.bon = 0; return; }
    AUTO.bon += dure; if (AUTO.bon < AUTO.attente) return;
    AUTO.bon = 0;
    if (i > 0) { rendu.echelle(ECHELLES[i - 1]); AUTO.depuis = 0; perfT = 3; demande(6); }
    else if (quality < AUTO.qHaut && AUTO.essaisQ < 1) { AUTO.essaisQ++; rendu.echelle(ECHELLES[ECHELLES.length - 1]); AUTO.depuis = 0; perfT = 2; appliquerQualite(quality + 1); } // changer de qualité recompile les matières : un seul essai
  }

  // ---------- boucle ----------
  const clock = new T.Clock(), frustum = new T.Frustum(), _pv = new T.Matrix4(), _sph = new T.Sphere(), camL = new T.Vector3();
  let saisonC = 0, simule = false, ombresSales = true, imageN = 0;
  const camDir = new T.Vector3(), CTX = { nuit: 0, pluie: 0 }, camAv = new T.Vector3(), cibAv = new T.Vector3();
  // Cadence : pleine tant que quelque chose d'important bouge (geste, vol de caméra, chantier, pousse), sinon 30 images par seconde pour l'ambiance (vent, animaux) : la batterie y gagne.
  let vifT = 0, dernImage = 0, pleine = false;
  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const raw = clock.getDelta();
    avance(Math.min(raw, .05), raw); dessine();
  }
  function avance(dt, raw) {
    const RM = G.RM, r = R;
    if (mythes) mythes.rendre();
    if (!RM) { temps += dt; u.uTemps.value = temps; }
    const t = temps;
    r.introT += dt; frameN++;
    let actif = false;
    if (pend && clock.elapsedTime - lastHit > 1 / 15) { const e = pend; pend = null; lastHit = clock.elapsedTime; if (!down) setHover(hitAt(e.clientX, e.clientY), e.clientX, e.clientY); }

    r.grp.position.y = RM ? 0 : -9 * (1 - easeOut(clamp(r.introT / 1.6, 0, 1)));

    if (flight) {
      flight.t += dt / flight.dur; const k = easeIO(clamp(flight.t, 0, 1)), F = flight;
      // la caméra tourne autour de ce qu'elle regarde : distance, azimut et hauteur changent ensemble, avec un léger recul à mi-course
      controls.target.lerpVectors(F.q0, F.q1, k);
      const d = Math.exp(F.l0 + (F.l1 - F.l0) * k) * (1 + .07 * Math.sin(k * Math.PI) * F.recul), az = F.a0 + F.da * k, el = F.e0 + (F.e1 - F.e0) * k, ce = Math.cos(el);
      camera.position.set(controls.target.x + Math.sin(az) * ce * d, controls.target.y + Math.sin(el) * d, controls.target.z + Math.cos(az) * ce * d);
      if (flight.t >= 1) flight = null;
      actif = true;
    }
    { const g = r.geo, b0 = bornes(r, frameBox()), bb = b0 && r.parc ? r.parc.etend(b0) : b0; if (PISTE) { /* la caméra suit un animal : pas de rappel vers la parcelle */ } else if (bb && !flight) { const kb = RM ? 1 : Math.min(1, dt * 7); controls.target.x += (clamp(controls.target.x, bb.x0 - 3, bb.x1 + 3) - controls.target.x) * kb; controls.target.z += (clamp(controls.target.z, bb.z0 - 3, bb.z1 + 3) - controls.target.z) * kb; controls.maxDistance = homeDist() * 1.35; } else if (!bb) { controls.target.x = clamp(controls.target.x, -g.W, g.W); controls.target.z = clamp(controls.target.z, -g.DP, g.DP); controls.maxDistance = 60; } }
    controls.target.y = clamp(controls.target.y, -1, 8);
    majRetour(dt); majPiste(dt);
    const enOro = oro && r === worlds.ile;
    controls.enabled = !flight && !enOro && !(mythes && mythes.actif); controls.enableDamping = !RM;
    controls.update();
    if (enOro) { stepOrogeny(t, Math.min(raw, .25)); actif = true; }
    if (mythes && mythes.actif) { mythes.vue(Math.min(raw, .25)); actif = true; }
    camera.updateMatrixWorld();
    const bougeCam = camAv.distanceToSquared(camera.position) > 1e-7 || cibAv.distanceToSquared(controls.target) > 1e-7;
    if (bougeCam) { actif = true; camAv.copy(camera.position); cibAv.copy(controls.target); }
    camL.copy(camera.position).sub(r.grp.position);

    // eau : la mare se remplit, la rivière s'écoule, la tourbière se gorge d'eau
    if (r.eau.maj(dt, r.grp.position)) actif = true;
    // chantier en cours
    if (r.works) {
      const w = r.works; actif = true;
      if (w.ending) { w.fade -= dt / ((w.ch.dureeFin || 1.4) + .2); if (!w.ch.fin) w.ch.objet.scale.setScalar(Math.max(.001, RM ? 0 : w.fade)); try { w.ch.maj(t, dt, 1); } catch (e) { /* rien */ } if (w.fade <= 0 || RM || w.ch.fini === true) retireChantier(r); }
      else {
        try { w.ch.maj(t, dt, w.p); } catch (e) { avert('le chantier', e); }
        if (w.b === 'ripisylve') r.eau.streamT = w.p * .85;
      }
    }
    if (Math.abs(insetPx - insetCur) > .5) { insetCur += (insetPx - insetCur) * (RM ? 1 : Math.min(1, dt * 5)); applyInset(); actif = true; }

    // visibilité des milieux (la terre se restaure, puis la végétation pousse)
    let dev = false;
    for (const b in r.bvis) {
      const v = r.bvis[b]; if (v.v === v.t) continue;
      dev = v.sale = true;
      if (v.delay > 0) { v.delay -= dt; continue; }
      v.v = RM ? v.t : v.t ? Math.min(1, v.v + dt / 5.5) : Math.max(0, v.v - dt * 2.5);
      if (v.v === v.t) r.lodPos.set(1e9, 0, 0); // milieu entièrement ouvert ou refermé : les portées de détail sont recalculées
    }
    if (majAvant(r, dt)) actif = true;
    if (majUsure(r, dt)) actif = true;
    if ((r.agr || cultive || r.agrFile || amorceC) && majPratiques(r, dt)) actif = true;
    if (r.ham && majHameau(r, dt)) actif = true;
    if (r.ouv) { if (r.ouv.maj(dt)) { actif = ombresSales = true; } rangerBati(); }
    if (boisVu && majBois(r, dt)) actif = true;
    if (dev) actif = true;
    // niveaux de détail : réévalués quand la caméra a bougé
    let lod = false;
    camera.getWorldDirection(camDir);
    _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(_pv);
    // La brume de distance s'allège quand la caméra recule : au dézoom, surtout au téléphone tenu droit, elle posait un voile gris sur toute la parcelle.
    if (scene.fog) { if (!brume0) brume0 = scene.fog.density; scene.fog.density = brume0 * Math.min(1, 46 / Math.max(1, camera.position.distanceTo(controls.target))); }
    const ecartCam = camL.distanceToSquared(r.lodPos);
    // la dernière condition : une fois la caméra posée, les listes sont refaites pour sa place exacte
    if (ecartCam > .36 || camDir.dot(r.lodDir) < .9984 || (!bougeCam && r.introT > 1.7 && (ecartCam > 1e-5 || camDir.distanceToSquared(r.lodDir) > 1e-7))) { r.lodPos.copy(camL); r.lodDir.copy(camDir); lod = true; }
    frustum.planes.forEach((p, i) => { PLANS[i * 4] = p.normal.x; PLANS[i * 4 + 1] = p.normal.y; PLANS[i * 4 + 2] = p.normal.z; PLANS[i * 4 + 3] = p.constant + p.normal.dot(r.grp.position); });
    { // plan d'eau de la mare : s'il paraît, disparaît ou change de hauteur, la liste des pieds qui s'y reflètent est refaite
      const m = r.eau.mare, oui = quality > 0 && !!m && m.visible, y = oui ? m.position.y : 0;
      if (oui !== MIR.oui || Math.abs(y - MIR.y) > .08) { MIR.oui = oui; MIR.y = y; lod = true; }
      if (oui) { MIR.x = m.position.x; MIR.z = m.position.z; MIR.r = 3.45 * r.geo.ech; }
    }
    if (lod) { majPortees(r, camL); if (r.parc) r.parc.vue(controls.target, camera.position.distanceTo(controls.target)); if (r.decor.champ) r.decor.champ(dansLeChamp, camL, quality); }
    majHerbe(r, camL, lod);
    for (const s of r.liste) {
      if (s.kind !== 'plante') continue;
      const v = r.bvis[s.bio], pousse = r.introT < s.animFin;
      const contenu = s.sale || pousse || !!(v && v.sale);
      if (contenu || lod) { majEspece(r, s, camL, contenu); if (pousse) actif = true; }
      const gm = s.glowT ? s.F.matGlow : s.F.mat;
      if (s.lods[0].material !== gm) { for (const im of s.lods) im.material = gm; demande(); }
    }
    if (r.omSale) majOmbres(r, camL);
    for (const b in r.bvis) r.bvis[b].sale = false;
    // élimination hors champ, milieu par milieu
    for (const b in r.sph) { const s = r.sph[b]; _sph.center.copy(s.c).add(r.grp.position); _sph.radius = s.r; s.vu = frustum.intersectsSphere(_sph); }
    for (const s of r.liste) if (s.kind === 'plante') { const vu = !r.sph[s.bio] || r.sph[s.bio].vu; for (let l = 0; l < s.lods.length; l++) s.lods[l].visible = vu && s.montre[l]; }
    for (const b in r.herbes) { const H = r.herbes[b], vu = !r.sph[b] || r.sph[b].vu; H.im[0].visible = vu && H.montre[0]; H.im[1].visible = vu && H.montre[1]; }

    // animaux
    CTX.nuit = u.uNuit.value; CTX.pluie = u.uPluie ? u.uPluie.value : 0;
    majMobilite(r, dt);
    const gi = (night ? .5 : .32) * (RM ? 1 : .8 + .2 * Math.sin(t * 6));
    for (const it of r.animaux) {
      if (NON_VU && NON_VU(it.sp.id)) { it.o.visible = false; continue; }
      const s = it.sp, bv = r.bvis[s.bio], vb = !bv ? 1 : RM ? (bv.t ? 1 : 0) : pousseY(clamp(bv.v * 4 - 3, 0, 1));
      const kc = it.kc == null ? 1 : it.kc; it.o.visible = vb * kc > .005 && (!it.variante || it.ht > 0 || it.vu2 > temps || PISTE && PISTE.it === it || it.o.position.distanceToSquared(camL) < 900); if (!it.o.visible) continue; // les déclinaisons, petites, ne sont dessinées qu'à moins de 30 unités
      const om = it.o.position.distanceToSquared(camL) < 484; // au-delà de 22 unités, l'ombre d'un animal ne se voit plus
      if (om !== it.om) { it.om = om; it.ombre.forEach(m => { if (om) m.layers.enable(2); else m.layers.disable(2); }); }
      if (RM) it.hv = it.ht; else { it.hvv += (it.ht - it.hv) * 200 * dt; it.hvv *= Math.pow(.0009, dt); it.hv += it.hvv * dt; }
      it.o.scale.setScalar(it.s0 * grow(r, 1.1) * vb * kc * (1 + .25 * it.hv));
      try { it.a.maj(t, RM ? 0 : dt, clamp(it.hv, 0, 1), CTX); } catch (e) { /* rien */ }
    }
    for (const s of r.liste) {
      if (s.kind !== 'animal' || !s.mats) continue;
      s.glow += ((s.glowT || 0) - s.glow) * Math.min(1, dt * 8); if (!s.glowT && s.glow < .004) s.glow = 0;
      for (const m of s.mats) { if (!m.userData.e0) { m.userData.e0 = m.emissive.clone(); m.userData.i0 = m.emissiveIntensity; } if (s.glow > .004) { m.emissive.setRGB(1, .86, .45); m.emissiveIntensity = gi * s.glow; } else { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; } }
    }
    HL.forEach(h => { if (h.userData && h.userData.force && h.emissive) h.emissiveIntensity = h.userData.force * (night ? 1.3 : 1) * (RM ? 1 : .85 + .15 * Math.sin(t * 6)); });

    // survol : copie surlignée du pied visé, anneau au sol
    const hr = r.hoverRing, sr = r.selRing;
    if (hov && hov.sp && hov.sp.kind === 'plante') {
      r.hk = RM ? 1 : r.hIt === hov.it ? Math.min(1, (r.hk || 0) + dt * 8) : 0; r.hIt = hov.it; if (r.hk < 1) actif = true;
      const it = hov.it, k = (it.k || it.sc) * ((r.agr || r.agb) && it.af || 1) * (1 + .1 * easeOut(r.hk)), m = it.m, e = r.surb.matrix.elements;
      e[0] = m[0] * k; e[1] = m[1] * k; e[2] = m[2] * k; e[4] = m[3] * k; e[5] = m[4] * k; e[6] = m[5] * k; e[8] = m[6] * k; e[9] = m[7] * k; e[10] = m[8] * k; e[12] = it.x; e[13] = it.y; e[14] = it.z;
      r.surb.geometry = hov.sp.F.g[quality === 0 ? 1 : 0]; r.surb.material = hov.sp.F.matHL; r.surb.matrixWorldNeedsUpdate = true; r.surb.visible = true;
      if (Flore.usureSurvol) Flore.usureSurvol.value = usurePied(r, hov.sp, it);
    } else r.surb.visible = false;
    if (hov && hov.sp && hov.sp.kind === 'animal') { const a = anchorOf(hov); hr.position.set(a.x, a.y + .04, a.z); }
    const ha = hr.material.uniforms.uA, sa = sr.material.uniforms.uA;
    { const c = hov ? 1 : 0, n = RM ? c : ha.value + (c - ha.value) * Math.min(1, dt * 10); if (Math.abs(n - ha.value) > .002) actif = true; ha.value = Math.abs(c - n) < .003 ? c : n; hr.visible = ha.value > .01; }
    { const c = r.sel ? 1 : 0, n = RM ? c : sa.value + (c - sa.value) * Math.min(1, dt * 8); if (Math.abs(n - sa.value) > .002) actif = true; sa.value = Math.abs(c - n) < .003 ? c : n; sr.visible = sa.value > .01; }
    hr.scale.setScalar((hr.userData.r || 1) * (RM ? 1 : 1 + Math.sin(t * 5) * .06));
    if (r.sel && r.sel.it) { const a = anchorOf({ sp: r.sel.it.sp, it: r.sel.it }); sr.position.set(a.x, a.y + .05, a.z); } // l'anneau suit l'animal
    if (r.sel) sr.scale.setScalar(r.sel.size * .78 * (RM ? 1 : 1 + Math.sin(t * 3) * .08));

    if (r.signes && r.signes.maj(dt)) actif = true;
    { // saison (fondu de quelques secondes) et vague de lumière
      const S = u.uSaison.value, k = RM ? 1 : Math.min(1, dt * .5); let e = 0;
      ['x', 'y', 'z', 'w'].forEach((c, i) => { const v = (i === saisonC ? 1 : 0) - S[c]; e = Math.max(e, Math.abs(v)); S[c] += v * k; }); if (e > .004) actif = true;
      { const q = G.saisons.maj(dt); if (q) { ciel.appliquer(); ombresSales = true; demande(3); if (q > 1) actif = true; } } // matières et lumière de la saison (saisons.js)
      const O = u.uOnde.value; if (O.w > 0) { O.z += dt / 2.2; if (O.z >= 1 || RM) O.w = 0; actif = true; }
    }
    if (r.ambiance && quality > 0) { try { r.ambiance.maj(t, RM ? 0 : dt); } catch (e) { /* rien */ } }
    if (ciel.maj(dt, camera)) actif = true;
    if (!RM) { // le vent respire : rafales lentes, plus fort sous la pluie, plus calme la nuit, direction qui dérive
      const f = (1 + .26 * Math.sin(t * .13) + .16 * Math.sin(t * .31 + 1.3)) * (1 + .8 * CTX.pluie) * (1 - .3 * CTX.nuit) * 1.06, a = .34 + .22 * Math.sin(t * .047);
      u.uVent.value.set(Math.cos(a) * f, Math.sin(a) * f);
    }
    if (mythes) mythes.lumiere();
    if (!simule && pleine && raw < .1) autoQuality(raw); // jugée seulement sur des images réellement dessinées à pleine cadence ; un retour d'onglet ne compte pas
    if (actif || pend || down) vifT = clock.elapsedTime + 1.2;
    if (actif || !RM) besoin = Math.max(besoin, 1);
  }
  function dessine() {
    const r = R, RM = G.RM;
    if (besoin <= 0) return; // « moins d'animations » : rendu à la demande
    const maint = clock.elapsedTime; pleine = RM || simule || maint < vifT;
    if (!pleine && maint - dernImage < 1 / 30 - .003) return; // au repos : cadence d'ambiance
    dernImage = maint;
    if (veiled && !flight && (frameN & 3) !== 0) return; // sous un panneau, l'animation tourne au ralenti
    besoin--;
    const eau = r.eau, miroir = quality > 0 && eau.mare && eau.mare.visible && camera.position.y > eau.mare.position.y + r.grp.position.y + .25 && (!r.sph.mare || r.sph.mare.vu);
    if (!miroir) eau.sansReflet();
    imageN++;
    // ombres et reflet n'ont pas besoin de suivre chaque image ; on les alterne pour lisser la charge
    const cad = quality === 2 ? 2 : 4, ombres = RM || (ombresSales && quality === 2) || imageN % cad === 0, refl = miroir && (RM || eau.mare.material.uniforms.uMir.value < .5 || imageN % 2 === 1);
    images(ombres, refl);
  }
  function images(ombres, refl) {
    const r = R;
    if (ombres && quality > 0) { ombresSales = false; [r.works && r.works.ch.objet, oro && oro.fx.objet].forEach(o => { if (o) o.traverse(m => { if (m.castShadow) m.layers.enable(2); }); }); }
    if (ombres) { cadrerOmbres(false); champOmbres(r, true); }
    rendu.rendre(scene, camera, { ombres, apresOmbres: () => champOmbres(r, false), reflet: refl ? rd => r.eau.reflet(rd, scene, camera, quality) : null });
  }
  // Carte d'ombres : toute la parcelle depuis la vue d'ensemble, une zone plus serrée (donc plus nette) autour du point regardé quand la caméra
  // est proche. Le centre avance par pas d'un texel (ciel.ombres) : le bord des ombres ne frémit pas pendant un déplacement.
  let ombR = 0;
  function cadrerOmbres(tout) {
    if (!R || !controls || !R.geo.ile) { ombR = R && !R.geo.ile ? 12.5 : 31; if (tout) ciel.ombres(ombR, 0, 0); return; }
    const g = R.geo, d = camera.position.distanceTo(controls.target), c = controls.target, pres = d < (ombR === 21 ? 25 : 22) && !oro, ray = pres ? 21 : 31;
    if (!tout && ray === ombR && !pres) return; ombR = ray;
    if (!pres && parHameau()) { ciel.ombres(35, -.5, 5); return; } // le hameau est devant la parcelle : le cadre s'élargit jusqu'à lui
    // la zone utile s'étend devant la caméra : on la centre un peu au-delà du point regardé
    const k = pres ? 4 / Math.max(1, Math.hypot(c.x - camera.position.x, c.z - camera.position.z)) : 0;
    ciel.ombres(ray, pres ? clamp(c.x + (c.x - camera.position.x) * k, -g.W + 8, g.W - 8) : 0, pres ? clamp(c.z + (c.z - camera.position.z) * k, -g.DP + 8, g.DP - 8) : 0);
  }
  // La passe d'ombres se fait avec une caméra qui ne voit rien : ces maillages doivent alors être triés par elle, et jamais ensuite.
  function champOmbres(r, oui) { for (const k in r.ombres) r.ombres[k].im.frustumCulled = oui; if (r.terrain.rochersS) r.terrain.rochersS.frustumCulled = oui; }

  // ---------- API ----------
  window.SylveScene = {
    init(canvas, callbacks, unlocked) {
      cb = callbacks || {};
      rendu = G.creerRendu(canvas); renderer = rendu.renderer; // lève une exception sans WebGL : js/jeu/demarrage.js passe alors en mode sans 3D
      quality = rendu.qualite;
      const qp = G.params.get('q'); if (qp !== null && qp !== '' && !isNaN(+qp)) { qFixe = true; quality = clamp(Math.round(+qp), 0, rendu.qMax); rendu.definirQualite(quality); }
      scene = new T.Scene();
      camera = new T.PerspectiveCamera(42, 1.5, .1, 800);
      ciel = G.ciel.creer(scene, rendu); 
      fauneFine = quality > 0; brancher();
      
      const r = worlds.ile = makeWorld('ile');
      (unlocked || []).forEach(b => { if (r.bvis[b]) { r.bvis[b].t = 1; r.bvis[b].v = 1; } });
      r.eau.pondK = r.eau.pondT = r.bvis.mare.t; r.eau.streamK = r.eau.streamT = r.bvis.ripisylve.t; r.eau.peatK = r.eau.peatT = r.bvis.tourbiere.t;
      R = r; for (const b in r.bvis) { const k = r.bvis[b].t; r.avant[b] = { c: k, h: k }; if (!k) regleAvant(r, b, true); }
      setMountain(r.bvis.montagne.t ? 1 : 0); cadrerOmbres(true);
      scene.add(r.grp);
      ciel.definirNuit(false, true);
      controls = new T.OrbitControls(camera, canvas);
      Object.assign(controls, { enableDamping: true, dampingFactor: .08, minDistance: 7, maxDistance: 115, maxPolarAngle: 1.3, minPolarAngle: .3, screenSpacePanning: false, rotateSpeed: .6, zoomSpeed: .8, autoRotateSpeed: .35 });
      controls.addEventListener('change', () => demande(2));
      resize();
      new ResizeObserver(resize).observe(canvas.parentElement);
      G.surRM(() => demande(6));
      intro(true);
      for (const n of ['pointerdown', 'touchstart', 'wheel', 'keydown']) window.addEventListener(n, e => { retour = null; if (PISTE && gesteDeScene(e)) lacher('geste'); }, { capture: true, passive: true });
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointerleave', () => { pend = null; setHover(null); });
      canvas.style.cursor = 'grab';
      // mesures et accès pour les essais
      G.debug = {
        monde: () => R, mondes: worlds, rendu, camera: () => camera, controls: () => controls, scene: () => scene,
        auto(ms, secondes) { qFixe = false; perfT = 9; for (let t = 0; t < secondes; t += ms / 1000) autoQuality(ms / 1000); return [quality, rendu.echelle(), AUTO.attente]; }, // pour les essais : joue une cadence donnée
        qualite(q) { qFixe = true; rendu.echelle(1); appliquerQualite(q); }, lots: () => ({ flore: Flore !== floreS, faune: Faune !== fauneS, effets: Effets !== effetsS, secours: { flore: !!floreS, faune: !!fauneS, effets: !!effetsS } }),
        vue(px, py, pz, tx, ty, tz) { flight = null; camera.position.set(px, py, pz); controls.target.set(tx, ty, tz); controls.update(); demande(6); },
        mesures: () => JSON.parse(JSON.stringify(rendu.mesures)),
        // usure des milieux : cibles demandées, valeurs du monde affiché, et transition en cours ou non
        usure: () => ({ cible: JSON.parse(JSON.stringify(USURE)), monde: JSON.parse(JSON.stringify(R.us)), transition: !!R.usSale }),
        // portée des modèles détaillés, en unités : ligneux proches, herbacées proches (part de leur distance maximale), fonte des ligneux lointains
        portees: () => ({ lig: PORTEE.lig, herbe: PORTEE.herbe, loin: PORTEE.loin * D_LOIN[quality], fonte: Flore.fonte ? Flore.fonte.value.toArray() : null }),
        agraire: () => R.agr ? R.agr.etat() : null, bois: () => R.agb ? R.agb.etat() : null,
        hameau: () => worlds.ile.ham ? worlds.ile.ham.etat() : null, bati: () => worlds.ile.ouv ? worlds.ile.ouv.etat() : null, parcelles: () => worlds.ile.parc ? worlds.ile.parc.etat() : null,
        cadence: () => ({ pleine, vif: clock.elapsedTime < vifT, besoin }),
        // position à l'écran d'un pied ou d'un animal (essais de survol et de clic)
        ecran(id, i) {
          const s = R.species[id]; if (!s || !s.inst.length) return null; const it = s.inst[i || 0];
          if (s.kind === 'animal') it.corps.getWorldPosition(_v); else _v.set(it.x, it.y + s.def.hauteur * it.sc * .5, it.z).add(R.grp.position);
          _v.project(camera); const rc = renderer.domElement.getBoundingClientRect();
          return { x: rc.left + (_v.x + 1) / 2 * rc.width, y: rc.top + (1 - _v.y) / 2 * rc.height, z: _v.z };
        },
        // mesure chaque passe à part : la scène sans les ombres, puis avec (la différence est la passe d'ombres), puis le reflet
        mesurer() {
          const eau = R.eau, mir = quality > 0 && eau.mare && eau.mare.visible;
          images(true, !!mir);
          const m = JSON.parse(JSON.stringify(rendu.mesures)); m.qualite = quality; m.herbe = R.herbeN; return m;
        }, pas(sec) { simule = true; for (let i = 0, n = Math.round(sec / .05); i < n; i++) avance(.05, .05); simule = false; demande(6); }, touche: (x, y) => { const h = hitAt(x, y); return h ? (h.biome ? { biome: h.biome, locked: h.locked } : { id: h.sp.id, kind: h.sp.kind }) : null; }
      };
      if (G.mythesCadre) mythes = G.mythes = G.mythesCadre({ scene, camera, controls, ciel, rendu, monde: () => R,
        // les ligneux debout, avec le rayon de leur tronc : la mise en scène passe entre eux
        arbres: () => R.liste.filter(s => s.kind === 'plante' && (s.def.type === 'arbre' || s.def.type === 'arbuste') && !locked(s.bio)).flatMap(s => s.inst.map(i => ({ it: i, x: i.x, y: i.y, z: i.z, h: s.def.hauteur * i.sc, r: s.def.type === 'arbre' ? (s.def.rayonTronc || .2) * i.sc : (s.def.emprise || .5) * i.sc * .8 }))),
        apres() { R.lodPos.set(1e9, 0, 0); ombresSales = true; cadrerOmbres(true); demande(6); } });
      frame();
    },
    // nombre d'objets par espèce sur l'île (base de la production)
    counts() { const c = {}, sp = worlds.ile.species; for (const id in sp) c[id] = sp[id].count; return c; },
    current() { return R.mode; },
    unlock(b, show) {
      const r = worlds.ile, v = r.bvis[b]; if (!v || v.t) return;
      v.t = 1; v.delay = G.RM ? 0 : .8;
      if (!G.RM && CENTERS[b]) { u.uOnde.value.set(CENTERS[b][0], CENTERS[b][1], 0, 1.1); u.uOndeC.value.setRGB(1.5, 1.15, .5); } // vague de lumière : la restauration part du chantier
      if (b === 'mare') r.eau.pondT = 1;
      if (b === 'ripisylve') r.eau.streamT = 1;
      if (b === 'tourbiere') r.eau.peatT = 1;
      demande(6);
      if (R.mode === 'ile' && show) { const t0 = clock.elapsedTime; setTimeout(() => { if (R.mode === 'ile' && !oro && dernGeste < t0) flyTo(homeT(), homeDist(), homeDir, 2.6); }, G.RM ? 0 : 5200); } // sauf si le joueur a repris la main
    },
    enter(mode) { enterWorld(mode); },
    flyToBiome(id) {
      if (R.mode !== 'ile') return;
      const c = CENTERS[id]; if (!c) return;
      flyTo(new T.Vector3(c[0], id === 'montagne' ? 2.5 * R.geo.hm : 0, c[1]), 15 * R.geo.unite, null, 1.5); select({ x: c[0], y: R.terrain.hauteur(c[0], c[1]), z: c[1] }, 2.6 * R.geo.unite);
    },
    focus(id) {
      const s = R.species[id]; if (!s || !s.inst.length || locked(s.bio) || NON_VU && NON_VU(id)) return false;
      vueAvant = retour ? retour.v : vueActuelle(); retour = null;
      let p = s.inst[0]; const bete = s.kind === 'animal' ? p : null; if (bete && R.mob) R.mob.montrer(bete);
      if (s.kind === 'animal') { p.corps.getWorldPosition(_v).sub(R.grp.position); p = { x: _v.x, y: surface(_v.x, _v.z), z: _v.z }; }
      const ligneux = s.kind === 'plante' && (s.def.type === 'arbre' || s.def.type === 'arbuste');
      flyTo(new T.Vector3(p.x, (p.y || 0) + .6, p.z), s.kind === 'animal' ? 7 : 9, homeDir, 1.4);
      select({ x: p.x, y: p.y || 0, z: p.z }, ligneux ? Math.max(1.2, s.def.emprise * 2.2) : 1); if (bete) { R.sel.it = bete; if (R.mob) PISTE = { it: bete, t: 9 }; }
      s.glowT = 1; setTimeout(() => { if (!hov || hov.sp !== s) s.glowT = 0; demande(); }, 1600);
      return true;
    },
    // ---- déplacements des animaux ---- (contrat dans docs/moteur.md)
    // suivre(id) : la caméra accompagne l'animal jusqu'au premier geste ; suivre(null) l'arrête. Faux s'il n'est pas visible. Rappel : callbacks.suivi(id ou null, motif).
    suivre(id) {
      if (!id) { lacher('bouton'); return false; } const s = R.species[id]; if (!R.mob || !s || s.kind !== 'animal' || locked(s.bio) || oro || NON_VU && NON_VU(id)) return false;
      const L = s.inst.filter(i => i.mob), it = L.find(i => i.mob.etat === 'route') || L.find(i => i.mob.kc > .5); if (!it) return false;
      const d = controls.minDistance = Math.min(controls.minDistance, it.rc > .7 ? 7 : 5), dist = clamp(camera.position.distanceTo(controls.target), d, it.rc > .7 ? 10 : 6.5); lieuDe(it, _v);
      const dir = camera.position.clone().sub(controls.target).normalize(); dir.y = Math.max(dir.y, it.rc > .7 ? .6 : it.mob.F.k < 4 ? 1.05 : .7); // un peu en plongée : ni l'herbe ni les arbres ne le cachent
      flyTo(_v.clone(), dist, dir, 1.4); if (!R.mob.suivre(it)) return false; PISTE = { it, t: Infinity }; select(null); /* le tracé au sol suffit : l'anneau voilerait l'animal */ if (cb.suivi) cb.suivi(id, 'depart'); demande(6); return true;
    },
    suivi() { return PISTE && PISTE.t === Infinity ? PISTE.it.sp.id : null; },
    // où est l'animal : { milieu, vers, etat, visible, presence } ; null si les déplacements ne sont pas chargés
    deplacement(id) { if (NON_VU && NON_VU(id)) return null; const s = R.species[id], it = s && s.inst && (PISTE && PISTE.it.sp === s ? PISTE.it : s.inst.find(i => i.kc > .5) || s.inst[0]); return it && R.mob ? R.mob.etat(it) : null; },
    // f(id) : vrai pour un animal que le joueur n'a pas encore rencontré et qui reste donc invisible
    inconnus(f) { NON_VU = f; demande(6); },
    // f() rend l'avancée de la saison, de 0 à 1 (null si elle est inconnue) : elle règle la migration de fin d'hiver
    avanceeSaison(f) { partSaison = f; },
    home() { if (R.parc) R.parc.quitte(); flyTo(homeT(), homeDist(), homeDir, 1.4); select(null); controls.autoRotate = false; },
    quality() { return quality; },
    setView(v) {
      veiled = v !== 'parcelle';
      if (v === 'parcelle') { controls.autoRotate = false; flyTo(homeT(), homeDist(), homeDir, 1.5); }
      else { select(null); flyTo(homeT(), homeDist() * 1.25, new T.Vector3(.2, .9, .5), 1.5); controls.autoRotate = !G.RM; }
    },
    clearSel() { select(null); },
    startWorks(b) { startWorks(b); },
    setWorks(b, p) { const w = worlds.ile.works; if (w && w.b === b) w.p = p; },
    finishWorks(b) {
      const r = worlds.ile, w = r.works;
      if (w && w.b === b && !w.ending) { w.ending = true; if (w.ch.fin) { try { w.ch.fin(); } catch (e) { /* rien */ } } }
      this.unlock(b, R.mode === 'ile');
    },
    orogeny(cbs) { if (oro || (mythes && mythes.actif) || R.mode !== 'ile') return false; startOrogeny(cbs); return true; },
    oroTime() { return oro ? oro.t : null; },
    skipOrogeny() { if (oro) endOrogeny(); },
    // ---- cinématiques des animaux mythiques ----
    // mythe(id, { net, fin }) : vrai si la cinématique part ; mytheStop() l'arrête et rend tout. Contrat complet dans docs/moteur.md.
    mythe(id, o) { if (!mythes || oro || R.mode !== 'ile') return false; pend = down = null; setHover(null); return mythes.lancer(id, o); },
    mytheStop() { return !!mythes && mythes.stop(); },
    setInset(px) { if (px === insetPx) return; insetPx = px; demande(); },
    addPlant(id) {
      const ok = addIn(worlds.ile, id), m = R.mode;
      if (m !== 'ile' && BIO[id] === m) { addIn(worlds[m], id); const e = extra[m] || (extra[m] = {}); e[id] = (e[id] || 0) + 1; }
      return ok;
    },
    removePlant(id) {
      const ok = removeIn(worlds.ile, id), m = R.mode;
      if (m !== 'ile' && worlds[m]) { removeIn(worlds[m], id); const e = extra[m]; if (e && e[id]) e[id]--; }
      return ok;
    },
    // ---- état des milieux ----
    // usure(milieu, etat) : montre l'état d'un milieu par la couleur et la matière, sans géométrie nouvelle. Contrat complet dans docs/moteur.md.
    // etat = { sol, vegetation, eau, net } ; chaque valeur va de 0 (bon) à 1 (mauvais), une valeur absente vaut 0 ; eau = nombre, ou { vert, trouble }.
    // Le moteur garde l'état : il vaut pour la parcelle et pour le milieu visité, maintenant ou plus tard. net : sans transition.
    usure(milieu, etat) { return definirUsure(milieu, etat); },
    // ---- pratiques agricoles : friche, prairie, mare ; bocage, forêt, ripisylve ----
    // pratique(milieu, etat) : etat = { methode, emprise: 0..1, saison: 0..3, betail: 0..1, amenagements: [ids], net }, ou null pour effacer.
    // Vrai si le milieu peut porter une pratique. Remplace tout l'état ; gardé par le moteur pour la parcelle et le milieu visité (docs/moteur.md).
    pratique(milieu, etat) { return definirPratique(milieu, etat); },
    // geste(milieu, nom) : 'labour', 'semis', 'moisson' (friche), 'fauche' (prairie), 'curage' (mare), 'coupe' (bocage, foret, ripisylve), 'plessage' (bocage), 'plantation' (foret), 'effacement' (ripisylve) ; s'arrête seul. Vrai si l'animation part.
    geste(milieu, nom) { viderFile(R, milieu); const a = auBois(milieu) ? R.agb : R.agr, ok = !!a && !oro && a.geste(milieu, nom); if (ok) demande(6); return ok; },
    // ---- le hameau ----
    // hameau({ niveau: 0..3 (6 au plus), saison: 0..3, nuit: 0..1, vitalite: 0..1, sommeil, net }) : le village au bord de la parcelle. Remplace tout l'état ;
    // un changement de niveau se bâtit ou se défait à vue. saison et nuit absentes : celles du ciel. Contrat complet dans docs/moteur.md.
    hameau(etat) { return definirHameau(etat); },
    // ---- les parcelles et la seconde rivière ----
    // foncier({ parcelles: { D3: { b, pret, travail: 0..1, usure: 0..1 } } }) : le pays autour du domaine. Remplace tout l'état ; ce qui manque est à vendre, donc en friche.
    // versParcelle(id) : la caméra va sur une parcelle, achetée ou non. Contrat complet dans docs/moteur.md.
    foncier(etat) { return definirFoncier(etat); },
    versParcelle(id) {
      const r = worlds.ile; if (R !== r || oro) return false; if (!r.parc && !definirFoncier(null)) return false; const c = r.parc.centre(id); if (!c) return false;
      select(null); flyTo(new T.Vector3(c.x, clamp(c.y, -1, 8), c.z), Math.min(controls.maxDistance, c.dist * (camera.aspect < .8 ? 1.25 : 1)), homeDir, 1.8); return true;
    },
    // ---- ouvrages et niveaux ----
    // ouvrages({ id: nombre } ou [id | { id, n, lieu }], { net, kraken }) : tout ce qui est bâti ; remplace la liste. null ou {} : tout se défait. kraken : le joueur suit sa piste
    ouvrages(liste, o) { const n = liste && (Array.isArray(liste) ? liste.length : Object.keys(liste).length); if (!n && !worlds.ile.ouv) { OUV = null; return !!G.ouvrages; } const b = batiDe(); if (!b) return false; OUV = n ? liste : null; b.definir(liste, o, !!(o && o.net) || R !== worlds.ile); rangerBati(); demande(6); return true; },
    // niveau(n, etape, { net, age, rameau }) : ce que le niveau n laisse dans le village, et l'étape (0 à 3) du chantier du niveau suivant. niveau(null) : rien
    niveau(n, etape, o) { if (!G.niveaux) return false; const W = n == null ? {} : G.niveaux.objets(clamp(Math.floor(n) || 0, 0, 6), etape, o), vide = !Object.keys(W).length; if (vide && !worlds.ile.ouv) { NIVO = null; return true; } const b = batiDe(); if (!b) return false; NIVO = vide ? null : W; b.niveau(W, !!(o && o.net) || R !== worlds.ile); rangerBati(); demande(6); return true; },
    // sceneNiveau(n, { net, fin }) : la mise en scène de validation du niveau n (1 à 6), sur un village déjà à ce niveau. Même contrat que mythe() ; mytheStop() l'arrête
    sceneNiveau(n, o) { const r = worlds.ile; if (!G.niveaux || R !== r || !r.ham || r.ham.niveau() < n || !batiDe()) return false; return this.mythe('niveau' + n, o); },
    // ---- signes du jeu ----
    // saison(i, net, part) : i = 0 à 3 (printemps à hiver) ; part, facultatif = avancement dans la saison, de 0 à 1 (absent : son cœur)
    saison(i, net, part) { G.saisons.definir(i, part, !!net); if (i === saisonC && !net) return; saisonC = i; if (worlds.ile.ouv) worlds.ile.ouv.saison(i); if (net && R.mob && R.introT < 1) R.mob.installer(); if (HAM && HAM.saison == null && worlds.ile.ham) worlds.ile.ham.definir(hameauDe(), !!net); if (net) u.uSaison.value.set(+(i === 0), +(i === 1), +(i === 2), +(i === 3)); demande(6); },
    pluie(sec) { for (const k in worlds) if (worlds[k].signes) worlds[k].signes.pleuvoir(sec); demande(6); },
    vague(id, force) {
      const s = R.species[id]; if (!s || !s.inst.length) return; let x = 0, z = 0; s.inst.forEach(i => { x += i.x; z += i.z; });
      u.uOnde.value.set(x / s.inst.length, z / s.inst.length, 0, .8 + .25 * (force || 1)); u.uOndeC.value.setRGB(1.5, 1.05, .45); demande(6);
    },
    ravage(id) {
      ravageC = id;
      for (const k in worlds) { const r = worlds[k], s = id && r.species[id]; if (r.signes) r.signes.infester(s && s.kind === 'plante' ? s.inst.map(i => ({ x: i.x, y: i.y, z: i.z, h: s.def.hauteur * i.sc })) : []); }
      demande(6);
    },
    // entrée en scène d'un animal : colonne de lumière et vague, plus fortes quand il est rare
    halo(id, rarete) {
      const s = R.species[id], it = s && s.inst[0]; if (!it) return; it.vu2 = temps + 20;
      if (vueAvant && vueAvant.m === R.mode) retour = { v: vueAvant, t: ATTENTE }; vueAvant = null; // le jeu vient de cadrer l'animal (focus) : retour après quelques secondes
      if (it.a && it.a.evenement) { try { it.a.evenement('rencontre', rarete || 0); } catch (e) { /* rien */ } }
      if (R.mob) R.mob.montrer(it);
      const p = anchorOf({ sp: s, it }), c = [[1, .85, .5], [.6, 1, .4], [.4, .75, 1], [.8, .55, 1], [1, .6, .35]][rarete || 0];
      if (R.signes) R.signes.eclairer(p, new T.Color(c[0], c[1], c[2]), .5 + .35 * (rarete || 0));
      if (rarete >= 1) { u.uOnde.value.set(p.x, p.z, 0, .5 + .35 * rarete); u.uOndeC.value.setRGB(c[0] * 1.4, c[1] * 1.2, c[2] * 1.2); }
      demande(6);
    },
    highlight(id, on) { const s = R.species[id]; if (s && (!on || !locked(s.bio))) { s.glowT = on ? 1 : 0; demande(); } },
    setNight(on) { night = !!on; ciel.definirNuit(night); demande(6); },
    // position à l'écran d'un objet visible qui produit de la sève
    sample(weights) {
      const sp = R.species, ids = Object.keys(sp).filter(id => sp[id].kind === 'plante' && !locked(sp[id].bio) && (weights[id] || 0) > 0 && sp[id].inst.length);
      if (!ids.length || flight) return null;
      const id = ids[Math.floor(Math.random() * ids.length)], s = sp[id], p = s.inst[Math.floor(Math.random() * s.inst.length)];
      _v.set(p.x, (p.y || 0) + Math.min(2.2, s.def.hauteur * p.sc * .8 + .15), p.z).add(R.grp.position).project(camera);
      if (Math.abs(_v.x) > .95 || Math.abs(_v.y) > .95 || _v.z > 1) return null;
      const rc = renderer.domElement.getBoundingClientRect();
      return { id, x: rc.left + (_v.x + 1) / 2 * rc.width, y: rc.top + (1 - _v.y) / 2 * rc.height };
    }
  };
})();
