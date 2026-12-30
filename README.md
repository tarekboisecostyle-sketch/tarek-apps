# tarek-apps
Toutes les applications de Tarek réunies en un seul endroit (BES, Zwaq Deco, POD, Cafés mobiles)

## Applications

| Dossier | Application |
|---|---|
| `bes-facturepro/` | BES FacturePro (devis, factures, stock, prélèvements, chantiers ; comptes utilisateurs dans Paramètres via `supabase/functions/bes-utilisateurs`, déployée sans verify_jwt car elle vérifie elle-même la session et `bes_admin()`) |
| `bes-prix/` | Prix BES — liste des prix de vente pour le téléphone (à installer sur l’écran d’accueil), table Supabase `bes_catalogue` |
| `bes-catalogue.js` | Liste des prix (recherche, ajout, modification, choix d’un produit), partagée par `bes-prix/` et `bes-facturepro/` |
| `bes-stock/` | Page Stock seule pour l’assistante (accès limité, sans prix ni documents) |
| `bes-feuilles/` | Calcul feuilles — dimensions des morceaux vers quantité de feuilles à saisir + plan de coupe (sans compte ni données) |
| `bes-noms.js` | Liste des personnes à choisir (évite deux écritures du même nom), partagée par `bes-facturepro/` et `bes-stock/` |
| `bes-outillage.js` | Écran « Outillage » (qui a quel outil), partagé par `bes-facturepro/` et `bes-stock/` |
| `bes-fiches-atelier/` | Fiches atelier BES, avec `releve/` (relevé de chantier) et `zwaq/` (Zwaq Deco) |
| `meuble-ar/` | Meuble AR — mesure à la caméra et modèles 3D à l'échelle dans la pièce (Chrome Android), données dans le téléphone |
| `bes-caisse/` | BES Caisse (caisse espèces, Supabase) |
| `zwaq-vectorizer/` | Zwaq Deco Vectorizer — version clients (comptes, quota gratuit, abonnement Pro via licence Gumroad). Projet Supabase séparé `gsxoxywecdscsxuehlgf`, fonctions `supabase/functions/zv-*` |
| `bes-vectorizer/` | BES Vectorizer — image vers DXF R12 / SVG / EPS (contour et centerline V-carve), bibliothèque de motifs (Supabase `bes_motifs`) |
| `gestionpro/` | GestionPro Perso — finances perso, POD, cafés mobiles (Firebase) |
| `tarek-studio/` | TAREK STUDIO — boîte de production de produits digitaux à vendre (chaîne Replica, skills dans `.claude/skills/`) |

Le code seulement : les données restent dans Supabase / Firebase, jamais dans ce dépôt (il est public).
