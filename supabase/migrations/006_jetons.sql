-- Sylve : les jetons du hameau au classement.
--
-- Un jeton se gagne dans le jeu à la fin de chaque année du domaine passée en entier au niveau 3, en mode Exigeant, besoins
-- couverts, sans qu'aucun milieu soit tombé en mauvais état (domJetonFaute et domCloture, js/economy.js).
-- Ce que fait cette migration, et rien d'autre :
--   1. deux colonnes de plus dans public.scores : jetons (0 par défaut) et jetons_le (date de la dernière hausse) ;
--   2. la colonne jetons à la fin de la vue leaderboard. L'ordre du classement ne change pas : la sève récoltée ;
--   3. une fonction submit_jetons(p_jetons), séparée de submit_score, qui n'est pas touchée.
-- Le serveur ne connaît pas la partie : comme pour la sève, il borne ce qu'un compte peut déclarer. Une année du domaine dure une
-- heure de jeu ; un compte ne peut donc pas avoir plus de jetons que d'heures depuis sa création, ni en gagner plus d'un par
-- tranche de 55 minutes depuis la dernière hausse. Au-delà, la fonction inscrit ce qui passe et le rend : le jeu renvoie le reste
-- plus tard. Si la durée de l'année (AGR.an) change dans le jeu, ces deux bornes sont à revoir.
-- Aucune ligne n'est supprimée, aucun score n'est modifié. Peut être rejouée sans dommage.
-- Ordre : avant ou après la mise en ligne du site. Sans elle, le jeu affiche le classement sans jetons.

alter table public.scores add column if not exists jetons int not null default 0 check (jetons >= 0);
alter table public.scores add column if not exists jetons_le timestamptz;

create or replace view public.leaderboard
with (security_invoker = true) as
  select p.pseudo, s.total, s.biomes, s.species, s.updated_at, s.jetons
    from public.scores s
    join public.profiles p on p.id = s.user_id
   order by s.total desc;

-- Rend le nombre de jetons inscrits après l'envoi. Il faut un score déjà classé ; sinon, rend 0.
create or replace function public.submit_jetons(p_jetons int)
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  prev public.scores%rowtype;
  born timestamptz;
  ok int;
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  if p_jetons is null or p_jetons < 0 then
    raise exception 'valeurs hors limites';
  end if;
  select u.created_at into born from auth.users u where u.id = auth.uid();
  select * into prev from public.scores where user_id = auth.uid() for update;
  if born is null or not found then
    return 0;
  end if;
  ok := least(p_jetons, floor(extract(epoch from (now() - born)) / 3600)::int);
  if prev.jetons_le is not null then
    ok := least(ok, prev.jetons + floor(extract(epoch from (now() - prev.jetons_le)) / 3300)::int);
  end if;
  if ok <= prev.jetons then
    return prev.jetons; -- un total ne recule pas
  end if;
  update public.scores set jetons = ok, jetons_le = now() where user_id = auth.uid();
  return ok;
end;
$$;

revoke execute on function public.submit_jetons(int) from public, anon;
grant execute on function public.submit_jetons(int) to authenticated;
