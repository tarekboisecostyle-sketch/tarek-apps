-- Déjà appliqué (migration bes_noms_chantiers, 2026-12-23), après 2026-12-23_bes_noms_personnes.sql
-- Même liste de chantiers dans FacturePro et bes-stock : les noms seulement (ni client, ni téléphone, ni montant).
create or replace function public.bes_noms_chantiers(j jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(distinct n), '[]'::jsonb) from (
    select btrim(regexp_replace(c->>'nom', '\s+', ' ', 'g')) n from jsonb_array_elements(coalesce(j->'chantiers','[]'::jsonb)) c
      where coalesce(c->>'statut','') <> 'termine' and coalesce(c->>'archive','false') <> 'true'
    union select btrim(regexp_replace(case when v->>'personne' is not null then v->>'detail' else substring(v->>'detail' from '^.*?\s+[—–-]\s+(.*)$') end, '\s+', ' ', 'g'))
      from jsonb_array_elements(coalesce(j->'sorties','[]'::jsonb)) v where v->>'destination' = 'Chantier' and coalesce(v->>'typeMvt','') <> 'AJUSTEMENT_INV') a
  where n <> '' and lower(n) <> 'chantier à préciser';
$$;
revoke all on function public.bes_noms_chantiers(jsonb) from public, anon, authenticated;
do $m$
declare f text; a text := $a$'personnes', public.bes_noms_personnes(j),$a$; p text;
begin
  foreach p in array array['public.bes_stock_lire()','public.bes_outillage_lire()'] loop
    f := pg_get_functiondef(p::regprocedure);
    assert length(f) - length(replace(f, a, '')) = length(a), p;
    execute replace(f, a, a || $b$ 'chantiers', public.bes_noms_chantiers(j),$b$);
  end loop;
end $m$;
