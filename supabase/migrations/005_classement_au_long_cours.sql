-- Sylve : le classement suit les joueurs qui renouvellent longtemps.
--
-- Le constat (28 décembre 2026, 120 parties simulées de 30 et 60 h de jeu actif, huit rythmes de jeu, quatre façons de renouveler) :
-- l'Humus multiplie la sève cycle après cycle. Un joueur honnête qui continue à faire des Renouveaux produit 5 milliards
-- de sève par minute vers 8 à 12 h de jeu, jusqu'à 50 milliards à 30 h, et 600 milliards en pointe à 60 h. Une rencontre
-- ajoute d'un coup jusqu'à 20 minutes de production (38 minutes mesurées en une seule minute de jeu). Avec le plafond de la
-- migration 003 (5 milliards par minute), les premiers refus tombent entre 3 et 6 h de jeu, et dès 4 à 9 h le score classé
-- ne suit plus : il reste figé pendant toute la séance, parfois pendant des semaines.
--
-- Ce que fait cette migration, et rien d'autre :
--   1. le plafond passe de 5 milliards à 10 000 milliards (1e13) de sève par minute. Besoin mesuré, lissé sur 30 min :
--      1e11 à 30 h et 2,2e11 à 60 h ; en un seul envoi : 2,2e12 à 30 h et 6,8e12 à 60 h. La marge couvre la phase agraire à venir
--      (sève multipliée par 10 à 25 selon les réglages) ;
--   2. un refus dit désormais ce qui aurait été accepté (champ « detail » de l'erreur : {"max": …, "par_minute": …}).
--      Le jeu s'en sert pour envoyer un score plafonné au lieu de rester bloqué ; les anciennes versions l'ignorent ;
--   3. un envoi fait moins de 30 s après le précédent est ignoré sans erreur, même s'il dépasse le plafond (avant, il pouvait
--      être refusé) ; une valeur absente (null) ou « NaN » est refusée comme « hors limites » (avant : par une erreur de
--      contrainte pour null, et comme « progression invraisemblable » pour NaN, que PostgreSQL range au-dessus de tout nombre).
-- Ce qui ne change pas : le nom, les paramètres et le type de retour de la fonction, les messages d'erreur, les deux contrôles
-- (depuis la création du compte, depuis le dernier envoi), la marge fixe de 5 000, les bornes de la migration 004
-- (9 milieux, 60 espèces), les tables, la vue leaderboard, les droits. Aucune ligne de la table scores n'est modifiée.
--
-- Ce plafond n'arrête pas un tricheur patient : il borne ce qu'un compte peut afficher (1e13 par minute écoulée depuis sa création)
-- et refuse les valeurs absurdes. Le serveur ne sait rien de la partie : il ne connaît que l'âge du compte et le dernier envoi.
--
-- Ordre : cette migration peut être appliquée AVANT ou APRÈS la mise en ligne du site. L'ancienne version du jeu fonctionne
-- avec cette fonction, et la nouvelle version fonctionne avec l'ancienne fonction (elle plafonne alors à 5 milliards par minute).
-- Elle peut être rejouée sans dommage. Retour en arrière : rejouer 002, 003 puis 004 (voir README.md).
-- Les migrations futures qui retouchent la fonction par remplacement de texte (comme 003 et 004) trouveront ici les repères
-- « p_biomes > 9 », « p_species > 60 » et « double precision := 10000000000000; ».

create or replace function public.submit_score(p_total double precision, p_biomes int, p_species int)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  prev public.scores%rowtype;
  born timestamptz;
  allowed double precision;
  max_rate constant double precision := 10000000000000;
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  if p_total is null or p_biomes is null or p_species is null
     or p_biomes < 1 or p_biomes > 9 or p_species < 0 or p_species > 60
     or p_total < 0 or p_total = 'Infinity'::float8 or p_total = 'NaN'::float8 then
    raise exception 'valeurs hors limites';
  end if;

  select created_at into born from public.profiles where id = auth.uid();
  if born is null then
    raise exception 'profil introuvable';
  end if;
  -- plafond absolu depuis la création du compte
  allowed := max_rate * greatest(extract(epoch from (now() - born)) / 60.0, 1);

  select * into prev from public.scores where user_id = auth.uid();
  if found then
    if p_total < prev.total then
      return; -- un score ne recule pas
    end if;
    if now() - prev.updated_at < interval '30 seconds' then
      return; -- trop rapproché : ignoré sans erreur
    end if;
    -- plafond depuis le dernier envoi accepté
    allowed := least(allowed, prev.total + max_rate * extract(epoch from (now() - prev.updated_at)) / 60.0 + 5000);
  end if;

  if p_total > allowed then
    -- le détail donne le plus grand score acceptable à cet instant : le jeu renvoie alors un score plafonné
    raise exception 'progression invraisemblable'
      using detail = json_build_object('max', allowed, 'par_minute', max_rate)::text;
  end if;

  if prev.user_id is not null then
    update public.scores
       set total = p_total, biomes = p_biomes, species = p_species, updated_at = now()
     where user_id = auth.uid();
  else
    insert into public.scores (user_id, total, biomes, species) values (auth.uid(), p_total, p_biomes, p_species);
  end if;
end;
$$;

revoke execute on function public.submit_score(double precision, int, int) from public, anon;
grant execute on function public.submit_score(double precision, int, int) to authenticated;
