-- Un seul N° de bon de sortie par liste papier : même chantier (et même nom de liste s'il est écrit) = même bon,
-- quelle que soit la date. Même règle que BESNoms.bon dans bes-noms.js.
create or replace function public.bes_cle_bon(t text) returns text language sql immutable set search_path to '' as $f$
  select btrim(regexp_replace(upper(regexp_replace(normalize(coalesce(t,''), NFD), '[\u0300-\u036f]', '', 'g')), '[^A-Z0-9\u0621-\u064A]+', ' ', 'g'));
$f$;

-- Bons ouverts par chantier, du plus ancien au plus récent : [{ c:[noms du chantier], l:nom de la liste, bs }]
create or replace function public.bes_bons_chantiers(j jsonb) returns jsonb language sql stable set search_path to '' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('c', c, 'l', l, 'bs', bs) order by d, i), '[]'::jsonb) from (
    select c, l, bs, min(d) d, min(i) i from (
      select jsonb_build_array(public.bes_chantier_sortie(v), coalesce(v->>'chantierNom','')) c, coalesce(v->>'nomListe','') l,
        btrim(v->>'bs') bs, coalesce(v->>'date','') d, coalesce((v->>'id')::numeric, 0) i
      from jsonb_array_elements(coalesce(j->'sorties','[]'::jsonb)) v
      where btrim(coalesce(v->>'bs','')) <> '' and v->>'destination' = 'Chantier' and coalesce(v->>'typeMvt','') <> 'AJUSTEMENT_INV') a
    group by c, l, bs) b;
$f$;

create or replace function public.bes_bon_du_chantier(j jsonb, chantier text, liste text) returns text language sql stable set search_path to '' as $f$
  select x->>'bs' from jsonb_array_elements(public.bes_bons_chantiers(j)) with ordinality t(x,o),
    (select public.bes_cle_bon(chantier) c, public.bes_cle_bon(liste) l) k
  where k.c not in ('', 'CHANTIER A PRECISER')
    and k.c in (public.bes_cle_bon(x->'c'->>0), public.bes_cle_bon(x->'c'->>1))
    and (k.l = '' or public.bes_cle_bon(x->>'l') in ('', k.l))
  order by (k.l <> '' and public.bes_cle_bon(x->>'l') = k.l) desc, o limit 1;
$f$;
revoke all on function public.bes_cle_bon(text), public.bes_bons_chantiers(jsonb), public.bes_bon_du_chantier(jsonb,text,text) from public, anon, authenticated;

do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('public.bes_stock_lire()', $a$'liens', public.bes_liens_liste(j),$a$, $b$'liens', public.bes_liens_liste(j), 'bons', public.bes_bons_chantiers(j),$b$),
    ('public.bes_stock_saisir_lot(text,jsonb,jsonb)', $a$    if bs = '' then
      select coalesce(max($a$, $b$    if bs = '' and p_data->>'destination' = 'Chantier' then
      bs := coalesce(public.bes_bon_du_chantier(j, public.bes_chantier_sortie(jsonb_build_object('detail', tx)), public.bes_stock_texte(p_data->>'nomListe', 80)), '');
      commun := commun || jsonb_build_object('bsAuto', bs = '' or bs ~ '^BS-\d+-\d{4}$');
    end if;
    if bs = '' then
      select coalesce(max($b$)) t(f, avant, apres)
  loop
    d := replace(pg_get_functiondef(r.f::regprocedure), chr(13), '');
    if position(r.apres in d) > 0 then continue; end if;
    if position(r.avant in d) = 0 then raise exception 'Texte introuvable dans %', r.f; end if;
    execute replace(d, r.avant, r.apres);
  end loop;
end $do$;
