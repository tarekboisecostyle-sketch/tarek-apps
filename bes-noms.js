/* NOMS BES — choisir une personne dans une liste, pour ne pas écrire le même nom de deux façons.
   BESNoms.brancher(champ, lire) ajoute une liste avant le champ texte ; lire() renvoie { chefs:[…], personnes:[…] }.
   Le champ garde la valeur : appeler .sync() sur le retour après l'avoir changée par le code. */
(function () {
  'use strict';
  const NOUVEAU = '\u0001';
  const norm = t => {
    t = String(t || '').replace(/\s+/g, ' ').trim().toUpperCase();
    const p = t.split(/\s+(?:ET|&|\+|\/|و)\s+|\s*[,&+\/]\s*/).filter(Boolean);
    return p.length > 1 ? p.sort().join(' & ') : t;
  };
  // Même nom écrit autrement : SAIDE / SAID, ABDERAZAQ / ABDERRAZAK
  const cle = t => norm(t).normalize('NFD').replace(/[^A-Z&\u0621-\u064A]/g, '').replace(/Q/g, 'K').replace(/OU/g, 'U').replace(/(.)\1+/g, '$1').replace(/[EH]$/, '');
  // Une seule lettre de différence : on demande avant d'ajouter un nouveau nom
  function proche(a, b) {
    a = cle(a); b = cle(b); if (a === b) return true;
    if (Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  }
  function liste(o) {
    const chefs = [...new Set((o.chefs || []).map(norm).filter(Boolean))], pris = new Set(chefs.map(cle));
    return [...new Set(chefs.concat((o.personnes || []).map(norm).filter(n => n && !pris.has(cle(n)))))].sort((a, b) => a.localeCompare(b));
  }
  function brancher(champ, lire) {
    const sel = document.createElement('select'), oblige = champ.required;
    sel.setAttribute('aria-label', 'Personne'); champ.removeAttribute('list'); champ.before(sel);
    champ.placeholder = 'Nom de la nouvelle personne'; champ.setAttribute('aria-label', 'Nom de la nouvelle personne'); champ.style.marginTop = '6px';
    const montrer = oui => { champ.style.display = oui ? '' : 'none'; champ.required = oui && oblige; };
    function sync() {
      const L = liste(lire()), n = norm(champ.value), connu = L.includes(n), ecrit = !connu && (n || (sel.value === NOUVEAU && document.activeElement === champ));
      sel.replaceChildren(new Option('Choisir une personne', ''), ...L.map(x => new Option(x, x)), new Option('Autre personne…', NOUVEAU));
      sel.value = connu ? n : ecrit ? NOUVEAU : ''; sel.required = oblige; montrer(!!ecrit);
    }
    sel.addEventListener('change', () => {
      const autre = sel.value === NOUVEAU; champ.value = autre ? '' : sel.value; montrer(autre); if (autre) champ.focus();
    });
    champ.addEventListener('change', () => {
      const n = norm(champ.value); if (!n) return;
      const L = liste(lire()), m = L.includes(n) ? n : L.find(x => cle(x) === cle(n)) || L.find(x => proche(x, n));
      if (m && (m === n || confirm('« ' + n + ' » ressemble à « ' + m + ' », déjà dans la liste.\n\nOK : c’est la même personne (' + m + ').\nAnnuler : c’est une autre personne.'))) { champ.value = m; sync(); }
    });
    if (champ.form) champ.form.addEventListener('reset', () => setTimeout(sync));
    sync();
    return { sync };
  }
  // Chantiers : mêmes noms que FacturePro. Pas de rapprochement automatique (« Roma 1 » et « Roma 2 » sont différents).
  const plat = t => String(t || '').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase(); // « Mr. Hassan » = « MR HASSAN »
  function brancherChantier(champ, lire, liste) { // liste : seulement les chantiers existants (le nom écrit a sa propre case)
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Chantier'); champ.before(sel); champ.placeholder = 'Nom du nouveau chantier';
    champ.setAttribute('aria-label', 'Nom du nouveau chantier'); champ.style.marginTop = '6px';
    const montrer = oui => { champ.style.display = oui ? '' : 'none'; };
    const noms = () => { const m = new Map(); (lire().chantiers || []).forEach(n => { if (!m.has(plat(n))) m.set(plat(n), n); }); return m; };
    function sync() {
      const m = noms(), k = plat(champ.value), connu = m.get(k), ecrit = !liste && !connu && (k || (sel.value === NOUVEAU && document.activeElement === champ));
      if (liste) champ.value = connu || '';
      sel.replaceChildren(...(liste ? [new Option('Pas encore lié', '')] : [new Option('Choisir un chantier', ''), new Option('Autre chantier…', NOUVEAU)]), ...[...m.values()].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).map(n => new Option(n, n)));
      sel.value = connu || (ecrit ? NOUVEAU : ''); montrer(!!ecrit);
    }
    sel.addEventListener('change', () => { const autre = sel.value === NOUVEAU; champ.value = autre ? '' : sel.value; montrer(autre); if (autre) champ.focus(); });
    champ.addEventListener('change', () => { const n = noms().get(plat(champ.value)); if (n) { champ.value = n; sync(); } });
    if (champ.form) champ.form.addEventListener('reset', () => setTimeout(sync));
    sync();
    return { sync };
  }
  // Nom écrit sur la liste papier : si on l'a déjà lié à un chantier, on remet ce chantier
  function brancherListe(champ, champChantier, liens, apres) {
    let auto = '';
    champ.addEventListener('input', () => {
      const l = liens().find(x => plat(x.n) === plat(champ.value)), avant = champChantier.value;
      if (l) { champChantier.value = l.c; auto = l.c; } else if (auto && avant === auto) { champChantier.value = ''; auto = ''; }
      if (champChantier.value !== avant || l) apres();
    });
  }
  // Un seul N° de bon par liste papier : même chantier (et même nom de liste s'il est écrit) = même bon, quelle que soit la date.
  // B = [{ c:[noms du chantier], l:nom de la liste, bs }], du plus ancien au plus récent. Même règle côté serveur : bes_bon_du_chantier.
  const cleBon = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9\u0621-\u064A]+/g, ' ').trim();
  function bon(B, chantier, liste) {
    const c = cleBon(chantier), l = cleBon(liste); if (!c || c === 'CHANTIER A PRECISER') return '';
    const M = B.filter(x => x.bs && x.c.some(n => cleBon(n) === c)), x = (l && M.find(m => cleBon(m.l) === l)) || M.find(m => !l || !cleBon(m.l));
    return x ? x.bs : '';
  }
  window.BESNoms = { bon, brancherListe, plat, brancherChantier, brancher, liste, norm };
})();
