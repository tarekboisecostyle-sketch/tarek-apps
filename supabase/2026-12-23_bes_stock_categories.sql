-- Catégories du stock (2026-12-23), déjà appliqué par les migrations bes_stock_categories et bes_stock_categorie_emballage.
-- 1) bes_stock_saisir accepte les nouvelles catégories ; les anciens noms Bois / Panneaux sont convertis.
-- 2) Les fiches produits ont seulement changé de catégorie : références, quantités et prix identiques.
do $m$
declare f text; a text; b text;
begin
  f := pg_get_functiondef('public.bes_stock_saisir(text,jsonb)'::regprocedure);
  if f like '%Emballage%' then return; end if;
  a := $a$      'cat', p_data->>'cat',$a$;
  b := $b$      'cat', case p_data->>'cat' when 'Bois' then 'Bois massif' when 'Panneaux' then 'Panneaux MDF' else p_data->>'cat' end,$b$;
  assert (length(f) - length(replace(f, a, ''))) = length(a), 'cat';
  f := replace(f, a, b);
  a := $a$when 'Bois' then 'BOI' when 'Panneaux' then 'PAN' when$a$;
  b := $b$when 'Bois massif' then 'BOI' when 'Panneaux MDF' then 'PAN' when 'Contreplaqué et latté' then 'CTP'
      when 'Mélaminé et stratifié' then 'MEL' when 'Verre et miroir' then 'VER' when 'Électricité et LED' then 'ELE'
      when 'Emballage' then 'EMB' when$b$;
  assert (length(f) - length(replace(f, a, ''))) = length(a), 'prefixe';
  execute replace(f, a, b);
end $m$;
