-- Déjà appliqué (migration bes_outillage, 2026-12-23), après 2026-12-23_bes_stock_categories.sql
-- Outillage : qui a quel outil (visseuse, vibreuse…). Liste à part : le stock et les prix ne bougent pas.
create table if not exists public.bes_outillage (
  id bigint generated always as identity primary key,
  personne text not null check (personne <> ''),
  outil text not null check (outil <> ''),
  numero text not null default '',
  qty numeric not null default 1 check (qty > 0 and qty <= 1000),
  chantier text not null default '',
  note text not null default '',
  pris_le date not null,
  rendu_le date check (rendu_le >= pris_le),
  saisi_par uuid default auth.uid(),
  cree_le timestamptz not null default now()
);
alter table public.bes_outillage enable row level security;
revoke all on public.bes_outillage from anon, authenticated;

create or replace function public.bes_outillage_lire() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare j jsonb;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
  select json::jsonb into j from public.bes_state where id = 'main';
  return jsonb_build_object(
    'admin', public.bes_autorise(),
    'lignes', (select coalesce(jsonb_agg(to_jsonb(x) order by x.pris_le desc, x.id desc), '[]'::jsonb) from (
        (select id, personne, outil, numero, qty, chantier, note, pris_le, rendu_le from public.bes_outillage where rendu_le is null)
        union all
        (select id, personne, outil, numero, qty, chantier, note, pris_le, rendu_le from public.bes_outillage where rendu_le is not null order by rendu_le desc, id desc limit 300)) x),
    'personnes', (select coalesce(jsonb_agg(distinct p), '[]'::jsonb) from (
        select upper(btrim(value)) p from jsonb_array_elements_text(coalesce(j->'chefs','[]'::jsonb))
        union select personne from public.bes_outillage) a),
    'outils', (select coalesce(jsonb_agg(distinct o), '[]'::jsonb) from (
        select v->>'des' o from jsonb_array_elements(coalesce(j->'stock','[]'::jsonb)) v where v->>'cat' = 'Outillage'
        union select outil from public.bes_outillage) b));
end $$;

create or replace function public.bes_outillage_donner(p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare pe text; ou text; nu text; q numeric; dt date; chez text; v_id bigint;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
  pe := upper(regexp_replace(public.bes_stock_texte(p_data->>'personne', 60), '\s+', ' ', 'g'));
  ou := regexp_replace(public.bes_stock_texte(p_data->>'outil', 80), '\s+', ' ', 'g');
  nu := public.bes_stock_texte(p_data->>'numero', 40);
  q := coalesce(nullif(p_data->>'qty', '')::numeric, 1); dt := (p_data->>'date')::date;
  if pe = '' then raise exception 'Écris le nom de la personne'; end if;
  if ou = '' then raise exception 'Écris le nom de l’outil'; end if;
  if q = 'NaN'::numeric or q <= 0 or q > 1000 then raise exception 'Quantité invalide'; end if;
  if dt is null or dt > current_date + 1 or dt < current_date - 3650 then raise exception 'Date invalide'; end if;
  if nu <> '' then
    perform pg_advisory_xact_lock(hashtext('bes_outillage'));
    select personne into chez from public.bes_outillage
      where rendu_le is null and lower(outil) = lower(ou) and lower(numero) = lower(nu) limit 1;
    if chez is not null then raise exception '% (%) est déjà chez % : marque-le rendu avant', ou, nu, chez; end if;
  end if;
  insert into public.bes_outillage(personne, outil, numero, qty, chantier, note, pris_le)
    values (pe, ou, nu, q, public.bes_stock_texte(p_data->>'chantier', 80), public.bes_stock_texte(p_data->>'note', 200), dt)
    returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.bes_outillage_rendre(p_id bigint, p_date date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.bes_outillage;
begin
  if not public.bes_stock_autorise() then raise exception 'Accès non autorisé' using errcode = '42501'; end if;
  select * into l from public.bes_outillage where id = p_id for update;
  if not found then raise exception 'Ligne introuvable'; end if;
  if l.rendu_le is not null then raise exception 'Cet outil est déjà rendu'; end if;
  if p_date is null or p_date > current_date + 1 or p_date < l.pris_le then raise exception 'La date de retour doit être après la date de prise'; end if;
  update public.bes_outillage set rendu_le = p_date where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Corriger une erreur : réservé à Tarek
create or replace function public.bes_outillage_supprimer(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.bes_autorise() then raise exception 'Réservé à Tarek' using errcode = '42501'; end if;
  delete from public.bes_outillage where id = p_id;
  if not found then raise exception 'Ligne introuvable'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.bes_outillage_lire(), public.bes_outillage_donner(jsonb), public.bes_outillage_rendre(bigint,date), public.bes_outillage_supprimer(bigint) from public, anon, authenticated;
grant execute on function public.bes_outillage_lire(), public.bes_outillage_donner(jsonb), public.bes_outillage_rendre(bigint,date), public.bes_outillage_supprimer(bigint) to authenticated;

-- Catégories : mélaminé et stratifié rejoignent Panneaux MDF ; disques et papier abrasif rejoignent Finition
do $m$
declare f text; a text := $a$when 'Panneaux' then 'Panneaux MDF' else$a$;
begin
  f := pg_get_functiondef('public.bes_stock_saisir(text,jsonb)'::regprocedure);
  assert (length(f) - length(replace(f, a, ''))) = length(a), 'cat';
  execute replace(f, a, $b$when 'Panneaux' then 'Panneaux MDF' when 'Mélaminé et stratifié' then 'Panneaux MDF' else$b$);
end $m$;
update public.bes_state s set
  json = jsonb_set(s.json::jsonb, '{stock}', (select jsonb_agg(case
      when v->>'des' in ('Disk ponsseuse','Disque de ponceuse','Papier abrasif (m)') then v || '{"cat":"Finition"}'
      when v->>'cat' = 'Mélaminé et stratifié' then v || '{"cat":"Panneaux MDF"}'
      else v end order by o) from jsonb_array_elements(s.json::jsonb->'stock') with ordinality x(v,o)))::text,
  updated_at = greatest((extract(epoch from clock_timestamp())*1000)::bigint, s.updated_at + 1), updated_by = 'saisie-stock'
where s.id = 'main';
