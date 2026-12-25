-- Sylve : le classement accepte les fins de partie.
-- Avec l'arbre des savoirs complet, une parcelle dépasse 2 millions de sève par minute (jusqu'à 120 millions dans tools/parties.js), et une rencontre épique offre 8 min de production d'un coup :
-- le plafond de la migration 002 refuserait des scores honnêtes. On le relève à 5 milliards. Le nombre d'espèces passe aussi de 41 à 53 (13 nouveaux animaux) : la borne monte à 60.
-- La fonction garde le même nom et les mêmes paramètres ; seules ces deux bornes changent.
do $$
declare def text;
begin
  select pg_get_functiondef('public.submit_score(double precision, integer, integer)'::regprocedure) into def;
  if position('double precision := 2000000;' in def) = 0 then
    raise exception 'submit_score ne correspond pas à la migration 002 : rien n''a été modifié';
  end if;
  if position('p_species > 41' in def) = 0 then
    raise exception 'borne des espèces introuvable : rien n''a été modifié';
  end if;
  execute replace(replace(def, 'double precision := 2000000;', 'double precision := 5000000000;'), 'p_species > 41', 'p_species > 60');
end $$;

-- Place d'un joueur : le classement compte les scores supérieurs au sien.
create index if not exists scores_total_idx on public.scores (total desc);
