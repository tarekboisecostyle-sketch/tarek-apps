import * as T from './three.min.js';
import { TYPES, COULEURS, LIMITES, MODELES, emprises, construire, alleger } from './meubles.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...enf) => { const n = Object.assign(document.createElement(tag), props); n.append(...enf); return n; };
const borne = (v, [a, b]) => Math.min(b, Math.max(a, v));
const cm = m => (Math.round(m * 1000) / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' cm';
const uid = () => Math.random().toString(36).slice(2, 9);
const V = (x, y, z) => new T.Vector3(x, y, z);
const HAUT = V(0, 1, 0);

/* ---------- Données (gardées dans le téléphone) ---------- */
const CLE = 'meuble-ar-v1';
const vide = (nom = 'Mon projet') => ({ id: uid(), nom, items: [], mesures: [] });

// Tout ce qui vient du stockage ou d'un lien reçu passe par ici.
function nettoyer(p) {
  const num = (v, d) => Number.isFinite(+v) ? +v : d, pos = v => borne(num(v, 0), [-100, 100]);
  const items = (Array.isArray(p?.items) ? p.items : []).slice(0, 200).filter(o => o && (Object.hasOwn(TYPES, o.type) || o.type === 'glb')).map(o => {
    const b = TYPES[o.type] || { w: 100, d: 100, h: 100, c: 'blanc' };
    const r = { id: uid(), type: o.type, c: Object.hasOwn(COULEURS, o.c) ? o.c : b.c, t: o.t ? 1 : 0, x: pos(o.x), z: pos(o.z), r: num(o.r, 0) };
    for (const k of ['w', 'd', 'h']) r[k] = borne(num(o[k], b[k]), LIMITES[k]);
    r.e = borne(num(o.e, b.e || 0), LIMITES.e);
    r.n = Math.round(borne(num(o.n, b.n || 1), LIMITES.n));
    if (b.styles) r.s = Object.hasOwn(b.styles, o.s) ? o.s : Object.keys(b.styles)[0];
    if (b.c2) r.c2 = Object.hasOwn(COULEURS, o.c2) ? o.c2 : b.c2;
    if (o.type === 'glb') { r.glb = String(o.glb || ''); r.nom = String(o.nom || 'Modèle 3D').slice(0, 60); }
    return r;
  });
  const pt = a => Array.isArray(a) && a.length === 3 ? a.map(pos) : null;
  const mesures = (Array.isArray(p?.mesures) ? p.mesures : []).slice(0, 200).map(m => ({ k: m?.k === 'H' ? 'H' : 'L', a: pt(m?.a), b: pt(m?.b) })).filter(m => m.a && m.b);
  return { id: typeof p?.id === 'string' ? p.id : uid(), nom: String(p?.nom || 'Projet').slice(0, 60), items, mesures };
}
let base = { actif: null, projets: [] };
try { const b = JSON.parse(localStorage.getItem(CLE)); if (b?.projets) base = { actif: b.actif, projets: b.projets.map(nettoyer) }; } catch { /* stockage vide ou illisible */ }
if (!base.projets.length) base.projets.push(vide());
let P = base.projets.find(p => p.id === base.actif) || base.projets[0];

let histo = [];
const memoriser = () => { histo.push(JSON.stringify([P.items, P.mesures])); if (histo.length > 40) histo.shift(); majHaut(); };
let averti = false;
function sauver() {
  base.actif = P.id;
  try { localStorage.setItem(CLE, JSON.stringify(base)); }
  catch { if (!averti) { averti = true; dire('Enregistrement impossible : mémoire du navigateur pleine ou bloquée.', 1); } }
}

/* ---------- Fichiers 3D importés (IndexedDB) ---------- */
const bdd = () => new Promise((ok, ko) => { const r = indexedDB.open('meuble-ar', 1); r.onupgradeneeded = () => r.result.createObjectStore('glb'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
async function glbStock(mode, f) { const d = await bdd(); return new Promise((ok, ko) => { const t = d.transaction('glb', mode), r = f(t.objectStore('glb')); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = () => { d.close(); ko(t.error); }; }); }
const cacheGlb = new Map();
function chargerGlb(id) {
  if (!cacheGlb.has(id)) cacheGlb.set(id, (async () => {
    const buf = await glbStock('readonly', s => s.get(id)); if (!buf) throw new Error('fichier absent');
    return lireGlb(buf);
  })());
  return cacheGlb.get(id);
}
async function lireGlb(buf) {
  const s = (await new T.GLTFLoader().parseAsync(buf, '')).scene; s.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(s), t = b.getSize(V()), c = b.getCenter(V());
  if (b.isEmpty()) throw new Error('modèle vide');
  s.position.sub(V(c.x, b.min.y, c.z));
  return { scene: s, taille: t };
}

/* ---------- Scène ---------- */
const rendu = new T.WebGLRenderer({ canvas: $('vue'), antialias: true, alpha: true });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
rendu.xr.enabled = true; rendu.xr.setReferenceSpaceType('local');
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(50, 1, .05, 100); camera.position.set(2.6, 2.4, 4.2);
const camAR = new T.PerspectiveCamera(60, 1, .05, 60);
const soleil = new T.DirectionalLight('#fff', 1.9); soleil.position.set(2, 5, 4);
scene.add(new T.HemisphereLight('#ffffff', '#9a9488', 2), soleil);
const grille = new T.GridHelper(12, 12, '#7d8d83', '#b9c4bb'); scene.add(grille);
let vue = 'rendu';                                        // rendu : matières | plan : formes légères et cotes (par défaut en caméra)
const racine = new T.Group(); scene.add(racine);           // tout le projet, déplacé d'un bloc en AR
const meubles = new T.Group(), cotesG = new T.Group(), autresG = new T.Group(), mesuresG = new T.Group(), viseeG = new T.Group();
racine.add(meubles, cotesG, autresG, mesuresG, viseeG);
const anneau = new T.Mesh(new T.RingGeometry(.07, .085, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#2ECC71', side: T.DoubleSide, depthTest: false }));
anneau.visible = false; scene.add(anneau);
const orbite = () => { const c = new T.OrbitControls(camera, $('touch')); c.target.set(0, .8, 0); c.maxPolarAngle = Math.PI / 2 - .02; c.minDistance = .6; c.maxDistance = 25; return c; };

const etiquettes = new Set();
function etiquette(txt, pos, fond = '#ffffff', encre = '#1d2621') {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = '700 52px system-ui,sans-serif';
  g.font = f; c.width = Math.ceil(g.measureText(txt).width) + 48; c.height = 80;
  g.font = f; g.fillStyle = fond; g.beginPath(); g.roundRect(0, 0, c.width, 80, 22); g.fill();
  g.fillStyle = encre; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, c.width / 2, 43);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false })); s.position.copy(pos); s.renderOrder = 10; s.userData.ratio = c.width / 80;
  etiquettes.add(s); return s;
}
// On ne libère pas les matériaux : leurs programmes graphiques sont partagés, les supprimer obligerait à les recompiler à chaque image
function vider(g) {
  g.traverse(n => { if (n === g) return; etiquettes.delete(n); if (!n.userData.partage) { n.geometry?.dispose?.(); if (n.isSprite) n.material.map?.dispose(); } });
  g.clear();
}
const tige = new T.CylinderGeometry(1, 1, 1, 6), pointe = new T.ConeGeometry(.4, 1, 10), bille = new T.SphereGeometry(.014, 12, 8), matsCote = new Map();
const matCote = c => { if (!matsCote.has(c)) matsCote.set(c, new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })); return matsCote.get(c); };
// Ligne de cote : trait avec une pointe à chaque bout et sa valeur au milieu
function cote(g, a, b, txt, couleur = '#ffffff', opts = {}) {
  const dir = b.clone().sub(a), L = dir.length(); if (L < .001) return;
  dir.divideScalar(L); const q = new T.Quaternion().setFromUnitVectors(HAUT, dir), m = matCote(couleur);
  const add = (geo, p, sx, sy, inv) => { const k = new T.Mesh(geo, m); k.userData.partage = true; k.scale.set(sx, sy, sx); k.position.copy(p); k.quaternion.copy(q); if (inv) k.rotateX(Math.PI); k.renderOrder = 9; g.add(k); };
  add(tige, a.clone().add(b).multiplyScalar(.5), .004, L);
  const h = Math.min(.045, L / 3);
  add(pointe, b.clone().addScaledVector(dir, -h / 2), h, h); add(pointe, a.clone().addScaledVector(dir, h / 2), h, h, true);
  if (txt) g.add(etiquette(txt, a.clone().lerp(b, .5), opts.fond, opts.encre));
}

/* ---------- Meubles ---------- */
let choisi = null, suit = null, pts = null; // pts : coins déjà pointés quand le modèle se règle sur l'ouverture réelle
// suit : id du meuble accroché au viseur
const objets = new Map();
const item = id => P.items.find(o => o.id === id);
const nomDe = o => { const t = TYPES[o.type]; return !t ? o.nom : t.styles?.[o.s] ? `${t.nom} · ${t.styles[o.s]}` : t.nom; };
function placer(o, auto) { if (!auto) liberer(o.id); const g = objets.get(o.id); if (g) { g.position.set(o.x, o.e / 100, o.z); g.rotation.y = o.r; } }
function refaire(o) {
  const old = objets.get(o.id); if (old) { vider(old); old.removeFromParent(); }
  const g = new T.Group(); g.userData.id = o.id; objets.set(o.id, g); meubles.add(g);
  const mettre = m => g.add(vue === 'plan' ? alleger(m, enAR() ? '#ffffff' : '#4A4499') : m);
  if (o.type !== 'glb') mettre(construire(o, vue === 'plan'));
  else chargerGlb(o.glb).then(({ scene: s, taille: t }) => {
    if (objets.get(o.id) !== g) return;
    const k = s.clone(true), w = new T.Group(); k.traverse(n => n.userData.partage = true);
    w.add(k); w.scale.set(o.w / 100 / (t.x || 1), o.h / 100 / (t.y || 1), o.d / 100 / (t.z || 1)); mettre(w);
  }).catch(() => { if (objets.get(o.id) === g) { mettre(construire({ ...o, type: 'bloc', t: 1 })); dire(`Le fichier 3D « ${o.nom} » n'est pas dans ce téléphone : affiché comme un bloc.`, 1); } });
  if (!o.e && vue !== 'plan') { // ombre au sol
    for (const [x, z, w, d] of emprises(o)) { const s = new T.Mesh(new T.PlaneGeometry(w + .04, d + .04).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .22, depthWrite: false })); s.position.set(x, .002, z); g.add(s); }
  }
  placer(o);
}
function toutRefaire() {
  for (const g of objets.values()) { vider(g); g.removeFromParent(); } objets.clear();
  P.items.forEach(refaire); if (!item(choisi)) choisi = null; dessinerMesures(); dessinerCotes(); majUI();
}
const coins = (o, m = 0) => { const c = Math.cos(o.r), s = Math.sin(o.r), w = o.w / 200 + m, d = o.d / 200 + m; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [o.x + x * c + z * s, o.z - x * s + z * c]); };
const rects = o => { const c = Math.cos(o.r), s = Math.sin(o.r); return emprises(o).map(([x0, z0, w, d]) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => { const x = x0 + a / 2, z = z0 + b / 2; return [o.x + x * c + z * s, o.z - x * s + z * c]; })); };
const memeHauteur = (a, b) => a.e < b.e + b.h && b.e < a.e + a.h;
// Pénétration de deux rectangles tournés (axes séparateurs) ; <= 0 = séparés
function recouvre(A, B) {
  let min = Infinity;
  for (const Q of [A, B]) for (let i = 0; i < 2; i++) {
    let x = Q[i + 1][0] - Q[i][0], z = Q[i + 1][1] - Q[i][1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    const pr = R => { const v = R.map(p => p[0] * x + p[1] * z); return [Math.min(...v), Math.max(...v)]; }, [a, b] = pr(A), [c, d] = pr(B);
    min = Math.min(min, Math.min(b, d) - Math.max(a, c));
  }
  return min;
}
function ecart(A, B) {
  let best = { d: Infinity };
  const test = (S, R, inv) => S.forEach(p => R.forEach((a, i) => {
    const b = R[(i + 1) % 4], x = b[0] - a[0], z = b[1] - a[1], t = borne(((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1), [0, 1]);
    const q = [a[0] + x * t, a[1] + z * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best.d) best = inv ? { d, p: q, q: p } : { d, p, q };
  }));
  test(A, B); test(B, A, 1); return best;
}
const paires = (a, b) => rects(a).flatMap(A => rects(b).map(B => [A, B]));
const choque = (a, b) => Math.max(...paires(a, b).map(([A, B]) => recouvre(A, B)));
const passage = (a, b) => paires(a, b).map(([A, B]) => ecart(A, B)).reduce((m, e) => e.d < m.d ? e : m);
function cotesDe(G, o, k, st) {
  const c = Math.cos(o.r), s = Math.sin(o.r), y0 = o.e / 100, W = o.w / 200, D = o.d / 200, H = o.h / 100;
  const L = (x, y, z) => V(o.x + x * c + z * s, y0 + y, o.z - x * s + z * c);
  cote(G, L(-W, .01, D + .08), L(W, .01, D + .08), cm(o.w / 100), k, st);
  cote(G, L(W + .08, .01, -D), L(W + .08, .01, D), cm(o.d / 100), k, st);
  cote(G, L(-W - .04, 0, D + .02), L(-W - .04, H, D + .02), cm(o.h / 100), k, st);
}
// complet = false pendant un glissement : on ne redessine que le meuble tenu
function dessinerCotes(complet = true) {
  if (complet) { vider(autresG); if (vue === 'plan' && (!enAR() || cale)) P.items.forEach(o => { if (o.id !== choisi && !suit) cotesDe(autresG, o, enAR() ? '#ffffff' : '#4A4499', {}); }); }
  vider(cotesG); const o = item(choisi); if (!o || pts) return; const y0 = o.e / 100;
  cotesDe(cotesG, o, '#E0A93F', { fond: '#2F4A3C', encre: '#fff' });
  // passages libres vers les deux meubles les plus proches
  const voisins = P.items.filter(x => x.id !== o.id && memeHauteur(o, x)).map(x => [x, choque(o, x)]);
  const choc = voisins.find(([, q]) => q > .01);
  voisins.filter(([, q]) => q <= 0).map(([x]) => passage(o, x)).filter(e => e.d > .005 && e.d < 4).sort((a, b) => a.d - b.d).slice(0, 2)
    .forEach(e => cote(cotesG, V(e.p[0], y0 + .02, e.p[1]), V(e.q[0], y0 + .02, e.q[1]), cm(e.d), '#ffffff'));
  if (choc) dire(`« ${nomDe(o)} » entre dans « ${nomDe(choc[0])} ».`, 1); else if ($('info').dataset.choc) dire('');
  $('info').dataset.choc = choc ? 1 : '';
}
function changerVue(v) { vue = v; toutRefaire(); }
function choisir(id) { choisi = id; if (id) $('catalogue').hidden = true; dessinerCotes(); majUI(); }

// Aimant : colle un meuble à son voisin (même direction) à moins de 6 cm
function aimanter(o) {
  const S = .06;
  for (const v of P.items) {
    if (v.id === o.id || !memeHauteur(o, v) && Math.abs(v.w - o.w) > 400) continue;
    const q = (o.r - v.r) / (Math.PI / 2), k = Math.round(q); if (Math.abs(q - k) > .03) continue;
    const c = Math.cos(v.r), s = Math.sin(v.r), dx = o.x - v.x, dz = o.z - v.z; let x = dx * c - dz * s, z = dx * s + dz * c;
    const ow = (k % 2 ? o.d : o.w) / 200, od = (k % 2 ? o.w : o.d) / 200, vw = v.w / 200, vd = v.d / 200;
    if (Math.abs(x) > vw + ow + S || Math.abs(z) > vd + od + S) continue;
    const tirer = (val, cibles) => { const t = cibles.reduce((a, b) => Math.abs(b - val) < Math.abs(a - val) ? b : a); return Math.abs(t - val) < S ? t : val; };
    x = tirer(x, [-vw - ow, vw + ow, -vw + ow, vw - ow]); z = tirer(z, [-vd - od, vd + od, -vd + od, vd - od]);
    o.r = v.r + k * Math.PI / 2; o.x = v.x + x * c + z * s; o.z = v.z - x * s + z * c; return;
  }
}

/* ---------- AR ---------- */
let session = null, source = null, touche = null, cale = false, ancre = null, decal = null, vis = null;
let sourcePts = null, tropHaut = 0, traces = [], roulis = 0, aCaler = false, perdu = false, mode = 'libre', sorte = 'L', debut = null;   // mode : libre | mesure
const M4 = new T.Matrix4(), M5 = new T.Matrix4(), camPos = V(), camDir = V();
const enAR = () => !!session;
const vueAR = () => rendu.xr.getCamera().cameras[0] || rendu.xr.getCamera();

/* Chaque meuble posé a sa propre ancre dans la pièce : il reste à sa place même si le repère général bouge. */
const ancres = new Map(), attente = new Map();
function liberer(id) { ancres.get(id)?.a.delete?.(); ancres.delete(id); if (enAR() && cale) attente.set(id, performance.now() + 350); }
function oublierAncres() { for (const x of ancres.values()) x.a.delete?.(); ancres.clear(); attente.clear(); }
function tenirMeubles(frame, ref) {
  if (!frame.createAnchor) return; const inv = racine.matrixWorld.clone().invert(), base = lacet(racine.matrixWorld); let bouge = false;
  for (const [id, t] of attente) {
    const o = item(id); if (!o) { attente.delete(id); continue; } if (id === suit || glisse?.id === id || performance.now() < t) continue;
    attente.delete(id); const p = racine.localToWorld(V(o.x, 0, o.z)), q = new T.Quaternion().setFromAxisAngle(HAUT, base + o.r), jeton = {}; ancres.set(id, { a: jeton });
    frame.createAnchor(new XRRigidTransform({ x: p.x, y: p.y, z: p.z }, { x: q.x, y: q.y, z: q.z, w: q.w }), ref)
      .then(a => { if (session && ancres.get(id)?.a === jeton) ancres.set(id, { a }); else a.delete(); }).catch(() => {});
  }
  for (const [id, { a }] of ancres) {
    if (!a.anchorSpace || !frame.trackedAnchors?.has(a)) continue; const o = item(id), p = o && frame.getPose(a.anchorSpace, ref); if (!p) continue;
    const m = new T.Matrix4().fromArray(p.transform.matrix), l = V().setFromMatrixPosition(m).applyMatrix4(inv), dr = lacet(m) - base - o.r, d = Math.hypot(l.x - o.x, l.z - o.z);
    if (d > .004 || Math.abs(Math.sin(dr)) > .006) { o.x = l.x; o.z = l.z; o.r += Math.atan2(Math.sin(dr), Math.cos(dr)); placer(o, true); bouge = true; }
  }
  if (bouge) dessinerCotes();
}

async function lancerAR() {
  if (!navigator.xr || !await navigator.xr.isSessionSupported('immersive-ar').catch(() => false)) return aideAR();
  let s;
  try {
    s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['anchors', 'light-estimation'], domOverlay: { root: $('ui') } });
  } catch (e) { return dire(e.name === 'NotAllowedError' ? 'Caméra refusée. Autorisez la caméra et la réalité augmentée pour ce site, puis réessayez.' : 'La caméra AR n’a pas démarré. Mettez à jour « Services Google Play pour la RA », puis réessayez.', 1); }
  try { // points détectés hors des plans : servent seulement à avertir qu'on vise le mur et pas le sol
    session = s; s.addEventListener('end', finAR);
    await rendu.xr.setSession(s);
    const oeilRef = await s.requestReferenceSpace('viewer'); source = await s.requestHitTestSource({ space: oeilRef });
    s.requestHitTestSource({ space: oeilRef, entityTypes: ['point'] }).then(x => { if (session === s) sourcePts = x; }).catch(() => {});
  } catch { s.end().catch(() => {}); return dire('Le téléphone n’arrive pas à détecter les surfaces.', 1); }
  controles.enabled = false; grille.visible = false; cale = false; ancre = decal = null; choisi = null; $('catalogue').hidden = true;
  $('ui').classList.add('enAR'); racine.visible = false; plier(true); changerVue('plan');
}
function finAR() {
  source?.cancel?.(); sourcePts?.cancel?.(); sourcePts = null; tropHaut = 0; traces = []; session = source = touche = ancre = decal = vis = debut = null; cale = false; mode = 'libre';
  oublierAncres(); perdu = false; if (suit) { suit = pts = null; annuler(); }
  racine.position.set(0, 0, 0); racine.rotation.set(0, 0, 0); racine.visible = true; grille.visible = true; anneau.visible = false;
  vider(viseeG); $('lecture').textContent = ''; $('ui').classList.remove('enAR'); controles.enabled = true; dire(''); taille(); plier(true); changerVue('rendu'); cadrer(); sauver();
}
const lacet = m => { const e = m.elements; return Math.atan2(e[8], e[10]); };
function suivreAncre(frame, ref) {
  if (!ancre || !frame.trackedAnchors?.has(ancre)) return;
  const p = frame.getPose(ancre.anchorSpace, ref); if (!p) return;
  M4.fromArray(p.transform.matrix);
  if (!decal) decal = M4.clone().invert().multiply(new T.Matrix4().compose(racine.position, racine.quaternion, V(1, 1, 1)));
  M4.multiply(decal); racine.position.setFromMatrixPosition(M4); racine.rotation.set(0, lacet(M4), 0); // le sol reste horizontal
}
function imageAR(frame) {
  const ref = rendu.xr.getReferenceSpace(), pv = frame.getViewerPose(ref); if (!pv) { vis = null; $('viseur').className = 'ar'; return; }
  M4.fromArray(pv.transform.matrix); M5.copy(M4); camPos.setFromMatrixPosition(M4); camDir.set(0, 0, -1).transformDirection(M4);
  const r = source && frame.getHitTestResults(source)[0], pose = r?.getPose(ref); touche = null;
  if (pose) { const m = new T.Matrix4().fromArray(pose.transform.matrix); touche = { r, p: V().setFromMatrixPosition(m), n: V(0, 1, 0).transformDirection(m) }; }
  if (aCaler && pose) { // une ancre ne se demande que pendant une image de la caméra
    aCaler = false; r.createAnchor?.().then(a => { if (cale && session) ancre = a; else a.delete(); }).catch(() => {});
  }
  if (!cale) {
    const ok = touche && touche.n.y > .8; $('viseur').className = ok ? 'ar ok' : 'ar'; anneau.visible = !!ok;
    if (ok) { anneau.position.copy(touche.p); racine.position.copy(touche.p); racine.rotation.set(0, Math.atan2(camPos.x - touche.p.x, camPos.z - touche.p.z), 0); }
    racine.visible = !!ok && P.items.length > 0; const b = $('barre').querySelector('.fort'); if (b) b.disabled = !ok; return;
  }
  suivreAncre(frame, ref);
  if (touche && touche.n.y > .95) { // le téléphone connaît le sol de mieux en mieux : on suit son niveau (jamais plus de 6 cm, pour ignorer tapis et marches)
    const dy = touche.p.y - racine.position.y; if (Math.abs(dy) > .002 && Math.abs(dy) < .06) { racine.position.y += dy * .2; decal = null; } }
  if (Math.hypot(M5.elements[1], M5.elements[5]) > .5) roulis = Math.round(Math.atan2(-M5.elements[1], M5.elements[5]) / (Math.PI / 2)) * Math.PI / 2;
  $('lecture').style.rotate = -roulis + 'rad';
  racine.updateMatrixWorld(true); surveillerVisee(frame, ref); tenirMeubles(frame, ref);
  if (perdu !== pv.emulatedPosition) { perdu = pv.emulatedPosition; dire(''); }
  vis = viser(); $('viseur').className = vis ? 'ar ok' : 'ar'; anneau.visible = !!vis && (mode === 'mesure' || !!suit);
  if (vis) { anneau.position.copy(racine.localToWorld(vis.p.clone())); anneau.quaternion.setFromUnitVectors(HAUT, vis.n.clone().applyQuaternion(racine.quaternion)); }
  if (suit && pts) ajusterAuxPoints(item(suit)); else if (suit && vis) suivreViseur(item(suit));
  if (mode === 'mesure' && vis) tracer(sorte === 'H' && debut ? null : vis.p);
  if (mode === 'mesure') apercuMesure();
}
// Point visé dans le repère du projet : mur détecté, sinon surface détectée, sinon le sol calé
function viser() {
  const inv = racine.quaternion.clone().invert(), o = racine.worldToLocal(camPos.clone()), d = camDir.clone().applyQuaternion(inv);
  if (touche) {
    const p = racine.worldToLocal(touche.p.clone()), n = touche.n.clone().applyQuaternion(inv);
    if (Math.abs(n.y) < .35) return { p, n: n.setY(0).normalize(), mur: true };
    if (p.y > .08) return { p, n: HAUT.clone() };
  }
  if (d.y < -.05) { const t = -o.y / d.y; if (t > 0 && t < 15) return { p: o.addScaledVector(d, t), n: HAUT.clone() }; }
  return null;
}
// Le regard dans le repère du projet
const regard = () => ({ o: racine.worldToLocal(camPos.clone()), d: camDir.clone().applyQuaternion(racine.quaternion.clone().invert()) });
function auSol() {
  if (touche) { const p = racine.worldToLocal(touche.p.clone()), n = touche.n.clone().applyQuaternion(racine.quaternion.clone().invert()); if (Math.abs(n.y) < .35) return p.setY(0); } // mur détecté : son pied
  const { o, d } = regard(); if (d.y > -.04) return null; const t = -o.y / d.y; return t > 0 && t < 12 ? o.addScaledVector(d, t).setY(0) : null;
}
// Si quelque chose se trouve nettement devant le point calculé au sol, on vise le mur : le point partirait derrière lui
function surveillerVisee(frame, ref) {
  let haut = false; const q = sourcePts && frame.getHitTestResults(sourcePts)[0]?.getPose(ref)?.transform.position;
  if (q && !(touche && Math.abs(touche.n.y) < .35)) { const p = racine.worldToLocal(V(q.x, q.y, q.z)), { o, d } = regard(), t = d.y < -.04 ? -o.y / d.y : 99; haut = p.y > .06 && t - p.distanceTo(o) > .15; }
  const avant = tropHaut > 8; tropHaut = Math.max(0, Math.min(14, tropHaut + (haut ? 1 : -1))); if (avant !== tropHaut > 8) dire('');
}
// Toucher l'écran fait bouger le téléphone : on prend le point visé juste avant le toucher
function tracer(p) { if (!p) return; const t = performance.now(); traces.push({ t, p: p.clone() }); while (traces.length && t - traces[0].t > 450) traces.shift(); }
function stable(p) {
  const t = performance.now(), l = traces.filter(x => t - x.t > 90); if (!p || l.length < 4) return p;
  const m = l.reduce((s, x) => s.add(x.p), V()).divideScalar(l.length); return m.distanceTo(p) < .06 ? m : p;
}
// Modèle réglé sur trois points réels : pied gauche, pied droit, haut
let derniereForme = 0;
function hautVise(a, b) {
  const { o, d } = regard(), n = V(-(b.z - a.z), 0, b.x - a.x).normalize(), k = d.dot(n); if (Math.abs(k) < .08) return null;
  const t = a.clone().sub(o).dot(n) / k, y = o.y + d.y * t; return t > 0 && y > .2 && y < 6 ? y : null;
}
function regler(o, a, b, h) {
  const L = Math.hypot(b.x - a.x, b.z - a.z); if (L < .1) return false; const n = V(-(b.z - a.z) / L, 0, (b.x - a.x) / L), { o: c } = regard(); if (c.sub(a).dot(n) < 0) n.negate();
  const w = Math.round(L * 1000) / 10, hh = h ? Math.round(h * 1000) / 10 : o.h, t = TYPES[o.type], porte = o.type === 'porte';
  const change = Math.abs(w - o.w) > .4 || Math.abs(hh - o.h) > .4; if (change && performance.now() - derniereForme > 70 || !$('lecture').textContent) {
    if (t.n) o.n = borne(Math.round(t.n * w / t.w) || 1, LIMITES.n); o.w = borne(w, LIMITES.w); o.h = borne(hh, LIMITES.h); derniereForme = performance.now(); refaire(o); }
  const r = porte ? .01 - o.d / 200 : o.d / 200; // porte : dans l'épaisseur du mur ; le reste : dos contre le mur
  o.r = Math.atan2(n.x, n.z); o.x = (a.x + b.x) / 2 + n.x * r; o.z = (a.z + b.z) / 2 + n.z * r; placer(o); return true;
}
function ajusterAuxPoints(o) {
  const p = auSol(), g = () => objets.get(o.id); vider(viseeG); const croix = q => { const k = new T.Mesh(bille, matCote('#2ECC71')); k.userData.partage = true; k.position.copy(q); viseeG.add(k); };
  let lu = '';
  if (pts.length < 2) { tracer(p); $('viseur').className = p ? 'ar ok' : 'ar'; anneau.visible = !!p; if (p) { anneau.position.copy(racine.localToWorld(p.clone())); anneau.quaternion.identity(); } } else anneau.visible = false;
  if (pts.length === 1 && p && regler(o, pts[0], p)) lu = cm(o.w / 100);
  if (pts.length === 2) { const y = hautVise(...pts); $('viseur').className = y ? 'ar ok' : 'ar'; if (y) { tracer(V(0, y, 0)); regler(o, ...pts, y); lu = cm(o.h / 100); } }
  g().visible = pts.length > 0 && (pts.length === 2 || !!lu); pts.forEach(croix); $('lecture').textContent = lu;
}
function poserPoint() {
  const o = item(suit);
  if (pts.length < 2) { const p = stable(auSol()); if (!p) return dire('Visez le sol, au pied du mur.', 1); if (pts.length && p.distanceTo(pts[0]) < .1) return dire('Les deux coins sont trop proches.', 1); pts.push(p); traces = []; return majUI(); }
  const y = hautVise(...pts); if (!y) return dire('Visez le haut, entre les deux coins.', 1); finirPoints(stable(V(0, y, 0)).y);
}
function finirPoints(h) {
  const o = item(suit), [a, b] = pts; $('lecture').textContent = ''; derniereForme = 0; regler(o, a, b, h); objets.get(o.id).visible = true; suit = pts = null; traces = []; anneau.visible = false; vider(viseeG); liberer(o.id); choisir(o.id); sauver();
}
let tailleDepart = '{}', hauteurDepart = 215;
function commencerPoints(id) { const { w, h, n } = item(id); tailleDepart = JSON.stringify({ w, h, n }); hauteurDepart = h; suit = id; pts = []; traces = []; objets.get(id).visible = false; $('lecture').textContent = ''; choisir(id); }
function arreterSuivi() { suit = pts = null; traces = []; vider(viseeG); $('lecture').textContent = ''; anneau.visible = false; annuler(); }
function suivreViseur(o) {
  if (vis.mur) { o.r = Math.atan2(vis.n.x, vis.n.z); o.x = vis.p.x + vis.n.x * o.d / 200; o.z = vis.p.z + vis.n.z * o.d / 200; }
  else { o.x = vis.p.x; o.z = vis.p.z; aimanter(o); }
  placer(o); dessinerCotes(false);
}
function caler() {
  if (!touche || touche.n.y <= .8) return;
  racine.position.copy(touche.p); racine.visible = true; cale = true; anneau.visible = false; ancre = decal = null; P.items.forEach(o => liberer(o.id)); dessinerCotes();
  aCaler = true; majUI();
}

/* ---------- Mesures ---------- */
// Hauteur : point de la verticale (au-dessus du départ) le plus proche du regard, sans avoir besoin de détecter le mur
function hauteurVisee(a) {
  const o = racine.worldToLocal(camPos.clone()), d = camDir.clone().applyQuaternion(racine.quaternion.clone().invert());
  const h = Math.hypot(d.x, d.z); if (h < .15) return null;
  const t = ((a.x - o.x) * d.x + (a.z - o.z) * d.z) / (h * h); return t > 0 ? V(a.x, Math.max(a.y, o.y + d.y * t), a.z) : null;
}
const boutMesure = () => !debut ? null : sorte === 'H' ? hauteurVisee(debut) : vis?.p.clone() || null;
function apercuMesure() {
  vider(viseeG); const b = boutMesure(); $('lecture').textContent = '';
  if (debut && b) { cote(viseeG, debut, b, '', '#2ECC71'); $('lecture').textContent = cm(debut.distanceTo(b)); }
  if (sorte === 'H' && debut) { anneau.visible = false; $('viseur').className = b ? 'ar ok' : 'ar'; }
}
function pointer() {
  if (!debut) { if (!vis) return dire('Visez le sol ou un mur, puis touchez « Point ».'); debut = stable(vis.p.clone()).clone(); traces = []; if (sorte === 'H') debut.y = Math.max(0, debut.y); return majUI(); }
  let b = boutMesure(); if (b && sorte === 'L') b = stable(b); traces = []; if (!b || b.distanceTo(debut) < .005) return;
  memoriser(); P.mesures.push({ k: sorte, a: debut.toArray(), b: b.toArray() }); debut = null; vider(viseeG); $('lecture').textContent = '';
  dessinerMesures(); sauver(); majUI();
}
const longueur = m => V(...m.a).distanceTo(V(...m.b));
function dessinerMesures() { vider(mesuresG); P.mesures.forEach(m => cote(mesuresG, V(...m.a), V(...m.b), cm(longueur(m)), '#ffffff')); }
const derniere = k => P.mesures.findLast(m => m.k === k);
// Modèle à la largeur mesurée, dos posé sur la ligne mesurée, façade vers la personne
let gabarit = null;
function surMesure() {
  const m = derniere('L'), a = V(...m.a), b = V(...m.b), w = Math.hypot(b.x - a.x, b.z - a.z), h = derniere('H');
  if (w < .05) return dire('Mesurez une largeur horizontale d’abord.', 1);
  const n = V(-(b.z - a.z) / w, 0, (b.x - a.x) / w), mil = a.clone().lerp(b, .5); if (racine.worldToLocal(camPos.clone()).sub(mil).dot(n) < 0) n.negate();
  mode = 'libre'; ouvrirCatalogue({ w: Math.floor(w * 1000) / 10, h: h ? Math.floor(longueur(h) * 1000) / 10 : 0, n, mil });
}

/* ---------- Actions ---------- */
function creer(type, plus = {}) {
  memoriser(); const b = TYPES[type] || {};
  const o = { id: uid(), type, w: b.w, d: b.d, h: b.h, e: b.e || 0, n: b.n || 1, c: b.c, ...(b.styles && { s: Object.keys(b.styles)[0] }), ...(b.c2 && { c2: b.c2 }), t: 0, x: 0, z: 0, r: 0, ...plus };
  o.w = borne(o.w, LIMITES.w); o.h = borne(o.h, LIMITES.h); P.items.push(o); refaire(o); return o;
}
function ajouter(type, plus = {}, libre = false) {
  const G = gabarit; gabarit = null;
  if (G) { const t = TYPES[type], n = Math.max(1, Math.round((plus.n || t.n || 1) * G.w / (plus.w || t.w))); plus = { ...plus, w: G.w, ...(t.n && { n }), ...(G.h && t.mur !== undefined && { h: G.h }) }; }
  const o = creer(type, plus); $('catalogue').hidden = true; dire('');
  if (G) { o.r = Math.atan2(G.n.x, G.n.z); o.x = G.mil.x + G.n.x * o.d / 200; o.z = G.mil.z + G.n.z * o.d / 200; placer(o); choisir(o.id); return sauver(); }
  if (enAR()) { const c = racine.worldToLocal(camPos.clone()); o.r = vis ? Math.atan2(c.x - vis.p.x, c.z - vis.p.z) : 0; suit = o.id; }
  else { // à droite du dernier meuble au sol, sinon au centre
    const autres = P.items.filter(x => x !== o); for (let i = 0; i < 60 && autres.some(x => memeHauteur(o, x) && choque(o, x) > .001); i++) o.x += .1;
    if (autres.length) aimanter(o); placer(o); }
  if (enAR() && !libre && TYPES[type]?.mur !== undefined) return commencerPoints(o.id);
  choisir(o.id); if (!enAR()) { cadrer(); sauver(); }
}
function retirer(id) { const g = objets.get(id); if (g) { vider(g); g.removeFromParent(); objets.delete(id); } P.items = P.items.filter(o => o.id !== id); if (choisi === id) choisi = null; liberer(id); attente.delete(id); dessinerCotes(); }
function modifier(f, forme = true) { const o = item(choisi); if (!o) return; f(o); if (forme) refaire(o); else placer(o); dessinerCotes(); sauver(); }
function annuler() {
  if (debut) { debut = null; vider(viseeG); $('lecture').textContent = ''; return majUI(); }
  if (!histo.length) return; suit = null; oublierAncres(); [P.items, P.mesures] = JSON.parse(histo.pop()); toutRefaire(); sauver();
}
function cadrer() {
  if (!P.items.length && !P.mesures.length) { controles.target.set(0, .8, 0); camera.position.set(2.6, 2.4, 4.2); return controles.update(); }
  const b = new T.Box3(); P.items.forEach(o => coins(o).forEach(([x, z]) => { b.expandByPoint(V(x, o.e / 100, z)); b.expandByPoint(V(x, (o.e + o.h) / 100, z)); }));
  P.mesures.forEach(m => { b.expandByPoint(V(...m.a)); b.expandByPoint(V(...m.b)); });
  const c = b.getCenter(V()), r = b.getSize(V()).length() / 2 + .3, dir = camera.position.clone().sub(controles.target).normalize();
  const dist = r / Math.sin(camera.fov * Math.PI / 360) / Math.min(1, camera.aspect) * .95;
  c.y -= r * .25; controles.target.copy(c); camera.position.copy(c).addScaledVector(dir, borne(dist, [1, 24])); controles.update();
}

/* ---------- Doigts : toucher, glisser, tourner ---------- */
const doigts = new Map(), rayon = new T.Raycaster(); let glisse = null, angle = null;
function rayonEcran(e) {
  const k = enAR() ? vueAR() : camera, r = $('touch').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2;
  k.updateMatrixWorld?.(); const inv = k.projectionMatrix.clone().invert(), o = V().setFromMatrixPosition(k.matrixWorld);
  rayon.set(o, V(x, y, .5).applyMatrix4(inv).applyMatrix4(k.matrixWorld).sub(o).normalize()); return rayon;
}
function surPlan(e, y) { const r = rayonEcran(e).ray, p = r.intersectPlane(new T.Plane(HAUT, -(racine.position.y + y)), V()); return p && p.distanceTo(r.origin) < 30 ? racine.worldToLocal(p) : null; }
// Doigt entre les pieds d'une table ou dans une niche : on prend le volume entier du meuble
function dansVolume(e) {
  const r = rayonEcran(e).ray, l = new T.Raycaster().ray; let id = null, min = Infinity;
  for (const o of P.items) { const g = objets.get(o.id); g.updateWorldMatrix(true, false); l.copy(r).applyMatrix4(g.matrixWorld.clone().invert());
    for (const [x, z, w, d] of emprises(o)) { const p = l.intersectBox(new T.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, o.h / 100, z + d / 2)), V()), k = p ? p.distanceTo(l.origin) : Infinity; if (k < min) { min = k; id = o.id; } } }
  return id;
}
const t0 = $('touch');
t0.addEventListener('pointerdown', e => {
  doigts.set(e.pointerId, e); if (suit || mode === 'mesure' || enAR() && !cale) return;
  if (doigts.size === 2 && enAR() && choisi) { glisse = null; angle = null; memoriser(); return; }
  if (doigts.size > 1) return;
  let n = rayonEcran(e).intersectObjects(meubles.children, true).find(h => h.object.isMesh)?.object; while (n && !n.userData.id) n = n.parent;
  const id = n?.userData.id || dansVolume(e);
  if (id && enAR() && id !== choisi) { glisse = null; return choisir(id); }
  if (id) { const o = item(id), p = surPlan(e, o.e / 100); controles.enabled = false; t0.setPointerCapture(e.pointerId); glisse = { id, p, x: o.x, z: o.z, ex: e.clientX, ey: e.clientY, bouge: false }; if (id !== choisi) choisir(id); }
  else glisse = { fond: true, ex: e.clientX, ey: e.clientY };
});
t0.addEventListener('pointermove', e => {
  if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, e);
  if (doigts.size === 2 && enAR() && choisi && cale) {
    const [a, b] = [...doigts.values()], t = Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX);
    if (angle !== null) { let d = t - angle; d = Math.atan2(Math.sin(d), Math.cos(d)); modifier(o => o.r -= d, false); } angle = t; return;
  }
  if (!glisse || glisse.fond) return; if (!glisse.bouge) { if (Math.hypot(e.clientX - glisse.ex, e.clientY - glisse.ey) < 6) return; glisse.bouge = true; memoriser(); }
  const o = item(glisse.id), p = o && surPlan(e, o.e / 100); if (!p || !glisse.p) return;
  o.x = borne(glisse.x + p.x - glisse.p.x, [-50, 50]); o.z = borne(glisse.z + p.z - glisse.p.z, [-50, 50]); aimanter(o); placer(o); dessinerCotes(false);
});
const lache = e => {
  if (glisse?.fond && Math.hypot(e.clientX - glisse.ex, e.clientY - glisse.ey) < 6 && choisi && e.type === 'pointerup') choisir(null);
  doigts.delete(e.pointerId); angle = null; if (glisse?.bouge) { glisse = null; dessinerCotes(); sauver(); } glisse = null; if (!enAR()) controles.enabled = true;
};
t0.addEventListener('pointerup', lache); t0.addEventListener('pointercancel', lache);
const controles = orbite();                       // créé après nos écouteurs : un doigt sur un meuble le déplace, ailleurs tourne la vue

/* ---------- Interface ---------- */
let minuteur;
function dire(t, alerte) { clearTimeout(minuteur); const i = $('info'); i.textContent = t; i.classList.toggle('alerte', !!alerte); if (!t) i.textContent = conseil(); else if (alerte) minuteur = setTimeout(() => dire(''), 6000);
  if (!t && enAR() && cale && !suit && !perdu && mode === 'libre') minuteur = setTimeout(() => { i.textContent = ''; }, 4000); }
function conseil() {
  if (!enAR()) return P.items.length || P.mesures.length ? '' : 'Ajoutez un modèle, ou ouvrez la caméra pour mesurer la pièce.';
  if (!cale) return 'Bougez doucement le téléphone vers le sol. Quand le point devient vert, touchez « Poser ici ».';
  if (perdu) return 'Position perdue : visez une zone claire et bougez doucement.';
  if (tropHaut > 8 && (mode === 'mesure' && !(debut && sorte === 'H') || suit && !(pts?.length === 2))) return 'Vous visez le mur. Descendez jusqu’à la ligne entre le mur et le sol.';
  if (pts) return ['Coin 1 : visez le bas gauche, sur la ligne entre le mur et le sol.', 'Coin 2 : visez le bas droit, sur la même ligne.', 'Coin 3 : levez jusqu’en haut de l’ouverture.'][pts.length];
  if (suit) return `${item(suit).w} × ${item(suit).d} × ${item(suit).h} cm. ` + 'Visez le sol à l’endroit voulu.';
  if (mode === 'mesure') return !debut ? (sorte === 'H' ? 'Visez le bas du mur, puis « Point ».' : 'Visez le premier coin, puis « Point ».') : sorte === 'H' ? 'Levez le téléphone jusqu’en haut, puis « Point ».' : 'Visez le deuxième coin, puis « Point ».';
  return choisi ? '' : P.items.length ? 'Touchez un meuble pour le modifier ou le déplacer.' : '';
}
function majHaut() { $('nomProjet').textContent = P.nom; $('bVue').textContent = vue === 'plan' ? 'Voir le rendu' : 'Voir les cotes'; $('bAnnuler').disabled = !histo.length && !debut; }
function bouton(txt, f, fort, actif) { const b = el('button', { textContent: txt, onclick: f, className: fort ? 'fort' : '' }); if (actif !== undefined) b.setAttribute('aria-pressed', actif); return b; }
function majUI() {
  majHaut(); const B = $('barre'), o = item(choisi);
  if (enAR() && !cale) B.replaceChildren(bouton('Poser ici', caler, 1));
  else if (pts) B.replaceChildren(bouton(pts.length ? 'Refaire' : 'Annuler', () => { if (!pts.length) return arreterSuivi(); pts.pop(); traces = []; $('lecture').textContent = ''; majUI(); }),
    pts.length === 2 ? bouton('Hauteur ' + cm(hauteurDepart / 100), () => finirPoints(hauteurDepart / 100)) : bouton('Taille catalogue', () => { const q = item(suit), t = JSON.parse(tailleDepart); pts = null; vider(viseeG); $('lecture').textContent = ''; Object.assign(q, t); refaire(q); majUI(); }), bouton('Point ' + (pts.length + 1), poserPoint, 1));
  else if (suit) B.replaceChildren(bouton('Annuler', arreterSuivi), bouton('↻ 90°', () => modifier(x => x.r += Math.PI / 2, false)), bouton('Poser', () => { suit = null; anneau.visible = false; dessinerCotes(); sauver(); majUI(); }, 1));
  else if (mode === 'mesure') B.replaceChildren(
    bouton('Retour', () => { mode = 'libre'; debut = null; vider(viseeG); $('lecture').textContent = ''; majUI(); }),
    bouton('Largeur', () => { sorte = 'L'; debut = null; majUI(); }, 0, sorte === 'L'), bouton('Hauteur', () => { sorte = 'H'; debut = null; majUI(); }, 0, sorte === 'H'),
    ...(!debut && derniere('L') ? [bouton('Meuble à cette mesure', surMesure)] : []), bouton('Point', pointer, 1));
  else B.replaceChildren(bouton('+ Modèle', () => ouvrirCatalogue()), ...(enAR()
    ? [bouton('Recaler', () => { cale = false; aCaler = false; ancre?.delete?.(); ancre = decal = null; oublierAncres(); choisir(null); }), bouton('Mesurer', () => { mode = 'mesure'; debut = null; choisir(null); $('catalogue').hidden = true; }, 1)]
    : [bouton('Partager', partager), bouton('Voir chez moi', lancerAR, 1)]));
  $('fiche').hidden = !o || !!suit || mode === 'mesure'; if (o && !$('fiche').hidden) remplirFiche(o);
  if (!$('info').classList.contains('alerte') || !$('info').textContent) dire('');
}
function champ(o, k, nom, unite = 'cm') {
  const lire = () => +(Math.round(item(o.id)[k] * 10) / 10), inp = el('input', { type: 'text', inputMode: 'decimal', value: String(lire()).replace('.', ',') });
  const mettre = v => { if (!Number.isFinite(v)) v = lire(); modifier(x => x[k] = borne(k === 'n' ? Math.round(v) : Math.round(v * 10) / 10, LIMITES[k])); inp.value = String(lire()).replace('.', ','); };
  inp.onfocus = () => inp.select(); inp.onchange = () => { memoriser(); mettre(parseFloat(inp.value.replace(',', '.'))); }; inp.onkeydown = e => { if (e.key === 'Enter') inp.blur(); };
  const pas = (s, sens, n) => { // appui long = de plus en plus vite
    const b = el('button', { textContent: s, ariaLabel: `${n} ${nom.toLowerCase()}` }); let t; const stop = () => { clearTimeout(t); t = null; };
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); memoriser(); let i = 0; const f = () => { mettre(lire() + sens * (k !== 'n' && i > 25 ? 5 : 1)); t = setTimeout(f, i++ ? 70 : 420); }; f(); };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = stop; b.onclick = e => { if (e.detail === 0) { memoriser(); mettre(lire() + sens); } }; return b; };
  return el('div', { className: 'cote' }, pas('−', -1, 'Réduire'), el('label', {}, unite ? `${nom} (${unite})` : nom, inp), pas('+', 1, 'Augmenter'));
}
const pastilles = (o, k) => Object.entries(COULEURS).map(([c, [n, h]]) => { const b = el('button', { title: n, ariaLabel: n, onclick: () => { memoriser(); modifier(x => x[k] = c); remplirFiche(item(o.id)); } }); b.style.background = h; b.setAttribute('aria-pressed', o[k] === c); return b; });
function remplirFiche(o) {
  $('fPoints').hidden = !enAR() || TYPES[o.type]?.mur === undefined;
  const st = TYPES[o.type]?.styles; $('styles').hidden = !st; $('styles').replaceChildren(...Object.entries(st || {}).map(([k, n]) => { const b = el('button', { textContent: n, onclick: () => { memoriser(); modifier(x => { x.s = k; if (x.type === 'cuisine') x.d = k === 'droite' ? 60 : Math.max(x.d, 200); if (x.type === 'bureau' && k === 'angle') x.d = Math.max(x.d, 140); }); remplirFiche(item(o.id)); } }); b.setAttribute('aria-pressed', o.s === k); return b; }));
  $('couleurs2').hidden = $('titre2').hidden = $('titre1').hidden = !o.c2; if (o.c2) $('couleurs2').replaceChildren(...pastilles(o, 'c2'));
  $('fNom').textContent = nomDe(o); $('cotes').replaceChildren(champ(o, 'w', 'Largeur'), champ(o, 'd', 'Profondeur'), champ(o, 'h', 'Hauteur'), champ(o, 'e', 'Du sol'));
  $('options').replaceChildren(...(TYPES[o.type]?.opt ? [champ(o, 'n', TYPES[o.type].opt, '')] : [])); $('couleurs').hidden = o.type === 'glb';
  $('couleurs').replaceChildren(...pastilles(o, 'c'));
}
function plier(ferme) { $('fPlus').hidden = ferme; $('cotes').hidden = ferme && enAR(); $('fPlier').textContent = ferme ? (enAR() ? 'Modifier' : 'Modèle et couleur') : 'Réduire'; }
$('fPlier').onclick = () => plier(!$('fPlus').hidden);
$('bVue').onclick = () => changerVue(vue === 'plan' ? 'rendu' : 'plan');
$('fFermer').onclick = () => choisir(null);
const tourner = a => () => { memoriser(); modifier(o => o.r += a * Math.PI / 180, false); };
$('fG').onclick = tourner(5); $('fD').onclick = tourner(-5); $('f90').onclick = tourner(90); $('fPoints').onclick = () => { memoriser(); commencerPoints(choisi); };
$('fSuppr').onclick = () => { memoriser(); retirer(choisi); sauver(); majUI(); };
$('fCopie').onclick = () => { const { id, ...o } = item(choisi); if (enAR()) return ajouter(o.type, o, true); const c = creer(o.type, o), l = o.w / 100; c.x += l * Math.cos(o.r); c.z -= l * Math.sin(o.r); placer(c); choisir(c.id); cadrer(); sauver(); };
$('cFermer').onclick = () => { $('catalogue').hidden = true; gabarit = null; }; $('bAnnuler').onclick = annuler; $('bQuitter').onclick = () => session?.end();
let rayonActif = 0;
function ouvrirCatalogue(G = null) {
  choisir(null); gabarit = G; $('cTitre').textContent = G ? `Modèle à ${cm(G.w / 100)} de large` : 'Choisir un modèle'; remplirCatalogue(); $('catalogue').hidden = false;
}
function remplirCatalogue() {
  $('rayons').replaceChildren(...MODELES.map(([n], i) => { const b = el('button', { textContent: n, onclick: () => { rayonActif = i; remplirCatalogue(); } }); b.setAttribute('aria-pressed', i === rayonActif); return b; }));
  $('rayons').children[rayonActif].scrollIntoView({ inline: 'center', block: 'nearest' });
  $('cartes').replaceChildren(...MODELES[rayonActif][1].map(([nom, type, plus], j) => { const t = { ...TYPES[type], ...plus };
    return el('button', { onclick: () => ajouter(type, plus) }, el('img', { src: `vignettes/${rayonActif}-${j}.webp`, alt: '', loading: 'lazy', width: 200, height: 150 }), nom, el('small', { textContent: `${gabarit ? gabarit.w.toLocaleString('fr-FR') : t.w} × ${t.d} × ${gabarit?.h && t.mur !== undefined ? gabarit.h.toLocaleString('fr-FR') : t.h} cm` })); }),
    ...(enAR() ? [] : [el('button', { id: 'bImport', onclick: () => $('fichier').click() }, 'Importer un .glb', el('small', { textContent: 'Votre modèle Blender, en mètres' }))]));
  $('cartes').scrollTop = 0;
}
$('fichier').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const buf = await f.arrayBuffer(), id = uid(), m = await lireGlb(buf.slice(0)); await glbStock('readwrite', s => s.put(buf, id)); cacheGlb.set(id, Promise.resolve(m));
    const c = v => Math.max(1, Math.round(v * 1000) / 10); ajouter('glb', { glb: id, nom: f.name.replace(/\.glb$/i, '').slice(0, 60), w: c(m.taille.x), d: c(m.taille.z), h: c(m.taille.y), c: 'blanc' });
  } catch { dire('Ce fichier ne s’ouvre pas. Exportez-le depuis Blender en .glb, sans compression Draco.', 1); }
};

/* ---------- Fenêtres ---------- */
let retourFocus;
function fenetre(titre, ...enf) { retourFocus = document.activeElement; $('dialogue').setAttribute('aria-label', titre); $('dialogue').replaceChildren(el('div', { className: 'tete' }, el('b', { textContent: titre }), el('button', { className: 'lien', textContent: 'Fermer', onclick: fermer })), ...enf); $('fond').hidden = false; $('dialogue').querySelector('button').focus(); }
function fermer() { $('fond').hidden = true; retourFocus?.focus?.(); }
$('fond').onclick = e => { if (e.target === $('fond')) fermer(); }; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('fond').hidden) fermer(); });
function ouvrir(p) { P = p; histo = []; choisi = null; toutRefaire(); cadrer(); sauver(); }
$('bProjets').onclick = () => {
  if (enAR()) return dire('Quittez la caméra pour changer de projet.', 1);
  const nom = el('input', { type: 'text', value: P.nom, maxLength: 60, ariaLabel: 'Nom du projet' }); nom.oninput = () => { P.nom = nom.value.trim() || 'Projet'; sauver(); majHaut(); };
  fenetre('Projets', el('p', { textContent: 'Nom du projet ouvert' }), nom, el('button', { className: 'plein', textContent: 'Nouveau projet', onclick: () => { const p = vide('Projet ' + (base.projets.length + 1)); base.projets.push(p); ouvrir(p); fermer(); } }),
    ...base.projets.filter(p => p !== P).map(p => { let sur = false; const s = el('button', { className: 'rouge', textContent: 'Supprimer' }), r = el('div', { className: 'rang' }, el('button', { textContent: p.nom, onclick: () => { ouvrir(p); fermer(); } }), s);
      s.onclick = () => { if (!sur) { sur = true; s.textContent = 'Confirmer ?'; return; } base.projets = base.projets.filter(x => x !== p); sauver(); r.remove(); }; return r; }));
};
function resume() {
  const l = [P.nom]; if (P.items.length) l.push('', 'Meubles (L × P × H)'); P.items.forEach(o => l.push(`- ${nomDe(o)} : ${o.w} × ${o.d} × ${o.h} cm${o.e ? `, à ${o.e} cm du sol` : ''}${o.type === 'glb' ? '' : ', ' + COULEURS[o.c][0].toLowerCase() + (o.c2 ? ' / ' + COULEURS[o.c2][0].toLowerCase() : '')}`));
  if (P.mesures.length) l.push('', 'Mesures caméra (à vérifier au mètre)'); P.mesures.forEach(m => l.push(`- ${m.k === 'H' ? 'Hauteur' : 'Largeur'} : ${cm(longueur(m))}`)); return l.join('\n');
}
function lien() {
  const p = { nom: P.nom, items: P.items.filter(o => o.type !== 'glb').map(({ id, ...o }) => ({ ...o, x: +o.x.toFixed(4), z: +o.z.toFixed(4), r: +o.r.toFixed(4) })), mesures: P.mesures.map(m => ({ k: m.k, a: m.a.map(v => +v.toFixed(3)), b: m.b.map(v => +v.toFixed(3)) })) };
  const b = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return location.href.split('#')[0] + '#p=' + b;
}
function partager() {
  if (!P.items.length && !P.mesures.length) return dire('Ajoutez d’abord un meuble ou une mesure.', 1);
  const envoyer = async (d, t) => { try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url || d.text); t.textContent = 'Copié'; } } catch (e) { if (e.name !== 'AbortError') t.textContent = 'Partage impossible ici'; } };
  const bt = (txt, c, d) => el('button', { className: c, textContent: txt, onclick: e => envoyer(d(), e.currentTarget) });
  fenetre('Partager', el('pre', { textContent: resume() }), ...(P.items.some(o => o.type === 'glb') ? [el('p', { textContent: 'Les modèles .glb importés ne partent pas avec le lien.' })] : []),
    bt('Envoyer le lien 3D au client', 'plein', () => ({ title: P.nom, url: lien() })), bt('Envoyer la liste en texte', 'creux', () => ({ text: resume() })));
}
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
function aideAR() {
  fenetre('Caméra AR indisponible ici', el('p', { textContent: iOS ? 'Sur iPhone et iPad, le navigateur ne permet pas la caméra AR. La vue 3D, les cotes et le partage fonctionnent.'
    : /Android/.test(navigator.userAgent) ? 'Ouvrez cette page dans Chrome (pas depuis Instagram ou WhatsApp) et installez « Services Google Play pour la RA ». Si le Play Store dit que le téléphone n’est pas compatible, la vue 3D reste utilisable.'
      : 'Ouvrez ce lien sur un téléphone Android avec Chrome. Sur ordinateur, préparez le projet en 3D puis envoyez-vous le lien.' }), ...(/Android/.test(navigator.userAgent) ? [el('button', { className: 'plein', textContent: 'Ouvrir le Play Store', onclick: () => { location.href = 'https://play.google.com/store/apps/details?id=com.google.ar.core'; } })] : []));
}

/* ---------- Démarrage ---------- */
function taille() { if (rendu.xr.isPresenting) return; rendu.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', taille);
function lireLien() {
  const m = location.hash.match(/^#p=([\w-]+)$/); if (!m) return; history.replaceState(null, '', location.pathname + location.search);
  try { const p = nettoyer(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))); p.id = uid(); base.projets.push(p); ouvrir(p); }
  catch { dire('Ce lien est incomplet. Demandez qu’on vous le renvoie.', 1); }
}
addEventListener('hashchange', lireLien);
taille(); toutRefaire(); cadrer(); lireLien();
const monde = V(), oeil = V();
rendu.setAnimationLoop((t, frame) => {
  if (enAR()) { if (frame) imageAR(frame); oeil.copy(camPos); } else { controles.update(); oeil.copy(camera.position); }
  for (const s of etiquettes) { const h = borne(s.getWorldPosition(monde).distanceTo(oeil) * (enAR() ? .045 : .036), [.02, .6]); s.scale.set(h * s.userData.ratio, h, 1); s.material.rotation = enAR() ? roulis : 0; }
  rendu.render(scene, enAR() ? camAR : camera);
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
