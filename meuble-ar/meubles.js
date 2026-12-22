// Bibliothèque de modèles. Cotes en cm ; construction en mètres.
// Repère d'un meuble : centre au sol, façade vers +z, dos (mur) vers -z.
import * as T from './three.min.js';

export const COULEURS = {
  blanc: ['Blanc', '#F2F1EC'], beige: ['Beige', '#DCCFBC'], gris: ['Gris', '#8F9491'], taupe: ['Taupe', '#6A5E57'], noir: ['Noir', '#2A2B2C'],
  chene: ['Chêne', '#C9A26B', 1], sonoma: ['Sonoma', '#D9C3A0', 1], noyer: ['Noyer', '#7A5236', 1], acajou: ['Acajou', '#7E3D24', 1],
  vert: ['Vert', '#5E7560'], bleu: ['Bleu', '#3E5873']
};
const FACES = { lisse: 'Lisse', chevron: 'Chevron', rainure: 'Rainuré', moulure: 'Mouluré', croix: 'Motif X', mouchara: 'Moucharabieh' };
// n = nombre (portes, étagères…) ; e = hauteur au-dessus du sol ; s = modèle ; c2 = deuxième couleur ; mur = pleine hauteur, prend la hauteur mesurée
export const TYPES = {
  porte:     { nom: 'Porte', w: 93, d: 12, h: 215, c: 'noyer', mur: 0, styles: { ...FACES, relief: 'Relief', tierce: 'Tierce vitrée', imposte: 'Avec imposte', beldi: 'Beldi 2 vantaux', cloute: 'Beldi cloutée', arche: 'Arche cannage' } },
  placard:   { nom: 'Placard battant', w: 200, d: 60, h: 240, n: 4, opt: 'Portes', c: 'noyer', mur: 1, styles: { ...FACES, vitre: 'Vitré au centre' } },
  coulissant:{ nom: 'Placard coulissant', w: 240, d: 65, h: 240, n: 2, opt: 'Portes', c: 'noyer', mur: 1, styles: { lisse: 'Lisse', surmeuble: 'Avec surmeuble', miroir: 'Porte miroir', rainure: 'Rainuré' } },
  dressing:  { nom: 'Dressing ouvert', w: 240, d: 55, h: 240, n: 3, opt: 'Colonnes', c: 'chene', mur: 1 },
  cuisine:   { nom: 'Cuisine', w: 320, d: 60, h: 240, c: 'noyer', c2: 'blanc', mur: 1, styles: { droite: 'Droite', L: 'En L', U: 'En U' } },
  cbas:      { nom: 'Meuble bas', w: 180, d: 60, h: 90, n: 3, opt: 'Portes', c: 'blanc' },
  chaut:     { nom: 'Meuble haut', w: 180, d: 35, h: 70, e: 145, n: 3, opt: 'Portes', c: 'blanc' },
  colonne:   { nom: 'Colonne', w: 60, d: 60, h: 220, c: 'noyer', styles: { four: 'Four et micro-ondes', portes: 'Portes', vitre: 'Vitrine', niches: 'Niches' } },
  ilot:      { nom: 'Îlot', w: 200, d: 95, h: 92, n: 3, opt: 'Portes', c: 'noyer', styles: { marbre: 'Plan noir', clair: 'Plan clair' } },
  table:     { nom: 'Table', w: 180, d: 90, h: 75, c: 'chene', styles: { pieds: '4 pieds', metal: 'Pieds métal', ronde: 'Ronde', central: 'Pied central', chaises: 'Avec chaises' } },
  basse:     { nom: 'Table basse', w: 110, d: 60, h: 40, c: 'noyer', styles: { pieds: '4 pieds', niche: 'Avec niche', ronde: 'Ronde' } },
  chaise:    { nom: 'Chaise', w: 45, d: 50, h: 85, c: 'chene' },
  bureau:    { nom: 'Bureau', w: 140, d: 70, h: 75, c: 'chene', styles: { simple: 'Simple', tiroirs: 'Avec tiroirs', angle: 'D’angle', direction: 'Direction', accueil: 'Banque d’accueil' } },
  habillage: { nom: 'Habillage mural', w: 300, d: 4, h: 260, n: 5, opt: 'Panneaux', c: 'noyer', mur: 1, styles: { tasseaux: 'Tasseaux', rainure: 'Bardage rainuré', lisse: 'Panneaux lisses', chevron: 'Chevron', relief: 'Relief', croix: 'Motif X', mouchara: 'Moucharabieh', moulure: 'Mouluré' } },
  claustra:  { nom: 'Claustra', w: 160, d: 10, h: 250, c: 'noyer', mur: 1, styles: { lames: 'Lames', etageres: 'Lames et étagères', mouchara: 'Moucharabieh' } },
  tv:        { nom: 'Meuble TV', w: 180, d: 40, h: 45, n: 3, opt: 'Tiroirs', c: 'noyer', styles: { pose: 'Meuble bas', mur: 'Avec panneau et TV' } },
  biblio:    { nom: 'Bibliothèque', w: 100, d: 30, h: 200, n: 5, opt: 'Étagères', c: 'chene' },
  lit:       { nom: 'Lit', w: 160, d: 200, h: 100, c: 'noyer' },
  canape:    { nom: 'Canapé', w: 220, d: 90, h: 80, c: 'gris' },
  frigo:     { nom: 'Frigo', w: 70, d: 70, h: 185, c: 'gris' },
  lavelinge: { nom: 'Machine à laver', w: 60, d: 60, h: 85, c: 'blanc' },
  bloc:      { nom: 'Bloc libre', w: 100, d: 50, h: 100, c: 'gris' }
};
export const LIMITES = { w: [1, 1500], d: [1, 1500], h: [1, 600], e: [0, 400], n: [1, 20] };

// Bibliothèque affichée : [catégorie, [[nom, type, réglages]…]]
export const MODELES = [
  ['Portes', [['Porte lisse', 'porte', { s: 'lisse' }], ['Porte chevron', 'porte', { s: 'chevron', c: 'chene' }], ['Porte rainurée', 'porte', { s: 'rainure' }], ['Porte motif X', 'porte', { s: 'croix' }],
    ['Porte moulurée', 'porte', { s: 'moulure', c: 'blanc' }], ['Porte relief', 'porte', { s: 'relief', w: 103 }], ['Porte tierce vitrée', 'porte', { s: 'tierce', w: 130 }], ['Porte avec imposte', 'porte', { s: 'imposte', h: 270 }],
    ['Porte moucharabieh', 'porte', { s: 'mouchara' }], ['Porte arche cannage', 'porte', { s: 'arche', c: 'vert' }], ['Porte beldi 2 vantaux', 'porte', { s: 'beldi', w: 130, d: 16, h: 230, c: 'acajou' }], ['Porte beldi cloutée', 'porte', { s: 'cloute', w: 110, d: 16, h: 220, c: 'noyer' }]]],
  ['Placards', [['Placard lisse', 'placard', { s: 'lisse' }], ['Placard chevron', 'placard', { s: 'chevron', c: 'chene' }], ['Placard vitré', 'placard', { s: 'vitre', c: 'chene', w: 300, n: 6 }], ['Placard mouluré', 'placard', { s: 'moulure', c: 'taupe', w: 160, n: 3 }],
    ['Placard moucharabieh', 'placard', { s: 'mouchara', w: 240, n: 5 }], ['Placard rainuré', 'placard', { s: 'rainure' }], ['Coulissant 2 portes', 'coulissant', { s: 'lisse' }], ['Coulissant surmeuble', 'coulissant', { s: 'surmeuble', h: 260 }],
    ['Coulissant miroir', 'coulissant', { s: 'miroir', n: 3, c: 'blanc' }], ['Dressing ouvert', 'dressing', {}]]],
  ['Cuisines', [['Cuisine droite', 'cuisine', { s: 'droite' }], ['Cuisine en L', 'cuisine', { s: 'L', d: 240 }], ['Cuisine en U', 'cuisine', { s: 'U', w: 360, d: 280 }], ['Cuisine blanche', 'cuisine', { s: 'droite', c: 'blanc', c2: 'blanc' }], ['Cuisine chêne et gris', 'cuisine', { s: 'L', d: 220, c: 'gris', c2: 'chene' }],
    ['Îlot plan noir', 'ilot', { s: 'marbre' }], ['Îlot plan clair', 'ilot', { s: 'clair', c: 'blanc' }], ['Colonne four', 'colonne', { s: 'four' }], ['Colonne vitrine', 'colonne', { s: 'vitre', w: 90 }], ['Colonne niches', 'colonne', { s: 'niches', w: 30 }], ['Meuble bas', 'cbas', {}], ['Meuble haut', 'chaut', {}], ['Frigo', 'frigo', {}], ['Machine à laver', 'lavelinge', {}]]],
  ['Tables', [['Table 4 pieds', 'table', { s: 'pieds' }], ['Table et chaises', 'table', { s: 'chaises', d: 190 }], ['Table pieds métal', 'table', { s: 'metal', c: 'noyer' }], ['Table ronde', 'table', { s: 'ronde', w: 120, d: 120 }], ['Table pied central', 'table', { s: 'central', c: 'noyer', w: 220, d: 100 }],
    ['Table basse', 'basse', { s: 'pieds' }], ['Table basse niche', 'basse', { s: 'niche' }], ['Table basse ronde', 'basse', { s: 'ronde', w: 80, d: 80 }], ['Chaise', 'chaise', {}]]],
  ['Bureaux', [['Bureau simple', 'bureau', { s: 'simple' }], ['Bureau à tiroirs', 'bureau', { s: 'tiroirs' }], ['Bureau d’angle', 'bureau', { s: 'angle', w: 160, d: 140 }], ['Bureau direction', 'bureau', { s: 'direction', c: 'noyer', w: 200, d: 90 }], ['Banque d’accueil', 'bureau', { s: 'accueil', c: 'noyer', w: 220, d: 80, h: 110 }]]],
  ['Habillages', [['Tasseaux', 'habillage', { s: 'tasseaux' }], ['Bardage rainuré', 'habillage', { s: 'rainure' }], ['Panneaux lisses', 'habillage', { s: 'lisse' }], ['Chevron', 'habillage', { s: 'chevron', c: 'chene' }], ['Relief', 'habillage', { s: 'relief', w: 200 }], ['Motif X', 'habillage', { s: 'croix', n: 3 }], ['Moucharabieh', 'habillage', { s: 'mouchara', n: 4 }], ['Mouluré', 'habillage', { s: 'moulure', c: 'blanc', n: 4 }],
    ['Claustra lames', 'claustra', { s: 'lames' }], ['Claustra étagères', 'claustra', { s: 'etageres', d: 28 }], ['Claustra moucharabieh', 'claustra', { s: 'mouchara', d: 4 }]]],
  ['Salon', [['Mur TV', 'tv', { s: 'mur', w: 240, h: 240 }], ['Meuble TV', 'tv', { s: 'pose' }], ['Bibliothèque', 'biblio', {}], ['Canapé', 'canape', {}], ['Lit 160', 'lit', {}], ['Bloc libre', 'bloc', {}]]]
];

// Place au sol, en rectangles [x, z, largeur, profondeur] : une cuisine en L ou en U laisse son milieu libre
export function emprises(o) {
  const w = o.w / 100, d = o.d / 100, t = (k, p) => {
    const r = [[0, -d / 2 + p / 2, w, p], [-w / 2 + p / 2, p / 2, p, d - p]]; if (k === 'U') r.push([w / 2 - p / 2, p / 2, p, d - p]); return r; };
  if (o.type === 'cuisine' && o.s !== 'droite' && d > .65) return t(o.s, .6);
  if (o.type === 'bureau' && o.s === 'angle' && d > .65) return t('L', Math.min(.6, d / 2));
  return [[0, 0, w, d]];
}

/* ---------- Textures dessinées ---------- */
const cache = new Map();
// Fibre du bois + motif, en niveaux clairs : la couleur du matériau la teinte
function texture(kind, bois, rap = 1, percer = false) {
  rap = Math.min(4, Math.max(.1, Math.round(rap * 20) / 20)); const cle = [kind, !!bois, rap, percer].join();
  if (cache.has(cle)) { const t = cache.get(cle); cache.delete(cle); cache.set(cle, t); return t; }
  const h = rap > 1.5 ? 384 : 640, w = Math.round(Math.max(48, h * rap)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), alea = i => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const fibre = (L, H) => { if (bois) for (let i = 0; i < L / 3; i++) { const x = alea(i) * L; g.strokeStyle = `rgba(35,15,0,${.05 + alea(i + 99) * .13})`; g.lineWidth = 1 + alea(i + 7) * 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, H * .3, x - 6, H * .7, x + 2, H); g.stroke(); } };
  const ligne = (e, pts) => { g.strokeStyle = '#0d0a08'; g.lineWidth = e; g.beginPath(); pts.forEach(([a, b, x, y]) => { g.moveTo(a * w, b * h); g.lineTo(x * w, y * h); }); g.stroke(); };
  if (kind === 'chevron') {
    for (const s of [0, 1]) { g.save(); g.beginPath(); g.rect(s * w / 2, 0, w / 2, h); g.clip(); g.translate(w / 2, h / 2); g.rotate((s ? -1 : 1) * Math.PI / 4); const D = Math.hypot(w, h), p = h / 13;
      for (let k = -Math.ceil(D / p); k < D / p; k++) { g.fillStyle = `rgba(60,30,5,${.02 + alea(k + 50) * .16})`; g.fillRect(k * p, -D, p, 2 * D); g.fillStyle = 'rgba(20,8,0,.55)'; g.fillRect(k * p, -D, 1.6, 2 * D); } g.restore(); }
    ligne(1.5, [[.5, 0, .5, 1]]);
  } else fibre(w, h);
  if (kind === 'rainure') { const n = Math.max(3, Math.round(w / h * 24)); ligne(h / 170, Array.from({ length: n - 1 }, (_, i) => [(i + 1) / n, 0, (i + 1) / n, 1])); }
  if (kind === 'croix') ligne(h / 150, [[.3, 0, 1, .346], [.7, 0, 0, .346], [0, .346, 1, 1], [1, .346, 0, 1]]);
  if (kind === 'mouchara') {
    const p = h / 34, m = h * .035; g.fillStyle = '#120c08'; if (percer) g.globalCompositeOperation = 'destination-out';
    for (let j = 0, y = m + p / 2; y < h - m - p / 3; j++, y += p * .75) for (let x = m + p / 2 + (j % 2 ? p * .75 : 0); x < w - m - p / 3; x += p * 1.5) { g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? p * .3 : p * .52, a = k * Math.PI / 4; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } g.fill(); }
  }
  if (kind === 'cannage') { g.fillStyle = '#E8D6A8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#A8874F'; g.lineWidth = 1.6; const p = 13; g.beginPath(); for (let x = -h; x < w + h; x += p) { g.moveTo(x, 0); g.lineTo(x + h, h); g.moveTo(x, 0); g.lineTo(x - h, h); } for (let x = 0; x < w; x += p) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y < h; y += p) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke(); }
  if (kind === 'marbre') { g.fillStyle = '#242423'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.strokeStyle = `rgba(225,205,170,${.12 + alea(i) * .3})`; g.lineWidth = .6 + alea(i + 3) * 1.6; const x = alea(i + 5) * w, y = alea(i + 11) * h; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 50, y + 25, x + 40, y + 75, x + 60 + alea(i) * 90, y + 130); g.stroke(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; cache.set(cle, t);
  if (cache.size > 90) { const [k, v] = cache.entries().next().value; v.dispose(); cache.delete(k); }
  return t;
}

// Version légère pour la caméra : un seul volume très transparent et ses arêtes blanches (3 dessins au lieu de 100)
export function alleger(m, couleur = '#ffffff') {
  const G = new T.Group(), pts = [], ar = [], v = new T.Vector3(); m.updateMatrixWorld(true); const inv = m.matrixWorld.clone().invert();
  const lire = (geo, mat, out) => { const p = geo.attributes.position, x = geo.index, n = x ? x.count : p.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, x ? x.getX(i) : i).applyMatrix4(mat); out.push(v.x, v.y, v.z); } };
  m.traverse(k => { const M = k.matrixWorld; if (k.isLineSegments) lire(k.geometry, M, ar); else if (k.isMesh) { lire(k.geometry, M, pts); if (k.geometry.type !== 'BoxGeometry' && k.geometry.type !== 'SphereGeometry' && k.geometry.attributes.position.count < 60000) { const e = new T.EdgesGeometry(k.geometry, 35); lire(e, M, ar); e.dispose(); } } });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pts), 3));
  // 1er passage : profondeur seule, pour ne voir que la face avant et pas les lignes cachées
  const p = new T.Mesh(geo, new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); p.renderOrder = -2;
  const f = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#B4AEEB', transparent: true, opacity: .26, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })); f.renderOrder = -1;
  const lg = new T.LineSegmentsGeometry(); lg.setPositions(ar); const l = new T.LineSegments2(lg, new T.LineMaterial({ color: couleur, linewidth: .006, worldUnits: true })); l.raycast = () => {};
  G.add(p, f, l); m.traverse(k => { if (k.userData.partage) return; k.geometry?.dispose(); [].concat(k.material || []).forEach(x => x.dispose()); });
  return G;
}

export function construire(o, plan = false) {
  const racine = new T.Group(); let g = racine;
  const W = o.w / 100, D = o.d / 100, H = o.h / 100, tr = !!o.t, n = Math.max(1, o.n || 1), s = o.s, PI = Math.PI;
  const mat = (color, map, x = {}) => new T.MeshStandardMaterial({ color, map: map || null, roughness: .62, transparent: tr, opacity: tr ? .38 : 1, depthWrite: !tr, ...x });
  const teinte = k => COULEURS[k] || COULEURS.blanc, sombre = (k, f = .55) => mat(new T.Color(teinte(k)[1]).multiplyScalar(f), teinte(k)[2] && texture('uni', 1));
  const [, hex, bois] = teinte(o.c), M = mat(hex, bois && texture('uni', 1)), fonce = sombre(o.c);
  const metal = mat('#6B7072', null, { roughness: .35, metalness: .3 }), noir = mat('#1B1C1D', null, { roughness: .45 }), clair = mat('#E9E6DE'), inox = mat('#B4B9BB', null, { roughness: .3, metalness: .35 }), pierre = mat('#ffffff', texture('marbre', 0, 1.5), { roughness: .3 }), laiton = mat('#C29A4B', null, { roughness: .35, metalness: .4 });
  const verre = mat('#3b3f40', null, { transparent: true, opacity: .32, roughness: .08, depthWrite: false }), lum = new T.MeshBasicMaterial({ color: '#FFE2AE' });
  const trait = new T.LineBasicMaterial({ color: tr ? '#ffffff' : '#1a130d', transparent: true, opacity: tr ? .95 : .3 });
  // Boîte : largeur, hauteur, profondeur ; x,z = centre, y = bas
  const B = (w, h, d, x, y, z, m = M, bord = true) => {
    if (!(w > 0 && h > 0 && d > 0)) return null; const geo = new T.BoxGeometry(w, h, d), k = new T.Mesh(geo, m); k.position.set(x, y + h / 2, z); g.add(k);
    if (bord) { const l = new T.LineSegments(new T.EdgesGeometry(geo), trait); l.position.copy(k.position); g.add(l); } return k; };
  const Cyl = (r, h, x, y, z, m = M, r2 = r) => { const k = new T.Mesh(new T.CylinderGeometry(r, r2, h, 40), m); k.position.set(x, y + h / 2, z); g.add(k); return k; };
  const dans = (x, y, z, ry, f) => { const p = g; g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); f(); g = p; };
  // Panneau de façade : w × h, épaisseur e, face avant à zf
  const panneau = (w, h, e, x, y, zf, st = 'lisse', k = o.c, percer = false) => {
    if (!(w > 0 && h > 0)) return; const [, hx, bo] = teinte(k), z = zf - e / 2;
    if (st === 'vitre') { const c = Math.min(.03, w / 6), m = noir; B(c, h, e, x - w / 2 + c / 2, y, z, m, false); B(c, h, e, x + w / 2 - c / 2, y, z, m, false); B(w - 2 * c, c, e, x, y, z, m, false); B(w - 2 * c, c, e, x, y + h - c, z, m, false); return B(w - 2 * c, h - 2 * c, .006, x, y + c, z, verre, false); }
    if (st === 'miroir') return B(w, h, e, x, y, z, mat('#C5D2D6', null, { roughness: .06, metalness: .55 }));
    const motif = ['chevron', 'rainure', 'croix', 'mouchara'].includes(st) ? st : 'uni', m = mat(hx, motif !== 'uni' || bo ? texture(motif, bo, w / h, percer) : null, percer ? { alphaTest: .5, side: T.DoubleSide } : {});
    if (percer) { const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y + h / 2, zf); g.add(p); const q = p.clone(); q.position.z = zf - e; g.add(q); }
    else B(w, h, e, x, y, z, m);
    if (plan && motif !== 'uni') { // le motif devient quelques traits
      const q = [], t = (a, b, c, d) => q.push(x + (a - .5) * w, y + b * h, zf + .002, x + (c - .5) * w, y + d * h, zf + .002);
      if (st === 'croix') { t(.3, 1, 1, .654); t(.7, 1, 0, .654); t(0, .654, 1, 0); t(1, .654, 0, 0); }
      if (st === 'rainure') { const k = Math.max(3, Math.round(w / .14)); for (let i = 1; i < k; i++) t(i / k, 0, i / k, 1); }
      if (st === 'chevron') { t(.5, 0, .5, 1); const d = w / 2 / h, k = Math.max(3, Math.round(h / .22)); for (let i = 0; i < k; i++) { const y0 = i / k; if (y0 + d <= 1) { t(0, y0 + d, .5, y0); t(1, y0 + d, .5, y0); } } }
      if (st === 'mouchara') { const c = .13, kx = Math.max(1, Math.round(w / c)), ky = Math.max(1, Math.round(h / c)); for (let i = 0; i < kx; i++) for (let j = 0; j < ky; j++) { const a = (i + .5) / kx, b = (j + .5) / ky, u = .3 / kx, z1 = .3 / ky; t(a - u, b, a, b + z1); t(a, b + z1, a + u, b); t(a + u, b, a, b - z1); t(a, b - z1, a - u, b); } }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(new Float32Array(q), 3)); g.add(new T.LineSegments(lg, trait)); }
    if (st === 'moulure') { const c = Math.min(.09, w * .16), b = .012, s2 = sombre(k, .82); const cadre = (y0, h0) => { const l = w - 2 * c; if (l < .04 || h0 < .06) return; B(l, b, .012, x, y0, zf + .004, s2, false); B(l, b, .012, x, y0 + h0 - b, zf + .004, s2, false); for (const q of [-1, 1]) B(b, h0, .012, x + q * (l - b) / 2, y0, zf + .004, s2, false); };
      if (h > 1.2) { cadre(y + c, h * .38 - c); cadre(y + h * .38 + c * .7, h * .62 - c * 1.7); } else cadre(y + c, h - 2 * c); }
    if (st === 'relief') { const p = Math.max(.12, Math.max(w, h) / 22), nx = Math.max(1, Math.round(w / p)), ny = Math.max(1, Math.round(h / p)), tons = [m, sombre(k, .86), sombre(k, .72)], a = w / nx, b = h / ny;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const r = (i * 7 + j * 13 + i * j * 3) % 5; B(a - .002, b - .002, .008 + r * .006, x - w / 2 + a * (i + .5), y + b * j, zf + (.008 + r * .006) / 2, tons[r % 3]); } }
  };
  const bequille = (x, y, z, sens) => { B(.045, .045, .012, x, y, z + .006, noir, false); B(.13, .02, .02, x + sens * .045, y + .012, z + .045, noir, false); B(.02, .02, .045, x, y + .012, z + .022, noir, false); B(.045, .045, .012, x, y - .09, z + .006, noir, false); };
  const f = Math.min(.02, D / 3), jeu = .003, ep = Math.min(.018, W / 6, H / 6);
  // Rangée de portes (poignée : 0..1 de la hauteur, null = sans)
  const facades = (x0, l, nb, y, h, z, poignee, st = 'lisse', k = o.c) => { const p = l / nb; for (let i = 0; i < nb; i++) { const x = x0 + p * (i + .5); panneau(p - jeu, h - jeu, f, x, y, z, st, k);
    if (poignee !== null) { const c = nb === 1 || i % 2 === 0 ? 1 : -1, t = Math.min(.22, h * .4); B(.009, t, .016, x + c * (p / 2 - Math.min(.035, p / 5)), y + h * poignee - t / 2, z + .008, noir, false); } } };
  const chaise = (x, z, ry, w, d, h) => dans(x, 0, z, ry, () => { const a = h * .53, p = .035; B(w, .035, d, 0, a - .035, 0, mat('#B9AE9E')); for (const i of [-1, 1]) { B(p, a - .035, p, i * (w - p) / 2, 0, (d - p) / 2, M, false); B(p, h, p, i * (w - p) / 2, 0, -(d - p) / 2, M, false); } B(w - p * 2, h * .2, .02, 0, h * .78, -(d - p) / 2); });
  const pieds4 = (w, d, h, p, m) => { for (const i of [-1, 1]) for (const j of [-1, 1]) B(p, h, p, i * (w / 2 - p / 2 - .02), 0, j * (d / 2 - p / 2 - .02), m); };
  const four = (x, y, z, w, h) => { B(w, h, .02, x, y, z + .004, noir); B(w, h * .2, .022, x, y + h * .8, z + .005, inox, false); B(w * .8, .015, .03, x, y + h * .7, z + .025, inox, false); };

  switch (o.type) {
    case 'porte': {
      const c = Math.min(.07, W * .09), hv0 = H - c, th = Math.min(.045, D / 2), zf = th / 2; let hv = hv0, x = 0, lv = W - 2 * c;
      const cadre = s === 'cloute' || s === 'beldi' ? sombre(o.c, .8) : M;
      B(c, H, D, -W / 2 + c / 2, 0, 0, cadre); B(c, H, D, W / 2 - c / 2, 0, 0, cadre); B(W - 2 * c, c, D, 0, H - c, 0, cadre);
      if (s === 'imposte') { hv = Math.max(H * .5, Math.min(2.1, hv0 - .2)); panneau(lv, hv0 - hv - .03, th, 0, hv + .03, zf); B(lv, .03, D * .8, 0, hv, 0, cadre); }
      if (s === 'tierce') { const v = lv * .24, m = c * .8; panneau(v, hv, .03, W / 2 - c - v / 2, 0, .015, 'vitre'); B(m, hv, D * .8, W / 2 - c - v - m / 2, 0, 0); lv -= v + m; x = -(v + m) / 2; }
      if (s === 'beldi') { const l = lv / 2; for (const q of [-1, 1]) { const px = q * l / 2; panneau(l - .004, hv, th, px, 0, zf); const nb = 4, a = hv / nb, m = sombre(o.c, .6);
          for (let j = 0; j < nb; j++) { const y = j * a + .05, h = a - .08, w = l - .1; for (const k of [0, 1]) { B(w, .022, .016, px, y + k * (h - .022), zf + .006, m, false); B(.022, h, .016, px + (k ? 1 : -1) * (w - .022) / 2, y, zf + .006, m, false); const b = B(.02, Math.hypot(w, h) * .94, .012, px, y + h / 2 - Math.hypot(w, h) * .47, zf + .005, m, false); if (b) b.rotation.z = (k ? 1 : -1) * Math.atan2(w, h); } } }
        B(.03, hv, .02, 0, 0, zf + .01, cadre); for (const q of [-1, 1]) Cyl(.022, .012, q * .07, H * .48, zf + .012, laiton).rotation.x = PI / 2;
      } else if (s === 'cloute') { panneau(lv, hv, th, 0, 0, zf, 'rainure'); const m = laiton; for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { const k = new T.Mesh(new T.SphereGeometry(.013, 10, 6), m); k.position.set(-lv / 2 + lv * (i + .5) / 6, hv * (j + .5) / 7, zf); g.add(k); }
        const a = new T.Mesh(new T.RingGeometry(.045, .06, 28), new T.MeshStandardMaterial({ color: '#8b6b30', side: T.DoubleSide })); a.position.set(0, hv * .62, zf + .02); g.add(a); B(lv, .05, .01, 0, hv * .85, zf + .004, noir, false); B(lv, .05, .01, 0, hv * .12, zf + .004, noir, false);
      } else if (s === 'arche') { const m = .05, can = mat('#fff', texture('cannage', 0, .35)), r = lv / 2 - m, l = lv / 2 - m * 1.5; panneau(lv, hv, th, 0, 0, zf); const nb = 4, bas = (hv - m) / nb;
        for (const q of [-1, 1]) for (let j = 0; j < nb; j++) { const h = bas - m, y = m + j * bas, px = q * (m / 2 + l / 2); if (j < nb - 1 || r > h) { B(l, h, .006, px, y, zf + .001, can); continue; }
          B(l, h - r, .006, px, y, zf + .001, can); const k = new T.Mesh(new T.CircleGeometry(r, 24, q > 0 ? 0 : PI / 2, PI / 2), can); k.position.set(0, y + h - r, zf + .004); g.add(k); }
        for (let j = 3; j < 4; j++) B(m, bas, .008, 0, m + j * bas - m, zf + .002, M, false); bequille(lv / 2 - .03, Math.min(1.05, H * .5), zf, -1);
      } else { panneau(lv - .004, hv - .004, th, x, .004, zf, s === 'imposte' || s === 'tierce' ? 'lisse' : s); bequille(x - lv / 2 + .06, Math.min(1.05, H * .5), zf + (s === 'relief' ? .03 : 0), 1); }
      break; }
    case 'placard': {
      const p = Math.min(.08, H / 6); B(W, p, D - .05, 0, 0, -.025, fonce);
      if (s === 'vitre' && n >= 3) { const v = n % 2 ? 1 : 2, l = W / n, lat = (n - v) / 2 * l; for (const q of [-1, 1]) { const x = q * (W / 2 - lat / 2); B(lat, H - p, D - f, x, p, -f / 2, fonce); facades(x - lat / 2, lat, (n - v) / 2, p, H - p, D / 2, .45); }
        const c = W - 2 * lat; B(c, H - p, .01, 0, p, -D / 2 + .005, M); for (const y of [p, H * .75, H - .02]) B(c, .018, D - .04, 0, y, -.02); B(c, .02, .02, 0, H * .7, 0, noir, false); B(c, .008, .012, 0, H - .03, D / 2 - .05, lum, false); facades(-c / 2, c, v, p, H - p, D / 2, null, 'vitre'); }
      else { B(W, H - p, D - f, 0, p, -f / 2, fonce); facades(-W / 2, W, n, p, H - p, D / 2, s === 'mouchara' ? null : .45, s); } break; }
    case 'coulissant': {
      const hs = s === 'surmeuble' && H > 1.2 ? H * .2 : 0; B(W, H, Math.max(.01, D - .08), 0, 0, -.04, M);
      const rang = (y, h) => { B(W, .04, .08, 0, y, D / 2 - .04, fonce); B(W, .04, .08, 0, y + h - .04, D / 2 - .04, fonce); const r = n > 1 ? .03 : 0, p = (W + r * (n - 1)) / n;
        for (let i = 0; i < n; i++) { const x = -W / 2 + p / 2 + i * (p - r), z = D / 2 - (i % 2 ? .04 : .008); panneau(p, h - .08, .022, x, y + .04, z, s === 'miroir' ? (i % 2 ? 'miroir' : 'lisse') : s); for (const q of [-1, 1]) B(.025, h - .08, .028, x + q * (p / 2 - .0125), y + .04, z - .01, noir, false); } };
      rang(0, H - hs); if (hs) rang(H - hs, hs); break; }
    case 'dressing': {
      B(W, H, .008, 0, 0, -D / 2 + .004, fonce); const p = (W - ep) / n; for (let i = 0; i <= n; i++) B(ep, H, D, -W / 2 + ep / 2 + i * p, 0, 0);
      B(W, ep, D, 0, H - ep, 0); B(W, ep, D, 0, .08, 0); B(W, .08, .02, 0, 0, D / 2 - .05, fonce);
      for (let i = 0; i < n; i++) { const x = -W / 2 + ep / 2 + p * (i + .5), l = p - ep; B(l, ep, D - .02, x, H * .84, -.01); B(l, .008, .012, x, H - .03, D / 2 - .04, lum, false);
        if (i % 2 === 0) { B(l, .025, .025, x, H * .78, 0, noir, false); for (let k = 0; k < 2; k++) B(l - .006, H * .1, .02, x, .1 + k * H * .105, D / 2 - .02); } else for (let k = 1; k < 5; k++) B(l, ep, D - .02, x, .08 + k * H * .152, -.01); } break; }
    case 'cuisine': {
      const P = .6, pf = s === 'droite' || D <= .65 ? Math.min(D, P) : P, Hb = Math.min(.9, H * .5), pl = .1, pt = .038, yh = Hb + .55, k2 = o.c2 || 'blanc', M2 = sombre(k2, .6), nb = l => Math.max(1, Math.round(l / .55));
      // Une ligne de caissons, de x=0 à L, dos à z=0. [a,b] = façades visibles du bas ; [ha,hb] = hauts
      const rang = (L, a, b, ha, hb, eq) => {
        if (L < .1) return; const zf = pf;
        B(L, pl, pf - .06, L / 2, 0, (pf - .06) / 2, noir, false); B(L, Hb - pl - pt, pf - f, L / 2, pl, (pf - f) / 2, fonce); if (b - a > .1) facades(a, b - a, nb(b - a), pl, Hb - pl - pt, zf, null); B(b - a, .018, .01, (a + b) / 2, Hb - pt - .018, zf + .001, noir, false);
        B(L, pt, pf + .02, L / 2, Hb - pt, (pf + .02) / 2, pierre); const m = (a + b) / 2;
        if (hb - ha > .2 && H - yh > .25) { const l = hb - ha, p = .35; B(l, H - yh, p - f, (ha + hb) / 2, yh, (p - f) / 2, M2); facades(ha, l, nb(l), yh, H - yh, p, null, 'lisse', k2); B(l, .006, .02, (ha + hb) / 2, yh - .006, p - .06, lum, false); B(l, yh - Hb, .012, (ha + hb) / 2, Hb, .006, pierre, false); }
        const libre = b - a; if (eq.plaque && libre > .7) { const x = a + libre * (eq.evier && libre > 1.6 ? .7 : .5); B(.58, .01, .5, x, Hb, pf / 2, noir); for (const i of [-1, 1]) for (const j of [-1, 1]) Cyl(.07, .012, x + i * .15, Hb + .008, pf / 2 + j * .12, metal); if (hb > x && ha < x) B(.6, .05, .42, x, yh - .055, .21, inox); }
        if (eq.evier && libre > .7) { const x = a + libre * (eq.plaque && libre > 1.6 ? .27 : .5); B(.55, .006, .42, x, Hb, pf / 2 + .02, inox); B(.47, .004, .34, x, Hb + .005, pf / 2 + .02, metal, false); B(.025, .3, .025, x, Hb, .08, inox, false); B(.02, .02, .18, x, Hb + .29, .16, inox, false); } };
      // Colonnes frigo + four, x = bord gauche
      const cols = (x, fr, fo) => { if (fr) { B(.7, H - 1.9, pf - f, x + .35, 1.9, (pf - f) / 2, M2); facades(x, .7, 1, 1.9, H - 1.9, pf, null, 'lisse', k2); B(.68, 1.88, pf - .02, x + .35, 0, pf / 2 - .01, inox); B(.68, .006, .004, x + .35, .7, pf - .01, noir, false); for (const y of [.35, 1]) B(.018, .3, .03, x + .07, y, pf + .005, metal, false); x += .7; }
        if (fo) { B(.6, H, pf - f, x + .3, 0, (pf - f) / 2, M2); B(.6, pl, .01, x + .3, 0, pf - f, noir, false); facades(x, .6, 1, pl, .32, pf, null, 'lisse', k2); facades(x, .6, 1, pl + .32, .3, pf, null, 'lisse', k2); four(x + .3, .74, pf - .01, .58, .58); four(x + .3, 1.34, pf - .01, .58, .38); facades(x, .6, 1, 1.75, H - 1.75, pf, null, 'lisse', k2); } };
      const forme = D <= .65 ? 'droite' : s, coin = pf, dos = W - (forme === 'U' ? 2 * coin : forme === 'L' ? coin : 0), haut = H >= 1.95, fr = haut && dos >= 2.4 && forme !== 'U', fo = haut && dos >= 1.7 && forme !== 'U', lc = (fr ? .7 : 0) + (fo ? .6 : 0);
      dans(-W / 2, 0, -D / 2, 0, () => { const L = W - lc; rang(L, forme === 'droite' ? 0 : coin, forme === 'U' ? W - coin : L, 0, L, { evier: true, plaque: forme === 'droite' }); cols(L, fr, fo); });
      if (forme !== 'droite') { const L = D - coin;
        dans(-W / 2, 0, D / 2, PI / 2, () => rang(L, 0, L, 0, L + coin - .35, { plaque: true }));
        if (forme === 'U') dans(W / 2, 0, -D / 2 + coin, -PI / 2, () => { const c2 = haut && L >= 1.9, l = L - (c2 ? 1.3 : 0); rang(l, 0, l, -(coin - .35), l, {}); if (c2) cols(l, 1, 1); }); }
      break; }
    case 'cbas': case 'ilot': {
      const p = Math.min(.1, H / 5), t = Math.min(.038, H / 8), il = o.type === 'ilot', deb = il ? .03 : 0; B(W - deb * 2, p, D - .06 - deb * 2, 0, 0, il ? 0 : -.03, noir, false); B(W - deb * 2, H - p - t, D - f * (il ? 2 : 1) - deb * 2, 0, p, il ? 0 : -f / 2, fonce);
      const l = W - deb * 2; facades(-l / 2, l, n, p, H - p - t, D / 2 - deb, il ? null : .8); if (il) { dans(0, 0, 0, PI, () => facades(-l / 2, l, n, p, H - p - t, D / 2 - deb, null)); for (const q of [-1, 1]) B(l, .018, .01, 0, H - t - .018, q * (D / 2 - deb), noir, false); }
      B(W, t, D + (il ? 0 : .02), 0, H - t, il ? 0 : .01, il && s === 'clair' ? clair : pierre); break; }
    case 'chaut': B(W, H, D - f, 0, 0, -f / 2, fonce); facades(-W / 2, W, n, 0, H, D / 2, .2); break;
    case 'colonne': {
      const p = Math.min(.1, H / 8); B(W, p, D - .05, 0, 0, -.025, noir, false);
      if (s === 'vitre' || s === 'niches') { for (const q of [-1, 1]) B(ep, H - p, D, q * (W - ep) / 2, p, 0); B(W, H - p, .01, 0, p, -D / 2 + .005, fonce); const e = Math.max(2, Math.round((H - p) / (s === 'vitre' ? .38 : .25))); for (let i = 0; i <= e; i++) B(W - 2 * ep, ep, D - .04, 0, p + i * (H - p - ep) / e, -.015); if (s === 'vitre') { B(W - .06, .008, .012, 0, H - .035, D / 2 - .06, lum, false); facades(-W / 2, W, W > .6 ? 2 : 1, p, H - p, D / 2, null, 'vitre'); } break; }
      B(W, H - p, D - f, 0, p, -f / 2, fonce); if (s === 'portes' || H < 1.9) { facades(-W / 2, W, 1, p, (H - p) * .4, D / 2, .8); facades(-W / 2, W, 1, p + (H - p) * .4, (H - p) * .6, D / 2, .2); break; }
      facades(-W / 2, W, 1, p, .32, D / 2, null); facades(-W / 2, W, 1, p + .32, .3, D / 2, null); four(0, p + .64, D / 2 - .01, W - .02, .58); four(0, p + 1.24, D / 2 - .01, W - .02, .38); facades(-W / 2, W, 1, p + 1.64, H - p - 1.64, D / 2, .2); break; }
    case 'table': case 'basse': {
      const t = Math.min(.035, H / 5), h = H - t; if (s === 'ronde') { const k = Cyl(.5, t, 0, h, 0); k.scale.set(W, 1, D); const r = Math.min(W, D); Cyl(.05 * r + .02, h - .02, 0, .02, 0, noir); Cyl(r * .27, .025, 0, 0, 0, noir); break; }
      if (s === 'chaises') { const dt = Math.max(.5, D - 1), nb = Math.max(1, Math.floor(W / .6)); B(W, t, dt, 0, h, 0); pieds4(W, dt, h, .06, fonce); for (let i = 0; i < nb; i++) for (const q of [-1, 1]) chaise(-W / 2 + W / nb * (i + .5), q * (D / 2 - .25), q > 0 ? PI : 0, .43, .46, H * 1.13); break; }
      B(W, t, D, 0, h, 0);
      if (s === 'metal') for (const i of [-1, 1]) { const x = i * (W / 2 - W * .13), p = .05; for (const j of [-1, 1]) B(.08, h, p, x, 0, j * (D / 2 - .08), noir); B(.08, p, D - .16, x, 0, 0, noir, false); B(.08, p, D - .16, x, h - p, 0, noir, false); }
      else if (s === 'central') { for (const i of [-1, 1]) B(W * .12, h - .04, D * .5, i * W * .24, .04, 0); B(W * .7, .04, D * .62, 0, 0, 0, fonce); B(W * .48, .08, .04, 0, h * .45, 0, fonce); }
      else if (s === 'niche') { for (const i of [-1, 1]) B(.035, h, D, i * (W / 2 - .0175), 0, 0); B(W - .07, .025, D - .02, 0, h * .3, 0); B(.025, h * .7 - .025, D - .02, W * .12, h * .3 + .025, 0); }
      else pieds4(W, D, h, Math.min(.07, W / 6, D / 6), fonce); break; }
    case 'chaise': chaise(0, 0, 0, W, D, H); break;
    case 'bureau': {
      const t = Math.min(.035, H / 5), h = H - t, tiroirs = (x, z, w, d) => { B(w, h - .03, d - f, x, .03, z - f / 2, fonce); for (let i = 0; i < 3; i++) { const a = (h - .03) / 3; panneau(w - jeu, a - jeu, f, x, .03 + i * a, z + d / 2, 'lisse'); B(w * .4, .01, .016, x, .03 + i * a + a * .8, z + d / 2 + .008, noir, false); } };
      if (s === 'accueil') { const e = Math.min(.4, D * .5); B(W, H - .04, .04, 0, 0, D / 2 - .04, M); for (let i = 0, k = Math.round(W / .06); i < k; i++) B(.03, H - .1, .02, -W / 2 + W * (i + .5) / k, .06, D / 2 - .01, fonce, false); B(W + .02, .04, e, 0, H - .04, D / 2 - e / 2, pierre); B(W, .03, D - .08, 0, Math.min(.74, H * .68), -.04); for (const q of [-1, 1]) B(.035, H - .04, D - .04, q * (W / 2 - .0175), 0, -.02); B(W, .008, .015, 0, .03, D / 2 + .002, lum, false); break; }
      if (s === 'angle' && D > .65) { const p = Math.min(.6, D / 2); B(W, t, p, 0, h, -D / 2 + p / 2); B(p, t, D - p, -W / 2 + p / 2, h, p / 2); tiroirs(W / 2 - .22, -D / 2 + p / 2, .42, p - .04); B(p - .04, h, .035, -W / 2 + p / 2, 0, D / 2 - .03); B(.035, h, p - .04, -W / 2 + .03, 0, -D / 2 + p / 2); break; }
      B(W, t, D, 0, h, 0);
      if (s === 'tiroirs') { tiroirs(W / 2 - .22, 0, .42, D - .04); B(.035, h, D - .04, -W / 2 + .03, 0, 0); B(W - .48, h * .4, .018, -.2, h * .55, -D / 2 + .05); }
      else if (s === 'direction') { B(W, .03, D, 0, h - .03, 0, noir, false); for (const q of [-1, 1]) B(.07, h - .03, D - .04, q * (W / 2 - .035), 0, 0); B(W - .14, h * .72, .025, 0, h * .24, D / 2 - .12); dans(0, 0, 0, PI, () => tiroirs(W / 2 - .3, 0, .42, D - .3)); }
      else { for (const q of [-1, 1]) { for (const j of [-1, 1]) B(.04, h, .04, q * (W / 2 - .05), 0, j * (D / 2 - .05), noir, false); B(.04, .04, D - .1, q * (W / 2 - .05), 0, 0, noir, false); } B(W - .12, h * .35, .018, 0, h * .6, -D / 2 + .05); } break; }
    case 'habillage': {
      const e = Math.min(.018, D / 2); if (s === 'tasseaux') { B(W, H, e, 0, 0, -D / 2 + e / 2, noir); const k = Math.min(140, Math.max(1, Math.round(W / .045))), p = W / k; for (let i = 0; i < k; i++) B(p * .62, H, D - e, -W / 2 + p * (i + .5), 0, e / 2, M, plan && i % 2 === 0); break; }
      if (s === 'relief') { panneau(W, H, D * .5, 0, 0, 0, 'relief'); break; }
      const p = W / n; for (let i = 0; i < n; i++) panneau(p - .003, H, D, -W / 2 + p * (i + .5), 0, D / 2, s); break; }
    case 'claustra': {
      const c = Math.min(.05, H / 10); B(W, c, D, 0, 0, 0); B(W, c, D, 0, H - c, 0); const h = H - 2 * c, lames = (x0, l) => { const k = Math.max(2, Math.round(l / .1)); for (let i = 0; i < k; i++) B(.03, h, D * .9, x0 + l * (i + .5) / k, c, 0); };
      if (s === 'mouchara') { for (const q of [-1, 1]) B(c, h, D, q * (W - c) / 2, c, 0); const k = Math.max(1, Math.round((W - 2 * c) / .6)), p = (W - 2 * c) / k; for (let i = 0; i < k; i++) panneau(p, h, D * .5, -W / 2 + c + p * (i + .5), c, D * .25, 'mouchara', o.c, true); }
      else if (s === 'etageres') { const l = W * .68; lames(W / 2 - W * .3, W * .3); for (const q of [0, 1]) B(.03, h, D, -W / 2 + .015 + q * (l - .03), c, 0); const r = Math.max(2, Math.round(h / .42)), a = h / r; for (let i = 0; i < r; i++) { const y = c + i * a, m = -W / 2 + l * (i % 2 ? .38 : .62); if (i) B(l, .03, D, -W / 2 + l / 2, y - .015, 0); B(.03, a, D, m, y, 0); if (i % 3 !== 2) { const g0 = i % 2 ? m : -W / 2, g1 = i % 2 ? -W / 2 + l : m; B(g1 - g0 - .03, a - .03, .02, (g0 + g1) / 2, y + .015, 0, fonce); } } }
      else lames(-W / 2, W); break; }
    case 'tv': {
      const mur = s === 'mur' && H > 1.2, hb = mur ? .4 : H, y = mur ? .25 : 0; if (mur) { const a = W * .5; panneau(a, H, .02, 0, 0, -D / 2 + .02); for (const q of [-1, 1]) for (let i = 0, k = Math.max(2, Math.round(W * .25 / .045)); i < k; i++) B(.027, H, .04, q * (a / 2 + W * .25 * (i + .5) / k), 0, -D / 2 + .02, fonce, false); const l = Math.min(1.45, W * .62); B(l, l * .5625, .04, 0, Math.min(1, H * .42), -D / 2 + .05, noir); B(W, .01, .02, 0, y + hb + .002, -D / 2 + .05, lum, false); }
      B(W, hb, D - f, 0, y, -f / 2, fonce); const p = W / n; for (let i = 0; i < n; i++) { const x = -W / 2 + p * (i + .5); panneau(p - jeu, hb - .02, f, x, y + .01, D / 2); B(p * .35, .01, .016, x, y + hb * .78, D / 2 + .006, noir, false); } break; }
    case 'biblio':
      for (const q of [-1, 1]) B(ep, H, D, q * (W - ep) / 2, 0, 0); B(W, H, .008, 0, 0, -D / 2 + .004, fonce); for (let i = 0; i <= n; i++) B(W - 2 * ep, ep, D, 0, i * (H - ep) / n, 0); break;
    case 'lit': {
      const b = H * .28, m = H * .24, t = Math.min(.06, D / 6), l = W > 1.2 ? 2 : 1; B(W, H, t, 0, 0, -D / 2 + t / 2); B(W, b, D - t, 0, 0, t / 2); B(W - .04, m, D - t - .04, 0, b, t / 2, clair); for (let i = 0; i < l; i++) B(W / l - .14, H * .1, Math.min(.4, D / 4), -W / 2 + W / l * (i + .5), b + m, -D / 2 + t + .25, mat('#FFFFFF')); break; }
    case 'canape': {
      const a = Math.min(.2, W / 6), r = Math.min(.22, D / 3), l = Math.max(1, Math.round((W - 2 * a) / .75)), p = (W - 2 * a) / l; B(W, H * .3, D, 0, .05, 0, fonce); B(W, H - .05, r, 0, .05, -D / 2 + r / 2); for (const q of [-1, 1]) B(a, H * .7, D, q * (W / 2 - a / 2), .05, 0); for (let i = 0; i < l; i++) B(p - .01, H * .2, D - r, -W / 2 + a + p * (i + .5), .05 + H * .3, r / 2); break; }
    case 'frigo': B(W, H, D - .03, 0, 0, -.015, fonce); B(W, H * .3 - jeu, .03, 0, 0, D / 2 - .015); B(W, H * .7, .03, 0, H * .3, D / 2 - .015); B(.02, H * .35, .03, -W / 2 + .06, H * .36, D / 2 + .015, metal, false); break;
    case 'lavelinge': { B(W, H, D, 0, 0, 0); const r = Math.min(W, H) * .3; for (const [q, m, e] of [[1, metal, .02], [.78, noir, .024]]) { const c = Cyl(r * q, e, 0, 0, 0, m); c.rotation.x = PI / 2; c.position.set(0, H * .45, D / 2 + .006); } B(W - .06, H * .1, .006, 0, H * .86, D / 2 + .003, fonce, false); break; }
    default: B(W, H, D, 0, 0, 0);
  }
  return racine;
}
