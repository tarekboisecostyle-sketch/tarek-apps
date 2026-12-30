-- Liste des prix de vente BES (appliqué le 2026-12-30 sur ypvjnermbksjxlebeoyr, migrations bes_catalogue et bes_catalogue_prix_ht)
-- Utilisée par FacturePro (Prix et catalogue, choix dans un devis) et par la page bes-prix/.
-- Table à part, pas dans bes_state : FacturePro y renvoie tout son JSON, un appareil resté ouvert effacerait la liste.
-- Même accès que bes_state (comptes de bes_acces) ; rien pour anon ni pour les comptes « stock seulement ».
-- Les produits et les prix sont seulement dans la base : ce dépôt est public.
-- « Supprimer » dans l'application met actif = false. Pour remettre un produit :
--   update public.bes_catalogue set actif = true where id = ...;
create table if not exists public.bes_catalogue (
  id bigint generated always as identity primary key,
  categorie text not null default 'Divers',
  nom text not null check (btrim(nom) <> ''),
  unite text not null default 'u',
  prix_min numeric(12,2) not null check (prix_min >= 0),
  prix_max numeric(12,2) check (prix_max > prix_min),
  base text not null default 'HT' check (base = 'HT'),
  note text,
  ordre int not null default 0,
  actif boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on column public.bes_catalogue.base is 'Toujours HT : la TVA s''ajoute après, une fois le prix fixé avec le client';
alter table public.bes_catalogue enable row level security;
revoke all on table public.bes_catalogue from public, anon, authenticated;
grant select, insert, update, delete on table public.bes_catalogue to authenticated;
drop policy if exists acces_bes on public.bes_catalogue;
create policy acces_bes on public.bes_catalogue for all to authenticated using (bes_autorise()) with check (bes_autorise());
