-- Sylve : contrôles plus stricts du classement et des sauvegardes (audit technique).
-- Production maximale observée en simulation : environ 150 000 sève/min en fin de partie.
-- On autorise 2 000 000 sève/min (marge ×13 pour les rencontres et bonus), au plus un envoi toutes les 30 s.

create or replace function public.submit_score(p_total double precision, p_biomes int, p_species int)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  prev public.scores%rowtype;
  born timestamptz;
  minutes double precision;
  max_rate constant double precision := 2000000;
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  if p_biomes < 1 or p_biomes > 8 or p_species < 0 or p_species > 41 or p_total < 0 or p_total = 'Infinity'::float8 or p_total <> p_total then
    raise exception 'valeurs hors limites';
  end if;

  select created_at into born from public.profiles where id = auth.uid();
  if born is null then
    raise exception 'profil introuvable';
  end if;
  -- plafond absolu depuis la création du compte
  if p_total > max_rate * greatest(extract(epoch from (now() - born)) / 60.0, 1) then
    raise exception 'progression invraisemblable';
  end if;

  select * into prev from public.scores where user_id = auth.uid();
  if found then
    if p_total < prev.total then
      return; -- un score ne recule pas
    end if;
    if now() - prev.updated_at < interval '30 seconds' then
      return; -- trop rapproché : ignoré sans erreur
    end if;
    minutes := extract(epoch from (now() - prev.updated_at)) / 60.0;
    if p_total - prev.total > max_rate * minutes + 5000 then
      raise exception 'progression invraisemblable';
    end if;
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

-- Un joueur ne peut plus supprimer puis recréer son score ; l'effacement complet passe par delete_my_account().
drop policy if exists "chacun efface son score" on public.scores;

-- Taille et version des sauvegardes bornées.
alter table public.saves drop constraint if exists saves_state_taille;
alter table public.saves add constraint saves_state_taille check (pg_column_size(state) < 50000);
alter table public.saves drop constraint if exists saves_version_bornee;
alter table public.saves add constraint saves_version_bornee check (save_version between 1 and 100);
