-- Page « bes-stock » : nom et unité bloqués quand l'article a des mouvements (2026-12-24). Aucune donnée modifiée.
do $m$
declare f text; a text; b text;
begin
  f := pg_get_functiondef('public.bes_stock_saisir(text,jsonb)'::regprocedure);
  a := $a$if p_type = 'modif' then d := d || jsonb_build_object('ref', r);$a$;
  b := $b$if p_type = 'modif' then
      if (btrim(p->>'des') is distinct from d->>'des' or p->>'unit' is distinct from d->>'unit') and exists (
        select 1 from jsonb_array_elements(coalesce(j->'entrees','[]'::jsonb) || coalesce(j->'sorties','[]'::jsonb)) e where e->>'produitRef' = r) then
        raise exception 'Nom et unité bloqués : cet article a des mouvements. Crée un nouveau produit.'; end if;
      d := d || jsonb_build_object('ref', r);$b$;
  if (length(f) - length(replace(f, a, ''))) <> length(a) then raise exception 'bes_stock_saisir : texte attendu introuvable'; end if;
  execute replace(f, a, b);

  f := pg_get_functiondef('public.bes_stock_lire()'::regprocedure);
  a := $a$'fournisseur',v->'fournisseur') order by$a$;
  b := $b$'fournisseur',v->'fournisseur','bloque', coalesce(v->>'ref','') in (select coalesce(e->>'produitRef','-')
          from jsonb_array_elements(coalesce(j->'entrees','[]'::jsonb) || coalesce(j->'sorties','[]'::jsonb)) e)) order by$b$;
  if (length(f) - length(replace(f, a, ''))) <> length(a) then raise exception 'bes_stock_lire : texte attendu introuvable'; end if;
  execute replace(f, a, b);
end $m$;

-- Suite : compare le nom nettoyé (apostrophes, guillemets) et garde le nom et l'unité d'origine
do $m$
declare f text; a text; b text;
begin
  f := pg_get_functiondef('public.bes_stock_saisir(text,jsonb)'::regprocedure);
  a := $a$      if (btrim(p->>'des') is distinct from d->>'des' or p->>'unit' is distinct from d->>'unit') and exists (
        select 1 from jsonb_array_elements(coalesce(j->'entrees','[]'::jsonb) || coalesce(j->'sorties','[]'::jsonb)) e where e->>'produitRef' = r) then
        raise exception 'Nom et unité bloqués : cet article a des mouvements. Crée un nouveau produit.'; end if;$a$;
  b := $b$      if exists (select 1 from jsonb_array_elements(coalesce(j->'entrees','[]'::jsonb) || coalesce(j->'sorties','[]'::jsonb)) e where e->>'produitRef' = r) then
        if public.bes_stock_texte(p->>'des', 120) is distinct from d->>'des' or (coalesce(p->>'unit','') <> '' and public.bes_stock_texte(p->>'unit', 15) is distinct from d->>'unit') then
          raise exception 'Nom et unité bloqués : cet article a des mouvements. Crée un nouveau produit.'; end if;
        d := d || jsonb_build_object('des', p->'des', 'unit', coalesce(nullif(p->>'unit',''), d->>'unit'));
      end if;$b$;
  if (length(f) - length(replace(f, a, ''))) <> length(a) then raise exception 'bes_stock_saisir : texte attendu introuvable'; end if;
  execute replace(f, a, b);
end $m$;
