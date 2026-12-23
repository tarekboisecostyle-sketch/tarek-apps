-- Déjà appliqué (migration bes_nom_liste_papier, 2026-12-23), après 2026-12-23_bes_noms_chantiers.sql
-- Sorties : nom écrit sur la liste papier (nomListe) + chantier de l'application. Le lien est retenu pour la fois suivante.
create or replace function public.bes_chantier_sortie(v jsonb) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(coalesce(case when v->>'personne' is not null then v->>'detail' else substring(v->>'detail' from '^.*?\s+[—–-]\s+(.*)$') end, ''), '\s+', ' ', 'g'));
$$;
create or replace function public.bes_noms_chantiers(j jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(distinct n), '[]'::jsonb) from (
    select btrim(regexp_replace(c->>'nom', '\s+', ' ', 'g')) n from jsonb_array_elements(coalesce(j->'chantiers','[]'::jsonb)) c
      where coalesce(c->>'statut','') <> 'termine' and coalesce(c->>'archive','false') <> 'true'
    union select public.bes_chantier_sortie(v) from jsonb_array_elements(coalesce(j->'sorties','[]'::jsonb)) v
      where v->>'destination' = 'Chantier' and coalesce(v->>'typeMvt','') <> 'AJUSTEMENT_INV'
        and upper(public.bes_chantier_sortie(v)) <> upper(btrim(coalesce(v->>'nomListe','')))) a
  where n <> '' and lower(n) <> 'chantier à préciser';
$$;
-- dernier chantier choisi pour chaque nom de liste papier
create or replace function public.bes_liens_liste(j jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('n', n, 'c', c)), '[]'::jsonb) from (
    select distinct on (upper(btrim(v->>'nomListe'))) btrim(v->>'nomListe') n, public.bes_chantier_sortie(v) c
    from jsonb_array_elements(coalesce(j->'sorties','[]'::jsonb)) with ordinality x(v,o)
    where btrim(coalesce(v->>'nomListe','')) <> '' and public.bes_chantier_sortie(v) not in ('')
      and upper(public.bes_chantier_sortie(v)) <> upper(btrim(v->>'nomListe'))
    order by upper(btrim(v->>'nomListe')), o) a;
$$;
revoke all on function public.bes_chantier_sortie(jsonb), public.bes_noms_chantiers(jsonb), public.bes_liens_liste(jsonb) from public, anon, authenticated;

do $m$
declare f text; r text[]; a text;
begin
  foreach r slice 1 in array array[
    ['public.bes_stock_lire()', $a$'chantiers', public.bes_noms_chantiers(j),$a$, $b$'chantiers', public.bes_noms_chantiers(j), 'liens', public.bes_liens_liste(j),$b$],
    ['public.bes_stock_appliquer(jsonb,public.bes_stock_saisies)', $a$'bs', d->'bs', 'bsAuto', d->'bsAuto');$a$, $b$'bs', d->'bs', 'bsAuto', d->'bsAuto')
      || case when coalesce(d->>'nomListe','') <> '' then jsonb_build_object('nomListe', d->'nomListe') else '{}'::jsonb end;$b$],
    ['public.bes_stock_saisir_lot(text,jsonb,jsonb)', $a$'detail', tx, 'bsAuto', bs = '');$a$, $b$'detail', tx, 'bsAuto', bs = '')
      || case when public.bes_stock_texte(p_data->>'nomListe', 80) <> '' then jsonb_build_object('nomListe', public.bes_stock_texte(p_data->>'nomListe', 80)) else '{}'::jsonb end;$b$]] loop
    f := pg_get_functiondef(r[1]::regprocedure);
    assert length(f) - length(replace(f, r[2], '')) = length(r[2]), r[1];
    execute replace(f, r[2], r[3]);
  end loop;
end $m$;
