/* OUTILLAGE BES — qui a quel outil. Même écran dans FacturePro et dans bes-stock.
   BESOutillage.monter(element, rpc, dire) : rpc(nom, args) renvoie les données ou lève une erreur, dire(texte, estErreur) affiche un message.
   Les données sont dans la table bes_outillage (fonctions bes_outillage_*). Le stock n'est pas modifié. */
(function () {
  'use strict';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const jour = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const fr = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
  const CSS = `
.ot *{box-sizing:border-box}.ot{color:#151b23;font-size:14.5px;max-width:1100px}
.ot form{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));border:1px solid #dfe4ea;border-radius:8px;padding:16px;margin-bottom:18px;max-width:none}
.ot label{display:grid;gap:5px;font-size:14px;font-weight:500;color:#3a4551;align-content:start}
.ot input,.ot select{font:inherit;font-size:16px;font-weight:400;color:#151b23;width:100%;min-height:42px;padding:0 11px;border:1px solid #aeb7c1;border-radius:8px;background:#fff}
.ot button{font:inherit;font-weight:600;min-height:38px;border-radius:8px;padding:0 14px;cursor:pointer;border:1px solid #c9d0d8;background:#fff;color:#151b23}
.ot button:hover{background:#f4f6f8;border-color:#2E5A8E}.ot button.p{background:#2E5A8E;border-color:#2E5A8E;color:#fff}.ot button:disabled{opacity:.55}
.ot .fin{display:flex;align-items:end}.ot .bar{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}.ot .bar input{flex:1 1 200px;width:auto}.ot .bar select{width:auto}
.ot section{border:1px solid #dfe4ea;border-radius:8px;margin-bottom:10px;overflow-x:auto}.ot h3{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0;padding:12px 16px;font-size:16px;font-weight:700}.ot h3 span{font-size:14px;font-weight:400;color:#56606d}
.ot table{width:100%;border-collapse:collapse}.ot td{padding:9px 16px;border-top:1px solid #e9edf1;vertical-align:middle}.ot td:last-child{text-align:right;white-space:nowrap}.ot td small{display:block;color:#56606d;font-size:13px}.ot .vide{padding:28px 16px;text-align:center;color:#56606d}
.ot td button{min-height:34px;font-size:13.5px;padding:0 11px}.ot button.sup{color:#b3261e}`;

  function monter(el, rpc, dire) {
    if (!document.getElementById('ot-css')) { const s = document.createElement('style'); s.id = 'ot-css'; s.textContent = CSS; document.head.append(s); }
    if (el.dataset.ot) { el.dispatchEvent(new Event('ot-charger')); return; }
    el.dataset.ot = '1'; el.classList.add('ot');
    let S = { lignes: [], personnes: [], outils: [] };
    el.innerHTML = `<form><label>Personne<input name="personne" required maxlength="60" autocomplete="off"></label>
<label>Outil<input name="outil" list="ot-do" required maxlength="80" autocomplete="off" placeholder="Visseuse, vibreuse…"></label>
<label>Marque ou N° (facultatif)<input name="numero" maxlength="40" autocomplete="off"></label>
<label>Quantité<input name="qty" type="number" min="1" step="any" value="1" required></label>
<label>Date<input name="date" type="date" required></label>
<label>Chantier (facultatif)<input name="chantier" maxlength="80" autocomplete="off"></label>
<label>Remarque<input name="note" maxlength="200" autocomplete="off"></label>
<div class="fin"><button class="p">Donner l’outil</button></div></form>
<div class="bar"><input type="search" placeholder="Chercher une personne ou un outil" aria-label="Chercher une personne ou un outil"><select aria-label="Afficher"><option value="0">Outils non rendus</option><option value="1">Outils rendus</option></select></div>
<div class="l"></div><datalist id="ot-do"></datalist>`;
    const f = el.querySelector('form'), q = el.querySelector('[type=search]'), etat = el.querySelector('select'), box = el.querySelector('.l');
    f.date.value = jour();
    const noms = BESNoms.brancher(f.personne, () => S), chantiers = BESNoms.brancherChantier(f.chantier, () => S);

    function dessiner() {
      const t = q.value.trim().toLowerCase(), rendus = etat.value === '1';
      const L = S.lignes.filter(x => !!x.rendu_le === rendus && (!t || (x.personne + ' ' + x.outil + ' ' + x.numero + ' ' + x.chantier).toLowerCase().includes(t)));
      const G = new Map(); L.forEach(x => G.has(x.personne) ? G.get(x.personne).push(x) : G.set(x.personne, [x]));
      box.innerHTML = [...G].sort((a, b) => a[0].localeCompare(b[0])).map(([p, R]) => {
        const n = R.reduce((s, x) => s + Number(x.qty), 0);
        return '<section><h3>' + h(p) + '<span>' + n + ' outil' + (n > 1 ? 's' : '') + '</span></h3><table><tbody>' + R.map(x =>
          '<tr><td><b>' + h(x.outil) + '</b>' + (Number(x.qty) !== 1 ? ' × ' + Number(x.qty) : '') + (x.numero ? '<small>' + h(x.numero) + '</small>' : '') + '</td><td>Pris le ' + fr(x.pris_le) + (x.rendu_le ? '<small>Rendu le ' + fr(x.rendu_le) + '</small>' : '') + '</td><td>' + h(x.chantier) + (x.note ? '<small>' + h(x.note) + '</small>' : '') + '</td><td>' +
          (x.rendu_le ? '' : '<button type="button" data-r="' + x.id + '">Rendu</button> ') + (S.admin ? '<button type="button" class="sup" data-s="' + x.id + '">Supprimer</button>' : '') + '</td></tr>').join('') + '</tbody></table></section>';
      }).join('') || '<section><div class="vide">' + (t ? 'Rien trouvé avec cette recherche.' : rendus ? 'Aucun outil rendu pour le moment.' : 'Aucun outil chez les ouvriers pour le moment.') + '</div></section>';
    }
    async function charger() {
      S = await rpc('bes_outillage_lire', {});
      const mettre = (id, L) => el.querySelector(id).replaceChildren(...L.map(v => new Option('', v)));
      noms.sync(); chantiers.sync(); mettre('#ot-do', S.outils); dessiner();
    }
    const essayer = async (b, faire, texte) => {
      b.disabled = true;
      try { await faire(); dire(texte, false); await charger(); return true; }
      catch (e) { dire(!e.message || /fetch|network/i.test(e.message) ? 'Connexion coupée : vérifie la liste avant de recommencer' : e.message, true); return false; }
      finally { b.disabled = false; }
    };
    const premier = () => charger().catch(e => { box.innerHTML = '<section><div class="vide">' + h(e.message || 'Connexion impossible, réessaie') + '</div></section>'; });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f)), b = f.querySelector('button.p');
      if (await essayer(b, () => rpc('bes_outillage_donner', { p_data: d }), d.outil + ' donné à ' + d.personne)) {
        ['outil', 'numero', 'note'].forEach(k => f[k].value = ''); f.qty.value = 1; etat.value = '0'; dessiner(); f.outil.focus(); // même personne : prêt pour l'outil suivant
      }
    });
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const x = S.lignes.find(l => String(l.id) === (b.dataset.r || b.dataset.s)); if (!x) return;
      if (b.dataset.r) { if (confirm(x.personne + ' a rendu : ' + x.outil + ' ?')) essayer(b, () => rpc('bes_outillage_rendre', { p_id: x.id, p_date: jour() }), x.outil + ' rendu'); }
      else if (confirm('Supprimer cette ligne (erreur de saisie) ?\n\n' + x.personne + ' : ' + x.outil)) essayer(b, () => rpc('bes_outillage_supprimer', { p_id: x.id }), 'Ligne supprimée');
    });
    q.oninput = etat.onchange = dessiner;
    el.addEventListener('ot-charger', premier);
    premier();
  }
  window.BESOutillage = { monter };
})();
