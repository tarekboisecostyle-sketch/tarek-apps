-- Page stock : prix d'achat TTC facultatif à la création d'un article (rangé en HT dans FacturePro).
-- Sans prix, l'article est créé comme avant (pu = 0). Corrige les deux fonctions en place, sans toucher aux données.
do $m$
declare f text; a text; b text;
begin
  f := pg_get_functiondef('public.bes_stock_saisir(text,jsonb)'::regprocedure);
  if position('prixTTC' in f) = 0 then
    a := $x$    d := d || jsonb_build_object('ref', pre || '-' || lpad(n::text, greatest(3, length(n::text)), '0'));$x$;
    b := a || $x$
    q := nullif(replace(btrim(coalesce(p_data->>'prixTTC', '')), ',', '.'), '')::numeric;   -- facultatif
    if q = 'NaN'::numeric or q < 0 or q > 10000000 then raise exception 'Prix invalide'; end if;
    if q > 0 then d := d || jsonb_build_object('prixTTC', q); end if;$x$;
    if (length(f) - length(replace(f, a, ''))) <> length(a) then raise exception 'bes_stock_saisir : texte attendu introuvable'; end if;
    execute replace(f, a, b);
  end if;

  f := pg_get_functiondef('public.bes_stock_appliquer(jsonb,public.bes_stock_saisies)'::regprocedure);
  if position('prixTTC' in f) = 0 then
    a := $x$'fournisseur', d->'fournisseur', 'qty', 0, 'pu', 0)));$x$;
    b := $x$'fournisseur', d->'fournisseur', 'qty', 0, 'pu', 0)
        || case when (d->>'prixTTC')::numeric > 0 then jsonb_build_object('prixRefTTC', d->'prixTTC',
             'pu', round((d->>'prixTTC')::numeric / (1 + coalesce(nullif((j->'params'->>'tva')::numeric, 0), 20) / 100), 4)) else '{}'::jsonb end));$x$;
    if (length(f) - length(replace(f, a, ''))) <> length(a) then raise exception 'bes_stock_appliquer : texte attendu introuvable'; end if;
    execute replace(f, a, b);
  end if;
end $m$;
