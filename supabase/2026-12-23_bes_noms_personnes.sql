-- Déjà appliqué (migration bes_noms_personnes, 2026-12-23), après 2026-12-23_bes_outillage.sql
-- Liste des personnes (chefs, sorties, outillage) proposée à la saisie. Aucun nom de client ni de chantier.
create or replace function public.bes_noms_personnes(j jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(distinct p), '[]'::jsonb) from (
    select upper(btrim(value)) p from jsonb_array_elements_text(coalesce(j->'chefs','[]'::jsonb))
    union select upper(btrim(coalesce(v->>'personne', (regexp_split_to_array(coalesce(v->>'detail',''), '\s+[—–-]\s+'))[1])))
      from jsonb_array_elements(coalesce(j->'sorties','[]'::jsonb)) v where coalesce(v->>'typeMvt','') <> 'AJUSTEMENT_INV' and coalesce(v->>'destination','') <> 'Autres'
    union select personne from public.bes_outillage) a where p <> '';
$$;
revoke all on function public.bes_noms_personnes(jsonb) from public, anon, authenticated;

do $m$
declare f text; a text;
begin
  f := pg_get_functiondef('public.bes_stock_lire()'::regprocedure);
  a := $a$'comptage', public.bes_autorise(),$a$;
  assert length(f) - length(replace(f, a, '')) = length(a), 'stock_lire';
  execute replace(f, a, a || $b$ 'chefs', coalesce(j->'chefs','[]'::jsonb), 'personnes', public.bes_noms_personnes(j),$b$);
  f := pg_get_functiondef('public.bes_outillage_lire()'::regprocedure);
  a := $a$'admin', public.bes_autorise(),$a$;
  assert length(f) - length(replace(f, a, '')) = length(a), 'outillage_lire';
  f := replace(f, a, a || $b$ 'chefs', coalesce(j->'chefs','[]'::jsonb),$b$);
  a := substring(f from $r$\(select coalesce\(jsonb_agg\(distinct p\).*?public\.bes_outillage\) a\)$r$);
  assert a is not null, 'personnes';
  execute replace(f, a, 'public.bes_noms_personnes(j)');
end $m$;
