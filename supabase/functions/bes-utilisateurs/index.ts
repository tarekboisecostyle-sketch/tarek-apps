// BES : liste, création, mot de passe et accès des utilisateurs. Réservé à l'administrateur (bes_admin()).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const ORIGINE = 'https://tarekboisecostyle-sketch.github.io';
const EN_TETES = { 'Access-Control-Allow-Origin': ORIGINE, 'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const rep = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: EN_TETES });
class Refus extends Error {}
const ok = (r: any) => { if (r.error) throw r.error; return r.data; };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: EN_TETES });
  if (req.method !== 'POST') return rep({ erreur: 'Méthode refusée' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL')!, opt = { auth: { persistSession: false, autoRefreshToken: false } };
    const jeton = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const lui = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { ...opt, global: { headers: { Authorization: 'Bearer ' + jeton } } });
    const { data: qui } = await lui.auth.getUser(jeton);
    if (!qui?.user) return rep({ erreur: 'Reconnecte-toi à FacturePro' }, 401);
    const { data: admin } = await lui.rpc('bes_admin');
    if (admin !== true) return rep({ erreur: 'Réservé à l’administrateur' }, 403);

    const sb = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, opt);
    const d = await req.json();
    const comptes = async () => { const L: any[] = [];
      for (let page = 1; ; page++) { const x = ok(await sb.auth.admin.listUsers({ page, perPage: 200 })).users; L.push(...x); if (x.length < 200) return L; } };
    const verifMdp = () => { const m = d.motDePasse; if (typeof m !== 'string' || m.length < 8 || m.length > 72) throw new Refus('Mot de passe : 8 caractères minimum'); return m; };
    const poserAcces = async (id: string, email: string, acces: string) => {
      if (!['stock', 'tout', 'aucun'].includes(acces)) throw new Refus('Accès inconnu');
      // d'abord retirer, ensuite donner : une panne au milieu laisse moins de droits, jamais plus
      if (acces !== 'tout') ok(await sb.from('bes_acces').delete().eq('user_id', id).eq('admin', false));
      if (acces !== 'stock') ok(await sb.from('bes_acces_stock').delete().eq('email', email));
      if (acces === 'tout') ok(await sb.from('bes_acces').upsert({ user_id: id, email }, { onConflict: 'user_id' }));
      if (acces === 'stock') ok(await sb.from('bes_acces_stock').upsert({ email }, { onConflict: 'email' }));
    };

    if (d.action === 'liste') {
      const [L, a, s] = [await comptes(), ok(await sb.from('bes_acces').select('user_id, admin')), ok(await sb.from('bes_acces_stock').select('email'))];
      const vus = new Set(L.map(u => (u.email || '').toLowerCase()));
      return rep({ utilisateurs: L.map(u => { const c = a.find((x: any) => x.user_id === u.id), e = (u.email || '').toLowerCase();
        return { id: u.id, email: e, nom: u.user_metadata?.nom || '', acces: c ? (c.admin ? 'admin' : 'tout') : s.some((x: any) => x.email === e) ? 'stock' : 'aucun', derniere: u.last_sign_in_at || null, moi: u.id === qui.user!.id }; }),
        attente: s.map((x: any) => x.email).filter((e: string) => !vus.has(e)) });
    }
    if (d.action === 'creer') {
      const email = String(d.email || '').trim().toLowerCase(), nom = String(d.nom || '').trim().slice(0, 60), mdp = verifMdp();
      if (!/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/.test(email)) throw new Refus('Email invalide');
      if (!['stock', 'tout'].includes(d.acces)) throw new Refus('Choisis un accès');
      const r = await sb.auth.admin.createUser({ email, password: mdp, email_confirm: true, user_metadata: { nom } });
      if (r.error) { if (/already|exist/i.test(r.error.message)) throw new Refus('Cet email a déjà un compte : change son mot de passe ou son accès dans la liste'); throw r.error; }
      await poserAcces(r.data.user!.id, email, d.acces);
      return rep({ ok: true });
    }
    // Actions sur un compte existant
    const u = ok(await sb.auth.admin.getUserById(String(d.id || ''))).user;
    const moi = u.id === qui.user.id;
    const sonAcces = ok(await sb.from('bes_acces').select('admin').eq('user_id', u.id).maybeSingle());
    if (sonAcces?.admin && !moi) throw new Refus('Le compte d’un administrateur ne se modifie pas ici');
    if (d.action === 'motdepasse') {
      ok(await sb.auth.admin.updateUserById(u.id, { password: verifMdp() }));
      if (!moi) ok(await sb.rpc('bes_deconnecter', { p_user: u.id }));
      return rep({ ok: true });
    }
    if (d.action === 'acces') {
      if (moi) throw new Refus('Tu ne peux pas changer ton propre accès');
      await poserAcces(u.id, (u.email || '').toLowerCase(), d.acces);
      return rep({ ok: true });
    }
    throw new Refus('Action inconnue');
  } catch (e) {
    if (e instanceof Refus) return rep({ erreur: e.message }, 400);
    const m = String((e as Error)?.message || '');
    console.error('bes-utilisateurs', m);
    return rep({ erreur: /password/i.test(m) ? 'Mot de passe refusé, choisis-en un plus long' : 'Erreur du serveur, réessaie' }, 500);
  }
});
