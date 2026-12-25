-- Sylve : neuvième milieu, le marais saumâtre.
-- Le classement refusait plus de 8 milieux. La borne passe à 9 ; le reste de la fonction ne change pas.
-- 37 plantes et 23 animaux font 60 espèces : la borne de la migration 003 (60) suffit.
-- À appliquer AVANT la mise en ligne du site : la fonction continue d'accepter les anciennes versions du jeu.
do $$
declare def text;
begin
  select pg_get_functiondef('public.submit_score(double precision, integer, integer)'::regprocedure) into def;
  if position('p_biomes > 8' in def) = 0 then
    raise exception 'borne des milieux introuvable : rien n''a été modifié';
  end if;
  execute replace(def, 'p_biomes > 8', 'p_biomes > 9');
end $$;
