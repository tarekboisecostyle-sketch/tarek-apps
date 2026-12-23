-- Page « bes-stock » : comptage réservé à Tarek ; entrées et sorties à plusieurs produits (2026-12-23)
-- Complète 2026-12-22_bes_stock_assistante.sql. Aucune donnée modifiée.

-- Un bon avec plusieurs produits : tout est enregistré, ou rien
create or replace function public.bes_stock_saisir_lot(p_type text, p_data jsonb, p_lignes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb; l jsonb; p jsonb; d jsonb; commun jsonb; q numeric; prix numeric; dt date; n int; i int := 0;
  v_id bigint; ms bigint; ids jsonb := '[]'; tx text; bs text; note text;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
  if p_type is null or p_type not in ('entree','sortie') then raise exception 'Type de saisie inconnu'; end if;
  if jsonb_typeof(p_lignes) is distinct from 'array' or jsonb_array_length(p_lignes) not between 1 and 60 then
    raise exception 'Mets entre 1 et 60 produits'; end if;
  dt := (p_data->>'date')::date;
  if dt is null or dt > current_date + 1 or dt < current_date - 400 then raise exception 'Date invalide'; end if;
  select json::jsonb into j from public.bes_state where id = 'main' for update;
  if j is null then raise exception 'Données FacturePro introuvables'; end if;
  note := public.bes_stock_texte(p_data->>'note', 200);

  if p_type = 'entree' then
    commun := jsonb_build_object('fournisseur', public.bes_stock_texte(p_data->>'fournisseur', 80),
      'bl', public.bes_stock_texte(p_data->>'bl', 40));
  else
    tx := public.bes_stock_texte(p_data->>'detail', 120);
    if coalesce(p_data->>'destination','') not in ('Atelier','Chantier') then raise exception 'Destination invalide'; end if;
    if tx = '' then raise exception 'Écris le chantier ou la personne'; end if;
    bs := public.bes_stock_texte(p_data->>'bs', 30);
    commun := jsonb_build_object('destination', p_data->>'destination', 'detail', tx, 'bsAuto', bs = '');
    if bs = '' then
      select coalesce(max(substring(v->>'bs' from '^BS-(\d{1,8})-' || extract(year from current_date)::int || '$')::int), 0) + 1 into n
        from jsonb_array_elements(coalesce(j->'sorties','[]'::jsonb)) v;
      bs := 'BS-' || lpad(n::text, greatest(3, length(n::text)), '0') || '-' || extract(year from current_date)::int;
    end if;
    commun := commun || jsonb_build_object('bs', bs);
  end if;
  commun := commun || jsonb_build_object('date', to_char(dt,'YYYY-MM-DD'), 'note', note);

  ms := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  select greatest(ms, coalesce(max(id), 0) + 1) into v_id from public.bes_stock_saisies;
  for l in select v from jsonb_array_elements(p_lignes) with ordinality x(v,o) order by o loop
    i := i + 1;
    p := null;
    select v into p from jsonb_array_elements(j->'stock') v where v->>'ref' = l->>'ref' limit 1;
    if p is null then raise exception 'Ligne % : produit introuvable', i; end if;
    q := (l->>'qty')::numeric;
    if q is null or q = 'NaN'::numeric or q <= 0 or q > 1000000 then raise exception 'Ligne % : quantité invalide', i; end if;
    d := commun || jsonb_build_object('ref', p->'ref', 'des', p->'des', 'unit', p->'unit', 'qty', q);
    if p_type = 'entree' then
      prix := (l->>'pu')::numeric;
      if prix = 'NaN'::numeric or prix < 0 or prix > 10000000 then raise exception 'Ligne % : prix invalide', i; end if;
      prix := nullif(prix, 0);
      d := d || jsonb_build_object('pu', prix);
      if prix is null then d := d || jsonb_build_object('note', btrim(note || ' (prix non saisi)')); end if;
    end if;
    insert into public.bes_stock_saisies(id, type, data, user_id, email)
      values (v_id, p_type, d, auth.uid(), auth.jwt()->>'email');
    ids := ids || to_jsonb(v_id);
    v_id := v_id + 1;
  end loop;
  update public.bes_state set updated_at = greatest(ms, updated_at + 1), updated_by = 'saisie-stock' where id = 'main';
  if not exists (select 1 from public.bes_state where id = 'main' and json::jsonb->'_saisiesStock' @> ids) then
    raise exception 'Saisie non enregistrée, réessaie';   -- annule tout
  end if;
  return jsonb_build_object('ok', true, 'id', ids->0, 'nb', i, 'bs', bs, 'ref', case when i = 1 then d->>'ref' else i || ' produits' end);
end $$;
revoke all on function public.bes_stock_saisir_lot(text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.bes_stock_saisir_lot(text,jsonb,jsonb) to authenticated;

create or replace function public.bes_stock_lire() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare j jsonb;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
  select json::jsonb into j from public.bes_state where id = 'main';
  return jsonb_build_object(
    'comptage', public.bes_autorise(),
    'produits', (select coalesce(jsonb_agg(jsonb_build_object('ref',v->'ref','des',v->'des','cat',v->'cat','unit',v->'unit',
        'qty',v->'qty','seuil',v->'seuil','fournisseur',v->'fournisseur') order by v->>'ref'), '[]'::jsonb)
      from jsonb_array_elements(coalesce(j->'stock','[]'::jsonb)) v),
    'fournisseurs', (select coalesce(jsonb_agg(distinct v->>'nom'), '[]'::jsonb)
      from jsonb_array_elements(coalesce(j->'fournisseurs','[]'::jsonb)) v where coalesce(v->>'nom','') <> ''),
    'saisies', (select coalesce(jsonb_agg(to_jsonb(x) order by x.id desc), '[]'::jsonb) from (
      select id, type, data, cree_le from public.bes_stock_saisies order by id desc limit 100) x));
end $$;

create or replace function public.bes_stock_saisir(p_type text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb; p jsonb; d jsonb; r text; q numeric; dt date; pre text; n int; v_id bigint; ms bigint;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
  -- entrée ou sortie d'un seul produit : même chemin que le bon à plusieurs produits
  if p_type in ('entree','sortie') then return public.bes_stock_saisir_lot(p_type, p_data, jsonb_build_array(p_data)); end if;
  if p_type = 'comptage' and not public.bes_autorise() then raise exception 'Le comptage est réservé à Tarek' using errcode = '42501'; end if;
  select json::jsonb into j from public.bes_state where id = 'main' for update;
  if j is null then raise exception 'Données FacturePro introuvables'; end if;

  if p_type in ('produit','modif') then
    d := jsonb_build_object(
      'des', public.bes_stock_texte(p_data->>'des', 120),
      'cat', p_data->>'cat', 'unit', public.bes_stock_texte(p_data->>'unit', 15),
      'seuil', coalesce((p_data->>'seuil')::numeric, 5),
      'fournisseur', public.bes_stock_texte(p_data->>'fournisseur', 80));
    if d->>'des' = '' then raise exception 'La désignation est obligatoire'; end if;
    if d->>'unit' = '' then raise exception 'L’unité est obligatoire'; end if;
    if (d->>'seuil')::numeric not between 0 and 1000000 then raise exception 'Seuil invalide'; end if;
    pre := case d->>'cat' when 'Bois' then 'BOI' when 'Panneaux' then 'PAN' when 'Quincaillerie' then 'QUI'
      when 'Finition' then 'FIN' when 'Outillage' then 'OUT' when 'Aluminium' then 'ALU' when 'Divers' then 'DIV' end;
    if pre is null then raise exception 'Catégorie invalide'; end if;
  end if;

  if p_type = 'produit' then
    if exists (select 1 from jsonb_array_elements(j->'stock') v where lower(btrim(v->>'des')) = lower(d->>'des')) then
      raise exception 'Ce produit existe déjà dans la liste'; end if;
    select coalesce(max(substring(v->>'ref' from '^' || pre || '-(\d{1,8})$')::int), 0) + 1 into n from jsonb_array_elements(j->'stock') v;
    d := d || jsonb_build_object('ref', pre || '-' || lpad(n::text, greatest(3, length(n::text)), '0'));
  else
    r := p_data->>'ref';
    select v into p from jsonb_array_elements(j->'stock') v where v->>'ref' = r limit 1;
    if p is null then raise exception 'Produit introuvable'; end if;
    if p_type = 'modif' then d := d || jsonb_build_object('ref', r);
    elsif p_type = 'comptage' then
      q := (p_data->>'qty')::numeric; dt := (p_data->>'date')::date;
      if q is null or q = 'NaN'::numeric or q < 0 or q > 1000000 then raise exception 'Quantité invalide'; end if;
      if dt is null or dt > current_date + 1 or dt < current_date - 400 then raise exception 'Date invalide'; end if;
      d := jsonb_build_object('ref', r, 'des', p->'des', 'unit', p->'unit', 'qty', q, 'date', to_char(dt,'YYYY-MM-DD'),
        'note', public.bes_stock_texte(p_data->>'note', 200));
      d := d || jsonb_build_object('reel', q, 'qty', q - coalesce((p->>'qty')::numeric, 0));
      if (d->>'qty')::numeric = 0 then return jsonb_build_object('ok', true, 'inchange', true); end if;
    else raise exception 'Type de saisie inconnu'; end if;
  end if;

  ms := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  select greatest(ms, coalesce(max(id), 0) + 1) into v_id from public.bes_stock_saisies;
  insert into public.bes_stock_saisies(id, type, data, user_id, email)
    values (v_id, p_type, d, auth.uid(), auth.jwt()->>'email');
  update public.bes_state set updated_at = greatest(ms, updated_at + 1), updated_by = 'saisie-stock' where id = 'main';
  if not exists (select 1 from public.bes_state where id = 'main' and json::jsonb->'_saisiesStock' @> to_jsonb(v_id)) then
    raise exception 'Saisie non enregistrée, réessaie';   -- annule tout
  end if;
  return jsonb_build_object('ok', true, 'id', v_id, 'ref', d->>'ref');
end $$;
