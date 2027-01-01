-- Un bon de sortie automatique (BS-001-2026) ne continue pas l'année suivante : nouvelle année = nouveaux bons.
create or replace function public.bes_bon_du_chantier(j jsonb, chantier text, liste text)
 returns text language sql stable set search_path to ''
as $function$
  select x->>'bs' from jsonb_array_elements(public.bes_bons_chantiers(j)) with ordinality t(x,o),
    (select public.bes_cle_bon(chantier) c, public.bes_cle_bon(liste) l) k
  where k.c not in ('', 'CHANTIER A PRECISER')
    and (x->>'bs' !~ '^BS-\d+-\d{4}$' or right(x->>'bs', 4) = extract(year from current_date)::int::text)
    and k.c in (public.bes_cle_bon(x->'c'->>0), public.bes_cle_bon(x->'c'->>1))
    and (k.l = '' or public.bes_cle_bon(x->>'l') in ('', k.l))
  order by (k.l <> '' and public.bes_cle_bon(x->>'l') = k.l) desc, o limit 1;
$function$;
