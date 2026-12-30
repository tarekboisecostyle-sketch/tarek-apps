/* PRIX BES — liste des produits et prix de vente. Même écran dans FacturePro et dans bes-prix.
   BESCatalogue.monter(element)  : liste avec recherche, ajout, modification, suppression.
   BESCatalogue.choisir(fn)      : fenêtre de choix, appelle fn(produit).
   Données : table bes_catalogue (mêmes comptes que FacturePro). Aucun prix dans ce fichier : le dépôt est public.
   Dernière liste gardée dans l'appareil (clé bes_prix_cache), effacée par bes-auth.js à la déconnexion. */
(function () {
  'use strict';
  const API = 'https://ypvjnermbksjxlebeoyr.supabase.co/rest/v1/bes_catalogue', KEY = 'sb_publishable_IlWas1CWdwQLHNj1NTLSUw_D97PW-wL';
  const SK = 'sb-ypvjnermbksjxlebeoyr-auth-token', CACHE = 'bes_prix_cache';
  const UNITES = ['u', 'm²', 'ml', 'panneau', 'paq', 'boite']; // celles des lignes de devis
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const plat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
  const nb = n => (+n).toLocaleString('fr-FR', { minimumFractionDigits: +n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const prix = p => nb(p.prix_min) + (p.prix_max != null ? ' – ' + nb(p.prix_max) : '') + ' DH';

  const CSS = `
.cat,.cat-d{--t:var(--cat-t,#151b23);--m:var(--cat-m,#56606d);--l:var(--cat-l,#dfe4ea);--f:var(--cat-f,#fff);--b:var(--cat-b,#fff);--a:var(--cat-a,#2E5A8E);--af:var(--cat-af,#fff);--w:var(--cat-w,#8a4b00);--wf:var(--cat-wf,#fff3dc);--r:var(--cat-r,#b42318);color:var(--t);font-size:16px;line-height:1.35}
.cat *,.cat-d *{box-sizing:border-box}.cat{max-width:900px}
.cat-h{position:sticky;top:var(--cat-top,0px);z-index:5;display:flex;gap:8px;padding:8px 0;background:var(--b)}
.cat input,.cat-d input,.cat-d select{font:inherit;font-size:16px;color:var(--t);background:var(--f);width:100%;min-width:0;min-height:46px;padding:8px 12px;border:1px solid var(--m);border-radius:8px}
.cat button,.cat-d button{font:inherit;font-weight:600;color:var(--t);background:var(--f);border:1px solid var(--l);border-radius:8px;min-height:44px;padding:0 14px;cursor:pointer}
.cat button.p,.cat-d button.p{background:var(--a);border-color:var(--a);color:var(--af)}.cat-d button.s{color:var(--r);margin-right:auto}
.cat-d button:disabled{opacity:.6}.cat :focus-visible,.cat-d :focus-visible{outline:2px solid var(--a);outline-offset:1px}
.cat-e{color:var(--m);font-size:14px;margin:4px 0 8px}.cat-e.er{color:var(--r)}.cat-e:empty{display:none}
.cat h3{font-size:15px;font-weight:700;color:var(--m);margin:14px 0 6px}
.cat ul{list-style:none;margin:0;padding:0;background:var(--f);border:1px solid var(--l);border-radius:8px;overflow:hidden}
.cat li{display:flex;align-items:center;gap:8px;border-top:1px solid var(--l);padding:10px 4px 10px 12px}.cat li:first-child{border-top:0}
.cat .no{flex:1;min-width:0;overflow-wrap:anywhere}.cat .no small{display:block;color:var(--m);font-size:13px}
.cat .px{text-align:right;flex:none;max-width:56%}.cat .px b{display:block;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}
.cat .px small{font-size:13.5px;color:var(--m);display:block}.cat .px small.w{color:var(--w);background:var(--wf);border-radius:5px;padding:1px 6px;font-weight:600;display:inline-block}
.cat li button.mo{padding:0;width:44px;flex:none;border:0;background:none;color:var(--m);display:grid;place-items:center}
.cat li.ch{padding:0}.cat li.ch>button{display:flex;align-items:center;gap:8px;width:100%;text-align:left;border:0;border-radius:0;padding:10px 12px;font-weight:400}
.cat li.ch>button:hover{background:color-mix(in srgb,var(--a) 9%,var(--f))}
.cat-d{position:fixed;inset:0;margin:auto;width:min(96vw,560px);max-height:92dvh;border:1px solid var(--l);border-radius:12px;padding:0 18px 18px;background:var(--b);overflow:auto}
.cat-d.g{--cat-top:60px;width:min(96vw,720px);height:92dvh}.cat-d::backdrop{background:rgba(11,23,36,.45)}
.cat-d .ti{display:flex;align-items:center;justify-content:space-between;font-size:18px;font-weight:700;height:60px;position:sticky;top:0;z-index:6;background:var(--b)}
.cat-d form{display:grid;grid-template-columns:1fr 1fr;gap:12px}.cat-d label{display:grid;gap:4px;font-size:14px;font-weight:500;color:var(--m);align-content:end}.cat-d .l{grid-column:1/-1}
.cat-d .er{grid-column:1/-1;color:var(--r);min-height:20px}.cat-d .pi{grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px}`;

  let L = null, date = 0, etat = '', erreur = false, enCours = null;
  const vues = new Set();
  const session = () => { try { const s = JSON.parse(localStorage.getItem(SK)); return s && s.user ? s.user.id : null; } catch (e) { return null; } };
  const rendre = () => vues.forEach(v => v.zone.isConnected ? v.liste() : vues.delete(v));

  function lireCache() {
    const u = session();
    try { const c = JSON.parse(localStorage.getItem(CACHE)); if (u && c && c.u === u && Array.isArray(c.L)) { L = c.L; date = c.d; } } catch (e) {}
  }
  function garder() {
    const u = session(); // déconnecté entre-temps : ne rien réécrire
    try { if (u) localStorage.setItem(CACHE, JSON.stringify({ u, d: date, L })); else localStorage.removeItem(CACHE); } catch (e) {}
  }
  async function appel(suite, methode, corps) {
    let r;
    try {
      r = await fetch(API + suite, {
        method: methode || 'GET', cache: 'no-store', body: corps ? JSON.stringify(corps) : undefined,
        headers: { apikey: KEY, Authorization: 'Bearer ' + await window.BESAuth.token(), 'Content-Type': 'application/json', Prefer: 'return=representation' }
      });
    } catch (e) { throw new Error('Pas de connexion'); }
    const j = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(j)) throw new Error(r.status === 401 || r.status === 403 ? 'Accès refusé : reconnecte-toi' : 'Erreur du serveur, réessaie');
    return j;
  }
  // Une seule lecture à la fois ; la liste gardée reste affichée pendant ce temps
  function charger() {
    if (enCours) return enCours;
    if (!L) lireCache();
    etat = L ? '' : 'Chargement…'; erreur = false; rendre();
    enCours = appel('?select=id,categorie,nom,unite,prix_min,prix_max,base,note,ordre&actif=eq.true&order=ordre,id')
      .then(j => { L = j; date = Date.now(); etat = ''; garder(); })
      .catch(e => {
        erreur = true;
        etat = e.message + (L ? '. Liste du ' + new Date(date).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + '.' : '.');
      })
      .then(() => { enCours = null; rendre(); });
    return enCours;
  }

  function monter(zone, choix) {
    if (zone.dataset.cat) { charger(); return; }
    zone.dataset.cat = '1';
    if (!document.getElementById('cat-css')) { const s = document.createElement('style'); s.id = 'cat-css'; s.textContent = CSS; document.head.appendChild(s); }
    zone.classList.add('cat');
    zone.innerHTML = '<div class="cat-h"><input type="search" placeholder="Chercher un produit" aria-label="Chercher un produit" autocomplete="off">' + (choix ? '' : '<button type="button" class="p" data-a>Ajouter</button>') + '</div><p class="cat-e" role="status"></p><div data-l></div>';
    const q = zone.querySelector('input'), e = zone.querySelector('.cat-e'), box = zone.querySelector('[data-l]');
    const ligne = p => {
      const s = '<span class="no">' + h(p.nom) + (p.note ? '<small>' + h(p.note) + '</small>' : '') + '</span>' +
        '<span class="px"><b>' + prix(p) + '</b><small' + (p.base ? '' : ' class="w"') + '>par ' + h(p.unite) + ', ' + (p.base || 'HT/TTC à confirmer') + '</small></span>';
      return choix ? '<li class="ch"><button type="button" data-id="' + p.id + '">' + s + '</button></li>'
        : '<li>' + s + '<button type="button" class="mo" data-id="' + p.id + '" title="Modifier" aria-label="Modifier ' + h(p.nom) + '"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg></button></li>';
    };
    const vue = {
      zone, liste() {
        e.textContent = etat; e.classList.toggle('er', erreur);
        if (!L) { box.innerHTML = ''; return; }
        const mots = plat(q.value).split(/\s+/).filter(Boolean), G = new Map();
        L.forEach(p => { const t = plat(p.nom + ' ' + p.categorie); if (mots.every(m => t.includes(m))) { if (!G.has(p.categorie)) G.set(p.categorie, []); G.get(p.categorie).push(p); } });
        box.innerHTML = [...G].map(([c, P]) => '<h3>' + h(c) + '</h3><ul>' + P.map(ligne).join('') + '</ul>').join('') || '<p class="cat-e">' + (mots.length ? 'Aucun produit trouvé.' : 'La liste est vide.') + '</p>';
      }
    };
    vues.add(vue);
    q.addEventListener('input', vue.liste);
    zone.addEventListener('click', ev => {
      if (ev.target.closest('[data-a]')) { modifier(null); return; }
      const b = ev.target.closest('[data-id]'); if (!b) return;
      const p = L.find(x => String(x.id) === b.dataset.id); if (!p) return;
      if (choix) choix(p); else modifier(p);
    });
    charger();
  }

  function fenetre(titre, corps, grande) {
    const d = document.createElement('dialog'); d.className = 'cat-d' + (grande ? ' g' : ''); d.setAttribute('aria-label', titre);
    d.innerHTML = '<div class="ti"><span>' + h(titre) + '</span><button type="button" data-f>Fermer</button></div>' + corps;
    d.addEventListener('click', e => { if (e.target.closest('[data-f]')) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.body.appendChild(d); d.showModal();
    return d;
  }
  function choisir(fn) {
    const d = fenetre('Choisir un produit', '<div data-z></div>', true);
    monter(d.querySelector('[data-z]'), p => { d.close(); fn(p); });
  }

  // « 1 000 », « 1000,50 » et « 1.000 » ; vide = null ; illisible = NaN
  function montant(s) {
    const t = String(s).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    return t === '' ? null : /^\d+(\.\d{1,2})?$/.test(t) ? +t : NaN;
  }
  const opt = (v, t, c) => '<option value="' + h(v) + '"' + (v === c ? ' selected' : '') + '>' + h(t) + '</option>';
  function modifier(p) {
    const n = p || { categorie: '', nom: '', unite: 'u', base: 'HT', note: '' }, champ = v => v == null ? '' : String(v).replace('.', ',');
    const U = UNITES.includes(n.unite) ? UNITES : UNITES.concat(n.unite), C = [...new Set((L || []).map(x => x.categorie))];
    const d = fenetre(p ? 'Modifier le produit' : 'Nouveau produit', '<form novalidate>' +
      '<label class="l">Produit<input name="nom" maxlength="160" value="' + h(n.nom) + '"></label>' +
      '<label class="l">Catégorie<input name="categorie" maxlength="60" list="cat-cs" autocomplete="off" value="' + h(n.categorie) + '"><datalist id="cat-cs">' + C.map(c => '<option value="' + h(c) + '">').join('') + '</datalist></label>' +
      '<label>Prix (DH)<input name="min" inputmode="decimal" autocomplete="off" value="' + champ(n.prix_min) + '"></label>' +
      '<label>Prix maximum, si fourchette<input name="max" inputmode="decimal" autocomplete="off" value="' + champ(n.prix_max) + '"></label>' +
      '<label>Unité<select name="unite">' + U.map(u => opt(u, u, n.unite)).join('') + '</select></label>' +
      '<label>HT ou TTC<select name="base">' + opt('HT', 'HT', n.base) + opt('TTC', 'TTC', n.base) + opt('', 'À confirmer', n.base || '') + '</select></label>' +
      '<label class="l">Note<input name="note" maxlength="300" value="' + h(n.note) + '"></label>' +
      '<div class="er" role="alert"></div><div class="pi">' + (p ? '<button type="button" class="s" data-s>Supprimer</button>' : '') + '<button class="p">Enregistrer</button></div></form>');
    const f = d.querySelector('form'), er = d.querySelector('.er'), c = f.elements;
    const envoyer = async fn => {
      const B = f.querySelectorAll('button'); B.forEach(b => b.disabled = true); er.textContent = '';
      try {
        // Droit retiré ou produit disparu : la base répond « rien » sans erreur
        if (!(await fn()).length) throw new Error('Rien n’a été enregistré : recharge la page');
        d.close(); if (enCours) await enCours; await charger();
      } catch (e) { er.textContent = e.message; B.forEach(b => b.disabled = false); }
    };
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      const nom = c.nom.value.trim(), min = montant(c.min.value), max = montant(c.max.value);
      if (!nom) { er.textContent = 'Écris le nom du produit.'; c.nom.focus(); return; }
      if (!min) { er.textContent = 'Écris le prix en chiffres, par exemple 100 ou 100,50.'; c.min.focus(); return; }
      if (max !== null && !(max >= min)) { er.textContent = 'Le prix maximum doit être un nombre plus grand que le prix.'; c.max.focus(); return; }
      const o = { nom, categorie: c.categorie.value.trim() || 'Divers', unite: c.unite.value, prix_min: min, prix_max: max === min ? null : max, base: c.base.value || null, note: c.note.value.trim() || null, updated_at: new Date().toISOString() };
      if (!p) o.ordre = Math.max(0, ...(L || []).map(x => x.ordre)) + 10;
      envoyer(() => p ? appel('?id=eq.' + p.id, 'PATCH', o) : appel('', 'POST', o));
    });
    if (p) d.querySelector('[data-s]').onclick = () => {
      if (confirm('Supprimer « ' + p.nom + ' » de la liste des prix ?')) envoyer(() => appel('?id=eq.' + p.id, 'PATCH', { actif: false, updated_at: new Date().toISOString() }));
    };
    if (!p) c.nom.focus();
  }

  window.BESCatalogue = { monter, choisir, charger, prix };
})();
