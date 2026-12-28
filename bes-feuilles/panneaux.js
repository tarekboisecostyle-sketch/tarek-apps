// Panneaux BES : [référence, nom, longueur, largeur, formats au choix] en cm (dimensions données par Tarek le 2026-12-28 ; high gloss et chêne rouge d'après ses factures et son tableau).
// null = pas de dimension fixe : elle se choisit (formats) ou se saisit dans l'app.
const PLACAGE = ['244x210', '270x210', '305x210'];
const PANNEAUX = [
  ['PAN-001', 'MDF L31 18 mm', 280, 210],
  ['PAN-002', 'MDF L31 8 mm', 280, 210],
  ['PAN-009', 'MDF L31 5 mm', 280, 210],
  ['PAN-005', 'MDF blanc 18 mm', 280, 210],
  ['PAN-006', 'MDF blanc 8 mm', 280, 210],
  ['PAN-008', 'MDF blanc 5 mm', 280, 210],
  ['PAN-024', 'MDF Bianco 18 mm', 280, 210],
  ['PAN-023', 'MDF strati blanc 16 mm', 280, 210],
  ['PAN-020', 'MDF Ebru 18 mm', 280, 210],
  ['PAN-021', 'MDF Ebru 8 mm', 280, 210],
  ['PAN-015', 'MDF gris clay 18 mm', 280, 210],
  ['L053', 'MDF L053', 280, 210],
  ['SONOMA', 'MDF Sonoma', 280, 210],
  ['NOIR', 'MDF noir', 280, 210],
  ['PAN-010', 'MDF chêne rouge 18 mm', 305, 185],
  ['PAN-011', 'MDF chêne rouge 8 mm (2.77M)', 305, 185],
  ['PAN-012', 'MDF chêne vert 18 mm', null, null, PLACAGE],
  ['PAN-013', 'MDF chêne vert 8 mm', null, null, PLACAGE],
  ['PAN-017', 'MDF en placage chêne 8 mm', 305, 210, PLACAGE],
  ['PAN-019', 'MDF en placage noyer 18 mm', null, null, PLACAGE],
  ['PAN-016', 'MDF en placage noyer 8 mm', 305, 210, PLACAGE],
  ['PAN-022', 'MDF gris high gloss 18 mm', 280, 122],
  ['PAN-014', 'MDF high gloss 18 mm', 280, 122],
  ['PAN-003', 'MDF brut 18 mm', null, null],
  ['PAN-004', 'MDF brut 8 mm', null, null],
  ['PAN-007', 'MDF brut 5 mm', null, null],
  ['PAN-018', 'Contreplaqué gommé', 220, 100]
];
