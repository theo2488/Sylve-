// Configuration de la connexion (Supabase).
// Laisse ces deux valeurs vides pour jouer sans compte : la partie est alors gardée sur l'appareil.
// Pour activer les comptes : crée un projet sur https://supabase.com, puis copie ici
// l'URL du projet et la clé publique « anon » (Project Settings > API).
// La clé « anon » est faite pour être publique : la sécurité repose sur les règles d'accès (RLS)
// définies dans supabase/migrations/001_init.sql. Ne mets JAMAIS ici la clé « service_role ».
window.SYLVE_CONFIG = {
  supabaseUrl: 'https://edpqnhzarycebpbgxznh.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVkcHFuaHphcnljZWJwYmd4em5oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2MTYxNjUsImV4cCI6MjExMzE5MjE2NX0.6rVyLG2fzWQOFIQP4buBWFmOgBP7gPtUD4Gy5Zgg8jU'
};
