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
    async submitScore(total, biomes, species) {
      if (!user) return;
      const { error } = await sb.rpc('submit_score', { p_total: total, p_biomes: biomes, p_species: species });
      if (error) console.warn('Sylve : score refusé', error.message);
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
