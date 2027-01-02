// Sylve : comptes et sauvegarde en ligne (Supabase). Facultatif.
// Si js/config.js est vide, tout ce module reste inactif et le jeu fonctionne hors ligne.
(function () {
  'use strict';
  const C = window.SYLVE_CONFIG || {};
  const enabled = !!(C.supabaseUrl && C.supabaseAnonKey);
  const SDK = 'vendor/supabase.js'; // copie locale de @supabase/supabase-js 2.49.10 (voir vendor/)
  let sb = null, user = null, lienRate = false;
  const envois = new Set(); // heures (ms) des parties du compte que cette page a lues ou envoyées
  // Retour d'un lien d'e-mail déjà utilisé ou expiré : le serveur le dit dans l'adresse. On le retient, puis on nettoie l'adresse.
  if (enabled && /[#&]error(_code)?=/.test(location.hash)) { lienRate = true; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* rien */ } }
  const subs = [];

  const loadScript = src => new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('Chargement impossible : ' + src));
    document.head.appendChild(s);
  });
  const back = () => location.origin + location.pathname;

  window.SylveCloud = {
    enabled,
    async init() {
      if (!enabled) return false;
      try {
        await loadScript(SDK);
        sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
        const { data } = await sb.auth.getSession();
        user = data.session ? data.session.user : null;
        sb.auth.onAuthStateChange((ev, session) => { user = session ? session.user : null; subs.forEach(f => f(user, ev)); });
        return true;
      } catch (e) { console.warn('Sylve : connexion indisponible', e); return false; }
    },
    user: () => user,
    linkFailed: () => lienRate,
    // Fournisseurs externes réellement activés sur le serveur : un bouton vers un fournisseur éteint mène à une page d'erreur.
    async providers() {
      try {
        const r = await fetch(C.supabaseUrl + '/auth/v1/settings', { headers: { apikey: C.supabaseAnonKey } });
        const ext = r.ok ? (await r.json()).external : null;
        return ext ? Object.keys(ext).filter(k => ext[k] === true) : [];
      } catch (e) { return []; }
    },
    onChange(f) { subs.push(f); },
    // Connexion par lien envoyé par e-mail (pas de mot de passe à gérer).
    async loginEmail(email) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } });
      if (error) throw error;
    },
    // Fin de la connexion sans quitter le jeu : le code reçu par e-mail, ou l'adresse du lien collée telle quelle.
    // Le lien, lui, ouvre le navigateur par défaut de l'appareil : s'il n'est pas celui du jeu, c'est l'autre qui se retrouve connecté.
    // Rend faux si le texte n'est ni un code ni un lien ; lève l'erreur du serveur si le code est refusé.
    async loginCode(email, texte) {
      let t = String(texte || '').trim();
      const code = t.replace(/[\s-]/g, '');
      let q = null;
      if (/^\d{6,10}$/.test(code)) q = { email, token: code, type: 'email' };
      else {
        try { t = decodeURIComponent(t); } catch (e) { /* adresse déjà lisible */ }
        const m = t.match(/[?&]token(?:_hash)?=([A-Za-z0-9_-]{20,})/), ty = t.match(/[?&]type=(magiclink|signup|email)\b/);
        if (m) q = { token_hash: m[1], type: ty ? ty[1] : 'email' };
      }
      if (!q) return false;
      const { error } = await sb.auth.verifyOtp(q);
      if (error) throw error;
      lienRate = false;
      return true;
    },
    // Fournisseur externe : 'github' ou 'google' (à activer dans Supabase > Authentication > Providers).
    async loginProvider(provider) {
      const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: back() } });
      if (error) throw error;
    },
    async logout() { await sb.auth.signOut(); },
    async profile() {
      if (!user) return null;
      const { data } = await sb.from('profiles').select('pseudo').eq('id', user.id).maybeSingle();
      return data;
    },
    async setPseudo(pseudo) {
      const { error } = await sb.from('profiles').update({ pseudo }).eq('id', user.id);
      if (error) throw error;
    },
    async save(state) {
      if (!user) return;
      const d = new Date(); envois.add(+d); if (envois.size > 20) envois.delete(envois.values().next().value); // noté avant l'envoi : une réponse perdue ne fait pas croire à un autre appareil
      const { error } = await sb.from('saves').upsert({ user_id: user.id, state, save_version: state.v || 1, updated_at: d.toISOString() });
      if (error) throw error;
    },
    // Vrai si la partie du compte a été écrite par un autre appareil depuis que cette page l'a lue ou envoyée. On compare l'heure écrite avec la partie
    // à celles que cette page connaît, jamais deux horloges entre elles.
    async ailleurs() {
      if (!user || !envois.size) return false;
      const { data, error } = await sb.from('saves').select('updated_at').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      const t = data && Date.parse(data.updated_at); return !!t && !envois.has(t);
    },
    async load() {
      if (!user) return null;
      const { data, error } = await sb.from('saves').select('state, updated_at').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      if (data && Date.parse(data.updated_at)) envois.add(Date.parse(data.updated_at));
      return data;
    },
    // Le score passe par une fonction côté serveur qui vérifie que la progression est plausible.
    // Rend { ok: true } si l'envoi est passé. Sinon { ok: false, refus, plafond, message, max, rythme } :
    //   refus   : le serveur a répondu et n'a pas voulu du score (faux : panne, réseau coupé, réponse illisible) ;
    //   plafond : il juge la progression trop rapide ; max est alors le plus grand score qu'il accepterait maintenant et
    //             rythme ce qu'il autorise de plus par minute (migration 005 ; null si le serveur ne le dit pas) ;
    //   message : ce que le serveur ou le navigateur a répondu, tel quel, pour la console.
    // Ne lève jamais d'erreur : un refus n'est pas une panne.
    async submitScore(total, biomes, species) {
      if (!user) return { ok: true };
      const r = { ok: false, refus: false, plafond: false, message: '', max: null, rythme: null };
      try {
        const { error } = await sb.rpc('submit_score', { p_total: total, p_biomes: biomes, p_species: species });
        if (!error) return { ok: true };
        r.message = String(error.message || '');
        r.plafond = /invraisemblable/.test(r.message);
        r.refus = r.plafond || error.code === 'P0001'; // P0001 : un « raise exception » de la fonction elle-même
        const d = r.plafond && typeof error.details === 'string' ? JSON.parse(error.details) : null;
        if (d && Number.isFinite(d.max) && d.max >= 0 && d.par_minute > 0) { r.max = d.max; r.rythme = d.par_minute; }
      } catch (e) { if (!r.message) r.message = String((e && e.message) || e); /* sinon : pas de détail lisible (serveur d'avant la migration 005) */ }
      return r;
    },
    // Serveur d'avant la migration 005 : il refuse sans dire ce qu'il accepterait. On refait son calcul avec ses règles
    // (5 milliards de sève par minute depuis la création du compte et depuis le dernier envoi accepté), en retirant
    // deux minutes au temps écoulé, au cas où l'horloge de l'appareil avance. La date de création est celle que donne la
    // session (auth.users) : celle du profil n'est plus lue, l'ancien droit laissait le joueur la modifier.
    // Rend { max, rythme, base } (base : le score déjà classé, 0 s'il n'y en a pas), ou null.
    async scoreLimit() {
      if (!user) return null;
      const PAR_MIN = 5e9, MARGE = 2, min = d => Math.max(0, (Date.now() - Date.parse(d)) / 60000 - MARGE);
      const age = min(user.created_at);
      if (!Number.isFinite(age)) return null;
      const s = await sb.from('scores').select('total, updated_at').eq('user_id', user.id).maybeSingle();
      if (s.error) return null;
      const base = s.data ? s.data.total : 0;
      let max = PAR_MIN * Math.max(age, 1);
      if (s.data) max = Math.min(max, base + PAR_MIN * min(s.data.updated_at));
      return Number.isFinite(max) && Number.isFinite(base) ? { max, rythme: PAR_MIN, base } : null;
    },
    // Le score réellement classé du joueur connecté, relu dans la table (null : rien de classé, ou pas de réponse).
    async rankedScore() {
      if (!user) return null;
      const { data, error } = await sb.from('scores').select('total').eq('user_id', user.id).maybeSingle();
      return !error && data && Number.isFinite(data.total) ? data.total : null;
    },
    // Jetons du hameau (migration 006). Rend le nombre inscrit, ou null : pas de réponse, ou serveur d'avant la migration.
    async submitJetons(n) {
      if (!user) return null;
      try { const { data, error } = await sb.rpc('submit_jetons', { p_jetons: n }); return !error && Number.isFinite(data) ? data : null; } catch (e) { return null; }
    },
    async leaderboard(n) {
      const lire = c => sb.from('leaderboard').select(c).limit(n || 10), base = 'pseudo, total, biomes, species';
      let { data, error } = await lire(base + ', jetons');
      if (error && error.code === '42703') ({ data, error } = await lire(base)); // serveur d'avant la migration 006 : pas de colonne jetons
      if (error) throw error;
      return data || [];
    },
    // Place d'un score : combien de joueurs sont devant, et combien de classés en tout.
    async rank(total) {
      const compte = q => q.then(({ count, error }) => { if (error) throw error; return count || 0; });
      const t = () => sb.from('scores').select('user_id', { count: 'exact', head: true });
      const [devant, tous] = await Promise.all([compte(t().gt('total', total)), compte(t())]);
      return { devant, total: tous };
    },
    // Droit à l'effacement (RGPD) : supprime la sauvegarde, le score et le profil.
    async eraseMyData() {
      if (!user) return;
      for (const f of [() => sb.from('scores').delete().eq('user_id', user.id), () => sb.from('saves').delete().eq('user_id', user.id), () => sb.rpc('delete_my_account')]) {
        const { error } = await f(); if (error) throw error;
      }
    }
  };
})();
