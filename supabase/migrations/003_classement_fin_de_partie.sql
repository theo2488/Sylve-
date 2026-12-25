-- Sylve : le classement accepte les fins de partie.
-- Avec l'arbre des savoirs complet, une parcelle dépasse 2 millions de sève par minute (jusqu'à 45 millions dans tools/parties.js) :
-- le plafond de la migration 002 refuserait des scores honnêtes. On le relève à 200 millions, le reste du contrôle ne change pas.
-- La fonction garde le même nom et les mêmes paramètres ; seule la constante max_rate change.
do $$
declare def text;
begin
  select pg_get_functiondef('public.submit_score(double precision, integer, integer)'::regprocedure) into def;
  if position('double precision := 2000000;' in def) = 0 then
    raise exception 'submit_score ne correspond pas à la migration 002 : rien n''a été modifié';
  end if;
  execute replace(def, 'double precision := 2000000;', 'double precision := 200000000;');
end $$;

-- Place d'un joueur : le classement compte les scores supérieurs au sien.
create index if not exists scores_total_idx on public.scores (total desc);
