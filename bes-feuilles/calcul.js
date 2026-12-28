// Calcul des feuilles : quantité en surface (pour le stock) + plan de coupe droit (guillotine).
// Dimensions en cm, converties en entiers (1/100 cm) pour éviter les erreurs d'arrondi.
function calculer(FL, Fl, pcs, lame, tourner) {
  const U = 100, e = x => Math.round(x * U);
  const k = e(lame), W = e(FL) + k, H = e(Fl) + k; // la lame compte entre les morceaux, pas au bord
  const surface = pcs.reduce((t, p) => t + p.L * p.l * p.n, 0);
  const liste = [];
  for (const p of pcs) {
    const w = e(p.L) + k, h = e(p.l) + k;
    if (!((w <= W && h <= H) || (tourner && h <= W && w <= H))) return { trop: p };
    for (let i = 0; i < p.n; i++) liste.push({ w, h });
  }

  const ranger = (ordre, sens, coupe) => {
    const feuilles = [];
    for (const p of [...liste].sort(ordre)) {
      const poses = sens === 1 ? [[p.h, p.w], [p.w, p.h]] : [[p.w, p.h], [p.h, p.w]];
      if (!tourner) poses.length = 1;
      const chercher = f => {
        let mieux = null;
        f.libres.forEach((r, i) => poses.forEach(([w, h], j) => {
          if (w > r.w || h > r.h) return;
          // sens 0/1 : garder une orientation tant qu'elle rentre ; sens 2 : la mieux ajustée
          const note = (sens < 2 ? j * 1e12 : 0) + Math.min(r.w - w, r.h - h) * 1e4 + r.w * r.h / 1e6;
          if (!mieux || note < mieux.note) mieux = { note, i, w, h };
        }));
        return mieux;
      };
      let f, m;
      for (f of feuilles) if ((m = chercher(f))) break;
      if (!m) { f = { libres: [{ x: 0, y: 0, w: W, h: H }], poses: [] }; feuilles.push(f); m = chercher(f); }
      const r = f.libres.splice(m.i, 1)[0], dw = r.w - m.w, dh = r.h - m.h;
      f.poses.push({ x: r.x / U, y: r.y / U, w: (m.w - k) / U, h: (m.h - k) / U });
      const enLong = coupe === 0 ? true : coupe === 1 ? false : dw < dh;
      if (dw > 0) f.libres.push({ x: r.x + m.w, y: r.y, w: dw, h: enLong ? m.h : r.h });
      if (dh > 0) f.libres.push({ x: r.x, y: r.y + m.h, w: enLong ? r.w : m.w, h: dh });
    }
    return feuilles.map(f => f.poses);
  };

  const ordres = [
    (a, b) => b.w * b.h - a.w * a.h,
    (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
    (a, b) => b.h - a.h || b.w - a.w,
    (a, b) => b.w - a.w || b.h - a.h
  ];
  let best = null;
  for (const o of ordres) for (const sens of tourner ? [0, 1, 2] : [0]) for (const c of [0, 1, 2]) {
    const f = ranger(o, sens, c);
    if (!best || f.length < best.length) best = f;
  }
  return { surface, quantite: surface / (FL * Fl), feuilles: best };
}
if (typeof module !== 'undefined') module.exports = calculer;
