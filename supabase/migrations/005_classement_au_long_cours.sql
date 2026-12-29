-- Sylve : le classement suit les joueurs qui renouvellent longtemps, et ne croit plus une date que le joueur peut écrire.
--
-- Le constat (28 décembre 2026, 120 parties simulées de 30 et 60 h de jeu actif, huit rythmes de jeu, quatre façons de renouveler) :
-- l'Humus multiplie la sève cycle après cycle. Un joueur honnête qui continue à faire des Renouveaux produit 5 milliards
-- de sève par minute vers 8 à 12 h de jeu, jusqu'à 50 milliards à 30 h, et 600 milliards en pointe à 60 h. Une rencontre
-- ajoute d'un coup jusqu'à 20 minutes de production (38 minutes mesurées en une seule minute de jeu). Avec le plafond de la
-- migration 003 (5 milliards par minute), les premiers refus tombent entre 3 et 6 h de jeu, et dès 4 à 9 h le score classé
-- ne suit plus : il reste figé pendant toute la séance, parfois pendant des semaines.
--
-- La faille corrigée (contrôle du 29 décembre 2026) : depuis la migration 002, la fonction lisait la date de création du compte
-- dans public.profiles, et la politique « chacun modifie son profil » de la 001 laissait le joueur écrire toutes les colonnes
-- de sa ligne. En reculant lui-même cette date, il faisait accepter n'importe quel score.
--
-- Ce que fait cette migration, et rien d'autre :
--   1. deux plafonds au lieu d'un.
--      Entre deux envois : 10 000 milliards (1e13) de sève par minute, au lieu de 5 milliards. Besoin mesuré en un seul envoi :
--      2,2e12 à 30 h de jeu et 6,8e12 à 60 h (une rencontre légendaire).
--      Depuis la création du compte : 1 000 milliards (1e12) de sève par minute de temps réel. Besoin mesuré (score divisé par
--      les minutes réelles écoulées depuis le début de la partie) : 3,5e10 à 30 h de jeu, 7,2e10 à 60 h, pour le joueur le plus
--      assidu (8 h par jour). La marge est de 14 : elle couvre une phase agraire qui multiplierait la sève par 10, pas par 25
--      (voir docs/conception.md, « Le contrôle des scores ») ;
--   2. la date de création du compte est lue dans auth.users, que le joueur ne peut pas écrire. La colonne created_at de
--      public.profiles ne sert plus à rien dans le contrôle ;
--   3. le droit de modifier son profil est réduit à la colonne pseudo, la seule que le jeu modifie ;
--   4. un refus dit ce qui aurait été accepté (champ « detail » de l'erreur : {"max": …, "par_minute": …, "regle": "age" ou
--      "ecart"}). « par_minute » est le rythme de la règle qui a refusé. Le jeu s'en sert pour envoyer un score plafonné au
--      lieu de rester bloqué ; les anciennes versions l'ignorent ;
--   5. le score précédent est lu sous verrou : deux envois simultanés du même joueur passent l'un après l'autre, un score ne
--      recule jamais, et deux premiers envois simultanés ne produisent plus d'erreur ;
--   6. un envoi fait moins de 30 s après le précédent est ignoré sans erreur, même s'il dépasse le plafond (avant, il pouvait
--      être refusé) ; une valeur absente (null) ou « NaN » est refusée comme « hors limites » (avant : par une erreur de
--      contrainte pour null, et comme « progression invraisemblable » pour NaN, que PostgreSQL range au-dessus de tout nombre).
-- Ce qui ne change pas : le nom, les paramètres et le type de retour de la fonction, les messages d'erreur, la marge fixe de
-- 5 000, les bornes de la migration 004 (9 milieux, 60 espèces), les tables, la vue leaderboard, les politiques d'accès.
-- Aucune ligne n'est modifiée ni supprimée, dans aucune table.
--
-- Les comptes dont la date aurait été reculée avant cette migration n'en tirent plus rien : leur vraie date s'applique dès le
-- prochain envoi. Un score déjà classé au-dessus de ce que permet l'âge réel du compte reste affiché (rien n'est effacé), mais
-- il ne peut plus monter tant que l'âge du compte ne l'a pas rattrapé. La requête de constat du README.md les liste.
--
-- Ces plafonds n'arrêtent pas un tricheur patient : ils bornent ce qu'un compte peut afficher (1e12 par minute écoulée depuis
-- sa création, soit le meilleur score honnête mesuré en 30 h au lieu de 3) et refusent les valeurs absurdes. Le serveur ne sait
-- rien de la partie : il ne connaît que l'âge du compte et le dernier envoi.
--
-- Ordre : cette migration peut être appliquée AVANT ou APRÈS la mise en ligne du site. L'ancienne version du jeu fonctionne
-- avec cette fonction, et la nouvelle version fonctionne avec l'ancienne fonction (elle plafonne alors à 5 milliards par minute).
-- Elle peut être rejouée sans dommage, et s'applique aussi sur une base qui n'a pas reçu la 004.
-- Retour en arrière : voir README.md (002, 003, 004 rétablissent la fonction ; le droit réduit sur profiles reste en place).
-- Les migrations futures qui retouchent la fonction par remplacement de texte (comme 003 et 004) trouveront ici les repères
-- « p_biomes > 9 », « p_species > 60 », « max_rate constant double precision := 10000000000000; » (entre deux envois) et
-- « age_rate constant double precision := 1000000000000; » (depuis la création du compte).

-- Garde-fou : la fonction appartiendra au rôle qui exécute cette migration, et elle doit pouvoir lire la date de création
-- des comptes. Si ce n'est pas le cas, on s'arrête ici, avant d'avoir changé quoi que ce soit.
do $$
declare ok boolean := false;
begin
  begin
    ok := has_column_privilege('auth.users', 'created_at', 'select') and has_column_privilege('auth.users', 'id', 'select');
  exception when others then
    ok := false; -- schéma auth inaccessible, ou colonne absente
  end;
  if not ok then
    raise exception 'le rôle % ne peut pas lire auth.users (id, created_at) : rien n''a été modifié', current_user;
  end if;
end $$;

create or replace function public.submit_score(p_total double precision, p_biomes int, p_species int)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  prev public.scores%rowtype;
  born timestamptz;
  allowed double precision;
  by_gap double precision;
  rate double precision;
  rule text := 'age';
  max_rate constant double precision := 10000000000000;
  age_rate constant double precision := 1000000000000;
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  if p_total is null or p_biomes is null or p_species is null
     or p_biomes < 1 or p_biomes > 9 or p_species < 0 or p_species > 60
     or p_total < 0 or p_total = 'Infinity'::float8 or p_total = 'NaN'::float8 then
    raise exception 'valeurs hors limites';
  end if;

  -- la date de création vient de auth.users : le joueur ne peut pas l'écrire (celle de public.profiles n'est plus lue)
  select u.created_at into born from auth.users u where u.id = auth.uid();
  if born is null or not exists (select 1 from public.profiles p where p.id = auth.uid()) then
    raise exception 'profil introuvable';
  end if;
  -- plafond absolu depuis la création du compte
  allowed := age_rate * greatest(extract(epoch from (now() - born)) / 60.0, 1);
  rate := age_rate;

  -- le verrou fait attendre un second envoi du même joueur : il relit alors le score que le premier vient d'écrire
  select * into prev from public.scores where user_id = auth.uid() for update;
  if found then
    if p_total < prev.total then
      return; -- un score ne recule pas
    end if;
    if now() - prev.updated_at < interval '30 seconds' then
      return; -- trop rapproché : ignoré sans erreur
    end if;
    -- plafond depuis le dernier envoi accepté
    by_gap := prev.total + max_rate * extract(epoch from (now() - prev.updated_at)) / 60.0 + 5000;
    if by_gap < allowed then
      allowed := by_gap; rate := max_rate; rule := 'ecart';
    end if;
  end if;

  if p_total > allowed then
    -- le détail donne le plus grand score acceptable à cet instant, et le rythme auquel il monte : le jeu renvoie alors un score plafonné
    raise exception 'progression invraisemblable'
      using detail = json_build_object('max', allowed, 'par_minute', rate, 'regle', rule)::text;
  end if;

  if prev.user_id is not null then
    update public.scores
       set total = p_total, biomes = p_biomes, species = p_species, updated_at = now()
     where user_id = auth.uid();
  else
    -- premier score. Si un autre premier envoi du même joueur vient de passer, celui-ci est « trop rapproché » : ignoré sans erreur
    insert into public.scores (user_id, total, biomes, species) values (auth.uid(), p_total, p_biomes, p_species)
    on conflict (user_id) do nothing;
  end if;
end;
$$;

revoke execute on function public.submit_score(double precision, int, int) from public, anon;
grant execute on function public.submit_score(double precision, int, int) to authenticated;

-- Le profil : le joueur ne modifie plus que son pseudo. La politique « chacun modifie son profil » (001) continue de
-- limiter chacun à sa propre ligne ; ce droit par colonne s'y ajoute. La création du profil à l'inscription
-- (handle_new_user) et la suppression du compte (delete_my_account) ne passent pas par ce droit : rien ne change pour elles.
revoke update on public.profiles from anon, authenticated;
grant update (pseudo) on public.profiles to authenticated;
