-- Sylve : schéma de la base Supabase.
-- À coller dans Supabase > SQL Editor > New query, puis « Run ».
-- Trois tables : profils publics, sauvegardes privées, scores publics.
-- Chaque joueur ne peut lire et écrire que ses propres données (Row Level Security).

-- ---------- Profils ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text unique not null check (char_length(pseudo) between 3 and 24),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profils lisibles par tous" on public.profiles;
create policy "profils lisibles par tous" on public.profiles
  for select using (true);
drop policy if exists "chacun modifie son profil" on public.profiles;
create policy "chacun modifie son profil" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Création automatique du profil à l'inscription (pseudo provisoire modifiable).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, pseudo)
  values (new.id, 'naturaliste-' || substr(replace(new.id::text, '-', ''), 1, 8))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Sauvegardes ----------
create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  save_version int not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;

drop policy if exists "chacun gère sa sauvegarde" on public.saves;
create policy "chacun gère sa sauvegarde" on public.saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Scores ----------
create table if not exists public.scores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  total double precision not null default 0,
  biomes int not null default 1,
  species int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.scores enable row level security;

drop policy if exists "scores lisibles par tous" on public.scores;
create policy "scores lisibles par tous" on public.scores
  for select using (true);
drop policy if exists "chacun efface son score" on public.scores;
create policy "chacun efface son score" on public.scores
  for delete using (auth.uid() = user_id);
-- Aucune politique d'insertion ou de mise à jour directe :
-- les scores passent uniquement par submit_score(), qui contrôle la plausibilité.

create or replace function public.submit_score(p_total double precision, p_biomes int, p_species int)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  prev public.scores%rowtype;
  minutes double precision;
  allowed double precision;
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  if p_biomes < 1 or p_biomes > 8 or p_species < 0 or p_species > 200 or p_total < 0 then
    raise exception 'valeurs hors limites';
  end if;

  select * into prev from public.scores where user_id = auth.uid();

  if found then
    if p_total < prev.total then
      return; -- un score ne recule pas : on ignore sans erreur
    end if;
    minutes := greatest(extract(epoch from (now() - prev.updated_at)) / 60.0, 0.1);
    -- Contrôle volontairement large : au plus 20 fois le total précédent (+ marge fixe) par minute écoulée.
    allowed := (prev.total * 20 + 5000) * minutes;
    if p_total - prev.total > allowed then
      raise exception 'progression invraisemblable';
    end if;
    update public.scores
       set total = p_total, biomes = p_biomes, species = p_species, updated_at = now()
     where user_id = auth.uid();
  else
    if p_total > 1e6 then
      raise exception 'premier score invraisemblable';
    end if;
    insert into public.scores (user_id, total, biomes, species)
    values (auth.uid(), p_total, p_biomes, p_species);
  end if;
end;
$$;

revoke execute on function public.submit_score(double precision, int, int) from public, anon;
grant execute on function public.submit_score(double precision, int, int) to authenticated;

-- ---------- Classement ----------
create or replace view public.leaderboard
with (security_invoker = true) as
  select p.pseudo, s.total, s.biomes, s.species, s.updated_at
    from public.scores s
    join public.profiles p on p.id = s.user_id
   order by s.total desc;

grant select on public.leaderboard to anon, authenticated;

-- ---------- Droit à l'effacement (RGPD) ----------
-- Supprime le compte du joueur connecté ; profils, sauvegardes et scores suivent (on delete cascade).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'connexion requise';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
