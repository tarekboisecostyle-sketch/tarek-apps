-- Gestion des utilisateurs depuis FacturePro > Paramètres (2026-12-23)
-- Seul un administrateur (bes_acces.admin) peut créer un compte, changer un mot de passe ou un accès.
-- Le travail est fait par la fonction Edge « bes-utilisateurs » ; aucun mot de passe n'est gardé en clair.
alter table public.bes_acces add column if not exists admin boolean not null default false;
update public.bes_acces set admin = true
  where user_id = (select user_id from public.bes_acces order by ajoute_le limit 1)
    and not exists (select 1 from public.bes_acces where admin);
revoke all on public.bes_acces from anon, authenticated;

create or replace function public.bes_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bes_acces where user_id = auth.uid() and admin)
$$;
revoke all on function public.bes_admin() from public, anon;
grant execute on function public.bes_admin() to authenticated;

-- Après un changement de mot de passe : ferme les appareils déjà connectés de cette personne
create or replace function public.bes_deconnecter(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user
$$;
revoke all on function public.bes_deconnecter(uuid) from public, anon, authenticated;
grant execute on function public.bes_deconnecter(uuid) to service_role;
