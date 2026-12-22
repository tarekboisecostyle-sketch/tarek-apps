-- Page « bes-stock » : accès limité au stock pour une assistante (2026-12-22)
-- Le compte de l'assistante n'est PAS dans bes_acces : elle ne lit aucune table BES.
-- Elle passe seulement par bes_stock_lire() et bes_stock_saisir(), qui ne renvoient ni prix, ni clients, ni documents.
--
-- Autoriser quelqu'un :  insert into public.bes_acces_stock(email) values ('email@exemple.com');
-- Retirer l'accès :      delete from public.bes_acces_stock where email = 'email@exemple.com';

create table if not exists public.bes_acces_stock (
  email text primary key check (email = lower(email)),
  ajoute_le timestamptz not null default now()
);
alter table public.bes_acces_stock enable row level security;
revoke all on public.bes_acces_stock from anon, authenticated;

-- Journal des saisies : sert aussi à les remettre si un appareil envoie une version plus ancienne
create table if not exists public.bes_stock_saisies (
  id bigint primary key,
  type text not null check (type in ('produit','modif','entree','sortie','comptage')),
  data jsonb not null,
  user_id uuid,
  email text,
  cree_le timestamptz not null default now()
);
alter table public.bes_stock_saisies enable row level security;
revoke all on public.bes_stock_saisies from anon, authenticated;

create or replace function public.bes_stock_autorise() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.bes_autorise() or exists (
    select 1 from auth.users u join public.bes_acces_stock a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null)
$$;

-- FacturePro affiche les textes en HTML : on retire tout ce qui pourrait y être interprété
create or replace function public.bes_stock_texte(t text, maxi int) returns text
language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(translate(coalesce(t,''), '''<>"`\', '’'), '[[:cntrl:]]+', ' ', 'g')), maxi)
$$;

-- Applique une saisie au contenu de FacturePro
create or replace function public.bes_stock_appliquer(j jsonb, s public.bes_stock_saisies) returns jsonb
language plpgsql set search_path = '' as $$
declare
  d jsonb := s.data; pi int; p jsonb; q numeric; qa numeric; pa numeric; pu numeric; np numeric; mvt jsonb;
begin
  j := jsonb_set(j, '{_saisiesStock}', coalesce(j->'_saisiesStock','[]'::jsonb) || to_jsonb(s.id));
  select (x.o - 1)::int, x.v into pi, p
    from jsonb_array_elements(coalesce(j->'stock','[]'::jsonb)) with ordinality x(v,o)
    where x.v->>'ref' = d->>'ref' limit 1;

  if s.type = 'produit' then
    if pi is null then
      j := jsonb_set(j, '{stock}', coalesce(j->'stock','[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'ref', d->'ref', 'des', d->'des', 'cat', d->'cat', 'unit', d->'unit', 'seuil', d->'seuil',
        'fournisseur', d->'fournisseur', 'qty', 0, 'pu', 0)));
    end if;
    return j;
  end if;
  if pi is null then return j; end if; -- produit supprimé depuis

  if s.type = 'modif' then
    return jsonb_set(j, array['stock', pi::text], p || (d - 'ref'));
  end if;

  q  := (d->>'qty')::numeric;                       -- comptage : écart signé
  qa := coalesce((p->>'qty')::numeric, 0);
  pa := coalesce(nullif((p->>'pmp')::numeric, 0), (p->>'pu')::numeric, 0);
  mvt := jsonb_build_object('id', s.id, 'date', d->'date', 'produitRef', d->'ref', 'produitDes', p->'des',
    'produitIdx', pi, 'qty', abs(q), 'note', d->'note', 'saisiPar', 'bureau');

  if s.type = 'entree' then
    pu := coalesce((d->>'pu')::numeric, pa);        -- sans prix saisi : le PMP ne bouge pas
    np := case when qa > 0 then (qa*pa + q*pu)/(qa+q) else pu end;
    p := p || jsonb_build_object('qty', qa+q, 'pmp', np);
    if coalesce((p->>'pu')::numeric,0) = 0 and pu > 0 then p := p || jsonb_build_object('pu', pu); end if;
    mvt := mvt || jsonb_build_object('pu', pu, 'pmpAvant', pa, 'pmpApres', np, 'fournisseur', d->'fournisseur',
      'ref', d->'bl', 'linkId', null, 'directChantier', false);
  elsif s.type = 'sortie' then
    p := p || jsonb_build_object('qty', qa-q);
    mvt := mvt || jsonb_build_object('pmpSortie', pa, 'destination', d->'destination', 'detail', d->'detail',
      'bs', d->'bs', 'bsAuto', d->'bsAuto');
  else
    p := p || jsonb_build_object('qty', qa+q);
    mvt := mvt || jsonb_build_object('typeMvt', 'AJUSTEMENT_INV') || case when q > 0
      then jsonb_build_object('pu', pa, 'pmpAvant', pa, 'pmpApres', pa, 'fournisseur', 'Inventaire',
             'ref', 'INV-' || replace(d->>'date','-',''))
      else jsonb_build_object('pmpSortie', pa, 'destination', 'Ajustement', 'detail', 'Comptage ' || (d->>'date')) end;
  end if;
  j := jsonb_set(j, array['stock', pi::text], p);
  if s.type = 'entree' or (s.type = 'comptage' and q > 0) then
    return jsonb_set(j, '{entrees}', jsonb_build_array(mvt) || coalesce(j->'entrees','[]'::jsonb));
  end if;
  return jsonb_set(j, '{sorties}', jsonb_build_array(mvt) || coalesce(j->'sorties','[]'::jsonb));
end $$;

-- À chaque enregistrement de FacturePro : remet les saisies absentes de la version envoyée
create or replace function public.bes_stock_fusion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare j jsonb; s public.bes_stock_saisies;
begin
  if new.id <> 'main' then return new; end if;
  begin
    for s in select * from public.bes_stock_saisies where cree_le > now() - interval '30 days' order by id loop
      if j is null then j := new.json::jsonb; end if;
      if not coalesce(j->'_saisiesStock','[]'::jsonb) @> to_jsonb(s.id) then
        j := public.bes_stock_appliquer(j, s);
        new.json := j::text;
        if new.updated_by is distinct from 'saisie-stock' and new.updated_by is distinct from 'fusion-stock' then
          new.updated_by := 'fusion-stock';
          new.updated_at := new.updated_at + 1;
        end if;
      end if;
    end loop;
  exception when others then
    raise warning 'bes_stock_fusion: %', sqlerrm;   -- ne bloque jamais l'enregistrement de FacturePro
  end;
  return new;
end $$;
drop trigger if exists bes_stock_fusion on public.bes_state;
create trigger bes_stock_fusion before insert or update on public.bes_state
  for each row execute function public.bes_stock_fusion();

-- Historique : les saisies de stock ne chassent pas les 200 versions de FacturePro (50 versions à part)
create or replace function public.bes_keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.bes_state_history(id, json, updated_at, updated_by) values (new.id, new.json, new.updated_at, new.updated_by);
  delete from public.bes_state_history where id = new.id and updated_by is distinct from 'saisie-stock' and hid not in (
    select hid from public.bes_state_history where id = new.id and updated_by is distinct from 'saisie-stock' order by hid desc limit 200);
  delete from public.bes_state_history where id = new.id and updated_by = 'saisie-stock' and hid not in (
    select hid from public.bes_state_history where id = new.id and updated_by = 'saisie-stock' order by hid desc limit 50);
  return new;
end $$;

create or replace function public.bes_stock_lire() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare j jsonb;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
  select json::jsonb into j from public.bes_state where id = 'main';
  return jsonb_build_object(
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
  j jsonb; p jsonb; d jsonb; r text; q numeric; prix numeric; dt date; pre text; n int; v_id bigint; ms bigint;
  tx text; bsm text;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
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
    elsif p_type in ('entree','sortie','comptage') then
      q := (p_data->>'qty')::numeric; dt := (p_data->>'date')::date;
      if q is null or q = 'NaN'::numeric or q < 0 or q > 1000000 or (q = 0 and p_type <> 'comptage') then raise exception 'Quantité invalide'; end if;
      if dt is null or dt > current_date + 1 or dt < current_date - 400 then raise exception 'Date invalide'; end if;
      d := jsonb_build_object('ref', r, 'des', p->'des', 'unit', p->'unit', 'qty', q, 'date', to_char(dt,'YYYY-MM-DD'),
        'note', public.bes_stock_texte(p_data->>'note', 200));
      if p_type = 'entree' then
        prix := (p_data->>'pu')::numeric;
        if prix = 'NaN'::numeric or prix < 0 or prix > 10000000 then raise exception 'Prix invalide'; end if;
        prix := nullif(prix, 0);
        d := d || jsonb_build_object('pu', prix, 'fournisseur', public.bes_stock_texte(p_data->>'fournisseur', 80),
          'bl', public.bes_stock_texte(p_data->>'bl', 40));
        if prix is null then d := d || jsonb_build_object('note', btrim((d->>'note') || ' (prix non saisi)')); end if;
      elsif p_type = 'sortie' then
        tx := public.bes_stock_texte(p_data->>'detail', 120);
        if coalesce(p_data->>'destination','') not in ('Atelier','Chantier') then raise exception 'Destination invalide'; end if;
        if tx = '' then raise exception 'Écris le chantier ou la personne'; end if;
        bsm := public.bes_stock_texte(p_data->>'bs', 30);
        if bsm = '' then
          select coalesce(max(substring(v->>'bs' from '^BS-(\d{1,8})-' || extract(year from current_date)::int || '$')::int), 0) + 1 into n
            from jsonb_array_elements(coalesce(j->'sorties','[]'::jsonb)) v;
        end if;
        d := d || jsonb_build_object('destination', p_data->>'destination', 'detail', tx, 'bsAuto', bsm = '',
          'bs', case when bsm = '' then 'BS-' || lpad(n::text, greatest(3, length(n::text)), '0') || '-' || extract(year from current_date)::int else bsm end);
      else
        d := d || jsonb_build_object('reel', q, 'qty', q - coalesce((p->>'qty')::numeric, 0));
        if (d->>'qty')::numeric = 0 then return jsonb_build_object('ok', true, 'inchange', true); end if;
      end if;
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

revoke all on function public.bes_stock_autorise(), public.bes_stock_texte(text,int),
  public.bes_stock_appliquer(jsonb, public.bes_stock_saisies), public.bes_stock_fusion(),
  public.bes_stock_lire(), public.bes_stock_saisir(text,jsonb) from public, anon, authenticated;
grant execute on function public.bes_stock_lire(), public.bes_stock_saisir(text,jsonb) to authenticated;

-- La boîte d'import (devis) était lisible par n'importe quel compte connecté : réservée aux comptes BES
drop policy if exists bes_inbox_rw on public.bes_inbox;
create policy bes_inbox_rw on public.bes_inbox for all to authenticated
  using (public.bes_autorise()) with check (public.bes_autorise());
