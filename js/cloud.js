// Sylve : comptes et sauvegarde en ligne (Supabase). Facultatif.
// Si js/config.js est vide, tout ce module reste inactif et le jeu fonctionne hors ligne.
(function () {
  'use strict';
  const C = window.SYLVE_CONFIG || {};
  const enabled = !!(C.supabaseUrl && C.supabaseAnonKey);
  const SDK = 'vendor/supabase.js'; // copie locale de @supabase/supabase-js 2.49.10 (voir vendor/)
  let sb = null, user = null;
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
    onChange(f) { subs.push(f); },
    // Connexion par lien envoyé par e-mail (pas de mot de passe à gérer).
    async loginEmail(email) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } });
      if (error) throw error;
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
      const { error } = await sb.from('saves').upsert({ user_id: user.id, state, save_version: state.v || 1, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async load() {
      if (!user) return null;
      const { data, error } = await sb.from('saves').select('state, updated_at').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    // Le score passe par une fonction côté serveur qui vérifie que la progression est plausible.
    // Rend { ok: true } si l'envoi est passé. Sinon { ok: false, plafond, max, rythme } : plafond dit que le serveur juge la
    // progression trop rapide ; max est le plus grand score qu'il accepterait maintenant et rythme ce qu'il autorise de plus
    // par minute (migration 005 ; null si le serveur ne le dit pas). Ne lève jamais d'erreur : un refus n'est pas une panne.
    async submitScore(total, biomes, species) {
      if (!user) return { ok: true };
      const r = { ok: false, plafond: false, max: null, rythme: null };
      try {
        const { error } = await sb.rpc('submit_score', { p_total: total, p_biomes: biomes, p_species: species });
        if (!error) return { ok: true };
        r.plafond = /invraisemblable/.test(error.message || '');
        const d = JSON.parse(error.details);
        if (d && Number.isFinite(d.max) && d.max >= 0 && d.par_minute > 0) { r.max = d.max; r.rythme = d.par_minute; }
      } catch (e) { /* pas de détail (serveur d'avant la migration 005) ou réseau coupé */ }
      return r;
    },
    // Serveur d'avant la migration 005 : il refuse sans dire ce qu'il accepterait. On refait son calcul avec ses règles
    // (5 milliards de sève par minute depuis la création du compte et depuis le dernier envoi accepté), en retirant
    // deux minutes au temps écoulé, au cas où l'horloge de l'appareil avance. Rend { max, rythme }, ou null.
    async scoreLimit() {
      if (!user) return null;
      const PAR_MIN = 5e9, MARGE = 2, min = d => Math.max(0, (Date.now() - Date.parse(d)) / 60000 - MARGE);
      const [p, s] = await Promise.all([sb.from('profiles').select('created_at').eq('id', user.id).maybeSingle(), sb.from('scores').select('total, updated_at').eq('user_id', user.id).maybeSingle()]);
      if (p.error || s.error || !p.data) return null;
      let max = PAR_MIN * Math.max(min(p.data.created_at), 1);
      if (s.data) max = Math.min(max, s.data.total + PAR_MIN * min(s.data.updated_at));
      return Number.isFinite(max) ? { max, rythme: PAR_MIN } : null;
    },
    async leaderboard(n) {
      const { data, error } = await sb.from('leaderboard').select('pseudo, total, biomes, species').limit(n || 10);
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
